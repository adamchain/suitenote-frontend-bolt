import { Schema, model, Document, Types } from 'mongoose';

// Commission rules define how revenue is split between provider and corporation
export type CommissionRuleType = 'percentage' | 'flat_per_service' | 'tiered' | 'flat_rental';

export interface ICommissionRule extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;

  name: string;
  description?: string;

  // Rule type
  ruleType: CommissionRuleType;

  // For percentage-based (e.g., corp takes 40%)
  percentage?: number;

  // For flat per service (e.g., corp takes $10 per service)
  flatAmount?: number;

  // For tiered (e.g., first $1000 = 50%, next $1000 = 40%, etc.)
  tiers?: Array<{
    minAmount: number;
    maxAmount?: number;
    percentage: number;
  }>;

  // For flat rental (e.g., stylist pays $500/week for chair)
  rentalAmount?: number;
  rentalFrequency?: 'daily' | 'weekly' | 'biweekly' | 'monthly';

  // Applies to specific service types (empty = all)
  serviceTypes?: string[];

  // Applies to specific contact types (empty = all)
  providerTypes?: string[];

  // Applies to specific providers (empty = all of providerType)
  specificProviderIds?: Types.ObjectId[];

  // Priority for rule matching (higher = checked first)
  priority: number;

  // Active status
  isActive: boolean;

  // Effective dates
  effectiveFrom?: Date;
  effectiveTo?: Date;

  createdAt: Date;
  updatedAt: Date;
}

const commissionRuleSchema = new Schema(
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
    description: { type: String },
    ruleType: {
      type: String,
      enum: ['percentage', 'flat_per_service', 'tiered', 'flat_rental'],
      required: true,
    },
    percentage: { type: Number },
    flatAmount: { type: Number },
    tiers: [{
      minAmount: { type: Number, required: true },
      maxAmount: { type: Number },
      percentage: { type: Number, required: true },
    }],
    rentalAmount: { type: Number },
    rentalFrequency: {
      type: String,
      enum: ['daily', 'weekly', 'biweekly', 'monthly'],
    },
    serviceTypes: [{ type: String }],
    providerTypes: [{ type: String }],
    specificProviderIds: [{
      type: Schema.Types.ObjectId,
      ref: 'Contact',
    }],
    priority: {
      type: Number,
      default: 0,
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    effectiveFrom: { type: Date },
    effectiveTo: { type: Date },
  },
  {
    timestamps: true,
  }
);

commissionRuleSchema.index({ organizationId: 1, isActive: 1, priority: -1 });

export const CommissionRule = model<ICommissionRule>('CommissionRule', commissionRuleSchema);
