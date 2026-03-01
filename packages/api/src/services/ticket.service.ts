import {
  TicketModel,
  TicketDocument,
  TicketCommentModel,
  TicketCommentDocument,
  TicketChecklistModel,
  TicketChecklistDocument,
  TicketActivityModel,
  TicketActivityDocument,
  TicketCategoryModel,
  TicketCategoryDocument,
} from '../models/schemas/ticket.schema';
import { UserModel } from '../models/schemas/user.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';
import type {
  TicketStatus,
  TicketPriority,
  TicketSource,
  TicketActivityAction,
  PaginationParams,
} from '@standard/shared';

// ============ Interfaces ============

interface CreateTicketInput {
  organizationId: string;
  subject: string;
  description?: string;
  priority?: TicketPriority;
  source?: TicketSource;
  assignedTo?: string;
  teamId?: string;
  contactId?: string;
  requesterName?: string;
  requesterEmail?: string;
  requesterPhone?: string;
  slaDueAt?: Date;
  formId?: string;
  formSubmissionId?: string;
  projectId?: string;
  tags?: string[];
  categoryId?: string;
  createdBy: string;
}

interface UpdateTicketInput {
  subject?: string;
  description?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  assignedTo?: string | null;
  teamId?: string | null;
  contactId?: string | null;
  slaDueAt?: Date | null;
  projectId?: string | null;
  tags?: string[];
  categoryId?: string | null;
}

interface TicketQuery extends PaginationParams {
  organizationId: string;
  status?: TicketStatus | TicketStatus[];
  priority?: TicketPriority;
  assignedTo?: string;
  teamId?: string;
  contactId?: string;
  projectId?: string;
  categoryId?: string;
  source?: TicketSource;
  search?: string;
  unassigned?: boolean;
  overdue?: boolean;
}

interface AddCommentInput {
  organizationId: string;
  ticketId: string;
  authorId: string;
  content: string;
  isInternal?: boolean;
  attachments?: Array<{
    fileId: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
  }>;
}

class TicketService {
  // ============ Ticket Number Generation ============

  private async generateTicketNumber(organizationId: string): Promise<string> {
    // Get the count of tickets in this org
    const count = await TicketModel.countDocuments({ organizationId });
    const number = count + 1;
    return `TKT-${number.toString().padStart(4, '0')}`;
  }

  // ============ Tickets ============

