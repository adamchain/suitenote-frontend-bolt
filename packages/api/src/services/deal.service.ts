import { DealModel, DealDocument } from '../models/schemas/deal.schema';
import { UserModel } from '../models/schemas/user.schema';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';
import { NotFoundError, ValidationError } from '../utils/errors';

export interface CreateDealInput {
  name: string;
  dealType: string;
  requestedAmount: number;
  contactId?: string;
  leadId?: string;
  source?: string;
  sourceDetails?: string;
  assignedTo?: string;
  expectedCloseDate?: string;
  probability?: number;
}

export interface UpdateDealInput {
  name?: string;
  stage?: string;
  dealType?: string;
  contactId?: string;
  requestedAmount?: number;
  approvedAmount?: number;
  term?: number;
  rate?: number;
  paymentFrequency?: 'monthly' | 'quarterly' | 'annual';
  estimatedPayment?: number;
  source?: string;
  sourceDetails?: string;
  assignedTo?: string;
  probability?: number;
  expectedCloseDate?: string;
}

export interface DealListParams {
  stage?: string;
  contactId?: string;
  assignedTo?: string;
  search?: string;
  includeWon?: boolean;
  includeLost?: boolean;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

class DealService {
  private async generateDealNumber(organizationId: string): Promise<string> {
    const count = await DealModel.countDocuments({ organizationId });
    const prefix = 'DEAL';
    const paddedNum = String(count + 1).padStart(5, '0');
    return `${prefix}-${paddedNum}`;
  }

  async createDeal(
    organizationId: string,
    input: CreateDealInput,
    actorId: string
  ): Promise<DealDocument> {
    const dealNumber = await this.generateDealNumber(organizationId);

    const deal = await DealModel.create({
      organizationId,
      dealNumber,
      name: input.name,
      stage: 'lead',
      dealType: input.dealType,
      requestedAmount: input.requestedAmount,
      contactId: input.contactId,
      source: input.source,
      sourceDetails: input.sourceDetails,
      assignedTo: input.assignedTo,
      expectedCloseDate: input.expectedCloseDate ? new Date(input.expectedCloseDate) : undefined,
      probability: input.probability || 10,
    });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'deal.create',
      entityType: 'deal',
      entityId: deal._id.toString(),
      metadata: { dealNumber, name: input.name },
    });

