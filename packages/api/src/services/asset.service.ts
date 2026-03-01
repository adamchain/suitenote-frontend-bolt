import { AssetTypeModel, AssetTypeDocument } from '../models/schemas/assetType.schema';
import { AssetModel, AssetDocument } from '../models/schemas/asset.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import type { AssetStatus, PaginationParams, AssetAttributeField } from '@standard/shared';

// ============ Interfaces ============

interface CreateAssetTypeInput {
  organizationId: string;
  name: string;
  description?: string;
  singularLabel: string;
  pluralLabel: string;
  attributeSchema?: AssetAttributeField[];
  isSchedulable?: boolean;
  defaultDuration?: number;
  trackInventory?: boolean;
  color?: string;
  icon?: string;
}

interface CreateAssetInput {
  organizationId: string;
  assetTypeId: string;
  locationId?: string;
  parentAssetId?: string; // For creating sub-assets
  name: string;
  code?: string;
  description?: string;
  attributes?: Record<string, unknown>;
  isSchedulable?: boolean;
  quantityOnHand?: number;
  reorderLevel?: number;
  purchaseDate?: Date;
  purchasePrice?: number;
  currentValue?: number;
  tags?: string[];
}

interface UpdateAssetInput {
  name?: string;
  code?: string;
  description?: string;
  locationId?: string;
  attributes?: Record<string, unknown>;
  isSchedulable?: boolean;
  quantityOnHand?: number;
  reorderLevel?: number;
  purchaseDate?: Date;
  purchasePrice?: number;
  currentValue?: number;
  tags?: string[];
  lastMaintenanceDate?: Date;
  nextMaintenanceDate?: Date;
  maintenanceNotes?: string;
}

interface AssetQuery extends PaginationParams {
  organizationId: string;
  assetTypeId?: string;
  locationId?: string;
  parentAssetId?: string; // Filter by parent
  topLevelOnly?: boolean; // Only get assets without parents
  status?: AssetStatus;
  assignedToContactId?: string;
  tags?: string[];
  isSchedulable?: boolean;
  needsMaintenance?: boolean;
  search?: string;
}

interface AddValueHistoryInput {
  value: number; // In cents
  reason?: string;
  notes?: string;
}

class AssetService {
  // ============ Asset Types ============

