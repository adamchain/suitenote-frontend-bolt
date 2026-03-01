import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { roleService } from '../services/role.service';
import { validate, paginationSchema, objectIdParamSchema } from '../middleware/validate';
import { requireAuth, requireCapability } from '../middleware/auth';
import { sendSuccess, sendCreated, sendPaginated, sendNoContent } from '../utils/response';
import { ALL_CAPABILITIES } from '@standard/shared';

const router = Router();

// Validation schemas
const capabilitySchema = z.enum(ALL_CAPABILITIES as [string, ...string[]]);

const createRoleSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  capabilities: z.array(capabilitySchema).min(1),
  isPortalRole: z.boolean().optional(),
});

const updateRoleSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  capabilities: z.array(capabilitySchema).optional(),
});

const querySchema = paginationSchema.extend({
  isPortalRole: z.coerce.boolean().optional(),
});

// Get available capabilities
router.get(
  '/capabilities',
  requireAuth,
  (_req: Request, res: Response) => {
    sendSuccess(res, ALL_CAPABILITIES);
  }
);

// List roles
router.get(
  '/',
  requireAuth,
  requireCapability('manage_roles'),
  validate({ query: querySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { roles, total } = await roleService.query({
        organizationId: req.auth!.organizationId,
        ...req.query,
      });

      // Get user counts per role
      const userCounts = await roleService.getUsersCountByRole(req.auth!.organizationId);

      const rolesWithCounts = roles.map((role) => ({
        ...role.toJSON(),
        userCount: userCounts.get(role._id.toString()) || 0,
      }));

      sendPaginated(res, rolesWithCounts, total, req.query.page || 1, req.query.limit || 50);
    } catch (error) {
      next(error);
    }
  }
);

// Create role
router.post(
  '/',
  requireAuth,
  requireCapability('manage_roles'),
  validate({ body: createRoleSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const role = await roleService.create(
        {
          ...req.body,
          organizationId: req.auth!.organizationId,
        },
        req.auth!.userId
      );
      sendCreated(res, role);
    } catch (error) {
      next(error);
    }
  }
);

// Get role by ID
router.get(
  '/:id',
  requireAuth,
  requireCapability('manage_roles'),
  validate({ params: objectIdParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const role = await roleService.getById(req.params.id, req.auth!.organizationId);
      sendSuccess(res, role);
    } catch (error) {
      next(error);
    }
  }
);

// Update role
router.patch(
  '/:id',
  requireAuth,
  requireCapability('manage_roles'),
  validate({ params: objectIdParamSchema, body: updateRoleSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const role = await roleService.update(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, role);
    } catch (error) {
      next(error);
    }
  }
);

// Delete role
router.delete(
  '/:id',
  requireAuth,
  requireCapability('manage_roles'),
  validate({ params: objectIdParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await roleService.delete(req.params.id, req.auth!.organizationId, req.auth!.userId);
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

// Sync admin roles with all capabilities (adds any missing capabilities)
// This is useful after adding new capabilities to the system
router.post(
  '/sync-admin-capabilities',
  requireAuth,
  requireCapability('manage_roles'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await roleService.syncAdminCapabilities(req.auth!.organizationId);
      sendSuccess(res, {
        message: 'Admin roles synced with all capabilities',
        updatedRoles: result.updatedCount,
        note: 'Please log out and log back in to refresh your token with new capabilities'
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
