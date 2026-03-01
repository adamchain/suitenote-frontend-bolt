import { MessageTemplateModel, MessageTemplateDocument } from '../models/schemas/messageTemplate.schema';
import { MessageModel, MessageDocument } from '../models/schemas/message.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { UserModel } from '../models/schemas/user.schema';
import { UsageCountersModel } from '../models/schemas/usageCounters.schema';
import { NotFoundError, ValidationError, LimitExceededError } from '../utils/errors';
import { auditService } from './audit.service';
import { emailService } from './email.service';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { getPlanLimits } from '@standard/shared';
import type { MessageChannel, PaginationParams, MessageStatus, PlanId } from '@standard/shared';

// ============ Interfaces ============

interface CreateTemplateInput {
  organizationId: string;
  name: string;
  channel: MessageChannel;
  subject?: string;
  body: string;
  variables?: string[];
}

interface SendMessageInput {
  organizationId: string;
  channel: MessageChannel;
  recipientType: 'contact' | 'user' | 'external';
  contactId?: string;
  userId?: string;
  externalEmail?: string;
  externalPhone?: string;
  templateId?: string;
  subject?: string;
  body?: string;
  templateVariables?: Record<string, string>;
  workflowInstanceId?: string;
  workflowStepId?: string;
  eventId?: string;
  sentBy?: string;
  isAutomated?: boolean;
  metadata?: Record<string, unknown>;
  replyTo?: string;
}

interface MessageQuery extends PaginationParams {
  organizationId: string;
  channel?: MessageChannel;
  contactId?: string;
  userId?: string;
  status?: MessageStatus;
  workflowInstanceId?: string;
  eventId?: string;
  broadcastCampaignId?: string;
  isAutomated?: boolean;
}

class CommunicationService {
  // ============ Templates ============

  async createTemplate(input: CreateTemplateInput, actorId: string): Promise<MessageTemplateDocument> {
    // Extract variables from body
    const variableRegex = /\{\{(\w+)\}\}/g;
    const foundVariables: string[] = [];
    let match;
    while ((match = variableRegex.exec(input.body)) !== null) {
      if (!foundVariables.includes(match[1])) {
        foundVariables.push(match[1]);
      }
    }
    if (input.subject) {
      const subjectRegex = /\{\{(\w+)\}\}/g;
      while ((match = subjectRegex.exec(input.subject)) !== null) {
        if (!foundVariables.includes(match[1])) {
          foundVariables.push(match[1]);
        }
      }
    }

    const template = await MessageTemplateModel.create({
      organizationId: input.organizationId,
      name: input.name,
      channel: input.channel,
      subject: input.subject,
      body: input.body,
      variables: input.variables || foundVariables,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'message_template.create',
      entityType: 'message_template',
      entityId: template._id.toString(),
      metadata: { name: input.name, channel: input.channel },
    });

    return template;
  }

  async getTemplates(
    organizationId: string,
    channel?: MessageChannel,
    activeOnly: boolean = false
  ): Promise<MessageTemplateDocument[]> {
    const filter: any = { organizationId };
    if (channel) filter.channel = channel;
    if (activeOnly) filter.isActive = true;
    return MessageTemplateModel.find(filter).sort({ name: 1 }).exec();
  }

  async getTemplateById(id: string, organizationId: string): Promise<MessageTemplateDocument> {
    const template = await MessageTemplateModel.findOne({ _id: id, organizationId });
    if (!template) throw new NotFoundError('Message template');
    return template;
  }

