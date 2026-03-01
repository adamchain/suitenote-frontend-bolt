import {
  HRTimeEntryModel,
  HRTimeEntryDocument,
  HRTimeOffPolicyModel,
  HRTimeOffPolicyDocument,
  HRTimeOffRequestModel,
  HRTimeOffRequestDocument,
  HRTimeOffBalanceModel,
  HRTimeOffBalanceDocument,
} from '../../models/schemas/hr/timeTracking.schema';
import { EmployeeModel } from '../../models/schemas/hr/employee.schema';
import { NotFoundError, ValidationError } from '../../utils/errors';
import { auditService } from '../audit.service';
import type { PaginationParams, TimeEntryStatus, TimeOffRequestStatus } from '@standard/shared';
import mongoose from 'mongoose';

class TimeOffService {
  // ============ Time Off Policies ============

  async createPolicy(
    input: {
      organizationId: string;
      name: string;
      code?: string;
      description?: string;
      type: string;
      accrualType?: string;
      accrualRate?: number;
      annualAllowance?: number;
      carryoverType?: string;
      carryoverLimit?: number;
      waitingPeriodDays?: number;
      requiresApproval?: boolean;
      approverType?: string;
      paidOut?: boolean;
      payoutOnTermination?: boolean;
      eligibility?: any;
      color?: string;
    },
    actorId: string
  ): Promise<HRTimeOffPolicyDocument> {
    const policy = await HRTimeOffPolicyModel.create({
      ...input,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.time_off_policy.create',
      entityType: 'time_off_policy',
      entityId: policy._id.toString(),
      metadata: { name: input.name, type: input.type },
    });

    return policy;
  }

  async getPolicyById(id: string, organizationId: string): Promise<HRTimeOffPolicyDocument> {
    const policy = await HRTimeOffPolicyModel.findOne({ _id: id, organizationId });
    if (!policy) {
      throw new NotFoundError('Time off policy');
    }
    return policy;
  }

  async queryPolicies(query: {
    organizationId: string;
    type?: string;
    isActive?: boolean;
  } & PaginationParams): Promise<{ policies: HRTimeOffPolicyDocument[]; total: number }> {
    const { organizationId, type, isActive, page = 1, limit = 50 } = query;

    const filter: any = { organizationId };
    if (type) filter.type = type;
    if (isActive !== undefined) filter.isActive = isActive;

    const [policies, total] = await Promise.all([
      HRTimeOffPolicyModel.find(filter).sort({ sortOrder: 1, name: 1 }).skip((page - 1) * limit).limit(limit).exec(),
      HRTimeOffPolicyModel.countDocuments(filter),
    ]);

    return { policies, total };
  }

