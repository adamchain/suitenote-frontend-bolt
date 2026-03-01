import mongoose, { Schema, Document } from 'mongoose';

export interface DealValueOptionDocument extends Document {
  _id: mongoose.Types.ObjectId;
  organizationId: mongoose.Types.ObjectId;
  name: string;
  value: number;
  billingType: 'monthly' | 'annual' | 'one_time' | 'custom';
  isActive: boolean;
  order: number;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

const dealValueOptionSchema = new Schema<DealValueOptionDocument>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    value: { type: Number, required: true, min: 0 },
    billingType: {
      type: String,
      enum: ['monthly', 'annual', 'one_time', 'custom'],
      default: 'monthly',
    },
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
    description: { type: String, trim: true },
  },
  {
    timestamps: true,
  }
);

// Index for org lookups
dealValueOptionSchema.index({ organizationId: 1, isActive: 1 });
dealValueOptionSchema.index({ organizationId: 1, order: 1 });

// Unique name within org
dealValueOptionSchema.index({ organizationId: 1, name: 1 }, { unique: true });

export const DealValueOptionModel = mongoose.model<DealValueOptionDocument>(
  'DealValueOption',
  dealValueOptionSchema
);
