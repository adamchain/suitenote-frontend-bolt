import {
  ServiceProviderModel,
  IServiceProvider,
  IProviderSchedule,
} from '../models/schemas/serviceProvider.schema';
import { ScheduleOverrideModel, IScheduleOverride } from '../models/schemas/scheduleOverride.schema';
import { AppointmentModel } from '../models/schemas/appointment.schema';
import { UserModel } from '../models/schemas/user.schema';
import { NotFoundError, ConflictError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';

// ============ Interfaces ============

interface CreateProviderInput {
  organizationId: string;
  userId: string;
  displayName: string;
  title?: string;
  bio?: string;
  profileImageUrl?: string;
  specialties?: string[];
  credentials?: string[];
  locationIds?: string[];
  defaultSchedule?: IProviderSchedule;
  timezone?: string;
  bookingBuffer?: number;
  maxDailyAppointments?: number;
  serviceIds?: string[];
  commissionRate?: number;
  commissionRuleId?: string;
  acceptsNewClients?: boolean;
  allowOnlineBooking?: boolean;
  sortOrder?: number;
}

interface UpdateProviderInput {
  displayName?: string;
  title?: string;
  bio?: string;
  profileImageUrl?: string;
  specialties?: string[];
  credentials?: string[];
  locationIds?: string[];
  timezone?: string;
  bookingBuffer?: number;
  maxDailyAppointments?: number;
  serviceIds?: string[];
  commissionRate?: number;
  commissionRuleId?: string;
  status?: 'active' | 'inactive' | 'on_leave';
  acceptsNewClients?: boolean;
  allowOnlineBooking?: boolean;
  sortOrder?: number;
}

interface ProviderQuery {
  organizationId: string;
  status?: 'active' | 'inactive' | 'on_leave';
  locationId?: string;
  serviceId?: string;
  allowOnlineBooking?: boolean;
  page?: number;
  limit?: number;
}

interface CreateTimeOffInput {
  organizationId: string;
  providerId: string;
  type: 'time_off' | 'special_hours' | 'blocked';
  startDate: Date;
  endDate: Date;
  customHours?: Array<{ start: string; end: string }>;
  reason?: string;
  isAllDay?: boolean;
}

interface ProviderStats {
  totalAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  noShowAppointments: number;
  totalRevenue: number;
  averageRating: number;
  ratingCount: number;
  utilizationRate: number;
  mostPopularServices: Array<{ serviceId: string; serviceName: string; count: number }>;
}

class ServiceProviderService {
  // ============ CRUD ============

  async create(input: CreateProviderInput, actorId: string): Promise<IServiceProvider> {
    // Verify user exists
    const user = await UserModel.findOne({
      _id: input.userId,
      organizationId: input.organizationId,
    });
    if (!user) throw new NotFoundError('User');

    // Check for duplicate provider for this user
    const existing = await ServiceProviderModel.findOne({
      organizationId: input.organizationId,
      userId: input.userId,
    });
    if (existing) {
      throw new ConflictError('A service provider profile already exists for this user');
    }

    // Get next sort order if not provided
    if (input.sortOrder === undefined) {
      const maxSort = await ServiceProviderModel.findOne({ organizationId: input.organizationId })
        .sort({ sortOrder: -1 })
        .select('sortOrder');
      input.sortOrder = (maxSort?.sortOrder ?? -1) + 1;
    }

    const provider = await ServiceProviderModel.create({
      ...input,
      startDate: new Date(),
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'service_provider.create',
      entityType: 'service_provider',
      entityId: provider._id.toString(),
      metadata: { displayName: input.displayName, userId: input.userId },
    });

    return provider;
  }

  async getProviders(query: ProviderQuery): Promise<{ providers: IServiceProvider[]; total: number }> {
    const {
      organizationId,
      status,
      locationId,
      serviceId,
      allowOnlineBooking,
      page = 1,
      limit = 50,
    } = query;

    const filter: Record<string, unknown> = { organizationId };
    if (status) filter.status = status;
    if (locationId) filter.locationIds = locationId;
    if (serviceId) filter.serviceIds = serviceId;
    if (allowOnlineBooking !== undefined) filter.allowOnlineBooking = allowOnlineBooking;

    const [providers, total] = await Promise.all([
      ServiceProviderModel.find(filter)
        .sort({ sortOrder: 1, displayName: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('userId', 'firstName lastName email')
        .populate('serviceIds', 'name price duration')
        .exec(),
      ServiceProviderModel.countDocuments(filter),
    ]);

    return { providers, total };
  }

  async getById(id: string, organizationId: string): Promise<IServiceProvider> {
    const provider = await ServiceProviderModel.findOne({ _id: id, organizationId })
      .populate('userId', 'firstName lastName email')
      .populate('serviceIds', 'name price duration color')
      .populate('locationIds', 'name address');

    if (!provider) throw new NotFoundError('Service provider');
    return provider;
  }

  async getByUserId(userId: string, organizationId: string): Promise<IServiceProvider | null> {
    return ServiceProviderModel.findOne({ userId, organizationId })
      .populate('userId', 'firstName lastName email')
      .populate('serviceIds', 'name price duration')
      .exec();
  }

  async update(
    id: string,
    organizationId: string,
    input: UpdateProviderInput,
    actorId: string
  ): Promise<IServiceProvider> {
    const provider = await ServiceProviderModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    )
      .populate('userId', 'firstName lastName email')
      .populate('serviceIds', 'name price duration');

    if (!provider) throw new NotFoundError('Service provider');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'service_provider.update',
      entityType: 'service_provider',
      entityId: id,
      metadata: { changes: input },
    });

    return provider;
  }

  async delete(id: string, organizationId: string, actorId: string): Promise<void> {
    // Check for future appointments
    const futureAppointments = await AppointmentModel.countDocuments({
      organizationId,
      primaryProviderId: id,
      scheduledStart: { $gt: new Date() },
      status: { $nin: ['cancelled', 'completed', 'no_show'] },
    });

    if (futureAppointments > 0) {
      throw new ConflictError(
        `Cannot deactivate provider: ${futureAppointments} future appointment(s) exist`
      );
    }

    // Soft delete by setting status to inactive
    const provider = await ServiceProviderModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: { status: 'inactive' } },
      { new: true }
    );

    if (!provider) throw new NotFoundError('Service provider');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'service_provider.delete',
      entityType: 'service_provider',
      entityId: id,
      metadata: {},
    });
  }

  // ============ Schedule Management ============

  async updateSchedule(
    id: string,
    organizationId: string,
    schedule: IProviderSchedule,
    actorId: string
  ): Promise<IServiceProvider> {
    const provider = await ServiceProviderModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: { defaultSchedule: schedule } },
      { new: true }
    );

    if (!provider) throw new NotFoundError('Service provider');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'service_provider.schedule_update',
      entityType: 'service_provider',
      entityId: id,
      metadata: { schedule },
    });

    return provider;
  }

  async getSchedule(id: string, organizationId: string): Promise<IProviderSchedule> {
    const provider = await ServiceProviderModel.findOne({ _id: id, organizationId }).select(
      'defaultSchedule'
    );

    if (!provider) throw new NotFoundError('Service provider');
    return provider.defaultSchedule;
  }

  // ============ Time Off / Schedule Overrides ============

  async addTimeOff(input: CreateTimeOffInput, actorId: string): Promise<IScheduleOverride> {
    // Validate provider exists
    const provider = await ServiceProviderModel.findOne({
      _id: input.providerId,
      organizationId: input.organizationId,
    });
    if (!provider) throw new NotFoundError('Service provider');

    // Check for conflicting appointments if time_off or blocked
    if (input.type !== 'special_hours') {
      const conflictingAppointments = await AppointmentModel.countDocuments({
        organizationId: input.organizationId,
        primaryProviderId: input.providerId,
        scheduledStart: { $lt: input.endDate },
        scheduledEnd: { $gt: input.startDate },
        status: { $nin: ['cancelled', 'completed', 'no_show'] },
      });

      if (conflictingAppointments > 0) {
        throw new ConflictError(
          `Cannot create time off: ${conflictingAppointments} appointment(s) conflict with this time period`
        );
      }
    }

    const override = await ScheduleOverrideModel.create({
      ...input,
      createdBy: actorId,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'schedule_override.create',
      entityType: 'schedule_override',
      entityId: override._id.toString(),
      metadata: {
        providerId: input.providerId,
        type: input.type,
        startDate: input.startDate,
        endDate: input.endDate,
      },
    });

    return override;
  }

  async getTimeOff(
    providerId: string,
    organizationId: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<IScheduleOverride[]> {
    const filter: Record<string, unknown> = { organizationId, providerId };

    if (startDate && endDate) {
      filter.$or = [
        { startDate: { $lte: endDate }, endDate: { $gte: startDate } },
      ];
    } else if (startDate) {
      filter.endDate = { $gte: startDate };
    }

    return ScheduleOverrideModel.find(filter)
      .sort({ startDate: 1 })
      .populate('createdBy', 'firstName lastName')
      .exec();
  }

  async deleteTimeOff(
    overrideId: string,
    organizationId: string,
    actorId: string
  ): Promise<void> {
    const result = await ScheduleOverrideModel.deleteOne({ _id: overrideId, organizationId });
    if (result.deletedCount === 0) throw new NotFoundError('Schedule override');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'schedule_override.delete',
      entityType: 'schedule_override',
      entityId: overrideId,
      metadata: {},
    });
  }

  // ============ Services Management ============

  async updateServices(
    id: string,
    organizationId: string,
    serviceIds: string[],
    actorId: string
  ): Promise<IServiceProvider> {
    const provider = await ServiceProviderModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: { serviceIds } },
      { new: true }
    ).populate('serviceIds', 'name price duration');

    if (!provider) throw new NotFoundError('Service provider');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'service_provider.services_update',
      entityType: 'service_provider',
      entityId: id,
      metadata: { serviceIds },
    });

    return provider;
  }

  // ============ Stats ============

  async getStats(
    providerId: string,
    organizationId: string,
    startDate: Date,
    endDate: Date
  ): Promise<ProviderStats> {
    const provider = await ServiceProviderModel.findOne({ _id: providerId, organizationId });
    if (!provider) throw new NotFoundError('Service provider');

    // Get appointment stats
    const appointments = await AppointmentModel.aggregate([
      {
        $match: {
          organizationId: provider.organizationId,
          primaryProviderId: provider._id,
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

    // Get ratings
    const ratings = await AppointmentModel.aggregate([
      {
        $match: {
          organizationId: provider.organizationId,
          primaryProviderId: provider._id,
          scheduledStart: { $gte: startDate, $lte: endDate },
          feedbackRating: { $exists: true, $ne: null },
        },
      },
      {
        $group: {
          _id: null,
          averageRating: { $avg: '$feedbackRating' },
          count: { $sum: 1 },
        },
      },
    ]);

    // Get popular services
    const popularServices = await AppointmentModel.aggregate([
      {
        $match: {
          organizationId: provider.organizationId,
          primaryProviderId: provider._id,
          scheduledStart: { $gte: startDate, $lte: endDate },
          status: 'completed',
        },
      },
      { $unwind: '$services' },
      {
        $group: {
          _id: '$services.serviceId',
          serviceName: { $first: '$services.serviceName' },
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]);

    // Calculate stats
    const statusCounts: Record<string, number> = {};
    let totalRevenue = 0;
    for (const apt of appointments) {
      statusCounts[apt._id] = apt.count;
      if (apt._id === 'completed') {
        totalRevenue = apt.revenue;
      }
    }

    return {
      totalAppointments: Object.values(statusCounts).reduce((a, b) => a + b, 0),
      completedAppointments: statusCounts['completed'] || 0,
      cancelledAppointments: statusCounts['cancelled'] || 0,
      noShowAppointments: statusCounts['no_show'] || 0,
      totalRevenue,
      averageRating: ratings[0]?.averageRating || 0,
      ratingCount: ratings[0]?.count || 0,
      utilizationRate: 0, // TODO: Calculate based on working hours
      mostPopularServices: popularServices.map((s) => ({
        serviceId: s._id.toString(),
        serviceName: s.serviceName,
        count: s.count,
      })),
    };
  }

  // ============ Public API Helpers ============

  async getPublicProviders(
    organizationId: string,
    serviceIds?: string[],
    locationId?: string
  ): Promise<IServiceProvider[]> {
    const filter: Record<string, unknown> = {
      organizationId,
      status: 'active',
      allowOnlineBooking: true,
      acceptsNewClients: true,
    };

    if (serviceIds && serviceIds.length > 0) {
      filter.serviceIds = { $all: serviceIds };
    }

    if (locationId) {
      filter.locationIds = locationId;
    }

    return ServiceProviderModel.find(filter)
      .select('displayName title bio profileImageUrl specialties credentials serviceIds')
      .sort({ sortOrder: 1, displayName: 1 })
      .populate('serviceIds', 'name price duration')
      .exec();
  }

  async getProvidersByServiceIds(
    organizationId: string,
    serviceIds: string[]
  ): Promise<IServiceProvider[]> {
    return ServiceProviderModel.find({
      organizationId,
      status: 'active',
      serviceIds: { $all: serviceIds },
    }).exec();
  }
}

export const serviceProviderService = new ServiceProviderService();
