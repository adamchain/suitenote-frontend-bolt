import mongoose, { Schema, Document } from 'mongoose';
import type { Project, ProjectMilestone, ProjectTask, ProjectComment, ProjectActivity, ProjectCategory } from '@standard/shared';

// ============================================================
// PROJECT CATEGORY
// ============================================================

export interface ProjectCategoryDocument extends Omit<ProjectCategory, '_id'>, Document {}

const ProjectCategorySchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    color: { type: String, required: true, default: '#6366f1' },
    icon: { type: String, trim: true },
    sortOrder: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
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

ProjectCategorySchema.index({ organizationId: 1, sortOrder: 1 });
ProjectCategorySchema.index({ organizationId: 1, name: 1 }, { unique: true });

export const ProjectCategoryModel = mongoose.model<ProjectCategoryDocument>('ProjectCategory', ProjectCategorySchema);

// ============================================================
// PROJECT
// ============================================================

export interface ProjectDocument extends Omit<Project, '_id'>, Document {}

const ProjectPhaseSchema = new Schema(
  {
    id: { type: String, required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    order: { type: Number, default: 0 },
    status: {
      type: String,
      enum: ['pending', 'in_progress', 'completed'],
      default: 'pending',
    },
    startDate: { type: Date },
    dueDate: { type: Date },
    completedAt: { type: Date },
  },
  { _id: false }
);

const ProjectSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Basic info
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    status: {
      type: String,
      required: true,
      enum: ['planning', 'active', 'blocked', 'completed', 'archived'],
      default: 'planning',
    },

    // Ownership
    ownerId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team' },

    // Related records
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact' },
    companyId: { type: Schema.Types.ObjectId, ref: 'Contact' }, // Company is also a contact

    // Timeline
    startDate: { type: Date },
    targetDate: { type: Date },
    completedAt: { type: Date },

    // Organization
    phases: { type: [ProjectPhaseSchema], default: [] },

    // Visibility
    isClientVisible: { type: Boolean, default: false },

    // Tracking
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    lastActivityAt: { type: Date, default: Date.now },

    // Progress (computed and cached)
    totalTasks: { type: Number, default: 0 },
    completedTasks: { type: Number, default: 0 },
    progressPercent: { type: Number, default: 0 },

    // Tags
    tags: { type: [String], default: [] },

    // Category
    categoryId: { type: Schema.Types.ObjectId, ref: 'ProjectCategory' },

    metadata: { type: Schema.Types.Mixed, default: {} },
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
ProjectSchema.index({ organizationId: 1, createdAt: -1 });
ProjectSchema.index({ organizationId: 1, categoryId: 1 });
ProjectSchema.index({ organizationId: 1, status: 1 });
ProjectSchema.index({ organizationId: 1, ownerId: 1, status: 1 });
ProjectSchema.index({ organizationId: 1, teamId: 1 });
ProjectSchema.index({ organizationId: 1, contactId: 1 });
ProjectSchema.index({ organizationId: 1, targetDate: 1 });
ProjectSchema.index({ organizationId: 1, isClientVisible: 1 });
ProjectSchema.index({ organizationId: 1, lastActivityAt: -1 });

export const ProjectModel = mongoose.model<ProjectDocument>('Project', ProjectSchema);

// ============================================================
// PROJECT MILESTONE
// ============================================================

export interface ProjectMilestoneDocument extends Omit<ProjectMilestone, '_id'>, Document {}

const ProjectMilestoneSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    dueDate: { type: Date },
    completedAt: { type: Date },
    isCompleted: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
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

ProjectMilestoneSchema.index({ organizationId: 1, projectId: 1, order: 1 });

export const ProjectMilestoneModel = mongoose.model<ProjectMilestoneDocument>('ProjectMilestone', ProjectMilestoneSchema);

// ============================================================
// PROJECT TASK
// ============================================================

export interface ProjectTaskDocument extends Omit<ProjectTask, '_id'>, Document {}

const ProjectTaskChecklistItemSchema = new Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true, trim: true },
    isCompleted: { type: Boolean, default: false },
    completedAt: { type: Date },
  },
  { _id: false }
);

const ProjectTaskSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    phaseId: { type: String }, // Links to ProjectPhase.id

    // Basic task info
    title: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    status: {
      type: String,
      required: true,
      enum: ['pending', 'in_progress', 'completed', 'blocked'],
      default: 'pending',
    },
    priority: {
      type: String,
      required: true,
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal',
    },
    dueAt: { type: Date },
    completedAt: { type: Date },
    completedBy: { type: Schema.Types.ObjectId, ref: 'User' },

    // Checklist subtasks
    checklist: { type: [ProjectTaskChecklistItemSchema], default: [] },

    // Ordering
    order: { type: Number, default: 0 },

    // Linked ticket
    ticketId: { type: Schema.Types.ObjectId, ref: 'Ticket' },

    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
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

ProjectTaskSchema.index({ organizationId: 1, projectId: 1, order: 1 });
ProjectTaskSchema.index({ organizationId: 1, projectId: 1, status: 1 });
ProjectTaskSchema.index({ organizationId: 1, projectId: 1, phaseId: 1, order: 1 });
ProjectTaskSchema.index({ organizationId: 1, assignedTo: 1, status: 1 });
ProjectTaskSchema.index({ ticketId: 1 });

export const ProjectTaskModel = mongoose.model<ProjectTaskDocument>('ProjectTask', ProjectTaskSchema);

// ============================================================
// PROJECT COMMENT
// ============================================================

export interface ProjectCommentDocument extends Omit<ProjectComment, '_id'>, Document {}

const ProjectAttachmentSchema = new Schema(
  {
    fileId: { type: Schema.Types.ObjectId, ref: 'File', required: true },
    fileName: { type: String, required: true },
    fileSize: { type: Number, required: true },
    mimeType: { type: String, required: true },
    uploadedAt: { type: Date, default: Date.now },
    uploadedBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
  },
  { _id: false }
);

const ProjectCommentSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    taskId: { type: Schema.Types.ObjectId, ref: 'ProjectTask' },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, trim: true },
    isInternal: { type: Boolean, default: false },
    attachments: { type: [ProjectAttachmentSchema], default: [] },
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

ProjectCommentSchema.index({ organizationId: 1, projectId: 1, createdAt: -1 });
ProjectCommentSchema.index({ organizationId: 1, taskId: 1, createdAt: -1 });

export const ProjectCommentModel = mongoose.model<ProjectCommentDocument>('ProjectComment', ProjectCommentSchema);

// ============================================================
// PROJECT ACTIVITY
// ============================================================

export interface ProjectActivityDocument extends Omit<ProjectActivity, '_id'>, Document {}

const ProjectActivitySchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    projectId: { type: Schema.Types.ObjectId, ref: 'Project', required: true },
    taskId: { type: Schema.Types.ObjectId, ref: 'ProjectTask' },
    actorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    actorType: {
      type: String,
      required: true,
      enum: ['user', 'system', 'contact'],
      default: 'user',
    },
    action: {
      type: String,
      required: true,
      enum: [
        'created',
        'status_changed',
        'phase_completed',
        'milestone_completed',
        'task_created',
        'task_completed',
        'task_assigned',
        'comment_added',
        'attachment_added',
        'client_visibility_changed',
        'completed',
        'archived',
      ],
    },
    oldValue: { type: String },
    newValue: { type: String },
    metadata: { type: Schema.Types.Mixed, default: {} },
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

ProjectActivitySchema.index({ organizationId: 1, projectId: 1, createdAt: -1 });

export const ProjectActivityModel = mongoose.model<ProjectActivityDocument>('ProjectActivity', ProjectActivitySchema);
