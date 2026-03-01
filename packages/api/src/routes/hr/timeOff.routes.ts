import { Router, Request, Response, NextFunction } from 'express';
import { timeOffService } from '../../services/hr/timeOff.service';
import { authenticate, requireCapability } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../../utils/response';

const router = Router();

router.use(authenticate);

// ============ Time Entries ============

// Create time entry
router.post(
  '/time-entries',
  requireCapability('submit_time'),
  validate([
    body('employeeId').isMongoId(),
    body('date').isISO8601().toDate(),
    body('hours').isFloat({ min: 0, max: 24 }),
    body('type').optional().isIn(['regular', 'overtime', 'double_time', 'holiday', 'pto', 'sick', 'unpaid']),
    body('projectId').optional().isMongoId(),
    body('taskId').optional().isMongoId(),
    body('description').optional().isString().trim(),
    body('billable').optional().isBoolean(),
    body('startTime').optional().isString(),
    body('endTime').optional().isString(),
    body('breakMinutes').optional().isInt({ min: 0 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const entry = await timeOffService.createTimeEntry(
        {
          organizationId: req.auth!.organizationId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, entry);
    } catch (error) {
      next(error);
    }
  }
);

// List time entries
router.get(
  '/time-entries',
  requireCapability('view_time'),
  validate([
    query('employeeId').optional().isMongoId(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('status').optional().isIn(['draft', 'submitted', 'approved', 'rejected']),
    query('type').optional().isIn(['regular', 'overtime', 'double_time', 'holiday', 'pto', 'sick', 'unpaid']),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 50;
      const result = await timeOffService.queryTimeEntries({
        organizationId: req.auth!.organizationId,
        employeeId: req.query.employeeId as string,
        startDate: req.query.startDate as unknown as Date,
        endDate: req.query.endDate as unknown as Date,
        status: req.query.status as any,
        entryType: req.query.type as string,
        page,
        limit,
      });
      sendSuccess(res, {
        entries: result.entries,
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

// Submit time entries for approval
router.post(
  '/time-entries/submit',
  requireCapability('submit_time'),
  validate([
    body('entryIds').isArray({ min: 1 }),
    body('entryIds.*').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const entries = await timeOffService.submitTimeEntries(
        req.body.entryIds,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, entries);
    } catch (error) {
      next(error);
    }
  }
);

// Approve time entries
router.post(
  '/time-entries/approve',
  requireCapability('approve_time'),
  validate([
    body('entryIds').isArray({ min: 1 }),
    body('entryIds.*').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const entries = await timeOffService.approveTimeEntries(
        req.body.entryIds,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, entries);
    } catch (error) {
      next(error);
    }
  }
);

// Reject time entries
router.post(
  '/time-entries/reject',
  requireCapability('approve_time'),
  validate([
    body('entryIds').isArray({ min: 1 }),
    body('entryIds.*').isMongoId(),
    body('reason').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const entries = await timeOffService.rejectTimeEntries(
        req.body.entryIds,
        req.auth!.organizationId,
        req.body.reason,
        req.auth!.userId
      );
      sendSuccess(res, entries);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Time Off Policies ============

// Create policy
router.post(
  '/policies',
  requireCapability('manage_hr_settings'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('code').optional().isString().trim(),
    body('description').optional().isString(),
    body('type').isIn(['vacation', 'sick', 'personal', 'parental', 'bereavement', 'jury_duty', 'military', 'unpaid', 'other']),
    body('accrualType').isIn(['none', 'fixed', 'accrual', 'unlimited']),
    body('accrualRate').optional().isFloat({ min: 0 }),
    body('accrualFrequency').optional().isIn(['per_pay_period', 'monthly', 'quarterly', 'annually']),
    body('accrualStartDate').optional().isIn(['hire_date', 'calendar_year', 'anniversary']),
    body('maxAccrual').optional().isFloat({ min: 0 }),
    body('maxCarryover').optional().isFloat({ min: 0 }),
    body('carryoverExpiration').optional().isIn(['none', 'end_of_year', 'end_of_quarter', 'custom']),
    body('waitingPeriodDays').optional().isInt({ min: 0 }),
    body('minIncrement').optional().isFloat({ min: 0 }),
    body('requiresApproval').optional().isBoolean(),
    body('allowNegativeBalance').optional().isBoolean(),
    body('isPaid').optional().isBoolean(),
    body('appliesToEmploymentTypes').optional().isArray(),
    body('appliesToDepartments').optional().isArray(),
    body('appliesToLocations').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const policy = await timeOffService.createPolicy(
        {
          organizationId: req.auth!.organizationId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, policy);
    } catch (error) {
      next(error);
    }
  }
);

// List policies
router.get(
  '/policies',
  requireCapability('view_time'),
  validate([
    query('type').optional().isIn(['vacation', 'sick', 'personal', 'parental', 'bereavement', 'jury_duty', 'military', 'unpaid', 'other']),
    query('isActive').optional().isBoolean().toBoolean(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 50;
      const result = await timeOffService.queryPolicies({
        organizationId: req.auth!.organizationId,
        type: req.query.type as string,
        isActive: req.query.isActive as unknown as boolean,
        page,
        limit,
      });
      sendSuccess(res, {
        policies: result.policies,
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

// Get policy by ID
router.get(
  '/policies/:id',
  requireCapability('view_time'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const policy = await timeOffService.getPolicyById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, policy);
    } catch (error) {
      next(error);
    }
  }
);

// Update policy
router.patch(
  '/policies/:id',
  requireCapability('manage_hr_settings'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('description').optional().isString(),
    body('accrualRate').optional().isFloat({ min: 0 }),
    body('maxAccrual').optional().isFloat({ min: 0 }),
    body('maxCarryover').optional().isFloat({ min: 0 }),
    body('requiresApproval').optional().isBoolean(),
    body('isActive').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const policy = await timeOffService.updatePolicy(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, policy);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Time Off Requests ============

// Create request
router.post(
  '/requests',
  requireCapability('submit_time'),
  validate([
    body('employeeId').isMongoId(),
    body('policyId').isMongoId(),
    body('startDate').isISO8601().toDate(),
    body('endDate').isISO8601().toDate(),
    body('totalHours').isFloat({ min: 0 }),
    body('reason').optional().isString().trim(),
    body('notes').optional().isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const request = await timeOffService.createRequest(
        {
          organizationId: req.auth!.organizationId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, request);
    } catch (error) {
      next(error);
    }
  }
);

// List requests
router.get(
  '/requests',
  requireCapability('view_time'),
  validate([
    query('employeeId').optional().isMongoId(),
    query('policyId').optional().isMongoId(),
    query('status').optional().custom((value) => {
      if (Array.isArray(value)) return true;
      return ['pending', 'approved', 'rejected', 'cancelled', 'taken'].includes(value);
    }),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;
      const result = await timeOffService.queryRequests({
        organizationId: req.auth!.organizationId,
        employeeId: req.query.employeeId as string,
        timeOffPolicyId: req.query.policyId as string,
        status: req.query.status as any,
        startDate: req.query.startDate as unknown as Date,
        endDate: req.query.endDate as unknown as Date,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, {
        requests: result.requests,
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

// Get request by ID
router.get(
  '/requests/:id',
  requireCapability('view_time'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const request = await timeOffService.getRequestById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, request);
    } catch (error) {
      next(error);
    }
  }
);

// Approve request
router.post(
  '/requests/:id/approve',
  requireCapability('approve_time'),
  validate([
    param('id').isMongoId(),
    body('comments').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const request = await timeOffService.approveRequest(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId,
        req.body.comments
      );
      sendSuccess(res, request);
    } catch (error) {
      next(error);
    }
  }
);

// Reject request
router.post(
  '/requests/:id/reject',
  requireCapability('approve_time'),
  validate([
    param('id').isMongoId(),
    body('reason').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const request = await timeOffService.rejectRequest(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId,
        req.body.reason
      );
      sendSuccess(res, request);
    } catch (error) {
      next(error);
    }
  }
);

// Cancel request
router.post(
  '/requests/:id/cancel',
  requireCapability('submit_time'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const request = await timeOffService.cancelRequest(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, request);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Time Off Balances ============

// Get employee balances
router.get(
  '/balances/:employeeId',
  requireCapability('view_time'),
  validate([param('employeeId').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const balances = await timeOffService.getEmployeeBalances(
        req.params.employeeId,
        req.auth!.organizationId
      );
      sendSuccess(res, balances);
    } catch (error) {
      next(error);
    }
  }
);

// Adjust balance
router.post(
  '/balances/:employeeId/adjust',
  requireCapability('manage_hr_settings'),
  validate([
    param('employeeId').isMongoId(),
    body('policyId').isMongoId(),
    body('adjustment').isFloat(),
    body('reason').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const balance = await timeOffService.adjustBalance(
        req.params.employeeId,
        req.auth!.organizationId,
        req.body.policyId,
        req.body.adjustment,
        req.body.reason,
        req.auth!.userId
      );
      sendSuccess(res, balance);
    } catch (error) {
      next(error);
    }
  }
);

// Run accruals (typically called by a scheduled job)
router.post(
  '/balances/run-accruals',
  requireCapability('manage_hr_settings'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await timeOffService.runAccruals(
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
