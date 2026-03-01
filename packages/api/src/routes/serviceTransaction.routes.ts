import { Router } from 'express';
import { serviceTransactionService } from '../services/serviceTransaction.service';
import { authenticate, requireCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';

const router = Router();

router.use(authenticate);

// Create service transaction
router.post(
  '/',
  requireCapabilities([CAPABILITIES.PAYMENTS_CREATE]),
  async (req, res, next) => {
    try {
      const transaction = await serviceTransactionService.createTransaction(
        {
          organizationId: req.user!.organizationId,
          ...req.body,
          serviceDate: new Date(req.body.serviceDate),
        },
        req.user!.userId
      );
      res.status(201).json(transaction);
    } catch (error) {
      next(error);
    }
  }
);

// List transactions with filters
router.get(
  '/',
  requireCapabilities([CAPABILITIES.FINANCIALS_READ]),
  async (req, res, next) => {
    try {
      const {
        providerId,
        clientId,
        serviceType,
        status,
        includedInPayout,
        startDate,
        endDate,
        page,
        limit,
        sortBy,
        sortOrder,
      } = req.query;

      const result = await serviceTransactionService.queryTransactions({
        organizationId: req.user!.organizationId,
        providerId: providerId as string,
        clientId: clientId as string,
        serviceType: serviceType as string,
        status: status as any,
        includedInPayout: includedInPayout !== undefined ? includedInPayout === 'true' : undefined,
        startDate: startDate ? new Date(startDate as string) : undefined,
        endDate: endDate ? new Date(endDate as string) : undefined,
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

// Get single transaction
router.get(
  '/:id',
  requireCapabilities([CAPABILITIES.FINANCIALS_READ]),
  async (req, res, next) => {
    try {
      const transaction = await serviceTransactionService.getTransactionById(
        req.params.id,
        req.user!.organizationId
      );
      res.json(transaction);
    } catch (error) {
      next(error);
    }
  }
);

// Update transaction
router.patch(
  '/:id',
  requireCapabilities([CAPABILITIES.PAYMENTS_CREATE]),
  async (req, res, next) => {
    try {
      const transaction = await serviceTransactionService.updateTransaction(
        req.params.id,
        req.user!.organizationId,
        req.body,
        req.user!.userId
      );
      res.json(transaction);
    } catch (error) {
      next(error);
    }
  }
);

// Void transaction
router.post(
  '/:id/void',
  requireCapabilities([CAPABILITIES.PAYMENTS_CREATE]),
  async (req, res, next) => {
    try {
      const { reason } = req.body;
      const transaction = await serviceTransactionService.voidTransaction(
        req.params.id,
        req.user!.organizationId,
        reason || 'Voided by admin',
        req.user!.userId
      );
      res.json(transaction);
    } catch (error) {
      next(error);
    }
  }
);

// Refund transaction
router.post(
  '/:id/refund',
  requireCapabilities([CAPABILITIES.PAYMENTS_CREATE]),
  async (req, res, next) => {
    try {
      const { reason } = req.body;
      const transaction = await serviceTransactionService.refundTransaction(
        req.params.id,
        req.user!.organizationId,
        reason || 'Refunded',
        req.user!.userId
      );
      res.json(transaction);
    } catch (error) {
      next(error);
    }
  }
);

// Get provider earnings summary
router.get(
  '/provider/:providerId/summary',
  requireCapabilities([CAPABILITIES.FINANCIALS_READ]),
  async (req, res, next) => {
    try {
      const { startDate, endDate } = req.query;
      const summary = await serviceTransactionService.getProviderEarningsSummary(
        req.user!.organizationId,
        req.params.providerId,
        startDate ? new Date(startDate as string) : undefined,
        endDate ? new Date(endDate as string) : undefined
      );
      res.json(summary);
    } catch (error) {
      next(error);
    }
  }
);

// Get service type breakdown
router.get(
  '/reports/service-types',
  requireCapabilities([CAPABILITIES.FINANCIALS_READ]),
  async (req, res, next) => {
    try {
      const { providerId, startDate, endDate } = req.query;
      const breakdown = await serviceTransactionService.getServiceTypeBreakdown(
        req.user!.organizationId,
        providerId as string,
        startDate ? new Date(startDate as string) : undefined,
        endDate ? new Date(endDate as string) : undefined
      );
      res.json(breakdown);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
