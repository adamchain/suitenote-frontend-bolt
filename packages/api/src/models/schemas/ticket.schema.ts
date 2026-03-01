import mongoose, { Schema, Document } from 'mongoose';
import type { Ticket, TicketComment, TicketChecklist, TicketActivity, TicketCategory } from '@standard/shared';

// ============================================================
// TICKET CATEGORY
// ============================================================

export interface TicketCategoryDocument extends Omit<TicketCategory, '_id'>, Document {}

const TicketCategorySchema = new Schema(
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

TicketCategorySchema.index({ organizationId: 1, sortOrder: 1 });
TicketCategorySchema.index({ organizationId: 1, name: 1 }, { unique: true });

export const TicketCategoryModel = mongoose.model<TicketCategoryDocument>('TicketCategory', TicketCategorySchema);

// ============================================================
// TICKET
// ============================================================

export interface TicketDocument extends Omit<Ticket, '_id'>, Document {}

const TicketSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Basic info
    ticketNumber: { type: String, required: true, trim: true },
    subject: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: '' },
    status: {
      type: String,
      required: true,
      enum: ['open', 'in_progress', 'waiting', 'resolved', 'closed'],
      default: 'open',
    },
    priority: {
      type: String,
      required: true,
      enum: ['low', 'normal', 'high', 'urgent'],
      default: 'normal',
    },
    source: {
      type: String,
      required: true,
      enum: ['manual', 'email', 'portal', 'form', 'api'],
      default: 'manual',
    },

    // Assignment
    assignedTo: { type: Schema.Types.ObjectId, ref: 'User' },
    teamId: { type: Schema.Types.ObjectId, ref: 'Team' },

    // Requester info
    contactId: { type: Schema.Types.ObjectId, ref: 'Contact' },
    requesterName: { type: String, trim: true },
    requesterEmail: { type: String, trim: true },
    requesterPhone: { type: String, trim: true },

    // SLA
    slaDueAt: { type: Date },
    slaBreachedAt: { type: Date },
    firstResponseAt: { type: Date },
    resolvedAt: { type: Date },
    closedAt: { type: Date },

    // Form integration
    formId: { type: Schema.Types.ObjectId, ref: 'FormSchema' },
    formSubmissionId: { type: Schema.Types.ObjectId, ref: 'FormSubmission' },

    // Context links
    projectId: { type: Schema.Types.ObjectId, ref: 'Project' },

    // Tracking
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    lastActivityAt: { type: Date, default: Date.now },

    // Tags
    tags: { type: [String], default: [] },

    // Category
    categoryId: { type: Schema.Types.ObjectId, ref: 'TicketCategory' },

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
TicketSchema.index({ organizationId: 1, createdAt: -1 });
TicketSchema.index({ organizationId: 1, ticketNumber: 1 }, { unique: true });
TicketSchema.index({ organizationId: 1, status: 1 });
TicketSchema.index({ organizationId: 1, assignedTo: 1, status: 1 });
TicketSchema.index({ organizationId: 1, priority: 1, status: 1 });
TicketSchema.index({ organizationId: 1, contactId: 1 });
TicketSchema.index({ organizationId: 1, slaDueAt: 1 });
TicketSchema.index({ organizationId: 1, teamId: 1 });
TicketSchema.index({ organizationId: 1, projectId: 1 });
TicketSchema.index({ organizationId: 1, categoryId: 1 });
TicketSchema.index({ organizationId: 1, lastActivityAt: -1 });
TicketSchema.index({ formSubmissionId: 1 });

export const TicketModel = mongoose.model<TicketDocument>('Ticket', TicketSchema);

// ============================================================
// TICKET COMMENT
// ============================================================

export interface TicketCommentDocument extends Omit<TicketComment, '_id'>, Document {}

const TicketAttachmentSchema = new Schema(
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

const TicketCommentSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    ticketId: { type: Schema.Types.ObjectId, ref: 'Ticket', required: true },
    authorId: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    content: { type: String, required: true, trim: true },
    isInternal: { type: Boolean, default: false },
    isSystemGenerated: { type: Boolean, default: false },
    attachments: { type: [TicketAttachmentSchema], default: [] },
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

TicketCommentSchema.index({ organizationId: 1, ticketId: 1, createdAt: -1 });

export const TicketCommentModel = mongoose.model<TicketCommentDocument>('TicketComment', TicketCommentSchema);

// ============================================================
// TICKET CHECKLIST
// ============================================================

export interface TicketChecklistDocument extends Omit<TicketChecklist, '_id'>, Document {}

const TicketChecklistItemSchema = new Schema(
  {
    id: { type: String, required: true },
    text: { type: String, required: true, trim: true },
    isCompleted: { type: Boolean, default: false },
    completedAt: { type: Date },
    completedBy: { type: Schema.Types.ObjectId, ref: 'User' },
    order: { type: Number, default: 0 },
  },
  { _id: false }
);

const TicketChecklistSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    ticketId: { type: Schema.Types.ObjectId, ref: 'Ticket', required: true },
    items: { type: [TicketChecklistItemSchema], default: [] },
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

TicketChecklistSchema.index({ organizationId: 1, ticketId: 1 }, { unique: true });

export const TicketChecklistModel = mongoose.model<TicketChecklistDocument>('TicketChecklist', TicketChecklistSchema);

// ============================================================
// TICKET ACTIVITY
// ============================================================

export interface TicketActivityDocument extends Omit<TicketActivity, '_id'>, Document {}

const TicketActivitySchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    ticketId: { type: Schema.Types.ObjectId, ref: 'Ticket', required: true },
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
        'priority_changed',
        'assigned',
        'reassigned',
        'comment_added',
        'comment_internal',
        'attachment_added',
        'checklist_updated',
        'sla_breached',
        'resolved',
        'closed',
        'reopened',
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

TicketActivitySchema.index({ organizationId: 1, ticketId: 1, createdAt: -1 });

export const TicketActivityModel = mongoose.model<TicketActivityDocument>('TicketActivity', TicketActivitySchema);
