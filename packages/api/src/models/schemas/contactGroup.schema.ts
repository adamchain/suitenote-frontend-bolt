import mongoose, { Schema, Document } from 'mongoose';

export interface IContactGroup extends Document {
  organizationId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  color?: string;
  contactIds: mongoose.Types.ObjectId[];
  createdBy: mongoose.Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const ContactGroupSchema = new Schema(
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
    color: {
      type: String,
      trim: true,
    },
    contactIds: [{
      type: Schema.Types.ObjectId,
      ref: 'Contact',
    }],
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret._id = ret._id.toString();
        ret.id = ret._id;
        ret.contactCount = ret.contactIds?.length || 0;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Index for efficient queries
ContactGroupSchema.index({ organizationId: 1, name: 1 }, { unique: true });

export const ContactGroup = mongoose.model<IContactGroup>('ContactGroup', ContactGroupSchema);
