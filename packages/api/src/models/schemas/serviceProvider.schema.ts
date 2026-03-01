import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IProviderShift {
  start: string; // "09:00"
  end: string; // "17:00"
}

export interface IProviderDaySchedule {
  enabled: boolean;
  shifts: IProviderShift[];
}

export type IProviderSchedule = Map<string, IProviderDaySchedule>; // Map with keys "0"-"6" for days of week

export interface IServiceProvider extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;
  userId: Types.ObjectId;

  // Profile
  displayName: string;
  title?: string;
  bio?: string;
  profileImageUrl?: string;
  specialties: string[];
  credentials: string[];

  // Locations & Schedule
  locationIds: Types.ObjectId[];
  defaultSchedule: IProviderSchedule;
  timezone?: string;
  bookingBuffer: number;
  maxDailyAppointments?: number;

  // Services
  serviceIds: Types.ObjectId[];

  // Commission
  commissionRate?: number;
  commissionRuleId?: Types.ObjectId;

  // Status
  status: 'active' | 'inactive' | 'on_leave';
  startDate?: Date;

  // Booking preferences
  acceptsNewClients: boolean;
  allowOnlineBooking: boolean;

  // Custom fields
  customFields?: Record<string, unknown>;

  sortOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const ProviderShiftSchema = new Schema(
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

const ProviderDayScheduleSchema = new Schema(
  {
    enabled: {
      type: Boolean,
      default: false,
    },
    shifts: {
      type: [ProviderShiftSchema],
      default: [],
    },
  },
  { _id: false }
);

const ServiceProviderSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    displayName: {
      type: String,
      required: true,
      trim: true,
    },
    title: {
      type: String,
      trim: true,
    },
    bio: {
      type: String,
      trim: true,
    },
    profileImageUrl: {
      type: String,
      trim: true,
    },
    specialties: {
      type: [String],
      default: [],
    },
    credentials: {
      type: [String],
      default: [],
    },
    locationIds: {
      type: [Schema.Types.ObjectId],
      ref: 'Location',
      default: [],
    },
    defaultSchedule: {
      type: Map,
      of: ProviderDayScheduleSchema,
      default: () => {
        const defaultSchedule = new Map();
        // Default: Mon-Fri 9-5, weekends off
        for (let i = 0; i <= 6; i++) {
          defaultSchedule.set(i.toString(), {
            enabled: i >= 1 && i <= 5, // Mon-Fri enabled
            shifts: i >= 1 && i <= 5 ? [{ start: '09:00', end: '17:00' }] : [],
          });
        }
        return defaultSchedule;
      },
    },
    timezone: {
      type: String,
      trim: true,
    },
    bookingBuffer: {
      type: Number,
      default: 15,
      min: 0,
    },
    maxDailyAppointments: {
      type: Number,
      min: 1,
    },
    serviceIds: {
      type: [Schema.Types.ObjectId],
      ref: 'Service',
      default: [],
    },
    commissionRate: {
      type: Number,
      min: 0,
      max: 1,
    },
    commissionRuleId: {
      type: Schema.Types.ObjectId,
      ref: 'CommissionRule',
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'on_leave'],
      default: 'active',
    },
    startDate: {
      type: Date,
    },
    acceptsNewClients: {
      type: Boolean,
      default: true,
    },
    allowOnlineBooking: {
      type: Boolean,
      default: true,
    },
    customFields: {
      type: Schema.Types.Mixed,
      default: {},
    },
    sortOrder: {
      type: Number,
      default: 0,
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
ServiceProviderSchema.index({ organizationId: 1, userId: 1 }, { unique: true });
ServiceProviderSchema.index({ organizationId: 1, status: 1 });
ServiceProviderSchema.index({ organizationId: 1, locationIds: 1 });
ServiceProviderSchema.index({ organizationId: 1, serviceIds: 1 });
ServiceProviderSchema.index({ organizationId: 1, status: 1, allowOnlineBooking: 1 });

export const ServiceProviderModel = mongoose.model<IServiceProvider>(
  'ServiceProvider',
  ServiceProviderSchema
);
