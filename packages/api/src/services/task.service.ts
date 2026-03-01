import { TaskModel, TaskDocument } from '../models/schemas/task.schema';
import { TaskNoteModel, TaskNoteDocument } from '../models/schemas/taskNote.schema';
import { WorkflowInstanceModel } from '../models/schemas/workflowInstance.schema';
import { UserModel } from '../models/schemas/user.schema';
import { TeamModel } from '../models/schemas/team.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';
import { workflowTriggerService } from './workflowTrigger.service';
import type { PaginationParams, TaskStatus, TaskPriority } from '@standard/shared';

// ============ Interfaces ============

interface CreateTaskInput {
  organizationId: string;
  workflowInstanceId?: string;
  workflowStepId?: string;
  title: string;
  description?: string;
  assignedTo: string;
  createdBy: string;
  priority?: TaskPriority;
  dueAt: Date;
  isPrivate?: boolean;
  teamId?: string;
  contactId?: string;
  leadId?: string;
  eventId?: string;
  documentId?: string;
  invoiceId?: string;
  assetId?: string;
  metadata?: Record<string, unknown>;
}

interface UpdateTaskInput {
  title?: string;
  description?: string;
  assignedTo?: string;
  priority?: TaskPriority;
  dueAt?: Date;
  isPrivate?: boolean;
  teamId?: string;
}

interface TaskQuery extends PaginationParams {
  organizationId: string;
  userId: string; // Required for privacy filtering
  assignedTo?: string;
  createdBy?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  workflowInstanceId?: string;
  teamId?: string;
  contactId?: string;
  leadId?: string;
  overdue?: boolean;
  dueBefore?: Date;
  dueAfter?: Date;
}

interface CreateNoteInput {
  organizationId: string;
  taskId: string;
  authorId: string;
  content: string;
}

interface UpdateNoteInput {
  content?: string;
  isStarred?: boolean;
  isCompleted?: boolean;
}

class TaskService {
  // ============ Tasks ============

  async create(input: CreateTaskInput, actorId: string): Promise<TaskDocument> {
    // If workflowInstanceId is provided, verify it exists
    if (input.workflowInstanceId) {
      const workflowInstance = await WorkflowInstanceModel.findOne({
        _id: input.workflowInstanceId,
        organizationId: input.organizationId,
      });
      if (!workflowInstance) {
        throw new NotFoundError('Workflow instance');
      }
    }

    const task = await TaskModel.create({
      organizationId: input.organizationId,
      workflowInstanceId: input.workflowInstanceId,
      workflowStepId: input.workflowStepId,
      title: input.title,
      description: input.description,
      assignedTo: input.assignedTo,
      createdBy: input.createdBy,
      status: 'pending',
      priority: input.priority || 'normal',
      dueAt: input.dueAt,
      isPrivate: input.isPrivate ?? false, // Default to visible org-wide
      teamId: input.teamId,
      contactId: input.contactId,
      leadId: input.leadId,
      eventId: input.eventId,
      documentId: input.documentId,
      invoiceId: input.invoiceId,
      assetId: input.assetId,
      metadata: input.metadata,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'task.create',
      entityType: 'task',
      entityId: task._id.toString(),
      metadata: {
        title: input.title,
        assignedTo: input.assignedTo,
        workflowInstanceId: input.workflowInstanceId,
      },
    });

    // Send notification to assigned user (if not self-assigned)
    if (input.assignedTo && input.assignedTo !== actorId) {
      try {
        const actor = await UserModel.findById(actorId);
        const actorName = actor ? `${actor.firstName} ${actor.lastName}` : 'Someone';
        const dueDate = new Date(input.dueAt).toLocaleDateString('en-US', {
          month: 'short',
          day: 'numeric',
          year: 'numeric',
        });

        await notificationService.send({
          organizationId: input.organizationId,
          userId: input.assignedTo,
          type: 'task_assigned',
          title: 'New Task Assigned',
          message: `${actorName} assigned you a task: "${input.title}" (due ${dueDate})`,
          entityType: 'task',
          entityId: task._id.toString(),
          link: `/tasks/${task._id.toString()}`,
          triggeredBy: actorId,
        });
      } catch (err) {
        console.error('[TaskService] Failed to send task assignment notification:', err);
      }
    }

    // Fire workflow trigger for task_created (async, non-blocking)
    // Only fire if this task is not created by a workflow (to avoid infinite loops)
    if (!input.workflowInstanceId) {
      const relatedEntityId = input.leadId || input.contactId || input.assetId || undefined;
      const relatedEntityType = input.leadId ? 'lead' : input.contactId ? 'contact' : input.assetId ? 'asset' : undefined;

      workflowTriggerService.fire('task_created', {
        organizationId: input.organizationId,
        actorId,
        entityId: task._id.toString(),
        entityType: 'task',
        relatedEntityId,
        relatedEntityType,
        metadata: {
          title: input.title,
          priority: input.priority,
        },
      }).catch((err) => {
        console.error('[TaskService] Failed to fire task_created workflow trigger:', err);
      });
    }

    return task;
  }

