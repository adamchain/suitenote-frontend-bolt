import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { docusealService } from '../services/docuseal.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// Configure multer for template PDF uploads
const uploadDir = path.join(process.cwd(), 'uploads', 'templates');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => {
    cb(null, uploadDir);
  },
  filename: (_req, file, cb) => {
    const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1e9);
    cb(null, uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: {
    fileSize: 50 * 1024 * 1024, // 50MB limit
  },
  fileFilter: (_req, file, cb) => {
    if (file.mimetype === 'application/pdf') {
      cb(null, true);
    } else {
      cb(new Error('Only PDF files are allowed for templates'));
    }
  },
});

// ============ Public Webhook Endpoint (no auth) ============

router.post(
  '/webhooks',
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { event_type, data } = req.body;

      console.log('DocuSeal webhook received:', event_type);

      // Process webhook asynchronously
      docusealService.handleWebhook(event_type, data).catch((err) => {
        console.error('Error handling DocuSeal webhook:', err);
      });

      // Always respond quickly to webhooks
      res.status(200).json({ received: true });
    } catch (error) {
      console.error('DocuSeal webhook error:', error);
      res.status(500).json({ error: 'Internal server error' });
    }
  }
);

// All other routes require authentication
router.use(authenticate);

// ============ DocuSeal Settings ============

// Get DocuSeal settings for organization
router.get(
  '/settings',
  requireCapability('view_documents'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { IntegrationConfigModel } = await import('../models/schemas/integrationConfig.schema');
      const config = await IntegrationConfigModel.findOne({
        organizationId: req.auth!.organizationId,
        provider: 'docuseal',
      });

      sendSuccess(res, {
        adminEmail: config?.settings?.adminEmail || null,
        useUserEmail: config?.settings?.useUserEmail ?? true, // Default to using user email
        isConfigured: !!config?.settings?.adminEmail,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Update DocuSeal settings
router.put(
  '/settings',
  requireCapability('manage_integrations'),
  validate([
    body('adminEmail').optional({ nullable: true }).isEmail(),
    body('useUserEmail').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { IntegrationConfigModel } = await import('../models/schemas/integrationConfig.schema');
      const { adminEmail, useUserEmail } = req.body;

      let config = await IntegrationConfigModel.findOne({
        organizationId: req.auth!.organizationId,
        provider: 'docuseal',
      });

      if (!config) {
        // Create new config
        config = await IntegrationConfigModel.create({
          organizationId: req.auth!.organizationId,
          provider: 'docuseal',
          status: 'active',
          credentials: {}, // API key is stored in environment
          settings: {
            adminEmail: adminEmail || null,
            useUserEmail: useUserEmail ?? true,
          },
        });
      } else {
        // Update existing
        config.settings = {
          ...config.settings,
          adminEmail: adminEmail !== undefined ? adminEmail : config.settings?.adminEmail,
          useUserEmail: useUserEmail !== undefined ? useUserEmail : config.settings?.useUserEmail,
        };
        await config.save();
      }

      sendSuccess(res, {
        adminEmail: config.settings?.adminEmail || null,
        useUserEmail: config.settings?.useUserEmail ?? true,
        isConfigured: !!config.settings?.adminEmail,
      });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Templates ============

// List templates
router.get(
  '/templates',
  requireCapability('view_documents'),
  validate([query('activeOnly').optional().isBoolean().toBoolean()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const templates = await docusealService.getTemplates(
        req.auth!.organizationId,
        req.query.activeOnly === undefined || req.query.activeOnly === 'true' || req.query.activeOnly === true
      );
      sendSuccess(res, templates);
    } catch (error) {
      next(error);
    }
  }
);

// Get template by ID
router.get(
  '/templates/:id',
  requireCapability('view_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await docusealService.getTemplateById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, template);
    } catch (error) {
      next(error);
    }
  }
);

// Create template from PDF upload
router.post(
  '/templates',
  requireCapability('upload_documents'),
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: { message: 'No PDF file uploaded' },
        });
        return;
      }

      const { name, description } = req.body;

      if (!name) {
        fs.unlinkSync(req.file.path);
        res.status(400).json({
          success: false,
          error: { message: 'Template name is required' },
        });
        return;
      }

      // Read the PDF and convert to base64
      const pdfBuffer = fs.readFileSync(req.file.path);
      const pdfBase64 = pdfBuffer.toString('base64');

      const template = await docusealService.createTemplateFromPdf(
        {
          organizationId: req.auth!.organizationId,
          name,
          description,
          pdfBase64,
        },
        req.auth!.userId
      );

      // Clean up uploaded file
      fs.unlinkSync(req.file.path);

      sendCreated(res, template);
    } catch (error) {
      // Clean up uploaded file on error
      if (req.file) {
        try {
          fs.unlinkSync(req.file.path);
        } catch {
          // Ignore cleanup errors
        }
      }
      next(error);
    }
  }
);

// Create template from URL
router.post(
  '/templates/from-url',
  requireCapability('upload_documents'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('pdfUrl').isURL(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await docusealService.createTemplateFromPdf(
        {
          organizationId: req.auth!.organizationId,
          name: req.body.name,
          description: req.body.description,
          pdfUrl: req.body.pdfUrl,
        },
        req.auth!.userId
      );

      sendCreated(res, template);
    } catch (error) {
      next(error);
    }
  }
);

// Sync template from DocuSeal
router.post(
  '/templates/:id/sync',
  requireCapability('upload_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await docusealService.syncTemplateFromDocuSeal(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, template);
    } catch (error) {
      next(error);
    }
  }
);

