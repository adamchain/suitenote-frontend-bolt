import mongoose, { Schema, Document, Types } from 'mongoose';

export interface ICustomBookingField {
  key: string;
  label: string;
  type: 'text' | 'textarea' | 'select' | 'checkbox' | 'phone' | 'email';
  required: boolean;
  options?: string[]; // For select type
  placeholder?: string;
}

export interface IBookingSettings extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;

  // Online Booking
  onlineBookingEnabled: boolean;
  requireLogin: boolean;
  allowGuestBooking: boolean;

  // Time constraints
  minAdvanceBooking: number; // Hours before appointment
  maxAdvanceBooking: number; // Days ahead
  bookingTimeSlotInterval: number; // 15, 30, 60 minutes

  // Cancellation Policy
  cancellationPolicy?: string;
  cancellationWindow: number; // Hours before can cancel
  cancellationFeeType: 'none' | 'fixed' | 'percentage' | 'deposit';
  cancellationFeeAmount: number;

  // Deposits
  requireDeposit: boolean;
  defaultDepositType: 'fixed' | 'percentage';
  defaultDepositAmount: number;

  // No-show Policy
  noShowFeeType: 'none' | 'fixed' | 'percentage';
  noShowFeeAmount: number;

  // Reminders
  sendConfirmationEmail: boolean;
  sendConfirmationSms: boolean;
  reminderTimes: number[]; // Minutes before appointment [1440, 120] = 24h and 2h
  reminderChannels: ('email' | 'sms')[];

  // Follow-up
  sendFollowupEmail: boolean;
  followupDelayHours: number;

  // Buffer
  defaultBufferBetweenAppointments: number;

  // Waitlist
  enableWaitlist: boolean;

  // Display
  showPrices: boolean;
  showDuration: boolean;
  showProviderBios: boolean;
  allowProviderSelection: boolean;

  // Booking form
  customFields: ICustomBookingField[];

  // Appearance
  bookingPageTitle?: string;
  bookingPageDescription?: string;
  bookingPageLogoUrl?: string;
  primaryColor?: string;

  createdAt: Date;
  updatedAt: Date;
}

const CustomBookingFieldSchema = new Schema(
  {
    key: {
      type: String,
      required: true,
      trim: true,
    },
    label: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      enum: ['text', 'textarea', 'select', 'checkbox', 'phone', 'email'],
      default: 'text',
    },
    required: {
      type: Boolean,
      default: false,
    },
    options: {
      type: [String],
      default: [],
    },
    placeholder: {
      type: String,
      trim: true,
    },
  },
  { _id: false }
);

const BookingSettingsSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      unique: true,
    },
    onlineBookingEnabled: {
      type: Boolean,
      default: true,
    },
    requireLogin: {
      type: Boolean,
      default: false,
    },
    allowGuestBooking: {
      type: Boolean,
      default: true,
    },
    minAdvanceBooking: {
      type: Number,
      default: 1, // 1 hour
      min: 0,
    },
    maxAdvanceBooking: {
      type: Number,
      default: 60, // 60 days
      min: 1,
    },
    bookingTimeSlotInterval: {
      type: Number,
      default: 30,
      enum: [15, 30, 60],
    },
    cancellationPolicy: {
      type: String,
      trim: true,
    },
    cancellationWindow: {
      type: Number,
      default: 24, // 24 hours
      min: 0,
    },
    cancellationFeeType: {
      type: String,
      enum: ['none', 'fixed', 'percentage', 'deposit'],
      default: 'none',
    },
    cancellationFeeAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    requireDeposit: {
      type: Boolean,
      default: false,
    },
    defaultDepositType: {
      type: String,
      enum: ['fixed', 'percentage'],
      default: 'fixed',
    },
    defaultDepositAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    noShowFeeType: {
      type: String,
      enum: ['none', 'fixed', 'percentage'],
      default: 'none',
    },
    noShowFeeAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    sendConfirmationEmail: {
      type: Boolean,
      default: true,
    },
    sendConfirmationSms: {
      type: Boolean,
      default: false,
    },
    reminderTimes: {
      type: [Number],
      default: [1440, 120], // 24h and 2h before
    },
    reminderChannels: {
      type: [String],
      enum: ['email', 'sms'],
      default: ['email'],
    },
    sendFollowupEmail: {
      type: Boolean,
      default: true,
    },
    followupDelayHours: {
      type: Number,
      default: 24, // 24 hours after appointment
      min: 1,
    },
    defaultBufferBetweenAppointments: {
      type: Number,
      default: 15,
      min: 0,
    },
    enableWaitlist: {
      type: Boolean,
      default: false,
    },
    showPrices: {
      type: Boolean,
      default: true,
    },
    showDuration: {
      type: Boolean,
      default: true,
    },
    showProviderBios: {
      type: Boolean,
      default: true,
    },
    allowProviderSelection: {
      type: Boolean,
      default: true,
    },
    customFields: {
      type: [CustomBookingFieldSchema],
      default: [],
    },
    bookingPageTitle: {
      type: String,
      trim: true,
    },
    bookingPageDescription: {
      type: String,
      trim: true,
    },
    bookingPageLogoUrl: {
      type: String,
      trim: true,
    },
    primaryColor: {
      type: String,
      trim: true,
      default: '#6366f1',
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
BookingSettingsSchema.index({ organizationId: 1 }, { unique: true });

export const BookingSettingsModel = mongoose.model<IBookingSettings>(
  'BookingSettings',
  BookingSettingsSchema
);
