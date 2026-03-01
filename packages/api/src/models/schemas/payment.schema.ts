import mongoose, { Schema, Document } from 'mongoose';
import type { Payment } from '@standard/shared';

export interface PaymentDocument extends Omit<Payment, '_id'>, Document {}

const PaymentSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    invoiceId: { type: Schema.Types.ObjectId, ref: 'Invoice', required: true },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true },
    amount: { type: Number, required: true }, // In cents
    currency: { type: String, required: true, default: 'USD', trim: true },
    method: {
      type: String,
      required: true,
      enum: ['card', 'bank_transfer', 'cash', 'check', 'other'],
    },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'processing', 'succeeded', 'failed', 'refunded', 'partially_refunded'],
      default: 'pending',
    },
    // Payment gateway provider
    paymentProvider: { type: String, enum: ['stripe', 'authorize_net'], trim: true },
    // Stripe integration
    stripePaymentIntentId: { type: String, trim: true },
    stripeChargeId: { type: String, trim: true },
    stripeRefundId: { type: String, trim: true },
    // Authorize.Net integration
    authorizeNetTransactionId: { type: String, trim: true },
    authorizeNetRefundTransactionId: { type: String, trim: true },
    // Card details (last 4 only, no sensitive data)
    cardBrand: { type: String, trim: true }, // 'visa', 'mastercard', etc.
    cardLast4: { type: String, trim: true },
    // Tracking
    processedAt: { type: Date },
    failedAt: { type: Date },
    failureReason: { type: String, trim: true },
    refundedAt: { type: Date },
    refundAmount: { type: Number },
    refundReason: { type: String, trim: true },
    // Who recorded this
    recordedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    isPortalPayment: { type: Boolean, required: true, default: false },
    notes: { type: String, trim: true },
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
PaymentSchema.index({ organizationId: 1, createdAt: -1 });
PaymentSchema.index({ organizationId: 1, invoiceId: 1 });
PaymentSchema.index({ organizationId: 1, contactId: 1 });
PaymentSchema.index({ organizationId: 1, status: 1 });
PaymentSchema.index({ stripePaymentIntentId: 1 });
PaymentSchema.index({ stripeChargeId: 1 });
PaymentSchema.index({ authorizeNetTransactionId: 1 });

export const PaymentModel = mongoose.model<PaymentDocument>('Payment', PaymentSchema);
