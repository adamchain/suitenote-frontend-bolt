import mongoose, { Schema, Document } from 'mongoose';

// Email list member - can be a contact or external email
export interface EmailListMember {
  type: 'contact' | 'external';
  contactId?: mongoose.Types.ObjectId;
  email?: string;
  name?: string;
  addedAt: Date;
}

// Email list interface
export interface EmailListDoc extends Document {
  organizationId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  color?: string;
  // Members
  members: EmailListMember[];
  memberCount: number;
  // Dynamic list based on filters (optional)
  isDynamic: boolean;
  dynamicFilters?: {
    contactType?: string;
    status?: string;
    tags?: string[];
  };
  // Metadata
  createdBy: mongoose.Types.ObjectId;
  lastUsedAt?: Date;
  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const EmailListMemberSchema = new Schema(
  {
    type: {
      type: String,
      required: true,
      enum: ['contact', 'external'],
    },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact' },
    email: { type: String, lowercase: true, trim: true },
    name: { type: String, trim: true },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const EmailListSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    color: { type: String, default: '#3b82f6' },
    members: [EmailListMemberSchema],
    memberCount: { type: Number, default: 0 },
    isDynamic: { type: Boolean, default: false },
    dynamicFilters: {
      contactType: { type: String },
      status: { type: String },
      tags: [{ type: String }],
    },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    lastUsedAt: { type: Date },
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
EmailListSchema.index({ organizationId: 1, name: 1 });
EmailListSchema.index({ organizationId: 1, createdAt: -1 });
EmailListSchema.index({ 'members.contactId': 1 });
EmailListSchema.index({ 'members.email': 1 });

// Update member count before save
EmailListSchema.pre('save', function (next) {
  this.memberCount = this.members?.length || 0;
  next();
});

export const EmailListModel = mongoose.model<EmailListDoc>('EmailList', EmailListSchema);
