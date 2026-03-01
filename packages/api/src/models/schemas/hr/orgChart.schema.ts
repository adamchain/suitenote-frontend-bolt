import mongoose, { Schema, Document } from 'mongoose';
import type { HRReviewCycle, HRCompetency, HRHolidayCalendar, HRSuccessionPlan } from '@standard/shared';

// ============ Review Cycle ============
export interface HRReviewCycleDocument extends Omit<HRReviewCycle, '_id'>, Document {}

const HRReviewCycleSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Cycle Details
    name: { type: String, required: true, trim: true },
    description: { type: String },
    type: {
      type: String,
      enum: ['annual', 'semi_annual', 'quarterly', 'probation', 'project', 'custom'],
      default: 'annual'
    },

    // Period
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },

    // Phases
    phases: [{
      name: { type: String },
      type: { type: String, enum: ['goal_setting', 'self_review', 'manager_review', 'peer_feedback', 'calibration', 'acknowledgment'] },
      startDate: { type: Date },
      endDate: { type: Date },
      isActive: { type: Boolean },
      completionPercent: { type: Number },
    }],

    // Settings
    settings: {
      includeSelfReview: { type: Boolean, default: true },
      includeManagerReview: { type: Boolean, default: true },
      includePeerFeedback: { type: Boolean, default: false },
      peerFeedbackCount: { type: Number, default: 3 },
      includeGoals: { type: Boolean, default: true },
      includeCompetencies: { type: Boolean, default: true },
      requireCalibration: { type: Boolean, default: false },
    },

    // Competencies to evaluate
    competencyIds: [{ type: Schema.Types.ObjectId, ref: 'HRCompetency' }],

    // Rating Scale
    ratingScale: {
      type: { type: String, enum: ['numeric', 'label'] },
      min: { type: Number, default: 1 },
      max: { type: Number, default: 5 },
      labels: [{
        value: { type: Number },
        label: { type: String },
        description: { type: String },
      }],
    },

    // Participants
    includeAllEmployees: { type: Boolean, default: true },
    departments: [{ type: Schema.Types.ObjectId, ref: 'HRDepartment' }],
    excludedEmployees: [{ type: Schema.Types.ObjectId, ref: 'Employee' }],
    minTenureDays: { type: Number }, // Minimum days employed to participate

    // Status
    status: {
      type: String,
      enum: ['draft', 'scheduled', 'active', 'calibration', 'completed', 'cancelled'],
      default: 'draft'
    },

    // Metrics
    totalParticipants: { type: Number, default: 0 },
    completedReviews: { type: Number, default: 0 },
    completionPercent: { type: Number, default: 0 },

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

HRReviewCycleSchema.index({ organizationId: 1 });
HRReviewCycleSchema.index({ organizationId: 1, status: 1 });
HRReviewCycleSchema.index({ organizationId: 1, periodEnd: -1 });

export const HRReviewCycleModel = mongoose.model<HRReviewCycleDocument>('HRReviewCycle', HRReviewCycleSchema);


// ============ Competency ============
export interface HRCompetencyDocument extends Omit<HRCompetency, '_id'>, Document {}

const HRCompetencySchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Competency Details
    name: { type: String, required: true, trim: true },
    code: { type: String, trim: true },
    description: { type: String },
    category: { type: String, trim: true }, // e.g., 'Leadership', 'Technical', 'Core'

    // Proficiency Levels
    proficiencyLevels: [{
      level: { type: Number },
      name: { type: String },
      description: { type: String },
      behaviors: [{ type: String }], // Observable behaviors at this level
    }],

    // Applicability
    applicableToAll: { type: Boolean, default: true },
    applicableDepartments: [{ type: Schema.Types.ObjectId, ref: 'HRDepartment' }],
    applicableJobLevels: [{ type: String }],
    applicableJobProfiles: [{ type: Schema.Types.ObjectId, ref: 'HRJobProfile' }],

    // Weight
    defaultWeight: { type: Number, default: 1 },

    // Status
    isActive: { type: Boolean, default: true },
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

HRCompetencySchema.index({ organizationId: 1 });
HRCompetencySchema.index({ organizationId: 1, category: 1 });
HRCompetencySchema.index({ organizationId: 1, isActive: 1 });

