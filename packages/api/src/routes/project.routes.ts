import { Router, Request, Response, NextFunction } from 'express';
import { projectService } from '../services/project.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Categories ============

// Get all categories
router.get(
  '/categories',
  requireCapability('view_projects'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const categories = await projectService.getCategories(req.auth!.organizationId);
      sendSuccess(res, categories);
    } catch (error) {
      next(error);
    }
  }
);

// Create category
router.post(
  '/categories',
  requireCapability('manage_projects'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('color').optional().isString().trim(),
    body('icon').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const category = await projectService.createCategory(
        {
          organizationId: req.auth!.organizationId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, category);
    } catch (error) {
      next(error);
    }
  }
);

// Update category
router.patch(
  '/categories/:id',
  requireCapability('manage_projects'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('color').optional().isString().trim(),
    body('icon').optional().isString().trim(),
    body('sortOrder').optional().isInt(),
    body('isActive').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const category = await projectService.updateCategory(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, category);
    } catch (error) {
      next(error);
    }
  }
);

// Delete category
router.delete(
  '/categories/:id',
  requireCapability('manage_projects'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await projectService.deleteCategory(req.params.id, req.auth!.organizationId, req.auth!.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// Reorder categories
router.post(
  '/categories/reorder',
  requireCapability('manage_projects'),
  validate([body('categoryIds').isArray()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await projectService.reorderCategories(
        req.auth!.organizationId,
        req.body.categoryIds,
        req.auth!.userId
      );
      sendSuccess(res, { message: 'Categories reordered' });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Projects ============

// Create project
router.post(
  '/',
  requireCapability('manage_projects'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('ownerId').isMongoId(),
    body('teamId').optional().isMongoId(),
    body('contactId').optional().isMongoId(),
    body('companyId').optional().isMongoId(),
    body('startDate').optional().isISO8601().toDate(),
    body('targetDate').optional().isISO8601().toDate(),
    body('isClientVisible').optional().isBoolean(),
    body('tags').optional().isArray(),
    body('categoryId').optional().isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const project = await projectService.create(
        {
          organizationId: req.auth!.organizationId,
          createdBy: req.auth!.userId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, project);
    } catch (error) {
      next(error);
    }
  }
);

// Query projects
router.get(
  '/',
  requireCapability('view_projects'),
  validate([
    query('status').optional().isString(),
    query('ownerId').optional().isMongoId(),
    query('teamId').optional().isMongoId(),
    query('contactId').optional().isMongoId(),
    query('categoryId').optional().isMongoId(),
    query('search').optional().isString().trim(),
    query('isClientVisible').optional().isBoolean().toBoolean(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;

      // Parse status (can be comma-separated)
      let status: string | string[] | undefined = req.query.status as string;
      if (status && status.includes(',')) {
        status = status.split(',');
      }

      const result = await projectService.query({
        organizationId: req.auth!.organizationId,
        status: status as any,
        ownerId: req.query.ownerId as string,
        teamId: req.query.teamId as string,
        contactId: req.query.contactId as string,
        categoryId: req.query.categoryId as string,
        search: req.query.search as string,
        isClientVisible: req.query.isClientVisible as unknown as boolean,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });

      sendSuccess(res, {
        projects: result.projects,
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

// Get stats
router.get(
  '/stats',
  requireCapability('view_projects'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await projectService.getStats(req.auth!.organizationId);
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

// Get project by ID
router.get(
  '/:id',
  requireCapability('view_projects'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const project = await projectService.getById(req.params.id, req.auth!.organizationId);
      sendSuccess(res, project);
    } catch (error) {
      next(error);
    }
  }
);

// Update project
router.patch(
  '/:id',
  requireCapability('manage_projects'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('status').optional().isIn(['planning', 'active', 'blocked', 'completed', 'archived']),
    body('ownerId').optional().isMongoId(),
    body('teamId').optional(),
    body('contactId').optional(),
    body('companyId').optional(),
    body('startDate').optional(),
    body('targetDate').optional(),
    body('isClientVisible').optional().isBoolean(),
    body('tags').optional().isArray(),
    body('categoryId').optional(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const project = await projectService.update(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, project);
    } catch (error) {
      next(error);
    }
  }
);

// Delete project
router.delete(
  '/:id',
  requireCapability('manage_projects'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await projectService.delete(req.params.id, req.auth!.organizationId, req.auth!.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ============ Phases ============

// Add phase
router.post(
  '/:id/phases',
  requireCapability('manage_projects'),
  validate([
    param('id').isMongoId(),
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('order').optional().isInt(),
    body('startDate').optional().isISO8601().toDate(),
    body('dueDate').optional().isISO8601().toDate(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const project = await projectService.addPhase(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, project);
    } catch (error) {
      next(error);
    }
  }
);

// Update phase
router.patch(
  '/:id/phases/:phaseId',
  requireCapability('manage_projects'),
  validate([
    param('id').isMongoId(),
    param('phaseId').isString(),
    body('name').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('status').optional().isIn(['pending', 'in_progress', 'completed']),
    body('order').optional().isInt(),
    body('startDate').optional(),
    body('dueDate').optional(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const project = await projectService.updatePhase(
        req.params.id,
        req.auth!.organizationId,
        req.params.phaseId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, project);
    } catch (error) {
      next(error);
    }
  }
);

// Delete phase
router.delete(
  '/:id/phases/:phaseId',
  requireCapability('manage_projects'),
  validate([
    param('id').isMongoId(),
    param('phaseId').isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const project = await projectService.deletePhase(
        req.params.id,
        req.auth!.organizationId,
        req.params.phaseId,
        req.auth!.userId
      );
      sendSuccess(res, project);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Milestones ============

// Get milestones
router.get(
  '/:id/milestones',
  requireCapability('view_projects'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const milestones = await projectService.getMilestones(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, milestones);
    } catch (error) {
      next(error);
    }
  }
);

// Add milestone
router.post(
  '/:id/milestones',
  requireCapability('manage_projects'),
  validate([
    param('id').isMongoId(),
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('dueDate').optional().isISO8601().toDate(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const milestone = await projectService.addMilestone(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendCreated(res, milestone);
    } catch (error) {
      next(error);
    }
  }
);

// Complete milestone
router.post(
  '/:id/milestones/:milestoneId/complete',
  requireCapability('manage_projects'),
  validate([
    param('id').isMongoId(),
    param('milestoneId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const milestone = await projectService.completeMilestone(
        req.params.milestoneId,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, milestone);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Tasks ============

// Get tasks
router.get(
  '/:id/tasks',
  requireCapability('view_projects'),
  validate([
    param('id').isMongoId(),
    query('phaseId').optional().isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tasks = await projectService.getTasks(
        req.params.id,
        req.auth!.organizationId,
        req.query.phaseId as string
      );
      sendSuccess(res, tasks);
    } catch (error) {
      next(error);
    }
  }
);

// Create task
router.post(
  '/:id/tasks',
  requireCapability('manage_projects'),
  validate([
    param('id').isMongoId(),
    body('title').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('phaseId').optional().isString(),
    body('assignedTo').optional().isMongoId(),
    body('priority').optional().isIn(['low', 'normal', 'high', 'urgent']),
    body('dueAt').optional().isISO8601().toDate(),
    body('ticketId').optional().isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await projectService.createTask(
        {
          organizationId: req.auth!.organizationId,
          projectId: req.params.id,
          createdBy: req.auth!.userId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, task);
    } catch (error) {
      next(error);
    }
  }
);

// Update task
router.patch(
  '/:projectId/tasks/:taskId',
  requireCapability('manage_projects'),
  validate([
    param('projectId').isMongoId(),
    param('taskId').isMongoId(),
    body('title').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('status').optional().isIn(['pending', 'in_progress', 'completed', 'blocked']),
    body('assignedTo').optional(),
    body('priority').optional().isIn(['low', 'normal', 'high', 'urgent']),
    body('dueAt').optional(),
    body('phaseId').optional(),
    body('order').optional().isInt(),
    body('checklist').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const task = await projectService.updateTask(
        req.params.taskId,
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

// Delete task
router.delete(
  '/:projectId/tasks/:taskId',
  requireCapability('manage_projects'),
  validate([
    param('projectId').isMongoId(),
    param('taskId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await projectService.deleteTask(
        req.params.taskId,
        req.auth!.organizationId,
        req.auth!.userId
      );
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// Reorder tasks
router.put(
  '/:id/tasks/reorder',
  requireCapability('manage_projects'),
  validate([
    param('id').isMongoId(),
    body('taskOrders').isArray(),
    body('taskOrders.*.taskId').isMongoId(),
    body('taskOrders.*.order').isInt(),
    body('taskOrders.*.phaseId').optional().isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await projectService.reorderTasks(
        req.params.id,
        req.auth!.organizationId,
        req.body.taskOrders,
        req.auth!.userId
      );
      sendSuccess(res, { success: true });
    } catch (error) {
      next(error);
    }
  }
);

// Get kanban board
router.get(
  '/:id/kanban',
  requireCapability('view_projects'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const board = await projectService.getKanbanBoard(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, board);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Comments ============

// Add comment
router.post(
  '/:id/comments',
  requireCapability('manage_projects'),
  validate([
    param('id').isMongoId(),
    body('content').isString().trim().notEmpty(),
    body('taskId').optional().isMongoId(),
    body('isInternal').optional().isBoolean(),
    body('attachments').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const comment = await projectService.addComment(
        {
          organizationId: req.auth!.organizationId,
          projectId: req.params.id,
          taskId: req.body.taskId,
          authorId: req.auth!.userId,
          content: req.body.content,
          isInternal: req.body.isInternal,
          attachments: req.body.attachments,
        },
        req.auth!.userId
      );
      sendCreated(res, comment);
    } catch (error) {
      next(error);
    }
  }
);

// Get comments
router.get(
  '/:id/comments',
  requireCapability('view_projects'),
  validate([
    param('id').isMongoId(),
    query('taskId').optional().isMongoId(),
    query('includeInternal').optional().isBoolean().toBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const includeInternal = req.query.includeInternal !== false;
      const comments = await projectService.getComments(
        req.params.id,
        req.auth!.organizationId,
        req.query.taskId as string,
        includeInternal
      );
      sendSuccess(res, comments);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Activity ============

// Get activity
router.get(
  '/:id/activity',
  requireCapability('view_projects'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const activity = await projectService.getActivity(req.params.id, req.auth!.organizationId);
      sendSuccess(res, activity);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