  async getById(id: string, organizationId: string, userId?: string): Promise<TaskDocument> {
    const task = await TaskModel.findOne({ _id: id, organizationId })
      .populate('assignedTo', 'firstName lastName email')
      .populate('createdBy', 'firstName lastName email')
      .populate('completedBy', 'firstName lastName')
      .populate('teamId', 'name color')
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('leadId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('eventId', 'title startTime')
      .populate('documentId', 'title type')
      .populate('invoiceId', 'invoiceNumber status')
      .populate('assetId', 'name type');
    if (!task) {
      throw new NotFoundError('Task');
    }

    // Check access if userId is provided and task is private
    if (userId && task.isPrivate) {
      const isAssignee = task.assignedTo?.toString() === userId || (task.assignedTo as any)?._id?.toString() === userId;
      const isCreator = task.createdBy?.toString() === userId || (task.createdBy as any)?._id?.toString() === userId;

      // Check team membership
      let isTeamMember = false;
      if (task.teamId) {
        const team = await TeamModel.findOne({
          _id: task.teamId,
          memberIds: userId,
          isActive: true,
        });
        isTeamMember = !!team;
      }

      if (!isAssignee && !isCreator && !isTeamMember) {
        throw new NotFoundError('Task');
      }
    }

    return task;
  }

  async query(query: TaskQuery): Promise<{ tasks: TaskDocument[]; total: number }> {
    const {
      organizationId,
      userId,
      assignedTo,
      createdBy,
      status,
      priority,
      workflowInstanceId,
      teamId,
      contactId,
      leadId,
      overdue,
      dueBefore,
      dueAfter,
      page = 1,
      limit = 20,
      sortBy = 'dueAt',
      sortOrder = 'asc',
    } = query;

    // Get user's teams for team-based filtering
    const userTeams = await TeamModel.find({
      organizationId,
      memberIds: userId,
      isActive: true,
    }).select('_id');
    const userTeamIds = userTeams.map(t => t._id);

    // Build privacy filter: user can see tasks where:
    // 1. Task is not private (isPrivate = false), OR
    // 2. User is the assignee, OR
    // 3. User is the creator, OR
    // 4. Task is assigned to a team the user belongs to
    const privacyFilter = {
      $or: [
        { isPrivate: { $ne: true } }, // Not private
        { assignedTo: userId }, // User is assignee
        { createdBy: userId }, // User is creator
        ...(userTeamIds.length > 0 ? [{ teamId: { $in: userTeamIds } }] : []),
      ],
    };

    const filter: any = {
      organizationId,
      ...privacyFilter,
    };

    if (assignedTo) filter.assignedTo = assignedTo;
    if (createdBy) filter.createdBy = createdBy;
    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (workflowInstanceId) filter.workflowInstanceId = workflowInstanceId;
    if (teamId) filter.teamId = teamId;
    if (contactId) filter.contactId = contactId;
    if (leadId) filter.leadId = leadId;

    if (overdue) {
      filter.dueAt = { $lt: new Date() };
      filter.status = { $nin: ['completed'] };
    } else {
      if (dueBefore) {
        filter.dueAt = { ...filter.dueAt, $lte: dueBefore };
      }
      if (dueAfter) {
        filter.dueAt = { ...filter.dueAt, $gte: dueAfter };
      }
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [tasks, total] = await Promise.all([
      TaskModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('assignedTo', 'firstName lastName')
        .populate('createdBy', 'firstName lastName')
        .populate('teamId', 'name color')
        .populate('contactId', 'attributes.firstName attributes.lastName')
        .populate('leadId', 'attributes.firstName attributes.lastName')
        .populate('eventId', 'title startTime')
        .populate('documentId', 'title type')
        .populate('invoiceId', 'invoiceNumber status')
        .populate('assetId', 'name type')
        .exec(),
      TaskModel.countDocuments(filter),
    ]);

    return { tasks, total };
  }

  async getMyTasks(
    organizationId: string,
    userId: string,
    status?: TaskStatus,
    page: number = 1,
    limit: number = 20
  ): Promise<{ tasks: TaskDocument[]; total: number }> {
    return this.query({
      organizationId,
      userId, // For privacy filtering
      assignedTo: userId,
      status,
      page,
      limit,
      sortBy: 'dueAt',
      sortOrder: 'asc',
    });
  }

  async getOverdueTasks(
    organizationId: string,
    userId: string,
    assignedTo?: string
  ): Promise<TaskDocument[]> {
    // Get user's teams for team-based filtering
    const userTeams = await TeamModel.find({
      organizationId,
      memberIds: userId,
      isActive: true,
    }).select('_id');
    const userTeamIds = userTeams.map(t => t._id);

    const filter: any = {
      organizationId,
      dueAt: { $lt: new Date() },
      status: { $nin: ['completed'] },
      $or: [
        { isPrivate: { $ne: true } },
        { assignedTo: userId },
        { createdBy: userId },
        ...(userTeamIds.length > 0 ? [{ teamId: { $in: userTeamIds } }] : []),
      ],
    };
    if (assignedTo) {
      filter.assignedTo = assignedTo;
    }

    return TaskModel.find(filter)
      .sort({ dueAt: 1 })
      .populate('assignedTo', 'firstName lastName')
      .populate('createdBy', 'firstName lastName')
      .populate('teamId', 'name color')
      .exec();
  }

  async update(
    id: string,
    organizationId: string,
    input: UpdateTaskInput,
    actorId: string
  ): Promise<TaskDocument> {
    const task = await TaskModel.findOne({ _id: id, organizationId });
    if (!task) {
      throw new NotFoundError('Task');
    }

    if (task.status === 'completed') {
      throw new ValidationError('Cannot update completed task');
    }

    const updateFields: any = {};
    if (input.title !== undefined) updateFields.title = input.title;
    if (input.description !== undefined) updateFields.description = input.description;
    if (input.assignedTo !== undefined) updateFields.assignedTo = input.assignedTo;
    if (input.priority !== undefined) updateFields.priority = input.priority;
    if (input.dueAt !== undefined) updateFields.dueAt = input.dueAt;

    // Use findOneAndUpdate to avoid full document validation (handles legacy tasks without createdBy)
    const updatedTask = await TaskModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: updateFields },
      { new: true }
    );
    if (!updatedTask) {
      throw new NotFoundError('Task');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'task.update',
      entityType: 'task',
      entityId: id,
      metadata: { changes: input },
    });

