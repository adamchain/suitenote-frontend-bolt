import { Router } from 'express';
import { assetService } from '../services/asset.service';
import { authenticate, requireCapabilities } from '../middleware/auth';
import { CAPABILITIES } from '@standard/shared';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Asset Types ============

// Create asset type
router.post(
  '/types',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const assetType = await assetService.createAssetType(
        {
          organizationId: req.user!.organizationId,
          ...req.body,
        },
        req.user!.userId
      );
      sendCreated(res, assetType);
    } catch (error) {
      next(error);
    }
  }
);

// List asset types
router.get(
  '/types',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const { activeOnly } = req.query;
      const assetTypes = await assetService.getAssetTypes(
        req.user!.organizationId,
        activeOnly === 'true'
      );
      sendSuccess(res, assetTypes);
    } catch (error) {
      next(error);
    }
  }
);

// Get single asset type
router.get(
  '/types/:id',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const assetType = await assetService.getAssetTypeById(
        req.params.id,
        req.user!.organizationId
      );
      sendSuccess(res, assetType);
    } catch (error) {
      next(error);
    }
  }
);

// Update asset type
router.patch(
  '/types/:id',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const assetType = await assetService.updateAssetType(
        req.params.id,
        req.user!.organizationId,
        req.body,
        req.user!.userId
      );
      sendSuccess(res, assetType);
    } catch (error) {
      next(error);
    }
  }
);

// Delete asset type
router.delete(
  '/types/:id',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      await assetService.deleteAssetType(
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

// ============ Assets ============

// Create asset
router.post(
  '/',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const asset = await assetService.createAsset(
        {
          organizationId: req.user!.organizationId,
          ...req.body,
        },
        req.user!.userId
      );
      sendCreated(res, asset);
    } catch (error) {
      next(error);
    }
  }
);

// List assets with filters
router.get(
  '/',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const {
        assetTypeId,
        locationId,
        parentAssetId,
        topLevelOnly,
        status,
        assignedToContactId,
        tags,
        isSchedulable,
        needsMaintenance,
        search,
        page,
        limit,
        sortBy,
        sortOrder,
      } = req.query;

      const result = await assetService.queryAssets({
        organizationId: req.user!.organizationId,
        assetTypeId: assetTypeId as string,
        locationId: locationId as string,
        parentAssetId: parentAssetId as string,
        topLevelOnly: topLevelOnly === 'true',
        status: status as any,
        assignedToContactId: assignedToContactId as string,
        tags: tags ? (tags as string).split(',') : undefined,
        isSchedulable: isSchedulable !== undefined ? isSchedulable === 'true' : undefined,
        needsMaintenance: needsMaintenance === 'true',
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

// Get assets needing maintenance
router.get(
  '/needing-maintenance',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const assets = await assetService.getAssetsNeedingMaintenance(req.user!.organizationId);
      sendSuccess(res, assets);
    } catch (error) {
      next(error);
    }
  }
);

// Get low inventory assets
router.get(
  '/low-inventory',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const assets = await assetService.getLowInventoryAssets(req.user!.organizationId);
      sendSuccess(res, assets);
    } catch (error) {
      next(error);
    }
  }
);

// Get single asset
router.get(
  '/:id',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const { includeChildren } = req.query;
      const asset = await assetService.getAssetById(
        req.params.id,
        req.user!.organizationId,
        includeChildren === 'true'
      );
      sendSuccess(res, asset);
    } catch (error) {
      next(error);
    }
  }
);

// Get child assets of a parent
router.get(
  '/:id/children',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const children = await assetService.getChildAssets(
        req.user!.organizationId,
        req.params.id
      );
      sendSuccess(res, children);
    } catch (error) {
      next(error);
    }
  }
);

// Get asset hierarchy (ancestors)
router.get(
  '/:id/hierarchy',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const hierarchy = await assetService.getAssetHierarchy(
        req.user!.organizationId,
        req.params.id
      );
      sendSuccess(res, hierarchy);
    } catch (error) {
      next(error);
    }
  }
);

