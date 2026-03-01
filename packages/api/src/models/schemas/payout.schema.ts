import { Schema, model, Document, Types } from 'mongoose';

// Payout status flow: pending -> approved -> processing -> completed OR failed
export type PayoutStatus = 'pending' | 'approved' | 'processing' | 'completed' | 'failed' | 'cancelled';
export type PayoutMethod = 'bank_transfer' | 'check' | 'cash' | 'paypal' | 'venmo' | 'other';

export interface IPayout extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;

  // Who is being paid
  recipientId: Types.ObjectId; // Contact ID (stylist/tenant)
  recipientType: string; // 'stylist', 'contractor', etc.

  // Period this payout covers
  periodStart: Date;
  periodEnd: Date;

  // Financial breakdown
  grossEarnings: number; // Total services revenue
  commissionAmount: number; // Amount kept by corp
  deductions: number; // Chair rental, supplies, etc.
  adjustments: number; // Manual adjustments (+/-)
  netAmount: number; // Final amount to pay

  // Line items detail
  lineItems: Array<{
    description: string;
    type: 'earning' | 'commission' | 'deduction' | 'adjustment';
    amount: number;
    reference?: string; // Invoice ID, transaction ID, etc.
  }>;

  // Payment details
  payoutMethod: PayoutMethod;
  paymentDetails?: {
    bankName?: string;
    accountLast4?: string;
    routingLast4?: string;
    checkNumber?: string;
    externalTransactionId?: string;
  };

  // Status tracking
  status: PayoutStatus;
  statusHistory: Array<{
    status: PayoutStatus;
    timestamp: Date;
    changedBy?: Types.ObjectId;
    notes?: string;
  }>;

  // Processing info
  approvedBy?: Types.ObjectId;
  approvedAt?: Date;
  processedAt?: Date;
  failureReason?: string;

  // Notes
  internalNotes?: string;
  recipientNotes?: string; // Notes visible to recipient

  createdAt: Date;
  updatedAt: Date;
}

const payoutSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    recipientId: {
      type: Schema.Types.ObjectId,
      ref: 'Contact',
      required: true,
      index: true,
    },
    recipientType: {
      type: String,
      required: true,
      default: 'stylist',
    },
    periodStart: {
      type: Date,
      required: true,
    },
    periodEnd: {
      type: Date,
      required: true,
    },
    grossEarnings: {
      type: Number,
      required: true,
      default: 0,
    },
    commissionAmount: {
      type: Number,
      required: true,
      default: 0,
    },
    deductions: {
      type: Number,
      required: true,
      default: 0,
    },
    adjustments: {
      type: Number,
      default: 0,
    },
    netAmount: {
      type: Number,
      required: true,
      default: 0,
    },
    lineItems: [{
      description: { type: String, required: true },
      type: {
        type: String,
        enum: ['earning', 'commission', 'deduction', 'adjustment'],
        required: true
      },
      amount: { type: Number, required: true },
      reference: { type: String },
    }],
    payoutMethod: {
      type: String,
      enum: ['bank_transfer', 'check', 'cash', 'paypal', 'venmo', 'other'],
      required: true,
      default: 'check',
    },
    paymentDetails: {
      bankName: { type: String },
      accountLast4: { type: String },
      routingLast4: { type: String },
      checkNumber: { type: String },
      externalTransactionId: { type: String },
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'processing', 'completed', 'failed', 'cancelled'],
      default: 'pending',
      index: true,
    },
    statusHistory: [{
      status: {
        type: String,
        enum: ['pending', 'approved', 'processing', 'completed', 'failed', 'cancelled'],
        required: true
      },
      timestamp: { type: Date, required: true },
      changedBy: { type: Schema.Types.ObjectId, ref: 'User' },
      notes: { type: String },
    }],
    approvedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    approvedAt: { type: Date },
    processedAt: { type: Date },
    failureReason: { type: String },
    internalNotes: { type: String },
    recipientNotes: { type: String },
  },
  {
    timestamps: true,
  }
);

// Compound indexes
payoutSchema.index({ organizationId: 1, recipientId: 1, periodStart: 1 });
payoutSchema.index({ organizationId: 1, status: 1, periodEnd: 1 });

export const Payout = model<IPayout>('Payout', payoutSchema);
