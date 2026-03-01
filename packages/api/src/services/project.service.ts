import {
  ProjectModel,
  ProjectDocument,
  ProjectMilestoneModel,
  ProjectMilestoneDocument,
  ProjectTaskModel,
  ProjectTaskDocument,
  ProjectCommentModel,
  ProjectCommentDocument,
  ProjectActivityModel,
  ProjectActivityDocument,
  ProjectCategoryModel,
  ProjectCategoryDocument,
} from '../models/schemas/project.schema';
import { UserModel } from '../models/schemas/user.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';
import type {
  ProjectStatus,
  ProjectPhase,
  ProjectActivityAction,
  PaginationParams,
} from '@standard/shared';

// ============ Interfaces ============

interface CreateProjectInput {
  organizationId: string;
  name: string;
  description?: string;
  ownerId: string;
  teamId?: string;
  contactId?: string;
  companyId?: string;
  startDate?: Date;
  targetDate?: Date;
  isClientVisible?: boolean;
  tags?: string[];
  categoryId?: string;
  createdBy: string;
}

interface UpdateProjectInput {
  name?: string;
  description?: string;
  status?: ProjectStatus;
  ownerId?: string;
  teamId?: string | null;
  contactId?: string | null;
  companyId?: string | null;
  startDate?: Date | null;
  targetDate?: Date | null;
  isClientVisible?: boolean;
  tags?: string[];
  categoryId?: string | null;
}

interface ProjectQuery extends PaginationParams {
  organizationId: string;
  status?: ProjectStatus | ProjectStatus[];
  ownerId?: string;
  teamId?: string;
  contactId?: string;
  categoryId?: string;
  search?: string;
  isClientVisible?: boolean;
}

interface CreateTaskInput {
  organizationId: string;
  projectId: string;
  phaseId?: string;
  title: string;
  description?: string;
  assignedTo?: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  dueAt?: Date;
  ticketId?: string;
  createdBy: string;
}

interface UpdateTaskInput {
  title?: string;
  description?: string;
  status?: 'pending' | 'in_progress' | 'completed' | 'blocked';
  assignedTo?: string | null;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  dueAt?: Date | null;
  phaseId?: string | null;
  order?: number;
  checklist?: Array<{ id: string; text: string; isCompleted: boolean }>;
}

interface AddCommentInput {
  organizationId: string;
  projectId: string;
  taskId?: string;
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

class ProjectService {
  // ============ Projects ============

  async create(input: CreateProjectInput, actorId: string): Promise<ProjectDocument> {
    const project = await ProjectModel.create({
      organizationId: input.organizationId,
      name: input.name,
      description: input.description,
      status: 'planning',
      ownerId: input.ownerId,
      teamId: input.teamId,
      contactId: input.contactId,
      companyId: input.companyId,
      startDate: input.startDate,
      targetDate: input.targetDate,
      phases: [],
      isClientVisible: input.isClientVisible ?? false,
      createdBy: input.createdBy,
      lastActivityAt: new Date(),
      totalTasks: 0,
      completedTasks: 0,
      progressPercent: 0,
      tags: input.tags || [],
    });

    await this.logActivity(
      input.organizationId,
      project._id.toString(),
      actorId,
      'user',
      'created'
    );

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'project.create',
      entityType: 'project',
      entityId: project._id.toString(),
      metadata: { name: input.name },
    });

