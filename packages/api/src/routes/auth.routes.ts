import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { authService } from '../services/auth.service';
import { validate } from '../middleware/validate';
import { authLimiter } from '../middleware/rateLimit';
import { requireAuth } from '../middleware/auth';
import { sendSuccess } from '../utils/response';

const router = Router();

// Validation schemas
const loginSchema = z.object({
  email: z.string().email('Invalid email'),
  password: z.string().min(1, 'Password is required'),
});

const phoneOtpRequestSchema = z.object({
  phone: z.string().min(10, 'Valid phone number is required'),
});

const phoneOtpLoginSchema = z.object({
  phone: z.string().min(10, 'Valid phone number is required'),
  otp: z.string().length(6, 'OTP must be 6 digits'),
});

const phoneSignupSchema = z.object({
  phone: z.string().min(10, 'Valid phone number is required'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  organizationName: z.string().min(1, 'Organization name is required'),
  demoConfig: z.any().optional(), // The demo configuration from setup-chat
});

const phoneVerifySignupSchema = z.object({
  phone: z.string().min(10, 'Valid phone number is required'),
  otp: z.string().length(6, 'OTP must be 6 digits'),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, 'Refresh token is required'),
});

// Login for internal users (legacy email/password)
router.post(
  '/login',
  authLimiter,
  validate({ body: loginSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body;
      const ipAddress = req.ip;

      const result = await authService.loginUser(email, password, ipAddress);

      sendSuccess(res, {
        user: result.user,
        organization: result.organization,
        tokens: result.tokens,
        capabilities: result.capabilities,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Request OTP for phone login
router.post(
  '/phone/request-otp',
  authLimiter,
  validate({ body: phoneOtpRequestSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { phone } = req.body;

      const result = await authService.requestPhoneOtp(phone);

      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Login with phone + OTP
router.post(
  '/phone/login',
  authLimiter,
  validate({ body: phoneOtpLoginSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { phone, otp } = req.body;
      const ipAddress = req.ip;

      const result = await authService.loginWithPhoneOtp(phone, otp, ipAddress);

      sendSuccess(res, {
        user: result.user,
        organization: result.organization,
        tokens: result.tokens,
        capabilities: result.capabilities,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Phone signup - create account with demoConfig
router.post(
  '/phone/signup',
  authLimiter,
  validate({ body: phoneSignupSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { phone, firstName, lastName, organizationName, demoConfig } = req.body;

      const result = await authService.requestPhoneSignup({
        phone,
        firstName,
        lastName,
        organizationName,
        demoConfig,
      });

      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Verify phone signup OTP and complete account creation
router.post(
  '/phone/verify-signup',
  authLimiter,
  validate({ body: phoneVerifySignupSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { phone, otp } = req.body;
      const ipAddress = req.ip;

      const result = await authService.verifyPhoneSignup(phone, otp, ipAddress);

      sendSuccess(res, {
        user: result.user,
        organization: result.organization,
        tokens: result.tokens,
        capabilities: result.capabilities,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Login for portal users
router.post(
  '/portal/login',
  authLimiter,
  validate({ body: loginSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password } = req.body;
      const ipAddress = req.ip;

      const result = await authService.loginExternalUser(email, password, ipAddress);

      sendSuccess(res, {
        user: result.user,
        organization: result.organization,
        tokens: result.tokens,
        capabilities: result.capabilities,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Refresh token
router.post(
  '/refresh',
  validate({ body: refreshSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { refreshToken } = req.body;
      const tokens = await authService.refreshToken(refreshToken);

      sendSuccess(res, { tokens });
    } catch (error) {
      next(error);
    }
  }
);

// Logout
router.post(
  '/logout',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { userId, userType } = req.auth!;
      const { refreshToken } = req.body;

      await authService.logout(userId, userType, refreshToken);

      sendSuccess(res, { message: 'Logged out successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// Get current user info
router.get(
  '/me',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      sendSuccess(res, {
        userId: req.auth!.userId,
        userType: req.auth!.userType,
        organizationId: req.auth!.organizationId,
        roleId: req.auth!.roleId,
        capabilities: req.auth!.capabilities,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get all organizations the user has accounts in
router.get(
  '/organizations',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organizations = await authService.getUserOrganizations(req.auth!.userId);
      sendSuccess(res, { organizations });
    } catch (error) {
      next(error);
    }
  }
);

// Switch to a different organization
const switchOrgSchema = z.object({
  organizationId: z.string().min(1, 'Organization ID is required'),
});

router.post(
  '/switch-organization',
  requireAuth,
  validate({ body: switchOrgSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationId } = req.body;
      const ipAddress = req.ip;

      const result = await authService.switchOrganization(
        req.auth!.userId,
        organizationId,
        ipAddress
      );

      sendSuccess(res, {
        user: result.user,
        organization: result.organization,
        tokens: result.tokens,
        capabilities: result.capabilities,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
