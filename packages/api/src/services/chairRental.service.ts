import { ChairRental, IChairRental, RentalStatus, BillingFrequency } from '../models/schemas/chairRental.schema';
import { AssetModel } from '../models/schemas/asset.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import type { PaginationParams } from '@standard/shared';
import { Types } from 'mongoose';

interface CreateChairRentalInput {
  organizationId: string;
  assetId: string;
  tenantId: string;
  startDate: Date;
  endDate?: Date;
  rentalRate: number;
  billingFrequency: BillingFrequency;
  depositAmount?: number;
  depositPaid?: boolean;
  autoBillEnabled?: boolean;
  contractDocumentId?: string;
  notes?: string;
  internalNotes?: string;
}

interface UpdateChairRentalInput {
  endDate?: Date;
  rentalRate?: number;
  billingFrequency?: BillingFrequency;
  depositAmount?: number;
  depositPaid?: boolean;
  depositRefunded?: boolean;
  autoBillEnabled?: boolean;
  contractDocumentId?: string;
  contractSignedAt?: Date;
  notes?: string;
  internalNotes?: string;
}

interface ChairRentalQuery extends PaginationParams {
  organizationId: string;
  assetId?: string;
  tenantId?: string;
  status?: RentalStatus;
}

class ChairRentalService {
  async createRental(input: CreateChairRentalInput, actorId: string): Promise<IChairRental> {
    const { organizationId, assetId, tenantId } = input;

    // Verify asset exists
    const asset = await AssetModel.findOne({ _id: assetId, organizationId });
    if (!asset) throw new NotFoundError('Asset (chair/booth)');

    // Verify tenant exists
    const tenant = await ContactModel.findOne({ _id: tenantId, organizationId });
    if (!tenant) throw new NotFoundError('Tenant contact');

    // Check if there's already an active rental for this chair
    const existingRental = await ChairRental.findOne({
      organizationId,
      assetId,
      status: 'active',
    });

    if (existingRental) {
      throw new ValidationError('This chair already has an active rental');
    }

    // Get names for denormalization
    const assetName = asset.name;
    const tenantName = `${tenant.attributes?.firstName || ''} ${tenant.attributes?.lastName || ''}`.trim();

    // Calculate next billing date
    let nextBillingDate: Date | undefined;
    if (input.autoBillEnabled !== false) {
      nextBillingDate = this.calculateNextBillingDate(input.startDate, input.billingFrequency);
    }

    const rental = await ChairRental.create({
      organizationId,
      assetId,
      assetName,
      tenantId,
      tenantName,
      startDate: input.startDate,
      endDate: input.endDate,
      status: 'pending',
      rentalRate: input.rentalRate,
      billingFrequency: input.billingFrequency,
      depositAmount: input.depositAmount,
      depositPaid: input.depositPaid || false,
      depositRefunded: false,
      autoBillEnabled: input.autoBillEnabled !== false,
      nextBillingDate,
      contractDocumentId: input.contractDocumentId,
      statusHistory: [
        {
          status: 'pending',
          timestamp: new Date(),
          changedBy: new Types.ObjectId(actorId),
          reason: 'Rental agreement created',
        },
      ],
      notes: input.notes,
      internalNotes: input.internalNotes,
    });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'chair_rental.create',
      entityType: 'chair_rental',
      entityId: rental._id.toString(),
      metadata: {
        assetId,
        tenantId,
        rentalRate: input.rentalRate,
        billingFrequency: input.billingFrequency,
      },
    });

    return rental;
  }

  async getRentalById(id: string, organizationId: string): Promise<IChairRental> {
    const rental = await ChairRental.findOne({ _id: id, organizationId })
      .populate('assetId', 'name code')
      .populate('tenantId', 'attributes.firstName attributes.lastName attributes.email attributes.phone');
    if (!rental) throw new NotFoundError('Chair rental');
    return rental;
  }

  async queryRentals(query: ChairRentalQuery): Promise<{ rentals: IChairRental[]; total: number }> {
    const {
      organizationId,
      assetId,
      tenantId,
      status,
      page = 1,
      limit = 20,
      sortBy = 'startDate',
      sortOrder = 'desc',
    } = query;

    const filter: Record<string, unknown> = { organizationId };

    if (assetId) filter.assetId = assetId;
    if (tenantId) filter.tenantId = tenantId;
    if (status) filter.status = status;

    const sort: Record<string, 1 | -1> = {};
    sort[sortBy || 'startDate'] = sortOrder === 'asc' ? 1 : -1;

    const [rentals, total] = await Promise.all([
      ChairRental.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('assetId', 'name code')
        .populate('tenantId', 'attributes.firstName attributes.lastName')
        .exec(),
      ChairRental.countDocuments(filter),
    ]);

    return { rentals, total };
  }

  async updateRental(
    id: string,
    organizationId: string,
    input: UpdateChairRentalInput,
    actorId: string
  ): Promise<IChairRental> {
    const rental = await ChairRental.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );
    if (!rental) throw new NotFoundError('Chair rental');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'chair_rental.update',
      entityType: 'chair_rental',
      entityId: id,
      metadata: { changes: input },
    });

    return rental;
  }

  async activateRental(id: string, organizationId: string, actorId: string): Promise<IChairRental> {
    const rental = await ChairRental.findOne({ _id: id, organizationId });
    if (!rental) throw new NotFoundError('Chair rental');

    if (rental.status !== 'pending') {
      throw new ValidationError(`Cannot activate rental with status: ${rental.status}`);
    }

    // Check deposit if required
    if (rental.depositAmount && rental.depositAmount > 0 && !rental.depositPaid) {
      throw new ValidationError('Deposit must be paid before activating rental');
    }

    // Check no other active rental for this chair
    const existingActive = await ChairRental.findOne({
      organizationId,
      assetId: rental.assetId,
      status: 'active',
      _id: { $ne: id },
    });

    if (existingActive) {
      throw new ValidationError('Another active rental exists for this chair');
    }

    rental.status = 'active';
    rental.statusHistory.push({
      status: 'active',
      timestamp: new Date(),
      changedBy: new Types.ObjectId(actorId),
      reason: 'Rental activated',
    });

    await rental.save();

    // Update the asset status to in_use
    await AssetModel.findByIdAndUpdate(rental.assetId, {
      $set: {
        status: 'in_use',
        assignedToContactId: rental.tenantId,
        assignedAt: new Date(),
        assignmentNotes: `Chair rental: ${rental._id}`,
      },
    });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'chair_rental.activate',
      entityType: 'chair_rental',
      entityId: id,
      metadata: {},
    });

    return rental;
  }

  async suspendRental(id: string, organizationId: string, reason: string, actorId: string): Promise<IChairRental> {
    const rental = await ChairRental.findOne({ _id: id, organizationId });
    if (!rental) throw new NotFoundError('Chair rental');

    if (rental.status !== 'active') {
      throw new ValidationError(`Cannot suspend rental with status: ${rental.status}`);
    }

    rental.status = 'suspended';
    rental.statusHistory.push({
      status: 'suspended',
      timestamp: new Date(),
      changedBy: new Types.ObjectId(actorId),
      reason,
    });

    await rental.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'chair_rental.suspend',
      entityType: 'chair_rental',
      entityId: id,
      metadata: { reason },
    });

    return rental;
  }

  async reinstateRental(id: string, organizationId: string, actorId: string): Promise<IChairRental> {
    const rental = await ChairRental.findOne({ _id: id, organizationId });
    if (!rental) throw new NotFoundError('Chair rental');

    if (rental.status !== 'suspended') {
      throw new ValidationError(`Cannot reinstate rental with status: ${rental.status}`);
    }

    rental.status = 'active';
    rental.statusHistory.push({
      status: 'active',
      timestamp: new Date(),
      changedBy: new Types.ObjectId(actorId),
      reason: 'Rental reinstated',
    });

    await rental.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'chair_rental.reinstate',
      entityType: 'chair_rental',
      entityId: id,
      metadata: {},
    });

    return rental;
  }

  async terminateRental(id: string, organizationId: string, reason: string, actorId: string): Promise<IChairRental> {
    const rental = await ChairRental.findOne({ _id: id, organizationId });
    if (!rental) throw new NotFoundError('Chair rental');

    if (rental.status === 'terminated') {
      throw new ValidationError('Rental is already terminated');
    }

    rental.status = 'terminated';
    rental.endDate = new Date();
    rental.statusHistory.push({
      status: 'terminated',
      timestamp: new Date(),
      changedBy: new Types.ObjectId(actorId),
      reason,
    });

    await rental.save();

    // Free up the asset
    await AssetModel.findByIdAndUpdate(rental.assetId, {
      $set: {
        status: 'available',
        assignedToContactId: undefined,
        assignedAt: undefined,
        assignmentNotes: undefined,
      },
    });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'chair_rental.terminate',
      entityType: 'chair_rental',
      entityId: id,
      metadata: { reason },
    });

    return rental;
  }

  async recordBilling(id: string, organizationId: string, actorId: string): Promise<IChairRental> {
    const rental = await ChairRental.findOne({ _id: id, organizationId });
    if (!rental) throw new NotFoundError('Chair rental');

    if (rental.status !== 'active') {
      throw new ValidationError('Can only bill active rentals');
    }

    rental.lastBilledDate = new Date();
    rental.nextBillingDate = this.calculateNextBillingDate(new Date(), rental.billingFrequency);

    await rental.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'chair_rental.billed',
      entityType: 'chair_rental',
      entityId: id,
      metadata: {
        amount: rental.rentalRate,
        nextBillingDate: rental.nextBillingDate,
      },
    });

    return rental;
  }

  async refundDeposit(id: string, organizationId: string, actorId: string): Promise<IChairRental> {
    const rental = await ChairRental.findOne({ _id: id, organizationId });
    if (!rental) throw new NotFoundError('Chair rental');

    if (!rental.depositPaid) {
      throw new ValidationError('Deposit was not paid');
    }

    if (rental.depositRefunded) {
      throw new ValidationError('Deposit was already refunded');
    }

    rental.depositRefunded = true;
    await rental.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'chair_rental.deposit_refunded',
      entityType: 'chair_rental',
      entityId: id,
      metadata: { amount: rental.depositAmount },
    });

    return rental;
  }

  private calculateNextBillingDate(fromDate: Date, frequency: BillingFrequency): Date {
    const next = new Date(fromDate);
    switch (frequency) {
      case 'daily':
        next.setDate(next.getDate() + 1);
        break;
      case 'weekly':
        next.setDate(next.getDate() + 7);
        break;
      case 'biweekly':
        next.setDate(next.getDate() + 14);
        break;
      case 'monthly':
        next.setMonth(next.getMonth() + 1);
        break;
    }
    return next;
  }

  // Get rentals due for billing
  async getRentalsDueForBilling(organizationId: string): Promise<IChairRental[]> {
    const today = new Date();
    return ChairRental.find({
      organizationId,
      status: 'active',
      autoBillEnabled: true,
      nextBillingDate: { $lte: today },
    })
      .populate('assetId', 'name')
      .populate('tenantId', 'attributes.firstName attributes.lastName attributes.email')
      .exec();
  }

  // Get rental summary for dashboard
  async getRentalSummary(organizationId: string): Promise<{
    totalRentals: number;
    activeRentals: number;
    pendingRentals: number;
    monthlyRevenue: number;
    occupancyRate: number;
  }> {
    const [totalRentals, statusCounts, totalChairs] = await Promise.all([
      ChairRental.countDocuments({ organizationId }),
      ChairRental.aggregate([
        { $match: { organizationId: new Types.ObjectId(organizationId) } },
        { $group: { _id: '$status', count: { $sum: 1 }, totalRate: { $sum: '$rentalRate' } } },
      ]),
      AssetModel.countDocuments({
        organizationId,
        isActive: true,
        // Assuming chairs are a specific asset type - adjust as needed
      }),
    ]);

    const activeData = statusCounts.find((s: { _id: string }) => s._id === 'active') || { count: 0, totalRate: 0 };
    const pendingData = statusCounts.find((s: { _id: string }) => s._id === 'pending') || { count: 0 };

    // Calculate monthly revenue based on active rentals
    let monthlyRevenue = 0;
    const activeRentals = await ChairRental.find({ organizationId, status: 'active' });
    for (const rental of activeRentals) {
      switch (rental.billingFrequency) {
        case 'daily':
          monthlyRevenue += rental.rentalRate * 30;
          break;
        case 'weekly':
          monthlyRevenue += rental.rentalRate * 4;
          break;
        case 'biweekly':
          monthlyRevenue += rental.rentalRate * 2;
          break;
        case 'monthly':
          monthlyRevenue += rental.rentalRate;
          break;
      }
    }

    return {
      totalRentals,
      activeRentals: activeData.count,
      pendingRentals: pendingData.count,
      monthlyRevenue,
      occupancyRate: totalChairs > 0 ? (activeData.count / totalChairs) * 100 : 0,
    };
  }

  // Get rental for a specific tenant
  async getTenantRental(organizationId: string, tenantId: string): Promise<IChairRental | null> {
    return ChairRental.findOne({
      organizationId,
      tenantId,
      status: { $in: ['active', 'pending'] },
    })
      .populate('assetId', 'name code')
      .exec();
  }
}

export const chairRentalService = new ChairRentalService();
