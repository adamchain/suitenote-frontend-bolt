import mongoose, { Schema, Document } from 'mongoose';

const DEAL_STAGES = [
  'lead',
  'qualified',
  'proposal',
  'credit_review',
  'underwriting',
  'documentation',
  'funding',
  'closed_won',
  'closed_lost',
] as const;

// Default deal types – users can add custom ones via the UI
const DEFAULT_DEAL_TYPES = ['lease', 'loan', 'purchase', 'refinance', 'subscription', 'service'] as const;
const PAYMENT_FREQUENCIES = ['monthly', 'quarterly', 'annual'] as const;
const RISK_RATINGS = ['low', 'medium', 'high'] as const;

export interface DealDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  dealNumber: string;
  name: string;
  stage: (typeof DEAL_STAGES)[number];
  contactId?: mongoose.Types.ObjectId;
  assetId?: mongoose.Types.ObjectId;
  partnerId?: mongoose.Types.ObjectId;
  dealType: string;
  equipmentType?: string;
  equipmentDescription?: string;
  requestedAmount: number;
  approvedAmount?: number;
  term?: number;
  rate?: number;
  paymentFrequency?: (typeof PAYMENT_FREQUENCIES)[number];
  estimatedPayment?: number;
  creditScore?: number;
  creditRating?: string;
  riskRating?: (typeof RISK_RATINGS)[number];
  underwritingNotes?: string;
  source?: string;
  sourceDetails?: string;
  assignedTo?: mongoose.Types.ObjectId;
  probability?: number;
  expectedCloseDate?: Date;
  actualCloseDate?: Date;
  lostReason?: string;
  lostAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const DealSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    dealNumber: { type: String, required: true, trim: true },
    name: { type: String, required: true, trim: true },
    stage: { type: String, required: true, enum: DEAL_STAGES, default: 'lead' },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact' },
    assetId: { type: Schema.Types.ObjectId, ref: 'Asset' },
    partnerId: { type: Schema.Types.ObjectId, ref: 'User' },
    dealType: { type: String, required: true, trim: true },
    equipmentType: { type: String, trim: true },
    equipmentDescription: { type: String, trim: true },
    requestedAmount: { type: Number, required: true, min: 0 },
    approvedAmount: { type: Number, min: 0 },
    term: { type: Number, min: 0 },
    rate: { type: Number, min: 0 },
    paymentFrequency: { type: String, enum: PAYMENT_FREQUENCIES },
    estimatedPayment: { type: Number, min: 0 },
    creditScore: { type: Number, min: 0, max: 850 },
    creditRating: { type: String, trim: true },
    riskRating: { type: String, enum: RISK_RATINGS },
    underwritingNotes: { type: String, trim: true },
    source: { type: String, trim: true },
    sourceDetails: { type: String, trim: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    probability: { type: Number, min: 0, max: 100 },
    expectedCloseDate: { type: Date },
    actualCloseDate: { type: Date },
    lostReason: { type: String, trim: true },
    lostAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret._id = ret._id?.toString();
        if (ret.organizationId) ret.organizationId = ret.organizationId.toString();
        if (ret.contactId) ret.contactId = ret.contactId.toString();
        if (ret.assetId) ret.assetId = ret.assetId.toString();
        if (ret.partnerId) ret.partnerId = ret.partnerId.toString();
        if (ret.assignedTo) ret.assignedTo = ret.assignedTo.toString();
        if (ret.expectedCloseDate) ret.expectedCloseDate = ret.expectedCloseDate?.toISOString?.();
        if (ret.actualCloseDate) ret.actualCloseDate = ret.actualCloseDate?.toISOString?.();
        if (ret.lostAt) ret.lostAt = ret.lostAt?.toISOString?.();
        if (ret.createdAt) ret.createdAt = ret.createdAt?.toISOString?.();
        if (ret.updatedAt) ret.updatedAt = ret.updatedAt?.toISOString?.();
        delete ret.__v;
        return ret;
      },
    },
  }
);

DealSchema.index({ organizationId: 1, dealNumber: 1 }, { unique: true });
DealSchema.index({ organizationId: 1, stage: 1 });
DealSchema.index({ organizationId: 1, contactId: 1 });
DealSchema.index({ organizationId: 1, assignedTo: 1 });
DealSchema.index({ organizationId: 1, createdAt: -1 });

export const DealModel = mongoose.model<DealDocument>('Deal', DealSchema);
