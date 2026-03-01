import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { auditService } from '../services/audit.service';
import { validate, paginationSchema, objectIdSchema } from '../middleware/validate';
import { requireAuth, requireCapability } from '../middleware/auth';
import { sendPaginated, sendSuccess } from '../utils/response';

const router = Router();

// Validation schemas
const querySchema = paginationSchema.extend({
  actorId: objectIdSchema.optional(),
  entityType: z.string().optional(),
  entityId: objectIdSchema.optional(),
  action: z.string().optional(),
  startDate: z.coerce.date().optional(),
  endDate: z.coerce.date().optional(),
});

// Query audit logs
router.get(
  '/',
  requireAuth,
  requireCapability('view_audit_log'),
  validate({ query: querySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { logs, total } = await auditService.query({
        organizationId: req.auth!.organizationId,
        ...req.query,
      });
      sendPaginated(res, logs, total, req.query.page || 1, req.query.limit || 20);
    } catch (error) {
      next(error);
    }
  }
);

// Get entity history
router.get(
  '/entity/:entityType/:entityId',
  requireAuth,
  requireCapability('view_audit_log'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const logs = await auditService.getEntityHistory(
        req.auth!.organizationId,
        req.params.entityType,
        req.params.entityId
      );
      sendSuccess(res, logs);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
