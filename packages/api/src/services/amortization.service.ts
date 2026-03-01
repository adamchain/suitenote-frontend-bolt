/**
 * Amortization Schedule Service
 *
 * CRUD operations for amortization schedules with calculation integration
 */

import { v4 as uuidv4 } from 'uuid';
import {
  AmortizationScheduleModel,
  type AmortizationSchedule,
  type AmortizationEvent,
  type ComputedPayment,
  type CompoundingPeriod,
  type DayCountConvention,
} from '../models/schemas/amortizationSchedule.schema';
import { tvmService, getPeriodsPerYear } from './tvm.service';
import { NotFoundError, ValidationError } from '../utils/errors';

export interface CreateScheduleInput {
  organizationId: string;
  assetId?: string;
  contractId?: string;
  name: string;
  label?: string;
  compoundingPeriod?: CompoundingPeriod;
  nominalAnnualRate?: number;
  dayCountConvention?: DayCountConvention;
  events?: Omit<AmortizationEvent, 'id'>[];
}

export interface UpdateScheduleInput {
  name?: string;
  label?: string;
  assetId?: string | null;
  contractId?: string | null;
  compoundingPeriod?: CompoundingPeriod;
  nominalAnnualRate?: number;
  dayCountConvention?: DayCountConvention;
  events?: Omit<AmortizationEvent, 'id'>[];
}

export interface ScheduleListParams {
  organizationId: string;
  assetId?: string;
  contractId?: string;
  search?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CalculatePreviewInput {
  compoundingPeriod: CompoundingPeriod;
  nominalAnnualRate: number;
  dayCountConvention: DayCountConvention;
  events: Omit<AmortizationEvent, 'id'>[];
}

export interface SolveInput {
  compoundingPeriod: CompoundingPeriod;
  nominalAnnualRate: number;
  dayCountConvention: DayCountConvention;
  events: Omit<AmortizationEvent, 'id'>[];
  solveFor: 'payment' | 'rate' | 'term' | 'principal' | 'balloon';
}

class AmortizationService {
  /**
   * Create a new amortization schedule
   */
  async createSchedule(input: CreateScheduleInput, userId: string): Promise<AmortizationSchedule> {
    // Add IDs to events
    const events = (input.events || []).map(event => ({
      ...event,
      id: uuidv4(),
    }));

    const scheduleData = {
      organizationId: input.organizationId,
      assetId: input.assetId,
      contractId: input.contractId,
      name: input.name,
      label: input.label,
      compoundingPeriod: input.compoundingPeriod || 'monthly',
      nominalAnnualRate: input.nominalAnnualRate || 0,
      dayCountConvention: input.dayCountConvention || '30_360',
      events,
      createdBy: userId,
    };

    const schedule = new AmortizationScheduleModel(scheduleData);

    // Calculate and store computed schedule
    const computedSchedule = tvmService.generateAmortizationSchedule(schedule.toObject() as AmortizationSchedule);
    const totals = tvmService.calculateTotals(computedSchedule);
    const effectiveRate = tvmService.calculateEffectiveRate(
      computedSchedule,
      getPeriodsPerYear(schedule.compoundingPeriod)
    );

    schedule.computedSchedule = computedSchedule;
    schedule.totalPayments = totals.totalPayments;
    schedule.totalInterest = totals.totalInterest;
    schedule.totalPrincipal = totals.totalPrincipal;
    schedule.effectiveRate = effectiveRate;

    await schedule.save();
    return schedule.toObject() as AmortizationSchedule;
  }

  /**
   * Get schedule by ID
   */
  async getScheduleById(
    id: string,
    organizationId: string
  ): Promise<AmortizationSchedule> {
    const schedule = await AmortizationScheduleModel.findOne({
      _id: id,
      organizationId,
      isActive: true,
    })
      .populate('assetId', 'name code')
      .populate('contractId', 'name')
      .lean();

    if (!schedule) {
      throw new NotFoundError('Amortization schedule not found');
    }

    return schedule as unknown as AmortizationSchedule;
  }

  /**
   * Query schedules with filters
   */
  async querySchedules(params: ScheduleListParams) {
    const {
      organizationId,
      assetId,
      contractId,
      search,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = params;

    const query: any = { organizationId, isActive: true };

    if (assetId) {
      query.assetId = assetId;
    }

    if (contractId) {
      query.contractId = contractId;
    }

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: 'i' } },
        { label: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;
    const sort: any = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [schedules, total] = await Promise.all([
      AmortizationScheduleModel.find(query)
        .populate('assetId', 'name code')
        .populate('contractId', 'name')
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),
      AmortizationScheduleModel.countDocuments(query),
    ]);

    return {
      schedules: schedules as unknown as AmortizationSchedule[],
      meta: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    };
  }

