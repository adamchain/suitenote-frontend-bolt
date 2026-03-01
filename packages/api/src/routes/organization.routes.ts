import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { Types } from 'mongoose';
import multer from 'multer';
import path from 'path';
import { organizationService } from '../services/organization.service';
import { storageService } from '../services/storage.service';
import { UserModel } from '../models/schemas/user.schema';
import { authService } from '../services/auth.service';
import { validate, paginationSchema } from '../middleware/validate';
import { requireAuth, requireCapability } from '../middleware/auth';
import { sendSuccess, sendCreated } from '../utils/response';
import { tenantProvisioningService } from '../provisioning/tenantProvisioning.service';

// Configure multer for logo uploads (memory storage for GCS)
const logoUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit for logos
  },
  fileFilter: (_req, file, cb) => {
    const allowedTypes = ['image/jpeg', 'image/png', 'image/gif', 'image/svg+xml', 'image/webp'];
    if (allowedTypes.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed (JPEG, PNG, GIF, SVG, WebP)'));
    }
  },
});

const router = Router();

// Validation schemas
const createOrganizationSchema = z.object({
  legalName: z.string().min(1).max(200),
  displayName: z.string().min(1).max(100),
  industry: z.enum([
    'property_management',
    'real_estate',
    'home_services',
    'professional_services',
    'behavioral_health',
    'legal',
    'accounting',
    'fitness_wellness',
    'auto_repair',
    'salon',
    'coworking',
    'financial_services',
    'other',
  ]),
  settings: z.object({
    timezone: z.string().optional(),
    currency: z.string().optional(),
    dateFormat: z.string().optional(),
    fiscalYearStart: z.number().min(1).max(12).optional(),
  }).optional(),
  adminEmail: z.string().email(),
  adminPassword: z.string().min(8),
  adminFirstName: z.string().min(1).max(100),
  adminLastName: z.string().min(1).max(100),
});

// Schema for authenticated user creating a new org
const createOrgForUserSchema = z.object({
  legalName: z.string().min(1).max(200),
  displayName: z.string().min(1).max(100),
  industry: z.enum([
    'property_management',
    'real_estate',
    'home_services',
    'professional_services',
    'behavioral_health',
    'legal',
    'accounting',
    'fitness_wellness',
    'auto_repair',
    'salon',
    'coworking',
    'financial_services',
    'other',
  ]),
  businessDescription: z.string().max(2000).optional(),
  settings: z.object({
    timezone: z.string().optional(),
    currency: z.string().optional(),
    dateFormat: z.string().optional(),
    fiscalYearStart: z.number().min(1).max(12).optional(),
  }).optional(),
  // Demo configuration from the landing chat flow
  demoConfig: z.object({
    modules: z.array(z.object({
      moduleId: z.string(),
      singularLabel: z.string(),
      pluralLabel: z.string(),
    })).optional(),
    contactTypes: z.array(z.object({
      name: z.string(),
      label: z.string(),
      states: z.array(z.string()),
    })).optional(),
    pipelineStages: z.array(z.object({
      name: z.string(),
      description: z.string(),
    })).optional(),
  }).optional(),
});

const updateOrganizationSchema = z.object({
  legalName: z.string().min(1).max(200).optional(),
  displayName: z.string().min(1).max(100).optional(),
  industry: z.enum([
    'property_management',
    'real_estate',
    'home_services',
    'professional_services',
    'behavioral_health',
    'legal',
    'accounting',
    'fitness_wellness',
    'auto_repair',
    'coworking',
    'financial_services',
    'other',
  ]).optional(),
  settings: z.object({
    timezone: z.string().optional(),
    currency: z.string().optional(),
    dateFormat: z.string().optional(),
    fiscalYearStart: z.number().min(1).max(12).optional(),
    emailSignature: z.string().optional(),
    preferredPaymentGateway: z.enum(['stripe', 'authorize_net']).optional(),
  }).optional(),
});

const updateBrandingSchema = z.object({
  logoUrl: z.string().optional(), // Allow empty string for deletion or full URL
  primaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  secondaryColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  portalDomain: z.string().optional(),
  emailSenderName: z.string().min(1).max(100).optional(),
  emailReplyTo: z.string().email().optional(),
});

// Setup wizard payload (simplified; no auth required)
const setupSchema = z.object({
  organizationName: z.string().min(1).max(200),
  adminFirstName: z.string().min(1).max(100),
  adminLastName: z.string().min(1).max(100),
  adminEmail: z.string().email(),
  adminPassword: z.string().min(8),
});

