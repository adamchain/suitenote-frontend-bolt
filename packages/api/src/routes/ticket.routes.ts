import { Router, Request, Response, NextFunction } from 'express';
import { ticketService } from '../services/ticket.service';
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
  requireCapability('view_tickets'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const categories = await ticketService.getCategories(req.auth!.organizationId);
      sendSuccess(res, categories);
    } catch (error) {
      next(error);
    }
  }
);

// Create category
router.post(
  '/categories',
  requireCapability('manage_tickets'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('color').optional().isString().trim(),
    body('icon').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const category = await ticketService.createCategory(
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
  requireCapability('manage_tickets'),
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
      const category = await ticketService.updateCategory(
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
  requireCapability('manage_tickets'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await ticketService.deleteCategory(req.params.id, req.auth!.organizationId, req.auth!.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// Reorder categories
router.post(
  '/categories/reorder',
  requireCapability('manage_tickets'),
  validate([body('categoryIds').isArray()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await ticketService.reorderCategories(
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

// ============ Tickets ============

// Create ticket
router.post(
  '/',
  requireCapability('manage_tickets'),
  validate([
    body('subject').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('priority').optional().isIn(['low', 'normal', 'high', 'urgent']),
    body('source').optional().isIn(['manual', 'email', 'portal', 'form', 'api']),
    body('assignedTo').optional().isMongoId(),
    body('teamId').optional().isMongoId(),
    body('contactId').optional().isMongoId(),
    body('requesterName').optional().isString().trim(),
    body('requesterEmail').optional().isEmail().normalizeEmail(),
    body('requesterPhone').optional().isString().trim(),
    body('slaDueAt').optional().isISO8601().toDate(),
    body('projectId').optional().isMongoId(),
    body('tags').optional().isArray(),
    body('categoryId').optional().isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const ticket = await ticketService.create(
        {
          organizationId: req.auth!.organizationId,
          createdBy: req.auth!.userId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, ticket);
    } catch (error) {
      next(error);
    }
  }
);

// Query tickets
router.get(
  '/',
  requireCapability('view_tickets'),
  validate([
    query('status').optional().isString(),
    query('priority').optional().isIn(['low', 'normal', 'high', 'urgent']),
    query('assignedTo').optional().isMongoId(),
    query('teamId').optional().isMongoId(),
    query('contactId').optional().isMongoId(),
    query('projectId').optional().isMongoId(),
    query('categoryId').optional().isMongoId(),
    query('source').optional().isIn(['manual', 'email', 'portal', 'form', 'api']),
    query('search').optional().isString().trim(),
    query('unassigned').optional().isBoolean().toBoolean(),
    query('overdue').optional().isBoolean().toBoolean(),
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

      const result = await ticketService.query({
        organizationId: req.auth!.organizationId,
        status: status as any,
        priority: req.query.priority as any,
        assignedTo: req.query.assignedTo as string,
        teamId: req.query.teamId as string,
        contactId: req.query.contactId as string,
        projectId: req.query.projectId as string,
        categoryId: req.query.categoryId as string,
        source: req.query.source as any,
        search: req.query.search as string,
        unassigned: req.query.unassigned as unknown as boolean,
        overdue: req.query.overdue as unknown as boolean,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });

      sendSuccess(res, {
        tickets: result.tickets,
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

// Get kanban board
router.get(
  '/kanban',
  requireCapability('view_tickets'),
  validate([
    query('assignedTo').optional().isMongoId(),
    query('teamId').optional().isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const board = await ticketService.getKanbanBoard(req.auth!.organizationId, {
        assignedTo: req.query.assignedTo as string,
        teamId: req.query.teamId as string,
      });
      sendSuccess(res, board);
    } catch (error) {
      next(error);
    }
  }
);

// Get stats
router.get(
  '/stats',
  requireCapability('view_tickets'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await ticketService.getStats(req.auth!.organizationId);
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

// Get ticket by ID
router.get(
  '/:id',
  requireCapability('view_tickets'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const ticket = await ticketService.getById(req.params.id, req.auth!.organizationId);
      sendSuccess(res, ticket);
    } catch (error) {
      next(error);
    }
  }
);

// Update ticket
router.patch(
  '/:id',
  requireCapability('manage_tickets'),
  validate([
    param('id').isMongoId(),
    body('subject').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('status').optional().isIn(['open', 'in_progress', 'waiting', 'resolved', 'closed']),
    body('priority').optional().isIn(['low', 'normal', 'high', 'urgent']),
    body('assignedTo').optional(),
    body('teamId').optional(),
    body('contactId').optional(),
    body('slaDueAt').optional(),
    body('projectId').optional(),
    body('categoryId').optional(),
    body('tags').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const ticket = await ticketService.update(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, ticket);
    } catch (error) {
      next(error);
    }
  }
);

// Delete ticket
router.delete(
  '/:id',
  requireCapability('manage_tickets'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await ticketService.delete(req.params.id, req.auth!.organizationId, req.auth!.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ============ Comments ============

// Add comment
router.post(
  '/:id/comments',
  requireCapability('manage_tickets'),
  validate([
    param('id').isMongoId(),
    body('content').isString().trim().notEmpty(),
    body('isInternal').optional().isBoolean(),
    body('attachments').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const comment = await ticketService.addComment(
        {
          organizationId: req.auth!.organizationId,
          ticketId: req.params.id,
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
  requireCapability('view_tickets'),
  validate([
    param('id').isMongoId(),
    query('includeInternal').optional().isBoolean().toBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const includeInternal = req.query.includeInternal !== false;
      const comments = await ticketService.getComments(
        req.params.id,
        req.auth!.organizationId,
        includeInternal
      );
      sendSuccess(res, comments);
    } catch (error) {
      next(error);
    }
  }
);

// Delete comment
router.delete(
  '/:ticketId/comments/:commentId',
  requireCapability('manage_tickets'),
  validate([
    param('ticketId').isMongoId(),
    param('commentId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await ticketService.deleteComment(
        req.params.commentId,
        req.params.ticketId,
        req.auth!.organizationId
      );
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ============ Checklist ============

// Get checklist
router.get(
  '/:id/checklist',
  requireCapability('view_tickets'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const checklist = await ticketService.getChecklist(req.params.id, req.auth!.organizationId);
      sendSuccess(res, checklist || { items: [] });
    } catch (error) {
      next(error);
    }
  }
);

// Update checklist
router.put(
  '/:id/checklist',
  requireCapability('manage_tickets'),
  validate([
    param('id').isMongoId(),
    body('items').isArray(),
    body('items.*.id').isString(),
    body('items.*.text').isString().trim().notEmpty(),
    body('items.*.isCompleted').isBoolean(),
    body('items.*.order').isInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const checklist = await ticketService.updateChecklist(
        req.params.id,
        req.auth!.organizationId,
        req.body.items,
        req.auth!.userId
      );
      sendSuccess(res, checklist);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Activity ============

// Get activity
router.get(
  '/:id/activity',
  requireCapability('view_tickets'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const activity = await ticketService.getActivity(req.params.id, req.auth!.organizationId);
      sendSuccess(res, activity);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
