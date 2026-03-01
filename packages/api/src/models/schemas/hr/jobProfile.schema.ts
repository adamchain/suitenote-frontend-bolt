import mongoose, { Schema, Document } from 'mongoose';
import type { HRJobProfile } from '@standard/shared';

export interface HRJobProfileDocument extends Omit<HRJobProfile, '_id'>, Document {}

// Compensation Range Schema
const CompensationRangeSchema = new Schema(
  {
    minSalary: { type: Number }, // In cents
    midSalary: { type: Number },
    maxSalary: { type: Number },
    currency: { type: String, default: 'USD' },
  },
  { _id: false }
);

const HRJobProfileSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Basic Info
    title: { type: String, required: true, trim: true },
    code: { type: String, trim: true }, // Job code (e.g., "SWE-L4")
    description: { type: String },
    summary: { type: String, trim: true }, // Short summary

    // Classification
    jobFamily: { type: String, trim: true }, // e.g., "Engineering", "Sales"
    jobLevel: { type: String, trim: true }, // e.g., "L3", "Senior", "Manager"
    jobCategory: { type: String, enum: ['individual_contributor', 'manager', 'executive'], default: 'individual_contributor' },

    // Department
    departmentId: { type: Schema.Types.ObjectId, ref: 'HRDepartment' },

    // Requirements
    requirements: {
      minEducation: { type: String },
      minExperience: { type: Number }, // Years
      requiredSkills: [{ type: String }],
      preferredSkills: [{ type: String }],
      certifications: [{ type: String }],
      languages: [{
        language: { type: String },
        proficiency: { type: String, enum: ['basic', 'intermediate', 'fluent', 'native'] }
      }],
    },

    // Responsibilities
    responsibilities: [{ type: String }],
    keyResults: [{ type: String }], // Expected outcomes

    // Compensation
    compensationGrade: { type: String, trim: true },
    compensationRange: { type: CompensationRangeSchema },
    bonusEligible: { type: Boolean, default: false },
    bonusTargetPercent: { type: Number }, // Target bonus as % of base
    equityEligible: { type: Boolean, default: false },
    equityRange: {
      min: { type: Number },
      max: { type: Number },
    },

    // Work Arrangement
    allowedWorkTypes: [{
      type: String,
      enum: ['remote', 'hybrid', 'onsite']
    }],
    travelRequired: { type: Boolean, default: false },
    travelPercent: { type: Number }, // % of time traveling

    // Employment
    employmentTypes: [{
      type: String,
      enum: ['full_time', 'part_time', 'contractor', 'intern', 'temporary']
    }],
    exemptStatus: { type: String, enum: ['exempt', 'non_exempt'] }, // FLSA status

    // Approval
    approvalRequired: { type: Boolean, default: false },
    approverIds: [{ type: Schema.Types.ObjectId, ref: 'Employee' }],

    // Status
    isActive: { type: Boolean, default: true },
    effectiveDate: { type: Date },
    expirationDate: { type: Date },

    // Versioning
    version: { type: Number, default: 1 },
    previousVersionId: { type: Schema.Types.ObjectId, ref: 'HRJobProfile' },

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

// Indexes
HRJobProfileSchema.index({ organizationId: 1 });
HRJobProfileSchema.index({ organizationId: 1, title: 1 });
HRJobProfileSchema.index({ organizationId: 1, code: 1 }, { sparse: true });
HRJobProfileSchema.index({ organizationId: 1, jobFamily: 1 });
HRJobProfileSchema.index({ organizationId: 1, departmentId: 1 });
HRJobProfileSchema.index({ organizationId: 1, isActive: 1 });

// Text search
HRJobProfileSchema.index({
  title: 'text',
  description: 'text',
  jobFamily: 'text',
});

// Virtual for employees with this profile
HRJobProfileSchema.virtual('employees', {
  ref: 'Employee',
  localField: '_id',
  foreignField: 'jobProfileId',
});

export const HRJobProfileModel = mongoose.model<HRJobProfileDocument>('HRJobProfile', HRJobProfileSchema);
