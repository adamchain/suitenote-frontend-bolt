import { Router, Request, Response, NextFunction } from 'express';
import { inboundEmailService } from '../services/inboundEmail.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { param, query, body } from 'express-validator';
import { sendSuccess } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get unread count - MUST be before /:id to avoid route conflict
router.get(
  '/stats/unread-count',
  requireCapability('view_messages'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const count = await inboundEmailService.getUnreadCount(req.auth!.organizationId);
      sendSuccess(res, { count });
    } catch (error) {
      next(error);
    }
  }
);

// Get inbound emails (inbox)
router.get(
  '/',
  requireCapability('view_messages'),
  validate([
    query('contactId').optional().isMongoId(),
    query('status').optional().isIn(['received', 'processed', 'failed']),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await inboundEmailService.getInboundEmails({
        organizationId: req.auth!.organizationId,
        contactId: req.query.contactId as string,
        status: req.query.status as string,
        page: req.query.page as unknown as number,
        limit: req.query.limit as unknown as number,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Get single inbound email
router.get(
  '/:id',
  requireCapability('view_messages'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const email = await inboundEmailService.getInboundEmailById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, email);
    } catch (error) {
      next(error);
    }
  }
);

// Get conversation thread
router.get(
  '/thread/:messageId',
  requireCapability('view_messages'),
  validate([param('messageId').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const thread = await inboundEmailService.getConversationThread(
        req.auth!.organizationId,
        req.params.messageId
      );
      sendSuccess(res, thread);
    } catch (error) {
      next(error);
    }
  }
);

// Get replies for a contact
router.get(
  '/for-contact/:contactId',
  requireCapability('view_messages'),
  validate([
    param('contactId').isMongoId(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const replies = await inboundEmailService.getRepliesForContact(
        req.auth!.organizationId,
        req.params.contactId,
        (req.query.limit as unknown as number) || 50
      );
      sendSuccess(res, replies);
    } catch (error) {
      next(error);
    }
  }
);

// Mark email as read
router.post(
  '/:id/read',
  requireCapability('view_messages'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const email = await inboundEmailService.markAsRead(
        req.auth!.organizationId,
        req.params.id,
        req.auth!.userId
      );
      sendSuccess(res, email);
    } catch (error) {
      next(error);
    }
  }
);

// Mark multiple emails as read
router.post(
  '/mark-read',
  requireCapability('view_messages'),
  validate([body('emailIds').isArray({ min: 1 }), body('emailIds.*').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const count = await inboundEmailService.markManyAsRead(
        req.auth!.organizationId,
        req.body.emailIds,
        req.auth!.userId
      );
      sendSuccess(res, { count });
    } catch (error) {
      next(error);
    }
  }
);

// Mark all emails as read
router.post(
  '/mark-all-read',
  requireCapability('view_messages'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const count = await inboundEmailService.markAllAsRead(
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, { count });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
