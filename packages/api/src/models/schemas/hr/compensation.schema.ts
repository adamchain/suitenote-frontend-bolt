import mongoose, { Schema, Document } from 'mongoose';
import type { HRCompensationPlan, HRBenefitPlan, HRBenefitEnrollment } from '@standard/shared';

// ============ Compensation Plan ============
export interface HRCompensationPlanDocument extends Omit<HRCompensationPlan, '_id'>, Document {}

const HRCompensationPlanSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Employee
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },

    // Effective Period
    effectiveDate: { type: Date, required: true },
    endDate: { type: Date },

    // Base Compensation
    baseSalary: { type: Number, required: true }, // Annual salary in cents
    currency: { type: String, default: 'USD' },
    payFrequency: {
      type: String,
      enum: ['weekly', 'bi_weekly', 'semi_monthly', 'monthly'],
      default: 'bi_weekly'
    },
    payType: { type: String, enum: ['salary', 'hourly'], default: 'salary' },
    hourlyRate: { type: Number }, // For hourly employees

    // Compensation Grade
    compensationGrade: { type: String },
    compensationStep: { type: Number },
    compaRatio: { type: Number }, // Position in salary range

    // Bonus
    bonusEligible: { type: Boolean, default: false },
    bonusTargetPercent: { type: Number }, // Target as % of base
    bonusMaxPercent: { type: Number },
    bonusPlanName: { type: String },

    // Equity
    equityEligible: { type: Boolean, default: false },
    equityGrants: [{
      type: { type: String, enum: ['stock_option', 'rsu', 'espp'] },
      grantDate: { type: Date },
      vestingStartDate: { type: Date },
      vestingSchedule: { type: String }, // e.g., '4 years with 1 year cliff'
      totalShares: { type: Number },
      vestedShares: { type: Number, default: 0 },
      strikePrice: { type: Number }, // For options
      status: { type: String, enum: ['pending', 'active', 'fully_vested', 'cancelled', 'exercised'] },
    }],

    // Change Reason
    changeReason: {
      type: String,
      enum: [
        'hire',
        'promotion',
        'merit_increase',
        'market_adjustment',
        'transfer',
        'demotion',
        'correction',
        'annual_review',
        'equity_refresh'
      ]
    },
    changeNotes: { type: String },
    previousSalary: { type: Number },
    percentChange: { type: Number },

    // Approval
    approvalStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'approved'
    },
    approvedById: { type: Schema.Types.ObjectId, ref: 'Employee' },
    approvedAt: { type: Date },

    // Status
    status: {
      type: String,
      enum: ['active', 'future', 'expired'],
      default: 'active'
    },

    // Created By
    createdById: { type: Schema.Types.ObjectId, ref: 'Employee' },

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

HRCompensationPlanSchema.index({ organizationId: 1 });
HRCompensationPlanSchema.index({ organizationId: 1, employeeId: 1 });
HRCompensationPlanSchema.index({ organizationId: 1, effectiveDate: -1 });
HRCompensationPlanSchema.index({ employeeId: 1, effectiveDate: -1 });
HRCompensationPlanSchema.index({ organizationId: 1, status: 1 });

export const HRCompensationPlanModel = mongoose.model<HRCompensationPlanDocument>('HRCompensationPlan', HRCompensationPlanSchema);


// ============ Benefit Plan ============
export interface HRBenefitPlanDocument extends Omit<HRBenefitPlan, '_id'>, Document {}

const HRBenefitPlanSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Plan Details
    name: { type: String, required: true, trim: true },
    code: { type: String, trim: true },
    description: { type: String },
    type: {
      type: String,
      enum: [
        'medical',
        'dental',
        'vision',
        'life_insurance',
        'disability',
        'retirement_401k',
        'hsa',
        'fsa',
        'commuter',
        'wellness',
        'other'
      ],
      required: true
    },
    category: { type: String }, // Additional categorization

    // Provider
    provider: { type: String },
    providerPlanId: { type: String },
    providerContact: { type: String },
    providerPhone: { type: String },
    providerWebsite: { type: String },

    // Coverage Options
    coverageOptions: [{
      name: { type: String }, // e.g., 'Employee Only', 'Employee + Spouse'
      code: { type: String },
      coverageType: {
        type: String,
        enum: ['employee_only', 'employee_spouse', 'employee_children', 'family']
      },
      employeeCost: { type: Number }, // Per pay period in cents
      employerCost: { type: Number },
      annualDeductible: { type: Number },
      outOfPocketMax: { type: Number },
      coinsurance: { type: Number }, // Percentage
      details: { type: Schema.Types.Mixed },
    }],

    // Eligibility
    eligibility: {
      waitingPeriodDays: { type: Number, default: 0 },
      minHoursPerWeek: { type: Number },
      employmentTypes: [{
        type: String,
        enum: ['full_time', 'part_time', 'contractor', 'intern', 'temporary']
      }],
      jobLevels: [{ type: String }],
      departments: [{ type: Schema.Types.ObjectId, ref: 'HRDepartment' }],
    },

    // Plan Period
    planYear: { type: Number },
    effectiveDate: { type: Date },
    terminationDate: { type: Date },
    openEnrollmentStart: { type: Date },
    openEnrollmentEnd: { type: Date },

    // Contribution Limits (for HSA, FSA, 401k)
    contributionLimits: {
      employeeAnnualMax: { type: Number },
      employerMatchPercent: { type: Number },
      employerMatchMaxPercent: { type: Number }, // % of salary
      catchUpAllowed: { type: Boolean },
      catchUpAmount: { type: Number },
      catchUpAge: { type: Number, default: 50 },
    },

    // Status
    isActive: { type: Boolean, default: true },

    // Documents
    summaryPlanDescriptionUrl: { type: String },
    benefitsGuideUrl: { type: String },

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

