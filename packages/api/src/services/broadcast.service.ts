import { BroadcastCampaignModel, BroadcastCampaignDoc, AudienceFilter } from '../models/schemas/broadcastCampaign.schema';
import { BroadcastRecipientModel, BroadcastRecipientDoc } from '../models/schemas/broadcastRecipient.schema';
import { MessageTemplateModel } from '../models/schemas/messageTemplate.schema';
import { MessageModel } from '../models/schemas/message.schema';
import { ContactModel, ContactDocument } from '../models/schemas/contact.schema';
import { UsageCountersModel } from '../models/schemas/usageCounters.schema';
import { NotFoundError, ValidationError, LimitExceededError } from '../utils/errors';
import { auditService } from './audit.service';
import { USAGE_LIMITS } from '@standard/shared';
import type { PaginationParams } from '@standard/shared';

// ============ Interfaces ============

interface CreateCampaignInput {
  organizationId: string;
  name: string;
  description?: string;
  templateId?: string; // Optional - can use inline body instead
  body?: string; // Inline HTML content
  subject?: string;
  audienceFilters: AudienceFilter[];
  createdBy: string;
}

interface UpdateCampaignInput {
  name?: string;
  description?: string;
  templateId?: string;
  body?: string;
  subject?: string;
  audienceFilters?: AudienceFilter[];
}

interface CampaignQuery extends PaginationParams {
  organizationId: string;
  status?: string;
}

class BroadcastService {
  // ============ Audience Filtering ============

  private buildAudienceQuery(organizationId: string, filters: AudienceFilter[]): any {
    const query: any = {
      organizationId,
      'attributes.email': { $exists: true, $nin: [null, ''] },
    };

    for (const filter of filters) {
      const fieldPath = filter.field.startsWith('attributes.')
        ? filter.field
        : filter.field === 'contactType' || filter.field === 'lifecycleStatus' || filter.field === 'tags'
        ? filter.field
        : `attributes.${filter.field}`;

      switch (filter.operator) {
        case 'equals':
          query[fieldPath] = filter.value;
          break;
        case 'not_equals':
          query[fieldPath] = { $ne: filter.value };
          break;
        case 'contains':
          query[fieldPath] = { $regex: filter.value, $options: 'i' };
          break;
        case 'not_contains':
          query[fieldPath] = { $not: { $regex: filter.value, $options: 'i' } };
          break;
        case 'in':
          query[fieldPath] = { $in: filter.value };
          break;
        case 'not_in':
          query[fieldPath] = { $nin: filter.value };
          break;
        case 'exists':
          query[fieldPath] = { $exists: true, $ne: null };
          break;
        case 'not_exists':
          query[fieldPath] = { $exists: false };
          break;
        case 'greater_than':
          query[fieldPath] = { $gt: filter.value };
          break;
        case 'less_than':
          query[fieldPath] = { $lt: filter.value };
          break;
      }
    }

    return query;
  }

  async previewAudience(
    organizationId: string,
    filters: AudienceFilter[],
    limit: number = 10
  ): Promise<{ count: number; sample: ContactDocument[] }> {
    const query = this.buildAudienceQuery(organizationId, filters);

    const [count, sample] = await Promise.all([
      ContactModel.countDocuments(query),
      ContactModel.find(query)
        .select('attributes.firstName attributes.lastName attributes.email contactType')
        .limit(limit)
        .exec(),
    ]);

    return { count, sample };
  }

  // ============ Campaign CRUD ============

