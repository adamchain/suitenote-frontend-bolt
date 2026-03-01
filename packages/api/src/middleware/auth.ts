import { Request, Response, NextFunction } from 'express';
import { authService } from '../services/auth.service';
import { UnauthorizedError, ForbiddenError } from '../utils/errors';
import { UserModel } from '../models/schemas/user.schema';
import { ExternalUserModel } from '../models/schemas/externalUser.schema';
import { RoleModel } from '../models/schemas/role.schema';
import type { JWTPayload, Capability } from '@standard/shared';

// Extend Express Request to include auth info
declare global {
  namespace Express {
    interface Request {
      auth?: JWTPayload;
    }
  }
}

// Require authentication
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('No token provided');
    }

    const token = authHeader.substring(7);
    const payload = authService.verifyAccessToken(token);

    req.auth = payload;
    next();
  } catch (error) {
    next(error);
  }
}

// Require specific capabilities - fetches fresh capabilities from DB
export function requireCapability(...capabilities: Capability[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      return next(new UnauthorizedError('Not authenticated'));
    }

    try {
      // Fetch fresh capabilities from the database
      let roleId: string | undefined;

      if (req.auth.userType === 'user') {
        const user = await UserModel.findById(req.auth.userId).select('roleId');
        roleId = user?.roleId?.toString();
      } else {
        const user = await ExternalUserModel.findById(req.auth.userId).select('portalRoleId');
        roleId = user?.portalRoleId?.toString();
      }

      if (!roleId) {
        return next(new ForbiddenError('User role not found'));
      }

      const role = await RoleModel.findById(roleId).select('capabilities');
      if (!role) {
        return next(new ForbiddenError('Role not found'));
      }

      // Update req.auth with fresh capabilities for downstream use
      req.auth.capabilities = role.capabilities;

      const hasCapability = capabilities.some((cap) =>
        role.capabilities.includes(cap)
      );

      if (!hasCapability) {
        return next(new ForbiddenError('Insufficient permissions'));
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

// Require all specified capabilities - fetches fresh capabilities from DB
export function requireAllCapabilities(...capabilities: Capability[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.auth) {
      return next(new UnauthorizedError('Not authenticated'));
    }

    try {
      // Fetch fresh capabilities from the database
      let roleId: string | undefined;

      if (req.auth.userType === 'user') {
        const user = await UserModel.findById(req.auth.userId).select('roleId');
        roleId = user?.roleId?.toString();
      } else {
        const user = await ExternalUserModel.findById(req.auth.userId).select('portalRoleId');
        roleId = user?.portalRoleId?.toString();
      }

      if (!roleId) {
        return next(new ForbiddenError('User role not found'));
      }

      const role = await RoleModel.findById(roleId).select('capabilities');
      if (!role) {
        return next(new ForbiddenError('Role not found'));
      }

      // Update req.auth with fresh capabilities for downstream use
      req.auth.capabilities = role.capabilities;

      const hasAllCapabilities = capabilities.every((cap) =>
        role.capabilities.includes(cap)
      );

      if (!hasAllCapabilities) {
        return next(new ForbiddenError('Insufficient permissions'));
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

// Require internal user (not portal user)
export function requireInternalUser(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    return next(new UnauthorizedError('Not authenticated'));
  }

  if (req.auth.userType !== 'user') {
    return next(new ForbiddenError('This action is only available to internal users'));
  }

  next();
}

// Require portal user
export function requirePortalUser(req: Request, _res: Response, next: NextFunction): void {
  if (!req.auth) {
    return next(new UnauthorizedError('Not authenticated'));
  }

  if (req.auth.userType !== 'external_user') {
    return next(new ForbiddenError('This action is only available to portal users'));
  }

  next();
}

// Optional auth - sets req.auth if token is valid, but doesn't fail if not
export function optionalAuth(req: Request, _res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers.authorization;

    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      req.auth = authService.verifyAccessToken(token);
    }

    next();
  } catch {
    // Token invalid, but that's okay for optional auth
    next();
  }
}

// ============ Portal-specific middleware ============

// Portal user type for request
interface PortalUserContext {
  userId: string;
  organizationId: string;
  contactId: string;
}

declare global {
  namespace Express {
    interface Request {
      user?: {
        userId: string;
        organizationId: string;
        capabilities: Capability[];
      };
      portalUser?: PortalUserContext;
    }
  }
}

// Authenticate internal users (standard admin/staff)
export function authenticate(req: Request, _res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('No token provided');
    }

    const token = authHeader.substring(7);
    const payload = authService.verifyAccessToken(token);

    // Check if it's an internal user token
    if (payload.userType === 'external_user') {
      throw new ForbiddenError('Portal users cannot access this endpoint');
    }

    req.user = {
      userId: payload.userId,
      organizationId: payload.organizationId,
      capabilities: payload.capabilities,
    };
    req.auth = payload;
    next();
  } catch (error) {
    next(error);
  }
}

// Require capabilities for internal users - fetches fresh capabilities from DB
export function requireCapabilities(capabilities: Capability[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.user) {
      return next(new UnauthorizedError('Not authenticated'));
    }

    try {
      const user = await UserModel.findById(req.user.userId).select('roleId');
      if (!user?.roleId) {
        return next(new ForbiddenError('User role not found'));
      }

      const role = await RoleModel.findById(user.roleId).select('capabilities');
      if (!role) {
        return next(new ForbiddenError('Role not found'));
      }

      // Update req.user and req.auth with fresh capabilities
      req.user.capabilities = role.capabilities;
      if (req.auth) {
        req.auth.capabilities = role.capabilities;
      }

      const hasCapability = capabilities.some((cap) =>
        role.capabilities.includes(cap)
      );

      if (!hasCapability) {
        return next(new ForbiddenError('Insufficient permissions'));
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}

// Authenticate portal users
export function authenticatePortal(req: Request, _res: Response, next: NextFunction): void {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      throw new UnauthorizedError('No token provided');
    }

    const token = authHeader.substring(7);
    const payload = authService.verifyAccessToken(token);

    // Check if it's a portal token (has contactId)
    if (!payload.contactId) {
      throw new ForbiddenError('Invalid portal token');
    }

    req.portalUser = {
      userId: payload.userId,
      organizationId: payload.organizationId,
      contactId: payload.contactId,
    };
    req.auth = payload;
    next();
  } catch (error) {
    next(error);
  }
}

// Portal capabilities check - fetches fresh capabilities from DB
export function requirePortalCapabilities(capabilities: Capability[]) {
  return async (req: Request, _res: Response, next: NextFunction): Promise<void> => {
    if (!req.portalUser || !req.auth) {
      return next(new UnauthorizedError('Not authenticated'));
    }

    try {
      const user = await ExternalUserModel.findById(req.portalUser.userId).select('portalRoleId');
      if (!user?.portalRoleId) {
        return next(new ForbiddenError('User role not found'));
      }

      const role = await RoleModel.findById(user.portalRoleId).select('capabilities');
      if (!role) {
        return next(new ForbiddenError('Role not found'));
      }

      // Update req.auth with fresh capabilities
      req.auth.capabilities = role.capabilities;

      const hasCapability = capabilities.some((cap) =>
        role.capabilities.includes(cap)
      );

      if (!hasCapability) {
        return next(new ForbiddenError('Insufficient permissions'));
      }

      next();
    } catch (error) {
      next(error);
    }
  };
}
