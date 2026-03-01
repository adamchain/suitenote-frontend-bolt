/**
 * Import Routes
 * Universal import endpoints for all entity types
 */

import { Router, Request, Response, NextFunction } from 'express';
import multer from 'multer';
import { importService } from '../services/import/import.service';
import { suggestFieldMappings } from '../services/import/fieldMapper';
import { getFieldDefinitions, getRequiredFields } from '../services/import/fieldDefinitions';
import { ImportEntityType, SourcePlatform, FieldMappingConfig } from '../models/schemas/importJob.schema';
import { cancelImportJob } from '../jobs/handlers/imports/universalImport';
import { authenticate } from '../middleware/auth';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Configure multer for file uploads (10MB max)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024, // 10MB
  },
  fileFilter: (req, file, cb) => {
    const allowedTypes = [
      'text/csv',
      'application/vnd.ms-excel',
      'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
      'text/plain',
      'text/tab-separated-values',
    ];
    const allowedExtensions = ['.csv', '.xlsx', '.xls', '.tsv', '.txt'];

    const ext = file.originalname.toLowerCase().slice(file.originalname.lastIndexOf('.'));

    if (allowedTypes.includes(file.mimetype) || allowedExtensions.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Invalid file type. Please upload a CSV or Excel file.'));
    }
  },
});

/**
 * GET /api/import/platforms
 * List supported source platforms
 */
