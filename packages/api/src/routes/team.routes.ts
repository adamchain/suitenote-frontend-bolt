import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { teamService } from '../services/team.service';
import { authService } from '../services/auth.service';
import { validate, paginationSchema, objectIdSchema, objectIdParamSchema } from '../middleware/validate';
import { requireAuth, requireCapability } from '../middleware/auth';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/response';

const router = Router();

// Validation schemas
const teamSettingsSchema = z.object({
  sharedCalendarEnabled: z.boolean().optional(),
  adminCalendarUserId: objectIdSchema.optional(),
  canSharePortals: z.boolean().optional(),
  sharedPortalContactIds: z.array(objectIdSchema).optional(),
  notifyOnMemberJoin: z.boolean().optional(),
  notifyOnMemberLeave: z.boolean().optional(),
});

const createTeamSchema = z.object({
  name: z.string().min(1).max(100),
  description: z.string().max(500).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  icon: z.string().max(50).optional(),
  memberIds: z.array(objectIdSchema).optional(),
  leaderId: objectIdSchema.optional(),
  settings: teamSettingsSchema.optional(),
});

const updateTeamSchema = z.object({
  name: z.string().min(1).max(100).optional(),
  description: z.string().max(500).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  icon: z.string().max(50).optional(),
  leaderId: objectIdSchema.nullable().optional(),
  settings: teamSettingsSchema.optional(),
  isActive: z.boolean().optional(),
});

const teamQuerySchema = paginationSchema.extend({
  isActive: z.enum(['true', 'false']).transform(v => v === 'true').optional(),
  search: z.string().optional(),
  memberId: objectIdSchema.optional(),
});

const memberSchema = z.object({
  userId: objectIdSchema,
});

const calendarSettingsSchema = z.object({
  sharedCalendarEnabled: z.boolean(),
  adminCalendarUserId: objectIdSchema.optional(),
});

const portalSettingsSchema = z.object({
  canSharePortals: z.boolean(),
  sharedPortalContactIds: z.array(objectIdSchema).optional(),
});

// ==========================================
// TEAM ROUTES
// ==========================================

// List teams
router.get(
  '/',
  requireAuth,
  validate({ query: teamQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { teams, total } = await teamService.queryTeams({
        organizationId: req.auth!.organizationId,
        ...req.query,
      });
      sendSuccess(res, {
        teams,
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

// Create team
router.post(
  '/',
  requireAuth,
  requireCapability('manage_teams'),
  validate({ body: createTeamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await teamService.createTeam(
        {
          ...req.body,
          organizationId: req.auth!.organizationId,
        },
        req.auth!.userId
      );
      sendCreated(res, team);
    } catch (error) {
      next(error);
    }
  }
);

// Get team by ID
router.get(
  '/:id',
  requireAuth,
  validate({ params: objectIdParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await teamService.getTeamById(req.params.id, req.auth!.organizationId);
      sendSuccess(res, team);
    } catch (error) {
      next(error);
    }
  }
);

// Update team
router.patch(
  '/:id',
  requireAuth,
  requireCapability('manage_teams'),
  validate({ params: objectIdParamSchema, body: updateTeamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await teamService.updateTeam(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, team);
    } catch (error) {
      next(error);
    }
  }
);

// Delete team
router.delete(
  '/:id',
  requireAuth,
  requireCapability('manage_teams'),
  validate({ params: objectIdParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await teamService.deleteTeam(req.params.id, req.auth!.organizationId, req.auth!.userId);
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// TEAM MEMBERSHIP ROUTES
// ==========================================

// Add member to team
router.post(
  '/:id/members',
  requireAuth,
  requireCapability('manage_teams'),
  validate({ params: objectIdParamSchema, body: memberSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await teamService.addMember(
        req.params.id,
        req.body.userId,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, team);
    } catch (error) {
      next(error);
    }
  }
);

// Remove member from team
router.delete(
  '/:id/members/:userId',
  requireAuth,
  requireCapability('manage_teams'),
  validate({
    params: z.object({
      id: objectIdSchema,
      userId: objectIdSchema,
    }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await teamService.removeMember(
        req.params.id,
        req.params.userId,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, team);
    } catch (error) {
      next(error);
    }
  }
);

// Set team leader
router.put(
  '/:id/leader',
  requireAuth,
  requireCapability('manage_teams'),
  validate({
    params: objectIdParamSchema,
    body: z.object({ userId: objectIdSchema.nullable() }),
  }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await teamService.setTeamLeader(
        req.params.id,
        req.body.userId,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, team);
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// TEAM SETTINGS ROUTES
// ==========================================

// Update calendar settings
router.put(
  '/:id/settings/calendar',
  requireAuth,
  requireCapability('manage_teams'),
  validate({ params: objectIdParamSchema, body: calendarSettingsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await teamService.updateTeamCalendarSettings(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, team);
    } catch (error) {
      next(error);
    }
  }
);

// Update portal settings
router.put(
  '/:id/settings/portal',
  requireAuth,
  requireCapability('manage_teams'),
  validate({ params: objectIdParamSchema, body: portalSettingsSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const team = await teamService.updateTeamPortalSettings(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, team);
    } catch (error) {
      next(error);
    }
  }
);

// ==========================================
// INVITATION ROUTES
// ==========================================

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
  password: z.string().min(8).max(100),
});

// List invitations
router.get(
  '/invitations',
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
  '/invitations',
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
      sendCreated(res, { invitation });
    } catch (error) {
      next(error);
    }
  }
);

// Get invitation by token (public - no auth required)
router.get(
  '/invitations/token/:token',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const invitation = await teamService.getInvitationByToken(req.params.token);
      sendSuccess(res, { invitation });
    } catch (error) {
      next(error);
    }
  }
);

// Accept invitation (public - no auth required)
router.post(
  '/invitations/:token/accept',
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

// Resend invitation
router.post(
  '/invitations/:id/resend',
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
      sendSuccess(res, { invitation });
    } catch (error) {
      next(error);
    }
  }
);

// Revoke invitation
router.delete(
  '/invitations/:id',
  requireAuth,
  requireCapability('manage_users'),
  validate({ params: objectIdParamSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const invitation = await teamService.revokeInvitation(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, { invitation });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
