import mongoose, { Schema, Document } from 'mongoose';
import type { Organization, OrganizationSettings, OrganizationStatus, IndustryType } from '@standard/shared';

export type SubscriptionStatus = 'trialing' | 'active' | 'past_due' | 'canceled' | 'unpaid' | 'paused' | 'incomplete';
export type PlanId = 'launch' | 'business' | 'enterprise';
export type BillingInterval = 'month' | 'year';

export interface SubscriptionInfo {
  stripeCustomerId?: string;
  stripeSubscriptionId?: string;
  planId: PlanId;
  status: SubscriptionStatus;
  billingInterval: BillingInterval;
  currentPeriodStart?: Date;
  currentPeriodEnd?: Date;
  trialEnd?: Date;
  cancelAtPeriodEnd?: boolean;
  canceledAt?: Date;
  quantity: number; // Number of seats/users
  monthlyPrice: number; // Price in cents
}

export interface OrganizationDocument extends Omit<Organization, '_id'>, Document {
  subscription?: SubscriptionInfo;
  billingUserId?: mongoose.Types.ObjectId; // User who owns the billing/subscription for this org
  freeTrialStartDate?: Date; // For users without a subscription - 7 day free trial
  freeTrialDismissedAt?: Date; // When they last dismissed the trial banner
}

const SubscriptionInfoSchema = new Schema(
  {
    stripeCustomerId: { type: String },
    stripeSubscriptionId: { type: String },
    planId: {
      type: String,
      enum: ['launch', 'business', 'enterprise'],
      default: 'launch',
    },
    status: {
      type: String,
      enum: ['trialing', 'active', 'past_due', 'canceled', 'unpaid', 'paused', 'incomplete'],
      default: 'trialing',
    },
    billingInterval: {
      type: String,
      enum: ['month', 'year'],
      default: 'month',
    },
    currentPeriodStart: { type: Date },
    currentPeriodEnd: { type: Date },
    trialEnd: { type: Date },
    cancelAtPeriodEnd: { type: Boolean, default: false },
    canceledAt: { type: Date },
    quantity: { type: Number, default: 1 },
    monthlyPrice: { type: Number, default: 0 },
  },
  { _id: false }
);

const OrganizationSettingsSchema = new Schema(
  {
    timezone: { type: String, required: true, default: 'America/New_York' },
    currency: { type: String, required: true, default: 'USD' },
    dateFormat: { type: String, required: true, default: 'MM/DD/YYYY' },
    fiscalYearStart: { type: Number, required: true, default: 1, min: 1, max: 12 },
    defaults: { type: Schema.Types.Mixed, default: {} },
    emailSignature: { type: String, default: '' }, // HTML email signature
    preferredPaymentGateway: { type: String, enum: ['stripe', 'authorize_net'], default: 'stripe' },
  },
  { _id: false }
);

const OrganizationSchema = new Schema(
  {
    legalName: { type: String, required: true, trim: true },
    displayName: { type: String, required: true, trim: true },
    industry: {
      type: String,
      required: true,
      enum: [
        'property_management',
        'real_estate',
        'home_services',
        'professional_services',
        'behavioral_health',
        'legal',
        'accounting',
        'fitness_wellness',
        'auto_repair',
        'coworking',
        'financial_services',
        'salon',
        'other',
      ] as IndustryType[],
    },
    settings: { type: OrganizationSettingsSchema, required: true, default: () => ({}) },
    brandingConfigId: { type: Schema.Types.ObjectId, ref: 'BrandingConfig' },
    subscription: { type: SubscriptionInfoSchema },
    billingUserId: { type: Schema.Types.ObjectId, ref: 'User' }, // User who owns billing for this org
    freeTrialStartDate: { type: Date, default: () => new Date() }, // Auto-set on creation
    freeTrialDismissedAt: { type: Date },
    status: {
      type: String,
      required: true,
      enum: ['active', 'suspended'] as OrganizationStatus[],
      default: 'active',
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
        ret.id = ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Indexes
OrganizationSchema.index({ status: 1 });
OrganizationSchema.index({ industry: 1 });
OrganizationSchema.index({ billingUserId: 1 }); // Find all orgs owned by a billing user
OrganizationSchema.index({ 'subscription.stripeCustomerId': 1 });
OrganizationSchema.index({ 'subscription.stripeSubscriptionId': 1 });
OrganizationSchema.index({ 'subscription.status': 1 });

export const OrganizationModel = mongoose.model<OrganizationDocument>('Organization', OrganizationSchema);