router.get(
  '/platforms',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const platforms = [
        { id: 'salesforce', name: 'Salesforce', icon: 'salesforce' },
        { id: 'monday', name: 'Monday.com', icon: 'monday' },
        { id: 'hubspot', name: 'HubSpot', icon: 'hubspot' },
        { id: 'zoho', name: 'Zoho CRM', icon: 'zoho' },
        { id: 'pipedrive', name: 'Pipedrive', icon: 'pipedrive' },
        { id: 'asana', name: 'Asana', icon: 'asana' },
        { id: 'notion', name: 'Notion', icon: 'notion' },
        { id: 'quickbooks', name: 'QuickBooks', icon: 'quickbooks' },
        { id: 'csv', name: 'CSV/Excel', icon: 'file-spreadsheet' },
      ];

      res.json({ platforms });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/import/entity-types
 * List supported entity types for import
 */
router.get(
  '/entity-types',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const entityTypes = [
        { id: 'contacts', name: 'Contacts', icon: 'users' },
        { id: 'leads', name: 'Leads', icon: 'user-plus' },
        { id: 'deals', name: 'Deals', icon: 'briefcase' },
        { id: 'tasks', name: 'Tasks', icon: 'check-square' },
        { id: 'services', name: 'Services', icon: 'tag' },
        { id: 'assets', name: 'Assets', icon: 'box' },
      ];

      res.json({ entityTypes });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/import/fields/:entityType
 * Get field definitions for an entity type
 */
router.get(
  '/fields/:entityType',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { entityType } = req.params;
      const fields = getFieldDefinitions(entityType);
      const requiredFields = getRequiredFields(entityType);

      res.json({
        fields,
        requiredFields,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/import/upload
 * Upload a file and get preview with suggested mappings
 */
router.post(
  '/upload',
  upload.single('file'),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: 'No file uploaded' });
      }

      const { entityType, sourcePlatform } = req.body;

      if (!entityType) {
        return res.status(400).json({ error: 'Entity type is required' });
      }

      // Process file and get preview
      const result = await importService.processFileUpload(
        req.file.buffer,
        req.file.originalname,
        entityType as ImportEntityType,
        sourcePlatform as SourcePlatform | undefined
      );

      res.json({
        filename: req.file.originalname,
        fileSize: req.file.size,
        ...result,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/import/suggest-mapping
 * Get suggested field mappings for headers
 */
router.post(
  '/suggest-mapping',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { headers, entityType, sourcePlatform } = req.body;

      if (!headers || !Array.isArray(headers)) {
        return res.status(400).json({ error: 'Headers array is required' });
      }

      if (!entityType) {
        return res.status(400).json({ error: 'Entity type is required' });
      }

      const suggestions = suggestFieldMappings(
        headers,
        entityType as ImportEntityType,
        sourcePlatform as SourcePlatform | undefined
      );

      res.json(suggestions);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/import/preview-transform
 * Preview transformed data before import
 */
router.post(
  '/preview-transform',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { data, mapping, sourcePlatform, limit = 5 } = req.body;

      if (!data || !Array.isArray(data)) {
        return res.status(400).json({ error: 'Data array is required' });
      }

      if (!mapping) {
        return res.status(400).json({ error: 'Mapping is required' });
      }

      // Convert mapping to Map
      const mappingMap = new Map<string, FieldMappingConfig>();
      for (const [key, value] of Object.entries(mapping)) {
        mappingMap.set(key, value as FieldMappingConfig);
      }

      const preview = importService.previewTransformedData(
        data,
        mappingMap,
        sourcePlatform as SourcePlatform | undefined,
        limit
      );

      res.json({ preview });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/import
 * Create a new import job
 */
router.post(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const {
        entityType,
        data,
        mapping,
        options,
        sourcePlatform,
        originalFileName,
        fileSize,
      } = req.body;

      if (!entityType) {
        return res.status(400).json({ error: 'Entity type is required' });
      }

      if (!data || !Array.isArray(data) || data.length === 0) {
        return res.status(400).json({ error: 'Data array is required' });
      }

      // Convert mapping to Map if provided
      let fieldMapping: Map<string, FieldMappingConfig> | undefined;
      if (mapping) {
        fieldMapping = new Map<string, FieldMappingConfig>();
        for (const [key, value] of Object.entries(mapping)) {
          fieldMapping.set(key, value as FieldMappingConfig);
        }
      }

      const job = await importService.createJob({
        organizationId: req.auth!.organizationId,
        userId: req.auth!.userId,
        entityType: entityType as ImportEntityType,
        data,
        options,
        sourcePlatform: sourcePlatform as SourcePlatform | undefined,
        fieldMapping,
        originalFileName,
        fileSize,
      });

      res.status(201).json({
        id: job._id,
        status: job.status,
        totalRecords: job.totalRecords,
        message: `Import job created for ${job.totalRecords} ${entityType}`,
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/import/validate
 * Validate import data without processing
 */
router.post(
  '/validate/:jobId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { jobId } = req.params;

      const result = await importService.validateImport(jobId);

      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/import/:jobId
 * Get import job status
 */
router.get(
  '/:jobId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { jobId } = req.params;

      const status = await importService.getJobStatus(jobId);

      res.json(status);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * GET /api/import
 * List import jobs for organization
 */
router.get(
  '/',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { status, type, limit, offset } = req.query;

      const result = await importService.listJobs(req.auth!.organizationId, {
        status: status as string | undefined,
        type: type as ImportEntityType | undefined,
        limit: limit ? parseInt(limit as string) : undefined,
        offset: offset ? parseInt(offset as string) : undefined,
      });

      res.json(result);
    } catch (error) {
      next(error);
    }
  }
);

/**
 * DELETE /api/import/:jobId
 * Cancel an import job
 */
router.delete(
  '/:jobId',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { jobId } = req.params;

      const cancelled = await cancelImportJob(jobId);

      if (cancelled) {
        res.json({ message: 'Import job cancelled' });
      } else {
        res.status(400).json({ error: 'Could not cancel job. It may already be completed.' });
      }
    } catch (error) {
      next(error);
    }
  }
);

/**
 * POST /api/import/:jobId/retry
 * Retry a failed import job
 */
router.post(
  '/:jobId/retry',
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { jobId } = req.params;

      // Get the original job
      const status = await importService.getJobStatus(jobId);

      if (status.status !== 'failed' && status.status !== 'cancelled') {
        return res.status(400).json({ error: 'Can only retry failed or cancelled jobs' });
      }

      // TODO: Implement retry logic - create new job with same data
      res.status(501).json({ error: 'Retry not yet implemented' });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
