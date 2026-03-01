import { ServiceTransaction, IServiceTransaction, TransactionStatus } from '../models/schemas/serviceTransaction.schema';
import { CommissionRule } from '../models/schemas/commissionRule.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import type { PaginationParams } from '@standard/shared';
import { Types } from 'mongoose';

interface CreateServiceTransactionInput {
  organizationId: string;
  providerId: string;
  providerType?: string;
  clientId?: string;
  clientName?: string;
  serviceDate: Date;
  serviceType: string;
  serviceDescription?: string;
  duration?: number;
  amount: number;
  tip?: number;
  productsSold?: number;
  paymentMethod: 'cash' | 'card' | 'check' | 'other';
  paymentReference?: string;
  locationId?: string;
  assetId?: string;
  notes?: string;
}

interface ServiceTransactionQuery extends PaginationParams {
  organizationId: string;
  providerId?: string;
  clientId?: string;
  serviceType?: string;
  status?: TransactionStatus;
  includedInPayout?: boolean;
  startDate?: Date;
  endDate?: Date;
}

class ServiceTransactionService {
  // Calculate commission based on rules
  private async calculateCommission(
    organizationId: string,
    providerId: string,
    providerType: string,
    serviceType: string,
    amount: number
  ): Promise<{ rate: number; type: 'percentage' | 'flat'; amount: number }> {
    // Find applicable commission rule (highest priority first)
    const rules = await CommissionRule.find({
      organizationId,
      isActive: true,
      $and: [
        {
          $or: [
            { effectiveFrom: { $exists: false } },
            { effectiveFrom: { $lte: new Date() } },
          ],
        },
        {
          $or: [
            { effectiveTo: { $exists: false } },
            { effectiveTo: { $gte: new Date() } },
          ],
        },
      ],
    }).sort({ priority: -1 });

    for (const rule of rules) {
      // Check if rule applies to this provider
      const appliesToProvider =
        (!rule.providerTypes || rule.providerTypes.length === 0 || rule.providerTypes.includes(providerType)) &&
        (!rule.specificProviderIds || rule.specificProviderIds.length === 0 ||
          rule.specificProviderIds.some((id) => id.toString() === providerId));

      // Check if rule applies to this service type
      const appliesToService =
        !rule.serviceTypes || rule.serviceTypes.length === 0 || rule.serviceTypes.includes(serviceType);

      if (appliesToProvider && appliesToService) {
        switch (rule.ruleType) {
          case 'percentage':
            return {
              rate: rule.percentage || 0,
              type: 'percentage',
              amount: (amount * (rule.percentage || 0)) / 100,
            };

          case 'flat_per_service':
            return {
              rate: rule.flatAmount || 0,
              type: 'flat',
              amount: rule.flatAmount || 0,
            };

          case 'tiered':
            if (rule.tiers && rule.tiers.length > 0) {
              let commissionAmount = 0;
              let remainingAmount = amount;

              for (const tier of rule.tiers.sort((a, b) => a.minAmount - b.minAmount)) {
                const tierMax = tier.maxAmount || Infinity;
                const tierMin = tier.minAmount;

                if (remainingAmount <= 0) break;

                const amountInTier = Math.min(
                  remainingAmount,
                  Math.max(0, tierMax - tierMin)
                );

                if (amountInTier > 0) {
                  commissionAmount += (amountInTier * tier.percentage) / 100;
                  remainingAmount -= amountInTier;
                }
              }

              return {
                rate: Math.round((commissionAmount / amount) * 100),
                type: 'percentage',
                amount: commissionAmount,
              };
            }
            break;

          case 'flat_rental':
            // Flat rental = no commission on services
            return { rate: 0, type: 'percentage', amount: 0 };
        }
      }
    }

    // Default: 40% commission if no rule found
    return {
      rate: 40,
      type: 'percentage',
      amount: amount * 0.4,
    };
  }

