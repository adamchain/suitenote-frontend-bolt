import { ServiceProviderModel, IServiceProvider, IProviderShift } from '../models/schemas/serviceProvider.schema';
import { ScheduleOverrideModel } from '../models/schemas/scheduleOverride.schema';
import { AppointmentModel } from '../models/schemas/appointment.schema';
import { BookingSettingsModel } from '../models/schemas/bookingSettings.schema';
import { ServiceModel } from '../models/schemas/service.schema';
import { NotFoundError } from '../utils/errors';

// ============ Interfaces ============

export interface AvailableSlot {
  date: string; // "2024-03-15"
  time: string; // "09:00"
  endTime: string; // "10:30"
  providerId: string;
  providerName: string;
  available: boolean;
}

export interface DayAvailability {
  date: string;
  slots: AvailableSlot[];
}

interface GetAvailabilityInput {
  organizationId: string;
  serviceIds: string[];
  providerId?: string;
  locationId?: string;
  startDate: Date;
  endDate: Date;
  timezone?: string;
}

interface ProviderDaySchedule {
  workingHours: Array<{ start: string; end: string }>;
  appointments: Array<{ start: Date; end: Date }>;
  overrides: Array<{ type: string; start: Date; end: Date; customHours?: Array<{ start: string; end: string }> }>;
}

class AvailabilityService {
  /**
   * Get available time slots for booking
   */
  async getAvailableSlots(input: GetAvailabilityInput): Promise<DayAvailability[]> {
    const { organizationId, serviceIds, providerId, locationId, startDate, endDate } = input;

    // Get booking settings
    const settings = await this.getOrCreateBookingSettings(organizationId);

    // Calculate total duration needed
    const services = await ServiceModel.find({
      _id: { $in: serviceIds },
      organizationId,
    });

    if (services.length !== serviceIds.length) {
      throw new NotFoundError('One or more services');
    }

    let totalDuration = 0;
    for (const service of services) {
      totalDuration += service.bufferBefore + service.duration + service.bufferAfter;
    }

    // Add default buffer between appointments
    totalDuration += settings.defaultBufferBetweenAppointments;

    // Get eligible providers
    let providers: IServiceProvider[];
    if (providerId) {
      const provider = await ServiceProviderModel.findOne({
        _id: providerId,
        organizationId,
        status: 'active',
        allowOnlineBooking: true,
        serviceIds: { $all: serviceIds },
      });
      if (!provider) throw new NotFoundError('Service provider');
      providers = [provider];
    } else {
      // Get all providers who can do all requested services
      providers = await ServiceProviderModel.find({
        organizationId,
        status: 'active',
        allowOnlineBooking: true,
        acceptsNewClients: true,
        serviceIds: { $all: serviceIds },
        ...(locationId ? { locationIds: locationId } : {}),
      });
    }

    if (providers.length === 0) {
      return [];
    }

    // Calculate available slots for each day
    const result: DayAvailability[] = [];
    const currentDate = new Date(startDate);
    currentDate.setHours(0, 0, 0, 0);

    const endDateCopy = new Date(endDate);
    endDateCopy.setHours(23, 59, 59, 999);

    while (currentDate <= endDateCopy) {
      const daySlots = await this.getSlotsForDay(
        organizationId,
        providers,
        currentDate,
        totalDuration,
        settings.bookingTimeSlotInterval,
        settings.minAdvanceBooking
      );

      if (daySlots.length > 0) {
        result.push({
          date: currentDate.toISOString().split('T')[0],
          slots: daySlots,
        });
      }

      currentDate.setDate(currentDate.getDate() + 1);
    }

    return result;
  }

