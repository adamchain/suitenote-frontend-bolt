import { Router, Request, Response, NextFunction } from 'express';
import { appointmentService } from '../services/appointment.service';
import { availabilityService } from '../services/availability.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Availability ============

router.get(
  '/availability',
  requireCapability('view_schedule'),
  validate([
    query('serviceIds').isString().notEmpty(),
    query('providerId').optional().isMongoId(),
    query('locationId').optional().isMongoId(),
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
    query('timezone').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const serviceIds = (req.query.serviceIds as string).split(',');
      const availability = await availabilityService.getAvailableSlots({
        organizationId: req.auth!.organizationId,
        serviceIds,
        providerId: req.query.providerId as string,
        locationId: req.query.locationId as string,
        startDate: req.query.startDate as unknown as Date,
        endDate: req.query.endDate as unknown as Date,
        timezone: req.query.timezone as string,
      });
      sendSuccess(res, availability);
    } catch (error) {
      next(error);
    }
  }
);

// ============ CRUD ============

router.post(
  '/',
  requireCapability('create_events'),
  validate([
    body('contactId').optional().isMongoId(),
    body('guest').optional().isObject(),
    body('guest.firstName').optional().isString().trim().notEmpty(),
    body('guest.lastName').optional().isString().trim(),
    body('guest.email').optional().isEmail().normalizeEmail(),
    body('guest.phone').optional().isString().trim(),
    body('primaryProviderId').optional().isMongoId(),
    body('locationId').optional().isMongoId(),
    body('services').isArray({ min: 1 }),
    body('services.*.serviceId').isMongoId(),
    body('services.*.providerId').optional().isMongoId(),
    body('scheduledStart').isISO8601().toDate(),
    body('bookingSource').optional().isIn(['online', 'phone', 'walk_in', 'internal']),
    body('customerNotes').optional().isString().trim(),
    body('internalNotes').optional().isString().trim(),
    body('discountAmount').optional().isInt({ min: 0 }),
    body('discountReason').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Validate that either contactId or guest info is provided
      if (!req.body.contactId && !req.body.guest) {
        res.status(400).json({ error: { message: 'Either contactId or guest information is required' } });
        return;
      }
      if (req.body.guest && (!req.body.guest.firstName || !req.body.guest.email)) {
        res.status(400).json({ error: { message: 'Guest first name and email are required' } });
        return;
      }
      const appointment = await appointmentService.create(
        { organizationId: req.auth!.organizationId, ...req.body },
        req.auth!.userId
      );
      sendCreated(res, appointment);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/',
  requireCapability('view_schedule'),
  validate([
    query('contactId').optional().isMongoId(),
    query('providerId').optional().isMongoId(),
    query('locationId').optional().isMongoId(),
    query('status').optional().isString(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const status = req.query.status as string;
      const statusArray = status ? status.split(',') : undefined;

      const result = await appointmentService.query({
        organizationId: req.auth!.organizationId,
        contactId: req.query.contactId as string,
        providerId: req.query.providerId as string,
        locationId: req.query.locationId as string,
        status: statusArray,
        startDate: req.query.startDate as unknown as Date,
        endDate: req.query.endDate as unknown as Date,
        page: Number(req.query.page) || 1,
        limit: Number(req.query.limit) || 50,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });

      sendSuccess(res, {
        appointments: result.appointments,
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
  '/calendar',
  requireCapability('view_schedule'),
  validate([
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
    query('providerId').optional().isMongoId(),
    query('locationId').optional().isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const appointments = await appointmentService.getCalendarView(
        req.auth!.organizationId,
        req.query.startDate as unknown as Date,
        req.query.endDate as unknown as Date,
        req.query.providerId as string,
        req.query.locationId as string
      );
      sendSuccess(res, appointments);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/stats',
  requireCapability('view_reports'),
  validate([
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await appointmentService.getStats(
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

router.get(
  '/:id',
  requireCapability('view_schedule'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const appointment = await appointmentService.getById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, appointment);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Status Transitions ============

router.post(
  '/:id/confirm',
  requireCapability('edit_events'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const appointment = await appointmentService.confirm(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, appointment);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/:id/check-in',
  requireCapability('edit_events'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const appointment = await appointmentService.checkIn(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, appointment);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/:id/start',
  requireCapability('edit_events'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const appointment = await appointmentService.start(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, appointment);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/:id/complete',
  requireCapability('edit_events'),
  validate([
    param('id').isMongoId(),
    body('notes').optional().isString().trim(),
    body('inventoryConsumed').optional().isArray(),
    body('inventoryConsumed.*.inventoryItemId').optional().isMongoId(),
    body('inventoryConsumed.*.quantity').optional().isFloat({ min: 0 }),
    body('inventoryConsumed.*.unit').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const appointment = await appointmentService.complete(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, appointment);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/:id/cancel',
  requireCapability('delete_events'),
  validate([
    param('id').isMongoId(),
    body('reason').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const appointment = await appointmentService.cancel(
        req.params.id,
        req.auth!.organizationId,
        req.body.reason,
        req.auth!.userId
      );
      sendSuccess(res, appointment);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/:id/no-show',
  requireCapability('edit_events'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const appointment = await appointmentService.markNoShow(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, appointment);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Rescheduling ============

router.post(
  '/:id/reschedule',
  requireCapability('edit_events'),
  validate([
    param('id').isMongoId(),
    body('scheduledStart').isISO8601().toDate(),
    body('providerId').optional().isMongoId(),
    body('reason').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const appointment = await appointmentService.reschedule(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, appointment);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
