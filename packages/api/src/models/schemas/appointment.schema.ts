import mongoose, { Schema, Document, Types } from 'mongoose';

export interface IAppointmentService {
  serviceId: Types.ObjectId;
  serviceName: string;
  price: number;
  duration: number;
  providerId: Types.ObjectId;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  startTime?: Date;
  endTime?: Date;
}

export interface IReminderSent {
  type: 'confirmation' | '24h_reminder' | '2h_reminder' | 'followup';
  channel: 'email' | 'sms';
  sentAt: Date;
  messageId?: string;
}

export interface IInventoryConsumed {
  inventoryItemId: Types.ObjectId;
  quantity: number;
  unit: string;
  cost: number;
}

export interface IAppointment extends Document {
  _id: Types.ObjectId;
  organizationId: Types.ObjectId;

  // Identifier
  appointmentNumber: string;

  // Links
  eventId?: Types.ObjectId;
  contactId: Types.ObjectId;
  primaryProviderId: Types.ObjectId;
  locationId?: Types.ObjectId;

  // Services booked
  services: IAppointmentService[];

  // Timing
  scheduledStart: Date;
  scheduledEnd: Date;
  actualStart?: Date;
  actualEnd?: Date;

  // Status Flow
  status:
    | 'requested'
    | 'confirmed'
    | 'checked_in'
    | 'in_progress'
    | 'completed'
    | 'cancelled'
    | 'no_show';

  // Booking Details
  bookingSource: 'online' | 'phone' | 'walk_in' | 'internal';
  bookedBy?: Types.ObjectId;
  bookedAt: Date;
  confirmationToken?: string;

  // Customer Preferences
  customerNotes?: string;
  internalNotes?: string;

  // Financial
  subtotal: number;
  discountAmount: number;
  discountReason?: string;
  taxAmount: number;
  totalAmount: number;

  // Deposit
  depositRequired: number;
  depositPaid: number;
  depositPaidAt?: Date;
  depositPaymentId?: Types.ObjectId;

  // Final Payment
  paymentStatus: 'pending' | 'partial' | 'paid' | 'refunded';
  invoiceId?: Types.ObjectId;

  // Cancellation
  cancelledAt?: Date;
  cancelledBy?: Types.ObjectId;
  cancelReason?: string;
  cancellationFee: number;

  // Check-in
  checkedInAt?: Date;
  checkedInBy?: Types.ObjectId;

  // Completion
  completedAt?: Date;
  completedBy?: Types.ObjectId;

  // Reminders tracking
  remindersSent: IReminderSent[];

  // Feedback
  feedbackRequestSentAt?: Date;
  feedbackRating?: number;
  feedbackComment?: string;
  feedbackReceivedAt?: Date;

  // Inventory consumed
  inventoryConsumed: IInventoryConsumed[];

  // Recurring
  isRecurring: boolean;
  recurringScheduleId?: Types.ObjectId;

  // Workflow
  workflowInstanceId?: Types.ObjectId;

