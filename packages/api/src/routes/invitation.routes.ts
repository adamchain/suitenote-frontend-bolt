import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { teamService } from '../services/team.service';
import { authService } from '../services/auth.service';
import { validate, paginationSchema, objectIdSchema, objectIdParamSchema } from '../middleware/validate';
import { requireAuth, requireCapability } from '../middleware/auth';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/response';

const router = Router();

// Validation schemas
const createInvitationSchema = z.object({
  email: z.string().email(),
  phone: z.string().min(10).max(20).optional(), // Optional phone for direct login support
  roleId: objectIdSchema,
  teamId: objectIdSchema.optional(),
  message: z.string().max(500).optional(),
  expiresInDays: z.number().min(1).max(30).optional(),
});

const invitationQuerySchema = paginationSchema.extend({
  status: z.enum(['pending', 'accepted', 'expired', 'revoked']).optional(),
  teamId: objectIdSchema.optional(),
  email: z.string().optional(),
});

const acceptInvitationSchema = z.object({
  firstName: z.string().min(1).max(100),
  lastName: z.string().min(1).max(100),
  phone: z.string().min(10).max(20), // Required for OTP login
  password: z.string().min(8).optional(), // Optional fallback
});

// ==========================================
// INVITATION ROUTES (AUTHENTICATED)
// ==========================================

// List invitations
router.get(
  '/',
  requireAuth,
  requireCapability('manage_users'),
  validate({ query: invitationQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { invitations, total } = await teamService.queryInvitations({
        organizationId: req.auth!.organizationId,
        ...req.query,
      });
      sendSuccess(res, {
        invitations,
        meta: {
          total,
          page: req.query.page || 1,
          limit: req.query.limit || 50,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Create invitation
router.post(
  '/',
  requireAuth,
  requireCapability('manage_users'),
  validate({ body: createInvitationSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const invitation = await teamService.createInvitation(
        {
          ...req.body,
          organizationId: req.auth!.organizationId,
          invitedBy: req.auth!.userId,
        },
        req.auth!.userId
      );
      sendCreated(res, invitation);
    } catch (error) {
      next(error);
    }
  }
);

// Revoke invitation
router.delete(
  '/:id',
  requireAuth,
  requireCapability('manage_users'),
  validate({ params: objectIdParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await teamService.revokeInvitation(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

// Resend invitation
router.post(
  '/:id/resend',
  requireAuth,
  requireCapability('manage_users'),
  validate({ params: objectIdParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const invitation = await teamService.resendInvitation(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, invitation);
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// PUBLIC INVITATION ROUTES (NO AUTH)
// ==========================================

// Get invitation by token (public - for accept flow)
router.get(
  '/token/:token',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const invitation = await teamService.getInvitationByToken(req.params.token);
      const org = invitation.organizationId as any;
      // Don't expose sensitive info
      sendSuccess(res, {
        email: invitation.email,
        organizationName: org?.displayName || org?.legalName || 'Organization',
        teamName: (invitation.teamId as any)?.name,
        roleName: (invitation.roleId as any)?.name,
        invitedByName: (invitation.invitedBy as any)
          ? `${(invitation.invitedBy as any).firstName} ${(invitation.invitedBy as any).lastName}`
          : undefined,
        expiresAt: invitation.expiresAt,
        status: invitation.status,
        message: invitation.message,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Accept invitation (public - creates user account)
router.post(
  '/token/:token/accept',
  validate({ body: acceptInvitationSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { user, invitation } = await teamService.acceptInvitation(
        req.params.token,
        req.body
      );

      // Auto-login: create session and return tokens so user goes straight to app
      const ipAddress = req.ip || req.socket.remoteAddress;
      const sessionData = await authService.createSessionForUser(
        user._id.toString(),
        invitation.organizationId.toString(),
        ipAddress
      );

      sendSuccess(res, {
        user: sessionData.user,
        organization: sessionData.organization,
        tokens: sessionData.tokens,
        capabilities: sessionData.capabilities,
        invitation,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
