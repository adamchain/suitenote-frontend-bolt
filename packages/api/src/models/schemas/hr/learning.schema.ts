import mongoose, { Schema, Document } from 'mongoose';
import type { HRCourse, HRLearningEnrollment, HRTrainingProgram } from '@standard/shared';

// ============ Training Program ============
export interface HRTrainingProgramDocument extends Omit<HRTrainingProgram, '_id'>, Document {}

const HRTrainingProgramSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Program Details
    name: { type: String, required: true, trim: true },
    code: { type: String, trim: true },
    description: { type: String },
    objectives: [{ type: String }],

    // Type
    type: {
      type: String,
      enum: ['onboarding', 'compliance', 'skill_development', 'leadership', 'certification', 'custom'],
      default: 'skill_development'
    },
    category: { type: String, trim: true },

    // Courses
    courses: [{
      courseId: { type: Schema.Types.ObjectId, ref: 'HRCourse' },
      order: { type: Number },
      isRequired: { type: Boolean, default: true },
    }],

    // Duration
    estimatedDuration: { type: Number }, // Total hours
    validityPeriod: { type: Number }, // Days until recertification required

    // Prerequisites
    prerequisites: [{
      type: { type: String, enum: ['course', 'program', 'certification', 'job_level'] },
      referenceId: { type: Schema.Types.ObjectId },
      name: { type: String },
    }],

    // Audience
    targetAudience: {
      departments: [{ type: Schema.Types.ObjectId, ref: 'HRDepartment' }],
      jobLevels: [{ type: String }],
      jobProfiles: [{ type: Schema.Types.ObjectId, ref: 'HRJobProfile' }],
      employmentTypes: [{ type: String }],
      isRequired: { type: Boolean, default: false },
    },

    // Assignment
    autoAssign: { type: Boolean, default: false },
    assignOnHire: { type: Boolean, default: false },
    dueWithinDays: { type: Number }, // Days after assignment to complete

    // Certification
    providesCertification: { type: Boolean, default: false },
    certificationName: { type: String },
    certificationValidityMonths: { type: Number },

    // Status
    isActive: { type: Boolean, default: true },
    publishedAt: { type: Date },

    // Metrics
    totalEnrollments: { type: Number, default: 0 },
    totalCompletions: { type: Number, default: 0 },
    averageRating: { type: Number },
    averageCompletionDays: { type: Number },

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

HRTrainingProgramSchema.index({ organizationId: 1 });
HRTrainingProgramSchema.index({ organizationId: 1, type: 1 });
HRTrainingProgramSchema.index({ organizationId: 1, isActive: 1 });

export const HRTrainingProgramModel = mongoose.model<HRTrainingProgramDocument>('HRTrainingProgram', HRTrainingProgramSchema);


// ============ Course ============
export interface HRCourseDocument extends Omit<HRCourse, '_id'>, Document {}

const HRCourseSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Course Details
    title: { type: String, required: true, trim: true },
    code: { type: String, trim: true },
    description: { type: String },
    objectives: [{ type: String }],
    thumbnail: { type: String }, // URL to thumbnail image

    // Type
    type: {
      type: String,
      enum: ['video', 'document', 'scorm', 'quiz', 'interactive', 'live_session', 'external', 'mixed'],
      default: 'video'
    },
    category: { type: String, trim: true },
    tags: [{ type: String }],

    // Content
    content: [{
      type: {
        type: String,
        enum: ['video', 'document', 'quiz', 'assignment', 'link', 'scorm', 'text']
      },
      title: { type: String },
      description: { type: String },
      order: { type: Number },
      duration: { type: Number }, // Minutes
      url: { type: String },
      fileId: { type: Schema.Types.ObjectId, ref: 'File' },
      isRequired: { type: Boolean, default: true },
      passingScore: { type: Number }, // For quizzes
      questions: [{ // For quizzes
        question: { type: String },
        type: { type: String, enum: ['multiple_choice', 'true_false', 'short_answer'] },
        options: [{ type: String }],
        correctAnswer: { type: Schema.Types.Mixed },
        points: { type: Number, default: 1 },
      }],
    }],

    // Duration
    estimatedDuration: { type: Number }, // Minutes
    isSelfPaced: { type: Boolean, default: true },

    // Instructor
    instructorId: { type: Schema.Types.ObjectId, ref: 'Employee' },
    instructorName: { type: String },
    instructorBio: { type: String },

    // Live Session (if applicable)
    liveSessions: [{
      startTime: { type: Date },
      endTime: { type: Date },
      location: { type: String },
      meetingLink: { type: String },
      maxParticipants: { type: Number },
      registeredCount: { type: Number, default: 0 },
    }],

    // Requirements
    prerequisites: [{
      courseId: { type: Schema.Types.ObjectId, ref: 'HRCourse' },
      courseName: { type: String },
    }],
    minScore: { type: Number }, // Minimum passing score

    // Completion
    completionCriteria: {
      type: String,
      enum: ['all_content', 'quiz_pass', 'attendance', 'assignment', 'manual'],
      default: 'all_content'
    },
    allowRetakes: { type: Boolean, default: true },
    maxRetakes: { type: Number },

    // Certification
    providesCertificate: { type: Boolean, default: false },
    certificateTemplateId: { type: String },

    // Compliance
    isComplianceRequired: { type: Boolean, default: false },
    complianceCategory: { type: String },
    renewalPeriodMonths: { type: Number },

    // Access
    visibility: {
      type: String,
      enum: ['all', 'departments', 'job_levels', 'specific_employees'],
      default: 'all'
    },
    visibleToDepartments: [{ type: Schema.Types.ObjectId, ref: 'HRDepartment' }],
    visibleToJobLevels: [{ type: String }],
    visibleToEmployees: [{ type: Schema.Types.ObjectId, ref: 'Employee' }],

    // External
    externalProviderId: { type: String },
    externalCourseId: { type: String },
    externalUrl: { type: String },

    // Status
    status: {
      type: String,
      enum: ['draft', 'published', 'archived'],
      default: 'draft'
    },
    publishedAt: { type: Date },
    archivedAt: { type: Date },

    // Metrics
    totalEnrollments: { type: Number, default: 0 },
    totalCompletions: { type: Number, default: 0 },
    averageRating: { type: Number },
    averageScore: { type: Number },

    // Feedback
    allowFeedback: { type: Boolean, default: true },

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