  async createTransaction(input: CreateServiceTransactionInput, actorId: string): Promise<IServiceTransaction> {
    const { organizationId, providerId, amount } = input;

    // Verify provider exists
    const provider = await ContactModel.findOne({ _id: providerId, organizationId });
    if (!provider) throw new NotFoundError('Provider contact');

    // Get provider type from contact
    const providerType = input.providerType || provider.contactType || 'stylist';

    // Calculate commission
    const commission = await this.calculateCommission(
      organizationId,
      providerId,
      providerType,
      input.serviceType,
      amount
    );

    const providerEarnings = amount - commission.amount + (input.tip || 0);

    const transaction = await ServiceTransaction.create({
      organizationId,
      providerId,
      providerType,
      clientId: input.clientId,
      clientName: input.clientName,
      serviceDate: input.serviceDate,
      serviceType: input.serviceType,
      serviceDescription: input.serviceDescription,
      duration: input.duration,
      amount,
      tip: input.tip || 0,
      productsSold: input.productsSold || 0,
      commissionRate: commission.rate,
      commissionType: commission.type,
      commissionAmount: commission.amount,
      providerEarnings,
      paymentMethod: input.paymentMethod,
      paymentReference: input.paymentReference,
      includedInPayout: false,
      status: 'completed',
      locationId: input.locationId,
      assetId: input.assetId,
      notes: input.notes,
    });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'service_transaction.create',
      entityType: 'service_transaction',
      entityId: transaction._id.toString(),
      metadata: {
        providerId,
        amount,
        serviceType: input.serviceType,
        commissionAmount: commission.amount,
      },
    });

    return transaction;
  }

  async getTransactionById(id: string, organizationId: string): Promise<IServiceTransaction> {
    const transaction = await ServiceTransaction.findOne({ _id: id, organizationId })
      .populate('providerId', 'attributes.firstName attributes.lastName')
      .populate('clientId', 'attributes.firstName attributes.lastName');
    if (!transaction) throw new NotFoundError('Service transaction');
    return transaction;
  }

  async queryTransactions(query: ServiceTransactionQuery): Promise<{ transactions: IServiceTransaction[]; total: number }> {
    const {
      organizationId,
      providerId,
      clientId,
      serviceType,
      status,
      includedInPayout,
      startDate,
      endDate,
      page = 1,
      limit = 20,
      sortBy = 'serviceDate',
      sortOrder = 'desc',
    } = query;

    const filter: Record<string, unknown> = { organizationId };

    if (providerId) filter.providerId = providerId;
    if (clientId) filter.clientId = clientId;
    if (serviceType) filter.serviceType = serviceType;
    if (status) filter.status = status;
    if (includedInPayout !== undefined) filter.includedInPayout = includedInPayout;
    if (startDate || endDate) {
      filter.serviceDate = {};
      if (startDate) (filter.serviceDate as Record<string, Date>).$gte = startDate;
      if (endDate) (filter.serviceDate as Record<string, Date>).$lte = endDate;
    }

    const sort: Record<string, 1 | -1> = {};
    sort[sortBy || 'serviceDate'] = sortOrder === 'asc' ? 1 : -1;

    const [transactions, total] = await Promise.all([
      ServiceTransaction.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('providerId', 'attributes.firstName attributes.lastName')
        .populate('clientId', 'attributes.firstName attributes.lastName')
        .exec(),
      ServiceTransaction.countDocuments(filter),
    ]);

    return { transactions, total };
  }

  async updateTransaction(
    id: string,
    organizationId: string,
    input: Partial<CreateServiceTransactionInput>,
    actorId: string
  ): Promise<IServiceTransaction> {
    const transaction = await ServiceTransaction.findOne({ _id: id, organizationId });
    if (!transaction) throw new NotFoundError('Service transaction');

    if (transaction.includedInPayout) {
      throw new ValidationError('Cannot modify transaction already included in payout');
    }

    // If amount changed, recalculate commission
    if (input.amount !== undefined && input.amount !== transaction.amount) {
      const commission = await this.calculateCommission(
        organizationId,
        transaction.providerId.toString(),
        transaction.providerType,
        input.serviceType || transaction.serviceType,
        input.amount
      );

      transaction.amount = input.amount;
      transaction.commissionRate = commission.rate;
      transaction.commissionType = commission.type;
      transaction.commissionAmount = commission.amount;
      transaction.providerEarnings = input.amount - commission.amount + (input.tip ?? transaction.tip ?? 0);
    }

    // Update other fields
    if (input.tip !== undefined) {
      transaction.tip = input.tip;
      transaction.providerEarnings = transaction.amount - transaction.commissionAmount + input.tip;
    }
    if (input.serviceType) transaction.serviceType = input.serviceType;
    if (input.serviceDescription) transaction.serviceDescription = input.serviceDescription;
    if (input.notes) transaction.notes = input.notes;
    if (input.paymentMethod) transaction.paymentMethod = input.paymentMethod;
    if (input.paymentReference) transaction.paymentReference = input.paymentReference;

    await transaction.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'service_transaction.update',
      entityType: 'service_transaction',
      entityId: id,
      metadata: { changes: input },
    });

    return transaction;
  }

  async voidTransaction(id: string, organizationId: string, reason: string, actorId: string): Promise<IServiceTransaction> {
    const transaction = await ServiceTransaction.findOne({ _id: id, organizationId });
    if (!transaction) throw new NotFoundError('Service transaction');

    if (transaction.includedInPayout) {
      throw new ValidationError('Cannot void transaction already included in payout');
    }

    transaction.status = 'voided';
    transaction.notes = `${transaction.notes || ''}\nVoided: ${reason}`.trim();

    await transaction.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'service_transaction.void',
      entityType: 'service_transaction',
      entityId: id,
      metadata: { reason },
    });

    return transaction;
  }

  async refundTransaction(id: string, organizationId: string, reason: string, actorId: string): Promise<IServiceTransaction> {
    const transaction = await ServiceTransaction.findOne({ _id: id, organizationId });
    if (!transaction) throw new NotFoundError('Service transaction');

    if (transaction.status === 'voided') {
      throw new ValidationError('Cannot refund voided transaction');
    }

    transaction.status = 'refunded';
    transaction.notes = `${transaction.notes || ''}\nRefunded: ${reason}`.trim();

    await transaction.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'service_transaction.refund',
      entityType: 'service_transaction',
      entityId: id,
      metadata: { reason, amount: transaction.amount },
    });

    return transaction;
  }

  // Get earnings summary for a provider
  async getProviderEarningsSummary(
    organizationId: string,
    providerId: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<{
    totalServices: number;
    totalRevenue: number;
    totalCommission: number;
    totalEarnings: number;
    totalTips: number;
    avgServiceAmount: number;
  }> {
    const match: Record<string, unknown> = {
      organizationId: new Types.ObjectId(organizationId),
      providerId: new Types.ObjectId(providerId),
      status: 'completed',
    };

    if (startDate || endDate) {
      match.serviceDate = {};
      if (startDate) (match.serviceDate as Record<string, Date>).$gte = startDate;
      if (endDate) (match.serviceDate as Record<string, Date>).$lte = endDate;
    }

    const result = await ServiceTransaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: null,
          totalServices: { $sum: 1 },
          totalRevenue: { $sum: '$amount' },
          totalCommission: { $sum: '$commissionAmount' },
          totalEarnings: { $sum: '$providerEarnings' },
          totalTips: { $sum: '$tip' },
        },
      },
    ]);

    const data = result[0] || {
      totalServices: 0,
      totalRevenue: 0,
      totalCommission: 0,
      totalEarnings: 0,
      totalTips: 0,
    };

    return {
      ...data,
      avgServiceAmount: data.totalServices > 0 ? data.totalRevenue / data.totalServices : 0,
    };
  }

  // Get service type breakdown
  async getServiceTypeBreakdown(
    organizationId: string,
    providerId?: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<Array<{ serviceType: string; count: number; revenue: number }>> {
    const match: Record<string, unknown> = {
      organizationId: new Types.ObjectId(organizationId),
      status: 'completed',
    };

    if (providerId) match.providerId = new Types.ObjectId(providerId);
    if (startDate || endDate) {
      match.serviceDate = {};
      if (startDate) (match.serviceDate as Record<string, Date>).$gte = startDate;
      if (endDate) (match.serviceDate as Record<string, Date>).$lte = endDate;
    }

    return ServiceTransaction.aggregate([
      { $match: match },
      {
        $group: {
          _id: '$serviceType',
          count: { $sum: 1 },
          revenue: { $sum: '$amount' },
        },
      },
      {
        $project: {
          serviceType: '$_id',
          count: 1,
          revenue: 1,
          _id: 0,
        },
      },
      { $sort: { revenue: -1 } },
    ]);
  }
}

export const serviceTransactionService = new ServiceTransactionService();