  async updateTemplate(
    id: string,
    organizationId: string,
    input: Partial<CreateTemplateInput> & { isActive?: boolean },
    actorId: string
  ): Promise<MessageTemplateDocument> {
    const template = await MessageTemplateModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );
    if (!template) throw new NotFoundError('Message template');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'message_template.update',
      entityType: 'message_template',
      entityId: id,
      metadata: { changes: input },
    });

    return template;
  }

  async deleteTemplate(id: string, organizationId: string, actorId: string): Promise<void> {
    const result = await MessageTemplateModel.deleteOne({ _id: id, organizationId });
    if (result.deletedCount === 0) throw new NotFoundError('Message template');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'message_template.delete',
      entityType: 'message_template',
      entityId: id,
      metadata: {},
    });
  }

  // ============ Messages ============

  private renderTemplate(template: string, variables: Record<string, string>): string {
    let rendered = template;
    for (const [key, value] of Object.entries(variables)) {
      rendered = rendered.replace(new RegExp(`\\{\\{${key}\\}\\}`, 'g'), value);
    }
    return rendered;
  }

  async sendMessage(input: SendMessageInput, actorId: string): Promise<MessageDocument> {
    // Get organization to check plan-specific limits
    const org = await OrganizationModel.findById(input.organizationId).select('subscription').lean();
    const planId = org?.subscription?.planId as PlanId | undefined;
    const planLimits = getPlanLimits(planId);

    // Check usage limits for email/sms based on plan
    if (input.channel === 'email' || input.channel === 'sms') {
      const counters = await UsageCountersModel.findOne({ organizationId: input.organizationId });
      if (counters) {
        if (input.channel === 'email' && counters.emailsSentThisMonth >= planLimits.maxEmailsPerMonth) {
          throw new LimitExceededError(`Monthly email limit reached (${planLimits.maxEmailsPerMonth.toLocaleString()} max for your plan)`);
        }
        if (input.channel === 'sms' && counters.smsSentThisMonth >= planLimits.maxSmsPerMonth) {
          throw new LimitExceededError(`Monthly SMS limit reached (${planLimits.maxSmsPerMonth.toLocaleString()} max for your plan)`);
        }
      }
    }

    let subject = input.subject;
    let body = input.body || '';

    // If using template, render it
    if (input.templateId) {
      const template = await MessageTemplateModel.findOne({
        _id: input.templateId,
        organizationId: input.organizationId,
        isActive: true,
      });
      if (!template) throw new NotFoundError('Message template');

      const variables = input.templateVariables || {};

      // Get recipient info for default variables
      if (input.contactId) {
        const contact = await ContactModel.findOne({
          _id: input.contactId,
          organizationId: input.organizationId,
        });
        if (contact) {
          variables.firstName = variables.firstName || contact.attributes.firstName || '';
          variables.lastName = variables.lastName || contact.attributes.lastName || '';
          variables.email = variables.email || contact.attributes.email || '';
        }
      } else if (input.userId) {
        const user = await UserModel.findOne({
          _id: input.userId,
          organizationId: input.organizationId,
        });
        if (user) {
          variables.firstName = variables.firstName || user.firstName;
          variables.lastName = variables.lastName || user.lastName;
          variables.email = variables.email || user.email;
        }
      }

      subject = template.subject ? this.renderTemplate(template.subject, variables) : undefined;
      body = this.renderTemplate(template.body, variables);
    }

    if (!body) {
      throw new ValidationError('Message body is required');
    }

    // Validate recipient info based on channel
    if (input.recipientType === 'contact') {
      if (!input.contactId) throw new ValidationError('Contact ID required');
      const contact = await ContactModel.findOne({
        _id: input.contactId,
        organizationId: input.organizationId,
      });
      if (!contact) throw new NotFoundError('Contact');

      if (input.channel === 'email' && !contact.attributes.email) {
        throw new ValidationError('Contact has no email address');
      }
      if (input.channel === 'sms' && !contact.attributes.phone) {
        throw new ValidationError('Contact has no phone number');
      }
    } else if (input.recipientType === 'external') {
      if (input.channel === 'email' && !input.externalEmail) {
        throw new ValidationError('External email required');
      }
      if (input.channel === 'sms' && !input.externalPhone) {
        throw new ValidationError('External phone required');
      }
    }

    const message = await MessageModel.create({
      organizationId: input.organizationId,
      channel: input.channel,
      recipientType: input.recipientType,
      contactId: input.contactId,
      userId: input.userId,
      externalEmail: input.externalEmail,
      externalPhone: input.externalPhone,
      templateId: input.templateId,
      subject,
      body,
      status: 'pending',
      workflowInstanceId: input.workflowInstanceId,
      workflowStepId: input.workflowStepId,
      eventId: input.eventId,
      sentBy: input.sentBy || actorId,
      isAutomated: input.isAutomated || false,
      metadata: input.metadata,
    });

    // Send email via Postmark if channel is email
    if (input.channel === 'email') {
      let toEmail: string | undefined;
      if (input.recipientType === 'external' && input.externalEmail) {
        toEmail = input.externalEmail;
      } else if (input.recipientType === 'contact' && input.contactId) {
        const contact = await ContactModel.findOne({
          _id: input.contactId,
          organizationId: input.organizationId,
        });
        toEmail = contact?.attributes?.email;
      } else if (input.recipientType === 'user' && input.userId) {
        const user = await UserModel.findOne({
          _id: input.userId,
          organizationId: input.organizationId,
        });
        toEmail = user?.email;
      }
      if (toEmail) {
        try {
          const { messageId } = await emailService.sendEmail({
            to: toEmail,
            subject: subject || 'Message',
            htmlBody: body,
            textBody: body.replace(/<[^>]*>/g, ''),
            messageStream: 'outbound',
            replyTo: input.replyTo,
          });
          message.status = 'sent';
          message.sentAt = new Date();
          if (messageId) message.externalId = messageId;
        } catch (err) {
          message.status = 'failed';
          message.failedAt = new Date();
          message.failureReason = err instanceof Error ? err.message : 'Email send failed';
        }
      } else {
        message.status = 'queued';
      }
    } else {
      message.status = 'queued';
    }
    await message.save();

    // Update usage counters
    if (input.channel === 'email') {
      await UsageCountersModel.updateOne(
        { organizationId: input.organizationId },
        { $inc: { emailsSentThisMonth: 1 } },
        { upsert: true }
      );
    } else if (input.channel === 'sms') {
      await UsageCountersModel.updateOne(
        { organizationId: input.organizationId },
        { $inc: { smsSentThisMonth: 1 } },
        { upsert: true }
      );
    }

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'message.send',
      entityType: 'message',
      entityId: message._id.toString(),
      metadata: {
        channel: input.channel,
        recipientType: input.recipientType,
        contactId: input.contactId,
        isAutomated: input.isAutomated,
      },
    });

    // Send portal notification if message is to a contact
    if (input.contactId && message.status === 'sent') {
      this.notifyPortalUserOfNewMessage(input.organizationId, input.contactId, message, actorId);
    }

    return message;
  }

  // Notify portal user of new message (async, non-blocking)
  private async notifyPortalUserOfNewMessage(
    organizationId: string,
    contactId: string,
    message: MessageDocument,
    actorId: string
  ): Promise<void> {
    try {
      // Get sender name
      let senderName: string | undefined;
      const sender = await UserModel.findById(actorId);
      if (sender) {
        senderName = `${sender.firstName} ${sender.lastName}`.trim();
      }

      const { portalService } = await import('./portal.service');
      await portalService.notifyNewMessage(organizationId, contactId, {
        subject: message.subject || 'New message',
        senderName,
        id: message._id.toString(),
      });
    } catch (error) {
      console.error('[CommunicationService] Failed to notify portal user of message:', error);
    }
  }

  async getMessageById(id: string, organizationId: string): Promise<MessageDocument> {
    const message = await MessageModel.findOne({ _id: id, organizationId })
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email')
      .populate('userId', 'firstName lastName email')
      .populate('templateId', 'name')
      .populate('sentBy', 'firstName lastName');
    if (!message) throw new NotFoundError('Message');
    return message;
  }

  async queryMessages(query: MessageQuery): Promise<{ messages: MessageDocument[]; total: number }> {
    const {
      organizationId,
      channel,
      contactId,
      userId,
      status,
      workflowInstanceId,
      eventId,
      broadcastCampaignId,
      isAutomated,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };

    if (channel) filter.channel = channel;
    if (contactId) filter.contactId = contactId;
    if (userId) filter.userId = userId;
    if (status) filter.status = status;
    if (workflowInstanceId) filter.workflowInstanceId = workflowInstanceId;
    if (eventId) filter.eventId = eventId;
    if (broadcastCampaignId) filter.broadcastCampaignId = broadcastCampaignId;
    if (isAutomated !== undefined) filter.isAutomated = isAutomated;

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [messages, total] = await Promise.all([
      MessageModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('contactId', 'attributes.firstName attributes.lastName')
        .populate('userId', 'firstName lastName')
        .exec(),
      MessageModel.countDocuments(filter),
    ]);

    return { messages, total };
  }

  async getMessagesForContact(
    organizationId: string,
    contactId: string,
    limit: number = 50
  ): Promise<MessageDocument[]> {
    return MessageModel.find({ organizationId, contactId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('templateId', 'name')
      .populate('sentBy', 'firstName lastName')
      .exec();
  }

  async getMessagesForWorkflow(
    organizationId: string,
    workflowInstanceId: string
  ): Promise<MessageDocument[]> {
    return MessageModel.find({ organizationId, workflowInstanceId })
      .sort({ createdAt: -1 })
      .populate('contactId', 'attributes.firstName attributes.lastName')
      .exec();
  }

  // ============ Delivery Status Updates (called by webhooks) ============

  async updateMessageStatus(
    id: string,
    organizationId: string,
    status: MessageStatus,
    externalId?: string,
    failureReason?: string
  ): Promise<MessageDocument> {
    const message = await MessageModel.findOne({ _id: id, organizationId });
    if (!message) throw new NotFoundError('Message');

    message.status = status;
    if (externalId) message.externalId = externalId;

    switch (status) {
      case 'sent':
        message.sentAt = new Date();
        break;
      case 'delivered':
        message.deliveredAt = new Date();
        break;
      case 'read':
        message.readAt = new Date();
        break;
      case 'failed':
      case 'bounced':
        message.failedAt = new Date();
        message.failureReason = failureReason;
        break;
    }

    await message.save();
    return message;
  }

  async updateMessageStatusByExternalId(
    externalId: string,
    status: MessageStatus,
    failureReason?: string
  ): Promise<MessageDocument | null> {
    const message = await MessageModel.findOne({ externalId });
    if (!message) return null;

    message.status = status;

    switch (status) {
      case 'delivered':
        message.deliveredAt = new Date();
        break;
      case 'read':
        message.readAt = new Date();
        break;
      case 'failed':
      case 'bounced':
        message.failedAt = new Date();
        message.failureReason = failureReason;
        break;
    }

    await message.save();
    return message;
  }

  // ============ Stats ============

  async getMessageCountsByChannel(organizationId: string): Promise<Map<string, number>> {
    const results = await MessageModel.aggregate([
      { $match: { organizationId: organizationId } },
      { $group: { _id: '$channel', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    results.forEach((r) => countMap.set(r._id, r.count));
    return countMap;
  }

  async getMessageCountsByStatus(organizationId: string): Promise<Map<string, number>> {
    const results = await MessageModel.aggregate([
      { $match: { organizationId: organizationId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    results.forEach((r) => countMap.set(r._id, r.count));
    return countMap;
  }

  async getUsageThisMonth(organizationId: string): Promise<{ emails: number; sms: number }> {
    const counters = await UsageCountersModel.findOne({ organizationId });
    return {
      emails: counters?.emailsSentThisMonth || 0,
      sms: counters?.smsSentThisMonth || 0,
    };
  }

  // ============ Direct Email Sending (for workflows) ============

  /**
   * Send an email directly without creating a message record first.
   * Used by workflow automation for simpler email sending.
   */
  async sendEmail(options: {
    organizationId: string;
    to: string;
    subject: string;
    html: string;
    templateId?: string;
    metadata?: Record<string, unknown>;
  }): Promise<{ success: boolean; messageId?: string; error?: string }> {
    try {
      // Get organization to check plan-specific limits
      const org = await OrganizationModel.findById(options.organizationId).select('subscription').lean();
      const planId = org?.subscription?.planId as PlanId | undefined;
      const planLimits = getPlanLimits(planId);

      // Check email limits based on plan
      const counters = await UsageCountersModel.findOne({ organizationId: options.organizationId });
      if (counters && counters.emailsSentThisMonth >= planLimits.maxEmailsPerMonth) {
        return { success: false, error: `Monthly email limit exceeded (${planLimits.maxEmailsPerMonth.toLocaleString()} max for your plan)` };
      }

      // Send via email service
      const result = await emailService.sendEmail({
        to: options.to,
        subject: options.subject,
        htmlBody: options.html,
      });

      // Track usage
      await UsageCountersModel.findOneAndUpdate(
        { organizationId: options.organizationId },
        { $inc: { emailsSentThisMonth: 1 } },
        { upsert: true }
      );

      // Create message record for tracking
      await MessageModel.create({
        organizationId: options.organizationId,
        channel: 'email',
        recipientType: 'external',
        externalEmail: options.to,
        subject: options.subject,
        body: options.html,
        templateId: options.templateId,
        status: 'sent',
        sentAt: new Date(),
        externalId: result.messageId,
        isAutomated: true,
        metadata: options.metadata,
      });

      return { success: true, messageId: result.messageId };
    } catch (error) {
      console.error('[CommunicationService] sendEmail error:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Failed to send email',
      };
    }
  }
}

export const communicationService = new CommunicationService();
