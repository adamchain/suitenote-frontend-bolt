import { Router, Request, Response, NextFunction } from 'express';
import { employeeService } from '../../services/hr/employee.service';
import { authenticate, requireCapability } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../../utils/response';

const router = Router();

router.use(authenticate);

// ============ Stats ============

// Get employee stats
router.get(
  '/stats',
  requireCapability('view_employees'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await employeeService.getStats(req.auth!.organizationId);
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Org Chart ============

// Get org chart
router.get(
  '/org-chart',
  requireCapability('view_employees'),
  validate([query('rootEmployeeId').optional().isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const chart = await employeeService.getOrgChart(
        req.auth!.organizationId,
        req.query.rootEmployeeId as string
      );
      sendSuccess(res, chart);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Search ============

// Search employees (autocomplete)
router.get(
  '/search',
  requireCapability('view_employees'),
  validate([
    query('q').isString().trim().isLength({ min: 2 }),
    query('limit').optional().isInt({ min: 1, max: 50 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employees = await employeeService.search(
        req.auth!.organizationId,
        req.query.q as string,
        (req.query.limit as unknown as number) || 10
      );
      sendSuccess(res, employees);
    } catch (error) {
      next(error);
    }
  }
);

// ============ CRUD ============

// Create employee
router.post(
  '/',
  requireCapability('create_employees'),
  validate([
    body('firstName').isString().trim().notEmpty(),
    body('lastName').isString().trim().notEmpty(),
    body('email').isEmail().normalizeEmail(),
    body('employeeNumber').optional().isString().trim(),
    body('phone').optional().isString().trim(),
    body('dateOfBirth').optional().isISO8601().toDate(),
    body('hireDate').optional().isISO8601().toDate(),
    body('startDate').optional().isISO8601().toDate(),
    body('departmentId').optional().isMongoId(),
    body('jobProfileId').optional().isMongoId(),
    body('jobTitle').optional().isString().trim(),
    body('managerId').optional().isMongoId(),
    body('locationId').optional().isMongoId(),
    body('employmentType').optional().isIn(['full_time', 'part_time', 'contractor', 'intern', 'temporary']),
    body('employmentStatus').optional().isIn(['active', 'inactive', 'on_leave', 'terminated', 'pending']),
    body('compensation').optional().isObject(),
    body('homeAddress').optional().isObject(),
    body('emergencyContacts').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employee = await employeeService.create(
        {
          organizationId: req.auth!.organizationId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, employee);
    } catch (error) {
      next(error);
    }
  }
);

// List employees
router.get(
  '/',
  requireCapability('view_employees'),
  validate([
    query('departmentId').optional().isMongoId(),
    query('managerId').optional().isMongoId(),
    query('locationId').optional().isMongoId(),
    query('jobProfileId').optional().isMongoId(),
    query('employmentStatus').optional().isIn(['active', 'inactive', 'on_leave', 'terminated', 'pending']),
    query('employmentType').optional().isIn(['full_time', 'part_time', 'contractor', 'intern', 'temporary']),
    query('search').optional().isString().trim(),
    query('includeTerminated').optional().isBoolean().toBoolean(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;
      const result = await employeeService.query({
        organizationId: req.auth!.organizationId,
        departmentId: req.query.departmentId as string,
        managerId: req.query.managerId as string,
        locationId: req.query.locationId as string,
        jobProfileId: req.query.jobProfileId as string,
        employmentStatus: req.query.employmentStatus as any,
        employmentType: req.query.employmentType as any,
        search: req.query.search as string,
        includeTerminated: req.query.includeTerminated as unknown as boolean,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, {
        employees: result.employees,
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

// Get employee by ID
router.get(
  '/:id',
  requireCapability('view_employees'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employee = await employeeService.getById(req.params.id, req.auth!.organizationId);
      sendSuccess(res, employee);
    } catch (error) {
      next(error);
    }
  }
);

// Update employee
router.patch(
  '/:id',
  requireCapability('edit_employees'),
  validate([
    param('id').isMongoId(),
    body('firstName').optional().isString().trim(),
    body('lastName').optional().isString().trim(),
    body('phone').optional().isString().trim(),
    body('departmentId').optional().isMongoId(),
    body('jobProfileId').optional().isMongoId(),
    body('jobTitle').optional().isString().trim(),
    body('managerId').optional().isMongoId(),
    body('locationId').optional().isMongoId(),
    body('employmentType').optional().isIn(['full_time', 'part_time', 'contractor', 'intern', 'temporary']),
    body('homeAddress').optional().isObject(),
    body('emergencyContacts').optional().isArray(),
    body('skills').optional().isArray(),
    body('certifications').optional().isArray(),
    body('education').optional().isArray(),
    body('tags').optional().isArray(),
    body('notes').optional().isString(),
    body('customFields').optional().isObject(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employee = await employeeService.update(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, employee);
    } catch (error) {
      next(error);
    }
  }
);

// Change employee status
router.patch(
  '/:id/status',
  requireCapability('edit_employees'),
  validate([
    param('id').isMongoId(),
    body('status').isIn(['active', 'inactive', 'on_leave', 'terminated', 'pending']),
    body('terminationDate').optional().isISO8601().toDate(),
    body('terminationReason').optional().isString().trim(),
    body('terminationType').optional().isIn(['voluntary', 'involuntary', 'retirement', 'layoff']),
    body('rehireEligible').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const employee = await employeeService.changeStatus(
        req.params.id,
        req.auth!.organizationId,
        req.body.status,
        req.auth!.userId,
        {
          terminationDate: req.body.terminationDate,
          terminationReason: req.body.terminationReason,
          terminationType: req.body.terminationType,
          rehireEligible: req.body.rehireEligible,
        }
      );
      sendSuccess(res, employee);
    } catch (error) {
      next(error);
    }
  }
);

// Get direct reports
router.get(
  '/:id/direct-reports',
  requireCapability('view_employees'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const directReports = await employeeService.getDirectReports(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, directReports);
    } catch (error) {
      next(error);
    }
  }
);

// Bulk import employees
router.post(
  '/bulk',
  requireCapability('create_employees'),
  validate([
    body('employees').isArray({ min: 1, max: 500 }),
    body('employees.*.firstName').isString().trim().notEmpty(),
    body('employees.*.lastName').isString().trim().notEmpty(),
    body('employees.*.email').isEmail().normalizeEmail(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await employeeService.bulkCreate(
        req.auth!.organizationId,
        req.body.employees,
        req.auth!.userId
      );
      sendCreated(res, result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
