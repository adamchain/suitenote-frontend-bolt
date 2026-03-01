import { Router, Request, Response, NextFunction } from 'express';
import { performanceService } from '../../services/hr/performance.service';
import { authenticate, requireCapability } from '../../middleware/auth';
import { validate } from '../../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../../utils/response';

const router = Router();

router.use(authenticate);

// ============ Review Cycles ============

// Create review cycle
router.post(
  '/review-cycles',
  requireCapability('manage_hr_settings'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString(),
    body('type').optional().isIn(['annual', 'semi_annual', 'quarterly', 'probation', 'project', 'custom']),
    body('periodStart').isISO8601().toDate(),
    body('periodEnd').isISO8601().toDate(),
    body('phases').optional().isArray(),
    body('settings').optional().isObject(),
    body('competencyIds').optional().isArray(),
    body('ratingScale').optional().isObject(),
    body('includeAllEmployees').optional().isBoolean(),
    body('departments').optional().isArray(),
    body('excludedEmployees').optional().isArray(),
    body('minTenureDays').optional().isInt({ min: 0 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const cycle = await performanceService.createReviewCycle(
        {
          organizationId: req.auth!.organizationId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, cycle);
    } catch (error) {
      next(error);
    }
  }
);

// List review cycles
router.get(
  '/review-cycles',
  requireCapability('view_performance_reviews'),
  validate([
    query('status').optional().isIn(['draft', 'scheduled', 'active', 'calibration', 'completed', 'cancelled']),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 50 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;
      const result = await performanceService.queryReviewCycles({
        organizationId: req.auth!.organizationId,
        status: req.query.status as string,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, {
        cycles: result.cycles,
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

// Get review cycle by ID
router.get(
  '/review-cycles/:id',
  requireCapability('view_performance_reviews'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const cycle = await performanceService.getReviewCycleById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, cycle);
    } catch (error) {
      next(error);
    }
  }
);

// Launch review cycle
router.post(
  '/review-cycles/:id/launch',
  requireCapability('manage_hr_settings'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const cycle = await performanceService.launchReviewCycle(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, cycle);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Performance Reviews ============

// List reviews
router.get(
  '/reviews',
  requireCapability('view_performance_reviews'),
  validate([
    query('reviewCycleId').optional().isMongoId(),
    query('employeeId').optional().isMongoId(),
    query('reviewerId').optional().isMongoId(),
    query('status').optional().custom((value) => {
      if (Array.isArray(value)) return true;
      return ['not_started', 'self_review_pending', 'self_review_complete', 'manager_review_pending', 'manager_review_complete', 'calibration', 'acknowledged', 'completed'].includes(value);
    }),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;
      const result = await performanceService.queryReviews({
        organizationId: req.auth!.organizationId,
        reviewCycleId: req.query.reviewCycleId as string,
        employeeId: req.query.employeeId as string,
        reviewerId: req.query.reviewerId as string,
        status: req.query.status as any,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, {
        reviews: result.reviews,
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

// Get review by ID
router.get(
  '/reviews/:id',
  requireCapability('view_performance_reviews'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const review = await performanceService.getReviewById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, review);
    } catch (error) {
      next(error);
    }
  }
);

// Submit self review
router.post(
  '/reviews/:id/self-review',
  requireCapability('view_performance_reviews'),
  validate([
    param('id').isMongoId(),
    body('selfReview').isObject(),
    body('competencyRatings').optional().isArray(),
    body('goalRatings').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const review = await performanceService.submitSelfReview(
        req.params.id,
        req.auth!.organizationId,
        req.body.selfReview,
        req.body.competencyRatings || [],
        req.body.goalRatings || [],
        req.auth!.userId
      );
      sendSuccess(res, review);
    } catch (error) {
      next(error);
    }
  }
);

// Submit manager review
router.post(
  '/reviews/:id/manager-review',
  requireCapability('conduct_reviews'),
  validate([
    param('id').isMongoId(),
    body('managerReview').isObject(),
    body('competencyRatings').optional().isArray(),
    body('goalRatings').optional().isArray(),
    body('recommendations').optional().isObject(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const review = await performanceService.submitManagerReview(
        req.params.id,
        req.auth!.organizationId,
        req.body.managerReview,
        req.body.competencyRatings || [],
        req.body.goalRatings || [],
        req.body.recommendations,
        req.auth!.userId
      );
      sendSuccess(res, review);
    } catch (error) {
      next(error);
    }
  }
);

// Acknowledge review
router.post(
  '/reviews/:id/acknowledge',
  requireCapability('view_performance_reviews'),
  validate([
    param('id').isMongoId(),
    body('comments').optional().isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const review = await performanceService.acknowledgeReview(
        req.params.id,
        req.auth!.organizationId,
        req.body.comments || '',
        req.auth!.userId
      );
      sendSuccess(res, review);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Goals ============

// Create goal
router.post(
  '/goals',
  requireCapability('manage_goals'),
  validate([
    body('employeeId').isMongoId(),
    body('title').isString().trim().notEmpty(),
    body('description').optional().isString(),
    body('type').optional().isIn(['individual', 'team', 'department', 'organization']),
    body('category').optional().isString().trim(),
    body('parentGoalId').optional().isMongoId(),
    body('departmentId').optional().isMongoId(),
    body('keyResults').optional().isArray(),
    body('startDate').optional().isISO8601().toDate(),
    body('dueDate').isISO8601().toDate(),
    body('weight').optional().isInt({ min: 0, max: 100 }),
    body('priority').optional().isIn(['low', 'medium', 'high', 'critical']),
    body('visibility').optional().isIn(['private', 'manager', 'team', 'department', 'organization']),
    body('reviewCycleId').optional().isMongoId(),
    body('requiresApproval').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const goal = await performanceService.createGoal(
        {
          organizationId: req.auth!.organizationId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, goal);
    } catch (error) {
      next(error);
    }
  }
);

// List goals
router.get(
  '/goals',
  requireCapability('view_goals'),
  validate([
    query('employeeId').optional().isMongoId(),
    query('departmentId').optional().isMongoId(),
    query('status').optional().custom((value) => {
      if (Array.isArray(value)) return true;
      return ['draft', 'active', 'on_track', 'at_risk', 'behind', 'completed', 'cancelled'].includes(value);
    }),
    query('reviewCycleId').optional().isMongoId(),
    query('type').optional().isIn(['individual', 'team', 'department', 'organization']),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;
      const result = await performanceService.queryGoals({
        organizationId: req.auth!.organizationId,
        employeeId: req.query.employeeId as string,
        departmentId: req.query.departmentId as string,
        status: req.query.status as any,
        reviewCycleId: req.query.reviewCycleId as string,
        type: req.query.type as string,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, {
        goals: result.goals,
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

// Get goal by ID
router.get(
  '/goals/:id',
  requireCapability('view_goals'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const goal = await performanceService.getGoalById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, goal);
    } catch (error) {
      next(error);
    }
  }
);

// Update goal
router.patch(
  '/goals/:id',
  requireCapability('manage_goals'),
  validate([
    param('id').isMongoId(),
    body('title').optional().isString().trim(),
    body('description').optional().isString(),
    body('keyResults').optional().isArray(),
    body('dueDate').optional().isISO8601().toDate(),
    body('weight').optional().isInt({ min: 0, max: 100 }),
    body('priority').optional().isIn(['low', 'medium', 'high', 'critical']),
    body('status').optional().isIn(['draft', 'active', 'on_track', 'at_risk', 'behind', 'completed', 'cancelled']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const goal = await performanceService.updateGoal(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, goal);
    } catch (error) {
      next(error);
    }
  }
);

// Add goal check-in
router.post(
  '/goals/:id/check-ins',
  requireCapability('view_goals'),
  validate([
    param('id').isMongoId(),
    body('progress').isInt({ min: 0, max: 100 }),
    body('notes').optional().isString(),
    body('keyResultUpdates').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const goal = await performanceService.addGoalCheckIn(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, goal);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Competencies ============

// Create competency
router.post(
  '/competencies',
  requireCapability('manage_hr_settings'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('code').optional().isString().trim(),
    body('description').optional().isString(),
    body('category').optional().isString().trim(),
    body('proficiencyLevels').optional().isArray(),
    body('applicableToAll').optional().isBoolean(),
    body('applicableDepartments').optional().isArray(),
    body('applicableJobLevels').optional().isArray(),
    body('defaultWeight').optional().isInt({ min: 1 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const competency = await performanceService.createCompetency(
        {
          organizationId: req.auth!.organizationId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, competency);
    } catch (error) {
      next(error);
    }
  }
);

// List competencies
router.get(
  '/competencies',
  requireCapability('view_performance_reviews'),
  validate([
    query('category').optional().isString().trim(),
    query('isActive').optional().isBoolean().toBoolean(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 50;
      const result = await performanceService.queryCompetencies({
        organizationId: req.auth!.organizationId,
        category: req.query.category as string,
        isActive: req.query.isActive as unknown as boolean,
        page,
        limit,
      });
      sendSuccess(res, {
        competencies: result.competencies,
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

export default router;
