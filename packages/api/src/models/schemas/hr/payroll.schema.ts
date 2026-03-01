import mongoose, { Schema, Document, Types } from 'mongoose';
import type { HRPayrollRun, HRPayrollEntry } from '@standard/shared';

// ============ Payroll Run ============
export interface HRPayrollRunDocument extends Document {
  organizationId: Types.ObjectId;
  payPeriodStart: Date;
  payPeriodEnd: Date;
  payDate: Date;
  runNumber: string;
  payrollType?: string;
  payFrequency: string;
  status?: string;
  totals?: HRPayrollRun['totals'];
  employeeCount?: number;
  entriesProcessed?: number;
  entriesWithErrors?: number;
  calculatedAt?: Date;
  calculatedById?: Types.ObjectId;
  approvedAt?: Date;
  approvedById?: Types.ObjectId;
  processedAt?: Date;
  completedAt?: Date;
  validationErrors?: Array<{
    employeeId?: Types.ObjectId;
    errorCode?: string;
    message?: string;
    field?: string;
  }>;
  notes?: string;
  country?: string;
  taxJurisdiction?: string;
  customFields?: Record<string, unknown>;
}

const HRPayrollRunSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Run Details
    payPeriodStart: { type: Date, required: true },
    payPeriodEnd: { type: Date, required: true },
    payDate: { type: Date, required: true },
    runNumber: { type: String, required: true },

    // Type
    payrollType: {
      type: String,
      enum: ['regular', 'off_cycle', 'bonus', 'commission', 'termination', 'adjustment'],
      default: 'regular'
    },
    payFrequency: {
      type: String,
      enum: ['weekly', 'bi_weekly', 'semi_monthly', 'monthly'],
      required: true
    },

    // Status
    status: {
      type: String,
      enum: ['draft', 'calculating', 'pending_approval', 'approved', 'processing', 'completed', 'cancelled'],
      default: 'draft'
    },

    // Totals
    totals: {
      grossPay: { type: Number, default: 0 },
      netPay: { type: Number, default: 0 },
      federalTax: { type: Number, default: 0 },
      stateTax: { type: Number, default: 0 },
      localTax: { type: Number, default: 0 },
      socialSecurity: { type: Number, default: 0 },
      medicare: { type: Number, default: 0 },
      totalDeductions: { type: Number, default: 0 },
      employerTaxes: { type: Number, default: 0 },
      employerContributions: { type: Number, default: 0 },
      totalEmployerCost: { type: Number, default: 0 },
    },

    // Employee Count
    employeeCount: { type: Number, default: 0 },
    entriesProcessed: { type: Number, default: 0 },
    entriesWithErrors: { type: Number, default: 0 },

    // Processing
    calculatedAt: { type: Date },
    calculatedById: { type: Schema.Types.ObjectId, ref: 'Employee' },
    approvedAt: { type: Date },
    approvedById: { type: Schema.Types.ObjectId, ref: 'Employee' },
    processedAt: { type: Date },
    completedAt: { type: Date },

    // Validation Errors
    validationErrors: [{
      employeeId: { type: Schema.Types.ObjectId, ref: 'Employee' },
      errorCode: { type: String },
      message: { type: String },
      field: { type: String },
    }],

    // Notes
    notes: { type: String },

    // Country-specific settings
    country: { type: String, default: 'US' },
    taxJurisdiction: { type: String },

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

HRPayrollRunSchema.index({ organizationId: 1 });
HRPayrollRunSchema.index({ organizationId: 1, payPeriodEnd: -1 });
HRPayrollRunSchema.index({ organizationId: 1, status: 1 });
HRPayrollRunSchema.index({ organizationId: 1, runNumber: 1 }, { unique: true });

// Virtual for payroll entries
HRPayrollRunSchema.virtual('entries', {
  ref: 'HRPayrollEntry',
  localField: '_id',
  foreignField: 'payrollRunId',
});

export const HRPayrollRunModel = mongoose.model<HRPayrollRunDocument>('HRPayrollRun', HRPayrollRunSchema);


// ============ Payroll Entry ============
export interface HRPayrollEntryDocument extends Document {
  organizationId: Types.ObjectId;
  payrollRunId: Types.ObjectId;
  employeeId: Types.ObjectId;
  status?: string;
  hoursWorked?: HRPayrollEntry['hoursWorked'];
  earnings?: HRPayrollEntry['earnings'];
  grossPay?: number;
  netPay?: number;
  taxes?: HRPayrollEntry['taxes'];
  preTaxDeductions?: HRPayrollEntry['preTaxDeductions'];
  postTaxDeductions?: HRPayrollEntry['postTaxDeductions'];
  employerContributions?: HRPayrollEntry['employerContributions'];
  employerTaxes?: HRPayrollEntry['employerTaxes'];
  ytd?: HRPayrollEntry['ytd'];
  directDeposits?: HRPayrollEntry['directDeposits'];
  checkAmount?: number;
  paymentMethod?: string;
  paymentReference?: string;
  hasErrors?: boolean;
  validationErrors?: Array<{
    code?: string;
    message?: string;
    field?: string;
  }>;
  notes?: string;
  customFields?: Record<string, unknown>;
}

const HRPayrollEntrySchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Links
    payrollRunId: { type: Schema.Types.ObjectId, ref: 'HRPayrollRun', required: true },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },

    // Status
    status: {
      type: String,
      enum: ['pending', 'calculated', 'approved', 'processed', 'paid', 'cancelled', 'error'],
      default: 'pending'
    },

    // Hours
    hoursWorked: {
      regular: { type: Number, default: 0 },
      overtime: { type: Number, default: 0 },
      doubleTime: { type: Number, default: 0 },
      holiday: { type: Number, default: 0 },
      pto: { type: Number, default: 0 },
      sick: { type: Number, default: 0 },
      other: { type: Number, default: 0 },
    },

    // Earnings
    earnings: [{
      type: {
        type: String,
        enum: [
          'regular',
          'overtime',
          'double_time',
          'holiday',
          'pto',
          'sick',
          'bonus',
          'commission',
          'reimbursement',
          'severance',
          'tip',
          'other'
        ]
      },
      description: { type: String },
      hours: { type: Number },
      rate: { type: Number }, // In cents
      amount: { type: Number }, // In cents
      isTaxable: { type: Boolean, default: true },
    }],

    // Totals
    grossPay: { type: Number, default: 0 },
    netPay: { type: Number, default: 0 },

    // Taxes
    taxes: {
      federalIncome: { type: Number, default: 0 },
      stateIncome: { type: Number, default: 0 },
      localIncome: { type: Number, default: 0 },
      socialSecurity: { type: Number, default: 0 },
      medicare: { type: Number, default: 0 },
      additionalMedicare: { type: Number, default: 0 },
      futa: { type: Number, default: 0 }, // Federal unemployment
      suta: { type: Number, default: 0 }, // State unemployment
    },

    // Pre-tax Deductions
    preTaxDeductions: [{
      type: {
        type: String,
        enum: [
          'retirement_401k',
          'traditional_ira',
          'hsa',
          'fsa_medical',
          'fsa_dependent',
          'medical_premium',
          'dental_premium',
          'vision_premium',
          'commuter',
          'other'
        ]
      },
      description: { type: String },
      amount: { type: Number },
      planId: { type: Schema.Types.ObjectId, ref: 'HRBenefitPlan' },
    }],

    // Post-tax Deductions
    postTaxDeductions: [{
      type: {
        type: String,
        enum: [
          'roth_401k',
          'roth_ira',
          'after_tax_contribution',
          'garnishment',
          'child_support',
          'loan_repayment',
          'union_dues',
          'charitable',
          'other'
        ]
      },
      description: { type: String },
      amount: { type: Number },
      caseNumber: { type: String }, // For garnishments
    }],

    // Employer Contributions
    employerContributions: [{
      type: {
        type: String,
        enum: [
          'retirement_match',
          'medical_contribution',
          'hsa_contribution',
          'life_insurance',
          'disability_insurance',
          'other'
        ]
      },
      description: { type: String },
      amount: { type: Number },
    }],

    // Employer Taxes
    employerTaxes: {
      socialSecurity: { type: Number, default: 0 },
      medicare: { type: Number, default: 0 },
      futa: { type: Number, default: 0 },
      suta: { type: Number, default: 0 },
    },

    // YTD Totals (for reference)
    ytd: {
      grossPay: { type: Number },
      federalTax: { type: Number },
      stateTax: { type: Number },
      socialSecurity: { type: Number },
      medicare: { type: Number },
      retirement401k: { type: Number },
    },

    // Direct Deposit
    directDeposits: [{
      bankName: { type: String },
      accountType: { type: String, enum: ['checking', 'savings'] },
      accountLast4: { type: String },
      amount: { type: Number },
      percentage: { type: Number },
      isPrimary: { type: Boolean },
    }],
    checkAmount: { type: Number }, // If any amount paid by check

    // Payment
    paymentMethod: {
      type: String,
      enum: ['direct_deposit', 'check', 'cash', 'wire'],
      default: 'direct_deposit'
    },
    paymentReference: { type: String }, // Check number or transaction ID

    // Validation Errors
    hasErrors: { type: Boolean, default: false },
    validationErrors: [{
      code: { type: String },
      message: { type: String },
      field: { type: String },
    }],

    // Notes
    notes: { type: String },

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

HRPayrollEntrySchema.index({ organizationId: 1 });
HRPayrollEntrySchema.index({ organizationId: 1, payrollRunId: 1 });
HRPayrollEntrySchema.index({ organizationId: 1, employeeId: 1 });
HRPayrollEntrySchema.index({ payrollRunId: 1, employeeId: 1 }, { unique: true });
HRPayrollEntrySchema.index({ organizationId: 1, status: 1 });

export const HRPayrollEntryModel = mongoose.model<HRPayrollEntryDocument>('HRPayrollEntry', HRPayrollEntrySchema);
