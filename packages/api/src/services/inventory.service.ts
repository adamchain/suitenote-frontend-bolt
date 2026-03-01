import { InventoryItem, IInventoryItem, InventoryCategory, InventoryTransaction, IInventoryTransaction, InventoryTransactionType } from '../models/schemas/inventoryItem.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import type { PaginationParams } from '@standard/shared';
import { Types } from 'mongoose';

interface CreateInventoryItemInput {
  organizationId: string;
  name: string;
  sku?: string;
  barcode?: string;
  description?: string;
  category: InventoryCategory;
  brand?: string;
  costPrice: number;
  retailPrice: number;
  wholesalePrice?: number;
  quantityOnHand?: number;
  reorderLevel?: number;
  reorderQuantity?: number;
  maxQuantity?: number;
  locationId?: string;
  storageLocation?: string;
  supplierId?: string;
  supplierSku?: string;
  leadTimeDays?: number;
  assignedToProviderId?: string;
  isConsumable?: boolean;
  imageUrl?: string;
  attributes?: Record<string, unknown>;
}

interface UpdateInventoryItemInput {
  name?: string;
  sku?: string;
  barcode?: string;
  description?: string;
  category?: InventoryCategory;
  brand?: string;
  costPrice?: number;
  retailPrice?: number;
  wholesalePrice?: number;
  reorderLevel?: number;
  reorderQuantity?: number;
  maxQuantity?: number;
  locationId?: string;
  storageLocation?: string;
  supplierId?: string;
  supplierSku?: string;
  leadTimeDays?: number;
  assignedToProviderId?: string;
  isConsumable?: boolean;
  isActive?: boolean;
  isDiscontinued?: boolean;
  imageUrl?: string;
  attributes?: Record<string, unknown>;
}

interface InventoryQuery extends PaginationParams {
  organizationId: string;
  category?: InventoryCategory;
  supplierId?: string;
  assignedToProviderId?: string;
  isActive?: boolean;
  isConsumable?: boolean;
  lowStock?: boolean;
  search?: string;
}

interface StockAdjustmentInput {
  transactionType: InventoryTransactionType;
  quantity: number;
  unitCost?: number;
  unitPrice?: number;
  reference?: string;
  invoiceId?: string;
  serviceTransactionId?: string;
  providerId?: string;
  notes?: string;
}

class InventoryService {
  // ============ Inventory Items ============