// Delete template
router.delete(
  '/templates/:id',
  requireCapability('delete_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await docusealService.deleteTemplate(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, { deleted: true });
    } catch (error) {
      next(error);
    }
  }
);

// Get builder embed token for existing template
router.get(
  '/templates/:id/builder-token',
  requireCapability('upload_documents'),
  validate([
    param('id').isMongoId(),
    query('useUserEmail').optional().isBoolean().toBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      let email: string;

      // Check if we should use user email or DocuSeal configured email
      const useUserEmail = req.query.useUserEmail === true || req.query.useUserEmail === 'true';

      if (useUserEmail) {
        // Use authenticated user's email
        const { UserModel } = await import('../models/schemas/user.schema');
        const user = await UserModel.findById(req.auth!.userId);
        if (!user) {
          res.status(404).json({ success: false, error: { message: 'User not found' } });
          return;
        }
        email = user.email;
      } else {
        // Try to get DocuSeal admin email from integration settings
        const { IntegrationConfigModel } = await import('../models/schemas/integrationConfig.schema');
        const docusealConfig = await IntegrationConfigModel.findOne({
          organizationId: req.auth!.organizationId,
          provider: 'docuseal',
        });

        if (docusealConfig?.settings?.adminEmail) {
          email = docusealConfig.settings.adminEmail as string;
        } else {
          // Fall back to user email if no DocuSeal email configured
          const { UserModel } = await import('../models/schemas/user.schema');
          const user = await UserModel.findById(req.auth!.userId);
          if (!user) {
            res.status(404).json({ success: false, error: { message: 'User not found' } });
            return;
          }
          email = user.email;
        }
      }

      const embedData = await docusealService.getBuilderEmbedData(
        req.params.id,
        req.auth!.organizationId,
        email
      );

      sendSuccess(res, embedData);
    } catch (error) {
      next(error);
    }
  }
);

// Get builder embed token for new template (from PDF URL)
router.post(
  '/builder-token',
  requireCapability('upload_documents'),
  validate([
    body('templateName').isString().trim().notEmpty(),
    body('pdfUrl').isURL(),
    body('externalId').optional().isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // Get user email from the authenticated user
      const { UserModel } = await import('../models/schemas/user.schema');
      const user = await UserModel.findById(req.auth!.userId);
      if (!user) {
        res.status(404).json({ success: false, error: { message: 'User not found' } });
        return;
      }

      const token = docusealService.generateNewTemplateBuilderToken({
        userEmail: user.email,
        templateName: req.body.templateName,
        pdfUrl: req.body.pdfUrl,
        externalId: req.body.externalId,
      });

      sendSuccess(res, { token });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Submissions ============

// List submissions
router.get(
  '/submissions',
  requireCapability('view_documents'),
  validate([
    query('status').optional().isIn(['pending', 'awaiting', 'completed', 'expired']),
    query('templateId').optional().isMongoId(),
    query('fileId').optional().isMongoId(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const submissions = await docusealService.getSubmissions(req.auth!.organizationId, {
        status: req.query.status as string | undefined,
        templateId: req.query.templateId as string | undefined,
        fileId: req.query.fileId as string | undefined,
        limit: req.query.limit ? Number(req.query.limit) : undefined,
      });
      sendSuccess(res, submissions);
    } catch (error) {
      next(error);
    }
  }
);

// Get submission by ID
router.get(
  '/submissions/:id',
  requireCapability('view_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const submission = await docusealService.getSubmission(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, submission);
    } catch (error) {
      next(error);
    }
  }
);

// Create submission (send for signature)
router.post(
  '/submissions',
  requireCapability('upload_documents'),
  validate([
    body('templateId').isMongoId(),
    body('fileId').optional().isMongoId(),
    body('submitters').isArray({ min: 1 }),
    body('submitters.*.email').isEmail(),
    body('submitters.*.name').optional().isString().trim(),
    body('submitters.*.phone').optional().isString().trim(),
    body('submitters.*.role').isString().trim().notEmpty(),
    body('submitters.*.values').optional().isObject(),
    body('sendEmail').optional().isBoolean(),
    body('order').optional().isIn(['preserved', 'random']),
    body('expireDays').optional().isInt({ min: 1, max: 365 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const submission = await docusealService.createSubmission(
        {
          organizationId: req.auth!.organizationId,
          templateId: req.body.templateId,
          fileId: req.body.fileId,
          submitters: req.body.submitters,
          sendEmail: req.body.sendEmail,
          order: req.body.order,
          expireDays: req.body.expireDays,
          createdBy: req.auth!.userId,
        },
        req.auth!.userId
      );

      sendCreated(res, submission);
    } catch (error) {
      next(error);
    }
  }
);

// Sync submission status
router.post(
  '/submissions/:id/sync',
  requireCapability('view_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const submission = await docusealService.syncSubmissionStatus(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, submission);
    } catch (error) {
      next(error);
    }
  }
);

// Get embed URL for signing
router.get(
  '/submissions/:id/embed-url',
  requireCapability('view_documents'),
  validate([
    param('id').isMongoId(),
    query('email').isEmail(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const embedUrl = await docusealService.getEmbedUrl(
        req.params.id,
        req.auth!.organizationId,
        req.query.email as string
      );
      sendSuccess(res, { embedUrl });
    } catch (error) {
      next(error);
    }
  }
);

// Download signed documents
router.get(
  '/submissions/:id/documents',
  requireCapability('view_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const urls = await docusealService.downloadSignedDocuments(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, { documentUrls: urls });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
