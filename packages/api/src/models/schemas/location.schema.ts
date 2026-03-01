import mongoose, { Schema, Document } from 'mongoose';
import type { Location, Address, LocationStatus } from '@standard/shared';

export interface LocationDocument extends Omit<Location, '_id'>, Document {}

const AddressSchema = new Schema(
  {
    street1: { type: String, required: true, trim: true },
    street2: { type: String, trim: true },
    city: { type: String, required: true, trim: true },
    state: { type: String, required: true, trim: true },
    postalCode: { type: String, required: true, trim: true },
    country: { type: String, required: true, trim: true, default: 'US' },
  },
  { _id: false }
);

const LocationSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    address: { type: AddressSchema, required: true },
    status: {
      type: String,
      required: true,
      enum: ['active', 'inactive'] as LocationStatus[],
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
LocationSchema.index({ organizationId: 1 });
LocationSchema.index({ organizationId: 1, status: 1 });

export const LocationModel = mongoose.model<LocationDocument>('Location', LocationSchema);
