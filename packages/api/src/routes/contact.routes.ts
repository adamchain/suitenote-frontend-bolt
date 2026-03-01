import { Router, Request, Response, NextFunction } from 'express';
import { contactService } from '../services/contact.service';
import { contactGroupService } from '../services/contactGroup.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated, sendPaginated } from '../utils/response';
import { ImportJobModel } from '../models/schemas/importJob.schema';
import { NotFoundError } from '../utils/errors';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Lifecycle Configuration ============
// NOTE: These routes MUST come before /:id routes to avoid matching 'lifecycle-configs' as an ID

// Get all lifecycle configs for organization
router.get(
  '/lifecycle-configs',
  requireCapability('view_contacts'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const configs = await contactService.getLifecycleConfigs(req.auth!.organizationId);
      sendSuccess(res, configs);
    } catch (error) {
      next(error);
    }
  }
);

// Get lifecycle config for contact type
router.get(
  '/lifecycle-configs/:contactType',
  requireCapability('view_contacts'),
  validate([param('contactType').isString().trim().notEmpty()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const config = await contactService.getLifecycleConfig(
        req.auth!.organizationId,
        req.params.contactType
      );
      sendSuccess(res, config);
    } catch (error) {
      next(error);
    }
  }
);

// Create or update lifecycle config
router.put(
  '/lifecycle-configs/:contactType',
  requireCapability('manage_organization'),
  validate([
    param('contactType').isString().trim().notEmpty(),
    body('states').isArray({ min: 1 }),
    body('states.*.name').isString().trim().notEmpty(),
    body('states.*.label').isString().trim().notEmpty(),
    body('states.*.order').isInt({ min: 0 }),
    body('states.*.isInitial').isBoolean(),
    body('states.*.isFinal').isBoolean(),
    body('states.*.allowedTransitions').isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const config = await contactService.upsertLifecycleConfig(
        req.auth!.organizationId,
        req.params.contactType,
        req.body.states,
        req.auth!.userId
      );
      sendSuccess(res, config);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Stats ============
// NOTE: These routes MUST come before /:id routes

// Get contact counts by type
router.get(
  '/stats/by-type',
  requireCapability('view_contacts'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await contactService.getCountsByType(req.auth!.organizationId);
      sendSuccess(res, Object.fromEntries(counts));
    } catch (error) {
      next(error);
    }
  }
);

// Get contact counts by status
router.get(
  '/stats/by-status',
  requireCapability('view_contacts'),
  validate([query('contactType').optional().isString().trim()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await contactService.getCountsByStatus(
        req.auth!.organizationId,
        req.query.contactType as string
      );
      sendSuccess(res, Object.fromEntries(counts));
    } catch (error) {
      next(error);
    }
  }
);

// ============ Contact Groups ============
// NOTE: These routes MUST come before /:id routes to avoid matching 'groups' as an ID

// Get all contact groups
router.get(
  '/groups',
  requireCapability('view_contacts'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const groups = await contactGroupService.getAll(req.auth!.organizationId);
      sendSuccess(res, groups);
    } catch (error) {
      next(error);
    }
  }
);

// Create contact group
router.post(
  '/groups',
  requireCapability('create_contacts'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('color').optional().isString().trim(),
    body('contactIds').optional().isArray(),
    body('contactIds.*').optional().isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const group = await contactGroupService.create({
        organizationId: req.auth!.organizationId,
        name: req.body.name,
        description: req.body.description,
        color: req.body.color,
        contactIds: req.body.contactIds,
        createdBy: req.auth!.userId,
      });
      sendCreated(res, group);
    } catch (error) {
      next(error);
    }
  }
);

// Get single contact group
router.get(
  '/groups/:groupId',
  requireCapability('view_contacts'),
  validate([param('groupId').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const group = await contactGroupService.getById(req.params.groupId, req.auth!.organizationId);
      sendSuccess(res, group);
    } catch (error) {
      next(error);
    }
  }
);

