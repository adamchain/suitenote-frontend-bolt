import { Router, Request, Response, NextFunction } from 'express';
import { salesService } from '../services/sales.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendError, sendCreated, sendSuccess } from '../utils/response';
import { HTTP_STATUS, ERROR_CODES } from '@standard/shared';

const router = Router();

// All routes require authentication (except public form submission)
router.use(authenticate);

// ============ Pipeline Stages ============

// Create stage
router.post(
  '/stages',
  requireCapability('manage_organization'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('order').isInt({ min: 0 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stage = await salesService.createStage(
        {
          organizationId: req.auth!.organizationId,
          name: req.body.name,
          order: req.body.order,
        },
        req.auth!.userId
      );
      sendCreated(res, stage);
    } catch (error: unknown) {
      const mongoErr = error as { name?: string; code?: number };
      if (mongoErr?.name === 'MongoServerError' && mongoErr?.code === 11000) {
        sendError(
          res,
          'A pipeline stage with this name already exists.',
          HTTP_STATUS.CONFLICT,
          ERROR_CODES.ALREADY_EXISTS
        );
        return;
      }
      next(error);
    }
  }
);

// Get all stages
router.get(
  '/stages',
  requireCapability('view_contacts'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stages = await salesService.getStages(req.auth!.organizationId);
      sendSuccess(res, stages);
    } catch (error) {
      next(error);
    }
  }
);

