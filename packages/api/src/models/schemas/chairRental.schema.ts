import { Schema, model, Document, Types } from 'mongoose';

// Tracks chair/booth rental agreements between corp and stylists
export type RentalStatus = 'active' | 'pending' | 'suspended' | 'terminated';
export type BillingFrequency = 'daily' | 'weekly' | 'biweekly' | 'monthly';

export interface IChairRental extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;

  // The chair/booth being rented (Asset)
  assetId: Types.ObjectId;
  assetName?: string; // Denormalized for display

  // The stylist renting it (Contact)
  tenantId: Types.ObjectId;
  tenantName?: string; // Denormalized for display

  // Rental terms
  startDate: Date;
  endDate?: Date; // Null = ongoing
  status: RentalStatus;

  // Financial terms
  rentalRate: number;
  billingFrequency: BillingFrequency;
  depositAmount?: number;
  depositPaid: boolean;
  depositRefunded: boolean;

  // Auto-billing
  autoBillEnabled: boolean;
  nextBillingDate?: Date;
  lastBilledDate?: Date;

  // Contract
  contractDocumentId?: Types.ObjectId;
  contractSignedAt?: Date;

  // History
  statusHistory: Array<{
    status: RentalStatus;
    timestamp: Date;
    changedBy?: Types.ObjectId;
    reason?: string;
  }>;

  // Notes
  notes?: string;
  internalNotes?: string;

  createdAt: Date;
  updatedAt: Date;
}

const chairRentalSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    assetId: {
      type: Schema.Types.ObjectId,
      ref: 'Asset',
      required: true,
      index: true,
    },
    assetName: { type: String },
    tenantId: {
      type: Schema.Types.ObjectId,
      ref: 'Contact',
      required: true,
      index: true,
    },
    tenantName: { type: String },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: { type: Date },
    status: {
      type: String,
      enum: ['active', 'pending', 'suspended', 'terminated'],
      default: 'pending',
      index: true,
    },
    rentalRate: {
      type: Number,
      required: true,
    },
    billingFrequency: {
      type: String,
      enum: ['daily', 'weekly', 'biweekly', 'monthly'],
      required: true,
      default: 'weekly',
    },
    depositAmount: { type: Number },
    depositPaid: {
      type: Boolean,
      default: false,
    },
    depositRefunded: {
      type: Boolean,
      default: false,
    },
    autoBillEnabled: {
      type: Boolean,
      default: true,
    },
    nextBillingDate: { type: Date },
    lastBilledDate: { type: Date },
    contractDocumentId: {
      type: Schema.Types.ObjectId,
      ref: 'Document',
    },
    contractSignedAt: { type: Date },
    statusHistory: [{
      status: {
        type: String,
        enum: ['active', 'pending', 'suspended', 'terminated'],
        required: true,
      },
      timestamp: { type: Date, required: true },
      changedBy: { type: Schema.Types.ObjectId, ref: 'User' },
      reason: { type: String },
    }],
    notes: { type: String },
    internalNotes: { type: String },
  },
  {
    timestamps: true,
  }
);

// Ensure one active rental per chair
chairRentalSchema.index(
  { organizationId: 1, assetId: 1, status: 1 },
  {
    unique: true,
    partialFilterExpression: { status: 'active' }
  }
);

chairRentalSchema.index({ organizationId: 1, tenantId: 1, status: 1 });
chairRentalSchema.index({ organizationId: 1, nextBillingDate: 1, autoBillEnabled: 1 });

export const ChairRental = model<IChairRental>('ChairRental', chairRentalSchema);