// Update contact group
router.patch(
  '/groups/:groupId',
  requireCapability('edit_contacts'),
  validate([
    param('groupId').isMongoId(),
    body('name').optional().isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('color').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const group = await contactGroupService.update(
        req.params.groupId,
        req.auth!.organizationId,
        {
          name: req.body.name,
          description: req.body.description,
          color: req.body.color,
        }
      );
      sendSuccess(res, group);
    } catch (error) {
      next(error);
    }
  }
);

// Delete contact group
router.delete(
  '/groups/:groupId',
  requireCapability('delete_contacts'),
  validate([param('groupId').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await contactGroupService.delete(req.params.groupId, req.auth!.organizationId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// Get members of a contact group
router.get(
  '/groups/:groupId/members',
  requireCapability('view_contacts'),
  validate([
    param('groupId').isMongoId(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 500 }).toInt(),
    query('search').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;
      const result = await contactGroupService.getMembers(
        req.params.groupId,
        req.auth!.organizationId,
        {
          page,
          limit,
          search: req.query.search as string,
        }
      );
      sendSuccess(res, {
        contacts: result.contacts,
        meta: {
          total: result.total,
          page,
          limit,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Add contacts to group
router.post(
  '/groups/:groupId/members',
  requireCapability('edit_contacts'),
  validate([
    param('groupId').isMongoId(),
    body('contactIds').isArray({ min: 1 }),
    body('contactIds.*').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const group = await contactGroupService.addContacts(
        req.params.groupId,
        req.auth!.organizationId,
        req.body.contactIds
      );
      sendSuccess(res, group);
    } catch (error) {
      next(error);
    }
  }
);

// Remove contacts from group
router.delete(
  '/groups/:groupId/members',
  requireCapability('edit_contacts'),
  validate([
    param('groupId').isMongoId(),
    body('contactIds').isArray({ min: 1 }),
    body('contactIds.*').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const group = await contactGroupService.removeContacts(
        req.params.groupId,
        req.auth!.organizationId,
        req.body.contactIds
      );
      sendSuccess(res, group);
    } catch (error) {
      next(error);
    }
  }
);

// Import contacts directly to a group
router.post(
  '/groups/:groupId/import',
  requireCapability('create_contacts'),
  validate([
    param('groupId').isMongoId(),
    body('contacts').isArray({ min: 1 }),
    body('contacts.*.firstName').optional().isString().trim(),
    body('contacts.*.lastName').optional().isString().trim(),
    body('contacts.*.attributes').optional().isObject(),
    body('options').optional().isObject(),
    body('options.contactType').optional().isString().trim(),
    body('options.skipDuplicates').optional().isBoolean(),
    body('options.updateExisting').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { contacts, options = {} } = req.body;
      const groupId = req.params.groupId;

      // Verify the group exists
      await contactGroupService.getById(groupId, req.auth!.organizationId);

      // Create the import job with group ID in options
      const importJob = await ImportJobModel.create({
        organizationId: req.auth!.organizationId,
        createdBy: req.auth!.userId,
        type: 'contacts',
        status: 'pending',
        totalRecords: contacts.length,
        processedRecords: 0,
        successCount: 0,
        failureCount: 0,
        skippedCount: 0,
        importErrors: [],
        data: contacts,
        options: {
          contactType: options.contactType || 'contact',
          skipDuplicates: options.skipDuplicates || false,
          updateExisting: options.updateExisting || false,
          groupId: groupId,
        }
      });

      sendCreated(res, {
        id: importJob._id,
        status: importJob.status,
        totalRecords: importJob.totalRecords,
        message: `Import job created. ${contacts.length} contacts will be imported to the group.`
      });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Bulk Operations ============

// Bulk create contacts (small batches, synchronous)
router.post(
  '/bulk',
  requireCapability('create_contacts'),
  validate([
    body('contacts').isArray({ min: 1, max: 500 }),
    body('contacts.*.contactType').isString().trim().notEmpty(),
    body('contacts.*.attributes').isObject(),
    body('contacts.*.attributes.firstName').optional().isString().trim(),
    body('contacts.*.attributes.lastName').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const results = { created: 0, failed: 0, errors: [] as string[] };

      for (const contactData of req.body.contacts) {
        try {
          // Ensure firstName and lastName have fallback values
          const attrs = contactData.attributes || {};
          const firstName = attrs.firstName?.trim() || 'Unknown';
          const lastName = attrs.lastName?.trim() || 'Unknown';

          await contactService.create(
            {
              organizationId: req.auth!.organizationId,
              contactType: contactData.contactType,
              attributes: {
                ...attrs,
                firstName,
                lastName,
              },
            },
            req.auth!.userId
          );
          results.created++;
        } catch (error: any) {
          results.failed++;
          results.errors.push(error.message || 'Unknown error');
        }
      }

      sendCreated(res, results);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Background Import (large datasets) ============

// Create a background import job
router.post(
  '/import',
  requireCapability('create_contacts'),
  validate([
    body('contacts').isArray({ min: 1 }),
    body('contacts.*.firstName').optional().isString().trim(),
    body('contacts.*.lastName').optional().isString().trim(),
    body('contacts.*.attributes').optional().isObject(),
    body('options').optional().isObject(),
    body('options.contactType').optional().isString().trim(),
    body('options.skipDuplicates').optional().isBoolean(),
    body('options.updateExisting').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { contacts, options = {} } = req.body;

      // Create the import job
      const importJob = await ImportJobModel.create({
        organizationId: req.auth!.organizationId,
        createdBy: req.auth!.userId,
        type: 'contacts',
        status: 'pending',
        totalRecords: contacts.length,
        processedRecords: 0,
        successCount: 0,
        failureCount: 0,
        skippedCount: 0,
        importErrors: [],
        data: contacts,
        options: {
          contactType: options.contactType || 'contact',
          skipDuplicates: options.skipDuplicates || false,
          updateExisting: options.updateExisting || false
        }
      });

      sendCreated(res, {
        id: importJob._id,
        status: importJob.status,
        totalRecords: importJob.totalRecords,
        message: `Import job created. ${contacts.length} contacts will be processed in the background.`
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get import job status
router.get(
  '/import/:id',
  requireCapability('view_contacts'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const importJob = await ImportJobModel.findOne({
        _id: req.params.id,
        organizationId: req.auth!.organizationId
      });

      if (!importJob) {
        throw new NotFoundError('Import job not found');
      }

      sendSuccess(res, {
        id: importJob._id,
        status: importJob.status,
        totalRecords: importJob.totalRecords,
        processedRecords: importJob.processedRecords,
        successCount: importJob.successCount,
        failureCount: importJob.failureCount,
        skippedCount: importJob.skippedCount || 0,
        errors: importJob.importErrors,
        progress: Math.round((importJob.processedRecords / importJob.totalRecords) * 100),
        startedAt: importJob.startedAt,
        completedAt: importJob.completedAt,
        createdAt: importJob.createdAt
      });
    } catch (error) {
      next(error);
    }
  }
);

// List import jobs for organization
router.get(
  '/imports',
  requireCapability('view_contacts'),
  validate([
    query('status').optional().isString().isIn(['pending', 'processing', 'completed', 'failed']),
    query('limit').optional().isInt({ min: 1, max: 50 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const filter: any = { organizationId: req.auth!.organizationId };
      if (req.query.status) {
        filter.status = req.query.status;
      }

      const limit = (req.query.limit as unknown as number) || 20;

      const imports = await ImportJobModel.find(filter)
        .sort({ createdAt: -1 })
        .limit(limit)
        .select('-data'); // Exclude the large data array

      sendSuccess(res, imports);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Contact CRUD ============

// Create contact
router.post(
  '/',
  requireCapability('create_contacts'),
  validate([
    body('contactType').isString().trim().notEmpty(),
    body('status').optional().isString().trim(),
    body('attributes').isObject(),
    body('attributes.firstName').optional().isString().trim(),
    body('attributes.lastName').optional().isString().trim(),
    body('attributes.email').optional().isEmail().normalizeEmail(),
    body('attributes.phone').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const contact = await contactService.create(
        {
          organizationId: req.auth!.organizationId,
          contactType: req.body.contactType,
          status: req.body.status,
          attributes: req.body.attributes,
        },
        req.auth!.userId
      );
      sendCreated(res, contact);
    } catch (error) {
      next(error);
    }
  }
);

// Query contacts
router.get(
  '/',
  requireCapability('view_contacts'),
  validate([
    query('contactType').optional().isString().trim(),
    query('status').optional().isString().trim(),
    query('search').optional().isString().trim(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 500 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;
      const result = await contactService.query({
        organizationId: req.auth!.organizationId,
        contactType: req.query.contactType as string,
        status: req.query.status as string,
        search: req.query.search as string,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, {
        contacts: result.contacts,
        meta: {
          total: result.total,
          page,
          limit,
          totalPages: Math.ceil(result.total / limit),
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get contact by ID
router.get(
  '/:id',
  requireCapability('view_contacts'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const contact = await contactService.getById(req.params.id, req.auth!.organizationId);
      sendSuccess(res, contact);
    } catch (error) {
      next(error);
    }
  }
);

// Update contact
router.patch(
  '/:id',
  requireCapability('edit_contacts'),
  validate([
    param('id').isMongoId(),
    body('contactType').optional().isString().trim(),
    body('attributes').optional().isObject(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const contact = await contactService.update(
        req.params.id,
        req.auth!.organizationId,
        {
          contactType: req.body.contactType,
          attributes: req.body.attributes,
        },
        req.auth!.userId
      );
      sendSuccess(res, contact);
    } catch (error) {
      next(error);
    }
  }
);

// Change contact status (lifecycle transition)
router.patch(
  '/:id/status',
  requireCapability('edit_contacts'),
  validate([
    param('id').isMongoId(),
    body('status').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const contact = await contactService.changeStatus(
        req.params.id,
        req.auth!.organizationId,
        req.body.status,
        req.auth!.userId
      );
      sendSuccess(res, contact);
    } catch (error) {
      next(error);
    }
  }
);

// Delete contact
router.delete(
  '/:id',
  requireCapability('delete_contacts'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await contactService.delete(req.params.id, req.auth!.organizationId, req.auth!.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ============ Notes ============

// Add note to contact
router.post(
  '/:id/notes',
  requireCapability('edit_contacts'),
  validate([
    param('id').isMongoId(),
    body('content').isString().trim().notEmpty(),
    body('isInternal').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const note = await contactService.addNote({
        organizationId: req.auth!.organizationId,
        contactId: req.params.id,
        authorId: req.auth!.userId,
        content: req.body.content,
        isInternal: req.body.isInternal,
      });
      sendCreated(res, note);
    } catch (error) {
      next(error);
    }
  }
);

// Get notes for contact
router.get(
  '/:id/notes',
  requireCapability('view_contacts'),
  validate([
    param('id').isMongoId(),
    query('includeInternal').optional().isBoolean().toBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const includeInternal = req.query.includeInternal !== false;
      const notes = await contactService.getNotes(
        req.params.id,
        req.auth!.organizationId,
        includeInternal
      );
      sendSuccess(res, notes);
    } catch (error) {
      next(error);
    }
  }
);

// Delete note
router.delete(
  '/:contactId/notes/:noteId',
  requireCapability('edit_contacts'),
  validate([
    param('contactId').isMongoId(),
    param('noteId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await contactService.deleteNote(
        req.params.noteId,
        req.params.contactId,
        req.auth!.organizationId
      );
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ============ Relationships ============

// Create relationship
router.post(
  '/:id/relationships',
  requireCapability('edit_contacts'),
  validate([
    param('id').isMongoId(),
    body('toEntityType').isString().trim().notEmpty(),
    body('toEntityId').isMongoId(),
    body('relationshipType').isString().trim().notEmpty(),
    body('metadata').optional().isObject(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const relationship = await contactService.createRelationship(
        {
          organizationId: req.auth!.organizationId,
          fromEntityType: 'contact',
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

// Get relationships for contact
router.get(
  '/:id/relationships',
  requireCapability('view_contacts'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const relationships = await contactService.getRelationships(
        'contact',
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
  '/relationships/:relationshipId',
  requireCapability('edit_contacts'),
  validate([param('relationshipId').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await contactService.deleteRelationship(
        req.params.relationshipId,
        req.auth!.organizationId
      );
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

export default router;