export const HRCompetencyModel = mongoose.model<HRCompetencyDocument>('HRCompetency', HRCompetencySchema);


// ============ Holiday Calendar ============
export interface HRHolidayCalendarDocument extends Omit<HRHolidayCalendar, '_id'>, Document {}

const HRHolidayCalendarSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Calendar Details
    name: { type: String, required: true, trim: true },
    description: { type: String },
    year: { type: Number, required: true },
    country: { type: String, default: 'US' },
    region: { type: String }, // State/Province

    // Holidays
    holidays: [{
      name: { type: String, required: true },
      date: { type: Date, required: true },
      type: { type: String, enum: ['public', 'company', 'optional', 'floating'] },
      isPaid: { type: Boolean, default: true },
      hoursOff: { type: Number, default: 8 },
      isRecurring: { type: Boolean, default: true },
      observedDate: { type: Date }, // If different from actual date
    }],

    // Applicability
    isDefault: { type: Boolean, default: false },
    departments: [{ type: Schema.Types.ObjectId, ref: 'HRDepartment' }],
    locations: [{ type: Schema.Types.ObjectId, ref: 'Location' }],

    // Status
    isActive: { type: Boolean, default: true },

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

HRHolidayCalendarSchema.index({ organizationId: 1 });
HRHolidayCalendarSchema.index({ organizationId: 1, year: 1 });
HRHolidayCalendarSchema.index({ organizationId: 1, isDefault: 1 });

export const HRHolidayCalendarModel = mongoose.model<HRHolidayCalendarDocument>('HRHolidayCalendar', HRHolidayCalendarSchema);


// ============ Succession Plan ============
export interface HRSuccessionPlanDocument extends Omit<HRSuccessionPlan, '_id'>, Document {}

const HRSuccessionPlanSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Position
    positionTitle: { type: String, required: true, trim: true },
    jobProfileId: { type: Schema.Types.ObjectId, ref: 'HRJobProfile' },
    departmentId: { type: Schema.Types.ObjectId, ref: 'HRDepartment' },
    currentIncumbentId: { type: Schema.Types.ObjectId, ref: 'Employee' },

    // Criticality
    isCriticalRole: { type: Boolean, default: false },
    riskLevel: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },
    vacancyRisk: {
      type: String,
      enum: ['no_risk', 'retirement', 'attrition', 'immediate'],
    },
    expectedVacancyDate: { type: Date },

    // Successors
    successors: [{
      employeeId: { type: Schema.Types.ObjectId, ref: 'Employee' },
      readiness: {
        type: String,
        enum: ['ready_now', 'ready_1_year', 'ready_2_years', 'ready_3_plus_years'],
      },
      potential: { type: String, enum: ['low', 'medium', 'high'] },
      performance: { type: String, enum: ['below', 'meets', 'exceeds'] },
      developmentNeeds: [{ type: String }],
      developmentPlan: { type: String },
      notes: { type: String },
      addedAt: { type: Date, default: Date.now },
      lastReviewedAt: { type: Date },
    }],

    // Talent Pool (broader candidates)
    talentPool: [{
      employeeId: { type: Schema.Types.ObjectId, ref: 'Employee' },
      notes: { type: String },
    }],

    // Status
    status: {
      type: String,
      enum: ['active', 'on_hold', 'filled', 'closed'],
      default: 'active'
    },
    lastReviewedAt: { type: Date },
    nextReviewDate: { type: Date },
    reviewedById: { type: Schema.Types.ObjectId, ref: 'Employee' },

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

HRSuccessionPlanSchema.index({ organizationId: 1 });
HRSuccessionPlanSchema.index({ organizationId: 1, departmentId: 1 });
HRSuccessionPlanSchema.index({ organizationId: 1, isCriticalRole: 1 });
HRSuccessionPlanSchema.index({ organizationId: 1, status: 1 });
HRSuccessionPlanSchema.index({ currentIncumbentId: 1 });

export const HRSuccessionPlanModel = mongoose.model<HRSuccessionPlanDocument>('HRSuccessionPlan', HRSuccessionPlanSchema);
