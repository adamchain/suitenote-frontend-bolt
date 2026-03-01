import mongoose, { Schema, Document, Types } from 'mongoose';
import type { HRTimeEntry, HRTimeOffRequest, HRTimeOffPolicy } from '@standard/shared';

// ============ Time Entry ============
export interface HRTimeEntryDocument extends Document {
  organizationId: Types.ObjectId;
  employeeId: Types.ObjectId;
  date: Date;
  clockIn?: Date;
  clockOut?: Date;
  regularHours?: number;
  overtimeHours?: number;
  doubleTimeHours?: number;
  breakMinutes?: number;
  totalHours?: number;
  entryType?: string;
  projectId?: Types.ObjectId;
  projectName?: string;
  taskDescription?: string;
  billable?: boolean;
  billingRate?: number;
  locationId?: Types.ObjectId;
  isRemote?: boolean;
  clockInLocation?: { latitude?: number; longitude?: number; address?: string };
  clockOutLocation?: { latitude?: number; longitude?: number; address?: string };
  source?: string;
  status?: string;
  submittedAt?: Date;
  approvedAt?: Date;
  approvedById?: Types.ObjectId;
  rejectedAt?: Date;
  rejectedById?: Types.ObjectId;
  rejectionReason?: string;
  isModified?: boolean;
  originalClockIn?: Date;
  originalClockOut?: Date;
  modifiedById?: Types.ObjectId;
  modificationReason?: string;
  notes?: string;
  payrollRunId?: Types.ObjectId;
  processedAt?: Date;
  customFields?: Record<string, unknown>;
}

const HRTimeEntrySchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Employee
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },

    // Time
    date: { type: Date, required: true },
    clockIn: { type: Date },
    clockOut: { type: Date },

    // Hours
    regularHours: { type: Number, default: 0 },
    overtimeHours: { type: Number, default: 0 },
    doubleTimeHours: { type: Number, default: 0 },
    breakMinutes: { type: Number, default: 0 },
    totalHours: { type: Number, default: 0 },

    // Type
    entryType: {
      type: String,
      enum: ['work', 'pto', 'sick', 'holiday', 'bereavement', 'jury_duty', 'training', 'other'],
      default: 'work'
    },

    // Project/Task Tracking
    projectId: { type: Schema.Types.ObjectId, ref: 'Task' },
    projectName: { type: String },
    taskDescription: { type: String },
    billable: { type: Boolean, default: true },
    billingRate: { type: Number }, // In cents

    // Location
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    isRemote: { type: Boolean, default: false },

    // Geo-tracking (optional)
    clockInLocation: {
      latitude: { type: Number },
      longitude: { type: Number },
      address: { type: String },
    },
    clockOutLocation: {
      latitude: { type: Number },
      longitude: { type: Number },
      address: { type: String },
    },

    // Source
    source: {
      type: String,
      enum: ['manual', 'clock', 'mobile', 'import', 'calendar', 'automatic'],
      default: 'manual'
    },

    // Status
    status: {
      type: String,
      enum: ['pending', 'submitted', 'approved', 'rejected', 'processed'],
      default: 'pending'
    },

    // Approval
    submittedAt: { type: Date },
    approvedAt: { type: Date },
    approvedById: { type: Schema.Types.ObjectId, ref: 'Employee' },
    rejectedAt: { type: Date },
    rejectedById: { type: Schema.Types.ObjectId, ref: 'Employee' },
    rejectionReason: { type: String },

    // Modifications
    isModified: { type: Boolean, default: false },
    originalClockIn: { type: Date },
    originalClockOut: { type: Date },
    modifiedById: { type: Schema.Types.ObjectId, ref: 'Employee' },
    modificationReason: { type: String },

    // Notes
    notes: { type: String },

    // Payroll
    payrollRunId: { type: Schema.Types.ObjectId, ref: 'HRPayrollRun' },
    processedAt: { type: Date },

    // Custom fields
    customFields: { type: Schema.Types.Mixed, default: {} },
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

HRTimeEntrySchema.index({ organizationId: 1 });
HRTimeEntrySchema.index({ organizationId: 1, employeeId: 1 });
HRTimeEntrySchema.index({ organizationId: 1, date: -1 });
HRTimeEntrySchema.index({ organizationId: 1, status: 1 });
HRTimeEntrySchema.index({ employeeId: 1, date: -1 });
HRTimeEntrySchema.index({ organizationId: 1, payrollRunId: 1 });