    return updatedTask;
  }

  async startTask(
    id: string,
    organizationId: string,
    actorId: string
  ): Promise<TaskDocument> {
    const task = await TaskModel.findOne({ _id: id, organizationId });
    if (!task) {
      throw new NotFoundError('Task');
    }

    if (task.status !== 'pending') {
      throw new ValidationError(`Cannot start task with status: ${task.status}`);
    }

    // Use findOneAndUpdate to avoid full document validation (handles legacy tasks without createdBy)
    const updatedTask = await TaskModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: { status: 'in_progress', startedAt: new Date() } },
      { new: true }
    );
    if (!updatedTask) {
      throw new NotFoundError('Task');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'task.start',
      entityType: 'task',
      entityId: id,
      metadata: {},
    });

    return updatedTask;
  }

  async completeTask(
    id: string,
    organizationId: string,
    actorId: string
  ): Promise<TaskDocument> {
    const task = await TaskModel.findOne({ _id: id, organizationId });
    if (!task) {
      throw new NotFoundError('Task');
    }

    if (task.status === 'completed') {
      throw new ValidationError('Task already completed');
    }

    const updateFields: any = {
      status: 'completed',
      completedAt: new Date(),
      completedBy: actorId,
    };
    if (!task.startedAt) {
      updateFields.startedAt = new Date();
    }

    // Use findOneAndUpdate to avoid full document validation (handles legacy tasks without createdBy)
    const updatedTask = await TaskModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: updateFields },
      { new: true }
    );
    if (!updatedTask) {
      throw new NotFoundError('Task');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'task.complete',
      entityType: 'task',
      entityId: id,
      metadata: {},
    });

    // Send notification to task creator/workflow owner if different from completer
    const originalAssignee = task.assignedTo?.toString();
    if (originalAssignee && originalAssignee !== actorId) {
      try {
        const actor = await UserModel.findById(actorId);
        const actorName = actor ? `${actor.firstName} ${actor.lastName}` : 'Someone';

        await notificationService.send({
          organizationId,
          userId: originalAssignee,
          type: 'task_completed',
          title: 'Task Completed',
          message: `${actorName} completed the task: "${task.title}"`,
          entityType: 'task',
          entityId: id,
          link: `/tasks/${id}`,
          triggeredBy: actorId,
        });
      } catch (err) {
        console.error('[TaskService] Failed to send task completion notification:', err);
      }
    }

    // Fire workflow trigger for task_completed (async, non-blocking)
    const relatedEntityId = task.leadId?.toString() || task.contactId?.toString() || task.assetId?.toString() || undefined;
    const relatedEntityType = task.leadId ? 'lead' : task.contactId ? 'contact' : task.assetId ? 'asset' : undefined;

    workflowTriggerService.fire('task_completed', {
      organizationId,
      actorId,
      entityId: id,
      entityType: 'task',
      relatedEntityId,
      relatedEntityType,
      metadata: {
        title: task.title,
        priority: task.priority,
      },
    }).catch((err) => {
      console.error('[TaskService] Failed to fire task_completed workflow trigger:', err);
    });

    return updatedTask;
  }

  async reopenTask(
    id: string,
    organizationId: string,
    actorId: string
  ): Promise<TaskDocument> {
    const task = await TaskModel.findOne({ _id: id, organizationId });
    if (!task) {
      throw new NotFoundError('Task');
    }

    if (task.status !== 'completed') {
      throw new ValidationError('Can only reopen completed tasks');
    }

    // Use findOneAndUpdate to avoid full document validation (handles legacy tasks without createdBy)
    const updatedTask = await TaskModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: { status: 'in_progress' }, $unset: { completedAt: 1, completedBy: 1 } },
      { new: true }
    );
    if (!updatedTask) {
      throw new NotFoundError('Task');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'task.reopen',
      entityType: 'task',
      entityId: id,
      metadata: {},
    });

    return updatedTask;
  }

  async blockTask(
    id: string,
    organizationId: string,
    reason: string,
    actorId: string
  ): Promise<TaskDocument> {
    const task = await TaskModel.findOne({ _id: id, organizationId });
    if (!task) {
      throw new NotFoundError('Task');
    }

    if (task.status === 'completed') {
      throw new ValidationError('Cannot block completed task');
    }

    // Use findOneAndUpdate to avoid full document validation (handles legacy tasks without createdBy)
    const updatedTask = await TaskModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: { status: 'blocked', blockedReason: reason } },
      { new: true }
    );
    if (!updatedTask) {
      throw new NotFoundError('Task');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'task.block',
      entityType: 'task',
      entityId: id,
      metadata: { reason },
    });

    return updatedTask;
  }

  async unblockTask(
    id: string,
    organizationId: string,
    actorId: string
  ): Promise<TaskDocument> {
    const task = await TaskModel.findOne({ _id: id, organizationId });
    if (!task) {
      throw new NotFoundError('Task');
    }

    if (task.status !== 'blocked') {
      throw new ValidationError('Task is not blocked');
    }

    const newStatus = task.startedAt ? 'in_progress' : 'pending';

    // Use findOneAndUpdate to avoid full document validation (handles legacy tasks without createdBy)
    const updatedTask = await TaskModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: { status: newStatus }, $unset: { blockedReason: 1 } },
      { new: true }
    );
    if (!updatedTask) {
      throw new NotFoundError('Task');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'task.unblock',
      entityType: 'task',
      entityId: id,
      metadata: {},
    });

    return updatedTask;
  }

  async reassignTask(
    id: string,
    organizationId: string,
    newAssigneeId: string,
    actorId: string
  ): Promise<TaskDocument> {
    const task = await TaskModel.findOne({ _id: id, organizationId });
    if (!task) {
      throw new NotFoundError('Task');
    }

    if (task.status === 'completed') {
      throw new ValidationError('Cannot reassign completed task');
    }

    const oldAssigneeId = task.assignedTo.toString();

    // Use findOneAndUpdate to avoid full document validation (handles legacy tasks without createdBy)
    const updatedTask = await TaskModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: { assignedTo: newAssigneeId } },
      { new: true }
    );
    if (!updatedTask) {
      throw new NotFoundError('Task');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'task.reassign',
      entityType: 'task',
      entityId: id,
      metadata: { oldAssigneeId, newAssigneeId },
    });

    // Send notification to new assignee
    if (newAssigneeId !== actorId) {
      try {
        const actor = await UserModel.findById(actorId);
        const actorName = actor ? `${actor.firstName} ${actor.lastName}` : 'Someone';
        const dueDate = task.dueAt
          ? new Date(task.dueAt).toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
            })
          : 'No due date';

        await notificationService.send({
          organizationId,
          userId: newAssigneeId,
          type: 'task_assigned',
          title: 'Task Assigned to You',
          message: `${actorName} assigned you a task: "${task.title}" (due ${dueDate})`,
          entityType: 'task',
          entityId: id,
          link: `/tasks/${id}`,
          triggeredBy: actorId,
        });
      } catch (err) {
        console.error('[TaskService] Failed to send task reassignment notification:', err);
      }
    }

    return updatedTask;
  }

  // ============ Notes ============

  async addNote(input: CreateNoteInput): Promise<TaskNoteDocument> {
    // Verify task exists
    const task = await TaskModel.findOne({
      _id: input.taskId,
      organizationId: input.organizationId,
    });
    if (!task) {
      throw new NotFoundError('Task');
    }

    const note = await TaskNoteModel.create({
      organizationId: input.organizationId,
      taskId: input.taskId,
      authorId: input.authorId,
      content: input.content,
    });

    return note;
  }

  async getNotes(
    taskId: string,
    organizationId: string
  ): Promise<TaskNoteDocument[]> {
    return TaskNoteModel.find({ organizationId, taskId })
      .sort({ createdAt: -1 })
      .populate('authorId', 'firstName lastName')
      .exec();
  }

  async updateNote(
    noteId: string,
    taskId: string,
    organizationId: string,
    input: UpdateNoteInput
  ): Promise<TaskNoteDocument> {
    const note = await TaskNoteModel.findOne({
      _id: noteId,
      taskId,
      organizationId,
    });
    if (!note) {
      throw new NotFoundError('Task note');
    }

    if (input.content !== undefined) note.content = input.content;
    if (input.isStarred !== undefined) note.isStarred = input.isStarred;
    if (input.isCompleted !== undefined) note.isCompleted = input.isCompleted;

    await note.save();
    return note.populate('authorId', 'firstName lastName');
  }

  async deleteNote(
    noteId: string,
    taskId: string,
    organizationId: string
  ): Promise<void> {
    const result = await TaskNoteModel.deleteOne({
      _id: noteId,
      taskId,
      organizationId,
    });
    if (result.deletedCount === 0) {
      throw new NotFoundError('Task note');
    }
  }

  // ============ Stats ============

  async getCountsByStatus(
    organizationId: string,
    userId: string,
    assignedTo?: string
  ): Promise<Map<string, number>> {
    // Get user's teams for team-based filtering
    const userTeams = await TeamModel.find({
      organizationId,
      memberIds: userId,
      isActive: true,
    }).select('_id');
    const userTeamIds = userTeams.map(t => t._id);

    const match: any = {
      organizationId,
      $or: [
        { isPrivate: { $ne: true } },
        { assignedTo: userId },
        { createdBy: userId },
        ...(userTeamIds.length > 0 ? [{ teamId: { $in: userTeamIds } }] : []),
      ],
    };
    if (assignedTo) {
      match.assignedTo = assignedTo;
    }

    const results = await TaskModel.aggregate([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    results.forEach((r) => {
      countMap.set(r._id, r.count);
    });

    return countMap;
  }

  async getCountsByPriority(
    organizationId: string,
    userId: string,
    assignedTo?: string
  ): Promise<Map<string, number>> {
    // Get user's teams for team-based filtering
    const userTeams = await TeamModel.find({
      organizationId,
      memberIds: userId,
      isActive: true,
    }).select('_id');
    const userTeamIds = userTeams.map(t => t._id);

    const match: any = {
      organizationId,
      status: { $ne: 'completed' },
      $or: [
        { isPrivate: { $ne: true } },
        { assignedTo: userId },
        { createdBy: userId },
        ...(userTeamIds.length > 0 ? [{ teamId: { $in: userTeamIds } }] : []),
      ],
    };
    if (assignedTo) {
      match.assignedTo = assignedTo;
    }

    const results = await TaskModel.aggregate([
      { $match: match },
      { $group: { _id: '$priority', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    results.forEach((r) => {
      countMap.set(r._id, r.count);
    });

    return countMap;
  }

  async getOverdueCount(
    organizationId: string,
    userId: string,
    assignedTo?: string
  ): Promise<number> {
    // Get user's teams for team-based filtering
    const userTeams = await TeamModel.find({
      organizationId,
      memberIds: userId,
      isActive: true,
    }).select('_id');
    const userTeamIds = userTeams.map(t => t._id);

    const filter: any = {
      organizationId,
      dueAt: { $lt: new Date() },
      status: { $nin: ['completed'] },
      $or: [
        { isPrivate: { $ne: true } },
        { assignedTo: userId },
        { createdBy: userId },
        ...(userTeamIds.length > 0 ? [{ teamId: { $in: userTeamIds } }] : []),
      ],
    };
    if (assignedTo) {
      filter.assignedTo = assignedTo;
    }

    return TaskModel.countDocuments(filter);
  }

  async getDueTodayCount(
    organizationId: string,
    userId: string,
    assignedTo?: string
  ): Promise<number> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Get user's teams for team-based filtering
    const userTeams = await TeamModel.find({
      organizationId,
      memberIds: userId,
      isActive: true,
    }).select('_id');
    const userTeamIds = userTeams.map(t => t._id);

    const filter: any = {
      organizationId,
      dueAt: { $gte: today, $lt: tomorrow },
      status: { $nin: ['completed'] },
      $or: [
        { isPrivate: { $ne: true } },
        { assignedTo: userId },
        { createdBy: userId },
        ...(userTeamIds.length > 0 ? [{ teamId: { $in: userTeamIds } }] : []),
      ],
    };
    if (assignedTo) {
      filter.assignedTo = assignedTo;
    }

    return TaskModel.countDocuments(filter);
  }

  async getTasksForWorkflow(
    workflowInstanceId: string,
    organizationId: string
  ): Promise<TaskDocument[]> {
    return TaskModel.find({ workflowInstanceId, organizationId })
      .sort({ createdAt: 1 })
      .populate('assignedTo', 'firstName lastName')
      .exec();
  }

  // ============ Subtasks ============

  async addSubtask(
    taskId: string,
    organizationId: string,
    title: string,
    actorId: string
  ): Promise<TaskDocument> {
    const task = await this.getById(taskId, organizationId, actorId);

    const subtasks = task.subtasks || [];
    const maxOrder = subtasks.length > 0 ? Math.max(...subtasks.map(s => s.order)) : -1;

    const newSubtask = {
      id: crypto.randomUUID(),
      title,
      completed: false,
      order: maxOrder + 1,
    };

    const updatedTask = await TaskModel.findOneAndUpdate(
      { _id: taskId, organizationId },
      { $push: { subtasks: newSubtask } },
      { new: true }
    )
      .populate('assignedTo', 'firstName lastName email')
      .populate('createdBy', 'firstName lastName email')
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('leadId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('eventId', 'title startTime')
      .populate('documentId', 'title type')
      .populate('invoiceId', 'invoiceNumber status')
      .populate('assetId', 'name type');

    if (!updatedTask) {
      throw new NotFoundError('Task');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'task.subtask.add',
      entityType: 'task',
      entityId: taskId,
      metadata: { subtaskId: newSubtask.id, title },
    });

    return updatedTask;
  }

  async toggleSubtask(
    taskId: string,
    organizationId: string,
    subtaskId: string,
    actorId: string
  ): Promise<TaskDocument> {
    const task = await this.getById(taskId, organizationId, actorId);
    const subtask = task.subtasks?.find(s => s.id === subtaskId);

    if (!subtask) {
      throw new NotFoundError('Subtask');
    }

    const newCompleted = !subtask.completed;

    const updatedTask = await TaskModel.findOneAndUpdate(
      { _id: taskId, organizationId, 'subtasks.id': subtaskId },
      {
        $set: {
          'subtasks.$.completed': newCompleted,
          'subtasks.$.completedAt': newCompleted ? new Date() : null,
        },
      },
      { new: true }
    )
      .populate('assignedTo', 'firstName lastName email')
      .populate('createdBy', 'firstName lastName email')
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('leadId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('eventId', 'title startTime')
      .populate('documentId', 'title type')
      .populate('invoiceId', 'invoiceNumber status')
      .populate('assetId', 'name type');

    if (!updatedTask) {
      throw new NotFoundError('Task');
    }

    return updatedTask;
  }

  async updateSubtask(
    taskId: string,
    organizationId: string,
    subtaskId: string,
    input: { title?: string; completed?: boolean },
    actorId: string
  ): Promise<TaskDocument> {
    const task = await this.getById(taskId, organizationId, actorId);
    const subtask = task.subtasks?.find(s => s.id === subtaskId);

    if (!subtask) {
      throw new NotFoundError('Subtask');
    }

    const updateFields: any = {};
    if (input.title !== undefined) {
      updateFields['subtasks.$.title'] = input.title;
    }
    if (input.completed !== undefined) {
      updateFields['subtasks.$.completed'] = input.completed;
      updateFields['subtasks.$.completedAt'] = input.completed ? new Date() : null;
    }

    const updatedTask = await TaskModel.findOneAndUpdate(
      { _id: taskId, organizationId, 'subtasks.id': subtaskId },
      { $set: updateFields },
      { new: true }
    )
      .populate('assignedTo', 'firstName lastName email')
      .populate('createdBy', 'firstName lastName email')
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('leadId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('eventId', 'title startTime')
      .populate('documentId', 'title type')
      .populate('invoiceId', 'invoiceNumber status')
      .populate('assetId', 'name type');

    if (!updatedTask) {
      throw new NotFoundError('Task');
    }

    return updatedTask;
  }

  async deleteSubtask(
    taskId: string,
    organizationId: string,
    subtaskId: string,
    actorId: string
  ): Promise<TaskDocument> {
    const task = await this.getById(taskId, organizationId, actorId);
    const subtask = task.subtasks?.find(s => s.id === subtaskId);

    if (!subtask) {
      throw new NotFoundError('Subtask');
    }

    const updatedTask = await TaskModel.findOneAndUpdate(
      { _id: taskId, organizationId },
      { $pull: { subtasks: { id: subtaskId } } },
      { new: true }
    )
      .populate('assignedTo', 'firstName lastName email')
      .populate('createdBy', 'firstName lastName email')
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('leadId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('eventId', 'title startTime')
      .populate('documentId', 'title type')
      .populate('invoiceId', 'invoiceNumber status')
      .populate('assetId', 'name type');

    if (!updatedTask) {
      throw new NotFoundError('Task');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'task.subtask.delete',
      entityType: 'task',
      entityId: taskId,
      metadata: { subtaskId },
    });

    return updatedTask;
  }

  async reorderSubtasks(
    taskId: string,
    organizationId: string,
    subtaskIds: string[],
    actorId: string
  ): Promise<TaskDocument> {
    const task = await this.getById(taskId, organizationId, actorId);

    if (!task.subtasks || task.subtasks.length === 0) {
      throw new ValidationError('Task has no subtasks to reorder');
    }

    // Create new subtasks array with updated order
    const reorderedSubtasks = subtaskIds.map((id, index) => {
      const subtask = task.subtasks!.find(s => s.id === id);
      if (!subtask) {
        throw new ValidationError(`Subtask ${id} not found`);
      }
      return { ...subtask, order: index };
    });

    const updatedTask = await TaskModel.findOneAndUpdate(
      { _id: taskId, organizationId },
      { $set: { subtasks: reorderedSubtasks } },
      { new: true }
    )
      .populate('assignedTo', 'firstName lastName email')
      .populate('createdBy', 'firstName lastName email')
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('leadId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('eventId', 'title startTime')
      .populate('documentId', 'title type')
      .populate('invoiceId', 'invoiceNumber status')
      .populate('assetId', 'name type');

    if (!updatedTask) {
      throw new NotFoundError('Task');
    }

    return updatedTask;
  }
}

export const taskService = new TaskService();
