import crypto from 'crypto';
import { AppointmentModel, IAppointment, IAppointmentService } from '../models/schemas/appointment.schema';
import { ServiceProviderModel } from '../models/schemas/serviceProvider.schema';
import { ServiceModel } from '../models/schemas/service.schema';
import { BookingSettingsModel } from '../models/schemas/bookingSettings.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { EventModel } from '../models/schemas/event.schema';
import { InventoryItem, InventoryTransaction } from '../models/schemas/inventoryItem.schema';
import { NotFoundError, ValidationError, ConflictError } from '../utils/errors';
import { auditService } from './audit.service';
import { availabilityService } from './availability.service';
import { notificationService } from './notification.service';
import type { Types } from 'mongoose';

// ============ Interfaces ============

interface CreateAppointmentInput {
  organizationId: string;
  contactId?: string;
  guest?: {
    firstName: string;
    lastName?: string;
    email: string;
    phone?: string;
  };
  primaryProviderId?: string;
  locationId?: string;
  services: Array<{
    serviceId: string;
    providerId?: string;
  }>;
  scheduledStart: Date;
  bookingSource?: 'online' | 'phone' | 'walk_in' | 'internal';
  customerNotes?: string;
  internalNotes?: string;
  discountAmount?: number;
  discountReason?: string;
}

interface PublicBookingInput {
  organizationId: string;
  services: Array<{
    serviceId: string;
    providerId?: string;
  }>;
  scheduledStart: Date;
  locationId?: string;
  customer: {
    firstName: string;
    lastName: string;
    email: string;
    phone?: string;
    notes?: string;
    customFields?: Record<string, unknown>;
  };
}

interface AppointmentQuery {
  organizationId: string;
  contactId?: string;
  providerId?: string;
  locationId?: string;
  status?: string | string[];
  startDate?: Date;
  endDate?: Date;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

interface CompleteAppointmentInput {
  notes?: string;
  inventoryConsumed?: Array<{
    inventoryItemId: string;
    quantity: number;
    unit: string;
  }>;
}

interface RescheduleInput {
  scheduledStart: Date;
  providerId?: string;
  reason?: string;
}

// Counter for generating appointment numbers
async function getNextAppointmentNumber(organizationId: string): Promise<string> {
  const lastAppointment = await AppointmentModel.findOne({ organizationId })
    .sort({ createdAt: -1 })
    .select('appointmentNumber');

  if (!lastAppointment || !lastAppointment.appointmentNumber) {
    return 'APT-00001';
  }

  const match = lastAppointment.appointmentNumber.match(/APT-(\d+)/);
  if (match) {
    const nextNum = parseInt(match[1], 10) + 1;
    return `APT-${String(nextNum).padStart(5, '0')}`;
  }

  return `APT-00001`;
}

class AppointmentService {
  // ============ Creation ============

