import { Router } from 'express';
import { inventoryService } from '../services/inventory.service';
import { authenticate, requireCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';

const router = Router();

router.use(authenticate);

// Create inventory item
router.post(
  '/',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const item = await inventoryService.createItem(
        {
          organizationId: req.user!.organizationId,
          ...req.body,
        },
        req.user!.userId
      );
      res.status(201).json(item);
    } catch (error) {
      next(error);
    }
  }
);

// List inventory items with filters
router.get(
  '/',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const {
        category,
        supplierId,
        assignedToProviderId,
        isActive,
        isConsumable,
        lowStock,
        search,
        page,
        limit,
        sortBy,
        sortOrder,
      } = req.query;

      const result = await inventoryService.queryItems({
        organizationId: req.user!.organizationId,
        category: category as any,
        supplierId: supplierId as string,
        assignedToProviderId: assignedToProviderId as string,
        isActive: isActive !== undefined ? isActive === 'true' : undefined,
        isConsumable: isConsumable !== undefined ? isConsumable === 'true' : undefined,
        lowStock: lowStock === 'true',
        search: search as string,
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

// Get low stock items
router.get(
  '/low-stock',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const items = await inventoryService.getLowStockItems(req.user!.organizationId);
      res.json(items);
    } catch (error) {
      next(error);
    }
  }
);

// Get inventory value report
router.get(
  '/reports/value',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const report = await inventoryService.getInventoryValue(req.user!.organizationId);
      res.json(report);
    } catch (error) {
      next(error);
    }
  }
);

// Get inventory stats
router.get(
  '/stats',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const stats = await inventoryService.getInventoryStats(req.user!.organizationId);
      res.json(stats);
    } catch (error) {
      next(error);
    }
  }
);

// Get single inventory item
router.get(
  '/:id',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const item = await inventoryService.getItemById(req.params.id, req.user!.organizationId);
      res.json(item);
    } catch (error) {
      next(error);
    }
  }
);

// Update inventory item
router.patch(
  '/:id',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const item = await inventoryService.updateItem(
        req.params.id,
        req.user!.organizationId,
        req.body,
        req.user!.userId
      );
      res.json(item);
    } catch (error) {
      next(error);
    }
  }
);

// Adjust stock
router.post(
  '/:id/adjust',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const item = await inventoryService.adjustStock(
        req.params.id,
        req.user!.organizationId,
        req.body,
        req.user!.userId
      );
      res.json(item);
    } catch (error) {
      next(error);
    }
  }
);

// Reserve stock
router.post(
  '/:id/reserve',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const { quantity } = req.body;
      const item = await inventoryService.reserveStock(
        req.params.id,
        req.user!.organizationId,
        quantity,
        req.user!.userId
      );
      res.json(item);
    } catch (error) {
      next(error);
    }
  }
);

// Release reservation
router.post(
  '/:id/release-reservation',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const { quantity } = req.body;
      const item = await inventoryService.releaseReservation(
        req.params.id,
        req.user!.organizationId,
        quantity,
        req.user!.userId
      );
      res.json(item);
    } catch (error) {
      next(error);
    }
  }
);

// Get transaction history for item
router.get(
  '/:id/transactions',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const { page, limit } = req.query;
      const result = await inventoryService.getTransactionHistory(
        req.params.id,
        req.user!.organizationId,
        page ? parseInt(page as string, 10) : undefined,
        limit ? parseInt(limit as string, 10) : undefined
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
