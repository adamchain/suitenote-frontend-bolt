import { Router, Request, Response, NextFunction } from 'express';
import { portalConfigService } from '../services/portalConfig.service';
import { authenticate, requireCapability } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Portal Configuration ============

// Get portal configuration
router.get(
  '/config',
  requireCapability('manage_organization'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const config = await portalConfigService.getOrCreateConfig(req.auth!.organizationId);
      res.json(config);
    } catch (error) {
      next(error);
    }
  }
);

// Update portal configuration
router.patch(
  '/config',
  requireCapability('manage_organization'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const config = await portalConfigService.updateConfig(
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      res.json(config);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Portal Users ============

// List portal users
router.get(
  '/users',
  requireCapability('manage_users'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { status, page, limit } = req.query;
      const result = await portalConfigService.getPortalUsers(
        req.auth!.organizationId,
        {
          status: status as string,
          page: page ? parseInt(page as string, 10) : undefined,
          limit: limit ? parseInt(limit as string, 10) : undefined,
        }
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Get portal user by ID
router.get(
  '/users/:id',
  requireCapability('manage_users'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await portalConfigService.getPortalUserById(
        req.params.id,
        req.auth!.organizationId
      );
      res.json(user);
    } catch (error) {
      next(error);
    }
  }
);

// Get portal user by contact ID
router.get(
  '/users/contact/:contactId',
  requireCapability('view_contacts'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const user = await portalConfigService.getPortalUserByContactId(
        req.params.contactId,
        req.auth!.organizationId
      );
      res.json(user);
    } catch (error) {
      next(error);
    }
  }
);

// Create portal user (invite contact to portal)
// Can either specify contactId for existing contact, or email + firstName/lastName to create new contact
router.post(
  '/users',
  requireCapability('manage_users'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { contactId, email, firstName, lastName, portalRoleId, sendWelcomeEmail } = req.body;
      const result = await portalConfigService.createPortalUser(
        {
          organizationId: req.auth!.organizationId,
          contactId,
          email,
          firstName,
          lastName,
          portalRoleId,
          sendWelcomeEmail,
        },
        req.auth!.userId
      );
      res.status(201).json({
        user: result.user,
        accessCode: result.accessCode,
        welcomeEmailSent: result.welcomeEmailSent,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Update portal user status (activate/deactivate)
router.patch(
  '/users/:id/status',
  requireCapability('manage_users'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { status } = req.body;
      const user = await portalConfigService.updatePortalUserStatus(
        req.params.id,
        req.auth!.organizationId,
        status,
        req.auth!.userId
      );
      res.json(user);
    } catch (error) {
      next(error);
    }
  }
);

// Resend access code to portal user
router.post(
  '/users/:id/resend-code',
  requireCapability('manage_users'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await portalConfigService.resendAccessCode(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

// Delete portal user
router.delete(
  '/users/:id',
  requireCapability('manage_users'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await portalConfigService.deletePortalUser(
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

// ============ Statistics ============

// Get portal statistics
router.get(
  '/stats',
  requireCapability('manage_organization'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const stats = await portalConfigService.getPortalStats(req.auth!.organizationId);
      res.json(stats);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