// Update asset
router.patch(
  '/:id',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const asset = await assetService.updateAsset(
        req.params.id,
        req.user!.organizationId,
        req.body,
        req.user!.userId
      );
      sendSuccess(res, asset);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Asset Status Operations ============

// Change asset status
router.post(
  '/:id/status',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const { status } = req.body;
      const asset = await assetService.changeAssetStatus(
        req.params.id,
        req.user!.organizationId,
        status,
        req.user!.userId
      );
      sendSuccess(res, asset);
    } catch (error) {
      next(error);
    }
  }
);

// Assign asset to contact
router.post(
  '/:id/assign',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const { contactId, notes } = req.body;
      const asset = await assetService.assignAsset(
        req.params.id,
        req.user!.organizationId,
        contactId,
        notes,
        req.user!.userId
      );
      sendSuccess(res, asset);
    } catch (error) {
      next(error);
    }
  }
);

// Unassign asset
router.post(
  '/:id/unassign',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const asset = await assetService.unassignAsset(
        req.params.id,
        req.user!.organizationId,
        req.user!.userId
      );
      sendSuccess(res, asset);
    } catch (error) {
      next(error);
    }
  }
);

// Retire asset
router.post(
  '/:id/retire',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const { reason } = req.body;
      const asset = await assetService.retireAsset(
        req.params.id,
        req.user!.organizationId,
        reason,
        req.user!.userId
      );
      sendSuccess(res, asset);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Value History Operations ============

// Add value history entry (for appreciation, appraisals, etc.)
router.post(
  '/:id/value',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const { value, reason, notes } = req.body;
      const asset = await assetService.addValueHistory(
        req.params.id,
        req.user!.organizationId,
        { value, reason, notes },
        req.user!.userId
      );
      sendSuccess(res, asset);
    } catch (error) {
      next(error);
    }
  }
);

// Get value history for an asset
router.get(
  '/:id/value-history',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const history = await assetService.getValueHistory(
        req.params.id,
        req.user!.organizationId
      );
      sendSuccess(res, history);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Maintenance Operations ============

// Start maintenance
router.post(
  '/:id/maintenance/start',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const { notes } = req.body;
      const asset = await assetService.startMaintenance(
        req.params.id,
        req.user!.organizationId,
        notes,
        req.user!.userId
      );
      sendSuccess(res, asset);
    } catch (error) {
      next(error);
    }
  }
);

// Complete maintenance
router.post(
  '/:id/maintenance/complete',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const { nextMaintenanceDate } = req.body;
      const asset = await assetService.completeMaintenance(
        req.params.id,
        req.user!.organizationId,
        nextMaintenanceDate ? new Date(nextMaintenanceDate) : undefined,
        req.user!.userId
      );
      sendSuccess(res, asset);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Inventory Operations ============

// Adjust quantity
router.post(
  '/:id/quantity/adjust',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const { adjustment, reason } = req.body;
      const asset = await assetService.adjustQuantity(
        req.params.id,
        req.user!.organizationId,
        adjustment,
        reason,
        req.user!.userId
      );
      sendSuccess(res, asset);
    } catch (error) {
      next(error);
    }
  }
);

// Reserve quantity
router.post(
  '/:id/quantity/reserve',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const { quantity } = req.body;
      const asset = await assetService.reserveQuantity(
        req.params.id,
        req.user!.organizationId,
        quantity,
        req.user!.userId
      );
      sendSuccess(res, asset);
    } catch (error) {
      next(error);
    }
  }
);

// Release reservation
router.post(
  '/:id/quantity/release',
  requireCapabilities([CAPABILITIES.ASSETS_MANAGE]),
  async (req, res, next) => {
    try {
      const { quantity } = req.body;
      const asset = await assetService.releaseReservation(
        req.params.id,
        req.user!.organizationId,
        quantity,
        req.user!.userId
      );
      sendSuccess(res, asset);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Related Queries ============

// Get assets for contact
router.get(
  '/for-contact/:contactId',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const assets = await assetService.getAssetsForContact(
        req.user!.organizationId,
        req.params.contactId
      );
      sendSuccess(res, assets);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Stats ============

// Get asset stats
router.get(
  '/stats/overview',
  requireCapabilities([CAPABILITIES.ASSETS_READ]),
  async (req, res, next) => {
    try {
      const stats = await assetService.getAssetStats(req.user!.organizationId);
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
