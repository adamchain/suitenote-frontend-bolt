import mongoose, { Schema, Document } from 'mongoose';
import bcrypt from 'bcryptjs';
import type { User, UserStatus } from '@standard/shared';

export interface UserDocument extends Omit<User, '_id'>, Document {
  comparePassword(candidatePassword: string): Promise<boolean>;
  compareOtp(candidateOtp: string): Promise<boolean>;
  isOtpValid(): boolean;
  freeTrialStartDate?: Date;
  freeTrialDismissedAt?: Date;
}

const UserSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    email: { type: String, trim: true, lowercase: true }, // Optional for phone-only signups
    phone: { type: String, trim: true }, // Primary auth method (optional for existing users)
    passwordHash: { type: String, select: false }, // Optional legacy password
    otpHash: { type: String, select: false }, // 6-digit OTP code (hashed)
    otpExpiresAt: { type: Date },
    otpSentAt: { type: Date },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    roleId: { type: Schema.Types.ObjectId, ref: 'Role', required: true },
    locationIds: [{ type: Schema.Types.ObjectId, ref: 'Location' }],
    teamIds: [{ type: Schema.Types.ObjectId, ref: 'Team' }],
    status: {
      type: String,
      required: true,
      enum: ['active', 'inactive', 'pending'] as UserStatus[],
      default: 'pending',
    },
    lastLoginAt: { type: Date },
    freeTrialStartDate: { type: Date, default: () => new Date() },
    freeTrialDismissedAt: { type: Date },
    // Sidebar configuration - synced across devices
    sidebarConfig: {
      type: {
        moduleVisibility: { type: Map, of: Boolean, default: {} },
        navOrder: { type: Map, of: [String], default: {} },
        customSections: {
          type: [
            {
              id: { type: String, required: true },
              name: { type: String, required: true },
              items: { type: [String], default: [] },
            },
          ],
          default: [],
        },
        collapsedSections: { type: Map, of: Boolean, default: {} },
        // Footer dock configuration
        dock: {
          type: {
            enabled: { type: Boolean, default: false },
            items: { type: [String], default: [] },
            size: { type: String, enum: ['small', 'medium', 'large'], default: 'medium' },
            autoHide: { type: Boolean, default: false },
          },
          default: { enabled: false, items: [], size: 'medium', autoHide: false },
        },
        // Item placement preferences (sidebar, dock, both, hidden)
        itemPlacement: { type: Map, of: String, default: {} },
      },
      default: {},
    },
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
UserSchema.index({ organizationId: 1 });
UserSchema.index({ organizationId: 1, email: 1 }, { unique: true, sparse: true }); // Sparse to allow multiple null emails
UserSchema.index({ phone: 1 }); // Index for phone lookups
UserSchema.index({ organizationId: 1, status: 1 });
UserSchema.index({ roleId: 1 });
UserSchema.index({ teamIds: 1 });

// Hash password before saving
UserSchema.pre('save', async function (next) {
  if (!this.isModified('passwordHash') || !this.passwordHash) {
    return next();
  }

  try {
    const salt = await bcrypt.genSalt(12);
    this.passwordHash = await bcrypt.hash(this.passwordHash, salt);
    next();
  } catch (error) {
    next(error as Error);
  }
});

// Compare password method
UserSchema.methods.comparePassword = async function (candidatePassword: string): Promise<boolean> {
  if (!this.passwordHash) return false;
  return bcrypt.compare(candidatePassword, this.passwordHash);
};

// Compare OTP method
UserSchema.methods.compareOtp = async function (candidateOtp: string): Promise<boolean> {
  if (!this.otpHash) return false;
  return bcrypt.compare(candidateOtp, this.otpHash);
};

// Check if OTP is still valid (not expired)
UserSchema.methods.isOtpValid = function (): boolean {
  if (!this.otpExpiresAt) return false;
  return new Date() < this.otpExpiresAt;
};

// Virtual for full name
UserSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`;
});

export const UserModel = mongoose.model<UserDocument>('User', UserSchema);
