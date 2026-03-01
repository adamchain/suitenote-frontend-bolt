import { Router } from 'express';
import { amortizationService } from '../services/amortization.service';
import { authenticate, requireCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Schedules ============

// Create schedule
router.post(
  '/schedules',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const schedule = await amortizationService.createSchedule(
        {
          organizationId: req.user!.organizationId,
          ...req.body,
        },
        req.user!.userId
      );
      sendCreated(res, schedule);
    } catch (error) {
      next(error);
    }
  }
);

// List schedules
router.get(
  '/schedules',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const { assetId, contractId, search, page, limit, sortBy, sortOrder } = req.query;

      const result = await amortizationService.querySchedules({
        organizationId: req.user!.organizationId,
        assetId: assetId as string,
        contractId: contractId as string,
        search: search as string,
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
        sortBy: sortBy as string,
        sortOrder: sortOrder as 'asc' | 'desc',
      });

      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Get schedule by ID
router.get(
  '/schedules/:id',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const schedule = await amortizationService.getScheduleById(
        req.params.id,
        req.user!.organizationId
      );
      sendSuccess(res, schedule);
    } catch (error) {
      next(error);
    }
  }
);

// Update schedule
router.patch(
  '/schedules/:id',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const schedule = await amortizationService.updateSchedule(
        req.params.id,
        req.user!.organizationId,
        req.body,
        req.user!.userId
      );
      sendSuccess(res, schedule);
    } catch (error) {
      next(error);
    }
  }
);

// Delete schedule
router.delete(
  '/schedules/:id',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      await amortizationService.deleteSchedule(
        req.params.id,
        req.user!.organizationId
      );
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Events ============

// Add event to schedule
router.post(
  '/schedules/:id/events',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const schedule = await amortizationService.addEvent(
        req.params.id,
        req.user!.organizationId,
        req.body,
        req.user!.userId
      );
      sendSuccess(res, schedule);
    } catch (error) {
      next(error);
    }
  }
);

// Update event in schedule
router.patch(
  '/schedules/:id/events/:eventId',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const schedule = await amortizationService.updateEvent(
        req.params.id,
        req.user!.organizationId,
        req.params.eventId,
        req.body,
        req.user!.userId
      );
      sendSuccess(res, schedule);
    } catch (error) {
      next(error);
    }
  }
);

// Delete event from schedule
router.delete(
  '/schedules/:id/events/:eventId',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const schedule = await amortizationService.deleteEvent(
        req.params.id,
        req.user!.organizationId,
        req.params.eventId,
        req.user!.userId
      );
      sendSuccess(res, schedule);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Calculations ============

// Calculate preview (without saving)
router.post(
  '/calculate',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const result = amortizationService.calculatePreview(req.body);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Solve for unknown variable
router.post(
  '/solve',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const result = amortizationService.solveForUnknown(req.body);
      sendSuccess(res, { value: result, solveFor: req.body.solveFor });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Related Queries ============

// Get schedules for asset
router.get(
  '/for-asset/:assetId',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const schedules = await amortizationService.getSchedulesForAsset(
        req.user!.organizationId,
        req.params.assetId
      );
      sendSuccess(res, schedules);
    } catch (error) {
      next(error);
    }
  }
);

// Get schedules for contract
router.get(
  '/for-contract/:contractId',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const schedules = await amortizationService.getSchedulesForContract(
        req.user!.organizationId,
        req.params.contractId
      );
      sendSuccess(res, schedules);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Linking ============

// Link schedule to asset
router.post(
  '/schedules/:id/link-asset',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const { assetId } = req.body;
      const schedule = await amortizationService.linkToAsset(
        req.params.id,
        req.user!.organizationId,
        assetId
      );
      sendSuccess(res, schedule);
    } catch (error) {
      next(error);
    }
  }
);

// Unlink schedule from asset
router.post(
  '/schedules/:id/unlink-asset',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const schedule = await amortizationService.unlinkFromAsset(
        req.params.id,
        req.user!.organizationId
      );
      sendSuccess(res, schedule);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