HRBenefitPlanSchema.index({ organizationId: 1 });
HRBenefitPlanSchema.index({ organizationId: 1, type: 1 });
HRBenefitPlanSchema.index({ organizationId: 1, isActive: 1 });
HRBenefitPlanSchema.index({ organizationId: 1, planYear: 1 });

export const HRBenefitPlanModel = mongoose.model<HRBenefitPlanDocument>('HRBenefitPlan', HRBenefitPlanSchema);


// ============ Benefit Enrollment ============
export interface HRBenefitEnrollmentDocument extends Omit<HRBenefitEnrollment, '_id'>, Document {}

const HRBenefitEnrollmentSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Employee
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },

    // Plan
    benefitPlanId: { type: Schema.Types.ObjectId, ref: 'HRBenefitPlan', required: true },
    coverageOptionCode: { type: String }, // Selected coverage option

    // Enrollment Period
    effectiveDate: { type: Date, required: true },
    terminationDate: { type: Date },
    enrollmentDate: { type: Date, default: Date.now },

    // Enrollment Type
    enrollmentType: {
      type: String,
      enum: ['new_hire', 'open_enrollment', 'qualifying_life_event', 'late_enrollment'],
      default: 'new_hire'
    },
    qualifyingEvent: {
      type: { type: String }, // e.g., 'marriage', 'birth', 'loss_of_coverage'
      eventDate: { type: Date },
      documentation: { type: String },
    },

    // Dependents (for family plans)
    dependents: [{
      firstName: { type: String },
      lastName: { type: String },
      relationship: { type: String, enum: ['spouse', 'domestic_partner', 'child', 'other'] },
      dateOfBirth: { type: Date },
      ssn: { type: String }, // Should be encrypted
      effectiveDate: { type: Date },
      terminationDate: { type: Date },
    }],

    // Costs
    employeeCostPerPeriod: { type: Number },
    employerCostPerPeriod: { type: Number },

    // Contributions (for 401k, HSA, FSA)
    contribution: {
      amount: { type: Number }, // Per pay period
      percentage: { type: Number }, // % of salary
      annualAmount: { type: Number },
      employerMatch: { type: Number },
      catchUpAmount: { type: Number },
    },

    // Status
    status: {
      type: String,
      enum: ['pending', 'active', 'terminated', 'waived', 'declined'],
      default: 'pending'
    },
    waivedReason: { type: String },

    // Beneficiaries (for life insurance, 401k)
    beneficiaries: [{
      firstName: { type: String },
      lastName: { type: String },
      relationship: { type: String },
      percentage: { type: Number },
      isPrimary: { type: Boolean },
      contingent: { type: Boolean },
      dateOfBirth: { type: Date },
      address: { type: Schema.Types.Mixed },
    }],

    // Elections evidence
    electionFormFileId: { type: Schema.Types.ObjectId, ref: 'File' },
    acknowledgedAt: { type: Date },
    signatureUrl: { type: String },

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
        // Hide sensitive dependent info
        if (ret.dependents) {
          ret.dependents = ret.dependents.map((d: any) => {
            const { ssn, ...rest } = d;
            return rest;
          });
        }
        return ret;
      },
    },
  }
);

HRBenefitEnrollmentSchema.index({ organizationId: 1 });
HRBenefitEnrollmentSchema.index({ organizationId: 1, employeeId: 1 });
HRBenefitEnrollmentSchema.index({ organizationId: 1, benefitPlanId: 1 });
HRBenefitEnrollmentSchema.index({ organizationId: 1, status: 1 });
HRBenefitEnrollmentSchema.index({ employeeId: 1, benefitPlanId: 1, effectiveDate: -1 });

export const HRBenefitEnrollmentModel = mongoose.model<HRBenefitEnrollmentDocument>('HRBenefitEnrollment', HRBenefitEnrollmentSchema);
