import mongoose, { Schema, Document } from 'mongoose';

export interface QuoteTemplateLineItem {
  description: string;
  defaultQuantity?: number;
  defaultUnitPrice?: number;
  isOptional?: boolean;
}

export interface QuoteTemplateDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  // Default content
  title?: string;
  introduction?: string;
  notes?: string;
  terms?: string;
  // Default line items
  lineItems: QuoteTemplateLineItem[];
  // Default validity period
  validDays: number;
  // Settings
  currency: string;
  isActive: boolean;
  // Tracking
  createdBy: mongoose.Types.ObjectId;
  usageCount: number;
  lastUsedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const QuoteTemplateLineItemSchema = new Schema(
  {
    description: { type: String, required: true },
    defaultQuantity: { type: Number, min: 0 },
    defaultUnitPrice: { type: Number, min: 0 },
    isOptional: { type: Boolean, default: false },
  },
  { _id: false }
);

const QuoteTemplateSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    title: { type: String },
    introduction: { type: String },
    notes: { type: String },
    terms: { type: String },
    lineItems: [QuoteTemplateLineItemSchema],
    validDays: { type: Number, required: true, default: 30 },
    currency: { type: String, required: true, default: 'USD' },
    isActive: { type: Boolean, required: true, default: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    usageCount: { type: Number, default: 0 },
    lastUsedAt: { type: Date },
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
QuoteTemplateSchema.index({ organizationId: 1 });
QuoteTemplateSchema.index({ organizationId: 1, name: 1 }, { unique: true });
QuoteTemplateSchema.index({ organizationId: 1, isActive: 1 });

export const QuoteTemplateModel = mongoose.model<QuoteTemplateDocument>(
  'QuoteTemplate',
  QuoteTemplateSchema
);
