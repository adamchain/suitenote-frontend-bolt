import { Router, Request, Response, NextFunction } from 'express';
import { departmentService } from '../../services/hr/department.service';
import { authenticate, requireCapability } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../../utils/response';

const router = Router();

router.use(authenticate);

// ============ Tree View ============

// Get department tree
router.get(
  '/tree',
  requireCapability('view_employees'),
  validate([query('rootId').optional().isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tree = await departmentService.getTree(
        req.auth!.organizationId,
        req.query.rootId as string
      );
      sendSuccess(res, tree);
    } catch (error) {
      next(error);
    }
  }
);

// ============ CRUD ============

// Create department
router.post(
  '/',
  requireCapability('manage_departments'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('code').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('parentDepartmentId').optional().isMongoId(),
    body('headId').optional().isMongoId(),
    body('deputyHeadId').optional().isMongoId(),
    body('primaryLocationId').optional().isMongoId(),
    body('costCenterId').optional().isString().trim(),
    body('costCenterName').optional().isString().trim(),
    body('annualBudget').optional().isInt({ min: 0 }),
    body('headcountBudget').optional().isInt({ min: 0 }),
    body('color').optional().isString().trim(),
    body('icon').optional().isString().trim(),
    body('sortOrder').optional().isInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const department = await departmentService.create(
        {
          organizationId: req.auth!.organizationId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, department);
    } catch (error) {
      next(error);
    }
  }
);

// List departments
router.get(
  '/',
  requireCapability('view_employees'),
  validate([
    query('parentDepartmentId').optional().isMongoId(),
    query('isActive').optional().isBoolean().toBoolean(),
    query('search').optional().isString().trim(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 50;
      const result = await departmentService.query({
        organizationId: req.auth!.organizationId,
        parentDepartmentId: req.query.parentDepartmentId as string,
        isActive: req.query.isActive as unknown as boolean,
        search: req.query.search as string,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, {
        departments: result.departments,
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

// Get department by ID
router.get(
  '/:id',
  requireCapability('view_employees'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const department = await departmentService.getById(req.params.id, req.auth!.organizationId);
      sendSuccess(res, department);
    } catch (error) {
      next(error);
    }
  }
);

// Get department stats
router.get(
  '/:id/stats',
  requireCapability('view_employees'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await departmentService.getStats(req.auth!.organizationId, req.params.id);
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

// Update department
router.patch(
  '/:id',
  requireCapability('manage_departments'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('code').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('parentDepartmentId').optional().custom((value) => value === null || typeof value === 'string'),
    body('headId').optional().isMongoId(),
    body('deputyHeadId').optional().isMongoId(),
    body('annualBudget').optional().isInt({ min: 0 }),
    body('headcountBudget').optional().isInt({ min: 0 }),
    body('color').optional().isString().trim(),
    body('icon').optional().isString().trim(),
    body('sortOrder').optional().isInt(),
    body('isActive').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const department = await departmentService.update(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, department);
    } catch (error) {
      next(error);
    }
  }
);

// Delete department
router.delete(
  '/:id',
  requireCapability('manage_departments'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await departmentService.delete(req.params.id, req.auth!.organizationId, req.auth!.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

export default router;
