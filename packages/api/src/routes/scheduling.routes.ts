import { Router, Request, Response, NextFunction } from 'express';
import { schedulingService } from '../services/scheduling.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Event Types ============

router.post(
  '/event-types',
  requireCapability('manage_organization'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('label').isString().trim().notEmpty(),
    body('defaultDuration').isInt({ min: 5 }),
    body('allowedParticipantTypes').isArray(),
    body('requiresResource').isBoolean(),
    body('allowedResourceTypes').optional().isArray(),
    body('reminderDefaults').optional().isArray(),
    body('color').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const eventType = await schedulingService.createEventType(
        { organizationId: req.auth!.organizationId, ...req.body },
        req.auth!.userId
      );
      res.status(201).json(eventType);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/event-types',
  requireCapability('view_schedule'),
  validate([query('activeOnly').optional().isBoolean().toBoolean()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const eventTypes = await schedulingService.getEventTypes(
        req.auth!.organizationId,
        req.query.activeOnly as unknown as boolean
      );
      res.json(eventTypes);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/event-types/:id',
  requireCapability('view_schedule'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const eventType = await schedulingService.getEventTypeById(
        req.params.id,
        req.auth!.organizationId
      );
      res.json(eventType);
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/event-types/:id',
  requireCapability('manage_organization'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('label').optional().isString().trim(),
    body('defaultDuration').optional().isInt({ min: 5 }),
    body('isActive').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const eventType = await schedulingService.updateEventType(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      res.json(eventType);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Resources ============

router.post(
  '/resources',
  requireCapability('manage_organization'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('type').isString().trim().notEmpty(),
    body('locationId').optional().isMongoId(),
    body('capacity').optional().isInt({ min: 1 }),
    body('description').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const resource = await schedulingService.createResource(
        { organizationId: req.auth!.organizationId, ...req.body },
        req.auth!.userId
      );
      res.status(201).json(resource);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/resources',
  requireCapability('view_schedule'),
  validate([
    query('type').optional().isString().trim(),
    query('locationId').optional().isMongoId(),
    query('activeOnly').optional().isBoolean().toBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const resources = await schedulingService.getResources(
        req.auth!.organizationId,
        req.query.type as string,
        req.query.locationId as string,
        req.query.activeOnly as unknown as boolean
      );
      res.json(resources);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/resources/:id',
  requireCapability('view_schedule'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const resource = await schedulingService.getResourceById(
        req.params.id,
        req.auth!.organizationId
      );
      res.json(resource);
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/resources/:id',
  requireCapability('manage_organization'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('type').optional().isString().trim(),
    body('capacity').optional().isInt({ min: 1 }),
    body('description').optional().isString().trim(),
    body('isActive').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const resource = await schedulingService.updateResource(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      res.json(resource);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Events ============

router.post(
  '/events',
  requireCapability('create_events'),
  validate([
    body('eventTypeId').optional().isMongoId(),
    body('title').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('locationId').optional().isMongoId(),
    body('resourceId').optional().isMongoId(),
    body('startAt').isISO8601().toDate(),
    body('endAt').isISO8601().toDate(),
    body('isAllDay').optional().isBoolean(),
    body('participants').optional().isArray(),
    body('reminders').optional().isArray(),
    body('workflowInstanceId').optional().isMongoId(),
    body('workflowStepId').optional().isString().trim(),
    body('metadata').optional().isObject(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await schedulingService.createEvent(
        {
          ...req.body,
          organizationId: req.auth!.organizationId,
          createdBy: req.auth!.userId,
          participants: req.body.participants ?? [],
        },
        req.auth!.userId
      );
      sendCreated(res, event);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/events',
  requireCapability('view_schedule'),
  validate([
    query('eventTypeId').optional().isMongoId(),
    query('locationId').optional().isMongoId(),
    query('resourceId').optional().isMongoId(),
    query('userId').optional().isMongoId(),
    query('contactId').optional().isMongoId(),
    query('status').optional().isIn(['scheduled', 'confirmed', 'in_progress', 'completed', 'cancelled', 'no_show']),
    query('startAfter').optional().isISO8601().toDate(),
    query('startBefore').optional().isISO8601().toDate(),
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const startAfter = (req.query.startAfter || req.query.startDate) as Date | undefined;
      const startBefore = (req.query.startBefore || req.query.endDate) as Date | undefined;
      const page = Number(req.query.page) || 1;
      const limit = Number(req.query.limit) || 50;
      const result = await schedulingService.queryEvents({
        organizationId: req.auth!.organizationId,
        eventTypeId: req.query.eventTypeId as string,
        locationId: req.query.locationId as string,
        resourceId: req.query.resourceId as string,
        userId: req.query.userId as string,
        contactId: req.query.contactId as string,
        status: req.query.status as string,
        startAfter,
        startBefore,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, {
        events: result.events,
        meta: {
          page,
          limit,
          total: result.total,
          hasMore: page * limit < result.total,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/events/calendar',
  requireCapability('view_schedule'),
  validate([
    query('startDate').isISO8601().toDate(),
    query('endDate').isISO8601().toDate(),
    query('userId').optional().isMongoId(),
    query('locationId').optional().isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const events = await schedulingService.getEventsForCalendar(
        req.auth!.organizationId,
        req.query.startDate as unknown as Date,
        req.query.endDate as unknown as Date,
        req.query.userId as string,
        req.query.locationId as string
      );
      sendSuccess(res, events);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/events/:id',
  requireCapability('view_schedule'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await schedulingService.getEventById(
        req.params.id,
        req.auth!.organizationId
      );
      res.json(event);
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/events/:id',
  requireCapability('edit_events'),
  validate([
    param('id').isMongoId(),
    body('title').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('locationId').optional().isMongoId(),
    body('resourceId').optional().isMongoId(),
    body('startAt').optional().isISO8601().toDate(),
    body('endAt').optional().isISO8601().toDate(),
    body('participants').optional().isArray(),
    body('reminders').optional().isArray(),
    body('notes').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await schedulingService.updateEvent(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, event);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/events/:id/confirm',
  requireCapability('edit_events'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await schedulingService.confirmEvent(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      res.json(event);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/events/:id/start',
  requireCapability('edit_events'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await schedulingService.startEvent(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      res.json(event);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/events/:id/complete',
  requireCapability('edit_events'),
  validate([
    param('id').isMongoId(),
    body('notes').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await schedulingService.completeEvent(
        req.params.id,
        req.auth!.organizationId,
        req.body.notes,
        req.auth!.userId
      );
      res.json(event);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/events/:id/cancel',
  requireCapability('delete_events'),
  validate([
    param('id').isMongoId(),
    body('reason').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await schedulingService.cancelEvent(
        req.params.id,
        req.auth!.organizationId,
        req.body.reason,
        req.auth!.userId
      );
      res.json(event);
    } catch (error) {
      next(error);
    }
  }
);

router.post(
  '/events/:id/no-show',
  requireCapability('edit_events'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await schedulingService.markNoShow(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      res.json(event);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/events/:id',
  requireCapability('delete_events'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await schedulingService.deleteEvent(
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

router.patch(
  '/events/:id/participants/:participantId/status',
  requireCapability('edit_events'),
  validate([
    param('id').isMongoId(),
    param('participantId').isMongoId(),
    body('participantType').isIn(['internal', 'contact']),
    body('status').isIn(['confirmed', 'declined', 'tentative']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const event = await schedulingService.updateParticipantStatus(
        req.params.id,
        req.auth!.organizationId,
        req.params.participantId,
        req.body.participantType,
        req.body.status
      );
      res.json(event);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Availability Rules ============

router.post(
  '/availability-rules',
  requireCapability('manage_organization'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('locationId').optional().isMongoId(),
    body('resourceId').optional().isMongoId(),
    body('userId').optional().isMongoId(),
    body('slots').isArray(),
    body('slots.*.dayOfWeek').isInt({ min: 0, max: 6 }),
    body('slots.*.startTime').matches(/^([01]\d|2[0-3]):([0-5]\d)$/),
    body('slots.*.endTime').matches(/^([01]\d|2[0-3]):([0-5]\d)$/),
    body('excludeDates').optional().isArray(),
    body('timezone').isString().trim().notEmpty(),
    body('effectiveFrom').optional().isISO8601().toDate(),
    body('effectiveTo').optional().isISO8601().toDate(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rule = await schedulingService.createAvailabilityRule(
        { organizationId: req.auth!.organizationId, ...req.body },
        req.auth!.userId
      );
      res.status(201).json(rule);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/availability-rules',
  requireCapability('view_schedule'),
  validate([
    query('locationId').optional().isMongoId(),
    query('resourceId').optional().isMongoId(),
    query('userId').optional().isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rules = await schedulingService.getAvailabilityRules(
        req.auth!.organizationId,
        req.query.locationId as string,
        req.query.resourceId as string,
        req.query.userId as string
      );
      res.json(rules);
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/availability-rules/:id',
  requireCapability('manage_organization'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('slots').optional().isArray(),
    body('excludeDates').optional().isArray(),
    body('timezone').optional().isString().trim(),
    body('isActive').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const rule = await schedulingService.updateAvailabilityRule(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      res.json(rule);
    } catch (error) {
      next(error);
    }
  }
);

router.delete(
  '/availability-rules/:id',
  requireCapability('manage_organization'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await schedulingService.deleteAvailabilityRule(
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

// ============ Stats ============

router.get(
  '/stats/events-by-status',
  requireCapability('view_schedule'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await schedulingService.getEventCountsByStatus(req.auth!.organizationId);
      res.json(Object.fromEntries(counts));
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/stats/upcoming-count',
  requireCapability('view_schedule'),
  validate([query('userId').optional().isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const count = await schedulingService.getUpcomingEventsCount(
        req.auth!.organizationId,
        req.query.userId as string
      );
      res.json({ count });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
