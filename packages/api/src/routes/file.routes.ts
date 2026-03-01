import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { fileService } from '../services/file.service';
import { docusealService } from '../services/docuseal.service';
import { storageService } from '../services/storage.service';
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

// ============ Plain Docs ============

// Get plain doc content
router.get(
  '/plain-doc/:id/content',
  requireCapability('view_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const file = await fileService.getFileById(req.params.id, req.auth!.organizationId);

      // Verify this is a plain doc
      if (file.mimeType !== 'text/html' && file.mimeType !== 'application/x-plain-doc') {
        res.status(400).json({
          success: false,
          error: { message: 'File is not a plain document' },
        });
        return;
      }

      // Fetch content from storage
      const content = await storageService.downloadAsString(file.storagePath);
      sendSuccess(res, { content });
    } catch (error) {
      next(error);
    }
  }
);

// Update plain doc content
router.patch(
  '/plain-doc/:id',
  requireCapability('upload_documents'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('content').optional().isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name, content } = req.body;
      const file = await fileService.getFileById(req.params.id, req.auth!.organizationId);

      // Verify this is a plain doc
      if (file.mimeType !== 'text/html' && file.mimeType !== 'application/x-plain-doc') {
        res.status(400).json({
          success: false,
          error: { message: 'File is not a plain document' },
        });
        return;
      }

      // Update content in storage if provided
      if (content !== undefined) {
        const contentBuffer = Buffer.from(content, 'utf-8');
        await storageService.uploadBuffer(contentBuffer, file.storagePath, {
          contentType: 'text/html',
          makePublic: true,
        });

        // Update file size
        await fileService.updateFile(
          req.params.id,
          req.auth!.organizationId,
          {
            name: name || file.name,
            sizeBytes: contentBuffer.length,
          },
          req.auth!.userId
        );
      } else if (name) {
        // Just update name
        await fileService.updateFile(
          req.params.id,
          req.auth!.organizationId,
          { name },
          req.auth!.userId
        );
      }

      const updatedFile = await fileService.getFileById(req.params.id, req.auth!.organizationId);
      sendSuccess(res, updatedFile);
    } catch (error) {
      next(error);
    }
  }
);

