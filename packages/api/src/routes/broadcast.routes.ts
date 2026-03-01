import { Router } from 'express';
import { broadcastService } from '../services/broadcast.service';
import { authenticate, requireCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Audience Preview ============

// Preview audience for filters
router.post(
  '/audience/preview',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const { filters, limit } = req.body;
      const result = await broadcastService.previewAudience(
        req.user!.organizationId,
        filters,
        limit
      );
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Campaign CRUD ============

// Create campaign
router.post(
  '/campaigns',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const campaign = await broadcastService.createCampaign(
        {
          organizationId: req.user!.organizationId,
          ...req.body,
          createdBy: req.user!.userId,
        },
        req.user!.userId
      );
      sendCreated(res, campaign);
    } catch (error) {
      next(error);
    }
  }
);

// List campaigns
router.get(
  '/campaigns',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const { status, page, limit, sortBy, sortOrder } = req.query;
      const result = await broadcastService.getCampaigns({
        organizationId: req.user!.organizationId,
        status: status as string,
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

// Get single campaign
router.get(
  '/campaigns/:id',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const campaign = await broadcastService.getCampaignById(
        req.params.id,
        req.user!.organizationId
      );
      sendSuccess(res, campaign);
    } catch (error) {
      next(error);
    }
  }
);

// Update campaign
router.patch(
  '/campaigns/:id',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const campaign = await broadcastService.updateCampaign(
        req.params.id,
        req.user!.organizationId,
        req.body,
        req.user!.userId
      );
      sendSuccess(res, campaign);
    } catch (error) {
      next(error);
    }
  }
);

// Delete campaign
router.delete(
  '/campaigns/:id',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      await broadcastService.deleteCampaign(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Campaign Actions ============

// Schedule campaign
router.post(
  '/campaigns/:id/schedule',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const { scheduledFor } = req.body;
      const campaign = await broadcastService.scheduleCampaign(
        req.params.id,
        req.user!.organizationId,
        new Date(scheduledFor),
        req.user!.userId
      );
      sendSuccess(res, campaign);
    } catch (error) {
      next(error);
    }
  }
);

// Send campaign now
router.post(
  '/campaigns/:id/send',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const campaign = await broadcastService.sendCampaignNow(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      sendSuccess(res, campaign);
    } catch (error) {
      next(error);
    }
  }
);

// Cancel campaign
router.post(
  '/campaigns/:id/cancel',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const campaign = await broadcastService.cancelCampaign(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      sendSuccess(res, campaign);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Recipients ============

// Get campaign recipients
router.get(
  '/campaigns/:id/recipients',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const { status, page, limit } = req.query;
      const result = await broadcastService.getRecipients(
        req.params.id,
        req.user!.organizationId,
        status as string,
        page ? parseInt(page as string, 10) : undefined,
        limit ? parseInt(limit as string, 10) : undefined
      );
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Stats ============

// Get campaign stats
router.get(
  '/campaigns/:id/stats',
  requireCapabilities([CAPABILITIES.BROADCASTS_SEND]),
  async (req, res, next) => {
    try {
      const stats = await broadcastService.getCampaignStats(
        req.params.id,
        req.user!.organizationId
      );
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