    return project;
  }

  async getById(id: string, organizationId: string): Promise<ProjectDocument> {
    const project = await ProjectModel.findOne({ _id: id, organizationId })
      .populate('ownerId', 'firstName lastName email')
      .populate('createdBy', 'firstName lastName email')
      .populate('teamId', 'name color')
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('companyId', 'attributes.name');

    if (!project) {
      throw new NotFoundError('Project');
    }

    return project;
  }

  async query(params: ProjectQuery): Promise<{ projects: ProjectDocument[]; total: number }> {
    const {
      organizationId,
      status,
      ownerId,
      teamId,
      contactId,
      categoryId,
      search,
      isClientVisible,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = params;

    const filter: any = { organizationId };

    if (status) {
      filter.status = Array.isArray(status) ? { $in: status } : status;
    }
    if (ownerId) filter.ownerId = ownerId;
    if (teamId) filter.teamId = teamId;
    if (contactId) filter.contactId = contactId;
    if (categoryId) filter.categoryId = categoryId;
    if (isClientVisible !== undefined) filter.isClientVisible = isClientVisible;
    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const skip = (page - 1) * limit;
    const sort: any = { [sortBy]: sortOrder === 'asc' ? 1 : -1 };

    const [projects, total] = await Promise.all([
      ProjectModel.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('ownerId', 'firstName lastName')
        .populate('contactId', 'attributes.firstName attributes.lastName')
        .populate('categoryId', 'name color icon'),
      ProjectModel.countDocuments(filter),
    ]);

    return { projects, total };
  }

  async update(
    id: string,
    organizationId: string,
    input: UpdateProjectInput,
    actorId: string
  ): Promise<ProjectDocument> {
    const project = await ProjectModel.findOne({ _id: id, organizationId });
    if (!project) {
      throw new NotFoundError('Project');
    }

    const oldStatus = project.status;

    // Apply updates
    Object.keys(input).forEach((key) => {
      const value = (input as any)[key];
      if (value === null) {
        (project as any)[key] = undefined;
      } else if (value !== undefined) {
        (project as any)[key] = value;
      }
    });

    // Handle status-specific timestamps
    if (input.status === 'completed' && oldStatus !== 'completed') {
      project.completedAt = new Date();
    }

    project.lastActivityAt = new Date();
    await project.save();

    // Log activities for changes
    if (input.status && input.status !== oldStatus) {
      await this.logActivity(organizationId, id, actorId, 'user', 'status_changed', oldStatus, input.status);

      // Notify contact if project completed and client visible
      if (input.status === 'completed' && project.isClientVisible && project.contactId) {
        // Could send email notification here
      }
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'project.update',
      entityType: 'project',
      entityId: id,
      metadata: { updates: input },
    });

    return this.getById(id, organizationId);
  }

  async delete(id: string, organizationId: string, actorId: string): Promise<void> {
    const project = await ProjectModel.findOne({ _id: id, organizationId });
    if (!project) {
      throw new NotFoundError('Project');
    }

    // Delete related data
    await Promise.all([
      ProjectMilestoneModel.deleteMany({ projectId: id }),
      ProjectTaskModel.deleteMany({ projectId: id }),
      ProjectCommentModel.deleteMany({ projectId: id }),
      ProjectActivityModel.deleteMany({ projectId: id }),
      project.deleteOne(),
    ]);

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'project.delete',
      entityType: 'project',
      entityId: id,
      metadata: { name: project.name },
    });
  }

  // ============ Phases ============

  async addPhase(
    projectId: string,
    organizationId: string,
    phase: Omit<ProjectPhase, 'id'>,
    actorId: string
  ): Promise<ProjectDocument> {
    const project = await ProjectModel.findOne({ _id: projectId, organizationId });
    if (!project) {
      throw new NotFoundError('Project');
    }

    const newPhase: ProjectPhase = {
      id: `phase_${Date.now()}`,
      ...phase,
      status: 'pending',
    };

    project.phases.push(newPhase as any);
    project.lastActivityAt = new Date();
    await project.save();

    return this.getById(projectId, organizationId);
  }

  async updatePhase(
    projectId: string,
    organizationId: string,
    phaseId: string,
    updates: Partial<ProjectPhase>,
    actorId: string
  ): Promise<ProjectDocument> {
    const project = await ProjectModel.findOne({ _id: projectId, organizationId });
    if (!project) {
      throw new NotFoundError('Project');
    }

    const phaseIndex = project.phases.findIndex((p: any) => p.id === phaseId);
    if (phaseIndex === -1) {
      throw new NotFoundError('Phase');
    }

    const oldStatus = (project.phases[phaseIndex] as any).status;
    Object.assign(project.phases[phaseIndex], updates);

    if (updates.status === 'completed' && oldStatus !== 'completed') {
      (project.phases[phaseIndex] as any).completedAt = new Date();
      await this.logActivity(organizationId, projectId, actorId, 'user', 'phase_completed', undefined, (project.phases[phaseIndex] as any).name);
    }

    project.lastActivityAt = new Date();
    await project.save();

    return this.getById(projectId, organizationId);
  }

  async deletePhase(
    projectId: string,
    organizationId: string,
    phaseId: string,
    actorId: string
  ): Promise<ProjectDocument> {
    const project = await ProjectModel.findOne({ _id: projectId, organizationId });
    if (!project) {
      throw new NotFoundError('Project');
    }

    project.phases = project.phases.filter((p: any) => p.id !== phaseId) as any;
    project.lastActivityAt = new Date();
    await project.save();

    // Move tasks from deleted phase to no phase
    await ProjectTaskModel.updateMany(
      { projectId, phaseId, organizationId },
      { $unset: { phaseId: 1 } }
    );

    return this.getById(projectId, organizationId);
  }

  // ============ Milestones ============

  async addMilestone(
    projectId: string,
    organizationId: string,
    data: { name: string; description?: string; dueDate?: Date },
    actorId: string
  ): Promise<ProjectMilestoneDocument> {
    const project = await ProjectModel.findOne({ _id: projectId, organizationId });
    if (!project) {
      throw new NotFoundError('Project');
    }

    const maxOrder = await ProjectMilestoneModel.findOne({ projectId })
      .sort({ order: -1 })
      .select('order');

    const milestone = await ProjectMilestoneModel.create({
      organizationId,
      projectId,
      name: data.name,
      description: data.description,
      dueDate: data.dueDate,
      isCompleted: false,
      order: (maxOrder?.order || 0) + 1,
    });

    project.lastActivityAt = new Date();
    await project.save();

    return milestone;
  }

  async completeMilestone(
    milestoneId: string,
    organizationId: string,
    actorId: string
  ): Promise<ProjectMilestoneDocument> {
    const milestone = await ProjectMilestoneModel.findOne({ _id: milestoneId, organizationId });
    if (!milestone) {
      throw new NotFoundError('Milestone');
    }

    milestone.isCompleted = true;
    milestone.completedAt = new Date();
    await milestone.save();

    await this.logActivity(
      organizationId,
      milestone.projectId.toString(),
      actorId,
      'user',
      'milestone_completed',
      undefined,
      milestone.name
    );

    // Update project last activity
    await ProjectModel.updateOne(
      { _id: milestone.projectId },
      { lastActivityAt: new Date() }
    );

    return milestone;
  }

  async getMilestones(projectId: string, organizationId: string): Promise<ProjectMilestoneDocument[]> {
    return ProjectMilestoneModel.find({ projectId, organizationId }).sort({ order: 1 });
  }

  // ============ Tasks ============

  async createTask(input: CreateTaskInput, actorId: string): Promise<ProjectTaskDocument> {
    const project = await ProjectModel.findOne({
      _id: input.projectId,
      organizationId: input.organizationId,
    });
    if (!project) {
      throw new NotFoundError('Project');
    }

    // Get max order for position
    const maxOrder = await ProjectTaskModel.findOne({
      projectId: input.projectId,
      phaseId: input.phaseId || { $exists: false },
    })
      .sort({ order: -1 })
      .select('order');

    const task = await ProjectTaskModel.create({
      organizationId: input.organizationId,
      projectId: input.projectId,
      phaseId: input.phaseId,
      title: input.title,
      description: input.description,
      assignedTo: input.assignedTo,
      status: 'pending',
      priority: input.priority || 'normal',
      dueAt: input.dueAt,
      ticketId: input.ticketId,
      order: (maxOrder?.order || 0) + 1,
      createdBy: input.createdBy,
      checklist: [],
    });

    // Update project task count
    await this.updateProjectProgress(input.projectId);

    // Log activity
    await this.logActivity(
      input.organizationId,
      input.projectId,
      actorId,
      'user',
      'task_created',
      undefined,
      input.title,
      { taskId: task._id.toString() }
    );

    // Notify assignee
    if (input.assignedTo && input.assignedTo !== actorId) {
      const actor = await UserModel.findById(actorId);
      const actorName = actor ? `${actor.firstName} ${actor.lastName}` : 'Someone';

      await notificationService.send({
        organizationId: input.organizationId,
        userId: input.assignedTo,
        type: 'task_assigned',
        title: 'Project Task Assigned',
        message: `${actorName} assigned you a task in "${project.name}": "${input.title}"`,
        entityType: 'project',
        entityId: input.projectId,
        link: `/projects/${input.projectId}`,
        triggeredBy: actorId,
      }).catch((err) => console.error('[ProjectService] Notification error:', err));
    }

    return task.populate('assignedTo', 'firstName lastName');
  }

  async getTasks(projectId: string, organizationId: string, phaseId?: string): Promise<ProjectTaskDocument[]> {
    const filter: any = { projectId, organizationId };
    if (phaseId) filter.phaseId = phaseId;

    return ProjectTaskModel.find(filter)
      .sort({ order: 1 })
      .populate('assignedTo', 'firstName lastName');
  }

  async updateTask(
    taskId: string,
    organizationId: string,
    input: UpdateTaskInput,
    actorId: string
  ): Promise<ProjectTaskDocument> {
    const task = await ProjectTaskModel.findOne({ _id: taskId, organizationId });
    if (!task) {
      throw new NotFoundError('Task');
    }

    const oldStatus = task.status;
    const oldAssignee = task.assignedTo?.toString();

    // Apply updates
    Object.keys(input).forEach((key) => {
      const value = (input as any)[key];
      if (value === null) {
        (task as any)[key] = undefined;
      } else if (value !== undefined) {
        (task as any)[key] = value;
      }
    });

    // Handle completion
    if (input.status === 'completed' && oldStatus !== 'completed') {
      task.completedAt = new Date();
      task.completedBy = actorId as any;

      await this.logActivity(
        organizationId,
        task.projectId.toString(),
        actorId,
        'user',
        'task_completed',
        undefined,
        task.title,
        { taskId }
      );
    }

    // Handle assignment
    if (input.assignedTo !== undefined && input.assignedTo !== oldAssignee) {
      await this.logActivity(
        organizationId,
        task.projectId.toString(),
        actorId,
        'user',
        'task_assigned',
        oldAssignee,
        input.assignedTo || undefined,
        { taskId }
      );

      // Notify new assignee
      if (input.assignedTo && input.assignedTo !== actorId) {
        const [actor, project] = await Promise.all([
          UserModel.findById(actorId),
          ProjectModel.findById(task.projectId),
        ]);
        const actorName = actor ? `${actor.firstName} ${actor.lastName}` : 'Someone';

        await notificationService.send({
          organizationId,
          userId: input.assignedTo,
          type: 'task_assigned',
          title: 'Project Task Assigned',
          message: `${actorName} assigned you a task in "${project?.name}": "${task.title}"`,
          entityType: 'project',
          entityId: task.projectId.toString(),
          link: `/projects/${task.projectId}`,
          triggeredBy: actorId,
        }).catch((err) => console.error('[ProjectService] Notification error:', err));
      }
    }

    await task.save();

    // Update project progress
    await this.updateProjectProgress(task.projectId.toString());

    return task.populate('assignedTo', 'firstName lastName');
  }

  async deleteTask(taskId: string, organizationId: string, actorId: string): Promise<void> {
    const task = await ProjectTaskModel.findOne({ _id: taskId, organizationId });
    if (!task) {
      throw new NotFoundError('Task');
    }

    const projectId = task.projectId.toString();
    await task.deleteOne();

    // Delete task comments
    await ProjectCommentModel.deleteMany({ taskId });

    // Update project progress
    await this.updateProjectProgress(projectId);
  }

  async reorderTasks(
    projectId: string,
    organizationId: string,
    taskOrders: Array<{ taskId: string; order: number; phaseId?: string }>,
    actorId: string
  ): Promise<void> {
    const bulkOps = taskOrders.map((item) => ({
      updateOne: {
        filter: { _id: item.taskId, projectId, organizationId },
        update: { $set: { order: item.order, phaseId: item.phaseId || null } },
      },
    }));

    await ProjectTaskModel.bulkWrite(bulkOps);

    // Update project last activity
    await ProjectModel.updateOne(
      { _id: projectId },
      { lastActivityAt: new Date() }
    );
  }

  // ============ Comments ============

  async addComment(input: AddCommentInput, actorId: string): Promise<ProjectCommentDocument> {
    const project = await ProjectModel.findOne({
      _id: input.projectId,
      organizationId: input.organizationId,
    });
    if (!project) {
      throw new NotFoundError('Project');
    }

    const comment = await ProjectCommentModel.create({
      organizationId: input.organizationId,
      projectId: input.projectId,
      taskId: input.taskId,
      authorId: input.authorId,
      content: input.content,
      isInternal: input.isInternal ?? false,
      attachments: input.attachments?.map((a) => ({
        ...a,
        uploadedAt: new Date(),
        uploadedBy: input.authorId,
      })) || [],
    });

    project.lastActivityAt = new Date();
    await project.save();

    await this.logActivity(
      input.organizationId,
      input.projectId,
      actorId,
      'user',
      'comment_added',
      undefined,
      undefined,
      { taskId: input.taskId }
    );

    return comment.populate('authorId', 'firstName lastName');
  }

  async getComments(
    projectId: string,
    organizationId: string,
    taskId?: string,
    includeInternal = true
  ): Promise<ProjectCommentDocument[]> {
    const filter: any = { projectId, organizationId };
    if (taskId) filter.taskId = taskId;
    if (!includeInternal) filter.isInternal = false;

    return ProjectCommentModel.find(filter)
      .sort({ createdAt: 1 })
      .populate('authorId', 'firstName lastName');
  }

  // ============ Activity ============

  async logActivity(
    organizationId: string,
    projectId: string,
    actorId: string,
    actorType: 'user' | 'system' | 'contact',
    action: ProjectActivityAction,
    oldValue?: string,
    newValue?: string,
    metadata?: Record<string, unknown>
  ): Promise<ProjectActivityDocument> {
    return ProjectActivityModel.create({
      organizationId,
      projectId,
      actorId,
      actorType,
      action,
      oldValue,
      newValue,
      metadata,
    });
  }

  async getActivity(projectId: string, organizationId: string): Promise<ProjectActivityDocument[]> {
    return ProjectActivityModel.find({ projectId, organizationId })
      .sort({ createdAt: -1 })
      .populate('actorId', 'firstName lastName')
      .limit(100);
  }

  // ============ Progress ============

  private async updateProjectProgress(projectId: string): Promise<void> {
    const [totalTasks, completedTasks] = await Promise.all([
      ProjectTaskModel.countDocuments({ projectId }),
      ProjectTaskModel.countDocuments({ projectId, status: 'completed' }),
    ]);

    const progressPercent = totalTasks > 0 ? Math.round((completedTasks / totalTasks) * 100) : 0;

    await ProjectModel.updateOne(
      { _id: projectId },
      {
        totalTasks,
        completedTasks,
        progressPercent,
        lastActivityAt: new Date(),
      }
    );
  }

  // ============ Stats ============

  async getStats(organizationId: string): Promise<{
    planning: number;
    active: number;
    blocked: number;
    completed: number;
    archived: number;
    overdue: number;
  }> {
    const [statusCounts, overdue] = await Promise.all([
      ProjectModel.aggregate([
        { $match: { organizationId: organizationId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      ProjectModel.countDocuments({
        organizationId,
        targetDate: { $lt: new Date() },
        status: { $nin: ['completed', 'archived'] },
      }),
    ]);

    const countMap = Object.fromEntries(
      statusCounts.map((s: any) => [s._id, s.count])
    );

    return {
      planning: countMap.planning || 0,
      active: countMap.active || 0,
      blocked: countMap.blocked || 0,
      completed: countMap.completed || 0,
      archived: countMap.archived || 0,
      overdue,
    };
  }

  // ============ Kanban Board ============

  async getKanbanBoard(
    projectId: string,
    organizationId: string
  ): Promise<{
    phases: Array<{
      id: string;
      name: string;
      tasks: ProjectTaskDocument[];
    }>;
    unassigned: ProjectTaskDocument[];
  }> {
    const project = await ProjectModel.findOne({ _id: projectId, organizationId });
    if (!project) {
      throw new NotFoundError('Project');
    }

    const tasks = await ProjectTaskModel.find({ projectId, organizationId })
      .sort({ order: 1 })
      .populate('assignedTo', 'firstName lastName');

    const phases = project.phases.map((phase: any) => ({
      id: phase.id,
      name: phase.name,
      tasks: tasks.filter((t) => t.phaseId === phase.id),
    }));

    const unassigned = tasks.filter((t) => !t.phaseId);

    return { phases, unassigned };
  }

  // ============ Client Portal ============

  async getClientVisibleProjects(
    organizationId: string,
    contactId: string
  ): Promise<ProjectDocument[]> {
    return ProjectModel.find({
      organizationId,
      contactId,
      isClientVisible: true,
      status: { $ne: 'archived' },
    })
      .sort({ createdAt: -1 })
      .populate('ownerId', 'firstName lastName');
  }

  // ============ Categories ============

  async getCategories(organizationId: string): Promise<ProjectCategoryDocument[]> {
    return ProjectCategoryModel.find({ organizationId })
      .sort({ sortOrder: 1, name: 1 })
      .lean();
  }

  async getCategoryById(
    id: string,
    organizationId: string
  ): Promise<ProjectCategoryDocument> {
    const category = await ProjectCategoryModel.findOne({ _id: id, organizationId });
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
  ): Promise<ProjectCategoryDocument> {
    // Get max sortOrder
    const maxOrder = await ProjectCategoryModel.findOne({ organizationId: input.organizationId })
      .sort({ sortOrder: -1 })
      .select('sortOrder')
      .lean();

    const category = await ProjectCategoryModel.create({
      ...input,
      sortOrder: (maxOrder?.sortOrder ?? -1) + 1,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      userId: actorId,
      action: 'create',
      resource: 'project_category',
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
  ): Promise<ProjectCategoryDocument> {
    const category = await ProjectCategoryModel.findOneAndUpdate(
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
      resource: 'project_category',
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
    const category = await ProjectCategoryModel.findOneAndDelete({ _id: id, organizationId });

    if (!category) {
      throw new NotFoundError('Category not found');
    }

    // Remove category from all projects that have it
    await ProjectModel.updateMany(
      { organizationId, categoryId: id },
      { $unset: { categoryId: '' } }
    );

    await auditService.log({
      organizationId,
      userId: actorId,
      action: 'delete',
      resource: 'project_category',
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

    await ProjectCategoryModel.bulkWrite(bulkOps);

    await auditService.log({
      organizationId,
      userId: actorId,
      action: 'update',
      resource: 'project_category',
      resourceId: 'bulk',
      details: { action: 'reorder', categoryIds },
    });
  }
}

export const projectService = new ProjectService();