HRCourseSchema.index({ organizationId: 1 });
HRCourseSchema.index({ organizationId: 1, status: 1 });
HRCourseSchema.index({ organizationId: 1, type: 1 });
HRCourseSchema.index({ organizationId: 1, category: 1 });
HRCourseSchema.index({ organizationId: 1, isComplianceRequired: 1 });

// Text search
HRCourseSchema.index({
  title: 'text',
  description: 'text',
  tags: 'text',
});

export const HRCourseModel = mongoose.model<HRCourseDocument>('HRCourse', HRCourseSchema);


// ============ Learning Enrollment ============
export interface HRLearningEnrollmentDocument extends Omit<HRLearningEnrollment, '_id'>, Document {}

const HRLearningEnrollmentSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Employee
    employeeId: { type: Schema.Types.ObjectId, ref: 'Employee', required: true },

    // Course or Program
    courseId: { type: Schema.Types.ObjectId, ref: 'HRCourse' },
    programId: { type: Schema.Types.ObjectId, ref: 'HRTrainingProgram' },

    // Enrollment
    enrollmentType: {
      type: String,
      enum: ['self', 'assigned', 'required', 'recommended'],
      default: 'self'
    },
    assignedById: { type: Schema.Types.ObjectId, ref: 'Employee' },
    enrolledAt: { type: Date, default: Date.now },
    dueDate: { type: Date },

    // Status
    status: {
      type: String,
      enum: ['not_started', 'in_progress', 'completed', 'failed', 'expired', 'cancelled'],
      default: 'not_started'
    },

    // Progress
    progress: { type: Number, default: 0 }, // Percentage
    completedContentIds: [{ type: String }], // IDs of completed content items
    startedAt: { type: Date },
    lastAccessedAt: { type: Date },
    completedAt: { type: Date },
    timeSpentMinutes: { type: Number, default: 0 },

    // Quiz/Assessment Results
    attempts: [{
      attemptNumber: { type: Number },
      startedAt: { type: Date },
      completedAt: { type: Date },
      score: { type: Number },
      passed: { type: Boolean },
      answers: [{ type: Schema.Types.Mixed }],
    }],
    bestScore: { type: Number },
    latestScore: { type: Number },
    passed: { type: Boolean },

    // Live Session (if applicable)
    registeredSessionId: { type: String },
    attendedAt: { type: Date },
    attendanceConfirmed: { type: Boolean },

    // Certification
    certificateIssued: { type: Boolean, default: false },
    certificateIssuedAt: { type: Date },
    certificateUrl: { type: String },
    certificateExpiresAt: { type: Date },

    // Feedback
    rating: { type: Number, min: 1, max: 5 },
    feedback: { type: String },
    feedbackSubmittedAt: { type: Date },

    // Reminders
    remindersSent: { type: Number, default: 0 },
    lastReminderSentAt: { type: Date },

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

HRLearningEnrollmentSchema.index({ organizationId: 1 });
HRLearningEnrollmentSchema.index({ organizationId: 1, employeeId: 1 });
HRLearningEnrollmentSchema.index({ organizationId: 1, courseId: 1 });
HRLearningEnrollmentSchema.index({ organizationId: 1, programId: 1 });
HRLearningEnrollmentSchema.index({ organizationId: 1, status: 1 });
HRLearningEnrollmentSchema.index({ employeeId: 1, courseId: 1 }, { unique: true, sparse: true });
HRLearningEnrollmentSchema.index({ employeeId: 1, programId: 1 }, { unique: true, sparse: true });
HRLearningEnrollmentSchema.index({ organizationId: 1, dueDate: 1, status: 1 });

export const HRLearningEnrollmentModel = mongoose.model<HRLearningEnrollmentDocument>('HRLearningEnrollment', HRLearningEnrollmentSchema);
