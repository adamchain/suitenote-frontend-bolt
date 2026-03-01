import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IRecurringServiceItem {
  serviceId: Types.ObjectId;
  providerId?: Types.ObjectId;
}

export interface IRecurringSchedule extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  contactId: Types.ObjectId;
  primaryProviderId: Types.ObjectId;
  locationId?: Types.ObjectId;

  // Pattern
  frequency: 'weekly' | 'biweekly' | 'monthly';
  dayOfWeek?: number; // 0-6 for weekly/biweekly
  dayOfMonth?: number; // 1-31 for monthly
  preferredTime: string; // "10:00"

  // Services
  services: IRecurringServiceItem[];

  // Active period
  startDate: Date;
  endDate?: Date;

  // Status
  status: 'active' | 'paused' | 'cancelled';

  // Generated appointments
  lastGeneratedDate?: Date;
  nextGenerationDate?: Date;
  generatedAppointmentIds: Types.ObjectId[];

  // Notes
  notes?: string;

  createdBy: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const RecurringServiceItemSchema = new Schema(
  {
    serviceId: {
      type: Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    providerId: {
      type: Schema.Types.ObjectId,
      ref: 'ServiceProvider',
    },
  },
  { _id: false }
);

const RecurringScheduleSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    contactId: {
      type: Schema.Types.ObjectId,
      ref: 'Contact',
      required: true,
    },
    primaryProviderId: {
      type: Schema.Types.ObjectId,
      ref: 'ServiceProvider',
      required: true,
    },
    locationId: {
      type: Schema.Types.ObjectId,
      ref: 'Location',
    },
    frequency: {
      type: String,
      enum: ['weekly', 'biweekly', 'monthly'],
      required: true,
    },
    dayOfWeek: {
      type: Number,
      min: 0,
      max: 6,
    },
    dayOfMonth: {
      type: Number,
      min: 1,
      max: 31,
    },
    preferredTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
    },
    services: {
      type: [RecurringServiceItemSchema],
      required: true,
      validate: [
        (v: IRecurringServiceItem[]) => v.length > 0,
        'At least one service is required',
      ],
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['active', 'paused', 'cancelled'],
      default: 'active',
    },
    lastGeneratedDate: {
      type: Date,
    },
    nextGenerationDate: {
      type: Date,
    },
    generatedAppointmentIds: {
      type: [Schema.Types.ObjectId],
      ref: 'Appointment',
      default: [],
    },
    notes: {
      type: String,
      trim: true,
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
RecurringScheduleSchema.index({ organizationId: 1, status: 1 });
RecurringScheduleSchema.index({ organizationId: 1, contactId: 1 });
RecurringScheduleSchema.index({ organizationId: 1, primaryProviderId: 1 });
RecurringScheduleSchema.index({ status: 1, nextGenerationDate: 1 }); // For the generator job

export const RecurringScheduleModel = mongoose.model<IRecurringSchedule>(
  'RecurringSchedule',
  RecurringScheduleSchema
);
