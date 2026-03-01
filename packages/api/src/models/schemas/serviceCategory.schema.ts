import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IServiceCategory extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  name: string;
  description?: string;
  imageUrl?: string;
  color?: string;
  sortOrder: number;
  status: 'active' | 'inactive';
  createdAt: Date;
  updatedAt: Date;
}

const ServiceCategorySchema = new Schema(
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
      trim: true,
    },
    description: {
      type: String,
      trim: true,
    },
    imageUrl: {
      type: String,
      trim: true,
    },
    color: {
      type: String,
      trim: true,
      default: '#6366f1',
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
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
ServiceCategorySchema.index({ organizationId: 1, name: 1 }, { unique: true });
ServiceCategorySchema.index({ organizationId: 1, status: 1, sortOrder: 1 });

export const ServiceCategoryModel = mongoose.model<IServiceCategory>(
  'ServiceCategory',
  ServiceCategorySchema
);