  async updatePolicy(
    id: string,
    organizationId: string,
    input: Partial<{
      name: string;
      description: string;
      accrualType: string;
      accrualRate: number;
      annualAllowance: number;
      carryoverType: string;
      carryoverLimit: number;
      isActive: boolean;
    }>,
    actorId: string
  ): Promise<HRTimeOffPolicyDocument> {
    const policy = await HRTimeOffPolicyModel.findOne({ _id: id, organizationId });
    if (!policy) {
      throw new NotFoundError('Time off policy');
    }

    Object.assign(policy, input);
    await policy.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.time_off_policy.update',
      entityType: 'time_off_policy',
      entityId: id,
      metadata: { changes: Object.keys(input) },
    });

    return policy;
  }

  // ============ Time Off Requests ============

  async createRequest(
    input: {
      organizationId: string;
      employeeId: string;
      timeOffPolicyId: string;
      startDate: Date;
      endDate: Date;
      startTime?: string;
      endTime?: string;
      totalHours: number;
      reason?: string;
      employeeNotes?: string;
      coveringEmployeeId?: string;
    },
    actorId: string
  ): Promise<HRTimeOffRequestDocument> {
    // Validate policy exists
    const policy = await HRTimeOffPolicyModel.findOne({
      _id: input.timeOffPolicyId,
      organizationId: input.organizationId,
      isActive: true,
    });
    if (!policy) {
      throw new NotFoundError('Time off policy');
    }

    // Get current balance
    const year = new Date(input.startDate).getFullYear();
    let balance = await HRTimeOffBalanceModel.findOne({
      organizationId: input.organizationId,
      employeeId: input.employeeId,
      timeOffPolicyId: input.timeOffPolicyId,
      year,
    });

    // Check balance
    const availableBalance = balance ? balance.balance : (policy.annualAllowance || 0);
    if (!policy.allowNegativeBalance && input.totalHours > availableBalance) {
      throw new ValidationError(`Insufficient balance. Available: ${availableBalance} hours`);
    }

    const request = await HRTimeOffRequestModel.create({
      ...input,
      totalDays: Math.ceil(input.totalHours / 8),
      status: policy.requiresApproval ? 'pending' : 'approved',
      submittedAt: new Date(),
      balanceBefore: availableBalance,
      balanceAfter: availableBalance - input.totalHours,
    });

    // If auto-approved, update balance
    if (!policy.requiresApproval) {
      await this.updateBalanceForRequest(request, 'approved');
    }

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.time_off_request.create',
      entityType: 'time_off_request',
      entityId: request._id.toString(),
      metadata: {
        policyType: policy.type,
        totalHours: input.totalHours,
        startDate: input.startDate,
        endDate: input.endDate,
      },
    });

    return request;
  }

  async getRequestById(id: string, organizationId: string): Promise<HRTimeOffRequestDocument> {
    const request = await HRTimeOffRequestModel.findOne({ _id: id, organizationId })
      .populate('employeeId', 'firstName lastName email')
      .populate('timeOffPolicyId', 'name type color')
      .populate('approvedById', 'firstName lastName')
      .populate('coveringEmployeeId', 'firstName lastName');

    if (!request) {
      throw new NotFoundError('Time off request');
    }

    return request;
  }

  async queryRequests(query: {
    organizationId: string;
    employeeId?: string;
    timeOffPolicyId?: string;
    status?: TimeOffRequestStatus | TimeOffRequestStatus[];
    startDate?: Date;
    endDate?: Date;
    approverId?: string;
  } & PaginationParams): Promise<{ requests: HRTimeOffRequestDocument[]; total: number }> {
    const {
      organizationId,
      employeeId,
      timeOffPolicyId,
      status,
      startDate,
      endDate,
      approverId,
      page = 1,
      limit = 20,
      sortBy = 'startDate',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };
    if (employeeId) filter.employeeId = employeeId;
    if (timeOffPolicyId) filter.timeOffPolicyId = timeOffPolicyId;
    if (status) {
      filter.status = Array.isArray(status) ? { $in: status } : status;
    }
    if (startDate) filter.startDate = { $gte: startDate };
    if (endDate) filter.endDate = { $lte: endDate };

    // Filter by approver (manager's direct reports)
    if (approverId) {
      const directReports = await EmployeeModel.find({
        organizationId,
        managerId: approverId,
        employmentStatus: 'active',
      }).select('_id');
      filter.employeeId = { $in: directReports.map(e => e._id) };
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [requests, total] = await Promise.all([
      HRTimeOffRequestModel.find(filter)
        .populate('employeeId', 'firstName lastName')
        .populate('timeOffPolicyId', 'name type color')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      HRTimeOffRequestModel.countDocuments(filter),
    ]);

    return { requests, total };
  }

  async approveRequest(id: string, organizationId: string, actorId: string, managerNotes?: string): Promise<HRTimeOffRequestDocument> {
    const request = await HRTimeOffRequestModel.findOne({ _id: id, organizationId });
    if (!request) {
      throw new NotFoundError('Time off request');
    }

    if (request.status !== 'pending') {
      throw new ValidationError('Request is not pending approval');
    }

    request.status = 'approved';
    request.approvedAt = new Date();
    request.approvedById = actorId as any;
    request.managerNotes = managerNotes;

    await request.save();

    // Update balance
    await this.updateBalanceForRequest(request, 'approved');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.time_off_request.approve',
      entityType: 'time_off_request',
      entityId: id,
      metadata: { employeeId: request.employeeId.toString() },
    });

    return request;
  }

  async rejectRequest(id: string, organizationId: string, actorId: string, rejectionReason: string): Promise<HRTimeOffRequestDocument> {
    const request = await HRTimeOffRequestModel.findOne({ _id: id, organizationId });
    if (!request) {
      throw new NotFoundError('Time off request');
    }

    if (request.status !== 'pending') {
      throw new ValidationError('Request is not pending approval');
    }

    request.status = 'rejected';
    request.rejectedAt = new Date();
    request.rejectedById = actorId as any;
    request.rejectionReason = rejectionReason;

    await request.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.time_off_request.reject',
      entityType: 'time_off_request',
      entityId: id,
      metadata: { employeeId: request.employeeId.toString(), reason: rejectionReason },
    });

    return request;
  }

  async cancelRequest(id: string, organizationId: string, actorId: string, cancellationReason?: string): Promise<HRTimeOffRequestDocument> {
    const request = await HRTimeOffRequestModel.findOne({ _id: id, organizationId });
    if (!request) {
      throw new NotFoundError('Time off request');
    }

    if (!['pending', 'approved'].includes(request.status as string)) {
      throw new ValidationError('Request cannot be cancelled');
    }

    const wasApproved = request.status === 'approved';

    request.status = 'cancelled';
    request.cancelledAt = new Date();
    request.cancellationReason = cancellationReason;

    await request.save();

    // Restore balance if was approved
    if (wasApproved) {
      await this.updateBalanceForRequest(request, 'cancelled');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.time_off_request.cancel',
      entityType: 'time_off_request',
      entityId: id,
      metadata: { wasApproved },
    });

    return request;
  }

  // ============ Balances ============

  async getEmployeeBalances(employeeId: string, organizationId: string, year?: number): Promise<HRTimeOffBalanceDocument[]> {
    const targetYear = year || new Date().getFullYear();

    return HRTimeOffBalanceModel.find({
      organizationId,
      employeeId,
      year: targetYear,
    }).populate('timeOffPolicyId', 'name type color').exec();
  }

  async initializeBalances(employeeId: string, organizationId: string, year?: number): Promise<HRTimeOffBalanceDocument[]> {
    const targetYear = year || new Date().getFullYear();

    // Get active policies
    const policies = await HRTimeOffPolicyModel.find({
      organizationId,
      isActive: true,
    });

    const balances: HRTimeOffBalanceDocument[] = [];

    for (const policy of policies) {
      // Check if balance already exists
      let balance = await HRTimeOffBalanceModel.findOne({
        organizationId,
        employeeId,
        timeOffPolicyId: policy._id,
        year: targetYear,
      });

      if (!balance) {
        // Get carryover from previous year
        let carryover = 0;
        if (policy.carryoverType !== 'none') {
          const prevBalance = await HRTimeOffBalanceModel.findOne({
            organizationId,
            employeeId,
            timeOffPolicyId: policy._id,
            year: targetYear - 1,
          });

          if (prevBalance && prevBalance.balance > 0) {
            if (policy.carryoverType === 'all') {
              carryover = prevBalance.balance;
            } else if (policy.carryoverType === 'limited' && policy.carryoverLimit) {
              carryover = Math.min(prevBalance.balance, policy.carryoverLimit);
            }
          }
        }

        balance = await HRTimeOffBalanceModel.create({
          organizationId,
          employeeId,
          timeOffPolicyId: policy._id,
          year: targetYear,
          annualAllowance: policy.annualAllowance || 0,
          accrued: 0,
          used: 0,
          pending: 0,
          carryover,
          adjustment: 0,
          balance: (policy.annualAllowance || 0) + carryover,
          lastUpdated: new Date(),
        });
      }

      balances.push(balance);
    }

    return balances;
  }

  async adjustBalance(
    employeeId: string,
    organizationId: string,
    timeOffPolicyId: string,
    adjustment: number,
    reason: string,
    actorId: string,
    year?: number
  ): Promise<HRTimeOffBalanceDocument> {
    const targetYear = year || new Date().getFullYear();

    let balance = await HRTimeOffBalanceModel.findOne({
      organizationId,
      employeeId,
      timeOffPolicyId,
      year: targetYear,
    });

    if (!balance) {
      // Initialize balances first
      await this.initializeBalances(employeeId, organizationId, targetYear);
      balance = await HRTimeOffBalanceModel.findOne({
        organizationId,
        employeeId,
        timeOffPolicyId,
        year: targetYear,
      });
    }

    if (!balance) {
      throw new NotFoundError('Time off balance');
    }

    if (!balance.adjustmentHistory) balance.adjustmentHistory = [];
    balance.adjustmentHistory.push({
      amount: adjustment,
      reason,
      adjustedById: actorId as any,
      adjustedAt: new Date(),
    });

    balance.adjustment += adjustment;
    balance.balance += adjustment;
    balance.lastUpdated = new Date();

    await balance.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.time_off_balance.adjust',
      entityType: 'time_off_balance',
      entityId: balance._id.toString(),
      metadata: { adjustment, reason },
    });

    return balance;
  }

  private async updateBalanceForRequest(
    request: HRTimeOffRequestDocument,
    action: 'approved' | 'cancelled'
  ): Promise<void> {
    const year = new Date(request.startDate).getFullYear();
    const multiplier = action === 'approved' ? 1 : -1;

    await HRTimeOffBalanceModel.updateOne(
      {
        organizationId: request.organizationId,
        employeeId: request.employeeId,
        timeOffPolicyId: request.timeOffPolicyId,
        year,
      },
      {
        $inc: {
          used: request.totalHours * multiplier,
          balance: -request.totalHours * multiplier,
        },
        $set: { lastUpdated: new Date() },
      },
      { upsert: true }
    );
  }

  // ============ Time Entries ============

  async createTimeEntry(
    input: {
      organizationId: string;
      employeeId: string;
      date: Date;
      clockIn?: Date;
      clockOut?: Date;
      regularHours?: number;
      entryType?: string;
      projectId?: string;
      projectName?: string;
      taskDescription?: string;
      billable?: boolean;
      notes?: string;
    },
    actorId: string
  ): Promise<HRTimeEntryDocument> {
    // Calculate hours if clock in/out provided
    let totalHours = input.regularHours || 0;
    if (input.clockIn && input.clockOut) {
      totalHours = (input.clockOut.getTime() - input.clockIn.getTime()) / (1000 * 60 * 60);
    }

    const entry = await HRTimeEntryModel.create({
      ...input,
      totalHours,
      source: 'manual',
      status: 'pending',
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.time_entry.create',
      entityType: 'time_entry',
      entityId: entry._id.toString(),
      metadata: { date: input.date, hours: totalHours },
    });

    return entry;
  }

  async queryTimeEntries(query: {
    organizationId: string;
    employeeId?: string;
    startDate?: Date;
    endDate?: Date;
    status?: TimeEntryStatus | TimeEntryStatus[];
    entryType?: string;
  } & PaginationParams): Promise<{ entries: HRTimeEntryDocument[]; total: number }> {
    const {
      organizationId,
      employeeId,
      startDate,
      endDate,
      status,
      entryType,
      page = 1,
      limit = 50,
      sortBy = 'date',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };
    if (employeeId) filter.employeeId = employeeId;
    if (entryType) filter.entryType = entryType;
    if (status) {
      filter.status = Array.isArray(status) ? { $in: status } : status;
    }
    if (startDate || endDate) {
      filter.date = {};
      if (startDate) filter.date.$gte = startDate;
      if (endDate) filter.date.$lte = endDate;
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [entries, total] = await Promise.all([
      HRTimeEntryModel.find(filter)
        .populate('employeeId', 'firstName lastName')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      HRTimeEntryModel.countDocuments(filter),
    ]);

    return { entries, total };
  }

  async submitTimeEntries(
    ids: string[],
    organizationId: string,
    actorId: string
  ): Promise<{ submitted: number; failed: number }> {
    let submitted = 0;
    let failed = 0;

    for (const id of ids) {
      try {
        await HRTimeEntryModel.updateOne(
          { _id: id, organizationId, status: 'pending' },
          {
            $set: {
              status: 'submitted',
              submittedAt: new Date(),
            },
          }
        );
        submitted++;
      } catch {
        failed++;
      }
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.time_entries.bulk_submit',
      entityType: 'time_entry',
      entityId: ids.join(','),
      metadata: { submitted, failed },
    });

    return { submitted, failed };
  }

  async approveTimeEntries(
    ids: string[],
    organizationId: string,
    actorId: string
  ): Promise<{ approved: number; failed: number }> {
    let approved = 0;
    let failed = 0;

    for (const id of ids) {
      try {
        await HRTimeEntryModel.updateOne(
          { _id: id, organizationId, status: { $in: ['pending', 'submitted'] } },
          {
            $set: {
              status: 'approved',
              approvedAt: new Date(),
              approvedById: actorId,
            },
          }
        );
        approved++;
      } catch {
        failed++;
      }
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.time_entries.bulk_approve',
      entityType: 'time_entry',
      entityId: ids.join(','),
      metadata: { approved, failed },
    });

    return { approved, failed };
  }

  async rejectTimeEntries(
    ids: string[],
    organizationId: string,
    reason: string,
    actorId: string
  ): Promise<{ rejected: number; failed: number }> {
    let rejected = 0;
    let failed = 0;

    for (const id of ids) {
      try {
        await HRTimeEntryModel.updateOne(
          { _id: id, organizationId, status: { $in: ['pending', 'submitted'] } },
          {
            $set: {
              status: 'rejected',
              rejectedAt: new Date(),
              rejectedById: actorId,
              rejectionReason: reason,
            },
          }
        );
        rejected++;
      } catch {
        failed++;
      }
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.time_entries.bulk_reject',
      entityType: 'time_entry',
      entityId: ids.join(','),
      metadata: { rejected, failed, reason },
    });

    return { rejected, failed };
  }

  async runAccruals(
    organizationId: string,
    actorId: string
  ): Promise<{ processed: number; updated: number }> {
    // Get all active accrual policies
    const policies = await HRTimeOffPolicyModel.find({
      organizationId,
      isActive: true,
      accrualType: { $ne: 'none' },
    });

    let processed = 0;
    let updated = 0;
    const currentYear = new Date().getFullYear();

    for (const policy of policies) {
      // Get all active employees
      const employees = await EmployeeModel.find({
        organizationId,
        employmentStatus: 'active',
      });

      for (const employee of employees) {
        processed++;

        // Get or create balance
        let balance = await HRTimeOffBalanceModel.findOne({
          organizationId,
          employeeId: employee._id,
          timeOffPolicyId: policy._id,
          year: currentYear,
        });

        if (!balance) {
          balance = await HRTimeOffBalanceModel.create({
            organizationId,
            employeeId: employee._id,
            timeOffPolicyId: policy._id,
            year: currentYear,
            entitlement: policy.annualAllowance || 0,
            balance: policy.annualAllowance || 0,
            used: 0,
            pending: 0,
            carryover: 0,
            adjustment: 0,
          });
        }

        // Calculate accrual based on policy type
        if (policy.accrualType === 'monthly' && policy.accrualRate) {
          const accrualAmount = policy.accrualRate;
          balance.balance += accrualAmount;
          balance.entitlement += accrualAmount;
          balance.lastUpdated = new Date();
          await balance.save();
          updated++;
        }
      }
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.time_off_balances.run_accruals',
      entityType: 'time_off_balance',
      entityId: organizationId,
      metadata: { processed, updated },
    });

    return { processed, updated };
  }

  // ============ Reporting ============

  async getTimeOffSummary(organizationId: string, startDate: Date, endDate: Date): Promise<any> {
    const summary = await HRTimeOffRequestModel.aggregate([
      {
        $match: {
          organizationId: new mongoose.Types.ObjectId(organizationId),
          status: 'approved',
          startDate: { $gte: startDate, $lte: endDate },
        },
      },
      {
        $lookup: {
          from: 'hrtimeoffpolicies',
          localField: 'timeOffPolicyId',
          foreignField: '_id',
          as: 'policy',
        },
      },
      { $unwind: '$policy' },
      {
        $group: {
          _id: '$policy.type',
          totalRequests: { $sum: 1 },
          totalHours: { $sum: '$totalHours' },
          totalDays: { $sum: '$totalDays' },
        },
      },
    ]);

    return summary;
  }
}

export const timeOffService = new TimeOffService();
