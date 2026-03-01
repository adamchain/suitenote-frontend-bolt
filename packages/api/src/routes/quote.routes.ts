import { Router, Request, Response, NextFunction } from 'express';
import { quoteService } from '../services/quote.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Quote Templates ============

// List quote templates
router.get(
  '/templates',
  requireCapability('view_invoices'),
  validate([query('activeOnly').optional().isBoolean().toBoolean()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const templates = await quoteService.getQuoteTemplates(
        req.auth!.organizationId,
        req.query.activeOnly !== false
      );
      sendSuccess(res, templates);
    } catch (error) {
      next(error);
    }
  }
);

// Get quote template by ID
router.get(
  '/templates/:id',
  requireCapability('view_invoices'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await quoteService.getQuoteTemplateById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, template);
    } catch (error) {
      next(error);
    }
  }
);

// Create quote template
router.post(
  '/templates',
  requireCapability('manage_invoices'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('title').optional().isString().trim(),
    body('introduction').optional().isString(),
    body('lineItems').optional().isArray(),
    body('lineItems.*.description').optional().isString().notEmpty(),
    body('lineItems.*.defaultQuantity').optional().isFloat({ min: 0 }),
    body('lineItems.*.defaultUnitPrice').optional().isFloat({ min: 0 }),
    body('lineItems.*.isOptional').optional().isBoolean(),
    body('validDays').optional().isInt({ min: 1, max: 365 }),
    body('notes').optional().isString(),
    body('terms').optional().isString(),
    body('currency').optional().isString().isLength({ min: 3, max: 3 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await quoteService.createQuoteTemplate(
        {
          organizationId: req.auth!.organizationId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, template);
    } catch (error) {
      next(error);
    }
  }
);

// Update quote template
router.patch(
  '/templates/:id',
  requireCapability('manage_invoices'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('title').optional().isString().trim(),
    body('introduction').optional().isString(),
    body('lineItems').optional().isArray(),
    body('validDays').optional().isInt({ min: 1, max: 365 }),
    body('notes').optional().isString(),
    body('terms').optional().isString(),
    body('currency').optional().isString().isLength({ min: 3, max: 3 }),
    body('isActive').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await quoteService.updateQuoteTemplate(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, template);
    } catch (error) {
      next(error);
    }
  }
);

// Delete quote template
router.delete(
  '/templates/:id',
  requireCapability('manage_invoices'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await quoteService.deleteQuoteTemplate(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, { deleted: true });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Quotes ============

// List quotes
router.get(
  '/',
  requireCapability('view_invoices'),
  validate([
    query('contactId').optional().isMongoId(),
    query('status').optional().isIn(['draft', 'sent', 'viewed', 'accepted', 'declined', 'expired']),
    query('workflowInstanceId').optional().isMongoId(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isIn(['createdAt', 'validUntil', 'total', 'quoteNumber']),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await quoteService.queryQuotes({
        organizationId: req.auth!.organizationId,
        contactId: req.query.contactId as string,
        status: req.query.status as any,
        workflowInstanceId: req.query.workflowInstanceId as string,
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 20,
        sortBy: (req.query.sortBy as string) || 'createdAt',
        sortOrder: (req.query.sortOrder as 'asc' | 'desc') || 'desc',
      });
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Get quote stats
router.get(
  '/stats',
  requireCapability('view_invoices'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await quoteService.getQuoteStats(req.auth!.organizationId);
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

// Get quote by ID
router.get(
  '/:id',
  requireCapability('view_invoices'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const quote = await quoteService.getQuoteById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, quote);
    } catch (error) {
      next(error);
    }
  }
);

// Create quote
router.post(
  '/',
  requireCapability('manage_invoices'),
  validate([
    body('contactId').isMongoId(),
    body('templateId').optional().isMongoId(),
    body('title').optional().isString().trim(),
    body('introduction').optional().isString(),
    body('lineItems').isArray({ min: 1 }),
    body('lineItems.*.description').isString().notEmpty(),
    body('lineItems.*.quantity').isFloat({ min: 0 }),
    body('lineItems.*.unitPrice').isFloat({ min: 0 }),
    body('lineItems.*.taxRate').optional().isFloat({ min: 0, max: 100 }),
    body('validDays').optional().isInt({ min: 1, max: 365 }),
    body('notes').optional().isString(),
    body('terms').optional().isString(),
    body('currency').optional().isString().isLength({ min: 3, max: 3 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const quote = await quoteService.createQuote(
        {
          organizationId: req.auth!.organizationId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, quote);
    } catch (error) {
      next(error);
    }
  }
);

// Update quote
router.patch(
  '/:id',
  requireCapability('manage_invoices'),
  validate([
    param('id').isMongoId(),
    body('title').optional().isString().trim(),
    body('introduction').optional().isString(),
    body('lineItems').optional().isArray({ min: 1 }),
    body('lineItems.*.description').optional().isString().notEmpty(),
    body('lineItems.*.quantity').optional().isFloat({ min: 0 }),
    body('lineItems.*.unitPrice').optional().isFloat({ min: 0 }),
    body('lineItems.*.taxRate').optional().isFloat({ min: 0, max: 100 }),
    body('validUntil').optional().isISO8601(),
    body('notes').optional().isString(),
    body('terms').optional().isString(),
    body('discountAmount').optional().isFloat({ min: 0 }),
    body('discountDescription').optional().isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const quote = await quoteService.updateQuote(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, quote);
    } catch (error) {
      next(error);
    }
  }
);

// Delete quote
router.delete(
  '/:id',
  requireCapability('manage_invoices'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await quoteService.deleteQuote(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, { deleted: true });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Quote Actions ============

// Send quote
router.post(
  '/:id/send',
  requireCapability('manage_invoices'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const quote = await quoteService.sendQuote(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, quote);
    } catch (error) {
      next(error);
    }
  }
);

// Mark quote as viewed (for portal tracking)
router.post(
  '/:id/view',
  requireCapability('view_invoices'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const quote = await quoteService.markQuoteViewed(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, quote);
    } catch (error) {
      next(error);
    }
  }
);

// Accept quote (usually called from portal)
router.post(
  '/:id/accept',
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const quote = await quoteService.acceptQuote(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, quote);
    } catch (error) {
      next(error);
    }
  }
);

// Decline quote (usually called from portal)
router.post(
  '/:id/decline',
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const quote = await quoteService.declineQuote(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, quote);
    } catch (error) {
      next(error);
    }
  }
);

// Convert accepted quote to invoice
router.post(
  '/:id/convert-to-invoice',
  requireCapability('manage_invoices'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const invoice = await quoteService.convertToInvoice(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, invoice);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
