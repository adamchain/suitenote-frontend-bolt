import mongoose, { Schema, Document } from 'mongoose';
import type { HRJobRequisition } from '@standard/shared';

export interface HRJobRequisitionDocument extends Omit<HRJobRequisition, '_id'>, Document {}

const HRJobRequisitionSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Basic Info
    requisitionNumber: { type: String, required: true, trim: true },
    title: { type: String, required: true, trim: true },
    description: { type: String },

    // Job Profile
    jobProfileId: { type: Schema.Types.ObjectId, ref: 'HRJobProfile' },

    // Position Details
    departmentId: { type: Schema.Types.ObjectId, ref: 'HRDepartment', required: true },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    reportingToId: { type: Schema.Types.ObjectId, ref: 'Employee' }, // Hiring manager
    recruiterId: { type: Schema.Types.ObjectId, ref: 'Employee' }, // Assigned recruiter

    // Headcount
    openPositions: { type: Number, default: 1 },
    filledPositions: { type: Number, default: 0 },

    // Employment Details
    employmentType: {
      type: String,
      enum: ['full_time', 'part_time', 'contractor', 'intern', 'temporary'],
      default: 'full_time'
    },
    workArrangement: { type: String, enum: ['remote', 'hybrid', 'onsite'], default: 'onsite' },

    // Compensation
    budgetedSalaryMin: { type: Number }, // In cents
    budgetedSalaryMax: { type: Number },
    compensationGrade: { type: String },
    currency: { type: String, default: 'USD' },

    // Timeline
    targetStartDate: { type: Date },
    targetFillDate: { type: Date },
    postingDate: { type: Date },
    closingDate: { type: Date },

    // Status
    status: {
      type: String,
      enum: [
        'draft',
        'pending_approval',
        'approved',
        'open',
        'on_hold',
        'filled',
        'cancelled',
        'closed'
      ],
      default: 'draft'
    },
    priority: { type: String, enum: ['low', 'medium', 'high', 'urgent'], default: 'medium' },

    // Approvals
    approvals: [{
      approverId: { type: Schema.Types.ObjectId, ref: 'Employee' },
      approverName: { type: String },
      status: { type: String, enum: ['pending', 'approved', 'rejected'] },
      comments: { type: String },
      approvedAt: { type: Date },
    }],
    approvalWorkflowId: { type: Schema.Types.ObjectId, ref: 'WorkflowTemplate' },

    // Posting
    isPostedInternally: { type: Boolean, default: true },
    isPostedExternally: { type: Boolean, default: false },
    externalJobBoards: [{ type: String }], // e.g., 'linkedin', 'indeed'
    careerPagePublished: { type: Boolean, default: false },

    // Hiring Team
    hiringTeam: [{
      employeeId: { type: Schema.Types.ObjectId, ref: 'Employee' },
      role: { type: String, enum: ['hiring_manager', 'recruiter', 'interviewer', 'coordinator'] },
    }],

    // Interview Process
    interviewStages: [{
      name: { type: String },
      order: { type: Number },
      interviewerIds: [{ type: Schema.Types.ObjectId, ref: 'Employee' }],
      duration: { type: Number }, // Minutes
      type: { type: String, enum: ['phone_screen', 'video', 'onsite', 'technical', 'panel', 'final'] },
    }],

    // Source tracking
    requisitionType: { type: String, enum: ['new_position', 'backfill', 'expansion', 'reorg'], default: 'new_position' },
    justification: { type: String },

    // Budget/Cost Center
    costCenterId: { type: String },
    budgetApproved: { type: Boolean, default: false },

    // Metrics
    totalApplicants: { type: Number, default: 0 },
    totalInterviewed: { type: Number, default: 0 },
    daysOpen: { type: Number },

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

// Indexes
HRJobRequisitionSchema.index({ organizationId: 1 });
HRJobRequisitionSchema.index({ organizationId: 1, requisitionNumber: 1 }, { unique: true });
HRJobRequisitionSchema.index({ organizationId: 1, status: 1 });
HRJobRequisitionSchema.index({ organizationId: 1, departmentId: 1 });
HRJobRequisitionSchema.index({ organizationId: 1, recruiterId: 1 });
HRJobRequisitionSchema.index({ organizationId: 1, reportingToId: 1 });
HRJobRequisitionSchema.index({ organizationId: 1, createdAt: -1 });

// Text search
HRJobRequisitionSchema.index({
  title: 'text',
  description: 'text',
  requisitionNumber: 'text',
});

// Virtual for candidates
HRJobRequisitionSchema.virtual('candidates', {
  ref: 'HRCandidate',
  localField: '_id',
  foreignField: 'requisitionId',
});

export const HRJobRequisitionModel = mongoose.model<HRJobRequisitionDocument>('HRJobRequisition', HRJobRequisitionSchema);
