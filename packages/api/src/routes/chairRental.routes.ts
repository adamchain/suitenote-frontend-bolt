import { Router } from 'express';
import { chairRentalService } from '../services/chairRental.service';
import { authenticate, requireCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';

const router = Router();

router.use(authenticate);

// Create chair rental
router.post(
  '/',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const rental = await chairRentalService.createRental(
        {
          organizationId: req.user!.organizationId,
          ...req.body,
          startDate: new Date(req.body.startDate),
          endDate: req.body.endDate ? new Date(req.body.endDate) : undefined,
        },
        req.user!.userId
      );
      res.status(201).json(rental);
    } catch (error) {
      next(error);
    }
  }
);

// List rentals with filters
router.get(
  '/',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const { assetId, tenantId, status, page, limit, sortBy, sortOrder } = req.query;

      const result = await chairRentalService.queryRentals({
        organizationId: req.user!.organizationId,
        assetId: assetId as string,
        tenantId: tenantId as string,
        status: status as any,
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

// Get rental summary/dashboard
router.get(
  '/summary',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const summary = await chairRentalService.getRentalSummary(req.user!.organizationId);
      res.json(summary);
    } catch (error) {
      next(error);
    }
  }
);

// Get rentals due for billing
router.get(
  '/due-for-billing',
  requireCapabilities([CAPABILITIES.FINANCIAL_READ]),
  async (req, res, next) => {
    try {
      const rentals = await chairRentalService.getRentalsDueForBilling(req.user!.organizationId);
      res.json(rentals);
    } catch (error) {
      next(error);
    }
  }
);

// Get single rental
router.get(
  '/:id',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const rental = await chairRentalService.getRentalById(req.params.id, req.user!.organizationId);
      res.json(rental);
    } catch (error) {
      next(error);
    }
  }
);

// Update rental
router.patch(
  '/:id',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const rental = await chairRentalService.updateRental(
        req.params.id,
        req.user!.organizationId,
        req.body,
        req.user!.userId
      );
      res.json(rental);
    } catch (error) {
      next(error);
    }
  }
);

// Activate rental
router.post(
  '/:id/activate',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const rental = await chairRentalService.activateRental(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      res.json(rental);
    } catch (error) {
      next(error);
    }
  }
);

// Suspend rental
router.post(
  '/:id/suspend',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const { reason } = req.body;
      const rental = await chairRentalService.suspendRental(
        req.params.id,
        req.user!.organizationId,
        reason || 'Suspended by admin',
        req.user!.userId
      );
      res.json(rental);
    } catch (error) {
      next(error);
    }
  }
);

// Reinstate rental
router.post(
  '/:id/reinstate',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const rental = await chairRentalService.reinstateRental(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      res.json(rental);
    } catch (error) {
      next(error);
    }
  }
);

// Terminate rental
router.post(
  '/:id/terminate',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const { reason } = req.body;
      const rental = await chairRentalService.terminateRental(
        req.params.id,
        req.user!.organizationId,
        reason || 'Terminated by admin',
        req.user!.userId
      );
      res.json(rental);
    } catch (error) {
      next(error);
    }
  }
);

// Record billing
router.post(
  '/:id/bill',
  requireCapabilities([CAPABILITIES.FINANCIAL_MANAGE]),
  async (req, res, next) => {
    try {
      const rental = await chairRentalService.recordBilling(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      res.json(rental);
    } catch (error) {
      next(error);
    }
  }
);

// Refund deposit
router.post(
  '/:id/refund-deposit',
  requireCapabilities([CAPABILITIES.FINANCIAL_MANAGE]),
  async (req, res, next) => {
    try {
      const rental = await chairRentalService.refundDeposit(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      res.json(rental);
    } catch (error) {
      next(error);
    }
  }
);

// Get rental for specific tenant
router.get(
  '/tenant/:tenantId',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const rental = await chairRentalService.getTenantRental(
        req.user!.organizationId,
        req.params.tenantId
      );
      res.json(rental);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
