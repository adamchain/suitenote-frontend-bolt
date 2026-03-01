import mongoose, { Schema, Document } from 'mongoose';

// Types
export type CompoundingPeriod = 'daily' | 'monthly' | 'quarterly' | 'semi_annual' | 'annual';
export type DayCountConvention = '30_360' | 'actual_360' | 'actual_365' | 'actual_actual';
export type AmortizationEventType = 'lease' | 'loan' | 'payment' | 'commission' | 'balloon' | 'rate_change' | 'skip';
export type PaymentPeriod = 'monthly' | 'quarterly' | 'semi_annual' | 'annual';
export type SpecialSeries = 'advance' | 'arrears';

export interface AmortizationEvent {
  id: string;
  eventType: AmortizationEventType;
  date: Date;
  amount: number; // In cents
  numberOfPayments?: number;
  period?: PaymentPeriod;
  endDate?: Date;
  memo?: string;
  newRate?: number; // For rate_change event
  specialSeries?: SpecialSeries;
}

export interface ComputedPayment {
  paymentNumber: number;
  date: Date;
  payment: number; // In cents
  principal: number; // In cents
  interest: number; // In cents
  balance: number; // In cents
  eventType: string;
  memo?: string;
}

export interface AmortizationSchedule {
  _id: string;
  organizationId: string;
  assetId?: string;
  contractId?: string;
  name: string;
  label?: string;
  compoundingPeriod: CompoundingPeriod;
  nominalAnnualRate: number; // Percentage (e.g., 4.5)
  dayCountConvention: DayCountConvention;
  events: AmortizationEvent[];
  computedSchedule?: ComputedPayment[];
  totalPayments?: number; // In cents
  totalInterest?: number; // In cents
  totalPrincipal?: number; // In cents
  effectiveRate?: number; // APR/IRR as percentage
  createdBy: string;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface AmortizationScheduleDocument extends Omit<AmortizationSchedule, '_id'>, Document {}

const AmortizationEventSchema = new Schema(
  {
    id: { type: String, required: true },
    eventType: {
      type: String,
      required: true,
      enum: ['lease', 'loan', 'payment', 'commission', 'balloon', 'rate_change', 'skip'],
    },
    date: { type: Date, required: true },
    amount: { type: Number, required: true }, // In cents
    numberOfPayments: { type: Number },
    period: {
      type: String,
      enum: ['monthly', 'quarterly', 'semi_annual', 'annual'],
    },
    endDate: { type: Date },
    memo: { type: String, trim: true },
    newRate: { type: Number }, // For rate_change events
    specialSeries: {
      type: String,
      enum: ['advance', 'arrears'],
    },
  },
  { _id: false }
);

const ComputedPaymentSchema = new Schema(
  {
    paymentNumber: { type: Number, required: true },
    date: { type: Date, required: true },
    payment: { type: Number, required: true },
    principal: { type: Number, required: true },
    interest: { type: Number, required: true },
    balance: { type: Number, required: true },
    eventType: { type: String, required: true },
    memo: { type: String },
  },
  { _id: false }
);

const AmortizationScheduleSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    assetId: { type: Schema.Types.ObjectId, ref: 'Asset' },
    contractId: { type: Schema.Types.ObjectId, ref: 'Deal' },
    name: { type: String, required: true, trim: true },
    label: { type: String, trim: true },
    compoundingPeriod: {
      type: String,
      required: true,
      enum: ['daily', 'monthly', 'quarterly', 'semi_annual', 'annual'],
      default: 'monthly',
    },
    nominalAnnualRate: { type: Number, required: true, default: 0 },
    dayCountConvention: {
      type: String,
      required: true,
      enum: ['30_360', 'actual_360', 'actual_365', 'actual_actual'],
      default: '30_360',
    },
    events: [AmortizationEventSchema],
    computedSchedule: [ComputedPaymentSchema],
    totalPayments: { type: Number },
    totalInterest: { type: Number },
    totalPrincipal: { type: Number },
    effectiveRate: { type: Number },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    isActive: { type: Boolean, default: true },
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
AmortizationScheduleSchema.index({ organizationId: 1, isActive: 1 });
AmortizationScheduleSchema.index({ organizationId: 1, assetId: 1 });
AmortizationScheduleSchema.index({ organizationId: 1, contractId: 1 });
AmortizationScheduleSchema.index({ organizationId: 1, name: 1 });

export const AmortizationScheduleModel = mongoose.model<AmortizationScheduleDocument>(
  'AmortizationSchedule',
  AmortizationScheduleSchema
);