export const HRTimeEntryModel = mongoose.model<HRTimeEntryDocument>('HRTimeEntry', HRTimeEntrySchema);


// ============ Time Off Policy ============
export interface HRTimeOffPolicyDocument extends Omit<HRTimeOffPolicy, '_id'>, Document {}

const HRTimeOffPolicySchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Policy Details
    name: { type: String, required: true, trim: true },
    code: { type: String, trim: true },
    description: { type: String },
    type: {
      type: String,
      enum: ['vacation', 'sick', 'personal', 'bereavement', 'jury_duty', 'parental', 'military', 'sabbatical', 'unpaid', 'other'],
      required: true
    },

    // Accrual
    accrualType: {
      type: String,
      enum: ['none', 'annual', 'monthly', 'bi_weekly', 'per_pay_period', 'hourly'],
      default: 'annual'
    },
    accrualRate: { type: Number }, // Hours per period
    accrualStartDate: { type: String, enum: ['hire_date', 'calendar_year', 'anniversary'] },
    accrualCap: { type: Number }, // Maximum hours that can be accrued

    // Annual Allowance
    annualAllowance: { type: Number }, // Total hours per year
    allowanceByTenure: [{
      minYears: { type: Number },
      maxYears: { type: Number },
      annualHours: { type: Number },
    }],

    // Carryover
    carryoverType: {
      type: String,
      enum: ['none', 'all', 'limited', 'use_it_or_lose_it'],
      default: 'none'
    },
    carryoverLimit: { type: Number }, // Max hours to carry over
    carryoverExpirationDays: { type: Number }, // Days until carryover expires

    // Waiting Period
    waitingPeriodDays: { type: Number, default: 0 },
    probationaryPeriodDays: { type: Number, default: 0 },

    // Request Rules
    minNoticeRequired: { type: Number }, // Hours notice required
    maxConsecutiveDays: { type: Number },
    minRequestIncrement: { type: Number, default: 1 }, // Hours
    allowNegativeBalance: { type: Boolean, default: false },
    maxNegativeBalance: { type: Number },

    // Approval
    requiresApproval: { type: Boolean, default: true },
    approverType: {
      type: String,
      enum: ['manager', 'hr', 'specific_user', 'department_head'],
      default: 'manager'
    },
    approverIds: [{ type: Schema.Types.ObjectId, ref: 'Employee' }],
    autoApproveThreshold: { type: Number }, // Auto-approve if <= this many hours

    // Payout
    paidOut: { type: Boolean, default: true }, // Whether time is paid
    payoutOnTermination: { type: Boolean, default: false },
    payoutCap: { type: Number }, // Max hours paid out on termination

    // Eligibility
    eligibility: {
      employmentTypes: [{
        type: String,
        enum: ['full_time', 'part_time', 'contractor', 'intern', 'temporary']
      }],
      minHoursPerWeek: { type: Number },
      departments: [{ type: Schema.Types.ObjectId, ref: 'HRDepartment' }],
      jobLevels: [{ type: String }],
    },

    // Holidays
    excludeHolidays: { type: Boolean, default: true },
    holidayCalendarId: { type: Schema.Types.ObjectId, ref: 'HRHolidayCalendar' },

    // Status
    isActive: { type: Boolean, default: true },
    effectiveDate: { type: Date },
    expirationDate: { type: Date },

    // Display
    color: { type: String, default: '#3B82F6' },
    icon: { type: String },
    sortOrder: { type: Number, default: 0 },

    // Custom fields
    customFields: { type: Schema.Types.Mixed, default: {} },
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

HRTimeOffPolicySchema.index({ organizationId: 1 });
HRTimeOffPolicySchema.index({ organizationId: 1, type: 1 });
HRTimeOffPolicySchema.index({ organizationId: 1, isActive: 1 });

export const HRTimeOffPolicyModel = mongoose.model<HRTimeOffPolicyDocument>('HRTimeOffPolicy', HRTimeOffPolicySchema);


// ============ Time Off Request ============
export interface HRTimeOffRequestDocument extends Omit<HRTimeOffRequest, '_id'>, Document {}

const HRTimeOffRequestSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Employee
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },

    // Policy
    timeOffPolicyId: { type: Schema.Types.ObjectId, ref: 'HRTimeOffPolicy', required: true },

    // Request Details
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    startTime: { type: String }, // For partial day requests
    endTime: { type: String },
    totalHours: { type: Number, required: true },
    totalDays: { type: Number },

    // Status
    status: {
      type: String,
      enum: ['draft', 'pending', 'approved', 'rejected', 'cancelled', 'withdrawn'],
      default: 'pending'
    },

    // Approval
    submittedAt: { type: Date },
    approvedAt: { type: Date },
    approvedById: { type: Schema.Types.ObjectId, ref: 'Employee' },
    rejectedAt: { type: Date },
    rejectedById: { type: Schema.Types.ObjectId, ref: 'Employee' },
    rejectionReason: { type: String },

    // Approval Chain (for multi-level approval)
    approvalChain: [{
      approverId: { type: Schema.Types.ObjectId, ref: 'Employee' },
      approverName: { type: String },
      level: { type: Number },
      status: { type: String, enum: ['pending', 'approved', 'rejected'] },
      respondedAt: { type: Date },
      comments: { type: String },
    }],

    // Notes
    reason: { type: String },
    employeeNotes: { type: String },
    managerNotes: { type: String },

    // Coverage
    coveringEmployeeId: { type: Schema.Types.ObjectId, ref: 'Employee' },

    // Balance Impact
    balanceBefore: { type: Number },
    balanceAfter: { type: Number },

    // Attachments (e.g., doctor's note for sick leave)
    attachmentFileIds: [{ type: Schema.Types.ObjectId, ref: 'File' }],

    // Calendar
    addedToCalendar: { type: Boolean, default: false },
    calendarEventId: { type: Schema.Types.ObjectId, ref: 'Event' },

    // Cancellation
    cancelledAt: { type: Date },
    cancellationReason: { type: String },

    // Custom fields
    customFields: { type: Schema.Types.Mixed, default: {} },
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

HRTimeOffRequestSchema.index({ organizationId: 1 });
HRTimeOffRequestSchema.index({ organizationId: 1, employeeId: 1 });
HRTimeOffRequestSchema.index({ organizationId: 1, status: 1 });
HRTimeOffRequestSchema.index({ organizationId: 1, startDate: 1 });
HRTimeOffRequestSchema.index({ employeeId: 1, startDate: 1 });
HRTimeOffRequestSchema.index({ organizationId: 1, timeOffPolicyId: 1 });

export const HRTimeOffRequestModel = mongoose.model<HRTimeOffRequestDocument>('HRTimeOffRequest', HRTimeOffRequestSchema);


// ============ Time Off Balance ============
export interface HRTimeOffBalanceDocument extends Document {
  organizationId: mongoose.Types.ObjectId;
  employeeId: mongoose.Types.ObjectId;
  timeOffPolicyId: mongoose.Types.ObjectId;
  year: number;
  entitlement: number;
  annualAllowance: number;
  accrued: number;
  used: number;
  pending: number;
  carryover: number;
  adjustment: number;
  balance: number;
  lastAccrualDate: Date;
  lastUpdated: Date;
  adjustmentHistory?: Array<{
    amount?: number;
    reason?: string;
    adjustedById?: mongoose.Types.ObjectId;
    adjustedAt?: Date;
  }>;
}

const HRTimeOffBalanceSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },
    timeOffPolicyId: { type: Schema.Types.ObjectId, ref: 'HRTimeOffPolicy', required: true },
    year: { type: Number, required: true },

    // Hours
    annualAllowance: { type: Number, default: 0 },
    accrued: { type: Number, default: 0 },
    used: { type: Number, default: 0 },
    pending: { type: Number, default: 0 }, // Approved but not yet taken
    carryover: { type: Number, default: 0 },
    adjustment: { type: Number, default: 0 }, // Manual adjustments
    balance: { type: Number, default: 0 }, // Calculated available balance

    // Tracking
    lastAccrualDate: { type: Date },
    lastUpdated: { type: Date, default: Date.now },

    // History
    adjustmentHistory: [{
      amount: { type: Number },
      reason: { type: String },
      adjustedById: { type: Schema.Types.ObjectId, ref: 'Employee' },
      adjustedAt: { type: Date, default: Date.now },
    }],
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

HRTimeOffBalanceSchema.index({ organizationId: 1 });
HRTimeOffBalanceSchema.index({ organizationId: 1, employeeId: 1, year: 1 });
HRTimeOffBalanceSchema.index({ employeeId: 1, timeOffPolicyId: 1, year: 1 }, { unique: true });

export const HRTimeOffBalanceModel = mongoose.model<HRTimeOffBalanceDocument>('HRTimeOffBalance', HRTimeOffBalanceSchema);