  async createAssetType(input: CreateAssetTypeInput, actorId: string): Promise<AssetTypeDocument> {
    const nameTrimmed = input.name?.trim();
    if (!nameTrimmed) {
      throw new ValidationError('Asset type name is required');
    }

    const existing = await AssetTypeModel.findOne({
      organizationId: input.organizationId,
      name: { $regex: new RegExp(`^${nameTrimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') },
    });
    if (existing) {
      throw new ValidationError('An asset type with this name already exists.');
    }

    let assetType: AssetTypeDocument;
    try {
      assetType = await AssetTypeModel.create({
        organizationId: input.organizationId,
        name: nameTrimmed,
        description: input.description,
        singularLabel: input.singularLabel,
        pluralLabel: input.pluralLabel,
        attributeSchema: input.attributeSchema || [],
        isSchedulable: input.isSchedulable ?? false,
        defaultDuration: input.defaultDuration,
        trackInventory: input.trackInventory ?? false,
        color: input.color || '#6366f1',
        icon: input.icon,
        isActive: true,
      });
    } catch (err: unknown) {
      const mongoErr = err as { name?: string; code?: number };
      if (mongoErr?.name === 'MongoServerError' && mongoErr?.code === 11000) {
        throw new ValidationError('An asset type with this name already exists.');
      }
      throw err;
    }

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'asset_type.create',
      entityType: 'asset_type',
      entityId: assetType._id.toString(),
      metadata: { name: input.name },
    });

    return assetType;
  }

  async getAssetTypes(
    organizationId: string,
    activeOnly: boolean = false
  ): Promise<AssetTypeDocument[]> {
    const filter: any = { organizationId };
    if (activeOnly) filter.isActive = true;
    return AssetTypeModel.find(filter).sort({ sortOrder: 1, name: 1 }).exec();
  }

  async getAssetTypeById(id: string, organizationId: string): Promise<AssetTypeDocument> {
    const assetType = await AssetTypeModel.findOne({ _id: id, organizationId });
    if (!assetType) throw new NotFoundError('Asset type');
    return assetType;
  }

  async updateAssetType(
    id: string,
    organizationId: string,
    input: Partial<CreateAssetTypeInput> & { sortOrder?: number; isActive?: boolean },
    actorId: string
  ): Promise<AssetTypeDocument> {
    const assetType = await AssetTypeModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );
    if (!assetType) throw new NotFoundError('Asset type');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'asset_type.update',
      entityType: 'asset_type',
      entityId: id,
      metadata: { changes: input },
    });

    return assetType;
  }

  async deleteAssetType(id: string, organizationId: string, actorId: string): Promise<void> {
    // Check if any assets use this type
    const assetCount = await AssetModel.countDocuments({ organizationId, assetTypeId: id });
    if (assetCount > 0) {
      throw new ValidationError(`Cannot delete asset type with ${assetCount} existing assets`);
    }

    const result = await AssetTypeModel.deleteOne({ _id: id, organizationId });
    if (result.deletedCount === 0) throw new NotFoundError('Asset type');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'asset_type.delete',
      entityType: 'asset_type',
      entityId: id,
      metadata: {},
    });
  }

  // ============ Assets ============

  async createAsset(input: CreateAssetInput, actorId: string): Promise<AssetDocument> {
    // Verify asset type exists
    const assetType = await AssetTypeModel.findOne({
      _id: input.assetTypeId,
      organizationId: input.organizationId,
    });
    if (!assetType) throw new NotFoundError('Asset type');

    // Verify parent asset exists if provided
    if (input.parentAssetId) {
      const parentAsset = await AssetModel.findOne({
        _id: input.parentAssetId,
        organizationId: input.organizationId,
        isActive: true,
      });
      if (!parentAsset) throw new NotFoundError('Parent asset');
    }

    // Validate required attributes
    if (assetType.attributeSchema.length > 0) {
      const attributes = input.attributes || {};
      for (const field of assetType.attributeSchema) {
        if (field.required && !(field.key in attributes)) {
          throw new ValidationError(`Required attribute missing: ${field.label}`);
        }
      }
    }

    // Initialize value history if currentValue is provided
    const valueHistory = input.currentValue
      ? [{ date: new Date(), value: input.currentValue, reason: 'initial' }]
      : [];

    const asset = await AssetModel.create({
      organizationId: input.organizationId,
      assetTypeId: input.assetTypeId,
      locationId: input.locationId,
      parentAssetId: input.parentAssetId,
      name: input.name,
      code: input.code,
      description: input.description,
      attributes: input.attributes || {},
      status: 'available',
      isSchedulable: input.isSchedulable ?? assetType.isSchedulable,
      quantityOnHand: input.quantityOnHand ?? 1,
      reorderLevel: input.reorderLevel,
      purchaseDate: input.purchaseDate,
      purchasePrice: input.purchasePrice,
      currentValue: input.currentValue,
      valueHistory,
      tags: input.tags || [],
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'asset.create',
      entityType: 'asset',
      entityId: asset._id.toString(),
      metadata: { name: input.name, assetTypeId: input.assetTypeId, parentAssetId: input.parentAssetId },
    });

    return asset;
  }

  async getAssetById(id: string, organizationId: string, includeChildren = false): Promise<any> {
    const asset = await AssetModel.findOne({ _id: id, organizationId })
      .populate('assetTypeId', 'name singularLabel')
      .populate('locationId', 'name')
      .populate('parentAssetId', 'name')
      .populate('assignedToContactId', 'attributes.firstName attributes.lastName');
    if (!asset) throw new NotFoundError('Asset');

    // Optionally include child assets
    if (includeChildren) {
      const childAssets = await AssetModel.find({
        organizationId,
        parentAssetId: id,
        isActive: true,
      })
        .populate('assetTypeId', 'name singularLabel color')
        .sort({ name: 1 });

      const assetObj = asset.toJSON();
      (assetObj as any).childAssets = childAssets;
      return assetObj;
    }

    return asset;
  }

  async updateAsset(
    id: string,
    organizationId: string,
    input: UpdateAssetInput,
    actorId: string
  ): Promise<AssetDocument> {
    const asset = await AssetModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );
    if (!asset) throw new NotFoundError('Asset');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'asset.update',
      entityType: 'asset',
      entityId: id,
      metadata: { changes: input },
    });

    return asset;
  }

  async queryAssets(query: AssetQuery): Promise<{ assets: AssetDocument[]; total: number }> {
    const {
      organizationId,
      assetTypeId,
      locationId,
      parentAssetId,
      topLevelOnly,
      status,
      assignedToContactId,
      tags,
      isSchedulable,
      needsMaintenance,
      search,
      page = 1,
      limit = 20,
      sortBy = 'name',
      sortOrder = 'asc',
    } = query;

    const filter: any = { organizationId, isActive: true };

    if (assetTypeId) filter.assetTypeId = assetTypeId;
    if (locationId) filter.locationId = locationId;
    // Filter by parent asset or only top-level assets
    if (parentAssetId) {
      filter.parentAssetId = parentAssetId;
    } else if (topLevelOnly) {
      filter.parentAssetId = { $exists: false };
    }
    if (status) filter.status = status;
    if (assignedToContactId) filter.assignedToContactId = assignedToContactId;
    if (tags && tags.length > 0) filter.tags = { $all: tags };
    if (isSchedulable !== undefined) filter.isSchedulable = isSchedulable;
    if (needsMaintenance) {
      filter.nextMaintenanceDate = { $lte: new Date() };
    }
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [assets, total] = await Promise.all([
      AssetModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('assetTypeId', 'name singularLabel color')
        .populate('locationId', 'name')
        .populate('parentAssetId', 'name')
        .exec(),
      AssetModel.countDocuments(filter),
    ]);

    return { assets, total };
  }

  // ============ Asset Status Operations ============

  async changeAssetStatus(
    id: string,
    organizationId: string,
    status: AssetStatus,
    actorId: string
  ): Promise<AssetDocument> {
    const asset = await AssetModel.findOne({ _id: id, organizationId });
    if (!asset) throw new NotFoundError('Asset');

    const previousStatus = asset.status;
    asset.status = status;

    // Clear assignment if retiring
    if (status === 'retired') {
      asset.retiredAt = new Date();
      asset.assignedToContactId = undefined;
      asset.assignedAt = undefined;
      asset.assignmentNotes = undefined;
    }

    await asset.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'asset.status_change',
      entityType: 'asset',
      entityId: id,
      metadata: { previousStatus, newStatus: status },
    });

    return asset;
  }

  async assignAsset(
    id: string,
    organizationId: string,
    contactId: string,
    notes: string | undefined,
    actorId: string
  ): Promise<AssetDocument> {
    const asset = await AssetModel.findOne({ _id: id, organizationId });
    if (!asset) throw new NotFoundError('Asset');

    if (asset.status !== 'available') {
      throw new ValidationError(`Cannot assign asset with status: ${asset.status}`);
    }

    // Verify contact exists
    const contact = await ContactModel.findOne({ _id: contactId, organizationId });
    if (!contact) throw new NotFoundError('Contact');

    asset.assignedToContactId = contactId as any;
    asset.assignedAt = new Date();
    asset.assignmentNotes = notes;
    asset.status = 'in_use';

    await asset.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'asset.assign',
      entityType: 'asset',
      entityId: id,
      metadata: { contactId },
    });

    return asset;
  }

  async unassignAsset(id: string, organizationId: string, actorId: string): Promise<AssetDocument> {
    const asset = await AssetModel.findOne({ _id: id, organizationId });
    if (!asset) throw new NotFoundError('Asset');

    const previousContactId = asset.assignedToContactId;
    asset.assignedToContactId = undefined;
    asset.assignedAt = undefined;
    asset.assignmentNotes = undefined;
    asset.status = 'available';

    await asset.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'asset.unassign',
      entityType: 'asset',
      entityId: id,
      metadata: { previousContactId },
    });

    return asset;
  }

  async retireAsset(
    id: string,
    organizationId: string,
    reason: string,
    actorId: string
  ): Promise<AssetDocument> {
    const asset = await AssetModel.findOne({ _id: id, organizationId });
    if (!asset) throw new NotFoundError('Asset');

    asset.status = 'retired';
    asset.retiredAt = new Date();
    asset.retiredReason = reason;
    asset.isActive = false;
    asset.assignedToContactId = undefined;
    asset.assignedAt = undefined;

    await asset.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'asset.retire',
      entityType: 'asset',
      entityId: id,
      metadata: { reason },
    });

    return asset;
  }

  async startMaintenance(
    id: string,
    organizationId: string,
    notes: string | undefined,
    actorId: string
  ): Promise<AssetDocument> {
    const asset = await AssetModel.findOne({ _id: id, organizationId });
    if (!asset) throw new NotFoundError('Asset');

    if (asset.status === 'retired') {
      throw new ValidationError('Cannot put retired asset into maintenance');
    }

    asset.status = 'maintenance';
    asset.maintenanceNotes = notes;

    await asset.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'asset.maintenance_start',
      entityType: 'asset',
      entityId: id,
      metadata: { notes },
    });

    return asset;
  }

  async completeMaintenance(
    id: string,
    organizationId: string,
    nextMaintenanceDate: Date | undefined,
    actorId: string
  ): Promise<AssetDocument> {
    const asset = await AssetModel.findOne({ _id: id, organizationId });
    if (!asset) throw new NotFoundError('Asset');

    if (asset.status !== 'maintenance') {
      throw new ValidationError('Asset is not in maintenance');
    }

    asset.status = 'available';
    asset.lastMaintenanceDate = new Date();
    asset.nextMaintenanceDate = nextMaintenanceDate;
    asset.maintenanceNotes = undefined;

    await asset.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'asset.maintenance_complete',
      entityType: 'asset',
      entityId: id,
      metadata: { nextMaintenanceDate },
    });

    return asset;
  }

  // ============ Inventory Operations ============

  async adjustQuantity(
    id: string,
    organizationId: string,
    adjustment: number,
    reason: string,
    actorId: string
  ): Promise<AssetDocument> {
    const asset = await AssetModel.findOne({ _id: id, organizationId });
    if (!asset) throw new NotFoundError('Asset');

    const previousQuantity = asset.quantityOnHand;
    asset.quantityOnHand = Math.max(0, asset.quantityOnHand + adjustment);

    await asset.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'asset.quantity_adjust',
      entityType: 'asset',
      entityId: id,
      metadata: { previousQuantity, newQuantity: asset.quantityOnHand, adjustment, reason },
    });

    return asset;
  }

  async reserveQuantity(
    id: string,
    organizationId: string,
    quantity: number,
    actorId: string
  ): Promise<AssetDocument> {
    const asset = await AssetModel.findOne({ _id: id, organizationId });
    if (!asset) throw new NotFoundError('Asset');

    const availableQty = asset.quantityOnHand - asset.quantityReserved;
    if (quantity > availableQty) {
      throw new ValidationError(`Only ${availableQty} units available to reserve`);
    }

    asset.quantityReserved += quantity;
    await asset.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'asset.quantity_reserve',
      entityType: 'asset',
      entityId: id,
      metadata: { quantity },
    });

    return asset;
  }

  async releaseReservation(
    id: string,
    organizationId: string,
    quantity: number,
    actorId: string
  ): Promise<AssetDocument> {
    const asset = await AssetModel.findOne({ _id: id, organizationId });
    if (!asset) throw new NotFoundError('Asset');

    asset.quantityReserved = Math.max(0, asset.quantityReserved - quantity);
    await asset.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'asset.quantity_release',
      entityType: 'asset',
      entityId: id,
      metadata: { quantity },
    });

    return asset;
  }

  // ============ Sub-Asset Operations ============

  async getChildAssets(organizationId: string, parentAssetId: string): Promise<AssetDocument[]> {
    return AssetModel.find({
      organizationId,
      parentAssetId,
      isActive: true,
    })
      .populate('assetTypeId', 'name singularLabel color')
      .populate('assignedToContactId', 'attributes.firstName attributes.lastName')
      .sort({ name: 1 })
      .exec();
  }

  async getAssetHierarchy(organizationId: string, assetId: string): Promise<AssetDocument[]> {
    // Get all ancestors (parents) of an asset
    const hierarchy: AssetDocument[] = [];
    let currentAsset = await AssetModel.findOne({ _id: assetId, organizationId });

    while (currentAsset?.parentAssetId) {
      const parent = await AssetModel.findOne({
        _id: currentAsset.parentAssetId,
        organizationId,
      }).populate('assetTypeId', 'name singularLabel');

      if (parent) {
        hierarchy.unshift(parent);
        currentAsset = parent;
      } else {
        break;
      }
    }

    return hierarchy;
  }

  // ============ Value History Operations ============

  async addValueHistory(
    id: string,
    organizationId: string,
    input: AddValueHistoryInput,
    actorId: string
  ): Promise<AssetDocument> {
    const asset = await AssetModel.findOne({ _id: id, organizationId });
    if (!asset) throw new NotFoundError('Asset');

    const previousValue = asset.currentValue;

    // Add to value history
    asset.valueHistory = asset.valueHistory || [];
    asset.valueHistory.push({
      date: new Date(),
      value: input.value,
      reason: input.reason,
      notes: input.notes,
      recordedBy: actorId as any,
    });

    // Update current value
    asset.currentValue = input.value;

    await asset.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'asset.value_update',
      entityType: 'asset',
      entityId: id,
      metadata: { previousValue, newValue: input.value, reason: input.reason },
    });

    return asset;
  }

  async getValueHistory(id: string, organizationId: string): Promise<AssetDocument['valueHistory']> {
    const asset = await AssetModel.findOne({ _id: id, organizationId })
      .select('valueHistory')
      .populate('valueHistory.recordedBy', 'name email');
    if (!asset) throw new NotFoundError('Asset');
    return asset.valueHistory || [];
  }

  // ============ Asset Queries ============

  async getAssetsForContact(organizationId: string, contactId: string): Promise<AssetDocument[]> {
    return AssetModel.find({ organizationId, assignedToContactId: contactId, isActive: true })
      .populate('assetTypeId', 'name singularLabel')
      .sort({ name: 1 })
      .exec();
  }

  async getAssetsNeedingMaintenance(organizationId: string): Promise<AssetDocument[]> {
    const now = new Date();
    return AssetModel.find({
      organizationId,
      isActive: true,
      status: { $ne: 'maintenance' },
      nextMaintenanceDate: { $lte: now },
    })
      .populate('assetTypeId', 'name singularLabel')
      .populate('locationId', 'name')
      .sort({ nextMaintenanceDate: 1 })
      .exec();
  }

  async getLowInventoryAssets(organizationId: string): Promise<AssetDocument[]> {
    return AssetModel.find({
      organizationId,
      isActive: true,
      reorderLevel: { $exists: true, $gt: 0 },
      $expr: { $lte: [{ $subtract: ['$quantityOnHand', '$quantityReserved'] }, '$reorderLevel'] },
    })
      .populate('assetTypeId', 'name singularLabel')
      .sort({ name: 1 })
      .exec();
  }

  // ============ Stats ============

  async getAssetStats(organizationId: string): Promise<{
    totalAssets: number;
    byStatus: Record<string, number>;
    byType: Array<{ assetTypeId: string; name: string; count: number }>;
    needingMaintenance: number;
    lowInventory: number;
  }> {
    const now = new Date();

    const [totalAssets, statusCounts, typeCounts, maintenanceCount, lowInventoryCount] =
      await Promise.all([
        AssetModel.countDocuments({ organizationId, isActive: true }),
        AssetModel.aggregate([
          { $match: { organizationId: organizationId, isActive: true } },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        AssetModel.aggregate([
          { $match: { organizationId: organizationId, isActive: true } },
          { $group: { _id: '$assetTypeId', count: { $sum: 1 } } },
          {
            $lookup: {
              from: 'assettypes',
              localField: '_id',
              foreignField: '_id',
              as: 'assetType',
            },
          },
          { $unwind: '$assetType' },
          {
            $project: {
              assetTypeId: '$_id',
              name: '$assetType.name',
              count: 1,
            },
          },
        ]),
        AssetModel.countDocuments({
          organizationId,
          isActive: true,
          status: { $ne: 'maintenance' },
          nextMaintenanceDate: { $lte: now },
        }),
        AssetModel.countDocuments({
          organizationId,
          isActive: true,
          reorderLevel: { $exists: true, $gt: 0 },
          $expr: { $lte: [{ $subtract: ['$quantityOnHand', '$quantityReserved'] }, '$reorderLevel'] },
        }),
      ]);

    const byStatus: Record<string, number> = {};
    statusCounts.forEach((item: { _id: string; count: number }) => {
      byStatus[item._id] = item.count;
    });

    return {
      totalAssets,
      byStatus,
      byType: typeCounts,
      needingMaintenance: maintenanceCount,
      lowInventory: lowInventoryCount,
    };
  }
}

export const assetService = new AssetService();
