import { Schema, model, Document, Types } from 'mongoose';

// Tracks individual services performed - the source of revenue for commission calculations
export type TransactionStatus = 'pending' | 'completed' | 'refunded' | 'voided';

export interface IServiceTransaction extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;

  // Who performed the service
  providerId: Types.ObjectId; // Contact ID (stylist)
  providerType: string; // 'stylist', etc.

  // Who received the service
  clientId?: Types.ObjectId; // Contact ID (client) - optional for walk-ins
  clientName?: string; // For walk-ins without contact record

  // Service details
  serviceDate: Date;
  serviceType: string; // 'haircut', 'color', 'styling', etc.
  serviceDescription?: string;
  duration?: number; // Minutes

  // Financial
  amount: number; // Total charged to client
  tip?: number;
  productsSold?: number; // Additional product sales

  // Commission calculation
  commissionRate: number; // Percentage (e.g., 40 means 40%)
  commissionType: 'percentage' | 'flat';
  commissionAmount: number; // Amount corp keeps
  providerEarnings: number; // Amount provider earns

  // Payment info
  paymentMethod: 'cash' | 'card' | 'check' | 'other';
  paymentReference?: string; // Invoice ID, transaction ID
  invoiceId?: Types.ObjectId;

  // Payout tracking
  payoutId?: Types.ObjectId; // Which payout included this transaction
  includedInPayout: boolean;

  // Status
  status: TransactionStatus;

  // Location/Asset tracking
  locationId?: Types.ObjectId;
  assetId?: Types.ObjectId; // Which chair/station was used

  // Notes
  notes?: string;

  createdAt: Date;
  updatedAt: Date;
}

const serviceTransactionSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    providerId: {
      type: Schema.Types.ObjectId,
      ref: 'Contact',
      required: true,
      index: true,
    },
    providerType: {
      type: String,
      required: true,
      default: 'stylist',
    },
    clientId: {
      type: Schema.Types.ObjectId,
      ref: 'Contact',
    },
    clientName: { type: String },
    serviceDate: {
      type: Date,
      required: true,
      index: true,
    },
    serviceType: {
      type: String,
      required: true,
    },
    serviceDescription: { type: String },
    duration: { type: Number },
    amount: {
      type: Number,
      required: true,
    },
    tip: {
      type: Number,
      default: 0,
    },
    productsSold: {
      type: Number,
      default: 0,
    },
    commissionRate: {
      type: Number,
      required: true,
    },
    commissionType: {
      type: String,
      enum: ['percentage', 'flat'],
      default: 'percentage',
    },
    commissionAmount: {
      type: Number,
      required: true,
    },
    providerEarnings: {
      type: Number,
      required: true,
    },
    paymentMethod: {
      type: String,
      enum: ['cash', 'card', 'check', 'other'],
      required: true,
    },
    paymentReference: { type: String },
    invoiceId: {
      type: Schema.Types.ObjectId,
      ref: 'Invoice',
    },
    payoutId: {
      type: Schema.Types.ObjectId,
      ref: 'Payout',
    },
    includedInPayout: {
      type: Boolean,
      default: false,
      index: true,
    },
    status: {
      type: String,
      enum: ['pending', 'completed', 'refunded', 'voided'],
      default: 'completed',
      index: true,
    },
    locationId: {
      type: Schema.Types.ObjectId,
      ref: 'Location',
    },
    assetId: {
      type: Schema.Types.ObjectId,
      ref: 'Asset',
    },
    notes: { type: String },
  },
  {
    timestamps: true,
  }
);

// Indexes for common queries
serviceTransactionSchema.index({ organizationId: 1, providerId: 1, serviceDate: 1 });
serviceTransactionSchema.index({ organizationId: 1, includedInPayout: 1, status: 1 });
serviceTransactionSchema.index({ organizationId: 1, serviceDate: -1 });

export const ServiceTransaction = model<IServiceTransaction>('ServiceTransaction', serviceTransactionSchema);
