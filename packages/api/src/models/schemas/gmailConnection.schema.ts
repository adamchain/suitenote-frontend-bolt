import mongoose, { Schema, Document, Types } from 'mongoose';

export interface GmailConnection {
  _id: string;
  organizationId: Types.ObjectId;
  userId: Types.ObjectId; // Each user has their own connection
  email: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  scope: string[];
  lastSyncAt?: Date;
  isActive: boolean;
  connectedBy?: Types.ObjectId;
  emailSignature?: string; // HTML email signature per user
  createdAt: Date;
  updatedAt: Date;
}

export interface GmailConnectionDocument extends Document {
  organizationId: Types.ObjectId;
  userId: Types.ObjectId; // Each user has their own connection
  email: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
  scope: string[];
  lastSyncAt?: Date;
  isActive: boolean;
  connectedBy?: Types.ObjectId;
  emailSignature?: string; // HTML email signature per user
  createdAt: Date;
  updatedAt: Date;
}

const GmailConnectionSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    email: { type: String, required: true },
    accessToken: { type: String, required: true },
    refreshToken: { type: String, required: true },
    expiresAt: { type: Date, required: true },
    scope: [{ type: String }],
    lastSyncAt: { type: Date },
    isActive: { type: Boolean, default: true },
    connectedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    emailSignature: { type: String, default: '' }, // HTML email signature per user
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: Record<string, unknown>) => {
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

GmailConnectionSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
GmailConnectionSchema.index({ userId: 1 });

export const GmailConnectionModel = mongoose.model<GmailConnectionDocument>(
  'GmailConnection',
  GmailConnectionSchema
);
