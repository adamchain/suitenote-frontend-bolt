import mongoose, { Schema, Document } from 'mongoose';
import type { Lead, ContactAttributes } from '@standard/shared';

export interface LeadDocument extends Omit<Lead, '_id'>, Document {}

const ContactAttributesSchema = new Schema(
  {
    firstName: { type: String, trim: true },
    lastName: { type: String, trim: true },
    email: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    company: { type: String, trim: true },
    title: { type: String, trim: true },
    dateOfBirth: { type: Date },
    address: {
      street: { type: String, trim: true },
      street2: { type: String, trim: true },
      city: { type: String, trim: true },
      state: { type: String, trim: true },
      postalCode: { type: String, trim: true },
      country: { type: String, trim: true, default: 'US' },
    },
    customFields: { type: Schema.Types.Mixed, default: {} },
  },
  { _id: false }
);

const LeadSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    stageId: { type: Schema.Types.ObjectId, ref: 'PipelineStage', required: true },
    source: { type: String, trim: true }, // e.g., 'website', 'referral', 'cold_call'
    sourceDetails: { type: String, trim: true }, // Additional source info
    attributes: { type: ContactAttributesSchema, required: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    qualificationScore: { type: Number, min: 0, max: 100 },
    dealValueOptionId: { type: Schema.Types.ObjectId, ref: 'DealValueOption' },
    dealValue: { type: Number, min: 0 }, // Cached/computed value from option OR custom value
    dealValueFrequency: { type: String, enum: ['monthly', 'annual', 'one_time', 'custom'] }, // For custom values
    isCustomDealValue: { type: Boolean, default: false }, // True if using custom value instead of preset
    projectedUsers: { type: Number, min: 1, default: 1 }, // Number of projected users for value calculation
    convertedToContactId: { type: Schema.Types.ObjectId, ref: 'Contact' },
    convertedAt: { type: Date },
    lostReason: { type: String, trim: true },
    lostAt: { type: Date },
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
LeadSchema.index({ organizationId: 1, createdAt: -1 });
LeadSchema.index({ organizationId: 1, stageId: 1 });
LeadSchema.index({ organizationId: 1, assignedTo: 1 });
LeadSchema.index({ organizationId: 1, source: 1 });
LeadSchema.index({ 'attributes.email': 1 });
LeadSchema.index({ 'attributes.firstName': 'text', 'attributes.lastName': 'text', 'attributes.email': 'text' });

export const LeadModel = mongoose.model<LeadDocument>('Lead', LeadSchema);
