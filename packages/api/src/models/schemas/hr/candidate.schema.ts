import mongoose, { Schema, Document } from 'mongoose';
import type { HRCandidate } from '@standard/shared';

export interface HRCandidateDocument extends Omit<HRCandidate, '_id'>, Document {}

// Address Schema
const AddressSchema = new Schema(
  {
    street1: { type: String, trim: true },
    street2: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    postalCode: { type: String, trim: true },
    country: { type: String, trim: true, default: 'US' },
  },
  { _id: false }
);

const HRCandidateSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Applied Position
    requisitionId: { type: Schema.Types.ObjectId, ref: 'HRJobRequisition', required: true },

    // Personal Info
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    address: { type: AddressSchema },

    // Professional Info
    currentTitle: { type: String, trim: true },
    currentCompany: { type: String, trim: true },
    linkedinUrl: { type: String, trim: true },
    portfolioUrl: { type: String, trim: true },
    websiteUrl: { type: String, trim: true },

    // Resume/CV
    resumeFileId: { type: Schema.Types.ObjectId, ref: 'File' },
    resumeText: { type: String }, // Parsed resume content for search
    coverLetterFileId: { type: Schema.Types.ObjectId, ref: 'File' },
    coverLetterText: { type: String },

    // Application
    applicationDate: { type: Date, default: Date.now },
    source: { type: String, trim: true }, // e.g., 'linkedin', 'indeed', 'referral', 'career_page'
    sourceDetails: { type: String }, // e.g., referrer name
    referredById: { type: Schema.Types.ObjectId, ref: 'Employee' },

    // Pipeline Status
    stage: {
      type: String,
      enum: [
        'new',
        'screening',
        'phone_screen',
        'interview',
        'technical',
        'final_interview',
        'offer',
        'hired',
        'rejected',
        'withdrawn'
      ],
      default: 'new'
    },
    stageChangedAt: { type: Date },
    previousStages: [{
      stage: { type: String },
      enteredAt: { type: Date },
      exitedAt: { type: Date },
      duration: { type: Number }, // Hours in stage
    }],

    // Assigned Recruiter
    recruiterId: { type: Schema.Types.ObjectId, ref: 'Employee' },

    // Interviews
    interviews: [{
      scheduledAt: { type: Date },
      duration: { type: Number }, // Minutes
      type: { type: String, enum: ['phone_screen', 'video', 'onsite', 'technical', 'panel', 'final'] },
      interviewerIds: [{ type: Schema.Types.ObjectId, ref: 'Employee' }],
      location: { type: String },
      meetingLink: { type: String },
      status: { type: String, enum: ['scheduled', 'completed', 'cancelled', 'no_show'] },
      feedback: [{
        interviewerId: { type: Schema.Types.ObjectId, ref: 'Employee' },
        rating: { type: Number, min: 1, max: 5 },
        recommendation: { type: String, enum: ['strong_hire', 'hire', 'no_hire', 'strong_no_hire'] },
        strengths: [{ type: String }],
        concerns: [{ type: String }],
        notes: { type: String },
        submittedAt: { type: Date },
      }],
      notes: { type: String },
    }],

    // Assessments
    assessments: [{
      name: { type: String },
      type: { type: String, enum: ['skills', 'personality', 'cognitive', 'coding', 'custom'] },
      score: { type: Number },
      maxScore: { type: Number },
      percentile: { type: Number },
      completedAt: { type: Date },
      externalId: { type: String }, // ID from assessment provider
      results: { type: Schema.Types.Mixed },
    }],

    // Evaluation
    overallRating: { type: Number, min: 1, max: 5 },
    skillRatings: [{
      skill: { type: String },
      rating: { type: Number, min: 1, max: 5 },
    }],

    // Offer
    offer: {
      status: { type: String, enum: ['pending', 'extended', 'accepted', 'declined', 'expired', 'withdrawn'] },
      salary: { type: Number }, // In cents
      bonus: { type: Number },
      equity: { type: Number }, // Number of shares/units
      startDate: { type: Date },
      expirationDate: { type: Date },
      extendedAt: { type: Date },
      respondedAt: { type: Date },
      declineReason: { type: String },
      offerLetterFileId: { type: Schema.Types.ObjectId, ref: 'File' },
      signedOfferFileId: { type: Schema.Types.ObjectId, ref: 'File' },
      notes: { type: String },
    },

    // Rejection
    rejectionReason: { type: String },
    rejectionNotes: { type: String },
    rejectedAt: { type: Date },
    rejectedById: { type: Schema.Types.ObjectId, ref: 'Employee' },

    // Withdrawal
    withdrawalReason: { type: String },
    withdrawnAt: { type: Date },

    // Hired
    hiredAt: { type: Date },
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee' }, // Link to created employee record

    // Notes and Tags
    notes: [{
      content: { type: String },
      authorId: { type: Schema.Types.ObjectId, ref: 'Employee' },
      createdAt: { type: Date, default: Date.now },
      isPrivate: { type: Boolean, default: false },
    }],
    tags: [{ type: String }],

    // Talent Pool
    addToTalentPool: { type: Boolean, default: false },
    talentPoolCategories: [{ type: String }],

    // EEOC Data (optional, for compliance reporting)
    eeocData: {
      gender: { type: String },
      ethnicity: { type: String },
      veteranStatus: { type: String },
      disabilityStatus: { type: String },
      collectedAt: { type: Date },
    },

    // Experience
    totalExperienceYears: { type: Number },
    workHistory: [{
      company: { type: String },
      title: { type: String },
      startDate: { type: Date },
      endDate: { type: Date },
      isCurrent: { type: Boolean },
      description: { type: String },
    }],

    // Education
    education: [{
      institution: { type: String },
      degree: { type: String },
      fieldOfStudy: { type: String },
      graduationDate: { type: Date },
      gpa: { type: Number },
    }],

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
        // Hide EEOC data from general API responses
        delete ret.eeocData;
        return ret;
      },
    },
  }
);

// Indexes
HRCandidateSchema.index({ organizationId: 1 });
HRCandidateSchema.index({ organizationId: 1, requisitionId: 1 });
HRCandidateSchema.index({ organizationId: 1, email: 1 });
HRCandidateSchema.index({ organizationId: 1, stage: 1 });
HRCandidateSchema.index({ organizationId: 1, recruiterId: 1 });
HRCandidateSchema.index({ organizationId: 1, applicationDate: -1 });
HRCandidateSchema.index({ organizationId: 1, source: 1 });
HRCandidateSchema.index({ organizationId: 1, addToTalentPool: 1 });

// Text search
HRCandidateSchema.index({
  firstName: 'text',
  lastName: 'text',
  email: 'text',
  currentTitle: 'text',
  currentCompany: 'text',
  resumeText: 'text',
});

// Virtual for full name
HRCandidateSchema.virtual('fullName').get(function () {
  return `${this.firstName} ${this.lastName}`;
});

export const HRCandidateModel = mongoose.model<HRCandidateDocument>('HRCandidate', HRCandidateSchema);
