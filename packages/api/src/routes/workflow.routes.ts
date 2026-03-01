import { Router, Request, Response, NextFunction } from 'express';
import { workflowService } from '../services/workflow.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated } from '../utils/response';

const router = Router();

// All supported workflow trigger types
const WORKFLOW_TRIGGER_TYPES = [
  'manual',
  'scheduled',
  'contact_state_change',
  'contact_created',
  'contact_updated',
  'intake_completed',
  'form_submitted',
  'task_created',
  'task_completed',
  'task_overdue',
  'lead_created',
  'invoice_created',
  'invoice_paid',
  'invoice_overdue',
  'document_uploaded',
  'document_signed',
  'event_created',
  'event_completed',
  'meeting_created',
  'meeting_completed',
  'deal_stage_change',
  'deal_won',
  'deal_lost',
  'custom_field_change',
  'webhook',
];

// All routes require authentication
router.use(authenticate);

// ============ Templates ============

// Create template
router.post(
  '/templates',
  requireCapability('manage_workflows'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('description').optional().isString().trim(),
    body('trigger').isObject(),
    body('trigger.type').isIn(WORKFLOW_TRIGGER_TYPES),
    body('trigger.config').optional().isObject(),
    body('allowedSubjectTypes').isArray({ min: 1 }),
    body('steps').isArray(),
    body('steps.*.id').isString().trim().notEmpty(),
    body('steps.*.name').isString().trim().notEmpty(),
    body('steps.*.type').isIn([
      'create_task',
      'require_document',
      'update_contact_state',
      'schedule_event',
      'send_message',
      'send_document_for_signature',
      'create_and_send_invoice',
      'create_and_send_quote',
      'assign_owner',
      'wait',
      'conditional',
      'invite_to_portal',
      'update_custom_field',
      'add_tag',
      'remove_tag',
      'create_note',
      'webhook',
      'update_deal_stage',
      'create_deal',
      'send_sms',
      'create_calendar_event',
      'delay_until',
      'split_test',
      'go_to_step',
    ]),
    body('steps.*.config').isObject(),
    body('steps.*.order').isInt({ min: 0 }),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await workflowService.createTemplate(
        {
          organizationId: req.auth!.organizationId,
          name: req.body.name,
          description: req.body.description,
          trigger: req.body.trigger,
          allowedSubjectTypes: req.body.allowedSubjectTypes,
          steps: req.body.steps,
        },
        req.auth!.userId
      );
      sendCreated(res, template);
    } catch (error) {
      next(error);
    }
  }
);