// Public: create organization + admin from setup wizard (no token required)
router.post(
  '/setup',
  validate({ body: setupSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { organizationName, adminFirstName, adminLastName, adminEmail, adminPassword } = req.body;
      const result = await organizationService.create({
        legalName: organizationName,
        displayName: organizationName,
        industry: 'other',
        adminEmail,
        adminPassword,
        adminFirstName,
        adminLastName,
      });
      sendCreated(res, {
        organization: {
          id: result.organization._id.toString(),
          name: result.organization.displayName,
        },
        user: {
          id: result.adminUser._id.toString(),
          email: result.adminUser.email,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Create organization (public endpoint for signup - may need additional protection)
router.post(
  '/',
  validate({ body: createOrganizationSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await organizationService.create(req.body);
      sendCreated(res, {
        organization: result.organization,
        user: result.adminUser,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Create new organization for authenticated user (user can create multiple orgs)
router.post(
  '/new',
  requireAuth,
  validate({ body: createOrgForUserSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Get the current user's details from their existing user record
      const currentUser = await UserModel.findById(req.auth!.userId);
      if (!currentUser) {
        res.status(404).json({
          success: false,
          error: { message: 'User not found' },
        });
        return;
      }

      // Create the new org with user as admin
      const result = await organizationService.createForExistingUser(req.body, {
        id: currentUser._id.toString(),
        phone: currentUser.phone || '',
        email: currentUser.email,
        firstName: currentUser.firstName,
        lastName: currentUser.lastName,
      });

      // Create session and tokens for the new organization so user can switch immediately
      const sessionResult = await authService.createSessionForUser(
        result.newUserRecord._id.toString(),
        result.organization._id.toString()
      );

      sendCreated(res, {
        organization: {
          _id: result.organization._id.toString(),
          legalName: result.organization.legalName,
          displayName: result.organization.displayName,
          industry: result.organization.industry,
        },
        user: {
          _id: result.newUserRecord._id.toString(),
          firstName: result.newUserRecord.firstName,
          lastName: result.newUserRecord.lastName,
          email: result.newUserRecord.email,
          phone: result.newUserRecord.phone,
        },
        tokens: sessionResult.tokens,
        capabilities: sessionResult.capabilities,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get current organization
router.get(
  '/current',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organization = await organizationService.getById(req.auth!.organizationId);
      sendSuccess(res, organization);
    } catch (error) {
      next(error);
    }
  }
);

// Get provisioning status for current organization
router.get(
  '/current/provisioning',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const status = await tenantProvisioningService.getProvisioningStatus(
        new Types.ObjectId(req.auth!.organizationId)
      );
      sendSuccess(res, status);
    } catch (error) {
      next(error);
    }
  }
);

// Update organization
router.patch(
  '/current',
  requireAuth,
  requireCapability('manage_organization'),
  validate({ body: updateOrganizationSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organization = await organizationService.update(
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, organization);
    } catch (error) {
      next(error);
    }
  }
);

// Get branding config (creates default if not exists)
router.get(
  '/current/branding',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const branding = await organizationService.getOrCreateBrandingConfig(req.auth!.organizationId);
      sendSuccess(res, branding);
    } catch (error) {
      next(error);
    }
  }
);

// Update branding config
router.patch(
  '/current/branding',
  requireAuth,
  requireCapability('manage_organization'),
  validate({ body: updateBrandingSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const branding = await organizationService.updateBrandingConfig(
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, branding);
    } catch (error) {
      next(error);
    }
  }
);

// Upload logo
router.post(
  '/current/branding/logo',
  requireAuth,
  requireCapability('manage_organization'),
  logoUpload.single('logo'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: { message: 'No logo file uploaded' },
        });
        return;
      }

      // Get current branding to delete old logo if exists
      const currentBranding = await organizationService.getBrandingConfig(req.auth!.organizationId);
      if (currentBranding?.logoUrl) {
        const oldGcsPath = storageService.extractGcsPath(currentBranding.logoUrl);
        if (oldGcsPath) {
          await storageService.deleteFile(oldGcsPath);
        }
      }

      // Generate unique filename and upload to GCS
      const ext = path.extname(req.file.originalname);
      const fileName = `logo-${req.auth!.organizationId}-${Date.now()}${ext}`;

      const result = await storageService.uploadBuffer(
        req.file.buffer,
        fileName,
        {
          folder: 'logos',
          makePublic: true,
          contentType: req.file.mimetype,
        }
      );

      // Update the branding config with the GCS public URL
      const branding = await organizationService.updateBrandingConfig(
        req.auth!.organizationId,
        { logoUrl: result.publicUrl },
        req.auth!.userId
      );

      sendSuccess(res, branding);
    } catch (error) {
      next(error);
    }
  }
);

// Delete logo
router.delete(
  '/current/branding/logo',
  requireAuth,
  requireCapability('manage_organization'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      // Get current branding to find the logo file
      const currentBranding = await organizationService.getBrandingConfig(req.auth!.organizationId);

      // Delete the logo from GCS if it exists
      if (currentBranding?.logoUrl) {
        const gcsPath = storageService.extractGcsPath(currentBranding.logoUrl);
        if (gcsPath) {
          await storageService.deleteFile(gcsPath);
        }
      }

      // Update branding to remove logo URL
      const branding = await organizationService.updateBrandingConfig(
        req.auth!.organizationId,
        { logoUrl: '' },
        req.auth!.userId
      );

      sendSuccess(res, branding);
    } catch (error) {
      next(error);
    }
  }
);

// Get usage counters
router.get(
  '/current/usage',
  requireAuth,
  requireCapability('manage_organization'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const counters = await organizationService.getUsageCounters(req.auth!.organizationId);
      sendSuccess(res, counters);
    } catch (error) {
      next(error);
    }
  }
);

// Delete organization (danger zone)
router.delete(
  '/current',
  requireAuth,
  requireCapability('manage_organization'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await organizationService.deleteOrganization(
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, { message: 'Organization deleted successfully' });
    } catch (error) {
      next(error);
    }
  }
);

// Get public organization info (no auth required - used by portal payment gateway selection)
router.get(
  '/:id/public',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const organization = await organizationService.getById(req.params.id);
      // Only return non-sensitive public info needed for portal
      sendSuccess(res, {
        _id: organization._id,
        displayName: organization.displayName,
        settings: {
          preferredPaymentGateway: organization.settings?.preferredPaymentGateway || 'stripe',
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