  /**
   * Get available slots for a specific day
   */
  private async getSlotsForDay(
    organizationId: string,
    providers: IServiceProvider[],
    date: Date,
    durationMinutes: number,
    slotInterval: number,
    minAdvanceHours: number
  ): Promise<AvailableSlot[]> {
    const slots: AvailableSlot[] = [];
    const dayOfWeek = date.getDay();
    const dateStr = date.toISOString().split('T')[0];

    // Calculate minimum booking time
    const now = new Date();
    const minBookingTime = new Date(now.getTime() + minAdvanceHours * 60 * 60 * 1000);

    for (const provider of providers) {
      // Get provider's schedule for this day
      const daySchedule = provider.defaultSchedule.get(dayOfWeek.toString());
      if (!daySchedule?.enabled || daySchedule.shifts.length === 0) {
        continue;
      }

      // Get overrides for this day
      const overrides = await ScheduleOverrideModel.find({
        organizationId,
        providerId: provider._id,
        startDate: { $lte: new Date(date.getTime() + 24 * 60 * 60 * 1000) },
        endDate: { $gte: date },
      });

      // Check if day is blocked
      const blockedOverride = overrides.find(
        (o) => (o.type === 'time_off' || o.type === 'blocked') && o.isAllDay
      );
      if (blockedOverride) {
        continue;
      }

      // Get existing appointments for this day
      const dayStart = new Date(date);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(date);
      dayEnd.setHours(23, 59, 59, 999);

      const appointments = await AppointmentModel.find({
        organizationId,
        primaryProviderId: provider._id,
        scheduledStart: { $gte: dayStart, $lte: dayEnd },
        status: { $nin: ['cancelled', 'no_show'] },
      }).select('scheduledStart scheduledEnd');

      // Determine working hours (use special hours if available)
      const specialHoursOverride = overrides.find((o) => o.type === 'special_hours');
      const workingShifts = specialHoursOverride?.customHours || daySchedule.shifts;

      // Generate slots for each shift
      for (const shift of workingShifts) {
        const [startHour, startMin] = shift.start.split(':').map(Number);
        const [endHour, endMin] = shift.end.split(':').map(Number);

        let slotStart = new Date(date);
        slotStart.setHours(startHour, startMin, 0, 0);

        const shiftEnd = new Date(date);
        shiftEnd.setHours(endHour, endMin, 0, 0);

        while (slotStart.getTime() + durationMinutes * 60 * 1000 <= shiftEnd.getTime()) {
          const slotEnd = new Date(slotStart.getTime() + durationMinutes * 60 * 1000);

          // Check if slot is in the past or too soon
          if (slotStart < minBookingTime) {
            slotStart = new Date(slotStart.getTime() + slotInterval * 60 * 1000);
            continue;
          }

          // Check for conflicts with existing appointments
          const hasConflict = appointments.some((apt) => {
            const aptStart = new Date(apt.scheduledStart);
            const aptEnd = new Date(apt.scheduledEnd);
            return slotStart < aptEnd && slotEnd > aptStart;
          });

          // Check for partial time-off blocks
          const hasTimeOffConflict = overrides.some((o) => {
            if (o.type !== 'time_off' && o.type !== 'blocked') return false;
            if (o.isAllDay) return false; // Already handled above
            return slotStart < o.endDate && slotEnd > o.startDate;
          });

          if (!hasConflict && !hasTimeOffConflict) {
            slots.push({
              date: dateStr,
              time: `${String(slotStart.getHours()).padStart(2, '0')}:${String(slotStart.getMinutes()).padStart(2, '0')}`,
              endTime: `${String(slotEnd.getHours()).padStart(2, '0')}:${String(slotEnd.getMinutes()).padStart(2, '0')}`,
              providerId: provider._id.toString(),
              providerName: provider.displayName,
              available: true,
            });
          }

          slotStart = new Date(slotStart.getTime() + slotInterval * 60 * 1000);
        }
      }
    }

    // Sort by time, then by provider name
    slots.sort((a, b) => {
      if (a.time !== b.time) return a.time.localeCompare(b.time);
      return a.providerName.localeCompare(b.providerName);
    });

    return slots;
  }