    return deal;
  }

  async getDealById(id: string, organizationId: string): Promise<DealDocument> {
    const deal = await DealModel.findOne({ _id: id, organizationId })
      .populate('contactId', 'attributes')
      .populate('assignedTo', 'firstName lastName');

    if (!deal) {
      throw new NotFoundError('Deal');
    }
    return deal;
  }

  async getDeals(
    organizationId: string,
    params: DealListParams = {}
  ): Promise<{ deals: DealDocument[]; total: number }> {
    const {
      stage,
      contactId,
      assignedTo,
      search,
      includeWon = true,
      includeLost = false,
      page = 1,
      limit = 50,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = params;

    const filter: any = { organizationId };

    if (stage) filter.stage = stage;
    if (contactId) filter.contactId = contactId;
    if (assignedTo) filter.assignedTo = assignedTo;

    // Exclude closed stages unless explicitly included
    const excludeStages: string[] = [];
    if (!includeWon) excludeStages.push('closed_won');
    if (!includeLost) excludeStages.push('closed_lost');
    if (excludeStages.length > 0) {
      filter.stage = { $nin: excludeStages };
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { dealNumber: { $regex: search, $options: 'i' } },
      ];
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [deals, total] = await Promise.all([
      DealModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('contactId', 'attributes')
        .populate('assignedTo', 'firstName lastName')
        .exec(),
      DealModel.countDocuments(filter),
    ]);

    return { deals, total };
  }

  async updateDeal(
    id: string,
    organizationId: string,
    input: UpdateDealInput,
    actorId: string
  ): Promise<DealDocument> {
    const deal = await DealModel.findOne({ _id: id, organizationId });
    if (!deal) {
      throw new NotFoundError('Deal');
    }

    // Update fields
    if (input.name !== undefined) deal.name = input.name;
    if (input.stage !== undefined) deal.stage = input.stage as any;
    if (input.dealType !== undefined) deal.dealType = input.dealType;
    if (input.contactId !== undefined) deal.contactId = input.contactId as any;
    if (input.requestedAmount !== undefined) deal.requestedAmount = input.requestedAmount;
    if (input.approvedAmount !== undefined) deal.approvedAmount = input.approvedAmount;
    if (input.term !== undefined) deal.term = input.term;
    if (input.rate !== undefined) deal.rate = input.rate;
    if (input.paymentFrequency !== undefined) deal.paymentFrequency = input.paymentFrequency;
    if (input.estimatedPayment !== undefined) deal.estimatedPayment = input.estimatedPayment;
    if (input.source !== undefined) deal.source = input.source;
    if (input.sourceDetails !== undefined) deal.sourceDetails = input.sourceDetails;
    if (input.assignedTo !== undefined) deal.assignedTo = input.assignedTo as any;
    if (input.probability !== undefined) deal.probability = input.probability;
    if (input.expectedCloseDate !== undefined) {
      deal.expectedCloseDate = new Date(input.expectedCloseDate);
    }

    await deal.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'deal.update',
      entityType: 'deal',
      entityId: id,
      metadata: { changes: input },
    });

    return deal;
  }

  async updateDealStage(
    id: string,
    organizationId: string,
    stage: string,
    actorId: string
  ): Promise<DealDocument> {
    const deal = await DealModel.findOne({ _id: id, organizationId });
    if (!deal) {
      throw new NotFoundError('Deal');
    }

    const oldStage = deal.stage;
    deal.stage = stage as any;

    // Set actual close date if closing
    if (stage === 'closed_won' || stage === 'closed_lost') {
      deal.actualCloseDate = new Date();
      if (stage === 'closed_won') {
        deal.probability = 100;
      }
    }

    await deal.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'deal.stage_change',
      entityType: 'deal',
      entityId: id,
      metadata: { fromStage: oldStage, toStage: stage },
    });

    // Send notification for deal won/lost
    if (stage === 'closed_won' || stage === 'closed_lost') {
      const dealOwner = deal.assignedTo?.toString();
      if (dealOwner && dealOwner !== actorId) {
        try {
          const actor = await UserModel.findById(actorId);
          const actorName = actor ? `${actor.firstName} ${actor.lastName}` : 'Someone';
          const amount = deal.approvedAmount || deal.requestedAmount;
          const amountStr = new Intl.NumberFormat('en-US', {
            style: 'currency',
            currency: 'USD',
            minimumFractionDigits: 0,
          }).format(amount);

          await notificationService.send({
            organizationId,
            userId: dealOwner,
            type: stage === 'closed_won' ? 'deal_won' : 'deal_lost',
            title: stage === 'closed_won' ? 'Deal Won!' : 'Deal Lost',
            message: stage === 'closed_won'
              ? `${actorName} marked "${deal.name}" as won (${amountStr})`
              : `${actorName} marked "${deal.name}" as lost`,
            entityType: 'deal',
            entityId: id,
            link: `/crm`, // deals are shown in CRM
            triggeredBy: actorId,
          });
        } catch (err) {
          console.error('[DealService] Failed to send deal notification:', err);
        }
      }
    }

    return deal;
  }

  async markDealWon(
    id: string,
    organizationId: string,
    actorId: string
  ): Promise<DealDocument> {
    return this.updateDealStage(id, organizationId, 'closed_won', actorId);
  }

  async markDealLost(
    id: string,
    organizationId: string,
    reason: string,
    actorId: string
  ): Promise<DealDocument> {
    const deal = await DealModel.findOne({ _id: id, organizationId });
    if (!deal) {
      throw new NotFoundError('Deal');
    }

    deal.stage = 'closed_lost';
    deal.lostReason = reason;
    deal.lostAt = new Date();
    deal.actualCloseDate = new Date();

    await deal.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'deal.lost',
      entityType: 'deal',
      entityId: id,
      metadata: { reason },
    });

    return deal;
  }

  async deleteDeal(id: string, organizationId: string, actorId: string): Promise<void> {
    const deal = await DealModel.findOne({ _id: id, organizationId });
    if (!deal) {
      throw new NotFoundError('Deal');
    }

    await deal.deleteOne();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'deal.delete',
      entityType: 'deal',
      entityId: id,
      metadata: { dealNumber: deal.dealNumber },
    });
  }

  async getDealStats(organizationId: string): Promise<{
    total: number;
    byStage: Record<string, number>;
    totalValue: number;
    wonValue: number;
  }> {
    const [totalResult, stageResult, valueResult] = await Promise.all([
      DealModel.countDocuments({ organizationId }),
      DealModel.aggregate([
        { $match: { organizationId } },
        { $group: { _id: '$stage', count: { $sum: 1 } } },
      ]),
      DealModel.aggregate([
        { $match: { organizationId } },
        {
          $group: {
            _id: null,
            totalValue: { $sum: '$requestedAmount' },
            wonValue: {
              $sum: {
                $cond: [{ $eq: ['$stage', 'closed_won'] }, '$approvedAmount', 0],
              },
            },
          },
        },
      ]),
    ]);

    const byStage: Record<string, number> = {};
    stageResult.forEach((r) => {
      byStage[r._id] = r.count;
    });

    return {
      total: totalResult,
      byStage,
      totalValue: valueResult[0]?.totalValue || 0,
      wonValue: valueResult[0]?.wonValue || 0,
    };
  }
}

export const dealService = new DealService();
