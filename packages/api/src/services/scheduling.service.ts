import { EventTypeModel, EventTypeDocument } from '../models/schemas/eventType.schema';
import { ResourceModel, ResourceDocument } from '../models/schemas/resource.schema';
import { EventModel, EventDocument } from '../models/schemas/event.schema';
import { AvailabilityRuleModel, AvailabilityRuleDocument } from '../models/schemas/availabilityRule.schema';
import { GoogleCalendarConnectionModel } from '../models/schemas/googleCalendarConnection.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { NotFoundError, ValidationError, ConflictError } from '../utils/errors';
import { auditService } from './audit.service';
import { googleCalendarService } from './googleCalendar.service';
import { sendEmail } from './email.service';
import { emailTemplate } from '../utils/emailTemplate';
import { generateICS, generateCalendarLinks } from '../utils/ics';
import { format } from 'date-fns';
import type { PaginationParams, EventParticipant, ReminderConfig, TimeSlot } from '@standard/shared';

// ============ Interfaces ============

interface CreateEventTypeInput {
  organizationId: string;
  name: string;
  label: string;
  defaultDuration: number;
  allowedParticipantTypes: string[];
  requiresResource: boolean;
  allowedResourceTypes?: string[];
  reminderDefaults?: ReminderConfig[];
  color?: string;
}

interface CreateResourceInput {
  organizationId: string;
  locationId?: string;
  name: string;
  type: string;
  capacity?: number;
  description?: string;
}

interface CreateEventInput {
  organizationId: string;
  workflowInstanceId?: string;
  workflowStepId?: string;
  eventTypeId?: string;
  title: string;
  description?: string;
  locationId?: string;
  resourceId?: string;
  startAt: Date;
  endAt: Date;
  isAllDay?: boolean;
  participants: EventParticipant[];
  reminders?: ReminderConfig[];
  createdBy: string;
  metadata?: Record<string, unknown>;
}

interface UpdateEventInput {
  title?: string;
  description?: string;
  locationId?: string;
  resourceId?: string;
  startAt?: Date;
  endAt?: Date;
  participants?: EventParticipant[];
  reminders?: ReminderConfig[];
  notes?: string;
}

interface EventQuery extends PaginationParams {
  organizationId: string;
  eventTypeId?: string;
  locationId?: string;
  resourceId?: string;
  userId?: string;
  contactId?: string;
  status?: string;
  startAfter?: Date;
  startBefore?: Date;
}

interface CreateAvailabilityRuleInput {
  organizationId: string;
  locationId?: string;
  resourceId?: string;
  userId?: string;
  name: string;
  slots: TimeSlot[];
  excludeDates?: Date[];
  timezone: string;
  effectiveFrom?: Date;
  effectiveTo?: Date;
}

class SchedulingService {
  // ============ Event Types ============

  async createEventType(input: CreateEventTypeInput, actorId: string): Promise<EventTypeDocument> {
    // Check if type with same name already exists
    const existing = await EventTypeModel.findOne({
      organizationId: input.organizationId,
      name: input.name,
    });
    if (existing) {
      throw new ConflictError(`Event type "${input.label || input.name}" already exists`);
    }

    const eventType = await EventTypeModel.create({
      ...input,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'event_type.create',
      entityType: 'event_type',
      entityId: eventType._id.toString(),
      metadata: { name: input.name },
    });

    return eventType;
  }

  async getEventTypes(organizationId: string, activeOnly: boolean = false): Promise<EventTypeDocument[]> {
    const filter: any = { organizationId };
    if (activeOnly) filter.isActive = true;
    return EventTypeModel.find(filter).sort({ name: 1 }).exec();
  }

  async getEventTypeById(id: string, organizationId: string): Promise<EventTypeDocument> {
    const eventType = await EventTypeModel.findOne({ _id: id, organizationId });
    if (!eventType) throw new NotFoundError('Event type');
    return eventType;
  }

