import { Router, Request, Response, NextFunction } from 'express';
import { trashService } from '../services/trash.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { param, query } from 'express-validator';
import { sendSuccess, sendPaginated } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// List items in trash
router.get(
  '/',
  requireCapability('view_contacts'), // Base permission - users who can view can see trash
  validate([
    query('entityType').optional().isString().trim(),
    query('search').optional().isString().trim(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 50;

      const result = await trashService.list({
        organizationId: req.auth!.organizationId,
        entityType: req.query.entityType as string,
        search: req.query.search as string,
        page,
        limit,
      });

      sendPaginated(res, result.items, result.total, page, limit);
    } catch (error) {
      next(error);
    }
  }
);

// Get trash count
router.get(
  '/count',
  requireCapability('view_contacts'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const count = await trashService.getCount(req.auth!.organizationId);
      sendSuccess(res, { count });
    } catch (error) {
      next(error);
    }
  }
);

// Get trash count by entity type
router.get(
  '/count-by-type',
  requireCapability('view_contacts'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await trashService.getCountByType(req.auth!.organizationId);
      sendSuccess(res, counts);
    } catch (error) {
      next(error);
    }
  }
);

// Get single trash item
router.get(
  '/:id',
  requireCapability('view_contacts'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const trashItem = await trashService.getById(req.params.id, req.auth!.organizationId);
      sendSuccess(res, trashItem);
    } catch (error) {
      next(error);
    }
  }
);

// Permanently delete a single item
router.delete(
  '/:id',
  requireCapability('delete_contacts'), // Requires delete permission
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await trashService.permanentDelete(req.params.id, req.auth!.organizationId, req.auth!.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// Empty all trash
router.delete(
  '/',
  requireCapability('delete_contacts'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const deletedCount = await trashService.emptyTrash(req.auth!.organizationId, req.auth!.userId);
      sendSuccess(res, { deletedCount });
    } catch (error) {
      next(error);
    }
  }
);

// Restore an item from trash
router.post(
  '/:id/restore',
  requireCapability('create_contacts'), // Requires create permission to restore
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const restoredEntity = await trashService.restore(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, restoredEntity);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
