import { Payout, IPayout, PayoutStatus, PayoutMethod } from '../models/schemas/payout.schema';
import { ServiceTransaction, IServiceTransaction } from '../models/schemas/serviceTransaction.schema';
import { ChairRental } from '../models/schemas/chairRental.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import type { PaginationParams } from '@standard/shared';
import { Types } from 'mongoose';

interface CreatePayoutInput {
  organizationId: string;
  recipientId: string;
  recipientType?: string;
  periodStart: Date;
  periodEnd: Date;
  payoutMethod?: PayoutMethod;
  internalNotes?: string;
  recipientNotes?: string;
}

interface PayoutQuery extends PaginationParams {
  organizationId: string;
  recipientId?: string;
  status?: PayoutStatus;
  periodStart?: Date;
  periodEnd?: Date;
}

interface PayoutLineItem {
  description: string;
  type: 'earning' | 'commission' | 'deduction' | 'adjustment';
  amount: number;
  reference?: string;
}

class PayoutService {
  // Generate payout for a provider based on service transactions
  async generatePayout(input: CreatePayoutInput, actorId: string): Promise<IPayout> {
    const { organizationId, recipientId, periodStart, periodEnd } = input;

    // Verify recipient exists
    const contact = await ContactModel.findOne({ _id: recipientId, organizationId });
    if (!contact) throw new NotFoundError('Contact');

    // Check for existing payout in same period
    const existingPayout = await Payout.findOne({
      organizationId,
      recipientId,
      periodStart: { $lte: periodEnd },
      periodEnd: { $gte: periodStart },
      status: { $nin: ['cancelled', 'failed'] },
    });

    if (existingPayout) {
      throw new ValidationError('A payout already exists for this period');
    }

    // Get unpaid service transactions for this provider in the period
    const transactions = await ServiceTransaction.find({
      organizationId,
      providerId: recipientId,
      serviceDate: { $gte: periodStart, $lte: periodEnd },
      status: 'completed',
      includedInPayout: false,
    });

    // Calculate earnings
    let grossEarnings = 0;
    let totalCommission = 0;
    const lineItems: PayoutLineItem[] = [];

    for (const tx of transactions) {
      grossEarnings += tx.amount + (tx.tip || 0);
      totalCommission += tx.commissionAmount;

      lineItems.push({
        description: `${tx.serviceType} - ${tx.serviceDate.toLocaleDateString()}`,
        type: 'earning',
        amount: tx.amount + (tx.tip || 0),
        reference: tx._id.toString(),
      });

      lineItems.push({
        description: `Commission (${tx.commissionRate}%)`,
        type: 'commission',
        amount: -tx.commissionAmount,
        reference: tx._id.toString(),
      });
    }

    // Check for chair rental deductions
    const activeRental = await ChairRental.findOne({
      organizationId,
      tenantId: recipientId,
      status: 'active',
    });

    let deductions = 0;
    if (activeRental && activeRental.rentalRate) {
      // Calculate rental for the period
      const daysInPeriod = Math.ceil(
        (periodEnd.getTime() - periodStart.getTime()) / (1000 * 60 * 60 * 24)
      );

      let rentalDeduction = 0;
      switch (activeRental.billingFrequency) {
        case 'daily':
          rentalDeduction = activeRental.rentalRate * daysInPeriod;
          break;
        case 'weekly':
          rentalDeduction = activeRental.rentalRate * Math.ceil(daysInPeriod / 7);
          break;
        case 'biweekly':
          rentalDeduction = activeRental.rentalRate * Math.ceil(daysInPeriod / 14);
          break;
        case 'monthly':
          rentalDeduction = activeRental.rentalRate * Math.ceil(daysInPeriod / 30);
          break;
      }

      deductions = rentalDeduction;
      lineItems.push({
        description: `Chair Rental (${activeRental.billingFrequency})`,
        type: 'deduction',
        amount: -rentalDeduction,
        reference: activeRental._id.toString(),
      });
    }

    const netAmount = grossEarnings - totalCommission - deductions;

    // Create payout
    const payout = await Payout.create({
      organizationId,
      recipientId,
      recipientType: input.recipientType || 'stylist',
      periodStart,
      periodEnd,
      grossEarnings,
      commissionAmount: totalCommission,
      deductions,
      adjustments: 0,
      netAmount,
      lineItems,
      payoutMethod: input.payoutMethod || 'check',
      status: 'pending',
      statusHistory: [
        {
          status: 'pending',
          timestamp: new Date(),
          changedBy: new Types.ObjectId(actorId),
          notes: 'Payout generated',
        },
      ],
      internalNotes: input.internalNotes,
      recipientNotes: input.recipientNotes,
    });

    // Mark transactions as included in payout
    await ServiceTransaction.updateMany(
      { _id: { $in: transactions.map((t) => t._id) } },
      { $set: { payoutId: payout._id, includedInPayout: true } }
    );

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'payout.generate',
      entityType: 'payout',
      entityId: payout._id.toString(),
      metadata: {
        recipientId,
        periodStart,
        periodEnd,
        netAmount,
        transactionCount: transactions.length,
      },
    });

    return payout;
  }

  async getPayoutById(id: string, organizationId: string): Promise<IPayout> {
    const payout = await Payout.findOne({ _id: id, organizationId })
      .populate('recipientId', 'attributes.firstName attributes.lastName attributes.email');
    if (!payout) throw new NotFoundError('Payout');
    return payout;
  }

  async queryPayouts(query: PayoutQuery): Promise<{ payouts: IPayout[]; total: number }> {
    const {
      organizationId,
      recipientId,
      status,
      periodStart,
      periodEnd,
      page = 1,
      limit = 20,
      sortBy = 'periodEnd',
      sortOrder = 'desc',
    } = query;

    const filter: Record<string, unknown> = { organizationId };

    if (recipientId) filter.recipientId = recipientId;
    if (status) filter.status = status;
    if (periodStart) filter.periodStart = { $gte: periodStart };
    if (periodEnd) filter.periodEnd = { $lte: periodEnd };

    const sort: Record<string, 1 | -1> = {};
    sort[sortBy || 'periodEnd'] = sortOrder === 'asc' ? 1 : -1;

    const [payouts, total] = await Promise.all([
      Payout.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('recipientId', 'attributes.firstName attributes.lastName')
        .exec(),
      Payout.countDocuments(filter),
    ]);

    return { payouts, total };
  }

  async approvePaynout(id: string, organizationId: string, actorId: string): Promise<IPayout> {
    const payout = await Payout.findOne({ _id: id, organizationId });
    if (!payout) throw new NotFoundError('Payout');

    if (payout.status !== 'pending') {
      throw new ValidationError(`Cannot approve payout with status: ${payout.status}`);
    }

    payout.status = 'approved';
    payout.approvedBy = new Types.ObjectId(actorId);
    payout.approvedAt = new Date();
    payout.statusHistory.push({
      status: 'approved',
      timestamp: new Date(),
      changedBy: new Types.ObjectId(actorId),
    });

    await payout.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'payout.approve',
      entityType: 'payout',
      entityId: id,
      metadata: { netAmount: payout.netAmount },
    });

    return payout;
  }

  async processPaynout(id: string, organizationId: string, paymentDetails: Record<string, string>, actorId: string): Promise<IPayout> {
    const payout = await Payout.findOne({ _id: id, organizationId });
    if (!payout) throw new NotFoundError('Payout');

    if (payout.status !== 'approved') {
      throw new ValidationError(`Cannot process payout with status: ${payout.status}`);
    }

    payout.status = 'processing';
    payout.paymentDetails = paymentDetails;
    payout.statusHistory.push({
      status: 'processing',
      timestamp: new Date(),
      changedBy: new Types.ObjectId(actorId),
    });

    await payout.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'payout.process',
      entityType: 'payout',
      entityId: id,
      metadata: {},
    });

    return payout;
  }

  async completePayout(id: string, organizationId: string, actorId: string): Promise<IPayout> {
    const payout = await Payout.findOne({ _id: id, organizationId });
    if (!payout) throw new NotFoundError('Payout');

    if (payout.status !== 'processing') {
      throw new ValidationError(`Cannot complete payout with status: ${payout.status}`);
    }

    payout.status = 'completed';
    payout.processedAt = new Date();
    payout.statusHistory.push({
      status: 'completed',
      timestamp: new Date(),
      changedBy: new Types.ObjectId(actorId),
    });

    await payout.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'payout.complete',
      entityType: 'payout',
      entityId: id,
      metadata: { netAmount: payout.netAmount },
    });

    return payout;
  }

  async cancelPayout(id: string, organizationId: string, reason: string, actorId: string): Promise<IPayout> {
    const payout = await Payout.findOne({ _id: id, organizationId });
    if (!payout) throw new NotFoundError('Payout');

    if (['completed', 'cancelled'].includes(payout.status)) {
      throw new ValidationError(`Cannot cancel payout with status: ${payout.status}`);
    }

    // Unmark transactions
    await ServiceTransaction.updateMany(
      { payoutId: payout._id },
      { $set: { payoutId: null, includedInPayout: false } }
    );

    payout.status = 'cancelled';
    payout.statusHistory.push({
      status: 'cancelled',
      timestamp: new Date(),
      changedBy: new Types.ObjectId(actorId),
      notes: reason,
    });

    await payout.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'payout.cancel',
      entityType: 'payout',
      entityId: id,
      metadata: { reason },
    });

    return payout;
  }

  async addAdjustment(
    id: string,
    organizationId: string,
    description: string,
    amount: number,
    actorId: string
  ): Promise<IPayout> {
    const payout = await Payout.findOne({ _id: id, organizationId });
    if (!payout) throw new NotFoundError('Payout');

    if (payout.status !== 'pending') {
      throw new ValidationError('Can only add adjustments to pending payouts');
    }

    payout.lineItems.push({
      description,
      type: 'adjustment',
      amount,
    });

    payout.adjustments += amount;
    payout.netAmount = payout.grossEarnings - payout.commissionAmount - payout.deductions + payout.adjustments;

    await payout.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'payout.adjustment',
      entityType: 'payout',
      entityId: id,
      metadata: { description, amount },
    });

    return payout;
  }

  // Get payout summary for a provider
  async getProviderPayoutSummary(
    organizationId: string,
    providerId: string
  ): Promise<{
    totalPaid: number;
    pendingAmount: number;
    unpaidTransactions: number;
    lastPayoutDate: Date | null;
  }> {
    const [completedPayouts, pendingPayouts, unpaidCount] = await Promise.all([
      Payout.aggregate([
        {
          $match: {
            organizationId: new Types.ObjectId(organizationId),
            recipientId: new Types.ObjectId(providerId),
            status: 'completed',
          },
        },
        { $group: { _id: null, total: { $sum: '$netAmount' }, lastDate: { $max: '$processedAt' } } },
      ]),
      Payout.aggregate([
        {
          $match: {
            organizationId: new Types.ObjectId(organizationId),
            recipientId: new Types.ObjectId(providerId),
            status: { $in: ['pending', 'approved', 'processing'] },
          },
        },
        { $group: { _id: null, total: { $sum: '$netAmount' } } },
      ]),
      ServiceTransaction.countDocuments({
        organizationId,
        providerId,
        status: 'completed',
        includedInPayout: false,
      }),
    ]);

    return {
      totalPaid: completedPayouts[0]?.total || 0,
      pendingAmount: pendingPayouts[0]?.total || 0,
      unpaidTransactions: unpaidCount,
      lastPayoutDate: completedPayouts[0]?.lastDate || null,
    };
  }
}

export const payoutService = new PayoutService();
