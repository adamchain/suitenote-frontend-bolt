import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { documentService } from '../services/document.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// Configure multer for file uploads
const uploadDir = path.join(process.cwd(), 'uploads');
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
});

// All routes require authentication
router.use(authenticate);

// ============ File Upload ============

// Direct file upload endpoint
router.post(
  '/upload',
  requireCapability('upload_documents'),
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      if (!req.file) {
        res.status(400).json({
          success: false,
          error: { message: 'No file uploaded' },
        });
        return;
      }

      const { documentTypeId, name, description, contactId, workflowInstanceId, visibility, tags } = req.body;

      if (!documentTypeId) {
        // Clean up uploaded file
        fs.unlinkSync(req.file.path);
        res.status(400).json({
          success: false,
          error: { message: 'documentTypeId is required' },
        });
        return;
      }

      // Parse tags if it's a JSON string
      let parsedTags: string[] | undefined;
      if (tags) {
        try {
          parsedTags = typeof tags === 'string' ? JSON.parse(tags) : tags;
        } catch {
          parsedTags = undefined;
        }
      }

      // Create document record
      const document = await documentService.createDocument(
        {
          organizationId: req.auth!.organizationId,
          uploadedBy: req.auth!.userId,
          documentTypeId,
          name: name || req.file.originalname,
          description,
          fileName: req.file.originalname,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
          contactId,
          workflowInstanceId,
          visibility: visibility || 'internal',
          tags: parsedTags,
        },
        req.auth!.userId
      );

      // Move uploaded file to the generated storage path
      // In production, this would upload to cloud storage instead
      const targetPath = path.join(uploadDir, path.basename(document.storagePath));
      if (req.file.path !== targetPath) {
        fs.renameSync(req.file.path, targetPath);
      }

      sendCreated(res, document);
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

// ============ Document Types ============

router.post(
  '/types',
  requireCapability('manage_organization'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('label').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('requiredForWorkflows').optional().isArray(),
    body('defaultVisibility').isIn(['internal', 'portal_visible']),
    body('allowedMimeTypes').optional().isArray(),
    body('maxFileSizeBytes').optional().isInt({ min: 1 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const docType = await documentService.createDocumentType(
        { organizationId: req.auth!.organizationId, ...req.body },
        req.auth!.userId
      );
      sendCreated(res, docType);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/types',
  requireCapability('view_documents'),
  validate([query('activeOnly').optional().isBoolean().toBoolean()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const docTypes = await documentService.getDocumentTypes(
        req.auth!.organizationId,
        req.query.activeOnly as unknown as boolean
      );
      sendSuccess(res, docTypes);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/types/:id',
  requireCapability('view_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const docType = await documentService.getDocumentTypeById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, docType);
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/types/:id',
  requireCapability('manage_organization'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('label').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('defaultVisibility').optional().isIn(['internal', 'portal_visible']),
    body('isActive').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const docType = await documentService.updateDocumentType(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, docType);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Documents ============

// Get upload URL (returns storage path for client to upload to)
router.post(
  '/upload-url',
  requireCapability('upload_documents'),
  validate([
    body('documentTypeId').isMongoId(),
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('fileName').isString().trim().notEmpty(),
    body('mimeType').isString().trim().notEmpty(),
    body('sizeBytes').isInt({ min: 1 }),
    body('contactId').optional().isMongoId(),
    body('leadId').optional().isMongoId(),
    body('workflowInstanceId').optional().isMongoId(),
    body('eventId').optional().isMongoId(),
    body('invoiceId').optional().isMongoId(),
    body('assetId').optional().isMongoId(),
    body('taskId').optional().isMongoId(),
    body('visibility').optional().isIn(['internal', 'portal_visible']),
    body('tags').optional().isArray(),
    body('metadata').optional().isObject(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // This endpoint creates the document record and returns the storage path
      // Client then uploads to GCS directly using a signed URL
      const document = await documentService.createDocument(
        {
          organizationId: req.auth!.organizationId,
          uploadedBy: req.auth!.userId,
          ...req.body,
        },
        req.auth!.userId
      );

      // In production, generate a signed upload URL here
      // For now, return the storage path
      sendCreated(res, {
        document,
        storagePath: document.storagePath,
        // signedUploadUrl: await generateSignedUploadUrl(document.storagePath),
      });
    } catch (error) {
      next(error);
    }
  }
);

// Query documents
router.get(
  '/',
  requireCapability('view_documents'),
  validate([
    query('documentTypeId').optional().isMongoId(),
    query('contactId').optional().isMongoId(),
    query('leadId').optional().isMongoId(),
    query('workflowInstanceId').optional().isMongoId(),
    query('eventId').optional().isMongoId(),
    query('invoiceId').optional().isMongoId(),
    query('assetId').optional().isMongoId(),
    query('taskId').optional().isMongoId(),
    query('visibility').optional().isIn(['internal', 'portal_visible']),
    query('search').optional().isString().trim(),
    query('tags').optional().isString(), // Comma-separated
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const tags = req.query.tags ? (req.query.tags as string).split(',') : undefined;
      const result = await documentService.queryDocuments({
        organizationId: req.auth!.organizationId,
        documentTypeId: req.query.documentTypeId as string,
        contactId: req.query.contactId as string,
        leadId: req.query.leadId as string,
        workflowInstanceId: req.query.workflowInstanceId as string,
        eventId: req.query.eventId as string,
        invoiceId: req.query.invoiceId as string,
        assetId: req.query.assetId as string,
        taskId: req.query.taskId as string,
        visibility: req.query.visibility as any,
        search: req.query.search as string,
        tags,
        page: req.query.page as unknown as number,
        limit: req.query.limit as unknown as number,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Get recent documents
router.get(
  '/recent',
  requireCapability('view_documents'),
  validate([query('limit').optional().isInt({ min: 1, max: 50 }).toInt()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const documents = await documentService.getRecentDocuments(
        req.auth!.organizationId,
        (req.query.limit as unknown as number) || 10
      );
      sendSuccess(res, documents);
    } catch (error) {
      next(error);
    }
  }
);

// Get documents for contact
router.get(
  '/for-contact/:contactId',
  requireCapability('view_documents'),
  validate([
    param('contactId').isMongoId(),
    query('portalVisible').optional().isBoolean().toBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const documents = await documentService.getDocumentsForContact(
        req.auth!.organizationId,
        req.params.contactId,
        req.query.portalVisible as unknown as boolean
      );
      sendSuccess(res, documents);
    } catch (error) {
      next(error);
    }
  }
);

// Get documents for workflow
router.get(
  '/for-workflow/:workflowInstanceId',
  requireCapability('view_documents'),
  validate([param('workflowInstanceId').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const documents = await documentService.getDocumentsForWorkflow(
        req.auth!.organizationId,
        req.params.workflowInstanceId
      );
      sendSuccess(res, documents);
    } catch (error) {
      next(error);
    }
  }
);

// Get document by ID
router.get(
  '/:id',
  requireCapability('view_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const document = await documentService.getDocumentById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, document);
    } catch (error) {
      next(error);
    }
  }
);

// Update document metadata
router.patch(
  '/:id',
  requireCapability('upload_documents'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('visibility').optional().isIn(['internal', 'portal_visible']),
    body('tags').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const document = await documentService.updateDocument(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, document);
    } catch (error) {
      next(error);
    }
  }
);

// Upload new version
router.post(
  '/:id/versions',
  requireCapability('upload_documents'),
  validate([
    param('id').isMongoId(),
    body('fileName').isString().trim().notEmpty(),
    body('mimeType').isString().trim().notEmpty(),
    body('sizeBytes').isInt({ min: 1 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await documentService.uploadNewVersion(
        req.params.id,
        req.auth!.organizationId,
        req.body.fileName,
        req.body.mimeType,
        req.body.sizeBytes,
        req.auth!.userId
      );
      sendSuccess(res, {
        document: result.document,
        storagePath: result.storagePath,
        // signedUploadUrl: await generateSignedUploadUrl(result.storagePath),
      });
    } catch (error) {
      next(error);
    }
  }
);

// Delete document
router.delete(
  '/:id',
  requireCapability('delete_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const storagePaths = await documentService.deleteDocument(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      // In production, queue deletion of files from GCS
      sendSuccess(res, { deleted: true, storagePaths });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Stats ============

router.get(
  '/stats/by-type',
  requireCapability('view_documents'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await documentService.getDocumentCountsByType(req.auth!.organizationId);
      sendSuccess(res, Object.fromEntries(counts));
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/stats/storage-used',
  requireCapability('view_documents'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const bytesUsed = await documentService.getStorageUsed(req.auth!.organizationId);
      sendSuccess(res, {
        bytesUsed,
        bytesLimit: 10 * 1024 * 1024 * 1024, // 10 GB
        percentUsed: (bytesUsed / (10 * 1024 * 1024 * 1024)) * 100,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
