import { Router } from 'express';
import { payoutService } from '../services/payout.service';
import { authenticate, requireCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';

const router = Router();

router.use(authenticate);

// Generate a new payout for a provider
router.post(
  '/generate',
  requireCapabilities([CAPABILITIES.FINANCIALS_READ]),
  async (req, res, next) => {
    try {
      const { recipientId, recipientType, periodStart, periodEnd, payoutMethod, internalNotes, recipientNotes } = req.body;
      const payout = await payoutService.generatePayout(
        {
          organizationId: req.user!.organizationId,
          recipientId,
          recipientType,
          periodStart: new Date(periodStart),
          periodEnd: new Date(periodEnd),
          payoutMethod,
          internalNotes,
          recipientNotes,
        },
        req.user!.userId
      );
      res.status(201).json(payout);
    } catch (error) {
      next(error);
    }
  }
);

// List payouts with filters
router.get(
  '/',
  requireCapabilities([CAPABILITIES.FINANCIALS_READ]),
  async (req, res, next) => {
    try {
      const { recipientId, status, periodStart, periodEnd, page, limit, sortBy, sortOrder } = req.query;
      const result = await payoutService.queryPayouts({
        organizationId: req.user!.organizationId,
        recipientId: recipientId as string,
        status: status as any,
        periodStart: periodStart ? new Date(periodStart as string) : undefined,
        periodEnd: periodEnd ? new Date(periodEnd as string) : undefined,
        page: page ? parseInt(page as string, 10) : undefined,
        limit: limit ? parseInt(limit as string, 10) : undefined,
        sortBy: sortBy as string,
        sortOrder: sortOrder as 'asc' | 'desc',
      });
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Get single payout
router.get(
  '/:id',
  requireCapabilities([CAPABILITIES.FINANCIALS_READ]),
  async (req, res, next) => {
    try {
      const payout = await payoutService.getPayoutById(req.params.id, req.user!.organizationId);
      res.json(payout);
    } catch (error) {
      next(error);
    }
  }
);

// Approve payout
router.post(
  '/:id/approve',
  requireCapabilities([CAPABILITIES.FINANCIALS_READ]),
  async (req, res, next) => {
    try {
      const payout = await payoutService.approvePaynout(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      res.json(payout);
    } catch (error) {
      next(error);
    }
  }
);

// Process payout
router.post(
  '/:id/process',
  requireCapabilities([CAPABILITIES.FINANCIALS_READ]),
  async (req, res, next) => {
    try {
      const { paymentDetails } = req.body;
      const payout = await payoutService.processPaynout(
        req.params.id,
        req.user!.organizationId,
        paymentDetails || {},
        req.user!.userId
      );
      res.json(payout);
    } catch (error) {
      next(error);
    }
  }
);

// Complete payout
router.post(
  '/:id/complete',
  requireCapabilities([CAPABILITIES.FINANCIALS_READ]),
  async (req, res, next) => {
    try {
      const payout = await payoutService.completePayout(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      res.json(payout);
    } catch (error) {
      next(error);
    }
  }
);

// Cancel payout
router.post(
  '/:id/cancel',
  requireCapabilities([CAPABILITIES.FINANCIALS_READ]),
  async (req, res, next) => {
    try {
      const { reason } = req.body;
      const payout = await payoutService.cancelPayout(
        req.params.id,
        req.user!.organizationId,
        reason || 'Cancelled by admin',
        req.user!.userId
      );
      res.json(payout);
    } catch (error) {
      next(error);
    }
  }
);

// Add adjustment to payout
router.post(
  '/:id/adjustment',
  requireCapabilities([CAPABILITIES.FINANCIALS_READ]),
  async (req, res, next) => {
    try {
      const { description, amount } = req.body;
      const payout = await payoutService.addAdjustment(
        req.params.id,
        req.user!.organizationId,
        description,
        amount,
        req.user!.userId
      );
      res.json(payout);
    } catch (error) {
      next(error);
    }
  }
);

// Get provider payout summary
router.get(
  '/provider/:providerId/summary',
  requireCapabilities([CAPABILITIES.FINANCIALS_READ]),
  async (req, res, next) => {
    try {
      const summary = await payoutService.getProviderPayoutSummary(
        req.user!.organizationId,
        req.params.providerId
      );
      res.json(summary);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