  /**
   * Check if a specific slot is available
   */
  async checkSlotAvailable(
    organizationId: string,
    providerId: string,
    startTime: Date,
    durationMinutes: number
  ): Promise<{ available: boolean; reason?: string }> {
    const provider = await ServiceProviderModel.findOne({
      _id: providerId,
      organizationId,
    });

    if (!provider) {
      return { available: false, reason: 'Provider not found' };
    }

    if (provider.status !== 'active') {
      return { available: false, reason: 'Provider is not active' };
    }

    const endTime = new Date(startTime.getTime() + durationMinutes * 60 * 1000);
    const dayOfWeek = startTime.getDay();

    // Check provider's schedule
    const daySchedule = provider.defaultSchedule.get(dayOfWeek.toString());
    if (!daySchedule?.enabled) {
      return { available: false, reason: 'Provider does not work on this day' };
    }

    // Check if time falls within working hours
    const timeStr = `${String(startTime.getHours()).padStart(2, '0')}:${String(startTime.getMinutes()).padStart(2, '0')}`;
    const endTimeStr = `${String(endTime.getHours()).padStart(2, '0')}:${String(endTime.getMinutes()).padStart(2, '0')}`;

    const withinShift = daySchedule.shifts.some((shift) => {
      return timeStr >= shift.start && endTimeStr <= shift.end;
    });

    if (!withinShift) {
      return { available: false, reason: 'Time is outside provider working hours' };
    }

    // Check for time-off overrides
    const override = await ScheduleOverrideModel.findOne({
      organizationId,
      providerId,
      type: { $in: ['time_off', 'blocked'] },
      startDate: { $lte: endTime },
      endDate: { $gte: startTime },
    });

    if (override) {
      return { available: false, reason: 'Provider has time off during this period' };
    }

    // Check for existing appointments
    const conflict = await AppointmentModel.findOne({
      organizationId,
      primaryProviderId: providerId,
      scheduledStart: { $lt: endTime },
      scheduledEnd: { $gt: startTime },
      status: { $nin: ['cancelled', 'no_show'] },
    });

    if (conflict) {
      return { available: false, reason: 'Time slot is already booked' };
    }

    return { available: true };
  }

  /**
   * Get provider's schedule for a date range (for calendar view)
   */
  async getProviderSchedule(
    organizationId: string,
    providerId: string,
    startDate: Date,
    endDate: Date
  ): Promise<Record<string, ProviderDaySchedule>> {
    const provider = await ServiceProviderModel.findOne({ _id: providerId, organizationId });
    if (!provider) throw new NotFoundError('Service provider');

    // Get overrides for the period
    const overrides = await ScheduleOverrideModel.find({
      organizationId,
      providerId,
      startDate: { $lte: endDate },
      endDate: { $gte: startDate },
    });

    // Get appointments for the period
    const appointments = await AppointmentModel.find({
      organizationId,
      primaryProviderId: providerId,
      scheduledStart: { $gte: startDate, $lte: endDate },
      status: { $nin: ['cancelled'] },
    }).select('scheduledStart scheduledEnd status');

    const result: Record<string, ProviderDaySchedule> = {};
    const currentDate = new Date(startDate);

    while (currentDate <= endDate) {
      const dateStr = currentDate.toISOString().split('T')[0];
      const dayOfWeek = currentDate.getDay();
      const daySchedule = provider.defaultSchedule.get(dayOfWeek.toString());

      const dayStart = new Date(currentDate);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(currentDate);
      dayEnd.setHours(23, 59, 59, 999);

      // Filter overrides for this day
      const dayOverrides = overrides
        .filter((o) => o.startDate <= dayEnd && o.endDate >= dayStart)
        .map((o) => ({
          type: o.type,
          start: o.startDate,
          end: o.endDate,
          customHours: o.customHours,
        }));

      // Filter appointments for this day
      const dayAppointments = appointments
        .filter((a) => a.scheduledStart >= dayStart && a.scheduledStart <= dayEnd)
        .map((a) => ({
          start: a.scheduledStart,
          end: a.scheduledEnd,
        }));

      result[dateStr] = {
        workingHours: daySchedule?.enabled ? daySchedule.shifts : [],
        appointments: dayAppointments,
        overrides: dayOverrides,
      };

      currentDate.setDate(currentDate.getDate() + 1);
    }

    return result;
  }

  /**
   * Get or create booking settings with defaults
   */
  async getOrCreateBookingSettings(organizationId: string) {
    let settings = await BookingSettingsModel.findOne({ organizationId });

    if (!settings) {
      settings = await BookingSettingsModel.create({ organizationId });
    }

    return settings;
  }
}

export const availabilityService = new AvailabilityService();