  async create(input: CreateTicketInput, actorId: string): Promise<TicketDocument> {
    const ticketNumber = await this.generateTicketNumber(input.organizationId);

    // Try to auto-match contact by email if not provided
    let contactId = input.contactId;
    if (!contactId && input.requesterEmail) {
      const contact = await ContactModel.findOne({
        organizationId: input.organizationId,
        'attributes.email': input.requesterEmail.toLowerCase(),
      });
      if (contact) {
        contactId = contact._id.toString();
      }
    }

    const ticket = await TicketModel.create({
      organizationId: input.organizationId,
      ticketNumber,
      subject: input.subject,
      description: input.description || '',
      status: 'open',
      priority: input.priority || 'normal',
      source: input.source || 'manual',
      assignedTo: input.assignedTo,
      teamId: input.teamId,
      contactId,
      requesterName: input.requesterName,
      requesterEmail: input.requesterEmail,
      requesterPhone: input.requesterPhone,
      slaDueAt: input.slaDueAt,
      formId: input.formId,
      formSubmissionId: input.formSubmissionId,
      projectId: input.projectId,
      tags: input.tags || [],
      createdBy: input.createdBy,
      lastActivityAt: new Date(),
    });

    // Log activity
    await this.logActivity(
      input.organizationId,
      ticket._id.toString(),
      actorId,
      'user',
      'created'
    );

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'ticket.create',
      entityType: 'ticket',
      entityId: ticket._id.toString(),
      metadata: {
        ticketNumber,
        subject: input.subject,
      },
    });

    // Notify assigned user if assigned
    if (input.assignedTo && input.assignedTo !== actorId) {
      const actor = await UserModel.findById(actorId);
      const actorName = actor ? `${actor.firstName} ${actor.lastName}` : 'Someone';

      await notificationService.send({
        organizationId: input.organizationId,
        userId: input.assignedTo,
        type: 'ticket_assigned',
        title: 'New Ticket Assigned',
        message: `${actorName} assigned you ticket ${ticketNumber}: "${input.subject}"`,
        entityType: 'ticket',
        entityId: ticket._id.toString(),
        link: `/tickets/${ticket._id.toString()}`,
        triggeredBy: actorId,
      }).catch((err) => console.error('[TicketService] Notification error:', err));
    }

    return ticket;
  }

  async getById(id: string, organizationId: string): Promise<TicketDocument> {
    const ticket = await TicketModel.findOne({ _id: id, organizationId })
      .populate('assignedTo', 'firstName lastName email')
      .populate('createdBy', 'firstName lastName email')
      .populate('teamId', 'name color')
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email attributes.phone')
      .populate('projectId', 'name status');

    if (!ticket) {
      throw new NotFoundError('Ticket');
    }

    return ticket;
  }

  async query(params: TicketQuery): Promise<{ tickets: TicketDocument[]; total: number }> {
    const {
      organizationId,
      status,
      priority,
      assignedTo,
      teamId,
      contactId,
      projectId,
      categoryId,
      source,
      search,
      unassigned,
      overdue,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = params;

    const filter: any = { organizationId };

    if (status) {
      filter.status = Array.isArray(status) ? { $in: status } : status;
    }
    if (priority) filter.priority = priority;
    if (assignedTo) filter.assignedTo = assignedTo;
    if (teamId) filter.teamId = teamId;
    if (contactId) filter.contactId = contactId;
    if (projectId) filter.projectId = projectId;
    if (categoryId) filter.categoryId = categoryId;
    if (source) filter.source = source;
    if (unassigned) filter.assignedTo = { $exists: false };
    if (overdue) {
      filter.slaDueAt = { $lt: new Date() };
      filter.status = { $nin: ['resolved', 'closed'] };
    }
    if (search) {
      filter.$or = [
        { subject: { $regex: search, $options: 'i' } },
        { ticketNumber: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
        { requesterEmail: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;
    const sort: any = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [tickets, total] = await Promise.all([
      TicketModel.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('assignedTo', 'firstName lastName')
        .populate('contactId', 'attributes.firstName attributes.lastName')
        .populate('categoryId', 'name color icon'),
      TicketModel.countDocuments(filter),
    ]);

    return { tickets, total };
  }

  async update(
    id: string,
    organizationId: string,
    input: UpdateTicketInput,
    actorId: string
  ): Promise<TicketDocument> {
    const ticket = await TicketModel.findOne({ _id: id, organizationId });
    if (!ticket) {
      throw new NotFoundError('Ticket');
    }

    const oldStatus = ticket.status;
    const oldPriority = ticket.priority;
    const oldAssignee = ticket.assignedTo?.toString();

    // Apply updates
    Object.keys(input).forEach((key) => {
      const value = (input as any)[key];
      if (value === null) {
        (ticket as any)[key] = undefined;
      } else if (value !== undefined) {
        (ticket as any)[key] = value;
      }
    });

    // Handle status-specific timestamps
    if (input.status === 'resolved' && oldStatus !== 'resolved') {
      ticket.resolvedAt = new Date();
    }
    if (input.status === 'closed' && oldStatus !== 'closed') {
      ticket.closedAt = new Date();
    }

    ticket.lastActivityAt = new Date();
    await ticket.save();

    // Log activities for changes
    if (input.status && input.status !== oldStatus) {
      await this.logActivity(organizationId, id, actorId, 'user', 'status_changed', oldStatus, input.status);
    }
    if (input.priority && input.priority !== oldPriority) {
      await this.logActivity(organizationId, id, actorId, 'user', 'priority_changed', oldPriority, input.priority);
    }
    if (input.assignedTo !== undefined && input.assignedTo !== oldAssignee) {
      const action = oldAssignee ? 'reassigned' : 'assigned';
      await this.logActivity(organizationId, id, actorId, 'user', action, oldAssignee, input.assignedTo || undefined);

      // Notify new assignee
      if (input.assignedTo && input.assignedTo !== actorId) {
        const actor = await UserModel.findById(actorId);
        const actorName = actor ? `${actor.firstName} ${actor.lastName}` : 'Someone';

        await notificationService.send({
          organizationId,
          userId: input.assignedTo,
          type: 'ticket_assigned',
          title: action === 'reassigned' ? 'Ticket Reassigned' : 'New Ticket Assigned',
          message: `${actorName} ${action === 'reassigned' ? 'reassigned' : 'assigned'} you ticket ${ticket.ticketNumber}: "${ticket.subject}"`,
          entityType: 'ticket',
          entityId: id,
          link: `/tickets/${id}`,
          triggeredBy: actorId,
        }).catch((err) => console.error('[TicketService] Notification error:', err));
      }
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'ticket.update',
      entityType: 'ticket',
      entityId: id,
      metadata: { updates: input },
    });

    return this.getById(id, organizationId);
  }

  async delete(id: string, organizationId: string, actorId: string): Promise<void> {
    const ticket = await TicketModel.findOne({ _id: id, organizationId });
    if (!ticket) {
      throw new NotFoundError('Ticket');
    }

    // Delete related data
    await Promise.all([
      TicketCommentModel.deleteMany({ ticketId: id }),
      TicketChecklistModel.deleteMany({ ticketId: id }),
      TicketActivityModel.deleteMany({ ticketId: id }),
      ticket.deleteOne(),
    ]);

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'ticket.delete',
      entityType: 'ticket',
      entityId: id,
      metadata: { ticketNumber: ticket.ticketNumber },
    });
  }

  // ============ Comments ============

  async addComment(input: AddCommentInput, actorId: string): Promise<TicketCommentDocument> {
    const ticket = await TicketModel.findOne({
      _id: input.ticketId,
      organizationId: input.organizationId,
    });
    if (!ticket) {
      throw new NotFoundError('Ticket');
    }

    const comment = await TicketCommentModel.create({
      organizationId: input.organizationId,
      ticketId: input.ticketId,
      authorId: input.authorId,
      content: input.content,
      isInternal: input.isInternal ?? false,
      attachments: input.attachments?.map((a) => ({
        ...a,
        uploadedAt: new Date(),
        uploadedBy: input.authorId,
      })) || [],
    });

    // Update last activity and first response time
    ticket.lastActivityAt = new Date();
    if (!ticket.firstResponseAt && !input.isInternal) {
      ticket.firstResponseAt = new Date();
    }
    await ticket.save();

    // Log activity
    const action = input.isInternal ? 'comment_internal' : 'comment_added';
    await this.logActivity(
      input.organizationId,
      input.ticketId,
      actorId,
      'user',
      action
    );

    return comment.populate('authorId', 'firstName lastName');
  }

  async getComments(ticketId: string, organizationId: string, includeInternal = true): Promise<TicketCommentDocument[]> {
    const filter: any = { ticketId, organizationId };
    if (!includeInternal) {
      filter.isInternal = false;
    }

    return TicketCommentModel.find(filter)
      .sort({ createdAt: 1 })
      .populate('authorId', 'firstName lastName');
  }

  async deleteComment(commentId: string, ticketId: string, organizationId: string): Promise<void> {
    const result = await TicketCommentModel.deleteOne({
      _id: commentId,
      ticketId,
      organizationId,
    });
    if (result.deletedCount === 0) {
      throw new NotFoundError('Comment');
    }
  }

  // ============ Checklist ============

  async getChecklist(ticketId: string, organizationId: string): Promise<TicketChecklistDocument | null> {
    return TicketChecklistModel.findOne({ ticketId, organizationId });
  }

  async updateChecklist(
    ticketId: string,
    organizationId: string,
    items: Array<{ id: string; text: string; isCompleted: boolean; order: number }>,
    actorId: string
  ): Promise<TicketChecklistDocument> {
    let checklist = await TicketChecklistModel.findOne({ ticketId, organizationId });

    if (!checklist) {
      checklist = await TicketChecklistModel.create({
        organizationId,
        ticketId,
        items: items.map((item) => ({
          ...item,
          completedAt: item.isCompleted ? new Date() : undefined,
          completedBy: item.isCompleted ? actorId : undefined,
        })),
      });
    } else {
      checklist.items = items.map((item) => {
        const existing = checklist!.items.find((i: any) => i.id === item.id);
        return {
          ...item,
          completedAt: item.isCompleted ? (existing?.completedAt || new Date()) : undefined,
          completedBy: item.isCompleted ? (existing?.completedBy || actorId) : undefined,
        };
      }) as any;
      await checklist.save();
    }

    await this.logActivity(organizationId, ticketId, actorId, 'user', 'checklist_updated');

    // Update last activity
    await TicketModel.updateOne(
      { _id: ticketId },
      { lastActivityAt: new Date() }
    );

    return checklist;
  }

  // ============ Activity ============

  async logActivity(
    organizationId: string,
    ticketId: string,
    actorId: string,
    actorType: 'user' | 'system' | 'contact',
    action: TicketActivityAction,
    oldValue?: string,
    newValue?: string,
    metadata?: Record<string, unknown>
  ): Promise<TicketActivityDocument> {
    return TicketActivityModel.create({
      organizationId,
      ticketId,
      actorId,
      actorType,
      action,
      oldValue,
      newValue,
      metadata,
    });
  }

  async getActivity(ticketId: string, organizationId: string): Promise<TicketActivityDocument[]> {
    return TicketActivityModel.find({ ticketId, organizationId })
      .sort({ createdAt: -1 })
      .populate('actorId', 'firstName lastName')
      .limit(100);
  }

  // ============ Stats ============

  async getStats(organizationId: string): Promise<{
    open: number;
    inProgress: number;
    waiting: number;
    resolved: number;
    closed: number;
    unassigned: number;
    overdue: number;
  }> {
    const [statusCounts, unassigned, overdue] = await Promise.all([
      TicketModel.aggregate([
        { $match: { organizationId: organizationId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      TicketModel.countDocuments({
        organizationId,
        assignedTo: { $exists: false },
        status: { $nin: ['resolved', 'closed'] },
      }),
      TicketModel.countDocuments({
        organizationId,
        slaDueAt: { $lt: new Date() },
        status: { $nin: ['resolved', 'closed'] },
      }),
    ]);

    const countMap = Object.fromEntries(
      statusCounts.map((s: any) => [s._id, s.count])
    );

    return {
      open: countMap.open || 0,
      inProgress: countMap.in_progress || 0,
      waiting: countMap.waiting || 0,
      resolved: countMap.resolved || 0,
      closed: countMap.closed || 0,
      unassigned,
      overdue,
    };
  }

  // ============ Kanban Board ============

  async getKanbanBoard(organizationId: string, filters?: { assignedTo?: string; teamId?: string }): Promise<{
    columns: Array<{
      id: TicketStatus;
      title: string;
      tickets: TicketDocument[];
    }>;
  }> {
    const filter: any = { organizationId };
    if (filters?.assignedTo) filter.assignedTo = filters.assignedTo;
    if (filters?.teamId) filter.teamId = filters.teamId;

    const tickets = await TicketModel.find(filter)
      .sort({ priority: -1, createdAt: -1 })
      .populate('assignedTo', 'firstName lastName')
      .populate('contactId', 'attributes.firstName attributes.lastName');

    const columns: Array<{ id: TicketStatus; title: string; tickets: TicketDocument[] }> = [
      { id: 'open', title: 'Open', tickets: [] },
      { id: 'in_progress', title: 'In Progress', tickets: [] },
      { id: 'waiting', title: 'Waiting', tickets: [] },
      { id: 'resolved', title: 'Resolved', tickets: [] },
      { id: 'closed', title: 'Closed', tickets: [] },
    ];

    tickets.forEach((ticket) => {
      const column = columns.find((c) => c.id === ticket.status);
      if (column) {
        column.tickets.push(ticket);
      }
    });

    return { columns };
  }

  // ============ Create from Form Submission ============

  async createFromFormSubmission(
    organizationId: string,
    formId: string,
    submissionId: string,
    data: {
      subject: string;
      description?: string;
      requesterName?: string;
      requesterEmail?: string;
      requesterPhone?: string;
      priority?: TicketPriority;
    },
    createdBy: string
  ): Promise<TicketDocument> {
    return this.create(
      {
        organizationId,
        subject: data.subject,
        description: data.description,
        priority: data.priority,
        source: 'form',
        requesterName: data.requesterName,
        requesterEmail: data.requesterEmail,
        requesterPhone: data.requesterPhone,
        formId,
        formSubmissionId: submissionId,
        createdBy,
      },
      createdBy
    );
  }

  // ============ Categories ============

  async getCategories(organizationId: string): Promise<TicketCategoryDocument[]> {
    return TicketCategoryModel.find({ organizationId })
      .sort({ sortOrder: 1, name: 1 })
      .lean();
  }

  async getCategoryById(
    id: string,
    organizationId: string
  ): Promise<TicketCategoryDocument> {
    const category = await TicketCategoryModel.findOne({ _id: id, organizationId });
    if (!category) {
      throw new NotFoundError('Category not found');
    }
    return category;
  }

  async createCategory(
    input: {
      organizationId: string;
      name: string;
      description?: string;
      color?: string;
      icon?: string;
    },
    actorId: string
  ): Promise<TicketCategoryDocument> {
    // Get max sortOrder
    const maxOrder = await TicketCategoryModel.findOne({ organizationId: input.organizationId })
      .sort({ sortOrder: -1 })
      .select('sortOrder')
      .lean();

    const category = await TicketCategoryModel.create({
      ...input,
      sortOrder: (maxOrder?.sortOrder ?? -1) + 1,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      userId: actorId,
      action: 'create',
      resource: 'ticket_category',
      resourceId: category._id.toString(),
      details: { name: input.name },
    });

    return category;
  }

  async updateCategory(
    id: string,
    organizationId: string,
    input: {
      name?: string;
      description?: string;
      color?: string;
      icon?: string;
      sortOrder?: number;
      isActive?: boolean;
    },
    actorId: string
  ): Promise<TicketCategoryDocument> {
    const category = await TicketCategoryModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );

    if (!category) {
      throw new NotFoundError('Category not found');
    }

    await auditService.log({
      organizationId,
      userId: actorId,
      action: 'update',
      resource: 'ticket_category',
      resourceId: id,
      details: input,
    });

    return category;
  }

  async deleteCategory(
    id: string,
    organizationId: string,
    actorId: string
  ): Promise<void> {
    const category = await TicketCategoryModel.findOneAndDelete({ _id: id, organizationId });

    if (!category) {
      throw new NotFoundError('Category not found');
    }

    // Remove category from all tickets that have it
    await TicketModel.updateMany(
      { organizationId, categoryId: id },
      { $unset: { categoryId: '' } }
    );

    await auditService.log({
      organizationId,
      userId: actorId,
      action: 'delete',
      resource: 'ticket_category',
      resourceId: id,
      details: { name: category.name },
    });
  }

  async reorderCategories(
    organizationId: string,
    categoryIds: string[],
    actorId: string
  ): Promise<void> {
    const bulkOps = categoryIds.map((id, index) => ({
      updateOne: {
        filter: { _id: id, organizationId },
        update: { $set: { sortOrder: index } },
      },
    }));

    await TicketCategoryModel.bulkWrite(bulkOps);

    await auditService.log({
      organizationId,
      userId: actorId,
      action: 'update',
      resource: 'ticket_category',
      resourceId: 'bulk',
      details: { action: 'reorder', categoryIds },
    });
  }
}

export const ticketService = new TicketService();
