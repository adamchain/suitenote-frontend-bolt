import mongoose, { Schema, Document } from 'mongoose';
import type { HRGoal } from '@standard/shared';

export interface HRGoalDocument extends Omit<HRGoal, '_id'>, Document {}

const HRGoalSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Owner
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },

    // Goal Details
    title: { type: String, required: true, trim: true },
    description: { type: String },

    // Goal Type
    type: {
      type: String,
      enum: ['individual', 'team', 'department', 'organization'],
      default: 'individual'
    },
    category: { type: String, trim: true }, // e.g., 'Sales', 'Development', 'Customer Success'

    // Alignment
    parentGoalId: { type: Schema.Types.ObjectId, ref: 'HRGoal' }, // For cascading goals
    alignedToObjectiveId: { type: Schema.Types.ObjectId, ref: 'HRObjective' }, // OKR alignment
    departmentId: { type: Schema.Types.ObjectId, ref: 'HRDepartment' },

    // Metrics
    keyResults: [{
      title: { type: String },
      targetValue: { type: Number },
      currentValue: { type: Number, default: 0 },
      unit: { type: String }, // e.g., '%', '$', 'count'
      startingValue: { type: Number, default: 0 },
    }],
    measurementCriteria: { type: String },
    successCriteria: { type: String },

    // Timeline
    startDate: { type: Date },
    dueDate: { type: Date, required: true },
    completedAt: { type: Date },

    // Weight (for performance reviews)
    weight: { type: Number, min: 0, max: 100 }, // Percentage of total evaluation

    // Status
    status: {
      type: String,
      enum: ['draft', 'active', 'on_track', 'at_risk', 'behind', 'completed', 'cancelled'],
      default: 'draft'
    },
    progress: { type: Number, min: 0, max: 100, default: 0 },

    // Priority
    priority: { type: String, enum: ['low', 'medium', 'high', 'critical'], default: 'medium' },

    // Visibility
    visibility: {
      type: String,
      enum: ['private', 'manager', 'team', 'department', 'organization'],
      default: 'manager'
    },

    // Review Cycle Association
    reviewCycleId: { type: Schema.Types.ObjectId, ref: 'HRReviewCycle' },

    // Check-ins
    checkIns: [{
      date: { type: Date },
      progress: { type: Number },
      notes: { type: String },
      createdById: { type: Schema.Types.ObjectId, ref: 'Employee' },
      keyResultUpdates: [{
        keyResultIndex: { type: Number },
        previousValue: { type: Number },
        newValue: { type: Number },
      }],
    }],

    // Manager Feedback
    managerFeedback: [{
      feedback: { type: String },
      rating: { type: Number, min: 1, max: 5 },
      createdAt: { type: Date },
      createdById: { type: Schema.Types.ObjectId, ref: 'Employee' },
    }],

    // Final Assessment
    finalAssessment: {
      rating: { type: Number, min: 1, max: 5 },
      achievementPercent: { type: Number },
      assessorId: { type: Schema.Types.ObjectId, ref: 'Employee' },
      comments: { type: String },
      assessedAt: { type: Date },
    },

    // Approval (if required)
    requiresApproval: { type: Boolean, default: false },
    approval: {
      status: { type: String, enum: ['pending', 'approved', 'rejected'] },
      approverId: { type: Schema.Types.ObjectId, ref: 'Employee' },
      approvedAt: { type: Date },
      comments: { type: String },
    },

    // Tags
    tags: [{ type: String }],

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
HRGoalSchema.index({ organizationId: 1 });
HRGoalSchema.index({ organizationId: 1, employeeId: 1 });
HRGoalSchema.index({ organizationId: 1, status: 1 });
HRGoalSchema.index({ organizationId: 1, dueDate: 1 });
HRGoalSchema.index({ organizationId: 1, reviewCycleId: 1 });
HRGoalSchema.index({ organizationId: 1, departmentId: 1 });
HRGoalSchema.index({ parentGoalId: 1 });
HRGoalSchema.index({ employeeId: 1, status: 1, dueDate: 1 });

// Text search
HRGoalSchema.index({
  title: 'text',
  description: 'text',
});

// Virtual for child goals
HRGoalSchema.virtual('childGoals', {
  ref: 'HRGoal',
  localField: '_id',
  foreignField: 'parentGoalId',
});

export const HRGoalModel = mongoose.model<HRGoalDocument>('HRGoal', HRGoalSchema);
