import { Router, Request, Response, NextFunction } from 'express';
import { serviceProviderService } from '../services/serviceProvider.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ CRUD ============

router.post(
  '/',
  requireCapability('manage_organization'),
  validate([
    body('userId').isMongoId(),
    body('displayName').isString().trim().notEmpty(),
    body('title').optional().isString().trim(),
    body('bio').optional().isString().trim(),
    body('profileImageUrl').optional().isString().trim(),
    body('specialties').optional().isArray(),
    body('credentials').optional().isArray(),
    body('locationIds').optional().isArray(),
    body('defaultSchedule').optional().isObject(),
    body('timezone').optional().isString().trim(),
    body('bookingBuffer').optional().isInt({ min: 0 }),
    body('maxDailyAppointments').optional().isInt({ min: 1 }),
    body('serviceIds').optional().isArray(),
    body('commissionRate').optional().isFloat({ min: 0, max: 1 }),
    body('commissionRuleId').optional().isMongoId(),
    body('acceptsNewClients').optional().isBoolean(),
    body('allowOnlineBooking').optional().isBoolean(),
    body('sortOrder').optional().isInt({ min: 0 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const provider = await serviceProviderService.create(
        { organizationId: req.auth!.organizationId, ...req.body },
        req.auth!.userId
      );
      sendCreated(res, provider);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/',
  requireCapability('view_schedule'),
  validate([
    query('status').optional().isIn(['active', 'inactive', 'on_leave']),
    query('locationId').optional().isMongoId(),
    query('serviceId').optional().isMongoId(),
    query('allowOnlineBooking').optional().isBoolean().toBoolean(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await serviceProviderService.getProviders({
        organizationId: req.auth!.organizationId,
        status: req.query.status as 'active' | 'inactive' | 'on_leave',
        locationId: req.query.locationId as string,
        serviceId: req.query.serviceId as string,
        allowOnlineBooking: req.query.allowOnlineBooking as unknown as boolean,
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 50,
      });
      sendSuccess(res, {
        providers: result.providers,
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
      const provider = await serviceProviderService.getById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, provider);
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
    body('displayName').optional().isString().trim(),
    body('title').optional().isString().trim(),
    body('bio').optional().isString().trim(),
    body('profileImageUrl').optional().isString().trim(),
    body('specialties').optional().isArray(),
    body('credentials').optional().isArray(),
    body('locationIds').optional().isArray(),
    body('timezone').optional().isString().trim(),
    body('bookingBuffer').optional().isInt({ min: 0 }),
    body('maxDailyAppointments').optional().isInt({ min: 1 }),
    body('serviceIds').optional().isArray(),
    body('commissionRate').optional().isFloat({ min: 0, max: 1 }),
    body('commissionRuleId').optional().isMongoId(),
    body('status').optional().isIn(['active', 'inactive', 'on_leave']),
    body('acceptsNewClients').optional().isBoolean(),
    body('allowOnlineBooking').optional().isBoolean(),
    body('sortOrder').optional().isInt({ min: 0 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const provider = await serviceProviderService.update(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, provider);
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
      await serviceProviderService.delete(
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

// ============ Schedule Management ============

router.get(
  '/:id/schedule',
  requireCapability('view_schedule'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const schedule = await serviceProviderService.getSchedule(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, schedule);
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/:id/schedule',
  requireCapability('manage_organization'),
  validate([
    param('id').isMongoId(),
    body('schedule').isObject(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const provider = await serviceProviderService.updateSchedule(
        req.params.id,
        req.auth!.organizationId,
        req.body.schedule,
        req.auth!.userId
      );
      sendSuccess(res, provider);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Time Off / Schedule Overrides ============

router.get(
  '/:id/time-off',
  requireCapability('view_schedule'),
  validate([
    param('id').isMongoId(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const overrides = await serviceProviderService.getTimeOff(
        req.params.id,
        req.auth!.organizationId,
        req.query.startDate as unknown as Date,
        req.query.endDate as unknown as Date
      );
      sendSuccess(res, overrides);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/:id/time-off',
  requireCapability('manage_organization'),
  validate([
    param('id').isMongoId(),
    body('type').isIn(['time_off', 'special_hours', 'blocked']),
    body('startDate').isISO8601().toDate(),
    body('endDate').isISO8601().toDate(),
    body('customHours').optional().isArray(),
    body('reason').optional().isString().trim(),
    body('isAllDay').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const override = await serviceProviderService.addTimeOff(
        {
          organizationId: req.auth!.organizationId,
          providerId: req.params.id,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, override);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/:id/time-off/:overrideId',
  requireCapability('manage_organization'),
  validate([
    param('id').isMongoId(),
    param('overrideId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await serviceProviderService.deleteTimeOff(
        req.params.overrideId,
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

router.patch(
  '/:id/services',
  requireCapability('manage_organization'),
  validate([
    param('id').isMongoId(),
    body('serviceIds').isArray(),
    body('serviceIds.*').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const provider = await serviceProviderService.updateServices(
        req.params.id,
        req.auth!.organizationId,
        req.body.serviceIds,
        req.auth!.userId
      );
      sendSuccess(res, provider);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Stats ============

router.get(
  '/:id/stats',
  requireCapability('view_reports'),
  validate([
    param('id').isMongoId(),
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await serviceProviderService.getStats(
        req.params.id,
        req.auth!.organizationId,
        req.query.startDate as unknown as Date,
        req.query.endDate as unknown as Date
      );
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