  async create(input: CreateAppointmentInput, actorId: string): Promise<IAppointment> {
    const {
      organizationId,
      contactId: inputContactId,
      guest,
      primaryProviderId: inputProviderId,
      locationId,
      services,
      scheduledStart,
      bookingSource = 'internal',
      customerNotes,
      internalNotes,
      discountAmount = 0,
      discountReason,
    } = input;

    let contactId = inputContactId;
    let contact;

    // If guest info provided, find or create contact
    if (guest && !contactId) {
      // Check if contact with this email already exists
      contact = await ContactModel.findOne({
        organizationId,
        'attributes.email': guest.email.toLowerCase()
      });

      if (!contact) {
        // Create a new contact for the guest
        contact = await ContactModel.create({
          organizationId,
          type: 'person',
          status: 'active',
          source: 'appointment',
          attributes: {
            firstName: guest.firstName,
            lastName: guest.lastName || '',
            email: guest.email.toLowerCase(),
            phone: guest.phone || undefined,
          },
          createdBy: actorId,
        });
      }
      contactId = contact._id.toString();
    } else {
      // Validate contact exists
      contact = await ContactModel.findOne({ _id: contactId, organizationId });
      if (!contact) throw new NotFoundError('Contact');
    }

    // Determine primary provider - use input or derive from first service's provider or find any available
    let primaryProviderId: string | undefined = inputProviderId;
    let provider = null;

    if (!primaryProviderId) {
      // Try to get provider from first service
      const firstServiceProviderId = services[0]?.providerId;
      if (firstServiceProviderId) {
        primaryProviderId = firstServiceProviderId;
      } else {
        // Get the first active provider in the organization
        const defaultProvider = await ServiceProviderModel.findOne({
          organizationId,
          isActive: true
        });
        if (defaultProvider) {
          primaryProviderId = defaultProvider._id.toString();
        }
      }
    }

    // Validate provider exists if one was specified or found
    if (primaryProviderId) {
      provider = await ServiceProviderModel.findOne({ _id: primaryProviderId, organizationId });
      if (!provider) throw new NotFoundError('Service provider');
    }

    // Validate and calculate services
    const serviceDetails: IAppointmentService[] = [];
    let totalDuration = 0;
    let subtotal = 0;

    for (const svc of services) {
      const service = await ServiceModel.findOne({ _id: svc.serviceId, organizationId });
      if (!service) throw new NotFoundError(`Service ${svc.serviceId}`);

      const serviceProviderId = svc.providerId || primaryProviderId;

      serviceDetails.push({
        serviceId: service._id as Types.ObjectId,
        serviceName: service.name,
        price: service.price,
        duration: service.duration,
        providerId: serviceProviderId as any,
        status: 'pending',
      });

      totalDuration += service.bufferBefore + service.duration + service.bufferAfter;
      subtotal += service.price;
    }

    // Calculate end time
    const scheduledEnd = new Date(scheduledStart.getTime() + totalDuration * 60 * 1000);

    // Check availability only if we have a provider
    if (primaryProviderId) {
      const availability = await availabilityService.checkSlotAvailable(
        organizationId,
        primaryProviderId,
        scheduledStart,
        totalDuration
      );

      if (!availability.available) {
        throw new ConflictError(availability.reason || 'Time slot is not available');
      }
    }

    // Calculate totals
    const taxAmount = 0; // TODO: Calculate based on org settings
    const totalAmount = subtotal - discountAmount + taxAmount;

    // Get deposit settings
    const settings = await BookingSettingsModel.findOne({ organizationId });
    let depositRequired = 0;
    if (settings?.requireDeposit) {
      if (settings.defaultDepositType === 'percentage') {
        depositRequired = Math.round(subtotal * (settings.defaultDepositAmount / 100));
      } else {
        depositRequired = settings.defaultDepositAmount;
      }
    }

    // Generate appointment number and confirmation token
    const appointmentNumber = await getNextAppointmentNumber(organizationId);
    const confirmationToken = crypto.randomBytes(32).toString('hex');

    // Create appointment
    const appointment = await AppointmentModel.create({
      organizationId,
      appointmentNumber,
      contactId,
      primaryProviderId,
      locationId,
      services: serviceDetails,
      scheduledStart,
      scheduledEnd,
      status: bookingSource === 'online' ? 'requested' : 'confirmed',
      bookingSource,
      bookedBy: actorId,
      bookedAt: new Date(),
      confirmationToken,
      customerNotes,
      internalNotes,
      subtotal,
      discountAmount,
      discountReason,
      taxAmount,
      totalAmount,
      depositRequired,
      paymentStatus: 'pending',
    });

    // Create linked event
    const participants: any[] = [
      { type: 'contact', contactId, status: 'confirmed' },
    ];
    if (provider?.userId) {
      participants.push({ type: 'internal', userId: provider.userId, status: 'confirmed' });
    }

    const event = await EventModel.create({
      organizationId,
      title: `${contact.attributes.firstName} ${contact.attributes.lastName} - ${serviceDetails.map((s) => s.serviceName).join(', ')}`,
      startAt: scheduledStart,
      endAt: scheduledEnd,
      locationId,
      status: appointment.status === 'confirmed' ? 'confirmed' : 'scheduled',
      participants,
      createdBy: actorId,
      metadata: { appointmentId: appointment._id },
    });

    // Update appointment with event ID
    appointment.eventId = event._id as Types.ObjectId;
    await appointment.save();

    // Send confirmation notification
    if (contact.attributes.email && settings?.sendConfirmationEmail) {
      await this.sendConfirmationEmail(appointment, contact, provider || null);
    }

    // Audit log
    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'appointment.create',
      entityType: 'appointment',
      entityId: appointment._id.toString(),
      metadata: {
        appointmentNumber,
        contactId,
        providerId: primaryProviderId,
        scheduledStart,
        services: serviceDetails.map((s) => s.serviceName),
      },
    });