// Get all templates
router.get(
  '/templates',
  requireCapability('view_workflows'),
  validate([query('activeOnly').optional().isBoolean().toBoolean()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const templates = await workflowService.getTemplates(
        req.auth!.organizationId,
        req.query.activeOnly as unknown as boolean
      );
      sendSuccess(res, {
        templates,
        meta: {
          total: templates.length,
          page: 1,
          limit: templates.length,
          totalPages: 1,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get template by ID
router.get(
  '/templates/:id',
  requireCapability('view_workflows'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await workflowService.getTemplateById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, template);
    } catch (error) {
      next(error);
    }
  }
);

// Get templates by trigger type
router.get(
  '/templates/by-trigger/:triggerType',
  requireCapability('view_workflows'),
  validate([
    param('triggerType').isIn(WORKFLOW_TRIGGER_TYPES),
    query('subjectType').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const templates = await workflowService.getTemplatesByTrigger(
        req.auth!.organizationId,
        req.params.triggerType,
        req.query.subjectType as string
      );
      sendSuccess(res, templates);
    } catch (error) {
      next(error);
    }
  }
);

// Update template
router.patch(
  '/templates/:id',
  requireCapability('manage_workflows'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('description').optional().isString().trim(),
    body('trigger').optional().isObject(),
    body('allowedSubjectTypes').optional().isArray(),
    body('steps').optional().isArray(),
    body('isActive').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await workflowService.updateTemplate(
        req.params.id,
        req.auth!.organizationId,
        req.body,
        req.auth!.userId
      );
      sendSuccess(res, template);
    } catch (error) {
      next(error);
    }
  }
);

// Archive template (set isActive to false)
router.patch(
  '/templates/:id/archive',
  requireCapability('manage_workflows'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await workflowService.updateTemplate(
        req.params.id,
        req.auth!.organizationId,
        { isActive: false },
        req.auth!.userId
      );
      sendSuccess(res, template);
    } catch (error) {
      next(error);
    }
  }
);

// Activate template (set isActive to true)
router.patch(
  '/templates/:id/activate',
  requireCapability('manage_workflows'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await workflowService.updateTemplate(
        req.params.id,
        req.auth!.organizationId,
        { isActive: true },
        req.auth!.userId
      );
      sendSuccess(res, template);
    } catch (error) {
      next(error);
    }
  }
);

// Duplicate template
router.post(
  '/templates/:id/duplicate',
  requireCapability('manage_workflows'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await workflowService.duplicateTemplate(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendCreated(res, template);
    } catch (error) {
      next(error);
    }
  }
);

// Delete template
router.delete(
  '/templates/:id',
  requireCapability('manage_workflows'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await workflowService.deleteTemplate(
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

// ============ Instances ============

// Start workflow
router.post(
  '/instances',
  requireCapability('execute_workflow_steps'),
  validate([
    body('templateId').isMongoId(),
    body('subjectType').isString().trim().notEmpty(),
    body('subjectId').isMongoId(),
    body('ownerId').optional().isMongoId(),
    body('dueDate').optional().isISO8601().toDate(),
    body('metadata').optional().isObject(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const instance = await workflowService.startWorkflow(
        {
          organizationId: req.auth!.organizationId,
          templateId: req.body.templateId,
          subjectType: req.body.subjectType,
          subjectId: req.body.subjectId,
          ownerId: req.body.ownerId,
          dueDate: req.body.dueDate,
          metadata: req.body.metadata,
        },
        req.auth!.userId
      );
      sendCreated(res, instance);
    } catch (error) {
      next(error);
    }
  }
);

// Query instances
router.get(
  '/instances',
  requireCapability('view_workflows'),
  validate([
    query('templateId').optional().isMongoId(),
    query('subjectType').optional().isString().trim(),
    query('subjectId').optional().isMongoId(),
    query('status').optional().isIn(['active', 'completed', 'cancelled', 'paused', 'failed']),
    query('ownerId').optional().isMongoId(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const page = (req.query.page as unknown as number) || 1;
      const limit = (req.query.limit as unknown as number) || 20;
      const result = await workflowService.queryInstances({
        organizationId: req.auth!.organizationId,
        templateId: req.query.templateId as string,
        subjectType: req.query.subjectType as string,
        subjectId: req.query.subjectId as string,
        status: req.query.status as string,
        ownerId: req.query.ownerId as string,
        page,
        limit,
        sortBy: req.query.sortBy as string,
        sortOrder: req.query.sortOrder as 'asc' | 'desc',
      });
      sendSuccess(res, {
        instances: result.instances,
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

// Get instance by ID
router.get(
  '/instances/:id',
  requireCapability('view_workflows'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const instance = await workflowService.getInstanceById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, instance);
    } catch (error) {
      next(error);
    }
  }
);

// Get instances for subject
router.get(
  '/instances/for/:subjectType/:subjectId',
  requireCapability('view_workflows'),
  validate([
    param('subjectType').isString().trim().notEmpty(),
    param('subjectId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const instances = await workflowService.getInstancesForSubject(
        req.auth!.organizationId,
        req.params.subjectType,
        req.params.subjectId
      );
      sendSuccess(res, instances);
    } catch (error) {
      next(error);
    }
  }
);

// Complete step
router.post(
  '/instances/:id/steps/:stepId/complete',
  requireCapability('execute_workflow_steps'),
  validate([
    param('id').isMongoId(),
    param('stepId').isString().trim().notEmpty(),
    body('result').optional().isObject(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const instance = await workflowService.completeStep(
        req.params.id,
        req.auth!.organizationId,
        req.params.stepId,
        req.body.result,
        req.auth!.userId
      );
      sendSuccess(res, instance);
    } catch (error) {
      next(error);
    }
  }
);

// Skip step
router.post(
  '/instances/:id/steps/:stepId/skip',
  requireCapability('execute_workflow_steps'),
  validate([
    param('id').isMongoId(),
    param('stepId').isString().trim().notEmpty(),
    body('reason').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const instance = await workflowService.skipStep(
        req.params.id,
        req.auth!.organizationId,
        req.params.stepId,
        req.body.reason,
        req.auth!.userId
      );
      sendSuccess(res, instance);
    } catch (error) {
      next(error);
    }
  }
);

// Cancel workflow
router.post(
  '/instances/:id/cancel',
  requireCapability('execute_workflow_steps'),
  validate([
    param('id').isMongoId(),
    body('reason').isString().trim().notEmpty(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const instance = await workflowService.cancelWorkflow(
        req.params.id,
        req.auth!.organizationId,
        req.body.reason,
        req.auth!.userId
      );
      sendSuccess(res, instance);
    } catch (error) {
      next(error);
    }
  }
);

// Pause workflow
router.post(
  '/instances/:id/pause',
  requireCapability('execute_workflow_steps'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const instance = await workflowService.pauseWorkflow(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, instance);
    } catch (error) {
      next(error);
    }
  }
);

// Resume workflow
router.post(
  '/instances/:id/resume',
  requireCapability('execute_workflow_steps'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const instance = await workflowService.resumeWorkflow(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendSuccess(res, instance);
    } catch (error) {
      next(error);
    }
  }
);

// Reassign workflow
router.post(
  '/instances/:id/reassign',
  requireCapability('execute_workflow_steps'),
  validate([
    param('id').isMongoId(),
    body('ownerId').isMongoId(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const instance = await workflowService.reassignWorkflow(
        req.params.id,
        req.auth!.organizationId,
        req.body.ownerId,
        req.auth!.userId
      );
      sendSuccess(res, instance);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Stats ============

// Instances by status
router.get(
  '/stats/instances-by-status',
  requireCapability('view_workflows'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await workflowService.getInstanceCountsByStatus(req.auth!.organizationId);
      sendSuccess(res, Object.fromEntries(counts));
    } catch (error) {
      next(error);
    }
  }
);

// Instances by template
router.get(
  '/stats/instances-by-template',
  requireCapability('view_workflows'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await workflowService.getInstanceCountsByTemplate(req.auth!.organizationId);
      sendSuccess(res, Object.fromEntries(counts));
    } catch (error) {
      next(error);
    }
  }
);

// Average completion time
router.get(
  '/stats/avg-completion-time',
  requireCapability('view_workflows'),
  validate([query('templateId').optional().isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const avgTime = await workflowService.getAverageCompletionTime(
        req.auth!.organizationId,
        req.query.templateId as string
      );
      sendSuccess(res, { averageCompletionTimeMs: avgTime });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
