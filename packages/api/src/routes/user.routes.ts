import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { userService } from '../services/user.service';
import { subscriptionService } from '../services/subscription.service';
import { validate, paginationSchema, objectIdSchema, objectIdParamSchema } from '../middleware/validate';
import { requireAuth, requireCapability } from '../middleware/auth';
import { sendSuccess, sendCreated, sendPaginated, sendNoContent } from '../utils/response';
import { LimitExceededError } from '../utils/errors';

const router = Router();

// Sidebar config validation schemas (defined first as they're used in createUserSchema)
const sidebarCustomSectionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  items: z.array(z.string()).default([]),
});

const dockConfigSchema = z.object({
  enabled: z.boolean(),
  items: z.array(z.string()),
  size: z.enum(['small', 'medium', 'large']),
  autoHide: z.boolean(),
});

const itemPlacementSchema = z.enum(['sidebar', 'dock', 'both', 'hidden']);

const sidebarConfigSchema = z.object({
  moduleVisibility: z.record(z.string(), z.boolean()).optional(),
  navOrder: z.record(z.string(), z.array(z.string())).optional(),
  customSections: z.array(sidebarCustomSectionSchema).optional(),
  collapsedSections: z.record(z.string(), z.boolean()).optional(),
  dock: dockConfigSchema.optional(),
  itemPlacement: z.record(z.string(), itemPlacementSchema).optional(),
});

// Validation schemas
const createUserSchema = z.object({
  email: z.string().email(),
  phone: z.string().min(10).max(20), // Phone number required for OTP login
  password: z.string().min(8).optional(), // Password is optional (OTP is primary auth)
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  roleId: objectIdSchema,
  locationIds: z.array(objectIdSchema).optional(),
  // Optional: pre-configure sidebar tabs for the new user
  sidebarConfig: sidebarConfigSchema.optional(),
});

const updateUserSchema = z.object({
  email: z.string().email().optional(),
  phone: z.string().max(20).optional().transform(val => val === '' ? undefined : val),
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  roleId: objectIdSchema.optional(),
  locationIds: z.array(objectIdSchema).optional(),
  status: z.enum(['active', 'inactive', 'pending']).optional(),
});

const updateProfileSchema = z.object({
  firstName: z.string().min(1).max(100).optional(),
  lastName: z.string().min(1).max(100).optional(),
  phone: z.union([z.string(), z.undefined()]).optional(),
}).passthrough();

const querySchema = paginationSchema.extend({
  status: z.enum(['active', 'inactive', 'pending']).optional(),
  roleId: objectIdSchema.optional(),
  locationId: objectIdSchema.optional(),
  search: z.string().optional(),
});

const changePasswordSchema = z.object({
  currentPassword: z.string().min(1),
  newPassword: z.string().min(8),
});

const deleteAccountSchema = z.object({
  otp: z.string().length(6, 'OTP must be 6 digits'),
});

// List users
router.get(
  '/',
  requireAuth,
  requireCapability('manage_users'),
  validate({ query: querySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const page = req.query.page || 1;
      const limit = req.query.limit || 20;
      const { users, total } = await userService.query({
        organizationId: req.auth!.organizationId,
        ...req.query,
      });
      sendSuccess(res, {
        users,
        meta: {
          total,
          page,
          limit,
          totalPages: Math.ceil(total / (limit as number)),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Create user
router.post(
  '/',
  requireAuth,
  requireCapability('manage_users'),
  validate({ body: createUserSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Check if organization can add more users based on subscription plan
      const canAdd = await subscriptionService.canAddUser(req.auth!.organizationId);
      if (!canAdd.allowed) {
        throw new LimitExceededError(canAdd.reason || 'User limit reached for your plan');
      }

      const user = await userService.create(
        {
          ...req.body,
          organizationId: req.auth!.organizationId,
        },
        req.auth!.userId
      );
      sendCreated(res, user);
    } catch (error) {
      next(error);
    }
  }
);

// Get own profile (must be before /:id routes)
router.get(
  '/me',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await userService.getById(req.auth!.userId, req.auth!.organizationId);
      sendSuccess(res, user);
    } catch (error) {
      next(error);
    }
  }
);

// Update own profile (must be before /:id routes)
router.patch(
  '/me',
  requireAuth,
  validate({ body: updateProfileSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await userService.updateProfile(
        req.auth!.userId,
        req.auth!.organizationId,
        req.body
      );
      sendSuccess(res, user);
    } catch (error) {
      next(error);
    }
  }
);

// Change own password (must be before /:id routes)
router.post(
  '/me/password',
  requireAuth,
  validate({ body: changePasswordSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await userService.changePassword(
        req.auth!.userId,
        req.auth!.organizationId,
        req.body.currentPassword,
        req.body.newPassword
      );
      sendSuccess(res, { message: 'Password changed successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// Request OTP for account deletion
router.post(
  '/me/request-delete-otp',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await userService.requestDeleteOtp(req.auth!.userId);
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Delete own account (must be before /:id routes)
router.delete(
  '/me',
  requireAuth,
  validate({ body: deleteAccountSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await userService.deleteSelfWithOtp(
        req.auth!.userId,
        req.auth!.organizationId,
        req.body.otp
      );
      sendSuccess(res, { message: 'Account deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// Get sidebar config (must be before /:id routes)
router.get(
  '/me/sidebar-config',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const config = await userService.getSidebarConfig(req.auth!.userId, req.auth!.organizationId);
      sendSuccess(res, config);
    } catch (error) {
      next(error);
    }
  }
);

// Update sidebar config (must be before /:id routes)
router.patch(
  '/me/sidebar-config',
  requireAuth,
  validate({ body: sidebarConfigSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const config = await userService.updateSidebarConfig(
        req.auth!.userId,
        req.auth!.organizationId,
        req.body
      );
      sendSuccess(res, config);
    } catch (error) {
      next(error);
    }
  }
);

// Reset sidebar config to defaults (must be before /:id routes)
router.post(
  '/me/sidebar-config/reset',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const config = await userService.resetSidebarConfig(req.auth!.userId, req.auth!.organizationId);
      sendSuccess(res, config);
    } catch (error) {
      next(error);
    }
  }
);

// Get user by ID
router.get(
  '/:id',
  requireAuth,
  requireCapability('manage_users'),
  validate({ params: objectIdParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await userService.getById(req.params.id, req.auth!.organizationId);
      sendSuccess(res, user);
    } catch (error) {
      next(error);
    }
  }
);

// Update user
router.patch(
  '/:id',
  requireAuth,
  requireCapability('manage_users'),
  validate({ params: objectIdParamSchema, body: updateUserSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await userService.update(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, user);
    } catch (error) {
      next(error);
    }
  }
);

// Delete user
router.delete(
  '/:id',
  requireAuth,
  requireCapability('manage_users'),
  validate({ params: objectIdParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await userService.delete(req.params.id, req.auth!.organizationId, req.auth!.userId);
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
