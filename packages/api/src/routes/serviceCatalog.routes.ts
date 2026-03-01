import { Router, Request, Response, NextFunction } from 'express';
import { serviceCatalogService } from '../services/serviceCatalog.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Categories ============

router.post(
  '/categories',
  requireCapability('manage_organization'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('imageUrl').optional().isString().trim(),
    body('color').optional().isString().trim(),
    body('sortOrder').optional().isInt({ min: 0 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const category = await serviceCatalogService.createCategory(
        { organizationId: req.auth!.organizationId, ...req.body },
        req.auth!.userId
      );
      sendCreated(res, category);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/categories',
  requireCapability('view_schedule'),
  validate([query('activeOnly').optional().isBoolean().toBoolean()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const categories = await serviceCatalogService.getCategories(
        req.auth!.organizationId,
        req.query.activeOnly as unknown as boolean
      );
      sendSuccess(res, categories);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/categories/:id',
  requireCapability('view_schedule'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const category = await serviceCatalogService.getCategoryById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, category);
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/categories/:id',
  requireCapability('manage_organization'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('imageUrl').optional().isString().trim(),
    body('color').optional().isString().trim(),
    body('sortOrder').optional().isInt({ min: 0 }),
    body('status').optional().isIn(['active', 'inactive']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const category = await serviceCatalogService.updateCategory(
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

router.delete(
  '/categories/:id',
  requireCapability('manage_organization'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await serviceCatalogService.deleteCategory(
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

// ============ Services ============

router.post(
  '/',
  requireCapability('manage_organization'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('categoryId').optional().isMongoId(),
    body('priceType').optional().isIn(['fixed', 'starting_at', 'varies', 'free']),
    body('price').isInt({ min: 0 }),
    body('priceMax').optional().isInt({ min: 0 }),
    body('duration').isInt({ min: 5 }),
    body('bufferBefore').optional().isInt({ min: 0 }),
    body('bufferAfter').optional().isInt({ min: 0 }),
    body('allowOnlineBooking').optional().isBoolean(),
    body('requiresDeposit').optional().isBoolean(),
    body('depositAmount').optional().isInt({ min: 0 }),
    body('depositType').optional().isIn(['fixed', 'percentage']),
    body('inventoryConsumption').optional().isArray(),
    body('imageUrl').optional().isString().trim(),
    body('color').optional().isString().trim(),
    body('isPopular').optional().isBoolean(),
    body('minAdvanceBooking').optional().isInt({ min: 0 }),
    body('maxAdvanceBooking').optional().isInt({ min: 1 }),
    body('sortOrder').optional().isInt({ min: 0 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const service = await serviceCatalogService.createService(
        { organizationId: req.auth!.organizationId, ...req.body },
        req.auth!.userId
      );
      sendCreated(res, service);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/',
  requireCapability('view_schedule'),
  validate([
    query('categoryId').optional().isMongoId(),
    query('status').optional().isIn(['active', 'inactive']),
    query('allowOnlineBooking').optional().isBoolean().toBoolean(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await serviceCatalogService.getServices({
        organizationId: req.auth!.organizationId,
        categoryId: req.query.categoryId as string,
        status: req.query.status as 'active' | 'inactive',
        allowOnlineBooking: req.query.allowOnlineBooking as unknown as boolean,
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 50,
      });
      sendSuccess(res, {
        services: result.services,
        meta: {
          page: Number(req.query.page) || 1,
          limit: Number(req.query.limit) || 50,
          total: result.total,
          hasMore: (Number(req.query.page) || 1) * (Number(req.query.limit) || 50) < result.total,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/:id',
  requireCapability('view_schedule'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const service = await serviceCatalogService.getServiceById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, service);
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/:id',
  requireCapability('manage_organization'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('categoryId').optional().isMongoId(),
    body('priceType').optional().isIn(['fixed', 'starting_at', 'varies', 'free']),
    body('price').optional().isInt({ min: 0 }),
    body('priceMax').optional().isInt({ min: 0 }),
    body('duration').optional().isInt({ min: 5 }),
    body('bufferBefore').optional().isInt({ min: 0 }),
    body('bufferAfter').optional().isInt({ min: 0 }),
    body('allowOnlineBooking').optional().isBoolean(),
    body('requiresDeposit').optional().isBoolean(),
    body('depositAmount').optional().isInt({ min: 0 }),
    body('depositType').optional().isIn(['fixed', 'percentage']),
    body('inventoryConsumption').optional().isArray(),
    body('imageUrl').optional().isString().trim(),
    body('color').optional().isString().trim(),
    body('isPopular').optional().isBoolean(),
    body('minAdvanceBooking').optional().isInt({ min: 0 }),
    body('maxAdvanceBooking').optional().isInt({ min: 1 }),
    body('sortOrder').optional().isInt({ min: 0 }),
    body('status').optional().isIn(['active', 'inactive']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const service = await serviceCatalogService.updateService(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, service);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/:id',
  requireCapability('manage_organization'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await serviceCatalogService.deleteService(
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