  metadata?: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

const AppointmentServiceSchema = new Schema(
  {
    serviceId: {
      type: Schema.Types.ObjectId,
      ref: 'Service',
      required: true,
    },
    serviceName: {
      type: String,
      required: true,
      trim: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    duration: {
      type: Number,
      required: true,
      min: 1,
    },
    providerId: {
      type: Schema.Types.ObjectId,
      ref: 'ServiceProvider',
    },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed', 'cancelled'],
      default: 'pending',
    },
    startTime: {
      type: Date,
    },
    endTime: {
      type: Date,
    },
  },
  { _id: false }
);

const ReminderSentSchema = new Schema(
  {
    type: {
      type: String,
      enum: ['confirmation', '24h_reminder', '2h_reminder', 'followup'],
      required: true,
    },
    channel: {
      type: String,
      enum: ['email', 'sms'],
      required: true,
    },
    sentAt: {
      type: Date,
      required: true,
    },
    messageId: {
      type: String,
    },
  },
  { _id: false }
);

const InventoryConsumedSchema = new Schema(
  {
    inventoryItemId: {
      type: Schema.Types.ObjectId,
      ref: 'InventoryItem',
      required: true,
    },
    quantity: {
      type: Number,
      required: true,
      min: 0,
    },
    unit: {
      type: String,
      required: true,
      trim: true,
    },
    cost: {
      type: Number,
      required: true,
      min: 0,
    },
  },
  { _id: false }
);

const AppointmentSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    appointmentNumber: {
      type: String,
      required: true,
      trim: true,
    },
    eventId: {
      type: Schema.Types.ObjectId,
      ref: 'Event',
    },
    contactId: {
      type: Schema.Types.ObjectId,
      ref: 'Contact',
      required: true,
    },
    primaryProviderId: {
      type: Schema.Types.ObjectId,
      ref: 'ServiceProvider',
    },
    locationId: {
      type: Schema.Types.ObjectId,
      ref: 'Location',
    },
    services: {
      type: [AppointmentServiceSchema],
      required: true,
      validate: [(v: IAppointmentService[]) => v.length > 0, 'At least one service is required'],
    },
    scheduledStart: {
      type: Date,
      required: true,
    },
    scheduledEnd: {
      type: Date,
      required: true,
    },
    actualStart: {
      type: Date,
    },
    actualEnd: {
      type: Date,
    },
    status: {
      type: String,
      enum: ['requested', 'confirmed', 'checked_in', 'in_progress', 'completed', 'cancelled', 'no_show'],
      default: 'requested',
    },
    bookingSource: {
      type: String,
      enum: ['online', 'phone', 'walk_in', 'internal'],
      default: 'internal',
    },
    bookedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    bookedAt: {
      type: Date,
      default: Date.now,
    },
    confirmationToken: {
      type: String,
      trim: true,
    },
    customerNotes: {
      type: String,
      trim: true,
    },
    internalNotes: {
      type: String,
      trim: true,
    },
    subtotal: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    discountAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    discountReason: {
      type: String,
      trim: true,
    },
    taxAmount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalAmount: {
      type: Number,
      required: true,
      default: 0,
      min: 0,
    },
    depositRequired: {
      type: Number,
      default: 0,
      min: 0,
    },
    depositPaid: {
      type: Number,
      default: 0,
      min: 0,
    },
    depositPaidAt: {
      type: Date,
    },
    depositPaymentId: {
      type: Schema.Types.ObjectId,
      ref: 'Payment',
    },
    paymentStatus: {
      type: String,
      enum: ['pending', 'partial', 'paid', 'refunded'],
      default: 'pending',
    },
    invoiceId: {
      type: Schema.Types.ObjectId,
      ref: 'Invoice',
    },
    cancelledAt: {
      type: Date,
    },
    cancelledBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    cancelReason: {
      type: String,
      trim: true,
    },
    cancellationFee: {
      type: Number,
      default: 0,
      min: 0,
    },
    checkedInAt: {
      type: Date,
    },
    checkedInBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    completedAt: {
      type: Date,
    },
    completedBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
    },
    remindersSent: {
      type: [ReminderSentSchema],
      default: [],
    },
    feedbackRequestSentAt: {
      type: Date,
    },
    feedbackRating: {
      type: Number,
      min: 1,
      max: 5,
    },
    feedbackComment: {
      type: String,
      trim: true,
    },
    feedbackReceivedAt: {
      type: Date,
    },
    inventoryConsumed: {
      type: [InventoryConsumedSchema],
      default: [],
    },
    isRecurring: {
      type: Boolean,
      default: false,
    },
    recurringScheduleId: {
      type: Schema.Types.ObjectId,
      ref: 'RecurringSchedule',
    },
    workflowInstanceId: {
      type: Schema.Types.ObjectId,
      ref: 'WorkflowInstance',
    },
    metadata: {
      type: Schema.Types.Mixed,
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
        return ret;
      },
    },
  }
);

// Indexes
AppointmentSchema.index({ organizationId: 1, appointmentNumber: 1 }, { unique: true });
AppointmentSchema.index({ organizationId: 1, contactId: 1 });
AppointmentSchema.index({ organizationId: 1, primaryProviderId: 1 });
AppointmentSchema.index({ organizationId: 1, scheduledStart: 1 });
AppointmentSchema.index({ organizationId: 1, status: 1 });
AppointmentSchema.index({ organizationId: 1, locationId: 1, scheduledStart: 1 });
AppointmentSchema.index({ organizationId: 1, primaryProviderId: 1, scheduledStart: 1, status: 1 });
AppointmentSchema.index({ confirmationToken: 1 }, { sparse: true });
AppointmentSchema.index({ organizationId: 1, scheduledStart: 1, status: 1 }); // For reminder queries

// Virtual for duration calculation
AppointmentSchema.virtual('durationMinutes').get(function () {
  if (this.scheduledStart && this.scheduledEnd) {
    return Math.round((this.scheduledEnd.getTime() - this.scheduledStart.getTime()) / 60000);
  }
  return 0;
});

export const AppointmentModel = mongoose.model<IAppointment>('Appointment', AppointmentSchema);
