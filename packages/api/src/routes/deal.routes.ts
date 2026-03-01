import { Router, Request, Response, NextFunction } from 'express';
import { dealService } from '../services/deal.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

const DEAL_STAGES = [
  'lead',
  'qualified',
  'proposal',
  'credit_review',
  'underwriting',
  'documentation',
  'funding',
  'closed_won',
  'closed_lost',
];

// Deal types are user-customizable; no fixed enum constraint
const PAYMENT_FREQUENCIES = ['monthly', 'quarterly', 'annual'];

// Create deal
router.post(
  '/',
  requireCapability('manage_assets'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('dealType').isString().trim().notEmpty(),
    body('requestedAmount').isNumeric(),
    body('contactId').optional().isMongoId(),
    body('source').optional().isString().trim(),
    body('sourceDetails').optional().isString().trim(),
    body('assignedTo').optional().isMongoId(),
    body('expectedCloseDate').optional().isISO8601(),
    body('probability').optional().isInt({ min: 0, max: 100 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const deal = await dealService.createDeal(
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendCreated(res, deal);
    } catch (error) {
      next(error);
    }
  }
);

// Get all deals
router.get(
  '/',
  requireCapability('view_assets'),
  validate([
    query('stage').optional().isIn(DEAL_STAGES),
    query('contactId').optional().isMongoId(),
    query('assignedTo').optional().isMongoId(),
    query('search').optional().isString().trim(),
    query('includeWon').optional().isBoolean().toBoolean(),
    query('includeLost').optional().isBoolean().toBoolean(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { deals, total } = await dealService.getDeals(
        req.auth!.organizationId,
        req.query as any
      );
      sendSuccess(res, {
        deals,
        meta: {
          total,
          page: Number(req.query.page) || 1,
          limit: Number(req.query.limit) || 50,
          totalPages: Math.ceil(total / (Number(req.query.limit) || 50)),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get deal stats
router.get(
  '/stats',
  requireCapability('view_assets'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await dealService.getDealStats(req.auth!.organizationId);
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

// Get deal by ID
router.get(
  '/:id',
  requireCapability('view_assets'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const deal = await dealService.getDealById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, deal);
    } catch (error) {
      next(error);
    }
  }
);

// Update deal
router.patch(
  '/:id',
  requireCapability('manage_assets'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('stage').optional().isIn(DEAL_STAGES),
    body('dealType').optional().isString().trim().notEmpty(),
    body('contactId').optional().isMongoId(),
    body('requestedAmount').optional().isNumeric(),
    body('approvedAmount').optional().isNumeric(),
    body('term').optional().isNumeric(),
    body('rate').optional().isNumeric(),
    body('paymentFrequency').optional().isIn(PAYMENT_FREQUENCIES),
    body('estimatedPayment').optional().isNumeric(),
    body('source').optional().isString().trim(),
    body('sourceDetails').optional().isString().trim(),
    body('assignedTo').optional().isMongoId(),
    body('probability').optional().isInt({ min: 0, max: 100 }),
    body('expectedCloseDate').optional().isISO8601(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const deal = await dealService.updateDeal(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, deal);
    } catch (error) {
      next(error);
    }
  }
);

// Update deal stage
router.patch(
  '/:id/stage',
  requireCapability('manage_assets'),
  validate([
    param('id').isMongoId(),
    body('stage').isIn(DEAL_STAGES),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const deal = await dealService.updateDealStage(
        req.params.id,
        req.auth!.organizationId,
        req.body.stage,
        req.auth!.userId
      );
      sendSuccess(res, deal);
    } catch (error) {
      next(error);
    }
  }
);

// Mark deal as won
router.post(
  '/:id/won',
  requireCapability('manage_assets'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const deal = await dealService.markDealWon(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, deal);
    } catch (error) {
      next(error);
    }
  }
);

// Mark deal as lost
router.post(
  '/:id/lost',
  requireCapability('manage_assets'),
  validate([
    param('id').isMongoId(),
    body('reason').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const deal = await dealService.markDealLost(
        req.params.id,
        req.auth!.organizationId,
        req.body.reason,
        req.auth!.userId
      );
      sendSuccess(res, deal);
    } catch (error) {
      next(error);
    }
  }
);

// Delete deal
router.delete(
  '/:id',
  requireCapability('manage_assets'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await dealService.deleteDeal(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

export default router;
