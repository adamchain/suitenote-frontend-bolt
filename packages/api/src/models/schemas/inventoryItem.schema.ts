import { Schema, model, Document, Types } from 'mongoose';

// Tracks inventory items (salon products, supplies, etc.)
export type InventoryCategory = 'retail' | 'professional' | 'supplies' | 'equipment' | 'other';

export interface IInventoryItem extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;

  // Basic info
  name: string;
  sku?: string;
  barcode?: string;
  description?: string;
  category: InventoryCategory;
  brand?: string;

  // Pricing
  costPrice: number; // What we pay
  retailPrice: number; // What we sell for
  wholesalePrice?: number;

  // Stock levels
  quantityOnHand: number;
  quantityReserved: number; // Allocated but not yet used
  reorderLevel: number; // When to reorder
  reorderQuantity: number; // How much to order
  maxQuantity?: number; // Max to keep in stock

  // Location tracking
  locationId?: Types.ObjectId;
  storageLocation?: string; // Shelf, bin, etc.

  // Supplier info
  supplierId?: Types.ObjectId; // Contact ID
  supplierSku?: string;
  leadTimeDays?: number;

  // For salon-specific tracking
  assignedToProviderId?: Types.ObjectId; // If assigned to specific stylist
  isConsumable: boolean; // Used up during service vs. sold

  // Status
  isActive: boolean;
  isDiscontinued: boolean;

  // Tracking
  lastRestockedAt?: Date;
  lastSoldAt?: Date;

  // Images
  imageUrl?: string;

  // Custom attributes
  attributes?: Record<string, unknown>;

  createdAt: Date;
  updatedAt: Date;
}

const inventoryItemSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
    },
    sku: {
      type: String,
      index: true,
    },
    barcode: { type: String },
    description: { type: String },
    category: {
      type: String,
      enum: ['retail', 'professional', 'supplies', 'equipment', 'other'],
      required: true,
      default: 'retail',
    },
    brand: { type: String },
    costPrice: {
      type: Number,
      required: true,
      default: 0,
    },
    retailPrice: {
      type: Number,
      required: true,
      default: 0,
    },
    wholesalePrice: { type: Number },
    quantityOnHand: {
      type: Number,
      required: true,
      default: 0,
    },
    quantityReserved: {
      type: Number,
      default: 0,
    },
    reorderLevel: {
      type: Number,
      default: 5,
    },
    reorderQuantity: {
      type: Number,
      default: 10,
    },
    maxQuantity: { type: Number },
    locationId: {
      type: Schema.Types.ObjectId,
      ref: 'Location',
    },
    storageLocation: { type: String },
    supplierId: {
      type: Schema.Types.ObjectId,
      ref: 'Contact',
    },
    supplierSku: { type: String },
    leadTimeDays: { type: Number },
    assignedToProviderId: {
      type: Schema.Types.ObjectId,
      ref: 'Contact',
    },
    isConsumable: {
      type: Boolean,
      default: false,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    isDiscontinued: {
      type: Boolean,
      default: false,
    },
    lastRestockedAt: { type: Date },
    lastSoldAt: { type: Date },
    imageUrl: { type: String },
    attributes: {
      type: Schema.Types.Mixed,
      default: {},
    },
  },
  {
    timestamps: true,
  }
);

inventoryItemSchema.index({ organizationId: 1, sku: 1 }, { unique: true, sparse: true });
inventoryItemSchema.index({ organizationId: 1, category: 1, isActive: 1 });
inventoryItemSchema.index({ organizationId: 1, quantityOnHand: 1, reorderLevel: 1 });

export const InventoryItem = model<IInventoryItem>('InventoryItem', inventoryItemSchema);


// Inventory Transaction - tracks all stock movements
export type InventoryTransactionType = 'purchase' | 'sale' | 'adjustment' | 'transfer' | 'usage' | 'return' | 'damaged' | 'expired';

export interface IInventoryTransaction extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  inventoryItemId: Types.ObjectId;

  transactionType: InventoryTransactionType;
  quantity: number; // Positive for in, negative for out
  previousQuantity: number;
  newQuantity: number;

  // Pricing at time of transaction
  unitCost?: number;
  unitPrice?: number;
  totalAmount?: number;

  // References
  reference?: string;
  invoiceId?: Types.ObjectId;
  serviceTransactionId?: Types.ObjectId;
  providerId?: Types.ObjectId;

  // Notes
  notes?: string;
  performedBy?: Types.ObjectId;

  createdAt: Date;
}

const inventoryTransactionSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    inventoryItemId: {
      type: Schema.Types.ObjectId,
      ref: 'InventoryItem',
      required: true,
      index: true,
    },
    transactionType: {
      type: String,
      enum: ['purchase', 'sale', 'adjustment', 'transfer', 'usage', 'return', 'damaged', 'expired'],
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
    },
    previousQuantity: {
      type: Number,
      required: true,
    },
    newQuantity: {
      type: Number,
      required: true,
    },
    unitCost: { type: Number },
    unitPrice: { type: Number },
    totalAmount: { type: Number },
    reference: { type: String },
    invoiceId: {
      type: Schema.Types.ObjectId,
      ref: 'Invoice',
    },
    serviceTransactionId: {
      type: Schema.Types.ObjectId,
      ref: 'ServiceTransaction',
    },
    providerId: {
      type: Schema.Types.ObjectId,
      ref: 'Contact',
    },
    notes: { type: String },
    performedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

inventoryTransactionSchema.index({ organizationId: 1, inventoryItemId: 1, createdAt: -1 });

export const InventoryTransaction = model<IInventoryTransaction>('InventoryTransaction', inventoryTransactionSchema);
