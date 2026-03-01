import mongoose from 'mongoose';
import { PipelineStageModel, PipelineStageDocument } from '../models/schemas/pipelineStage.schema';
import { LeadModel, LeadDocument } from '../models/schemas/lead.schema';
import { LeadNoteModel, LeadNoteDocument } from '../models/schemas/leadNote.schema';
import { IntakeFormModel, IntakeFormDocument } from '../models/schemas/intakeForm.schema';
import { IntakeSubmissionModel, IntakeSubmissionDocument } from '../models/schemas/intakeSubmission.schema';
import { DealValueOptionModel, DealValueOptionDocument } from '../models/schemas/dealValueOption.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { ContactLifecycleConfigModel } from '../models/schemas/contactLifecycleConfig.schema';
import { DealModel } from '../models/schemas/deal.schema';
import { UserModel } from '../models/schemas/user.schema';
import { TaskModel } from '../models/schemas/task.schema';
import { NotFoundError, ValidationError, LimitExceededError } from '../utils/errors';
import { auditService } from './audit.service';
import { trashService } from './trash.service';
import { notificationService } from './notification.service';
import { workflowTriggerService } from './workflowTrigger.service';
import { emailService } from './email.service';
import { emailTemplate } from '../utils/emailTemplate';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { AUDIT_ACTIONS } from '@standard/shared';
import type { ContactAttributes, PaginationParams, LeadNote, DealValueBillingType } from '@standard/shared';

// ============ Pipeline Stage Interfaces ============

interface CreateStageInput {
  organizationId: string;
  name: string;
  order: number;
}

interface UpdateStageInput {
  name?: string;
  order?: number;
  isActive?: boolean;
}

// ============ Lead Interfaces ============

interface CreateLeadInput {
  organizationId: string;
  stageId: string;
  source?: string;
  sourceDetails?: string;
  attributes: ContactAttributes;
  assignedTo?: string;
  dealValueOptionId?: string;
  dealValue?: number;
  dealValueFrequency?: DealValueBillingType;
  isCustomDealValue?: boolean;
}

// ============ Deal Value Option Interfaces ============

interface CreateDealValueOptionInput {
  organizationId: string;
  name: string;
  value: number;
  billingType: DealValueBillingType;
  description?: string;
  order?: number;
}

interface UpdateDealValueOptionInput {
  name?: string;
  value?: number;
  billingType?: DealValueBillingType;
  description?: string;
  isActive?: boolean;
  order?: number;
}

interface UpdateLeadInput {
  stageId?: string;
  attributes?: Partial<ContactAttributes>;
  assignedTo?: string;
  qualificationScore?: number;
  dealValue?: number;
  dealValueFrequency?: DealValueBillingType;
  isCustomDealValue?: boolean;
  projectedUsers?: number;
}

interface LeadQuery extends PaginationParams {
  organizationId: string;
  stageId?: string;
  assignedTo?: string;
  source?: string;
  search?: string;
  includeConverted?: boolean;
  includeLost?: boolean;
}

// ============ Intake Form Interfaces ============

interface CreateFormInput {
  organizationId: string;
  name: string;
  description?: string;
  fields: any[];
  defaultStageId?: string;
  defaultAssignedTo?: string;
  notifyUsers?: string[];
  notificationEmails?: string[];
  successMessage?: string;
}

interface UpdateFormInput {
  name?: string;
  description?: string;
  fields?: any[];
  isActive?: boolean;
  defaultStageId?: string;
  defaultAssignedTo?: string;
  notifyUsers?: string[];
  notificationEmails?: string[];
  successMessage?: string;
}

// ============ Intake Submission Interfaces ============

interface SubmitFormInput {
  organizationId: string;
  formId: string;
  data: Record<string, unknown>;
  source?: {
    ip?: string;
    userAgent?: string;
    referrer?: string;
    utmSource?: string;
    utmMedium?: string;
    utmCampaign?: string;
  };
}

class SalesService {
  // ============ Pipeline Stages ============

  async createStage(input: CreateStageInput, actorId: string): Promise<PipelineStageDocument> {
    const stage = await PipelineStageModel.create({
      organizationId: input.organizationId,
      name: input.name,
      order: input.order,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'pipeline_stage.create',
      entityType: 'pipeline_stage',
      entityId: stage._id.toString(),
      metadata: { name: input.name },
    });

    return stage;
  }

  async getStages(organizationId: string): Promise<PipelineStageDocument[]> {
    return PipelineStageModel.find({ organizationId })
      .sort({ order: 1 })
      .exec();
  }

  async getStageById(id: string, organizationId: string): Promise<PipelineStageDocument> {
    const stage = await PipelineStageModel.findOne({ _id: id, organizationId });
    if (!stage) {
      throw new NotFoundError('Pipeline stage');
    }
    return stage;
  }