    return appointment;
  }

  async createFromPublicBooking(input: PublicBookingInput): Promise<{
    appointment: IAppointment;
    confirmationToken: string;
  }> {
    const { organizationId, services, scheduledStart, locationId, customer } = input;

    // Get or create settings
    const settings = await availabilityService.getOrCreateBookingSettings(organizationId);

    if (!settings.onlineBookingEnabled) {
      throw new ValidationError('Online booking is not enabled');
    }

    // Validate advance booking time
    const now = new Date();
    const minBookingTime = new Date(now.getTime() + settings.minAdvanceBooking * 60 * 60 * 1000);
    if (scheduledStart < minBookingTime) {
      throw new ValidationError(
        `Appointments must be booked at least ${settings.minAdvanceBooking} hour(s) in advance`
      );
    }

    const maxBookingTime = new Date(now.getTime() + settings.maxAdvanceBooking * 24 * 60 * 60 * 1000);
    if (scheduledStart > maxBookingTime) {
      throw new ValidationError(
        `Appointments cannot be booked more than ${settings.maxAdvanceBooking} days in advance`
      );
    }

    // Find or create contact
    let contact = await ContactModel.findOne({
      organizationId,
      'attributes.email': customer.email.toLowerCase(),
    });

    if (!contact) {
      contact = await ContactModel.create({
        organizationId,
        contactType: 'customer',
        status: 'active',
        attributes: {
          firstName: customer.firstName,
          lastName: customer.lastName,
          email: customer.email.toLowerCase(),
          phone: customer.phone,
          customFields: customer.customFields || {},
        },
      });
    }

    // Determine primary provider (use first service's provider or find any available)
    let primaryProviderId = services[0]?.providerId;
    if (!primaryProviderId) {
      const serviceIds = services.map((s) => s.serviceId);
      const availableProviders = await ServiceProviderModel.find({
        organizationId,
        status: 'active',
        allowOnlineBooking: true,
        serviceIds: { $all: serviceIds },
      });

      if (availableProviders.length === 0) {
        throw new NotFoundError('No available providers for these services');
      }

      primaryProviderId = availableProviders[0]._id.toString();
    }

    // Create appointment
    const appointment = await this.create(
      {
        organizationId,
        contactId: contact._id.toString(),
        primaryProviderId,
        locationId,
        services,
        scheduledStart,
        bookingSource: 'online',
        customerNotes: customer.notes,
      },
      'system' // System actor for public bookings
    );

    return {
      appointment,
      confirmationToken: appointment.confirmationToken!,
    };
  }

  // ============ Queries ============

  async query(params: AppointmentQuery): Promise<{ appointments: IAppointment[]; total: number }> {
    const {
      organizationId,
      contactId,
      providerId,
      locationId,
      status,
      startDate,
      endDate,
      page = 1,
      limit = 50,
      sortBy = 'scheduledStart',
      sortOrder = 'asc',
    } = params;

    const filter: Record<string, unknown> = { organizationId };

    if (contactId) filter.contactId = contactId;
    if (providerId) filter.primaryProviderId = providerId;
    if (locationId) filter.locationId = locationId;

    if (status) {
      if (Array.isArray(status)) {
        filter.status = { $in: status };
      } else {
        filter.status = status;
      }
    }

    if (startDate || endDate) {
      filter.scheduledStart = {};
      if (startDate) (filter.scheduledStart as Record<string, unknown>).$gte = startDate;
      if (endDate) (filter.scheduledStart as Record<string, unknown>).$lte = endDate;
    }

    const sort: Record<string, 1 | -1> = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [appointments, total] = await Promise.all([
      AppointmentModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('contactId', 'attributes')
        .populate('primaryProviderId', 'displayName profileImageUrl')
        .populate('locationId', 'name address')
        .exec(),
      AppointmentModel.countDocuments(filter),
    ]);

    return { appointments, total };
  }

  async getById(id: string, organizationId: string): Promise<IAppointment> {
    const appointment = await AppointmentModel.findOne({ _id: id, organizationId })
      .populate('contactId', 'attributes')
      .populate('primaryProviderId', 'displayName profileImageUrl userId')
      .populate('locationId', 'name address phone')
      .populate('services.serviceId', 'name price duration')
      .populate('services.providerId', 'displayName');

    if (!appointment) throw new NotFoundError('Appointment');
    return appointment;
  }

  async getByToken(token: string): Promise<IAppointment> {
    const appointment = await AppointmentModel.findOne({ confirmationToken: token })
      .populate('contactId', 'attributes')
      .populate('primaryProviderId', 'displayName profileImageUrl')
      .populate('locationId', 'name address phone');

    if (!appointment) throw new NotFoundError('Appointment');
    return appointment;
  }

  async getCalendarView(
    organizationId: string,
    startDate: Date,
    endDate: Date,
    providerId?: string,
    locationId?: string
  ): Promise<IAppointment[]> {
    const filter: Record<string, unknown> = {
      organizationId,
      scheduledStart: { $lte: endDate },
      scheduledEnd: { $gte: startDate },
      status: { $nin: ['cancelled'] },
    };

    if (providerId) filter.primaryProviderId = providerId;
    if (locationId) filter.locationId = locationId;

    return AppointmentModel.find(filter)
      .sort({ scheduledStart: 1 })
      .populate('contactId', 'attributes')
      .populate('primaryProviderId', 'displayName profileImageUrl')
      .exec();
  }

  // ============ Status Transitions ============

  async confirm(id: string, organizationId: string, actorId: string): Promise<IAppointment> {
    const appointment = await AppointmentModel.findOne({ _id: id, organizationId });
    if (!appointment) throw new NotFoundError('Appointment');

    if (appointment.status !== 'requested') {
      throw new ValidationError(`Cannot confirm appointment with status: ${appointment.status}`);
    }

    appointment.status = 'confirmed';
    await appointment.save();

    // Update linked event
    if (appointment.eventId) {
      await EventModel.updateOne(
        { _id: appointment.eventId },
        { status: 'confirmed' }
      );
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'appointment.confirm',
      entityType: 'appointment',
      entityId: id,
      metadata: {},
    });

    return appointment;
  }

  async checkIn(id: string, organizationId: string, actorId: string): Promise<IAppointment> {
    const appointment = await AppointmentModel.findOne({ _id: id, organizationId });
    if (!appointment) throw new NotFoundError('Appointment');

    if (!['confirmed', 'requested'].includes(appointment.status)) {
      throw new ValidationError(`Cannot check in appointment with status: ${appointment.status}`);
    }

    appointment.status = 'checked_in';
    appointment.checkedInAt = new Date();
    appointment.checkedInBy = actorId as any;
    await appointment.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'appointment.check_in',
      entityType: 'appointment',
      entityId: id,
      metadata: {},
    });

    return appointment;
  }

  async start(id: string, organizationId: string, actorId: string): Promise<IAppointment> {
    const appointment = await AppointmentModel.findOne({ _id: id, organizationId });
    if (!appointment) throw new NotFoundError('Appointment');

    if (!['checked_in', 'confirmed'].includes(appointment.status)) {
      throw new ValidationError(`Cannot start appointment with status: ${appointment.status}`);
    }

    appointment.status = 'in_progress';
    appointment.actualStart = new Date();

    // Update service statuses
    for (const service of appointment.services) {
      service.status = 'in_progress';
      service.startTime = new Date();
    }

    await appointment.save();

    // Update linked event
    if (appointment.eventId) {
      await EventModel.updateOne(
        { _id: appointment.eventId },
        { status: 'in_progress' }
      );
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'appointment.start',
      entityType: 'appointment',
      entityId: id,
      metadata: {},
    });

    return appointment;
  }

  async complete(
    id: string,
    organizationId: string,
    input: CompleteAppointmentInput,
    actorId: string
  ): Promise<IAppointment> {
    const appointment = await AppointmentModel.findOne({ _id: id, organizationId });
    if (!appointment) throw new NotFoundError('Appointment');

    if (!['in_progress', 'checked_in', 'confirmed'].includes(appointment.status)) {
      throw new ValidationError(`Cannot complete appointment with status: ${appointment.status}`);
    }

    appointment.status = 'completed';
    appointment.completedAt = new Date();
    appointment.completedBy = actorId as any;
    appointment.actualEnd = new Date();

    if (input.notes) {
      appointment.internalNotes = (appointment.internalNotes || '') + '\n' + input.notes;
    }

    // Update service statuses
    for (const service of appointment.services) {
      service.status = 'completed';
      service.endTime = new Date();
    }

    // Process inventory consumption
    if (input.inventoryConsumed && input.inventoryConsumed.length > 0) {
      for (const item of input.inventoryConsumed) {
        const inventoryItem = await InventoryItem.findOne({
          _id: item.inventoryItemId,
          organizationId,
        });

        if (inventoryItem) {
          const previousQty = inventoryItem.quantityOnHand;
          inventoryItem.quantityOnHand -= item.quantity;
          if (inventoryItem.quantityReserved >= item.quantity) {
            inventoryItem.quantityReserved -= item.quantity;
          }
          await inventoryItem.save();

          // Record transaction
          await InventoryTransaction.create({
            organizationId,
            inventoryItemId: item.inventoryItemId,
            transactionType: 'usage',
            quantity: -item.quantity,
            previousQuantity: previousQty,
            newQuantity: inventoryItem.quantityOnHand,
            reference: appointment.appointmentNumber,
            performedBy: actorId,
            notes: `Used during appointment ${appointment.appointmentNumber}`,
          });

          appointment.inventoryConsumed.push({
            inventoryItemId: item.inventoryItemId as any,
            quantity: item.quantity,
            unit: item.unit,
            cost: inventoryItem.costPrice * item.quantity,
          });
        }
      }
    }

    await appointment.save();

    // Update linked event
    if (appointment.eventId) {
      await EventModel.updateOne(
        { _id: appointment.eventId },
        { status: 'completed', completedAt: new Date() }
      );
    }

    // Schedule follow-up email
    const settings = await BookingSettingsModel.findOne({ organizationId });
    if (settings?.sendFollowupEmail) {
      // TODO: Queue follow-up email job
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'appointment.complete',
      entityType: 'appointment',
      entityId: id,
      metadata: { inventoryConsumed: input.inventoryConsumed },
    });

    return appointment;
  }

  async cancel(
    id: string,
    organizationId: string,
    reason: string,
    actorId: string
  ): Promise<IAppointment> {
    const appointment = await AppointmentModel.findOne({ _id: id, organizationId });
    if (!appointment) throw new NotFoundError('Appointment');

    if (['cancelled', 'completed', 'no_show'].includes(appointment.status)) {
      throw new ValidationError(`Cannot cancel appointment with status: ${appointment.status}`);
    }

    // Calculate cancellation fee if applicable
    const settings = await BookingSettingsModel.findOne({ organizationId });
    let cancellationFee = 0;

    if (settings && settings.cancellationFeeType !== 'none') {
      const hoursUntilAppointment =
        (appointment.scheduledStart.getTime() - Date.now()) / (1000 * 60 * 60);

      if (hoursUntilAppointment < settings.cancellationWindow) {
        switch (settings.cancellationFeeType) {
          case 'fixed':
            cancellationFee = settings.cancellationFeeAmount;
            break;
          case 'percentage':
            cancellationFee = Math.round(
              appointment.subtotal * (settings.cancellationFeeAmount / 100)
            );
            break;
          case 'deposit':
            cancellationFee = appointment.depositPaid;
            break;
        }
      }
    }

    appointment.status = 'cancelled';
    appointment.cancelledAt = new Date();
    appointment.cancelledBy = actorId as any;
    appointment.cancelReason = reason;
    appointment.cancellationFee = cancellationFee;

    // Update service statuses
    for (const service of appointment.services) {
      service.status = 'cancelled';
    }

    await appointment.save();

    // Update linked event
    if (appointment.eventId) {
      await EventModel.updateOne(
        { _id: appointment.eventId },
        {
          status: 'cancelled',
          cancelledAt: new Date(),
          cancelledBy: actorId,
          cancelReason: reason,
        }
      );
    }

    // Send cancellation notification to provider
    const provider = await ServiceProviderModel.findById(appointment.primaryProviderId);
    if (provider?.userId) {
      try {
        const contact = await ContactModel.findById(appointment.contactId);
        const contactName = contact
          ? `${contact.attributes?.firstName || ''} ${contact.attributes?.lastName || ''}`.trim() || 'A client'
          : 'A client';
        const dateStr = appointment.scheduledStart.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        });
        const timeStr = appointment.scheduledStart.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
        });

        await notificationService.send({
          organizationId,
          userId: provider.userId.toString(),
          type: 'event_cancelled',
          title: 'Appointment Cancelled',
          message: `${contactName}'s appointment on ${dateStr} at ${timeStr} was cancelled${reason ? `: ${reason}` : ''}`,
          entityType: 'appointment',
          entityId: id,
          link: `/appointments`,
          triggeredBy: actorId,
        });
      } catch (err) {
        console.error('[AppointmentService] Failed to send cancellation notification:', err);
      }
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'appointment.cancel',
      entityType: 'appointment',
      entityId: id,
      metadata: { reason, cancellationFee },
    });

    return appointment;
  }

  async markNoShow(id: string, organizationId: string, actorId: string): Promise<IAppointment> {
    const appointment = await AppointmentModel.findOne({ _id: id, organizationId });
    if (!appointment) throw new NotFoundError('Appointment');

    if (!['confirmed', 'checked_in', 'requested'].includes(appointment.status)) {
      throw new ValidationError(`Cannot mark no-show for appointment with status: ${appointment.status}`);
    }

    appointment.status = 'no_show';
    await appointment.save();

    // Update linked event
    if (appointment.eventId) {
      await EventModel.updateOne({ _id: appointment.eventId }, { status: 'no_show' });
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'appointment.no_show',
      entityType: 'appointment',
      entityId: id,
      metadata: {},
    });

    return appointment;
  }

  // ============ Rescheduling ============

  async reschedule(
    id: string,
    organizationId: string,
    input: RescheduleInput,
    actorId: string
  ): Promise<IAppointment> {
    const appointment = await AppointmentModel.findOne({ _id: id, organizationId });
    if (!appointment) throw new NotFoundError('Appointment');

    if (['cancelled', 'completed', 'no_show'].includes(appointment.status)) {
      throw new ValidationError(`Cannot reschedule appointment with status: ${appointment.status}`);
    }

    const providerId = input.providerId || appointment.primaryProviderId.toString();

    // Calculate duration
    let totalDuration = 0;
    for (const service of appointment.services) {
      totalDuration += service.duration;
    }

    // Check availability
    const availability = await availabilityService.checkSlotAvailable(
      organizationId,
      providerId,
      input.scheduledStart,
      totalDuration
    );

    if (!availability.available) {
      throw new ConflictError(availability.reason || 'New time slot is not available');
    }

    const oldStart = appointment.scheduledStart;
    const oldEnd = appointment.scheduledEnd;

    appointment.scheduledStart = input.scheduledStart;
    appointment.scheduledEnd = new Date(input.scheduledStart.getTime() + totalDuration * 60 * 1000);

    if (input.providerId) {
      appointment.primaryProviderId = input.providerId as any;
    }

    await appointment.save();

    // Update linked event
    if (appointment.eventId) {
      await EventModel.updateOne(
        { _id: appointment.eventId },
        {
          startAt: appointment.scheduledStart,
          endAt: appointment.scheduledEnd,
        }
      );
    }

    // Send reschedule notification to provider
    const provider = await ServiceProviderModel.findById(appointment.primaryProviderId);
    if (provider?.userId) {
      try {
        const contact = await ContactModel.findById(appointment.contactId);
        const contactName = contact
          ? `${contact.attributes?.firstName || ''} ${contact.attributes?.lastName || ''}`.trim() || 'A client'
          : 'A client';
        const newDateStr = appointment.scheduledStart.toLocaleDateString('en-US', {
          weekday: 'short',
          month: 'short',
          day: 'numeric',
        });
        const newTimeStr = appointment.scheduledStart.toLocaleTimeString('en-US', {
          hour: 'numeric',
          minute: '2-digit',
        });

        await notificationService.send({
          organizationId,
          userId: provider.userId.toString(),
          type: 'event_rescheduled',
          title: 'Appointment Rescheduled',
          message: `${contactName}'s appointment was rescheduled to ${newDateStr} at ${newTimeStr}`,
          entityType: 'appointment',
          entityId: id,
          link: `/appointments`,
          triggeredBy: actorId,
        });
      } catch (err) {
        console.error('[AppointmentService] Failed to send reschedule notification:', err);
      }
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'appointment.reschedule',
      entityType: 'appointment',
      entityId: id,
      metadata: {
        oldStart,
        oldEnd,
        newStart: appointment.scheduledStart,
        newEnd: appointment.scheduledEnd,
        reason: input.reason,
      },
    });

    return appointment;
  }

  // ============ Public Actions (by token) ============

  async cancelByToken(token: string, reason: string): Promise<IAppointment> {
    const appointment = await AppointmentModel.findOne({ confirmationToken: token });
    if (!appointment) throw new NotFoundError('Appointment');

    return this.cancel(
      appointment._id.toString(),
      appointment.organizationId.toString(),
      reason,
      'customer'
    );
  }

  // ============ Helpers ============

  private async sendConfirmationEmail(
    appointment: IAppointment,
    contact: any,
    provider: any | null
  ): Promise<void> {
    const services = appointment.services.map((s) => s.serviceName).join(', ');
    const dateStr = appointment.scheduledStart.toLocaleDateString('en-US', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric',
    });
    const timeStr = appointment.scheduledStart.toLocaleTimeString('en-US', {
      hour: 'numeric',
      minute: '2-digit',
    });

    const providerLine = provider ? `<li><strong>With:</strong> ${provider.displayName}</li>` : '';

    await notificationService.sendEmailDirect({
      to: contact.attributes.email,
      subject: `Appointment Confirmed - ${dateStr} at ${timeStr}`,
      html: `
        <h2>Your Appointment is Confirmed!</h2>
        <p>Hi ${contact.attributes.firstName},</p>
        <p>Your appointment has been confirmed for:</p>
        <ul>
          <li><strong>Date:</strong> ${dateStr}</li>
          <li><strong>Time:</strong> ${timeStr}</li>
          <li><strong>Services:</strong> ${services}</li>
          ${providerLine}
        </ul>
        <p><strong>Confirmation #:</strong> ${appointment.appointmentNumber}</p>
        <p>If you need to cancel or reschedule, please contact us as soon as possible.</p>
      `,
    });

    // Record that confirmation was sent
    appointment.remindersSent.push({
      type: 'confirmation',
      channel: 'email',
      sentAt: new Date(),
    });
    await appointment.save();
  }

  // ============ Stats ============

  async getStats(
    organizationId: string,
    startDate: Date,
    endDate: Date
  ): Promise<{
    total: number;
    completed: number;
    cancelled: number;
    noShow: number;
    revenue: number;
    averageRating: number;
  }> {
    const appointments = await AppointmentModel.aggregate([
      {
        $match: {
          organizationId: organizationId as any,
          scheduledStart: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 },
          revenue: { $sum: '$totalAmount' },
        },
      },
    ]);

    const ratings = await AppointmentModel.aggregate([
      {
        $match: {
          organizationId: organizationId as any,
          scheduledStart: { $gte: startDate, $lte: endDate },
          feedbackRating: { $exists: true, $ne: null },
        },
      },
      {
        $group: {
          _id: null,
          avgRating: { $avg: '$feedbackRating' },
        },
      },
    ]);

    const statusCounts: Record<string, number> = {};
    let totalRevenue = 0;
    for (const apt of appointments) {
      statusCounts[apt._id] = apt.count;
      if (apt._id === 'completed') {
        totalRevenue = apt.revenue;
      }
    }

    return {
      total: Object.values(statusCounts).reduce((a, b) => a + b, 0),
      completed: statusCounts['completed'] || 0,
      cancelled: statusCounts['cancelled'] || 0,
      noShow: statusCounts['no_show'] || 0,
      revenue: totalRevenue,
      averageRating: ratings[0]?.avgRating || 0,
    };
  }
}

export const appointmentService = new AppointmentService();
