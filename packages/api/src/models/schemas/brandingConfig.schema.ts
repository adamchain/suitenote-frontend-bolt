import mongoose, { Schema, Document } from 'mongoose';
import type { BrandingConfig } from '@standard/shared';

export interface BrandingConfigDocument extends Omit<BrandingConfig, '_id'>, Document {}

const BrandingConfigSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, unique: true },
    logoUrl: { type: String },
    primaryColor: { type: String, required: true, default: '#0ea5e9' },
    secondaryColor: { type: String, required: true, default: '#64748b' },
    portalDomain: { type: String, trim: true },
    emailSenderName: { type: String, required: true, trim: true },
    emailReplyTo: { type: String, required: true, trim: true, lowercase: true },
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
BrandingConfigSchema.index({ organizationId: 1 }, { unique: true });
BrandingConfigSchema.index({ portalDomain: 1 }, { sparse: true, unique: true });

export const BrandingConfigModel = mongoose.model<BrandingConfigDocument>('BrandingConfig', BrandingConfigSchema);
