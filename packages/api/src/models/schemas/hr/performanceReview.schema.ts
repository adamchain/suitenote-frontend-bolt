import mongoose, { Schema, Document } from 'mongoose';
import type { HRPerformanceReview } from '@standard/shared';

export interface HRPerformanceReviewDocument extends Omit<HRPerformanceReview, '_id'>, Document {}

const HRPerformanceReviewSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Review Cycle
    reviewCycleId: { type: Schema.Types.ObjectId, ref: 'HRReviewCycle', required: true },

    // Employee being reviewed
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },

    // Reviewer (usually manager)
    reviewerId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },

    // Review Period
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },

    // Status
    status: {
      type: String,
      enum: [
        'not_started',
        'self_review_pending',
        'self_review_complete',
        'manager_review_pending',
        'manager_review_complete',
        'calibration',
        'acknowledged',
        'completed'
      ],
      default: 'not_started'
    },

    // Self Review
    selfReview: {
      completedAt: { type: Date },
      accomplishments: { type: String },
      challenges: { type: String },
      developmentAreas: { type: String },
      careerGoals: { type: String },
      feedback: { type: String },
      overallRating: { type: Number, min: 1, max: 5 },
    },

    // Manager Review
    managerReview: {
      completedAt: { type: Date },
      accomplishments: { type: String },
      areasForImprovement: { type: String },
      overallComments: { type: String },
      overallRating: { type: Number, min: 1, max: 5 },
      ratingJustification: { type: String },
    },

    // Competency Ratings
    competencyRatings: [{
      competencyId: { type: Schema.Types.ObjectId, ref: 'HRCompetency' },
      competencyName: { type: String },
      selfRating: { type: Number, min: 1, max: 5 },
      selfComments: { type: String },
      managerRating: { type: Number, min: 1, max: 5 },
      managerComments: { type: String },
      finalRating: { type: Number, min: 1, max: 5 },
    }],

    // Goal Achievement
    goalRatings: [{
      goalId: { type: Schema.Types.ObjectId, ref: 'HRGoal' },
      goalTitle: { type: String },
      targetMetric: { type: String },
      actualResult: { type: String },
      weight: { type: Number }, // Percentage of total evaluation
      selfRating: { type: Number, min: 1, max: 5 },
      selfComments: { type: String },
      managerRating: { type: Number, min: 1, max: 5 },
      managerComments: { type: String },
      finalRating: { type: Number, min: 1, max: 5 },
    }],

    // 360 Feedback (if applicable)
    peerFeedback: [{
      peerId: { type: Schema.Types.ObjectId, ref: 'Employee' },
      peerName: { type: String },
      relationship: { type: String, enum: ['peer', 'direct_report', 'cross_functional', 'external'] },
      ratings: [{
        dimension: { type: String },
        rating: { type: Number, min: 1, max: 5 },
        comments: { type: String },
      }],
      overallComments: { type: String },
      submittedAt: { type: Date },
      isAnonymous: { type: Boolean, default: true },
    }],

    // Final Rating
    finalRating: {
      overall: { type: Number, min: 1, max: 5 },
      label: { type: String }, // e.g., 'Exceeds Expectations'
      calibratedRating: { type: Number }, // After calibration sessions
      calibrationNotes: { type: String },
      calibratedAt: { type: Date },
      calibratedById: { type: Schema.Types.ObjectId, ref: 'Employee' },
    },

    // Promotion/Merit Recommendations
    recommendations: {
      meritIncrease: {
        recommended: { type: Boolean },
        percentage: { type: Number },
        justification: { type: String },
      },
      promotion: {
        recommended: { type: Boolean },
        targetJobProfileId: { type: Schema.Types.ObjectId, ref: 'HRJobProfile' },
        justification: { type: String },
      },
      bonus: {
        recommended: { type: Boolean },
        amount: { type: Number },
        percentage: { type: Number },
        justification: { type: String },
      },
      developmentPlan: { type: String },
      trainingRecommendations: [{ type: String }],
    },

    // Development Plan
    developmentPlan: {
      strengthsToLeverage: [{ type: String }],
      areasToImprove: [{ type: String }],
      developmentActions: [{
        action: { type: String },
        targetDate: { type: Date },
        resources: { type: String },
        status: { type: String, enum: ['planned', 'in_progress', 'completed'] },
      }],
      careerPath: { type: String },
      nextRoleTarget: { type: String },
    },

    // Signatures/Acknowledgment
    acknowledgment: {
      employeeAcknowledgedAt: { type: Date },
      employeeComments: { type: String },
      managerSignedAt: { type: Date },
      hrApprovedAt: { type: Date },
      hrApproverId: { type: Schema.Types.ObjectId, ref: 'Employee' },
    },

    // Metadata
    dueDate: { type: Date },
    completedAt: { type: Date },
    lockedAt: { type: Date }, // When review is finalized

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
HRPerformanceReviewSchema.index({ organizationId: 1 });
HRPerformanceReviewSchema.index({ organizationId: 1, reviewCycleId: 1 });
HRPerformanceReviewSchema.index({ organizationId: 1, employeeId: 1 });
HRPerformanceReviewSchema.index({ organizationId: 1, reviewerId: 1 });
HRPerformanceReviewSchema.index({ organizationId: 1, status: 1 });
HRPerformanceReviewSchema.index({ organizationId: 1, periodEnd: -1 });
HRPerformanceReviewSchema.index({ employeeId: 1, periodEnd: -1 });

export const HRPerformanceReviewModel = mongoose.model<HRPerformanceReviewDocument>('HRPerformanceReview', HRPerformanceReviewSchema);