  async updateStage(
    id: string,
    organizationId: string,
    input: UpdateStageInput,
    actorId: string
  ): Promise<PipelineStageDocument> {
    const stage = await PipelineStageModel.findOne({ _id: id, organizationId });
    if (!stage) {
      throw new NotFoundError('Pipeline stage');
    }

    if (input.name !== undefined) stage.name = input.name;
    if (input.order !== undefined) stage.order = input.order;
    if (input.isActive !== undefined) stage.isActive = input.isActive;

    await stage.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'pipeline_stage.update',
      entityType: 'pipeline_stage',
      entityId: id,
      metadata: { changes: input },
    });

    return stage;
  }

  async deleteStage(id: string, organizationId: string, actorId: string): Promise<void> {
    // Check if any leads are in this stage
    const leadCount = await LeadModel.countDocuments({ organizationId, stageId: id });
    if (leadCount > 0) {
      throw new ValidationError(`Cannot delete stage with ${leadCount} leads. Move or delete leads first.`);
    }

    const result = await PipelineStageModel.deleteOne({ _id: id, organizationId });
    if (result.deletedCount === 0) {
      throw new NotFoundError('Pipeline stage');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'pipeline_stage.delete',
      entityType: 'pipeline_stage',
      entityId: id,
      metadata: {},
    });
  }

  // Common preset stages for sales pipelines
  static readonly PRESET_STAGES = [
    { name: 'New', order: 0 },
    { name: 'Contacted', order: 1 },
    { name: 'Qualified', order: 2 },
    { name: 'Proposal', order: 3 },
    { name: 'Negotiation', order: 4 },
    { name: 'Won', order: 5 },
    { name: 'Lost', order: 6 },
  ];

  async seedPresetStages(
    organizationId: string,
    actorId: string
  ): Promise<{ created: string[]; skipped: string[] }> {
    // Use string consistently - Mongoose will cast to ObjectId based on schema
    const existing = await PipelineStageModel.find({ organizationId }).select('name').lean();
    const existingNames = new Set(existing.map(s => s.name.toLowerCase()));

    const created: string[] = [];
    const skipped: string[] = [];

    for (const preset of SalesService.PRESET_STAGES) {
      if (existingNames.has(preset.name.toLowerCase())) {
        skipped.push(preset.name);
        continue;
      }

      await PipelineStageModel.create({
        organizationId,
        name: preset.name,
        order: preset.order,
        isActive: true,
      });
      created.push(preset.name);
    }

    if (created.length > 0) {
      await auditService.log({
        organizationId,
        actorId,
        actorType: 'user',
        action: 'pipeline_stage.seed',
        entityType: 'pipeline_stage',
        entityId: organizationId,
        metadata: { created, skipped },
      });
    }

    return { created, skipped };
  }

  // ============ Leads ============

  async createLead(input: CreateLeadInput, actorId: string): Promise<LeadDocument> {
    // Verify stage exists
    const stage = await PipelineStageModel.findOne({
      _id: input.stageId,
      organizationId: input.organizationId,
    });
    if (!stage) {
      throw new NotFoundError('Pipeline stage');
    }

    // Resolve deal value from option if provided
    let dealValue = input.dealValue;
    if (input.dealValueOptionId) {
      const valueOption = await DealValueOptionModel.findOne({
        _id: input.dealValueOptionId,
        organizationId: input.organizationId,
        isActive: true,
      });
      if (!valueOption) {
        throw new NotFoundError('Deal value option');
      }
      dealValue = valueOption.value;
    }

    const lead = await LeadModel.create({
      organizationId: input.organizationId,
      stageId: input.stageId,
      source: input.source,
      sourceDetails: input.sourceDetails,
      attributes: input.attributes,
      assignedTo: input.assignedTo,
      dealValueOptionId: input.isCustomDealValue ? undefined : input.dealValueOptionId,
      dealValue,
      dealValueFrequency: input.dealValueFrequency,
      isCustomDealValue: input.isCustomDealValue,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'lead.create',
      entityType: 'lead',
      entityId: lead._id.toString(),
      metadata: {
        source: input.source,
        email: input.attributes.email,
      },
    });

    // Send notification to assigned user (if assigned to someone else)
    if (input.assignedTo && input.assignedTo !== actorId) {
      try {
        const actor = await UserModel.findById(actorId);
        const actorName = actor ? `${actor.firstName} ${actor.lastName}` : 'System';
        const leadName = [input.attributes.firstName, input.attributes.lastName].filter(Boolean).join(' ') ||
          input.attributes.email || input.attributes.company || 'New Lead';

        await notificationService.send({
          organizationId: input.organizationId,
          userId: input.assignedTo,
          type: 'new_lead',
          title: 'New Lead Assigned',
          message: `${actorName} assigned you a new lead: ${leadName}`,
          entityType: 'lead',
          entityId: lead._id.toString(),
          link: `/crm/leads/${lead._id.toString()}`,
          triggeredBy: actorId,
        });
      } catch (err) {
        console.error('[SalesService] Failed to send new lead notification:', err);
      }
    }

    // Fire workflow trigger for lead_created
    try {
      await workflowTriggerService.fire('lead_created', {
        organizationId: input.organizationId,
        actorId,
        entityId: lead._id.toString(),
        entityType: 'lead',
        metadata: {
          source: input.source,
          email: input.attributes.email,
          firstName: input.attributes.firstName,
          lastName: input.attributes.lastName,
        },
      });
    } catch (err) {
      console.error('[SalesService] Failed to fire lead_created workflow trigger:', err);
    }

    return lead;
  }

  async getLeadById(id: string, organizationId: string): Promise<LeadDocument> {
    const lead = await LeadModel.findOne({ _id: id, organizationId });
    if (!lead) {
      throw new NotFoundError('Lead');
    }
    return lead;
  }

  async queryLeads(query: LeadQuery): Promise<{ leads: LeadDocument[]; total: number }> {
    const {
      organizationId,
      stageId,
      assignedTo,
      source,
      search,
      includeConverted = false,
      includeLost = false,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };

    if (stageId) filter.stageId = stageId;
    if (assignedTo) filter.assignedTo = assignedTo;
    if (source) filter.source = source;

    if (!includeConverted) {
      filter.convertedToContactId = { $exists: false };
    }

    if (!includeLost) {
      filter.lostAt = { $exists: false };
    }

    if (search) {
      filter.$or = [
        { 'attributes.firstName': { $regex: search, $options: 'i' } },
        { 'attributes.lastName': { $regex: search, $options: 'i' } },
        { 'attributes.email': { $regex: search, $options: 'i' } },
        { 'attributes.phone': { $regex: search, $options: 'i' } },
      ];
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [leads, total] = await Promise.all([
      LeadModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('assignedTo', 'firstName lastName')
        .exec(),
      LeadModel.countDocuments(filter),
    ]);

    // Get note and task counts for all leads
    const leadIds = leads.map(l => l._id);

    const [noteCounts, taskCounts] = await Promise.all([
      LeadNoteModel.aggregate([
        { $match: { leadId: { $in: leadIds }, organizationId: new mongoose.Types.ObjectId(organizationId) } },
        { $group: { _id: '$leadId', count: { $sum: 1 } } },
      ]),
      TaskModel.aggregate([
        { $match: { leadId: { $in: leadIds }, organizationId: new mongoose.Types.ObjectId(organizationId) } },
        { $group: { _id: '$leadId', count: { $sum: 1 } } },
      ]),
    ]);

    // Create maps for quick lookup
    const noteCountMap = new Map(noteCounts.map(n => [n._id.toString(), n.count]));
    const taskCountMap = new Map(taskCounts.map(t => [t._id.toString(), t.count]));

    // Add counts to leads
    const leadsWithCounts = leads.map(lead => {
      const leadObj = lead.toObject();
      return {
        ...leadObj,
        notesCount: noteCountMap.get(lead._id.toString()) || 0,
        tasksCount: taskCountMap.get(lead._id.toString()) || 0,
      };
    });

    return { leads: leadsWithCounts, total };
  }

  async updateLead(
    id: string,
    organizationId: string,
    input: UpdateLeadInput,
    actorId: string
  ): Promise<LeadDocument> {
    const lead = await LeadModel.findOne({ _id: id, organizationId });
    if (!lead) {
      throw new NotFoundError('Lead');
    }

    if (lead.convertedToContactId) {
      throw new ValidationError('Cannot update converted lead');
    }

    if (input.stageId !== undefined) {
      // Verify new stage exists
      const stage = await PipelineStageModel.findOne({
        _id: input.stageId,
        organizationId,
      });
      if (!stage) {
        throw new NotFoundError('Pipeline stage');
      }
      lead.stageId = input.stageId as any;
    }

    if (input.attributes !== undefined) {
      lead.attributes = { ...lead.attributes, ...input.attributes } as any;
    }

    if (input.assignedTo !== undefined) {
      lead.assignedTo = input.assignedTo as any;
    }

    if (input.qualificationScore !== undefined) {
      lead.qualificationScore = input.qualificationScore;
    }

    if (input.dealValue !== undefined) {
      lead.dealValue = input.dealValue;
    }

    if (input.dealValueFrequency !== undefined) {
      lead.dealValueFrequency = input.dealValueFrequency;
    }

    if (input.isCustomDealValue !== undefined) {
      lead.isCustomDealValue = input.isCustomDealValue;
      // Clear dealValueOptionId if switching to custom
      if (input.isCustomDealValue) {
        lead.dealValueOptionId = undefined;
      }
    }

    if (input.projectedUsers !== undefined) {
      lead.projectedUsers = input.projectedUsers;
    }

    await lead.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'lead.update',
      entityType: 'lead',
      entityId: id,
      metadata: { changes: input },
    });

    return lead;
  }

  async moveLeadToStage(
    id: string,
    organizationId: string,
    stageId: string,
    actorId: string
  ): Promise<LeadDocument> {
    const lead = await LeadModel.findOne({ _id: id, organizationId });
    if (!lead) {
      throw new NotFoundError('Lead');
    }

    const stage = await PipelineStageModel.findOne({ _id: stageId, organizationId });
    if (!stage) {
      throw new NotFoundError('Pipeline stage');
    }

    const oldStageId = lead.stageId.toString();
    lead.stageId = stageId as any;
    await lead.save();

    const leadName = [lead.attributes?.firstName, lead.attributes?.lastName].filter(Boolean).join(' ') ||
      lead.attributes?.email || lead.attributes?.company || 'Lead';
    const newStageName = stage.name;

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'lead.stage_change',
      entityType: 'lead',
      entityId: id,
      metadata: { oldStageId, newStageId: stageId, leadName, newStageName },
    });

    return lead;
  }

  async convertLead(
    id: string,
    organizationId: string,
    contactType: string,
    actorId: string,
    createDeal?: {
      name: string;
      dealType: string;
      requestedAmount: number;
    }
  ): Promise<{ lead: LeadDocument; contactId: string; dealId?: string }> {
    const lead = await LeadModel.findOne({ _id: id, organizationId });
    if (!lead) {
      throw new NotFoundError('Lead');
    }

    if (lead.convertedToContactId) {
      throw new ValidationError('Lead already converted');
    }

    // Get lifecycle config to determine initial status
    const lifecycleConfig = await ContactLifecycleConfigModel.findOne({
      organizationId,
      contactType,
    });

    let initialStatus = 'new';
    if (lifecycleConfig) {
      const initialState = lifecycleConfig.states.find((s) => s.isInitial);
      if (initialState) {
        initialStatus = initialState.name;
      }
    }

    // Always create contact from lead attributes
    const contact = await ContactModel.create({
      organizationId,
      contactType,
      status: initialStatus,
      attributes: lead.attributes,
    });

    let dealId: string | undefined;

    // Optionally create a deal linked to the contact
    if (createDeal) {
      const dealCount = await DealModel.countDocuments({ organizationId });
      const dealNumber = `DEAL-${String(dealCount + 1).padStart(5, '0')}`;

      const deal = await DealModel.create({
        organizationId,
        dealNumber,
        name: createDeal.name,
        stage: 'lead',
        dealType: createDeal.dealType,
        requestedAmount: createDeal.requestedAmount,
        contactId: contact._id,
        source: lead.source,
        sourceDetails: lead.sourceDetails,
        assignedTo: lead.assignedTo,
        probability: 10,
      });

      dealId = deal._id.toString();

      await auditService.log({
        organizationId,
        actorId,
        actorType: 'user',
        action: 'deal.create',
        entityType: 'deal',
        entityId: dealId,
        metadata: { dealNumber, name: createDeal.name, fromLead: id },
      });
    }

    // Update lead with conversion info
    lead.convertedToContactId = contact._id as any;
    lead.convertedAt = new Date();
    await lead.save();

    const leadName = [lead.attributes?.firstName, lead.attributes?.lastName].filter(Boolean).join(' ') ||
      lead.attributes?.email || lead.attributes?.company || 'Lead';

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'lead.convert',
      entityType: 'lead',
      entityId: id,
      metadata: {
        contactId: contact._id.toString(),
        contactType,
        leadName,
        dealId,
      },
    });

    // Send notification to lead owner (if different from converter)
    const leadAssignee = lead.assignedTo?.toString();
    if (leadAssignee && leadAssignee !== actorId) {
      try {
        const actor = await UserModel.findById(actorId);
        const actorName = actor ? `${actor.firstName} ${actor.lastName}` : 'Someone';

        await notificationService.send({
          organizationId,
          userId: leadAssignee,
          type: 'lead_converted',
          title: 'Lead Converted',
          message: `${actorName} converted lead "${leadName}" to a ${contactType}`,
          entityType: 'contact',
          entityId: contact._id.toString(),
          link: `/contacts/${contact._id.toString()}`,
          triggeredBy: actorId,
        });
      } catch (err) {
        console.error('[SalesService] Failed to send lead converted notification:', err);
      }
    }

    return { lead, contactId: contact._id.toString(), dealId };
  }

  // Keep old method for backwards compatibility
  async convertLeadToContact(
    id: string,
    organizationId: string,
    contactType: string,
    actorId: string
  ): Promise<{ lead: LeadDocument; contactId: string }> {
    return this.convertLead(id, organizationId, contactType, actorId);
  }

  async markLeadAsLost(
    id: string,
    organizationId: string,
    reason: string,
    actorId: string
  ): Promise<LeadDocument> {
    const lead = await LeadModel.findOne({ _id: id, organizationId });
    if (!lead) {
      throw new NotFoundError('Lead');
    }

    if (lead.convertedToContactId) {
      throw new ValidationError('Cannot mark converted lead as lost');
    }

    lead.lostReason = reason;
    lead.lostAt = new Date();
    await lead.save();

    const leadName = [lead.attributes?.firstName, lead.attributes?.lastName].filter(Boolean).join(' ') ||
      lead.attributes?.email || lead.attributes?.company || 'Lead';

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'lead.lost',
      entityType: 'lead',
      entityId: id,
      metadata: { reason, leadName },
    });

    return lead;
  }

  async deleteLead(id: string, organizationId: string, actorId: string): Promise<void> {
    const lead = await LeadModel.findOne({ _id: id, organizationId });
    if (!lead) {
      throw new NotFoundError('Lead');
    }

    // Get related notes for potential restore
    const notes = await LeadNoteModel.find({ leadId: id, organizationId }).lean();

    // Create display name for trash
    const displayName = `${lead.attributes.firstName || ''} ${lead.attributes.lastName || ''}`.trim() ||
                        lead.attributes.email ||
                        lead.attributes.company ||
                        `Lead ${id.slice(-6)}`;

    // Move to trash
    await trashService.moveToTrash({
      organizationId,
      entityType: 'deal', // Using 'deal' entity type for leads/deals
      entityId: id,
      entityData: lead.toObject() as unknown as Record<string, unknown>,
      relatedData: { notes },
      displayName,
      deletedBy: actorId,
    });

    // Delete related notes
    await LeadNoteModel.deleteMany({ leadId: id, organizationId });

    await lead.deleteOne();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'lead.delete',
      entityType: 'lead',
      entityId: id,
      metadata: { email: lead.attributes.email, movedToTrash: true },
    });
  }

  // ============ Intake Forms ============

  async createForm(input: CreateFormInput, actorId: string): Promise<IntakeFormDocument> {
    const form = await IntakeFormModel.create({
      organizationId: input.organizationId,
      name: input.name,
      description: input.description,
      fields: input.fields,
      isActive: true,
      defaultStageId: input.defaultStageId,
      defaultAssignedTo: input.defaultAssignedTo,
      notifyUsers: input.notifyUsers,
      notificationEmails: input.notificationEmails,
      successMessage: input.successMessage,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'intake_form.create',
      entityType: 'intake_form',
      entityId: form._id.toString(),
      metadata: { name: input.name },
    });

    return form;
  }

  async getForms(organizationId: string, activeOnly: boolean = false): Promise<IntakeFormDocument[]> {
    const filter: any = { organizationId };
    if (activeOnly) {
      filter.isActive = true;
    }
    return IntakeFormModel.find(filter).sort({ createdAt: -1 }).exec();
  }

  async getFormById(id: string, organizationId: string): Promise<IntakeFormDocument> {
    const form = await IntakeFormModel.findOne({ _id: id, organizationId });
    if (!form) {
      throw new NotFoundError('Intake form');
    }
    return form;
  }

  async updateForm(
    id: string,
    organizationId: string,
    input: UpdateFormInput,
    actorId: string
  ): Promise<IntakeFormDocument> {
    const form = await IntakeFormModel.findOne({ _id: id, organizationId });
    if (!form) {
      throw new NotFoundError('Intake form');
    }

    if (input.name !== undefined) form.name = input.name;
    if (input.description !== undefined) form.description = input.description;
    if (input.fields !== undefined) form.fields = input.fields;
    if (input.isActive !== undefined) form.isActive = input.isActive;
    if (input.defaultStageId !== undefined) form.defaultStageId = input.defaultStageId as any;
    if (input.defaultAssignedTo !== undefined) form.defaultAssignedTo = input.defaultAssignedTo as any;
    if (input.notifyUsers !== undefined) form.notifyUsers = input.notifyUsers as any;
    if (input.notificationEmails !== undefined) form.notificationEmails = input.notificationEmails;
    if (input.successMessage !== undefined) form.successMessage = input.successMessage;

    await form.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'intake_form.update',
      entityType: 'intake_form',
      entityId: id,
      metadata: { changes: input },
    });

    return form;
  }

  async deleteForm(id: string, organizationId: string, actorId: string): Promise<void> {
    const result = await IntakeFormModel.deleteOne({ _id: id, organizationId });
    if (result.deletedCount === 0) {
      throw new NotFoundError('Intake form');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'intake_form.delete',
      entityType: 'intake_form',
      entityId: id,
      metadata: {},
    });
  }

  // ============ Intake Submissions ============

  async submitForm(input: SubmitFormInput): Promise<IntakeSubmissionDocument> {
    const form = await IntakeFormModel.findOne({
      _id: input.formId,
      organizationId: input.organizationId,
      isActive: true,
    });
    if (!form) {
      throw new NotFoundError('Intake form');
    }

    // Validate required fields
    for (const field of form.fields) {
      if (field.required && !input.data[field.name]) {
        throw new ValidationError(`Field '${field.label}' is required`);
      }
    }

    // Create submission
    const submission = await IntakeSubmissionModel.create({
      organizationId: input.organizationId,
      formId: input.formId,
      data: input.data,
      source: input.source,
      status: 'pending',
    });

    // Auto-create lead if form has default stage
    if (form.defaultStageId) {
      const attributes: ContactAttributes = {
        firstName: (input.data.firstName as string) || '',
        lastName: (input.data.lastName as string) || '',
        email: (input.data.email as string) || undefined,
        phone: (input.data.phone as string) || undefined,
        customFields: input.data,
      };

      const lead = await LeadModel.create({
        organizationId: input.organizationId,
        stageId: form.defaultStageId,
        source: 'intake_form',
        sourceDetails: form.name,
        attributes,
        assignedTo: form.defaultAssignedTo,
      });

      submission.leadId = lead._id as any;
      submission.status = 'processed';
      submission.processedAt = new Date();
      await submission.save();

      // Fire workflow trigger for lead_created from form submission
      try {
        await workflowTriggerService.fire('lead_created', {
          organizationId: input.organizationId,
          actorId: 'system',
          entityId: lead._id.toString(),
          entityType: 'lead',
          metadata: {
            source: 'intake_form',
            formId: input.formId,
            formName: form.name,
            email: attributes.email,
            firstName: attributes.firstName,
            lastName: attributes.lastName,
          },
        });
      } catch (err) {
        console.error('[SalesService] Failed to fire lead_created workflow trigger from form:', err);
      }
    }

    // Send email notifications
    this.sendIntakeFormNotifications(form, submission, input.data).catch((err) => {
      console.error('[SalesService] Failed to send intake form submission notifications:', err);
    });

    return submission;
  }

  private async sendIntakeFormNotifications(
    form: IntakeFormDocument,
    submission: IntakeSubmissionDocument,
    data: Record<string, unknown>
  ): Promise<void> {
    const recipientEmails: Set<string> = new Set();

    // Add configured notification emails
    if (form.notificationEmails?.length) {
      form.notificationEmails.forEach((email) => recipientEmails.add(email.toLowerCase()));
    }

    // Add notifyUsers' emails
    if (form.notifyUsers?.length) {
      const users = await UserModel.find({ _id: { $in: form.notifyUsers } }).select('email');
      users.forEach((user) => {
        if (user.email) recipientEmails.add(user.email.toLowerCase());
      });
    }

    if (recipientEmails.size === 0) return;

    // Get organization info for branding
    const org = await OrganizationModel.findById(form.organizationId);
    const orgName = org?.displayName || org?.legalName || 'Organization';

    const subject = `New Form Submission: ${form.name}`;
    const message = `A new submission has been received for the form "${form.name}".`;

    // Build submission data table
    const tableItems = form.fields.map((field) => {
      let value = data[field.name];
      if (value === undefined || value === null) value = '—';
      else if (typeof value === 'boolean') value = value ? 'Yes' : 'No';
      else if (Array.isArray(value)) value = value.join(', ');
      else if (typeof value === 'object') value = JSON.stringify(value);
      else if (typeof value === 'string' && value.startsWith('data:image')) value = '[Signature]';
      return { label: field.label, value: String(value) };
    });

    const submittedAt = new Date(submission.createdAt).toLocaleString('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    const content = `
      ${emailTemplate.paragraph(message)}
      ${emailTemplate.paragraph(`<strong>Submitted on:</strong> ${submittedAt}`)}
      ${emailTemplate.detailsTable(tableItems)}
    `;

    const html = emailTemplate.wrap({
      content,
      title: 'New Form Submission',
      organizationName: orgName,
      footerText: `This notification was sent by ${orgName}. You can manage form notification settings in your account.`,
    });

    // Send email to all recipients
    const emailPromises = Array.from(recipientEmails).map((email) =>
      emailService.sendEmail({
        to: email,
        subject,
        htmlBody: html,
      }).catch((err) => {
        console.error(`[SalesService] Failed to send notification to ${email}:`, err);
      })
    );

    await Promise.all(emailPromises);
    console.log(`[SalesService] Sent intake form submission notifications to ${recipientEmails.size} recipient(s)`);
  }

  async getSubmissions(
    organizationId: string,
    formId?: string,
    status?: string,
    page: number = 1,
    limit: number = 20
  ): Promise<{ submissions: IntakeSubmissionDocument[]; total: number }> {
    const filter: any = { organizationId };
    if (formId) filter.formId = formId;
    if (status) filter.status = status;

    const [submissions, total] = await Promise.all([
      IntakeSubmissionModel.find(filter)
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('formId', 'name')
        .populate('leadId')
        .exec(),
      IntakeSubmissionModel.countDocuments(filter),
    ]);

    return { submissions, total };
  }

  async getSubmissionById(id: string, organizationId: string): Promise<IntakeSubmissionDocument> {
    const submission = await IntakeSubmissionModel.findOne({ _id: id, organizationId })
      .populate('formId', 'name fields')
      .populate('leadId');
    if (!submission) {
      throw new NotFoundError('Intake submission');
    }
    return submission;
  }

  async processSubmission(
    id: string,
    organizationId: string,
    stageId: string,
    assignedTo: string | undefined,
    actorId: string
  ): Promise<IntakeSubmissionDocument> {
    const submission = await IntakeSubmissionModel.findOne({ _id: id, organizationId });
    if (!submission) {
      throw new NotFoundError('Intake submission');
    }

    if (submission.status !== 'pending') {
      throw new ValidationError('Submission already processed');
    }

    // Verify stage exists
    const stage = await PipelineStageModel.findOne({ _id: stageId, organizationId });
    if (!stage) {
      throw new NotFoundError('Pipeline stage');
    }

    // Create lead from submission data
    const attributes: ContactAttributes = {
      firstName: (submission.data.firstName as string) || '',
      lastName: (submission.data.lastName as string) || '',
      email: (submission.data.email as string) || undefined,
      phone: (submission.data.phone as string) || undefined,
      customFields: submission.data,
    };

    const lead = await LeadModel.create({
      organizationId,
      stageId,
      source: 'intake_form',
      attributes,
      assignedTo,
    });

    submission.leadId = lead._id as any;
    submission.status = 'processed';
    submission.processedAt = new Date();
    submission.processedBy = actorId as any;
    await submission.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'intake_submission.process',
      entityType: 'intake_submission',
      entityId: id,
      metadata: { leadId: lead._id.toString() },
    });

    // Fire workflow trigger for lead_created from processed submission
    try {
      await workflowTriggerService.fire('lead_created', {
        organizationId,
        actorId,
        entityId: lead._id.toString(),
        entityType: 'lead',
        metadata: {
          source: 'intake_form',
          submissionId: id,
          email: attributes.email,
          firstName: attributes.firstName,
          lastName: attributes.lastName,
        },
      });
    } catch (err) {
      console.error('[SalesService] Failed to fire lead_created workflow trigger from process:', err);
    }

    return submission;
  }

  async rejectSubmission(
    id: string,
    organizationId: string,
    reason: string,
    actorId: string
  ): Promise<IntakeSubmissionDocument> {
    const submission = await IntakeSubmissionModel.findOne({ _id: id, organizationId });
    if (!submission) {
      throw new NotFoundError('Intake submission');
    }

    if (submission.status !== 'pending') {
      throw new ValidationError('Submission already processed');
    }

    submission.status = 'rejected';
    submission.rejectionReason = reason;
    submission.processedAt = new Date();
    submission.processedBy = actorId as any;
    await submission.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'intake_submission.reject',
      entityType: 'intake_submission',
      entityId: id,
      metadata: { reason },
    });

    return submission;
  }

  // ============ Lead Notes ============

  async getLeadNotes(leadId: string, organizationId: string): Promise<LeadNoteDocument[]> {
    // Verify lead exists and belongs to org
    const lead = await LeadModel.findOne({ _id: leadId, organizationId });
    if (!lead) {
      throw new NotFoundError('Lead');
    }

    const notes = await LeadNoteModel.find({ leadId, organizationId })
      .sort({ createdAt: -1 })
      .populate('authorId', 'firstName lastName')
      .exec();

    // Transform to include author info in expected format
    return notes.map(note => {
      const noteObj = note.toObject();
      if (noteObj.authorId && typeof noteObj.authorId === 'object') {
        (noteObj as any).author = noteObj.authorId;
      }
      return note;
    });
  }

  async addLeadNote(
    leadId: string,
    organizationId: string,
    content: string,
    authorId: string
  ): Promise<LeadNoteDocument> {
    // Verify lead exists and belongs to org
    const lead = await LeadModel.findOne({ _id: leadId, organizationId });
    if (!lead) {
      throw new NotFoundError('Lead');
    }

    const note = await LeadNoteModel.create({
      organizationId,
      leadId,
      authorId,
      content,
    });

    // Populate author for response
    await note.populate('authorId', 'firstName lastName');

    await auditService.log({
      organizationId,
      actorId: authorId,
      actorType: 'user',
      action: 'lead_note.create',
      entityType: 'lead',
      entityId: leadId,
      metadata: { noteId: note._id.toString() },
    });

    return note;
  }

  async updateLeadNote(
    leadId: string,
    noteId: string,
    organizationId: string,
    updates: { content?: string; isStarred?: boolean; isCompleted?: boolean },
    actorId: string
  ): Promise<LeadNoteDocument> {
    const note = await LeadNoteModel.findOne({
      _id: noteId,
      leadId,
      organizationId,
    });

    if (!note) {
      throw new NotFoundError('Lead note');
    }

    if (updates.content !== undefined) note.content = updates.content;
    if (updates.isStarred !== undefined) note.isStarred = updates.isStarred;
    if (updates.isCompleted !== undefined) note.isCompleted = updates.isCompleted;

    await note.save();
    await note.populate('authorId', 'firstName lastName');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'lead_note.update',
      entityType: 'lead',
      entityId: leadId,
      metadata: { noteId, changes: updates },
    });

    return note;
  }

  async deleteLeadNote(
    leadId: string,
    noteId: string,
    organizationId: string,
    actorId: string
  ): Promise<void> {
    const result = await LeadNoteModel.deleteOne({
      _id: noteId,
      leadId,
      organizationId,
    });

    if (result.deletedCount === 0) {
      throw new NotFoundError('Lead note');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'lead_note.delete',
      entityType: 'lead',
      entityId: leadId,
      metadata: { noteId },
    });
  }

  // ============ Stats ============

  async getLeadCountsByStage(organizationId: string): Promise<Map<string, number>> {
    const orgId = new mongoose.Types.ObjectId(organizationId);
    const results = await LeadModel.aggregate([
      {
        $match: {
          organizationId: orgId,
          convertedToContactId: { $exists: false },
          lostAt: { $exists: false },
        },
      },
      { $group: { _id: '$stageId', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    results.forEach((r) => {
      countMap.set(r._id.toString(), r.count);
    });

    return countMap;
  }

  async getLeadCountsBySource(organizationId: string): Promise<Map<string, number>> {
    const orgId = new mongoose.Types.ObjectId(organizationId);
    const results = await LeadModel.aggregate([
      { $match: { organizationId: orgId } },
      { $group: { _id: '$source', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    results.forEach((r) => {
      countMap.set(r._id || 'unknown', r.count);
    });

    return countMap;
  }

  async getConversionStats(
    organizationId: string,
    startDate?: Date,
    endDate?: Date
  ): Promise<{ total: number; converted: number; lost: number; active: number; conversionRate: number }> {
    const match: any = { organizationId };
    if (startDate || endDate) {
      match.createdAt = {};
      if (startDate) match.createdAt.$gte = startDate;
      if (endDate) match.createdAt.$lte = endDate;
    }

    const [total, converted, lost] = await Promise.all([
      LeadModel.countDocuments(match),
      LeadModel.countDocuments({ ...match, convertedToContactId: { $exists: true } }),
      LeadModel.countDocuments({ ...match, lostAt: { $exists: true } }),
    ]);

    return {
      total,
      converted,
      lost,
      active: total - converted - lost,
      conversionRate: total > 0 ? converted / total : 0,
    };
  }

  async getPipelineValueStats(organizationId: string): Promise<{
    totalValue: number;
    valueByStage: Record<string, number>;
    countByStage: Record<string, number>;
    averageDealValue: number;
    leadsWithValue: number;
    leadsWithoutValue: number;
  }> {
    // Get active leads (not converted, not lost)
    const leads = await LeadModel.find({
      organizationId,
      convertedToContactId: { $exists: false },
      lostAt: { $exists: false },
    }).exec();

    const valueByStage: Record<string, number> = {};
    const countByStage: Record<string, number> = {};
    let totalValue = 0;
    let leadsWithValue = 0;
    let leadsWithoutValue = 0;

    for (const lead of leads) {
      const stageId = lead.stageId.toString();
      const value = lead.dealValue || 0;

      // Aggregate by stage
      valueByStage[stageId] = (valueByStage[stageId] || 0) + value;
      countByStage[stageId] = (countByStage[stageId] || 0) + 1;

      // Total value
      totalValue += value;

      // Count leads with/without value
      if (value > 0) {
        leadsWithValue++;
      } else {
        leadsWithoutValue++;
      }
    }

    const totalLeads = leads.length;
    const averageDealValue = totalLeads > 0 ? totalValue / totalLeads : 0;

    return {
      totalValue,
      valueByStage,
      countByStage,
      averageDealValue,
      leadsWithValue,
      leadsWithoutValue,
    };
  }

  // ============ Deal Value Options ============

  async createDealValueOption(
    input: CreateDealValueOptionInput,
    actorId: string
  ): Promise<DealValueOptionDocument> {
    // Get max order for positioning
    const maxOrder = await DealValueOptionModel.findOne({ organizationId: input.organizationId })
      .sort({ order: -1 })
      .select('order')
      .lean();
    const nextOrder = input.order ?? ((maxOrder?.order ?? -1) + 1);

    const option = await DealValueOptionModel.create({
      organizationId: input.organizationId,
      name: input.name,
      value: input.value,
      billingType: input.billingType,
      description: input.description,
      order: nextOrder,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'deal_value_option.create',
      entityType: 'deal_value_option',
      entityId: option._id.toString(),
      metadata: { name: input.name, value: input.value },
    });

    return option;
  }

  async getDealValueOptions(
    organizationId: string,
    activeOnly = true
  ): Promise<DealValueOptionDocument[]> {
    const filter: any = { organizationId };
    if (activeOnly) {
      filter.isActive = true;
    }
    return DealValueOptionModel.find(filter).sort({ order: 1 }).exec();
  }

  async getDealValueOptionById(
    id: string,
    organizationId: string
  ): Promise<DealValueOptionDocument> {
    const option = await DealValueOptionModel.findOne({ _id: id, organizationId });
    if (!option) {
      throw new NotFoundError('Deal value option');
    }
    return option;
  }

  async updateDealValueOption(
    id: string,
    organizationId: string,
    input: UpdateDealValueOptionInput,
    actorId: string
  ): Promise<DealValueOptionDocument> {
    const option = await DealValueOptionModel.findOne({ _id: id, organizationId });
    if (!option) {
      throw new NotFoundError('Deal value option');
    }

    if (input.name !== undefined) option.name = input.name;
    if (input.value !== undefined) option.value = input.value;
    if (input.billingType !== undefined) option.billingType = input.billingType;
    if (input.description !== undefined) option.description = input.description;
    if (input.isActive !== undefined) option.isActive = input.isActive;
    if (input.order !== undefined) option.order = input.order;

    await option.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'deal_value_option.update',
      entityType: 'deal_value_option',
      entityId: id,
      metadata: { changes: input },
    });

    return option;
  }

  async deleteDealValueOption(
    id: string,
    organizationId: string,
    actorId: string
  ): Promise<void> {
    // Check if any leads use this option
    const leadCount = await LeadModel.countDocuments({ organizationId, dealValueOptionId: id });
    if (leadCount > 0) {
      throw new ValidationError(`Cannot delete option used by ${leadCount} leads. Deactivate instead.`);
    }

    const result = await DealValueOptionModel.deleteOne({ _id: id, organizationId });
    if (result.deletedCount === 0) {
      throw new NotFoundError('Deal value option');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'deal_value_option.delete',
      entityType: 'deal_value_option',
      entityId: id,
      metadata: {},
    });
  }
}

export const salesService = new SalesService();