// Create a plain HTML document (like a simplified Google Doc)
router.post(
  '/plain-doc',
  requireCapability('upload_documents'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('content').isString().notEmpty(),
    body('folderId').optional().isMongoId(),
    body('visibility').optional().isIn(['internal', 'portal_visible']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { name, content, folderId, visibility } = req.body;

      const result = await fileService.createPlainDoc(
        {
          organizationId: req.auth!.organizationId,
          name,
          content,
          folderId,
          visibility,
        },
        req.auth!.userId
      );

      // Upload the HTML content to cloud storage
      const contentBuffer = (result as any).contentBuffer as Buffer;
      await storageService.uploadBuffer(contentBuffer, result.storagePath, {
        contentType: 'text/html',
        makePublic: true,
      });

      sendCreated(res, result.file);
    } catch (error) {
      next(error);
    }
  }
);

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

      const { fileTypeId, folderId, name, description, contactId, workflowInstanceId, taskId, projectId, visibility, tags } = req.body;

      if (!fileTypeId) {
        // Clean up uploaded file
        fs.unlinkSync(req.file.path);
        res.status(400).json({
          success: false,
          error: { message: 'fileTypeId is required' },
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

      // Create file record
      const file = await fileService.createFile(
        {
          organizationId: req.auth!.organizationId,
          uploadedBy: req.auth!.userId,
          fileTypeId,
          folderId,
          name: name || req.file.originalname,
          description,
          fileName: req.file.originalname,
          mimeType: req.file.mimetype,
          sizeBytes: req.file.size,
          contactId,
          workflowInstanceId,
          taskId,
          projectId,
          visibility: visibility || 'internal',
          tags: parsedTags,
        },
        req.auth!.userId
      );

      // Upload file to cloud storage (Firebase Storage)
      const fileBuffer = fs.readFileSync(req.file.path);
      await storageService.uploadBuffer(fileBuffer, file.storagePath, {
        contentType: req.file.mimetype,
        makePublic: true,
      });

      // Clean up local temp file
      fs.unlinkSync(req.file.path);

      sendCreated(res, file);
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

// ============ File Types ============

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
    body('allowESignature').optional().isBoolean(),
    body('defaultTemplateId').optional().isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const fileType = await fileService.createFileType(
        { organizationId: req.auth!.organizationId, ...req.body },
        req.auth!.userId
      );
      sendCreated(res, fileType);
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
      const fileTypes = await fileService.getFileTypes(
        req.auth!.organizationId,
        req.query.activeOnly as unknown as boolean
      );
      sendSuccess(res, fileTypes);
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
      const fileType = await fileService.getFileTypeById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, fileType);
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
    body('allowESignature').optional().isBoolean(),
    body('defaultTemplateId').optional().isString(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const fileType = await fileService.updateFileType(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, fileType);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Files ============

// Get upload URL (returns storage path for client to upload to)
router.post(
  '/upload-url',
  requireCapability('upload_documents'),
  validate([
    body('fileTypeId').isMongoId(),
    body('folderId').optional().isMongoId(),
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
      // This endpoint creates the file record and returns the storage path
      // Client then uploads to GCS directly using a signed URL
      const file = await fileService.createFile(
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
        file,
        storagePath: file.storagePath,
        // signedUploadUrl: await generateSignedUploadUrl(file.storagePath),
      });
    } catch (error) {
      next(error);
    }
  }
);

// Query files
router.get(
  '/',
  requireCapability('view_documents'),
  validate([
    query('fileTypeId').optional().isMongoId(),
    query('folderId').optional().custom((value) => {
      if (value === 'null' || value === 'root') return true;
      return /^[0-9a-fA-F]{24}$/.test(value);
    }),
    query('contactId').optional().isMongoId(),
    query('leadId').optional().isMongoId(),
    query('workflowInstanceId').optional().isMongoId(),
    query('eventId').optional().isMongoId(),
    query('invoiceId').optional().isMongoId(),
    query('assetId').optional().isMongoId(),
    query('taskId').optional().isMongoId(),
    query('visibility').optional().isIn(['internal', 'portal_visible']),
    query('eSignatureStatus').optional().isIn(['none', 'pending', 'awaiting', 'completed', 'declined', 'expired']),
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

      // Handle folderId - null means root level, undefined means all files
      let folderId: string | null | undefined;
      if (req.query.folderId === 'null' || req.query.folderId === 'root') {
        folderId = null;
      } else if (req.query.folderId) {
        folderId = req.query.folderId as string;
      }

      const result = await fileService.queryFiles({
        organizationId: req.auth!.organizationId,
        fileTypeId: req.query.fileTypeId as string,
        folderId,
        contactId: req.query.contactId as string,
        leadId: req.query.leadId as string,
        workflowInstanceId: req.query.workflowInstanceId as string,
        eventId: req.query.eventId as string,
        invoiceId: req.query.invoiceId as string,
        assetId: req.query.assetId as string,
        taskId: req.query.taskId as string,
        projectId: req.query.projectId as string,
        visibility: req.query.visibility as any,
        eSignatureStatus: req.query.eSignatureStatus as any,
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

// Get recent files
router.get(
  '/recent',
  requireCapability('view_documents'),
  validate([query('limit').optional().isInt({ min: 1, max: 50 }).toInt()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const files = await fileService.getRecentFiles(
        req.auth!.organizationId,
        (req.query.limit as unknown as number) || 10
      );
      sendSuccess(res, files);
    } catch (error) {
      next(error);
    }
  }
);

// Get files pending signature
router.get(
  '/pending-signature',
  requireCapability('view_documents'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const files = await fileService.getFilesPendingSignature(req.auth!.organizationId);
      sendSuccess(res, files);
    } catch (error) {
      next(error);
    }
  }
);

// Get files for contact
router.get(
  '/for-contact/:contactId',
  requireCapability('view_documents'),
  validate([
    param('contactId').isMongoId(),
    query('portalVisible').optional().isBoolean().toBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const files = await fileService.getFilesForContact(
        req.auth!.organizationId,
        req.params.contactId,
        req.query.portalVisible as unknown as boolean
      );
      sendSuccess(res, files);
    } catch (error) {
      next(error);
    }
  }
);

// Get files for workflow
router.get(
  '/for-workflow/:workflowInstanceId',
  requireCapability('view_documents'),
  validate([param('workflowInstanceId').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const files = await fileService.getFilesForWorkflow(
        req.auth!.organizationId,
        req.params.workflowInstanceId
      );
      sendSuccess(res, files);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Folders ============
// NOTE: These routes MUST be defined BEFORE /:id routes to avoid "folders" being matched as an ID

// Create folder
router.post(
  '/folders',
  requireCapability('upload_documents'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('parentId').optional().isMongoId(),
    body('color').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const folder = await fileService.createFolder(
        {
          organizationId: req.auth!.organizationId,
          name: req.body.name,
          parentId: req.body.parentId,
          color: req.body.color,
          createdBy: req.auth!.userId,
        },
        req.auth!.userId
      );
      sendCreated(res, folder);
    } catch (error) {
      next(error);
    }
  }
);

// Get folders
router.get(
  '/folders',
  requireCapability('view_documents'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      // If 'all' param is true, return all folders for tree view
      if (req.query.all === 'true') {
        const folders = await fileService.getAllFolders(req.auth!.organizationId);
        sendSuccess(res, folders);
        return;
      }

      let parentId: string | null | undefined;
      const parentIdParam = req.query.parentId as string | undefined;

      if (parentIdParam === 'null' || parentIdParam === 'root') {
        parentId = null;
      } else if (parentIdParam && /^[0-9a-fA-F]{24}$/.test(parentIdParam)) {
        parentId = parentIdParam;
      }

      const folders = await fileService.getFolders(
        req.auth!.organizationId,
        parentId
      );
      sendSuccess(res, folders);
    } catch (error) {
      next(error);
    }
  }
);

// Get folder by ID
router.get(
  '/folders/:id',
  requireCapability('view_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const folder = await fileService.getFolderById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, folder);
    } catch (error) {
      next(error);
    }
  }
);

// Get folder breadcrumb
router.get(
  '/folders/:id/breadcrumb',
  requireCapability('view_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const breadcrumb = await fileService.getFolderBreadcrumb(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, breadcrumb);
    } catch (error) {
      next(error);
    }
  }
);

// Update folder
router.patch(
  '/folders/:id',
  requireCapability('upload_documents'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('parentId').optional().custom((value) => {
      if (value === null) return true;
      return /^[0-9a-fA-F]{24}$/.test(value);
    }),
    body('color').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const folder = await fileService.updateFolder(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, folder);
    } catch (error) {
      next(error);
    }
  }
);

// Delete folder
router.delete(
  '/folders/:id',
  requireCapability('delete_documents'),
  validate([
    param('id').isMongoId(),
    query('moveFilesToRoot').optional().isBoolean().toBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await fileService.deleteFolder(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId,
        req.query.moveFilesToRoot as unknown as boolean ?? true
      );
      sendSuccess(res, { deleted: true });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Files by ID ============

// Get file by ID
router.get(
  '/:id',
  requireCapability('view_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const file = await fileService.getFileById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, file);
    } catch (error) {
      next(error);
    }
  }
);

// Update file metadata
router.patch(
  '/:id',
  requireCapability('upload_documents'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('folderId').optional().custom((value) => {
      if (value === null) return true;
      return /^[0-9a-fA-F]{24}$/.test(value);
    }),
    body('visibility').optional().isIn(['internal', 'portal_visible']),
    body('tags').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const file = await fileService.updateFile(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, file);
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
      const result = await fileService.uploadNewVersion(
        req.params.id,
        req.auth!.organizationId,
        req.body.fileName,
        req.body.mimeType,
        req.body.sizeBytes,
        req.auth!.userId
      );
      sendSuccess(res, {
        file: result.file,
        storagePath: result.storagePath,
        // signedUploadUrl: await generateSignedUploadUrl(result.storagePath),
      });
    } catch (error) {
      next(error);
    }
  }
);

// Delete file
router.delete(
  '/:id',
  requireCapability('delete_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const storagePaths = await fileService.deleteFile(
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

// ============ E-Signature (DocuSeal) Endpoints ============

// Create template from file
router.post(
  '/:id/create-template',
  requireCapability('upload_documents'),
  validate([
    param('id').isMongoId(),
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const file = await fileService.getFileById(req.params.id, req.auth!.organizationId);

      // Check if file is a PDF
      if (file.mimeType !== 'application/pdf') {
        res.status(400).json({
          success: false,
          error: { message: 'Only PDF files can be used to create e-signature templates' },
        });
        return;
      }

      // Read the file and convert to base64
      const filePath = path.join(uploadDir, path.basename(file.storagePath));
      const fileBuffer = fs.readFileSync(filePath);
      const pdfBase64 = fileBuffer.toString('base64');

      const template = await docusealService.createTemplateFromPdf(
        {
          organizationId: req.auth!.organizationId,
          name: req.body.name,
          description: req.body.description,
          pdfBase64,
          sourceFileId: file._id.toString(),
        },
        req.auth!.userId
      );

      sendCreated(res, template);
    } catch (error) {
      next(error);
    }
  }
);

// Send file for signature
router.post(
  '/:id/send-for-signature',
  requireCapability('upload_documents'),
  validate([
    param('id').isMongoId(),
    body('templateId').isMongoId(),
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
          fileId: req.params.id,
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

// Get signature status for a file
router.get(
  '/:id/signature-status',
  requireCapability('view_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const file = await fileService.getFileById(req.params.id, req.auth!.organizationId);

      if (!file.docusealSubmissionId) {
        sendSuccess(res, {
          status: file.eSignatureStatus,
          signers: file.signers || [],
        });
        return;
      }

      // Get submissions for this file
      const submissions = await docusealService.getSubmissions(req.auth!.organizationId, {
        fileId: req.params.id,
      });

      sendSuccess(res, {
        status: file.eSignatureStatus,
        signers: file.signers || [],
        submissions,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Sync signature status
router.post(
  '/:id/sync-signature',
  requireCapability('view_documents'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const file = await fileService.getFileById(req.params.id, req.auth!.organizationId);

      if (!file.docusealSubmissionId) {
        sendSuccess(res, { message: 'No signature request found for this file' });
        return;
      }

      const submissions = await docusealService.getSubmissions(req.auth!.organizationId, {
        fileId: req.params.id,
      });

      if (submissions.length > 0) {
        const updatedSubmission = await docusealService.syncSubmissionStatus(
          submissions[0]._id.toString(),
          req.auth!.organizationId
        );
        sendSuccess(res, updatedSubmission);
      } else {
        sendSuccess(res, { message: 'No submission found' });
      }
    } catch (error) {
      next(error);
    }
  }
);

// Get embed URL for signing
router.get(
  '/:id/sign-url',
  requireCapability('view_documents'),
  validate([
    param('id').isMongoId(),
    query('email').isEmail(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const file = await fileService.getFileById(req.params.id, req.auth!.organizationId);

      if (!file.docusealSubmissionId) {
        res.status(400).json({
          success: false,
          error: { message: 'No signature request found for this file' },
        });
        return;
      }

      const submissions = await docusealService.getSubmissions(req.auth!.organizationId, {
        fileId: req.params.id,
      });

      if (submissions.length === 0) {
        res.status(404).json({
          success: false,
          error: { message: 'Submission not found' },
        });
        return;
      }

      const embedUrl = await docusealService.getEmbedUrl(
        submissions[0]._id.toString(),
        req.auth!.organizationId,
        req.query.email as string
      );

      sendSuccess(res, { embedUrl });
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
      const counts = await fileService.getFileCountsByType(req.auth!.organizationId);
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
      const bytesUsed = await fileService.getStorageUsed(req.auth!.organizationId);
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

router.get(
  '/stats/signatures',
  requireCapability('view_documents'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await fileService.getSignatureStats(req.auth!.organizationId);
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
