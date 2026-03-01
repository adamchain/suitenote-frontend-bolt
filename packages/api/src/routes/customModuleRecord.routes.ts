import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import { customModuleRecordService } from '../services/customModuleRecord.service';
import { contactService } from '../services/contact.service';
import { validate, paginationSchema } from '../middleware/validate';
import { requireAuth } from '../middleware/auth';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/response';

const router = Router();

// Validation schemas
const createRecordSchema = z.object({
  data: z.record(z.string(), z.unknown()),
});

const updateRecordSchema = z.object({
  data: z.record(z.string(), z.unknown()),
});

const listQuerySchema = paginationSchema.extend({
  search: z.string().optional(),
});

const createRelationshipSchema = z.object({
  toEntityType: z.string().min(1),
  toEntityId: z.string().min(1),
  relationshipType: z.string().min(1),
  metadata: z.record(z.unknown()).optional(),
});

// List records for a module
router.get(
  '/:moduleName',
  requireAuth,
  validate({ query: listQuerySchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const result = await customModuleRecordService.list(
        req.auth!.organizationId,
        req.params.moduleName,
        {
          page: req.query.page ? Number(req.query.page) : undefined,
          limit: req.query.limit ? Number(req.query.limit) : undefined,
          search: req.query.search as string | undefined,
        }
      );
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Get a single record
router.get(
  '/:moduleName/:id',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const record = await customModuleRecordService.getById(
        req.auth!.organizationId,
        req.params.id
      );
      sendSuccess(res, record);
    } catch (error) {
      next(error);
    }
  }
);

// Create a record
router.post(
  '/:moduleName',
  requireAuth,
  validate({ body: createRecordSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const record = await customModuleRecordService.create(
        req.auth!.organizationId,
        {
          moduleName: req.params.moduleName,
          data: req.body.data,
        },
        req.auth!.userId
      );
      sendCreated(res, record);
    } catch (error) {
      next(error);
    }
  }
);

// Update a record
router.patch(
  '/:moduleName/:id',
  requireAuth,
  validate({ body: updateRecordSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const record = await customModuleRecordService.update(
        req.auth!.organizationId,
        req.params.id,
        { data: req.body.data },
        req.auth!.userId
      );
      sendSuccess(res, record);
    } catch (error) {
      next(error);
    }
  }
);

// Delete a record
router.delete(
  '/:moduleName/:id',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await customModuleRecordService.delete(
        req.auth!.organizationId,
        req.params.id,
        req.auth!.userId
      );
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Relationships ============

// Create relationship for a custom module record
router.post(
  '/:moduleName/:id/relationships',
  requireAuth,
  validate({ body: createRelationshipSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const relationship = await contactService.createRelationship(
        {
          organizationId: req.auth!.organizationId,
          fromEntityType: req.params.moduleName,
          fromEntityId: req.params.id,
          toEntityType: req.body.toEntityType,
          toEntityId: req.body.toEntityId,
          relationshipType: req.body.relationshipType,
          metadata: req.body.metadata,
        },
        req.auth!.userId
      );
      sendCreated(res, relationship);
    } catch (error) {
      next(error);
    }
  }
);

// Get relationships for a custom module record
router.get(
  '/:moduleName/:id/relationships',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const relationships = await contactService.getRelationships(
        req.params.moduleName,
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, relationships);
    } catch (error) {
      next(error);
    }
  }
);

// Delete relationship
router.delete(
  '/:moduleName/relationships/:relationshipId',
  requireAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      await contactService.deleteRelationship(
        req.params.relationshipId,
        req.auth!.organizationId
      );
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

export default router;