// Seed preset stages (skips existing) - MUST be before :id routes
router.post(
  '/stages/seed',
  requireCapability('manage_organization'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await salesService.seedPresetStages(
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendCreated(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Get stage by ID
router.get(
  '/stages/:id',
  requireCapability('view_contacts'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stage = await salesService.getStageById(req.params.id, req.auth!.organizationId);
      sendSuccess(res, stage);
    } catch (error) {
      next(error);
    }
  }
);

// Update stage
router.patch(
  '/stages/:id',
  requireCapability('manage_organization'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('order').optional().isInt({ min: 0 }),
    body('isActive').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stage = await salesService.updateStage(
        req.params.id,
        req.auth!.organizationId,
        {
          name: req.body.name,
          order: req.body.order,
          isActive: req.body.isActive,
        },
        req.auth!.userId
      );
      sendSuccess(res, stage);
    } catch (error) {
      next(error);
    }
  }
);

// Delete stage
router.delete(
  '/stages/:id',
  requireCapability('manage_organization'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await salesService.deleteStage(req.params.id, req.auth!.organizationId, req.auth!.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ============ Leads ============

// Create lead
router.post(
  '/leads',
  requireCapability('create_contacts'),
  validate([
    body('stageId').isMongoId(),
    body('source').optional().isString().trim(),
    body('sourceDetails').optional().isString().trim(),
    body('attributes').isObject(),
    body('assignedTo').optional().isMongoId(),
    body('dealValueOptionId').optional().isMongoId(),
    body('dealValue').optional().isNumeric(),
    body('dealValueFrequency').optional().isIn(['monthly', 'annual', 'one_time', 'custom']),
    body('isCustomDealValue').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const lead = await salesService.createLead(
        {
          organizationId: req.auth!.organizationId,
          stageId: req.body.stageId,
          source: req.body.source,
          sourceDetails: req.body.sourceDetails,
          attributes: req.body.attributes,
          assignedTo: req.body.assignedTo,
          dealValueOptionId: req.body.dealValueOptionId,
          dealValue: req.body.dealValue,
          dealValueFrequency: req.body.dealValueFrequency,
          isCustomDealValue: req.body.isCustomDealValue,
        },
        req.auth!.userId
      );
      sendCreated(res, lead);
    } catch (error) {
      next(error);
    }
  }
);

// Query leads
router.get(
  '/leads',
  requireCapability('view_contacts'),
  validate([
    query('stageId').optional().isMongoId(),
    query('assignedTo').optional().isMongoId(),
    query('source').optional().isString().trim(),
    query('search').optional().isString().trim(),
    query('includeConverted').optional().isBoolean().toBoolean(),
    query('includeLost').optional().isBoolean().toBoolean(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await salesService.queryLeads({
        organizationId: req.auth!.organizationId,
        stageId: req.query.stageId as string,
        assignedTo: req.query.assignedTo as string,
        source: req.query.source as string,
        search: req.query.search as string,
        includeConverted: req.query.includeConverted as unknown as boolean,
        includeLost: req.query.includeLost as unknown as boolean,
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

// Get lead by ID
router.get(
  '/leads/:id',
  requireCapability('view_contacts'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const lead = await salesService.getLeadById(req.params.id, req.auth!.organizationId);
      sendSuccess(res, lead);
    } catch (error) {
      next(error);
    }
  }
);

// Update lead
router.patch(
  '/leads/:id',
  requireCapability('edit_contacts'),
  validate([
    param('id').isMongoId(),
    body('stageId').optional().isMongoId(),
    body('attributes').optional().isObject(),
    body('assignedTo').optional().isMongoId(),
    body('qualificationScore').optional().isInt({ min: 0, max: 100 }),
    body('dealValue').optional().isNumeric(),
    body('dealValueFrequency').optional().isIn(['monthly', 'annual', 'one_time', 'custom']),
    body('isCustomDealValue').optional().isBoolean(),
    body('projectedUsers').optional().isInt({ min: 1 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const lead = await salesService.updateLead(
        req.params.id,
        req.auth!.organizationId,
        {
          stageId: req.body.stageId,
          attributes: req.body.attributes,
          assignedTo: req.body.assignedTo,
          qualificationScore: req.body.qualificationScore,
          dealValue: req.body.dealValue,
          dealValueFrequency: req.body.dealValueFrequency,
          isCustomDealValue: req.body.isCustomDealValue,
          projectedUsers: req.body.projectedUsers,
        },
        req.auth!.userId
      );
      sendSuccess(res, lead);
    } catch (error) {
      next(error);
    }
  }
);

// Move lead to stage
router.patch(
  '/leads/:id/stage',
  requireCapability('edit_contacts'),
  validate([
    param('id').isMongoId(),
    body('stageId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const lead = await salesService.moveLeadToStage(
        req.params.id,
        req.auth!.organizationId,
        req.body.stageId,
        req.auth!.userId
      );
      sendSuccess(res, lead);
    } catch (error) {
      next(error);
    }
  }
);

// Convert lead to contact (and optionally create deal)
router.post(
  '/leads/:id/convert',
  requireCapability('create_contacts'),
  validate([
    param('id').isMongoId(),
    body('contactType').isString().trim().notEmpty(),
    body('createDeal').optional().isObject(),
    body('createDeal.name').optional().isString().trim().notEmpty(),
    body('createDeal.dealType').optional().isString().trim().notEmpty(),
    body('createDeal.requestedAmount').optional().isNumeric(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await salesService.convertLead(
        req.params.id,
        req.auth!.organizationId,
        req.body.contactType,
        req.auth!.userId,
        req.body.createDeal
      );
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Mark lead as lost
router.post(
  '/leads/:id/lost',
  requireCapability('edit_contacts'),
  validate([
    param('id').isMongoId(),
    body('reason').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const lead = await salesService.markLeadAsLost(
        req.params.id,
        req.auth!.organizationId,
        req.body.reason,
        req.auth!.userId
      );
      sendSuccess(res, lead);
    } catch (error) {
      next(error);
    }
  }
);

// Delete lead
router.delete(
  '/leads/:id',
  requireCapability('delete_contacts'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await salesService.deleteLead(req.params.id, req.auth!.organizationId, req.auth!.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ============ Lead Notes ============

// Get lead notes
router.get(
  '/leads/:id/notes',
  requireCapability('view_contacts'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const notes = await salesService.getLeadNotes(req.params.id, req.auth!.organizationId);
      sendSuccess(res, notes);
    } catch (error) {
      next(error);
    }
  }
);

// Add lead note
router.post(
  '/leads/:id/notes',
  requireCapability('edit_contacts'),
  validate([
    param('id').isMongoId(),
    body('content').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const note = await salesService.addLeadNote(
        req.params.id,
        req.auth!.organizationId,
        req.body.content,
        req.auth!.userId
      );
      sendCreated(res, note);
    } catch (error) {
      next(error);
    }
  }
);

// Update lead note
router.patch(
  '/leads/:id/notes/:noteId',
  requireCapability('edit_contacts'),
  validate([
    param('id').isMongoId(),
    param('noteId').isMongoId(),
    body('content').optional().isString().trim(),
    body('isStarred').optional().isBoolean(),
    body('isCompleted').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const note = await salesService.updateLeadNote(
        req.params.id,
        req.params.noteId,
        req.auth!.organizationId,
        {
          content: req.body.content,
          isStarred: req.body.isStarred,
          isCompleted: req.body.isCompleted,
        },
        req.auth!.userId
      );
      sendSuccess(res, note);
    } catch (error) {
      next(error);
    }
  }
);

// Delete lead note
router.delete(
  '/leads/:id/notes/:noteId',
  requireCapability('edit_contacts'),
  validate([
    param('id').isMongoId(),
    param('noteId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await salesService.deleteLeadNote(
        req.params.id,
        req.params.noteId,
        req.auth!.organizationId,
        req.auth!.userId
      );
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ============ Intake Forms ============

// Create form
router.post(
  '/forms',
  requireCapability('manage_organization'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('fields').isArray(),
    body('defaultStageId').optional().isMongoId(),
    body('defaultAssignedTo').optional().isMongoId(),
    body('notifyUsers').optional().isArray(),
    body('notificationEmails').optional().isArray(),
    body('successMessage').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const form = await salesService.createForm(
        {
          organizationId: req.auth!.organizationId,
          name: req.body.name,
          description: req.body.description,
          fields: req.body.fields,
          defaultStageId: req.body.defaultStageId,
          defaultAssignedTo: req.body.defaultAssignedTo,
          notifyUsers: req.body.notifyUsers,
          notificationEmails: req.body.notificationEmails,
          successMessage: req.body.successMessage,
        },
        req.auth!.userId
      );
      sendCreated(res, form);
    } catch (error) {
      next(error);
    }
  }
);

// Get all forms
router.get(
  '/forms',
  requireCapability('view_contacts'),
  validate([query('activeOnly').optional().isBoolean().toBoolean()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const forms = await salesService.getForms(
        req.auth!.organizationId,
        req.query.activeOnly as unknown as boolean
      );
      sendSuccess(res, forms);
    } catch (error) {
      next(error);
    }
  }
);

// Get form by ID
router.get(
  '/forms/:id',
  requireCapability('view_contacts'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const form = await salesService.getFormById(req.params.id, req.auth!.organizationId);
      sendSuccess(res, form);
    } catch (error) {
      next(error);
    }
  }
);

// Update form
router.patch(
  '/forms/:id',
  requireCapability('manage_organization'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('fields').optional().isArray(),
    body('isActive').optional().isBoolean(),
    body('defaultStageId').optional().isMongoId(),
    body('defaultAssignedTo').optional().isMongoId(),
    body('notifyUsers').optional().isArray(),
    body('notificationEmails').optional().isArray(),
    body('successMessage').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const form = await salesService.updateForm(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, form);
    } catch (error) {
      next(error);
    }
  }
);

// Delete form
router.delete(
  '/forms/:id',
  requireCapability('manage_organization'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await salesService.deleteForm(req.params.id, req.auth!.organizationId, req.auth!.userId);
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

// ============ Intake Submissions ============

// Get submissions
router.get(
  '/submissions',
  requireCapability('view_contacts'),
  validate([
    query('formId').optional().isMongoId(),
    query('status').optional().isIn(['pending', 'processed', 'rejected']),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await salesService.getSubmissions(
        req.auth!.organizationId,
        req.query.formId as string,
        req.query.status as string,
        req.query.page as unknown as number,
        req.query.limit as unknown as number
      );
      sendSuccess(res, result);
    } catch (error) {
      next(error);
    }
  }
);

// Get submission by ID
router.get(
  '/submissions/:id',
  requireCapability('view_contacts'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const submission = await salesService.getSubmissionById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, submission);
    } catch (error) {
      next(error);
    }
  }
);

// Process submission (create lead)
router.post(
  '/submissions/:id/process',
  requireCapability('create_contacts'),
  validate([
    param('id').isMongoId(),
    body('stageId').isMongoId(),
    body('assignedTo').optional().isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const submission = await salesService.processSubmission(
        req.params.id,
        req.auth!.organizationId,
        req.body.stageId,
        req.body.assignedTo,
        req.auth!.userId
      );
      sendSuccess(res, submission);
    } catch (error) {
      next(error);
    }
  }
);

// Reject submission
router.post(
  '/submissions/:id/reject',
  requireCapability('edit_contacts'),
  validate([
    param('id').isMongoId(),
    body('reason').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const submission = await salesService.rejectSubmission(
        req.params.id,
        req.auth!.organizationId,
        req.body.reason,
        req.auth!.userId
      );
      sendSuccess(res, submission);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Stats ============

// Lead counts by stage
router.get(
  '/stats/leads-by-stage',
  requireCapability('view_contacts'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await salesService.getLeadCountsByStage(req.auth!.organizationId);
      sendSuccess(res, Object.fromEntries(counts));
    } catch (error) {
      next(error);
    }
  }
);

// Lead counts by source
router.get(
  '/stats/leads-by-source',
  requireCapability('view_contacts'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await salesService.getLeadCountsBySource(req.auth!.organizationId);
      sendSuccess(res, Object.fromEntries(counts));
    } catch (error) {
      next(error);
    }
  }
);

// Conversion stats
router.get(
  '/stats/conversions',
  requireCapability('view_contacts'),
  validate([
    query('startDate').optional().isISO8601().toDate(),
    query('endDate').optional().isISO8601().toDate(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await salesService.getConversionStats(
        req.auth!.organizationId,
        req.query.startDate as unknown as Date,
        req.query.endDate as unknown as Date
      );
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

// Pipeline value stats
router.get(
  '/stats/pipeline-value',
  requireCapability('view_contacts'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const stats = await salesService.getPipelineValueStats(req.auth!.organizationId);
      sendSuccess(res, stats);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Deal Value Options ============

// Create deal value option
router.post(
  '/value-options',
  requireCapability('manage_organization'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('value').isNumeric(),
    body('billingType').isIn(['monthly', 'annual', 'one_time', 'custom']),
    body('description').optional().isString().trim(),
    body('order').optional().isInt({ min: 0 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const option = await salesService.createDealValueOption(
        {
          organizationId: req.auth!.organizationId,
          name: req.body.name,
          value: req.body.value,
          billingType: req.body.billingType,
          description: req.body.description,
          order: req.body.order,
        },
        req.auth!.userId
      );
      sendCreated(res, option);
    } catch (error: unknown) {
      const mongoErr = error as { name?: string; code?: number };
      if (mongoErr?.name === 'MongoServerError' && mongoErr?.code === 11000) {
        sendError(
          res,
          'A deal value option with this name already exists.',
          HTTP_STATUS.CONFLICT,
          ERROR_CODES.ALREADY_EXISTS
        );
        return;
      }
      next(error);
    }
  }
);

// Get all deal value options
router.get(
  '/value-options',
  requireCapability('view_contacts'),
  validate([query('activeOnly').optional().isBoolean().toBoolean()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const options = await salesService.getDealValueOptions(
        req.auth!.organizationId,
        req.query.activeOnly as unknown as boolean ?? true
      );
      sendSuccess(res, options);
    } catch (error) {
      next(error);
    }
  }
);

// Get deal value option by ID
router.get(
  '/value-options/:id',
  requireCapability('view_contacts'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const option = await salesService.getDealValueOptionById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, option);
    } catch (error) {
      next(error);
    }
  }
);

// Update deal value option
router.patch(
  '/value-options/:id',
  requireCapability('manage_organization'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('value').optional().isNumeric(),
    body('billingType').optional().isIn(['monthly', 'annual', 'one_time', 'custom']),
    body('description').optional().isString().trim(),
    body('isActive').optional().isBoolean(),
    body('order').optional().isInt({ min: 0 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const option = await salesService.updateDealValueOption(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, option);
    } catch (error) {
      next(error);
    }
  }
);

// Delete deal value option
router.delete(
  '/value-options/:id',
  requireCapability('manage_organization'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await salesService.deleteDealValueOption(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      res.status(204).send();
    } catch (error) {
      next(error);
    }
  }
);

export default router;