  async createCampaign(input: CreateCampaignInput, actorId: string): Promise<BroadcastCampaignDoc> {
    // Validate: either templateId or inline body must be provided
    if (!input.templateId && !input.body) {
      throw new ValidationError('Either a template or inline body content is required');
    }

    // If using a template, verify it exists
    if (input.templateId) {
      const template = await MessageTemplateModel.findOne({
        _id: input.templateId,
        organizationId: input.organizationId,
        channel: 'email',
        isActive: true,
      });
      if (!template) throw new NotFoundError('Email template');
    }

    // Get audience preview count
    const { count } = await this.previewAudience(input.organizationId, input.audienceFilters);

    const campaignData: any = {
      organizationId: input.organizationId,
      name: input.name,
      description: input.description,
      channel: 'email',
      subject: input.subject,
      audienceFilters: input.audienceFilters,
      audiencePreviewCount: count,
      status: 'draft',
      createdBy: input.createdBy,
    };

    // Set content source: template or inline body
    if (input.templateId) {
      campaignData.templateId = input.templateId;
    } else {
      campaignData.body = input.body;
    }

    const campaign = await BroadcastCampaignModel.create(campaignData);

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'broadcast_campaign.create',
      entityType: 'broadcast_campaign',
      entityId: campaign._id.toString(),
      metadata: { name: input.name, audienceCount: count },
    });

    return campaign;
  }

  async getCampaigns(query: CampaignQuery): Promise<{ campaigns: BroadcastCampaignDoc[]; total: number }> {
    const {
      organizationId,
      status,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };
    if (status) filter.status = status;

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [campaigns, total] = await Promise.all([
      BroadcastCampaignModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('templateId', 'name')
        .populate('createdBy', 'firstName lastName')
        .exec(),
      BroadcastCampaignModel.countDocuments(filter),
    ]);

    return { campaigns, total };
  }

  async getCampaignById(id: string, organizationId: string): Promise<BroadcastCampaignDoc> {
    const campaign = await BroadcastCampaignModel.findOne({ _id: id, organizationId })
      .populate('templateId', 'name subject body')
      .populate('createdBy', 'firstName lastName');
    if (!campaign) throw new NotFoundError('Broadcast campaign');
    return campaign;
  }

  async updateCampaign(
    id: string,
    organizationId: string,
    input: UpdateCampaignInput,
    actorId: string
  ): Promise<BroadcastCampaignDoc> {
    const campaign = await BroadcastCampaignModel.findOne({ _id: id, organizationId });
    if (!campaign) throw new NotFoundError('Broadcast campaign');

    if (campaign.status !== 'draft') {
      throw new ValidationError('Only draft campaigns can be edited');
    }

    if (input.templateId) {
      const template = await MessageTemplateModel.findOne({
        _id: input.templateId,
        organizationId,
        channel: 'email',
        isActive: true,
      });
      if (!template) throw new NotFoundError('Email template');
      campaign.templateId = input.templateId as any;
    }

    if (input.name !== undefined) campaign.name = input.name;
    if (input.description !== undefined) campaign.description = input.description;
    if (input.subject !== undefined) campaign.subject = input.subject;
    if (input.body !== undefined) campaign.body = input.body;
    if (input.audienceFilters !== undefined) {
      campaign.audienceFilters = input.audienceFilters;
      const { count } = await this.previewAudience(organizationId, input.audienceFilters);
      campaign.audiencePreviewCount = count;
    }

    await campaign.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'broadcast_campaign.update',
      entityType: 'broadcast_campaign',
      entityId: id,
      metadata: { changes: input },
    });

    return campaign;
  }

  async deleteCampaign(id: string, organizationId: string, actorId: string): Promise<void> {
    const campaign = await BroadcastCampaignModel.findOne({ _id: id, organizationId });
    if (!campaign) throw new NotFoundError('Broadcast campaign');

    if (!['draft', 'cancelled'].includes(campaign.status)) {
      throw new ValidationError('Only draft or cancelled campaigns can be deleted');
    }

    // Delete recipients
    await BroadcastRecipientModel.deleteMany({ campaignId: id });
    await BroadcastCampaignModel.deleteOne({ _id: id });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'broadcast_campaign.delete',
      entityType: 'broadcast_campaign',
      entityId: id,
      metadata: {},
    });
  }

  // ============ Campaign Scheduling & Execution ============

  async scheduleCampaign(
    id: string,
    organizationId: string,
    scheduledFor: Date,
    actorId: string
  ): Promise<BroadcastCampaignDoc> {
    const campaign = await BroadcastCampaignModel.findOne({ _id: id, organizationId });
    if (!campaign) throw new NotFoundError('Broadcast campaign');

    if (campaign.status !== 'draft') {
      throw new ValidationError('Only draft campaigns can be scheduled');
    }

    if (scheduledFor <= new Date()) {
      throw new ValidationError('Scheduled time must be in the future');
    }

    // Check usage limits
    const counters = await UsageCountersModel.findOne({ organizationId });
    const currentUsage = counters?.emailsSentThisMonth || 0;
    const audienceCount = campaign.audiencePreviewCount || 0;

    if (currentUsage + audienceCount > USAGE_LIMITS.maxEmailsPerMonth) {
      throw new LimitExceededError(
        `This campaign would exceed your monthly email limit (${audienceCount} emails, ${USAGE_LIMITS.maxEmailsPerMonth - currentUsage} remaining)`
      );
    }

    campaign.status = 'scheduled';
    campaign.scheduledFor = scheduledFor;
    await campaign.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'broadcast_campaign.schedule',
      entityType: 'broadcast_campaign',
      entityId: id,
      metadata: { scheduledFor },
    });

    return campaign;
  }

  async sendCampaignNow(
    id: string,
    organizationId: string,
    actorId: string,
    actorType: 'user' | 'system' = 'user'
  ): Promise<BroadcastCampaignDoc> {
    const campaign = await BroadcastCampaignModel.findOne({ _id: id, organizationId })
      .populate('templateId');
    if (!campaign) throw new NotFoundError('Broadcast campaign');

    if (!['draft', 'scheduled'].includes(campaign.status)) {
      throw new ValidationError('Only draft or scheduled campaigns can be sent');
    }

    // Check usage limits
    const counters = await UsageCountersModel.findOne({ organizationId });
    const currentUsage = counters?.emailsSentThisMonth || 0;

    // Get audience
    const query = this.buildAudienceQuery(organizationId, campaign.audienceFilters);
    const contacts = await ContactModel.find(query).select(
      'attributes.email attributes.firstName attributes.lastName'
    );

    if (contacts.length === 0) {
      throw new ValidationError('No contacts match the audience criteria');
    }

    if (currentUsage + contacts.length > USAGE_LIMITS.maxEmailsPerMonth) {
      throw new LimitExceededError(
        `This campaign would exceed your monthly email limit (${contacts.length} emails, ${USAGE_LIMITS.maxEmailsPerMonth - currentUsage} remaining)`
      );
    }

    // Update campaign status
    campaign.status = 'sending';
    campaign.startedAt = new Date();
    campaign.recipientCount = contacts.length;
    await campaign.save();

    // Create recipient records
    const recipientDocs = contacts.map((contact) => ({
      organizationId,
      campaignId: campaign._id,
      contactId: contact._id,
      email: contact.attributes.email,
      firstName: contact.attributes.firstName,
      lastName: contact.attributes.lastName,
      status: 'pending',
    }));

    await BroadcastRecipientModel.insertMany(recipientDocs, { ordered: false });

    // In production, this would queue emails for sending via BullMQ
    // For now, we mark the campaign as sent and update recipients

    // Simulate sending (in real implementation, this would be a background job)
    const template = campaign.templateId as any;
    const sentAt = new Date();

    await BroadcastRecipientModel.updateMany(
      { campaignId: campaign._id },
      { $set: { status: 'sent', sentAt } }
    );

    // Update campaign stats
    campaign.status = 'sent';
    campaign.completedAt = sentAt;
    campaign.sentCount = contacts.length;
    await campaign.save();

    // Update usage counters
    await UsageCountersModel.updateOne(
      { organizationId },
      { $inc: { emailsSentThisMonth: contacts.length } },
      { upsert: true }
    );

    await auditService.log({
      organizationId,
      actorId,
      actorType,
      action: 'broadcast_campaign.send',
      entityType: 'broadcast_campaign',
      entityId: id,
      metadata: { recipientCount: contacts.length },
    });

    return campaign;
  }

  async cancelCampaign(id: string, organizationId: string, actorId: string): Promise<BroadcastCampaignDoc> {
    const campaign = await BroadcastCampaignModel.findOne({ _id: id, organizationId });
    if (!campaign) throw new NotFoundError('Broadcast campaign');

    if (!['scheduled', 'sending'].includes(campaign.status)) {
      throw new ValidationError('Only scheduled or sending campaigns can be cancelled');
    }

    campaign.status = 'cancelled';
    await campaign.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'broadcast_campaign.cancel',
      entityType: 'broadcast_campaign',
      entityId: id,
      metadata: {},
    });

    return campaign;
  }

  // ============ Recipient Tracking ============

  async getRecipients(
    campaignId: string,
    organizationId: string,
    status?: string,
    page: number = 1,
    limit: number = 50
  ): Promise<{ recipients: BroadcastRecipientDoc[]; total: number }> {
    const filter: any = { organizationId, campaignId };
    if (status) filter.status = status;

    const [recipients, total] = await Promise.all([
      BroadcastRecipientModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('contactId', 'attributes.firstName attributes.lastName')
        .exec(),
      BroadcastRecipientModel.countDocuments(filter),
    ]);

    return { recipients, total };
  }

  // Called by webhooks
  async updateRecipientStatus(
    externalId: string,
    status: 'delivered' | 'opened' | 'clicked' | 'bounced' | 'failed',
    clickedLink?: string,
    failureReason?: string
  ): Promise<void> {
    const recipient = await BroadcastRecipientModel.findOne({ externalId });
    if (!recipient) return;

    const updateData: any = { status };
    const now = new Date();

    switch (status) {
      case 'delivered':
        updateData.deliveredAt = now;
        break;
      case 'opened':
        updateData.openedAt = recipient.openedAt || now;
        updateData.$inc = { openCount: 1 };
        break;
      case 'clicked':
        updateData.clickedAt = recipient.clickedAt || now;
        updateData.$inc = { clickCount: 1 };
        if (clickedLink) {
          updateData.$addToSet = { clickedLinks: clickedLink };
        }
        break;
      case 'bounced':
      case 'failed':
        updateData.failedAt = now;
        updateData.failureReason = failureReason;
        break;
    }

    await BroadcastRecipientModel.updateOne({ _id: recipient._id }, updateData);

    // Update campaign stats
    const campaignUpdate: any = {};
    campaignUpdate.$inc = {};
    campaignUpdate.$inc[`${status}Count`] = 1;

    await BroadcastCampaignModel.updateOne(
      { _id: recipient.campaignId },
      campaignUpdate
    );
  }

  /**
   * Update recipient by Postmark external message ID (webhook handler)
   */
  async updateRecipientByExternalId(
    externalId: string,
    update: {
      status?: 'delivered' | 'opened' | 'clicked' | 'bounced' | 'failed' | 'unsubscribed';
      deliveredAt?: Date;
      openedAt?: Date;
      clickedAt?: Date;
      failedAt?: Date;
      incrementOpenCount?: boolean;
      incrementClickCount?: boolean;
      clickedLink?: string;
    }
  ): Promise<void> {
    // First check message table for the externalId
    const message = await MessageModel.findOne({ externalId });
    if (!message?.broadcastCampaignId) {
      // Not a broadcast message, nothing to update
      return;
    }

    const recipient = await BroadcastRecipientModel.findOne({
      messageId: message._id,
    });
    if (!recipient) return;

    const updateOps: any = {};
    const setOps: any = {};
    const incOps: any = {};
    const addToSetOps: any = {};

    if (update.status) {
      setOps.status = update.status;
    }
    if (update.deliveredAt) {
      setOps.deliveredAt = update.deliveredAt;
    }
    if (update.openedAt && !recipient.openedAt) {
      setOps.openedAt = update.openedAt;
    }
    if (update.clickedAt && !recipient.clickedAt) {
      setOps.clickedAt = update.clickedAt;
    }
    if (update.failedAt) {
      setOps.failedAt = update.failedAt;
    }
    if (update.incrementOpenCount) {
      incOps.openCount = 1;
    }
    if (update.incrementClickCount) {
      incOps.clickCount = 1;
    }
    if (update.clickedLink) {
      addToSetOps.clickedLinks = update.clickedLink;
    }

    if (Object.keys(setOps).length > 0) {
      updateOps.$set = setOps;
    }
    if (Object.keys(incOps).length > 0) {
      updateOps.$inc = incOps;
    }
    if (Object.keys(addToSetOps).length > 0) {
      updateOps.$addToSet = addToSetOps;
    }

    if (Object.keys(updateOps).length === 0) return;

    await BroadcastRecipientModel.updateOne({ _id: recipient._id }, updateOps);

    // Update campaign stats if status changed
    if (update.status) {
      const countField = `${update.status}Count`;
      await BroadcastCampaignModel.updateOne(
        { _id: recipient.campaignId },
        { $inc: { [countField]: 1 } }
      );
    }
  }

  // ============ Stats ============

  async getCampaignStats(id: string, organizationId: string): Promise<{
    recipientCount: number;
    sentCount: number;
    deliveredCount: number;
    openedCount: number;
    clickedCount: number;
    failedCount: number;
    bouncedCount: number;
    openRate: number;
    clickRate: number;
    deliveryRate: number;
  }> {
    const campaign = await BroadcastCampaignModel.findOne({ _id: id, organizationId });
    if (!campaign) throw new NotFoundError('Broadcast campaign');

    const sentCount = campaign.sentCount || 0;
    const deliveredCount = campaign.deliveredCount || 0;
    const openedCount = campaign.openedCount || 0;
    const clickedCount = campaign.clickedCount || 0;

    return {
      recipientCount: campaign.recipientCount,
      sentCount,
      deliveredCount,
      openedCount,
      clickedCount,
      failedCount: campaign.failedCount,
      bouncedCount: campaign.bouncedCount,
      openRate: deliveredCount > 0 ? (openedCount / deliveredCount) * 100 : 0,
      clickRate: deliveredCount > 0 ? (clickedCount / deliveredCount) * 100 : 0,
      deliveryRate: sentCount > 0 ? (deliveredCount / sentCount) * 100 : 0,
    };
  }
}

export const broadcastService = new BroadcastService();
