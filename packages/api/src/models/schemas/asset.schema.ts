import mongoose, { Schema, Document } from 'mongoose';
import type { Asset, AssetStatus } from '@standard/shared';

export interface AssetDocument extends Omit<Asset, '_id'>, Document {}

const AssetSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    assetTypeId: { type: Schema.Types.ObjectId, ref: 'AssetType', required: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    // Parent-child relationship for sub-assets (e.g., Property -> Units)
    parentAssetId: { type: Schema.Types.ObjectId, ref: 'Asset' },
    // Identification
    name: { type: String, required: true, trim: true }, // e.g., "Unit 101", "Vehicle A", "Room 3"
    code: { type: String, trim: true }, // Optional internal code (e.g., VIN, serial number)
    description: { type: String, trim: true },
    // Dynamic attributes based on asset type
    attributes: { type: Schema.Types.Mixed, default: {} },
    // Status
    status: {
      type: String,
      required: true,
      enum: ['available', 'in_use', 'maintenance', 'reserved', 'retired'],
      default: 'available',
    },
    // Assignment (if currently assigned)
    assignedToContactId: { type: Schema.Types.ObjectId, ref: 'Contact' },
    assignedAt: { type: Date },
    assignmentNotes: { type: String, trim: true },
    // Scheduling (if schedulable)
    isSchedulable: { type: Boolean, default: true },
    // Inventory tracking (if tracked)
    quantityOnHand: { type: Number, default: 1 },
    quantityReserved: { type: Number, default: 0 },
    reorderLevel: { type: Number },
    // Maintenance tracking
    lastMaintenanceDate: { type: Date },
    nextMaintenanceDate: { type: Date },
    maintenanceNotes: { type: String, trim: true },
    // Financial
    purchaseDate: { type: Date },
    purchasePrice: { type: Number }, // In cents
    currentValue: { type: Number }, // In cents (for depreciation/appreciation tracking)
    // Value history for tracking changes over time (appreciation, appraisals, etc.)
    valueHistory: [{
      date: { type: Date, required: true },
      value: { type: Number, required: true }, // In cents
      reason: { type: String, trim: true }, // e.g., "appraisal", "market adjustment"
      notes: { type: String, trim: true },
      recordedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    }],
    // Workflow links
    currentWorkflowInstanceId: { type: Schema.Types.ObjectId, ref: 'WorkflowInstance' },
    // Tags for filtering
    tags: [{ type: String, trim: true }],
    // Soft delete
    isActive: { type: Boolean, default: true },
    retiredAt: { type: Date },
    retiredReason: { type: String, trim: true },
    metadata: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Indexes
AssetSchema.index({ organizationId: 1, assetTypeId: 1 });
AssetSchema.index({ organizationId: 1, status: 1 });
AssetSchema.index({ organizationId: 1, locationId: 1 });
AssetSchema.index({ organizationId: 1, assignedToContactId: 1 });
AssetSchema.index({ organizationId: 1, code: 1 });
AssetSchema.index({ organizationId: 1, tags: 1 });
AssetSchema.index({ organizationId: 1, isActive: 1, name: 1 });
AssetSchema.index({ organizationId: 1, nextMaintenanceDate: 1 });
AssetSchema.index({ organizationId: 1, parentAssetId: 1 }); // For querying sub-assets

export const AssetModel = mongoose.model<AssetDocument>('Asset', AssetSchema);
