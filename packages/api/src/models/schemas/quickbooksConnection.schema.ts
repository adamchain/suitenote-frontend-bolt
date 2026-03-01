import mongoose, { Schema, Document } from 'mongoose';

export interface QuickBooksConnection {
  _id: string;
  organizationId: string;
  realmId: string;
  companyName?: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  lastSyncAt?: Date;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
}

export interface QuickBooksConnectionDocument extends Omit<QuickBooksConnection, '_id'>, Document {}

const QuickBooksConnectionSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, unique: true },
    realmId: { type: String, required: true },
    companyName: { type: String },
    accessToken: { type: String, required: true },
    refreshToken: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    lastSyncAt: { type: Date },
    isActive: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id;
        // Never expose tokens in API responses
        delete ret.accessToken;
        delete ret.refreshToken;
        delete ret.__v;
        return ret;
      },
    },
  }
);

QuickBooksConnectionSchema.index({ organizationId: 1 });

export const QuickBooksConnectionModel = mongoose.model<QuickBooksConnectionDocument>(
  'QuickBooksConnection',
  QuickBooksConnectionSchema
);
