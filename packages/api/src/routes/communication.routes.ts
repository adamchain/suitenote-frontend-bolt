import { Router, Request, Response, NextFunction } from 'express';
import { communicationService } from '../services/communication.service';
import { emailService } from '../services/email.service';
import { authenticate, requireCapability } from '../middleware/auth';
import { validate } from '../middleware/validate';
import { body, param, query } from 'express-validator';
import { sendSuccess, sendCreated, sendNoContent } from '../utils/response';

const router = Router();

// All routes require authentication
router.use(authenticate);

// ============ Test Email (Postmark) ============

router.post(
  '/test-email',
  requireCapability('send_messages'),
  validate([
    body('to').isEmail().withMessage('Valid email required'),
    body('subject').optional().isString().trim(),
    body('htmlBody').optional().isString().trim(),
    body('textBody').optional().isString().trim(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const { to, subject = 'Hello from Postmark', htmlBody, textBody } = req.body;
      const result = await emailService.sendEmail({
        to,
        subject,
        htmlBody: htmlBody ?? '<strong>Hello</strong> dear Postmark user.',
        textBody: textBody ?? 'Hello from Postmark!',
        messageStream: 'outbound',
      });
      res.status(200).json({ success: true, messageId: result.messageId });
    } catch (error) {
      next(error);
    }
  }
);

// ============ Templates ============

router.post(
  '/templates',
  requireCapability('manage_organization'),
  validate([
    body('name').isString().trim().notEmpty(),
    body('channel').isIn(['email', 'sms', 'in_app']),
    body('subject').optional().isString().trim(),
    body('body').isString().notEmpty(),
    body('variables').optional().isArray(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await communicationService.createTemplate(
        { organizationId: req.auth!.organizationId, ...req.body },
        req.auth!.userId
      );
      sendCreated(res, template);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/templates',
  requireCapability('view_messages'),
  validate([
    query('channel').optional().isIn(['email', 'sms', 'in_app']),
    query('activeOnly').optional().isBoolean().toBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const templates = await communicationService.getTemplates(
        req.auth!.organizationId,
        req.query.channel as any,
        req.query.activeOnly as unknown as boolean
      );
      sendSuccess(res, templates);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/templates/:id',
  requireCapability('view_messages'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await communicationService.getTemplateById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, template);
    } catch (error) {
      next(error);
    }
  }
);

router.patch(
  '/templates/:id',
  requireCapability('manage_organization'),
  validate([
    param('id').isMongoId(),
    body('name').optional().isString().trim(),
    body('subject').optional().isString().trim(),
    body('body').optional().isString(),
    body('isActive').optional().isBoolean(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const template = await communicationService.updateTemplate(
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

router.delete(
  '/templates/:id',
  requireCapability('manage_organization'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      await communicationService.deleteTemplate(
        req.params.id,
        req.auth!.organizationId,
        req.auth!.userId
      );
      sendNoContent(res);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Messages ============

router.post(
  '/messages',
  requireCapability('send_messages'),
  validate([
    body('channel').isIn(['email', 'sms', 'in_app']),
    body('recipientType').isIn(['contact', 'user', 'external']),
    body('contactId').optional().isMongoId(),
    body('userId').optional().isMongoId(),
    body('externalEmail').optional().isEmail(),
    body('externalPhone').optional().isString().trim(),
    body('templateId').optional().isMongoId(),
    body('subject').optional().isString().trim(),
    body('body').optional().isString(),
    body('templateVariables').optional().isObject(),
    body('workflowInstanceId').optional().isMongoId(),
    body('workflowStepId').optional().isString().trim(),
    body('eventId').optional().isMongoId(),
    body('isAutomated').optional().isBoolean(),
    body('metadata').optional().isObject(),
    body('replyTo').optional().isEmail(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const message = await communicationService.sendMessage(
        {
          organizationId: req.auth!.organizationId,
          sentBy: req.auth!.userId,
          ...req.body,
        },
        req.auth!.userId
      );
      sendCreated(res, message);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/messages',
  requireCapability('view_messages'),
  validate([
    query('channel').optional().isIn(['email', 'sms', 'in_app']),
    query('contactId').optional().isMongoId(),
    query('userId').optional().isMongoId(),
    query('status').optional().isIn(['pending', 'queued', 'sent', 'delivered', 'failed', 'bounced', 'read']),
    query('workflowInstanceId').optional().isMongoId(),
    query('eventId').optional().isMongoId(),
    query('broadcastCampaignId').optional().isMongoId(),
    query('isAutomated').optional().isBoolean().toBoolean(),
    query('page').optional().isInt({ min: 1 }).toInt(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
    query('sortBy').optional().isString().trim(),
    query('sortOrder').optional().isIn(['asc', 'desc']),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const result = await communicationService.queryMessages({
        organizationId: req.auth!.organizationId,
        channel: req.query.channel as any,
        contactId: req.query.contactId as string,
        userId: req.query.userId as string,
        status: req.query.status as any,
        workflowInstanceId: req.query.workflowInstanceId as string,
        eventId: req.query.eventId as string,
        broadcastCampaignId: req.query.broadcastCampaignId as string,
        isAutomated: req.query.isAutomated as unknown as boolean,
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

router.get(
  '/messages/for-contact/:contactId',
  requireCapability('view_messages'),
  validate([
    param('contactId').isMongoId(),
    query('limit').optional().isInt({ min: 1, max: 100 }).toInt(),
  ]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const messages = await communicationService.getMessagesForContact(
        req.auth!.organizationId,
        req.params.contactId,
        (req.query.limit as unknown as number) || 50
      );
      sendSuccess(res, messages);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/messages/for-workflow/:workflowInstanceId',
  requireCapability('view_messages'),
  validate([param('workflowInstanceId').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const messages = await communicationService.getMessagesForWorkflow(
        req.auth!.organizationId,
        req.params.workflowInstanceId
      );
      sendSuccess(res, messages);
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/messages/:id',
  requireCapability('view_messages'),
  validate([param('id').isMongoId()]),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const message = await communicationService.getMessageById(
        req.params.id,
        req.auth!.organizationId
      );
      sendSuccess(res, message);
    } catch (error) {
      next(error);
    }
  }
);

// ============ Stats ============

router.get(
  '/stats/by-channel',
  requireCapability('view_messages'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await communicationService.getMessageCountsByChannel(req.auth!.organizationId);
      sendSuccess(res, Object.fromEntries(counts));
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/stats/by-status',
  requireCapability('view_messages'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const counts = await communicationService.getMessageCountsByStatus(req.auth!.organizationId);
      sendSuccess(res, Object.fromEntries(counts));
    } catch (error) {
      next(error);
    }
  }
);

router.get(
  '/stats/usage',
  requireCapability('view_messages'),
  async (req: Request, res: Response, next: NextFunction): Promise<void> => {
    try {
      const usage = await communicationService.getUsageThisMonth(req.auth!.organizationId);
      sendSuccess(res, {
        ...usage,
        emailLimit: 5000,
        smsLimit: 500,
        emailPercentUsed: (usage.emails / 5000) * 100,
        smsPercentUsed: (usage.sms / 500) * 100,
      });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
