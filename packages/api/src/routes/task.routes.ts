import { Router, Request, Response, NextFunction } from 'express';
import { taskService } from '../services/task.service';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// Helper to transform task for frontend (map populated fields to expected names)
function transformTask(task: any) {
  const obj = task.toObject ? task.toObject() : task;
  return {
    ...obj,
    // Map populated ID fields to their expected names
    assignedToUser: obj.assignedTo,
    contact: obj.contactId,
    lead: obj.leadId,
    event: obj.eventId,
    document: obj.documentId,
    invoice: obj.invoiceId,
    asset: obj.assetId,
  };
}

// All routes require authentication
router.use(authenticate);

// ============ Tasks ============

// Create task (typically called by workflow engine, but can be manual/standalone)
// Tasks are private by default (only visible to assignee and creator)
router.post(
  '/',
  requireCapability('manage_tasks'),
  validate([
    body('workflowInstanceId').optional().isMongoId(),
    body('workflowStepId').optional().isString().trim(),
    body('title').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('assignedTo').isMongoId(),
    body('priority').optional().isIn(['low', 'normal', 'high', 'urgent']),
    body('dueAt').optional().isISO8601().toDate(),
    body('isPrivate').optional().isBoolean(),
    body('teamId').optional().isMongoId(),
    body('contactId').optional().isMongoId(),
    body('leadId').optional().isMongoId(),
    body('eventId').optional().isMongoId(),
    body('documentId').optional().isMongoId(),
    body('invoiceId').optional().isMongoId(),
    body('assetId').optional().isMongoId(),
    body('metadata').optional().isObject(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Get organization settings for privacy defaults
      // Tasks default to true (private) unless org setting says otherwise
      let isPrivate = req.body.isPrivate;
      if (isPrivate === undefined) {
        const org = await OrganizationModel.findById(req.auth!.organizationId).select('settings.privacy');
        // Default to true (private) - only use org setting if tasksPrivateByDefault is explicitly false
        isPrivate = org?.settings?.privacy?.tasksPrivateByDefault !== false;
      }

      const task = await taskService.create(
        {
          organizationId: req.auth!.organizationId,
          createdBy: req.auth!.userId,
          ...req.body,
          isPrivate,
        },
        req.auth!.userId
      );
      sendCreated(res, task);
    } catch (error) {
      next(error);
    }
  }
);

// Query tasks
// Privacy: Only shows tasks the user can access (public, or private where they're assignee/creator/team member)
router.get(
  '/',
  requireCapability('view_tasks'),
  validate([
    query('assignedTo').optional().isMongoId(),
    query('createdBy').optional().isMongoId(),
    query('status').optional().isIn(['pending', 'in_progress', 'completed', 'blocked']),
    query('priority').optional().isIn(['low', 'normal', 'high', 'urgent']),
    query('workflowInstanceId').optional().isMongoId(),
    query('teamId').optional().isMongoId(),
    query('contactId').optional().isMongoId(),
    query('leadId').optional().isMongoId(),
    query('overdue').optional().isBoolean().toBoolean(),
    query('dueBefore').optional().isISO8601().toDate(),
    query('dueAfter').optional().isISO8601().toDate(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 500 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;
      const result = await taskService.query({
        organizationId: req.auth!.organizationId,
        userId: req.auth!.userId, // For privacy filtering
        assignedTo: req.query.assignedTo as string,
        createdBy: req.query.createdBy as string,
        status: req.query.status as any,
        priority: req.query.priority as any,
        workflowInstanceId: req.query.workflowInstanceId as string,
        teamId: req.query.teamId as string,
        contactId: req.query.contactId as string,
        leadId: req.query.leadId as string,
        overdue: req.query.overdue as unknown as boolean,
        dueBefore: req.query.dueBefore as unknown as Date,
        dueAfter: req.query.dueAfter as unknown as Date,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, {
        tasks: result.tasks,
        meta: {
          total: result.total,
          page,
          limit,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get my tasks
router.get(
  '/my',
  requireCapability('view_tasks'),
  validate([
    query('status').optional().isIn(['pending', 'in_progress', 'completed', 'blocked']),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 500 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;
      const result = await taskService.getMyTasks(
        req.auth!.organizationId,
        req.auth!.userId,
        req.query.status as any,
        page,
        limit
      );
      sendSuccess(res, {
        tasks: result.tasks,
        meta: {
          total: result.total,
          page,
          limit,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get overdue tasks (privacy enforced)
router.get(
  '/overdue',
  requireCapability('view_tasks'),
  validate([query('assignedTo').optional().isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tasks = await taskService.getOverdueTasks(
        req.auth!.organizationId,
        req.auth!.userId,
        req.query.assignedTo as string
      );
      sendSuccess(res, tasks);
    } catch (error) {
      next(error);
    }
  }
);

// Get task by ID (privacy enforced: user must have access)
router.get(
  '/:id',
  requireCapability('view_tasks'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.getById(req.params.id, req.auth!.organizationId, req.auth!.userId);
      sendSuccess(res, transformTask(task));
    } catch (error) {
      next(error);
    }
  }
);

// Update task
router.patch(
  '/:id',
  requireCapability('manage_tasks'),
  validate([
    param('id').isMongoId(),
    body('title').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('assignedTo').optional().isMongoId(),
    body('priority').optional().isIn(['low', 'normal', 'high', 'urgent']),
    body('dueAt').optional().isISO8601().toDate(),
    body('isPrivate').optional().isBoolean(),
    body('teamId').optional().isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.update(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, task);
    } catch (error) {
      next(error);
    }
  }
);

// Start task
router.post(
  '/:id/start',
  requireCapability('complete_tasks'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.startTask(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, task);
    } catch (error) {
      next(error);
    }
  }
);

// Complete task
router.post(
  '/:id/complete',
  requireCapability('complete_tasks'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.completeTask(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, task);
    } catch (error) {
      next(error);
    }
  }
);

// Reopen task (mark as in progress again)
router.post(
  '/:id/reopen',
  requireCapability('complete_tasks'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.reopenTask(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, task);
    } catch (error) {
      next(error);
    }
  }
);

// Block task
router.post(
  '/:id/block',
  requireCapability('complete_tasks'),
  validate([
    param('id').isMongoId(),
    body('reason').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.blockTask(
        req.params.id,
        req.auth!.organizationId,
        req.body.reason,
        req.auth!.userId
      );
      sendSuccess(res, task);
    } catch (error) {
      next(error);
    }
  }
);

// Unblock task
router.post(
  '/:id/unblock',
  requireCapability('complete_tasks'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.unblockTask(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, task);
    } catch (error) {
      next(error);
    }
  }
);

// Reassign task
router.post(
  '/:id/reassign',
  requireCapability('manage_tasks'),
  validate([
    param('id').isMongoId(),
    body('assignedTo').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.reassignTask(
        req.params.id,
        req.auth!.organizationId,
        req.body.assignedTo,
        req.auth!.userId
      );
      sendSuccess(res, task);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Notes ============

// Add note
router.post(
  '/:id/notes',
  requireCapability('complete_tasks'),
  validate([
    param('id').isMongoId(),
    body('content').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const note = await taskService.addNote({
        organizationId: req.auth!.organizationId,
        taskId: req.params.id,
        authorId: req.auth!.userId,
        content: req.body.content,
      });
      sendCreated(res, note);
    } catch (error) {
      next(error);
    }
  }
);

// Get notes
router.get(
  '/:id/notes',
  requireCapability('view_tasks'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const notes = await taskService.getNotes(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, notes);
    } catch (error) {
      next(error);
    }
  }
);

// Update note
router.patch(
  '/:taskId/notes/:noteId',
  requireCapability('complete_tasks'),
  validate([
    param('taskId').isMongoId(),
    param('noteId').isMongoId(),
    body('content').optional().isString().trim(),
    body('isStarred').optional().isBoolean(),
    body('isCompleted').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const note = await taskService.updateNote(
        req.params.noteId,
        req.params.taskId,
        req.auth!.organizationId,
        req.body
      );
      sendSuccess(res, note);
    } catch (error) {
      next(error);
    }
  }
);

// Delete note
router.delete(
  '/:taskId/notes/:noteId',
  requireCapability('manage_tasks'),
  validate([
    param('taskId').isMongoId(),
    param('noteId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await taskService.deleteNote(
        req.params.noteId,
        req.params.taskId,
        req.auth!.organizationId
      );
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ============ Subtasks ============

// Add subtask
router.post(
  '/:id/subtasks',
  requireCapability('complete_tasks'),
  validate([
    param('id').isMongoId(),
    body('title').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.addSubtask(
        req.params.id,
        req.auth!.organizationId,
        req.body.title,
        req.auth!.userId
      );
      sendSuccess(res, transformTask(task));
    } catch (error) {
      next(error);
    }
  }
);

// Reorder subtasks (must be before /:id/subtasks/:subtaskId routes)
router.patch(
  '/:id/subtasks/reorder',
  requireCapability('complete_tasks'),
  validate([
    param('id').isMongoId(),
    body('subtaskIds').isArray(),
    body('subtaskIds.*').isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.reorderSubtasks(
        req.params.id,
        req.auth!.organizationId,
        req.body.subtaskIds,
        req.auth!.userId
      );
      sendSuccess(res, transformTask(task));
    } catch (error) {
      next(error);
    }
  }
);

// Toggle subtask completion
router.patch(
  '/:id/subtasks/:subtaskId/toggle',
  requireCapability('complete_tasks'),
  validate([
    param('id').isMongoId(),
    param('subtaskId').isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.toggleSubtask(
        req.params.id,
        req.auth!.organizationId,
        req.params.subtaskId,
        req.auth!.userId
      );
      sendSuccess(res, transformTask(task));
    } catch (error) {
      next(error);
    }
  }
);

// Update subtask
router.patch(
  '/:id/subtasks/:subtaskId',
  requireCapability('complete_tasks'),
  validate([
    param('id').isMongoId(),
    param('subtaskId').isString(),
    body('title').optional().isString().trim(),
    body('completed').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.updateSubtask(
        req.params.id,
        req.auth!.organizationId,
        req.params.subtaskId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, transformTask(task));
    } catch (error) {
      next(error);
    }
  }
);

// Delete subtask
router.delete(
  '/:id/subtasks/:subtaskId',
  requireCapability('complete_tasks'),
  validate([
    param('id').isMongoId(),
    param('subtaskId').isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await taskService.deleteSubtask(
        req.params.id,
        req.auth!.organizationId,
        req.params.subtaskId,
        req.auth!.userId
      );
      sendSuccess(res, transformTask(task));
    } catch (error) {
      next(error);
    }
  }
);

// ============ Stats ============

// Tasks by status (privacy enforced)
router.get(
  '/stats/by-status',
  requireCapability('view_tasks'),
  validate([query('assignedTo').optional().isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await taskService.getCountsByStatus(
        req.auth!.organizationId,
        req.auth!.userId,
        req.query.assignedTo as string
      );
      sendSuccess(res, Object.fromEntries(counts));
    } catch (error) {
      next(error);
    }
  }
);

// Tasks by priority (privacy enforced)
router.get(
  '/stats/by-priority',
  requireCapability('view_tasks'),
  validate([query('assignedTo').optional().isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await taskService.getCountsByPriority(
        req.auth!.organizationId,
        req.auth!.userId,
        req.query.assignedTo as string
      );
      sendSuccess(res, Object.fromEntries(counts));
    } catch (error) {
      next(error);
    }
  }
);

// Overdue count (privacy enforced)
router.get(
  '/stats/overdue-count',
  requireCapability('view_tasks'),
  validate([query('assignedTo').optional().isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const count = await taskService.getOverdueCount(
        req.auth!.organizationId,
        req.auth!.userId,
        req.query.assignedTo as string
      );
      sendSuccess(res, { count });
    } catch (error) {
      next(error);
    }
  }
);

// Due today count (privacy enforced)
router.get(
  '/stats/due-today-count',
  requireCapability('view_tasks'),
  validate([query('assignedTo').optional().isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const count = await taskService.getDueTodayCount(
        req.auth!.organizationId,
        req.auth!.userId,
        req.query.assignedTo as string
      );
      sendSuccess(res, { count });
    } catch (error) {
      next(error);
    }
  }
);

// Tasks for workflow
router.get(
  '/for-workflow/:workflowInstanceId',
  requireCapability('view_tasks'),
  validate([param('workflowInstanceId').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tasks = await taskService.getTasksForWorkflow(
        req.params.workflowInstanceId,
        req.auth!.organizationId
      );
      sendSuccess(res, tasks);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
