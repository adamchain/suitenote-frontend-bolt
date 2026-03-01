import mongoose, { Schema, Document } from 'mongoose';

export interface WaitlistEntry {
  _id: mongoose.Types.ObjectId;
  email: string;
  firstName: string;
  lastName: string;
  organizationName: string;
  currentPlatforms: string[];
  teamSize: string;
  demoConfig?: string; // JSON string of demo configuration from chat
  status: 'pending' | 'approved' | 'converted';
  approvedAt?: Date;
  convertedAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface WaitlistDocument extends Omit<WaitlistEntry, '_id'>, Document {}

const WaitlistSchema = new Schema(
  {
    email: { type: String, required: true, trim: true, lowercase: true, unique: true },
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    organizationName: { type: String, required: true, trim: true },
    currentPlatforms: [{ type: String, trim: true }],
    teamSize: { type: String, required: true },
    demoConfig: { type: String },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'approved', 'converted'],
      default: 'pending',
    },
    approvedAt: { type: Date },
    convertedAt: { type: Date },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      versionKey: false,
      transform: (_doc, ret: any) => {
        ret.id = ret._id;
        return ret;
      },
    },
  }
);

// Indexes
WaitlistSchema.index({ email: 1 }, { unique: true });
WaitlistSchema.index({ status: 1 });
WaitlistSchema.index({ createdAt: -1 });

// Virtual for full name
WaitlistSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`;
});

export const WaitlistModel = mongoose.model<WaitlistDocument>('Waitlist', WaitlistSchema);
