import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcryptjs';
import type { ExternalUser, ExternalUserStatus } from '@standard/shared';

export interface ExternalUserDocument extends Omit<ExternalUser, '_id'>, Document {
  comparePassword(candidatePassword: string): Promise<boolean>;
  compareAccessCode(code: string): Promise<boolean>;
  isAccessCodeValid(): boolean;
}

const ExternalUserSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    passwordHash: { type: String, select: false }, // Legacy, kept for backwards compatibility
    // Access code authentication (4-digit code)
    accessCodeHash: { type: String, select: false },
    accessCodeExpiresAt: { type: Date },
    accessCodeSentAt: { type: Date },
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact', required: true },
    // Source organization that owns the contact (may differ from portal org)
    sourceOrganizationId: { type: Schema.Types.ObjectId, ref: 'Organization' },
    portalRoleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
    // Portal name/label for display when user has multiple portal accesses
    portalName: { type: String, trim: true },
    status: {
      type: String,
      required: true,
      enum: ['active', 'inactive', 'pending'] as ExternalUserStatus[],
      default: 'pending',
    },
    lastLoginAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id;
        delete ret.__v;
        delete ret.passwordHash;
        return ret;
      },
    },
  }
);

// Indexes
ExternalUserSchema.index({ organizationId: 1 });
ExternalUserSchema.index({ organizationId: 1, email: 1 }, { unique: true });
ExternalUserSchema.index({ organizationId: 1, contactId: 1 });
ExternalUserSchema.index({ portalRoleId: 1 });

// Hash password before saving (legacy support)
ExternalUserSchema.pre('save', async function (next) {
  if (this.isModified('passwordHash') && this.passwordHash) {
    try {
      const salt = await bcrypt.genSalt(12);
      this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
    } catch (error) {
      return next(error as Error);
    }
  }

  // Hash access code if modified
  if (this.isModified('accessCodeHash') && this.accessCodeHash) {
    try {
      const salt = await bcrypt.genSalt(10);
      this.accessCodeHash = await bcrypt.hash(this.accessCodeHash, salt);
    } catch (error) {
      return next(error as Error);
    }
  }

  next();
});

// Compare password method (legacy support)
ExternalUserSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  if (!this.passwordHash) return false;
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

// Compare access code method
ExternalUserSchema.methods.compareAccessCode = async function (code: string): Promise<boolean> {
  if (!this.accessCodeHash) return false;
  return bcrypt.compare(code, this.accessCodeHash);
};

// Check if access code is still valid (not expired)
ExternalUserSchema.methods.isAccessCodeValid = function (): boolean {
  if (!this.accessCodeExpiresAt) return false;
  return new Date() < this.accessCodeExpiresAt;
};

export const ExternalUserModel = mongoose.model<ExternalUserDocument>('ExternalUser', ExternalUserSchema);