  async updateEventType(
    id: string,
    organizationId: string,
    input: Partial<CreateEventTypeInput> & { isActive?: boolean },
    actorId: string
  ): Promise<EventTypeDocument> {
    const eventType = await EventTypeModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );
    if (!eventType) throw new NotFoundError('Event type');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'event_type.update',
      entityType: 'event_type',
      entityId: id,
      metadata: { changes: input },
    });

    return eventType;
  }

  // ============ Resources ============

  async createResource(input: CreateResourceInput, actorId: string): Promise<ResourceDocument> {
    const resource = await ResourceModel.create({
      ...input,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'resource.create',
      entityType: 'resource',
      entityId: resource._id.toString(),
      metadata: { name: input.name, type: input.type },
    });

    return resource;
  }

  async getResources(
    organizationId: string,
    type?: string,
    locationId?: string,
    activeOnly: boolean = false
  ): Promise<ResourceDocument[]> {
    const filter: any = { organizationId };
    if (type) filter.type = type;
    if (locationId) filter.locationId = locationId;
    if (activeOnly) filter.isActive = true;
    return ResourceModel.find(filter).sort({ name: 1 }).exec();
  }

  async getResourceById(id: string, organizationId: string): Promise<ResourceDocument> {
    const resource = await ResourceModel.findOne({ _id: id, organizationId });
    if (!resource) throw new NotFoundError('Resource');
    return resource;
  }

  async updateResource(
    id: string,
    organizationId: string,
    input: Partial<CreateResourceInput> & { isActive?: boolean },
    actorId: string
  ): Promise<ResourceDocument> {
    const resource = await ResourceModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );
    if (!resource) throw new NotFoundError('Resource');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'resource.update',
      entityType: 'resource',
      entityId: id,
      metadata: { changes: input },
    });

    return resource;
  }

  // ============ Events ============

  async createEvent(input: CreateEventInput, actorId: string): Promise<EventDocument> {
    // Verify event type exists if provided
    let eventType = null;
    if (input.eventTypeId) {
      eventType = await EventTypeModel.findOne({
        _id: input.eventTypeId,
        organizationId: input.organizationId,
        isActive: true,
      });
      if (!eventType) throw new NotFoundError('Event type');
    }

    // Check for resource conflicts if resource is specified
    if (input.resourceId) {
      const conflict = await this.checkResourceConflict(
        input.organizationId,
        input.resourceId,
        input.startAt,
        input.endAt
      );
      if (conflict) {
        throw new ConflictError('Resource is not available at this time');
      }
    }

    const event = await EventModel.create({
      ...input,
      status: 'scheduled',
      reminders: input.reminders || eventType?.reminderDefaults || [],
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'event.create',
      entityType: 'event',
      entityId: event._id.toString(),
      metadata: {
        title: input.title,
        eventTypeId: input.eventTypeId,
        startAt: input.startAt,
      },
    });

    // Sync to Google Calendar (non-blocking) - sync to creator's calendar
    this.syncEventToGoogleCalendar(input.organizationId, event._id.toString(), input.createdBy, 'push');

    // Send email invitations to external participants (non-blocking)
    this.sendEventInvitations(event, input.organizationId).catch(err => {
      console.error('Failed to send event invitations:', err);
    });

    return event;
  }

  /**
   * Send email invitations to all participants (external, contacts, and internal)
   */
  private async sendEventInvitations(event: EventDocument, organizationId: string): Promise<void> {
    const participants = event.participants || [];
    if (participants.length === 0) return;

    // Import models needed for lookups
    const { ContactModel } = await import('../models/schemas/contact.schema');
    const { UserModel } = await import('../models/schemas/user.schema');

    // Build list of emails to send
    const emailRecipients: Array<{ email: string; name: string }> = [];

    for (const participant of participants) {
      if (participant.type === 'external' && participant.externalEmail) {
        emailRecipients.push({
          email: participant.externalEmail,
          name: participant.externalName || participant.externalEmail.split('@')[0],
        });
      } else if (participant.type === 'contact' && participant.contactId) {
        const contact = await ContactModel.findById(participant.contactId).select('attributes');
        if (contact?.attributes?.email) {
          const firstName = contact.attributes.firstName as string || '';
          const lastName = contact.attributes.lastName as string || '';
          emailRecipients.push({
            email: contact.attributes.email as string,
            name: `${firstName} ${lastName}`.trim() || contact.attributes.email as string,
          });
        }
      } else if (participant.type === 'internal' && participant.userId) {
        const user = await UserModel.findById(participant.userId).select('email firstName lastName');
        if (user?.email) {
          emailRecipients.push({
            email: user.email,
            name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email,
          });
        }
      }
    }

    if (emailRecipients.length === 0) return;

    // Get organization info for the email
    const org = await OrganizationModel.findById(organizationId).select('displayName');
    const orgName = org?.displayName || 'Suitenote';

    const startDate = new Date(event.startAt);
    const endDate = new Date(event.endAt);
    const formattedDate = format(startDate, 'EEEE, MMMM d, yyyy');
    const formattedTime = event.isAllDay
      ? 'All day'
      : `${format(startDate, 'h:mm a')} - ${format(endDate, 'h:mm a')}`;

    // Generate ICS file content
    const icsContent = generateICS({
      uid: `${event._id}@suitenote.com`,
      title: event.title,
      description: event.description,
      location: event.location,
      startAt: startDate,
      endAt: endDate,
      isAllDay: event.isAllDay,
      conferenceLink: event.conferenceLink,
      conferenceType: event.conferenceType,
    });

    // Generate calendar links
    const calendarLinks = generateCalendarLinks({
      uid: `${event._id}@suitenote.com`,
      title: event.title,
      description: event.description,
      location: event.location,
      startAt: startDate,
      endAt: endDate,
      isAllDay: event.isAllDay,
      conferenceLink: event.conferenceLink,
      conferenceType: event.conferenceType,
    });

    // Convert ICS content to base64 for email attachment
    const icsBase64 = Buffer.from(icsContent, 'utf-8').toString('base64');

    for (const recipient of emailRecipients) {
      const { email, name } = recipient;

      // Build event details
      const eventDetails: Array<{ label: string; value: string }> = [
        { label: 'Event', value: event.title },
        { label: 'Date', value: formattedDate },
        { label: 'Time', value: formattedTime },
      ];

      if (event.location) {
        eventDetails.push({ label: 'Location', value: event.location });
      }

      // Build conference link section
      let conferenceSection = '';
      if (event.conferenceLink) {
        const conferenceLabel = event.conferenceType === 'google_meet' ? 'Google Meet' :
                               event.conferenceType === 'zoom' ? 'Zoom' :
                               event.conferenceType === 'teams' ? 'Microsoft Teams' :
                               'Video Conference';
        conferenceSection = emailTemplate.infoBox(
          `<strong>${conferenceLabel}:</strong> <a href="${event.conferenceLink}" style="color: #2563eb;">${event.conferenceLink}</a>`,
          'success'
        );
      }

      // Build content
      const content = `
        ${emailTemplate.greeting(name)}
        ${emailTemplate.paragraph(`You've been invited to an event by <strong>${orgName}</strong>.`)}
        ${emailTemplate.detailsTable(eventDetails)}
        ${conferenceSection}
        ${event.description ? emailTemplate.paragraph(`<strong>Description:</strong> ${event.description}`) : ''}
        ${emailTemplate.divider()}
        <p style="margin: 0 0 12px 0; font-size: 14px; font-weight: 600; color: #374151;">Add to your calendar:</p>
        <table cellpadding="0" cellspacing="0" style="margin-bottom: 8px;">
          <tr>
            <td style="padding-right: 8px;">
              <a href="${calendarLinks.google}" target="_blank" style="display: inline-block; background-color: #4285f4; color: #ffffff; text-decoration: none; padding: 8px 14px; border-radius: 6px; font-size: 12px; font-weight: 500;">Google</a>
            </td>
            <td style="padding-right: 8px;">
              <a href="${calendarLinks.outlook}" target="_blank" style="display: inline-block; background-color: #0078d4; color: #ffffff; text-decoration: none; padding: 8px 14px; border-radius: 6px; font-size: 12px; font-weight: 500;">Outlook</a>
            </td>
            <td style="padding-right: 8px;">
              <a href="${calendarLinks.office365}" target="_blank" style="display: inline-block; background-color: #d83b01; color: #ffffff; text-decoration: none; padding: 8px 14px; border-radius: 6px; font-size: 12px; font-weight: 500;">Office 365</a>
            </td>
            <td>
              <a href="${calendarLinks.yahoo}" target="_blank" style="display: inline-block; background-color: #720e9e; color: #ffffff; text-decoration: none; padding: 8px 14px; border-radius: 6px; font-size: 12px; font-weight: 500;">Yahoo</a>
            </td>
          </tr>
        </table>
        <p style="margin: 0; font-size: 12px; color: #64748b;">Or download the attached .ics file to add to any calendar app.</p>
      `;

      const htmlBody = emailTemplate.wrap({
        content,
        title: 'Event Invitation',
        ctaButton: event.conferenceLink ? {
          text: 'Join Meeting',
          url: event.conferenceLink,
        } : undefined,
        organizationName: orgName,
      });

      const textBody = `
Event Invitation

Hi ${name},

You've been invited to an event by ${orgName}.

${event.title}
Date: ${formattedDate}
Time: ${formattedTime}
${event.location ? `Location: ${event.location}` : ''}
${event.conferenceLink ? `Join: ${event.conferenceLink}` : ''}
${event.description ? `\nDescription: ${event.description}` : ''}

ADD TO YOUR CALENDAR:
- Google Calendar: ${calendarLinks.google}
- Outlook: ${calendarLinks.outlook}
- Office 365: ${calendarLinks.office365}
- Yahoo: ${calendarLinks.yahoo}

Or open the attached .ics file to add to any calendar app.

---
Sent via ${orgName}
      `.trim();

      try {
        await sendEmail({
          to: email,
          subject: `Event Invitation: ${event.title}`,
          htmlBody,
          textBody,
          attachments: [
            {
              name: 'invite.ics',
              content: icsBase64,
              contentType: 'text/calendar; method=REQUEST',
            },
          ],
        });
        console.log(`Sent event invitation to ${email} for event ${event._id}`);
      } catch (err) {
        console.error(`Failed to send invitation to ${email}:`, err);
      }
    }
  }

  async getEventById(id: string, organizationId: string): Promise<EventDocument> {
    const event = await EventModel.findOne({ _id: id, organizationId })
      .populate('eventTypeId', 'name label color')
      .populate('locationId', 'name')
      .populate('resourceId', 'name type')
      .populate('createdBy', 'firstName lastName')
      .populate('participants.userId', 'firstName lastName email')
      .populate('participants.contactId', 'attributes.firstName attributes.lastName attributes.email');
    if (!event) throw new NotFoundError('Event');
    return event;
  }

  async queryEvents(query: EventQuery): Promise<{ events: EventDocument[]; total: number }> {
    const {
      organizationId,
      eventTypeId,
      locationId,
      resourceId,
      userId,
      contactId,
      status,
      startAfter,
      startBefore,
      page = 1,
      limit = 50,
      sortBy = 'startAt',
      sortOrder = 'asc',
    } = query;

    const filter: any = { organizationId };

    if (eventTypeId) filter.eventTypeId = eventTypeId;
    if (locationId) filter.locationId = locationId;
    if (resourceId) filter.resourceId = resourceId;
    if (status) filter.status = status;

    if (userId) {
      // Show events where user is either a participant OR the creator
      filter.$or = [
        { 'participants.userId': userId },
        { createdBy: userId },
      ];
    }

    if (contactId) {
      filter['participants.type'] = 'contact';
      filter['participants.contactId'] = contactId;
    }

    if (startAfter || startBefore) {
      filter.startAt = {};
      if (startAfter) filter.startAt.$gte = startAfter;
      if (startBefore) filter.startAt.$lte = startBefore;
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [events, total] = await Promise.all([
      EventModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('eventTypeId', 'name label color')
        .populate('locationId', 'name')
        .populate('resourceId', 'name type')
        .populate('participants.userId', 'firstName lastName email')
        .populate('participants.contactId', 'attributes.firstName attributes.lastName attributes.email')
        .exec(),
      EventModel.countDocuments(filter),
    ]);

    return { events, total };
  }

  async getEventsForCalendar(
    organizationId: string,
    startDate: Date,
    endDate: Date,
    userId?: string,
    locationId?: string
  ): Promise<EventDocument[]> {
    const filter: any = {
      organizationId,
      startAt: { $lte: endDate },
      endAt: { $gte: startDate },
      status: { $nin: ['cancelled'] },
    };

    if (userId) {
      filter.$or = [
        { 'participants.userId': userId },
        { createdBy: userId },
      ];
    }

    if (locationId) {
      filter.locationId = locationId;
    }

    return EventModel.find(filter)
      .sort({ startAt: 1 })
      .populate('eventTypeId', 'name label color')
      .populate('locationId', 'name')
      .populate('resourceId', 'name')
      .exec();
  }

  async updateEvent(
    id: string,
    organizationId: string,
    input: UpdateEventInput,
    actorId: string
  ): Promise<EventDocument> {
    const event = await EventModel.findOne({ _id: id, organizationId });
    if (!event) throw new NotFoundError('Event');

    if (event.status === 'cancelled' || event.status === 'completed') {
      throw new ValidationError(`Cannot update ${event.status} event`);
    }

    // Check for resource conflicts if changing time or resource
    if (input.resourceId || input.startAt || input.endAt) {
      const resourceId = input.resourceId || event.resourceId?.toString();
      const startAt = input.startAt || event.startAt;
      const endAt = input.endAt || event.endAt;

      if (resourceId) {
        const conflict = await this.checkResourceConflict(
          organizationId,
          resourceId,
          startAt,
          endAt,
          id
        );
        if (conflict) {
          throw new ConflictError('Resource is not available at this time');
        }
      }
    }

    Object.assign(event, input);
    await event.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'event.update',
      entityType: 'event',
      entityId: id,
      metadata: { changes: input },
    });

    // Sync to Google Calendar (non-blocking) - sync to creator's calendar
    const creatorId = event.createdBy?.toString();
    if (creatorId) {
      this.syncEventToGoogleCalendar(organizationId, id, creatorId, 'push');
    }

    return event;
  }

  async confirmEvent(id: string, organizationId: string, actorId: string): Promise<EventDocument> {
    const event = await EventModel.findOne({ _id: id, organizationId });
    if (!event) throw new NotFoundError('Event');

    if (event.status !== 'scheduled') {
      throw new ValidationError(`Cannot confirm event with status: ${event.status}`);
    }

    event.status = 'confirmed';
    await event.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'event.confirm',
      entityType: 'event',
      entityId: id,
      metadata: {},
    });

    return event;
  }

  async startEvent(id: string, organizationId: string, actorId: string): Promise<EventDocument> {
    const event = await EventModel.findOne({ _id: id, organizationId });
    if (!event) throw new NotFoundError('Event');

    if (!['scheduled', 'confirmed'].includes(event.status)) {
      throw new ValidationError(`Cannot start event with status: ${event.status}`);
    }

    event.status = 'in_progress';
    await event.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'event.start',
      entityType: 'event',
      entityId: id,
      metadata: {},
    });

    return event;
  }

  async completeEvent(
    id: string,
    organizationId: string,
    notes: string | undefined,
    actorId: string
  ): Promise<EventDocument> {
    const event = await EventModel.findOne({ _id: id, organizationId });
    if (!event) throw new NotFoundError('Event');

    if (event.status === 'cancelled' || event.status === 'completed') {
      throw new ValidationError(`Cannot complete event with status: ${event.status}`);
    }

    event.status = 'completed';
    event.completedAt = new Date();
    if (notes) event.notes = notes;
    await event.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'event.complete',
      entityType: 'event',
      entityId: id,
      metadata: { notes },
    });

    return event;
  }

  async cancelEvent(
    id: string,
    organizationId: string,
    reason: string,
    actorId: string
  ): Promise<EventDocument> {
    const event = await EventModel.findOne({ _id: id, organizationId });
    if (!event) throw new NotFoundError('Event');

    if (event.status === 'cancelled' || event.status === 'completed') {
      throw new ValidationError(`Cannot cancel event with status: ${event.status}`);
    }

    event.status = 'cancelled';
    event.cancelledAt = new Date();
    event.cancelledBy = actorId as any;
    event.cancelReason = reason;
    await event.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'event.cancel',
      entityType: 'event',
      entityId: id,
      metadata: { reason },
    });

    // Delete from Google Calendar (non-blocking) - delete from creator's calendar
    if (event.googleCalendarEventId) {
      const creatorId = event.createdBy?.toString();
      if (creatorId) {
        this.syncEventToGoogleCalendar(organizationId, id, creatorId, 'delete', event.googleCalendarEventId);
      }
    }

    return event;
  }

  async markNoShow(id: string, organizationId: string, actorId: string): Promise<EventDocument> {
    const event = await EventModel.findOne({ _id: id, organizationId });
    if (!event) throw new NotFoundError('Event');

    event.status = 'no_show';
    await event.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'event.no_show',
      entityType: 'event',
      entityId: id,
      metadata: {},
    });

    return event;
  }

  async deleteEvent(id: string, organizationId: string, actorId: string): Promise<void> {
    const event = await EventModel.findOne({ _id: id, organizationId });
    if (!event) throw new NotFoundError('Event');

    // Delete from Google Calendar first (non-blocking) - delete from creator's calendar
    if (event.googleCalendarEventId) {
      const creatorId = event.createdBy?.toString();
      if (creatorId) {
        this.syncEventToGoogleCalendar(organizationId, id, creatorId, 'delete', event.googleCalendarEventId);
      }
    }

    await EventModel.deleteOne({ _id: id, organizationId });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'event.delete',
      entityType: 'event',
      entityId: id,
      metadata: { title: event.title },
    });
  }

  async updateParticipantStatus(
    eventId: string,
    organizationId: string,
    participantId: string, // userId or contactId
    participantType: 'internal' | 'contact',
    status: 'confirmed' | 'declined' | 'tentative'
  ): Promise<EventDocument> {
    const event = await EventModel.findOne({ _id: eventId, organizationId });
    if (!event) throw new NotFoundError('Event');

    const participant = event.participants.find((p) => {
      if (participantType === 'internal') {
        return p.type === 'internal' && p.userId?.toString() === participantId;
      } else {
        return p.type === 'contact' && p.contactId?.toString() === participantId;
      }
    });

    if (!participant) throw new NotFoundError('Participant');

    participant.status = status;
    participant.respondedAt = new Date();
    await event.save();

    return event;
  }

  // ============ Availability Rules ============

  async createAvailabilityRule(
    input: CreateAvailabilityRuleInput,
    actorId: string
  ): Promise<AvailabilityRuleDocument> {
    const rule = await AvailabilityRuleModel.create({
      ...input,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'availability_rule.create',
      entityType: 'availability_rule',
      entityId: rule._id.toString(),
      metadata: { name: input.name },
    });

    return rule;
  }

  async getAvailabilityRules(
    organizationId: string,
    locationId?: string,
    resourceId?: string,
    userId?: string
  ): Promise<AvailabilityRuleDocument[]> {
    const filter: any = { organizationId, isActive: true };
    if (locationId) filter.locationId = locationId;
    if (resourceId) filter.resourceId = resourceId;
    if (userId) filter.userId = userId;
    return AvailabilityRuleModel.find(filter).exec();
  }

  async updateAvailabilityRule(
    id: string,
    organizationId: string,
    input: Partial<CreateAvailabilityRuleInput> & { isActive?: boolean },
    actorId: string
  ): Promise<AvailabilityRuleDocument> {
    const rule = await AvailabilityRuleModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );
    if (!rule) throw new NotFoundError('Availability rule');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'availability_rule.update',
      entityType: 'availability_rule',
      entityId: id,
      metadata: { changes: input },
    });

    return rule;
  }

  async deleteAvailabilityRule(id: string, organizationId: string, actorId: string): Promise<void> {
    const result = await AvailabilityRuleModel.deleteOne({ _id: id, organizationId });
    if (result.deletedCount === 0) throw new NotFoundError('Availability rule');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'availability_rule.delete',
      entityType: 'availability_rule',
      entityId: id,
      metadata: {},
    });
  }

  // ============ Helpers ============

  /**
   * Sync event to Google Calendar if the event creator has Google Calendar connected
   * Non-blocking - errors are logged but don't fail the operation
   */
  private async syncEventToGoogleCalendar(
    organizationId: string,
    eventId: string,
    userId: string,
    action: 'push' | 'delete',
    googleCalendarEventId?: string
  ): Promise<void> {
    // Check if Google Calendar is connected for this user
    const connection = await GoogleCalendarConnectionModel.findOne({
      organizationId,
      userId,
      isActive: true,
      syncEnabled: true,
    });

    if (!connection) {
      return; // No Google Calendar connection for this user, skip sync
    }

    try {
      if (action === 'push') {
        await googleCalendarService.pushEventToGoogle(organizationId, userId, eventId);
      } else if (action === 'delete' && googleCalendarEventId) {
        await googleCalendarService.deleteEventFromGoogle(organizationId, userId, googleCalendarEventId);
      }
    } catch (err) {
      // Log error but don't fail the main operation
      console.error(`Google Calendar sync failed (${action}):`, err);
    }
  }

  private async checkResourceConflict(
    organizationId: string,
    resourceId: string,
    startAt: Date,
    endAt: Date,
    excludeEventId?: string
  ): Promise<boolean> {
    const filter: any = {
      organizationId,
      resourceId,
      status: { $nin: ['cancelled'] },
      $or: [
        { startAt: { $lt: endAt, $gte: startAt } },
        { endAt: { $gt: startAt, $lte: endAt } },
        { startAt: { $lte: startAt }, endAt: { $gte: endAt } },
      ],
    };

    if (excludeEventId) {
      filter._id = { $ne: excludeEventId };
    }

    const conflict = await EventModel.findOne(filter);
    return !!conflict;
  }

  // ============ Stats ============

  async getEventCountsByStatus(organizationId: string): Promise<Map<string, number>> {
    const results = await EventModel.aggregate([
      { $match: { organizationId: organizationId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    results.forEach((r) => countMap.set(r._id, r.count));
    return countMap;
  }

  async getUpcomingEventsCount(organizationId: string, userId?: string): Promise<number> {
    const filter: any = {
      organizationId,
      startAt: { $gte: new Date() },
      status: { $in: ['scheduled', 'confirmed'] },
    };

    if (userId) {
      filter.$or = [
        { 'participants.userId': userId },
        { createdBy: userId },
      ];
    }

    return EventModel.countDocuments(filter);
  }
}

export const schedulingService = new SchedulingService();