  /**
   * Update a schedule
   */
  async updateSchedule(
    id: string,
    organizationId: string,
    input: UpdateScheduleInput,
    userId: string
  ): Promise<AmortizationSchedule> {
    const schedule = await AmortizationScheduleModel.findOne({
      _id: id,
      organizationId,
      isActive: true,
    });

    if (!schedule) {
      throw new NotFoundError('Amortization schedule not found');
    }

    // Update fields
    if (input.name !== undefined) schedule.name = input.name;
    if (input.label !== undefined) schedule.label = input.label;
    if (input.assetId !== undefined) schedule.assetId = input.assetId as any;
    if (input.contractId !== undefined) schedule.contractId = input.contractId as any;
    if (input.compoundingPeriod !== undefined) schedule.compoundingPeriod = input.compoundingPeriod;
    if (input.nominalAnnualRate !== undefined) schedule.nominalAnnualRate = input.nominalAnnualRate;
    if (input.dayCountConvention !== undefined) schedule.dayCountConvention = input.dayCountConvention;

    // If events are updated, add IDs to new ones
    if (input.events !== undefined) {
      schedule.events = input.events.map(event => ({
        ...event,
        id: (event as any).id || uuidv4(),
      })) as any;
    }

    // Recalculate
    const computedSchedule = tvmService.generateAmortizationSchedule(schedule.toObject() as AmortizationSchedule);
    const totals = tvmService.calculateTotals(computedSchedule);
    const effectiveRate = tvmService.calculateEffectiveRate(
      computedSchedule,
      getPeriodsPerYear(schedule.compoundingPeriod)
    );

    schedule.computedSchedule = computedSchedule as any;
    schedule.totalPayments = totals.totalPayments;
    schedule.totalInterest = totals.totalInterest;
    schedule.totalPrincipal = totals.totalPrincipal;
    schedule.effectiveRate = effectiveRate;

    await schedule.save();
    return schedule.toObject() as AmortizationSchedule;
  }

  /**
   * Delete a schedule (soft delete)
   */
  async deleteSchedule(id: string, organizationId: string): Promise<void> {
    const schedule = await AmortizationScheduleModel.findOne({
      _id: id,
      organizationId,
      isActive: true,
    });

    if (!schedule) {
      throw new NotFoundError('Amortization schedule not found');
    }

    schedule.isActive = false;
    await schedule.save();
  }

  /**
   * Add event to schedule
   */
  async addEvent(
    scheduleId: string,
    organizationId: string,
    event: Omit<AmortizationEvent, 'id'>,
    userId: string
  ): Promise<AmortizationSchedule> {
    const schedule = await AmortizationScheduleModel.findOne({
      _id: scheduleId,
      organizationId,
      isActive: true,
    });

    if (!schedule) {
      throw new NotFoundError('Amortization schedule not found');
    }

    const newEvent = {
      ...event,
      id: uuidv4(),
    };

    schedule.events.push(newEvent as any);

    // Recalculate
    const computedSchedule = tvmService.generateAmortizationSchedule(schedule.toObject() as AmortizationSchedule);
    const totals = tvmService.calculateTotals(computedSchedule);
    const effectiveRate = tvmService.calculateEffectiveRate(
      computedSchedule,
      getPeriodsPerYear(schedule.compoundingPeriod)
    );

    schedule.computedSchedule = computedSchedule as any;
    schedule.totalPayments = totals.totalPayments;
    schedule.totalInterest = totals.totalInterest;
    schedule.totalPrincipal = totals.totalPrincipal;
    schedule.effectiveRate = effectiveRate;

    await schedule.save();
    return schedule.toObject() as AmortizationSchedule;
  }

  /**
   * Update event in schedule
   */
  async updateEvent(
    scheduleId: string,
    organizationId: string,
    eventId: string,
    updates: Partial<Omit<AmortizationEvent, 'id'>>,
    userId: string
  ): Promise<AmortizationSchedule> {
    const schedule = await AmortizationScheduleModel.findOne({
      _id: scheduleId,
      organizationId,
      isActive: true,
    });

    if (!schedule) {
      throw new NotFoundError('Amortization schedule not found');
    }

    const eventIndex = schedule.events.findIndex((e: any) => e.id === eventId);
    if (eventIndex === -1) {
      throw new NotFoundError('Event not found in schedule');
    }

    // Update event
    schedule.events[eventIndex] = {
      ...schedule.events[eventIndex].toObject(),
      ...updates,
    } as any;

    // Recalculate
    const computedSchedule = tvmService.generateAmortizationSchedule(schedule.toObject() as AmortizationSchedule);
    const totals = tvmService.calculateTotals(computedSchedule);
    const effectiveRate = tvmService.calculateEffectiveRate(
      computedSchedule,
      getPeriodsPerYear(schedule.compoundingPeriod)
    );

    schedule.computedSchedule = computedSchedule as any;
    schedule.totalPayments = totals.totalPayments;
    schedule.totalInterest = totals.totalInterest;
    schedule.totalPrincipal = totals.totalPrincipal;
    schedule.effectiveRate = effectiveRate;

    await schedule.save();
    return schedule.toObject() as AmortizationSchedule;
  }

