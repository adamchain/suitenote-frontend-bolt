import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IOverrideHours {
  start: string; // "09:00"
  end: string; // "14:00"
}

export interface IScheduleOverride extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  providerId: Types.ObjectId;

  type: 'time_off' | 'special_hours' | 'blocked';

  // Date range
  startDate: Date;
  endDate: Date;

  // For special hours
  customHours?: IOverrideHours[];

  reason?: string;
  isAllDay: boolean;

  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const OverrideHoursSchema = new Schema(
  {
    start: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
    },
    end: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
    },
  },
  { _id: false }
);

const ScheduleOverrideSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    providerId: {
      type: Schema.Types.ObjectId,
      ref: 'ServiceProvider',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['time_off', 'special_hours', 'blocked'],
      required: true,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    customHours: {
      type: [OverrideHoursSchema],
      default: [],
    },
    reason: {
      type: String,
      trim: true,
    },
    isAllDay: {
      type: Boolean,
      default: true,
    },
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
        ret.id = ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Indexes
ScheduleOverrideSchema.index({ organizationId: 1, providerId: 1, startDate: 1, endDate: 1 });
ScheduleOverrideSchema.index({ providerId: 1, startDate: 1, endDate: 1 });

export const ScheduleOverrideModel = mongoose.model<IScheduleOverride>(
  'ScheduleOverride',
  ScheduleOverrideSchema
);