  async createItem(input: CreateInventoryItemInput, actorId: string): Promise<IInventoryItem> {
    // Check for duplicate SKU
    if (input.sku) {
      const existing = await InventoryItem.findOne({
        organizationId: input.organizationId,
        sku: input.sku,
      });
      if (existing) {
        throw new ValidationError('SKU already exists');
      }
    }

    const item = await InventoryItem.create({
      organizationId: input.organizationId,
      name: input.name,
      sku: input.sku,
      barcode: input.barcode,
      description: input.description,
      category: input.category,
      brand: input.brand,
      costPrice: input.costPrice,
      retailPrice: input.retailPrice,
      wholesalePrice: input.wholesalePrice,
      quantityOnHand: input.quantityOnHand || 0,
      quantityReserved: 0,
      reorderLevel: input.reorderLevel || 5,
      reorderQuantity: input.reorderQuantity || 10,
      maxQuantity: input.maxQuantity,
      locationId: input.locationId,
      storageLocation: input.storageLocation,
      supplierId: input.supplierId,
      supplierSku: input.supplierSku,
      leadTimeDays: input.leadTimeDays,
      assignedToProviderId: input.assignedToProviderId,
      isConsumable: input.isConsumable || false,
      isActive: true,
      isDiscontinued: false,
      imageUrl: input.imageUrl,
      attributes: input.attributes || {},
    });

    // If initial quantity, record transaction
    if (input.quantityOnHand && input.quantityOnHand > 0) {
      await this.recordTransaction(item._id.toString(), input.organizationId, {
        transactionType: 'adjustment',
        quantity: input.quantityOnHand,
        unitCost: input.costPrice,
        notes: 'Initial inventory',
      }, actorId);
    }

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'inventory_item.create',
      entityType: 'inventory_item',
      entityId: item._id.toString(),
      metadata: { name: input.name, sku: input.sku },
    });

    return item;
  }

  async getItemById(id: string, organizationId: string): Promise<IInventoryItem> {
    const item = await InventoryItem.findOne({ _id: id, organizationId })
      .populate('locationId', 'name')
      .populate('supplierId', 'attributes.companyName attributes.firstName attributes.lastName')
      .populate('assignedToProviderId', 'attributes.firstName attributes.lastName');
    if (!item) throw new NotFoundError('Inventory item');
    return item;
  }

  async updateItem(
    id: string,
    organizationId: string,
    input: UpdateInventoryItemInput,
    actorId: string
  ): Promise<IInventoryItem> {
    // Check SKU uniqueness if changing
    if (input.sku) {
      const existing = await InventoryItem.findOne({
        organizationId,
        sku: input.sku,
        _id: { $ne: id },
      });
      if (existing) {
        throw new ValidationError('SKU already exists');
      }
    }

    const item = await InventoryItem.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );
    if (!item) throw new NotFoundError('Inventory item');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'inventory_item.update',
      entityType: 'inventory_item',
      entityId: id,
      metadata: { changes: input },
    });

    return item;
  }

  async queryItems(query: InventoryQuery): Promise<{ items: IInventoryItem[]; total: number }> {
    const {
      organizationId,
      category,
      supplierId,
      assignedToProviderId,
      isActive,
      isConsumable,
      lowStock,
      search,
      page = 1,
      limit = 20,
      sortBy = 'name',
      sortOrder = 'asc',
    } = query;

    const filter: Record<string, unknown> = { organizationId };

    if (category) filter.category = category;
    if (supplierId) filter.supplierId = supplierId;
    if (assignedToProviderId) filter.assignedToProviderId = assignedToProviderId;
    if (isActive !== undefined) filter.isActive = isActive;
    if (isConsumable !== undefined) filter.isConsumable = isConsumable;
    if (lowStock) {
      filter.$expr = {
        $lte: [
          { $subtract: ['$quantityOnHand', '$quantityReserved'] },
          '$reorderLevel',
        ],
      };
    }
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { sku: { $regex: search, $options: 'i' } },
        { barcode: { $regex: search, $options: 'i' } },
        { brand: { $regex: search, $options: 'i' } },
      ];
    }

    const sort: Record<string, 1 | -1> = {};
    sort[sortBy || 'name'] = sortOrder === 'asc' ? 1 : -1;

    const [items, total] = await Promise.all([
      InventoryItem.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      InventoryItem.countDocuments(filter),
    ]);

    return { items, total };
  }

  // ============ Stock Operations ============

  async adjustStock(
    id: string,
    organizationId: string,
    adjustment: StockAdjustmentInput,
    actorId: string
  ): Promise<IInventoryItem> {
    const item = await InventoryItem.findOne({ _id: id, organizationId });
    if (!item) throw new NotFoundError('Inventory item');

    const previousQuantity = item.quantityOnHand;

    // For outgoing transactions, validate sufficient stock
    const outgoingTypes: InventoryTransactionType[] = ['sale', 'usage', 'damaged', 'expired', 'transfer'];
    if (outgoingTypes.includes(adjustment.transactionType) && adjustment.quantity > 0) {
      const availableQty = item.quantityOnHand - item.quantityReserved;
      if (adjustment.quantity > availableQty) {
        throw new ValidationError(`Insufficient stock. Available: ${availableQty}`);
      }
    }

    // Apply stock change
    const incomingTypes: InventoryTransactionType[] = ['purchase', 'return'];
    if (incomingTypes.includes(adjustment.transactionType)) {
      item.quantityOnHand += Math.abs(adjustment.quantity);
      if (adjustment.transactionType === 'purchase') {
        item.lastRestockedAt = new Date();
      }
    } else if (outgoingTypes.includes(adjustment.transactionType)) {
      item.quantityOnHand -= Math.abs(adjustment.quantity);
      if (adjustment.transactionType === 'sale') {
        item.lastSoldAt = new Date();
      }
    } else if (adjustment.transactionType === 'adjustment') {
      // Adjustment can be positive or negative
      item.quantityOnHand += adjustment.quantity;
    }

    item.quantityOnHand = Math.max(0, item.quantityOnHand);
    await item.save();

    // Record transaction
    await this.recordTransaction(id, organizationId, {
      ...adjustment,
      quantity: adjustment.quantity,
    }, actorId, previousQuantity, item.quantityOnHand);

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: `inventory_item.${adjustment.transactionType}`,
      entityType: 'inventory_item',
      entityId: id,
      metadata: {
        transactionType: adjustment.transactionType,
        quantity: adjustment.quantity,
        previousQuantity,
        newQuantity: item.quantityOnHand,
      },
    });

    return item;
  }

  async reserveStock(
    id: string,
    organizationId: string,
    quantity: number,
    actorId: string
  ): Promise<IInventoryItem> {
    const item = await InventoryItem.findOne({ _id: id, organizationId });
    if (!item) throw new NotFoundError('Inventory item');

    const availableQty = item.quantityOnHand - item.quantityReserved;
    if (quantity > availableQty) {
      throw new ValidationError(`Insufficient stock to reserve. Available: ${availableQty}`);
    }

    item.quantityReserved += quantity;
    await item.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'inventory_item.reserve',
      entityType: 'inventory_item',
      entityId: id,
      metadata: { quantity },
    });

    return item;
  }

  async releaseReservation(
    id: string,
    organizationId: string,
    quantity: number,
    actorId: string
  ): Promise<IInventoryItem> {
    const item = await InventoryItem.findOne({ _id: id, organizationId });
    if (!item) throw new NotFoundError('Inventory item');

    item.quantityReserved = Math.max(0, item.quantityReserved - quantity);
    await item.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'inventory_item.release_reservation',
      entityType: 'inventory_item',
      entityId: id,
      metadata: { quantity },
    });

    return item;
  }

  private async recordTransaction(
    inventoryItemId: string,
    organizationId: string,
    input: StockAdjustmentInput,
    actorId: string,
    previousQuantity?: number,
    newQuantity?: number
  ): Promise<IInventoryTransaction> {
    const item = await InventoryItem.findOne({ _id: inventoryItemId, organizationId });
    if (!item) throw new NotFoundError('Inventory item');

    const tx = await InventoryTransaction.create({
      organizationId,
      inventoryItemId,
      transactionType: input.transactionType,
      quantity: input.quantity,
      previousQuantity: previousQuantity ?? item.quantityOnHand,
      newQuantity: newQuantity ?? item.quantityOnHand,
      unitCost: input.unitCost,
      unitPrice: input.unitPrice,
      totalAmount: input.unitPrice ? input.unitPrice * Math.abs(input.quantity) : undefined,
      reference: input.reference,
      invoiceId: input.invoiceId,
      serviceTransactionId: input.serviceTransactionId,
      providerId: input.providerId,
      notes: input.notes,
      performedBy: new Types.ObjectId(actorId),
    });

    return tx;
  }

  // ============ Transaction History ============

  async getTransactionHistory(
    inventoryItemId: string,
    organizationId: string,
    page: number = 1,
    limit: number = 20
  ): Promise<{ transactions: IInventoryTransaction[]; total: number }> {
    const [transactions, total] = await Promise.all([
      InventoryTransaction.find({ organizationId, inventoryItemId })
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('performedBy', 'email displayName')
        .exec(),
      InventoryTransaction.countDocuments({ organizationId, inventoryItemId }),
    ]);

    return { transactions, total };
  }

  // ============ Reports ============

  async getLowStockItems(organizationId: string): Promise<IInventoryItem[]> {
    return InventoryItem.find({
      organizationId,
      isActive: true,
      isDiscontinued: false,
      $expr: {
        $lte: [
          { $subtract: ['$quantityOnHand', '$quantityReserved'] },
          '$reorderLevel',
        ],
      },
    })
      .sort({ quantityOnHand: 1 })
      .exec();
  }

  async getInventoryValue(organizationId: string): Promise<{
    totalCostValue: number;
    totalRetailValue: number;
    itemCount: number;
    byCategory: Array<{ category: string; costValue: number; retailValue: number; count: number }>;
  }> {
    const result = await InventoryItem.aggregate([
      { $match: { organizationId: new Types.ObjectId(organizationId), isActive: true } },
      {
        $group: {
          _id: '$category',
          costValue: { $sum: { $multiply: ['$quantityOnHand', '$costPrice'] } },
          retailValue: { $sum: { $multiply: ['$quantityOnHand', '$retailPrice'] } },
          count: { $sum: 1 },
        },
      },
    ]);

    const byCategory = result.map((r) => ({
      category: r._id,
      costValue: r.costValue,
      retailValue: r.retailValue,
      count: r.count,
    }));

    const totals = byCategory.reduce(
      (acc, cat) => ({
        totalCostValue: acc.totalCostValue + cat.costValue,
        totalRetailValue: acc.totalRetailValue + cat.retailValue,
        itemCount: acc.itemCount + cat.count,
      }),
      { totalCostValue: 0, totalRetailValue: 0, itemCount: 0 }
    );

    return {
      ...totals,
      byCategory,
    };
  }

  async getInventoryStats(organizationId: string): Promise<{
    totalItems: number;
    activeItems: number;
    lowStockCount: number;
    discontinuedCount: number;
    byCategory: Record<string, number>;
  }> {
    const [totalItems, activeItems, lowStockCount, discontinuedCount, categoryBreakdown] = await Promise.all([
      InventoryItem.countDocuments({ organizationId }),
      InventoryItem.countDocuments({ organizationId, isActive: true }),
      InventoryItem.countDocuments({
        organizationId,
        isActive: true,
        $expr: {
          $lte: [
            { $subtract: ['$quantityOnHand', '$quantityReserved'] },
            '$reorderLevel',
          ],
        },
      }),
      InventoryItem.countDocuments({ organizationId, isDiscontinued: true }),
      InventoryItem.aggregate([
        { $match: { organizationId: new Types.ObjectId(organizationId), isActive: true } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
    ]);

    const byCategory: Record<string, number> = {};
    categoryBreakdown.forEach((item: { _id: string; count: number }) => {
      byCategory[item._id] = item.count;
    });

    return {
      totalItems,
      activeItems,
      lowStockCount,
      discontinuedCount,
      byCategory,
    };
  }
}

export const inventoryService = new InventoryService();