  /**
   * Delete event from schedule
   */
  async deleteEvent(
    scheduleId: string,
    organizationId: string,
    eventId: string,
    userId: string
  ): Promise<AmortizationSchedule> {
    const schedule = await AmortizationScheduleModel.findOne({
      _id: scheduleId,
      organizationId,
      isActive: true,
    });

    if (!schedule) {
      throw new NotFoundError('Amortization schedule not found');
    }

    const eventIndex = schedule.events.findIndex((e: any) => e.id === eventId);
    if (eventIndex === -1) {
      throw new NotFoundError('Event not found in schedule');
    }

    schedule.events.splice(eventIndex, 1);

    // Recalculate
    const computedSchedule = tvmService.generateAmortizationSchedule(schedule.toObject() as AmortizationSchedule);
    const totals = tvmService.calculateTotals(computedSchedule);
    const effectiveRate = tvmService.calculateEffectiveRate(
      computedSchedule,
      getPeriodsPerYear(schedule.compoundingPeriod)
    );

    schedule.computedSchedule = computedSchedule as any;
    schedule.totalPayments = totals.totalPayments;
    schedule.totalInterest = totals.totalInterest;
    schedule.totalPrincipal = totals.totalPrincipal;
    schedule.effectiveRate = effectiveRate;

    await schedule.save();
    return schedule.toObject() as AmortizationSchedule;
  }

  /**
   * Calculate preview (without saving)
   */
  calculatePreview(input: CalculatePreviewInput): {
    computedSchedule: ComputedPayment[];
    totalPayments: number;
    totalInterest: number;
    totalPrincipal: number;
    effectiveRate: number;
  } {
    // Create a temporary schedule object for calculation
    const tempSchedule: AmortizationSchedule = {
      _id: '',
      organizationId: '',
      name: 'Preview',
      compoundingPeriod: input.compoundingPeriod,
      nominalAnnualRate: input.nominalAnnualRate,
      dayCountConvention: input.dayCountConvention,
      events: input.events.map(e => ({ ...e, id: uuidv4() })),
      createdBy: '',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    const computedSchedule = tvmService.generateAmortizationSchedule(tempSchedule);
    const totals = tvmService.calculateTotals(computedSchedule);
    const effectiveRate = tvmService.calculateEffectiveRate(
      computedSchedule,
      getPeriodsPerYear(input.compoundingPeriod)
    );

    return {
      computedSchedule,
      ...totals,
      effectiveRate,
    };
  }

  /**
   * Solve for unknown variable
   */
  solveForUnknown(input: SolveInput): number {
    const tempSchedule: AmortizationSchedule = {
      _id: '',
      organizationId: '',
      name: 'Solve',
      compoundingPeriod: input.compoundingPeriod,
      nominalAnnualRate: input.nominalAnnualRate,
      dayCountConvention: input.dayCountConvention,
      events: input.events.map(e => ({ ...e, id: uuidv4() })),
      createdBy: '',
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };

    return tvmService.solveForUnknown(tempSchedule, input.solveFor);
  }

  /**
   * Get schedules for an asset
   */
  async getSchedulesForAsset(
    organizationId: string,
    assetId: string
  ): Promise<AmortizationSchedule[]> {
    const schedules = await AmortizationScheduleModel.find({
      organizationId,
      assetId,
      isActive: true,
    })
      .sort({ createdAt: -1 })
      .lean();

    return schedules as unknown as AmortizationSchedule[];
  }

  /**
   * Get schedules for a contract/deal
   */
  async getSchedulesForContract(
    organizationId: string,
    contractId: string
  ): Promise<AmortizationSchedule[]> {
    const schedules = await AmortizationScheduleModel.find({
      organizationId,
      contractId,
      isActive: true,
    })
      .sort({ createdAt: -1 })
      .lean();

    return schedules as unknown as AmortizationSchedule[];
  }

  /**
   * Link schedule to asset
   */
  async linkToAsset(
    scheduleId: string,
    organizationId: string,
    assetId: string
  ): Promise<AmortizationSchedule> {
    const schedule = await AmortizationScheduleModel.findOneAndUpdate(
      { _id: scheduleId, organizationId, isActive: true },
      { assetId },
      { new: true }
    ).lean();

    if (!schedule) {
      throw new NotFoundError('Amortization schedule not found');
    }

    return schedule as unknown as AmortizationSchedule;
  }

  /**
   * Unlink schedule from asset
   */
  async unlinkFromAsset(
    scheduleId: string,
    organizationId: string
  ): Promise<AmortizationSchedule> {
    const schedule = await AmortizationScheduleModel.findOneAndUpdate(
      { _id: scheduleId, organizationId, isActive: true },
      { $unset: { assetId: 1 } },
      { new: true }
    ).lean();

    if (!schedule) {
      throw new NotFoundError('Amortization schedule not found');
    }

    return schedule as unknown as AmortizationSchedule;
  }
}

export const amortizationService = new AmortizationService();
