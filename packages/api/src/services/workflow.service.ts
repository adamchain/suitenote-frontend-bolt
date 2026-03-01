import { WorkflowTemplateModel, WorkflowTemplateDocument } from '../models/schemas/workflowTemplate.schema';
import { WorkflowInstanceModel, WorkflowInstanceDocument } from '../models/schemas/workflowInstance.schema';
import { UsageCountersModel } from '../models/schemas/usageCounters.schema';
import { UserModel } from '../models/schemas/user.schema';
import { NotFoundError, ValidationError, LimitExceededError } from '../utils/errors';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';
import { USAGE_LIMITS } from '@standard/shared';
import type { WorkflowStep, WorkflowTrigger, PaginationParams, WorkflowStepInstance } from '@standard/shared';

// ============ Template Interfaces ============

interface CreateTemplateInput {
  organizationId: string;
  name: string;
  description?: string;
  trigger: WorkflowTrigger;
  allowedSubjectTypes: string[];
  steps: WorkflowStep[];
}

interface UpdateTemplateInput {
  name?: string;
  description?: string;
  trigger?: WorkflowTrigger;
  allowedSubjectTypes?: string[];
  steps?: WorkflowStep[];
  isActive?: boolean;
}

// ============ Instance Interfaces ============

interface StartWorkflowInput {
  organizationId: string;
  templateId: string;
  subjectType: string;
  subjectId: string;
  ownerId?: string;
  dueDate?: Date;
  metadata?: Record<string, unknown>;
}

interface WorkflowInstanceQuery extends PaginationParams {
  organizationId: string;
  templateId?: string;
  subjectType?: string;
  subjectId?: string;
  status?: string;
  ownerId?: string;
}

class WorkflowService {
  // ============ Templates ============

  async createTemplate(input: CreateTemplateInput, actorId: string): Promise<WorkflowTemplateDocument> {
    // Check usage limits
    const counters = await UsageCountersModel.findOne({ organizationId: input.organizationId });
    const currentCount = await WorkflowTemplateModel.countDocuments({ organizationId: input.organizationId });

    if (currentCount >= USAGE_LIMITS.maxWorkflowTemplates) {
      throw new LimitExceededError('Maximum workflow templates');
    }

    // Validate steps have unique IDs
    const stepIds = input.steps.map((s) => s.id);
    if (new Set(stepIds).size !== stepIds.length) {
      throw new ValidationError('Step IDs must be unique');
    }

    const template = await WorkflowTemplateModel.create({
      organizationId: input.organizationId,
      name: input.name,
      description: input.description,
      trigger: input.trigger,
      allowedSubjectTypes: input.allowedSubjectTypes,
      steps: input.steps,
      version: 1,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'workflow_template.create',
      entityType: 'workflow_template',
      entityId: template._id.toString(),
      metadata: { name: input.name },
    });

    return template;
  }

  async getTemplates(
    organizationId: string,
    activeOnly: boolean = false
  ): Promise<WorkflowTemplateDocument[]> {
    const filter: any = { organizationId };
    if (activeOnly) {
      filter.isActive = true;
    }
    return WorkflowTemplateModel.find(filter).sort({ name: 1 }).exec();
  }

  async getTemplateById(id: string, organizationId: string): Promise<WorkflowTemplateDocument> {
    const template = await WorkflowTemplateModel.findOne({ _id: id, organizationId });
    if (!template) {
      throw new NotFoundError('Workflow template');
    }
    return template;
  }

  async getTemplatesByTrigger(
    organizationId: string,
    triggerType: string,
    subjectType?: string
  ): Promise<WorkflowTemplateDocument[]> {
    const filter: any = {
      organizationId,
      'trigger.type': triggerType,
      isActive: true,
    };
    if (subjectType) {
      filter.allowedSubjectTypes = subjectType;
    }
    console.log(`[WorkflowService] getTemplatesByTrigger filter:`, JSON.stringify(filter));
    const results = await WorkflowTemplateModel.find(filter).exec();
    console.log(`[WorkflowService] getTemplatesByTrigger found ${results.length} templates`);
    if (results.length === 0) {
      // Debug: check if any templates exist for this org with this trigger type
      const debugTemplates = await WorkflowTemplateModel.find({
        organizationId,
        'trigger.type': triggerType,
      }).select('name isActive allowedSubjectTypes').exec();
      console.log(`[WorkflowService] Debug - templates with trigger ${triggerType}:`, JSON.stringify(debugTemplates.map(t => ({
        name: t.name,
        isActive: t.isActive,
        allowedSubjectTypes: t.allowedSubjectTypes,
      }))));
    }
    return results;
  }

  async updateTemplate(
    id: string,
    organizationId: string,
    input: UpdateTemplateInput,
    actorId: string
  ): Promise<WorkflowTemplateDocument> {
    const template = await WorkflowTemplateModel.findOne({ _id: id, organizationId });
    if (!template) {
      throw new NotFoundError('Workflow template');
    }

    // Check if there are active instances using this template
    const activeInstances = await WorkflowInstanceModel.countDocuments({
      templateId: id,
      status: 'active',
    });

    // If modifying steps and there are active instances, increment version
    const incrementVersion = input.steps !== undefined && activeInstances > 0;

    if (input.name !== undefined) template.name = input.name;
    if (input.description !== undefined) template.description = input.description;
    if (input.trigger !== undefined) template.trigger = input.trigger;
    if (input.allowedSubjectTypes !== undefined) template.allowedSubjectTypes = input.allowedSubjectTypes;
    if (input.steps !== undefined) {
      // Validate steps have unique IDs
      const stepIds = input.steps.map((s) => s.id);
      if (new Set(stepIds).size !== stepIds.length) {
        throw new ValidationError('Step IDs must be unique');
      }
      template.steps = input.steps;
    }
    if (input.isActive !== undefined) template.isActive = input.isActive;

    if (incrementVersion) {
      template.version += 1;
    }

    await template.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'workflow_template.update',
      entityType: 'workflow_template',
      entityId: id,
      metadata: { changes: input, versionIncremented: incrementVersion },
    });

    return template;
  }

  async deleteTemplate(id: string, organizationId: string, actorId: string): Promise<void> {
    // Check if there are instances using this template
    const instanceCount = await WorkflowInstanceModel.countDocuments({ templateId: id });
    if (instanceCount > 0) {
      throw new ValidationError(
        `Cannot delete template with ${instanceCount} instances. Deactivate instead.`
      );
    }

    const result = await WorkflowTemplateModel.deleteOne({ _id: id, organizationId });
    if (result.deletedCount === 0) {
      throw new NotFoundError('Workflow template');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'workflow_template.delete',
      entityType: 'workflow_template',
      entityId: id,
      metadata: {},
    });
  }

  async duplicateTemplate(
    id: string,
    organizationId: string,
    actorId: string
  ): Promise<WorkflowTemplateDocument> {
    const template = await WorkflowTemplateModel.findOne({ _id: id, organizationId });
    if (!template) {
      throw new NotFoundError('Workflow template');
    }

    // Check usage limits
    const currentCount = await WorkflowTemplateModel.countDocuments({ organizationId });
    if (currentCount >= USAGE_LIMITS.maxWorkflowTemplates) {
      throw new LimitExceededError('Maximum workflow templates');
    }

    const newTemplate = await WorkflowTemplateModel.create({
      organizationId,
      name: `${template.name} (Copy)`,
      description: template.description,
      trigger: template.trigger,
      allowedSubjectTypes: template.allowedSubjectTypes,
      steps: template.steps,
      version: 1,
      isActive: true,
    });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'workflow_template.duplicate',
      entityType: 'workflow_template',
      entityId: newTemplate._id.toString(),
      metadata: { sourceTemplateId: id, name: newTemplate.name },
    });

    return newTemplate;
  }

  // ============ Instances ============

  async startWorkflow(input: StartWorkflowInput, actorId: string): Promise<WorkflowInstanceDocument> {
    const template = await WorkflowTemplateModel.findOne({
      _id: input.templateId,
      organizationId: input.organizationId,
      isActive: true,
    });

    if (!template) {
      throw new NotFoundError('Workflow template');
    }

    // Validate subject type is allowed
    if (!template.allowedSubjectTypes.includes(input.subjectType)) {
      throw new ValidationError(
        `Subject type '${input.subjectType}' not allowed for this workflow`
      );
    }

    // Create step instances from template steps
    const stepInstances: WorkflowStepInstance[] = template.steps.map((step) => ({
      stepId: step.id,
      stepName: step.name,
      stepType: step.type,
      status: 'pending' as const,
      metadata: {},
    }));

    const instance = await WorkflowInstanceModel.create({
      organizationId: input.organizationId,
      templateId: input.templateId,
      templateVersion: template.version,
      templateName: template.name,
      subjectType: input.subjectType,
      subjectId: input.subjectId,
      status: 'active',
      currentStepIndex: 0,
      steps: stepInstances,
      startedAt: new Date(),
      ownerId: input.ownerId,
      dueDate: input.dueDate,
      metadata: input.metadata,
    });

    // Start first step
    if (instance.steps.length > 0) {
      instance.steps[0].status = 'in_progress';
      instance.steps[0].startedAt = new Date();
      await instance.save();
    }

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'workflow_instance.start',
      entityType: 'workflow_instance',
      entityId: instance._id.toString(),
      metadata: {
        templateId: input.templateId,
        templateName: template.name,
        subjectType: input.subjectType,
        subjectId: input.subjectId,
      },
    });

    // Send notification to workflow owner
    if (input.ownerId && input.ownerId !== actorId) {
      try {
        const actor = await UserModel.findById(actorId);
        const actorName = actor ? `${actor.firstName} ${actor.lastName}` : 'Someone';

        await notificationService.send({
          organizationId: input.organizationId,
          userId: input.ownerId,
          type: 'workflow_started',
          title: 'Workflow Started',
          message: `${actorName} started workflow "${template.name}"`,
          entityType: 'workflow_instance',
          entityId: instance._id.toString(),
          link: `/workflows/instances/${instance._id.toString()}`,
          triggeredBy: actorId,
        });
      } catch (err) {
        console.error('[WorkflowService] Failed to send workflow started notification:', err);
      }
    }

    return instance;
  }

  async getInstanceById(id: string, organizationId: string): Promise<WorkflowInstanceDocument> {
    const instance = await WorkflowInstanceModel.findOne({ _id: id, organizationId })
      .populate('templateId', 'name steps')
      .populate('ownerId', 'firstName lastName');
    if (!instance) {
      throw new NotFoundError('Workflow instance');
    }
    return instance;
  }

  async queryInstances(
    query: WorkflowInstanceQuery
  ): Promise<{ instances: WorkflowInstanceDocument[]; total: number }> {
    const {
      organizationId,
      templateId,
      subjectType,
      subjectId,
      status,
      ownerId,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };

    if (templateId) filter.templateId = templateId;
    if (subjectType) filter.subjectType = subjectType;
    if (subjectId) filter.subjectId = subjectId;
    if (status) filter.status = status;
    if (ownerId) filter.ownerId = ownerId;

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [instances, total] = await Promise.all([
      WorkflowInstanceModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('ownerId', 'firstName lastName')
        .exec(),
      WorkflowInstanceModel.countDocuments(filter),
    ]);

    return { instances, total };
  }

  async getInstancesForSubject(
    organizationId: string,
    subjectType: string,
    subjectId: string
  ): Promise<WorkflowInstanceDocument[]> {
    return WorkflowInstanceModel.find({
      organizationId,
      subjectType,
      subjectId,
    })
      .sort({ createdAt: -1 })
      .exec();
  }

  async completeStep(
    instanceId: string,
    organizationId: string,
    stepId: string,
    result: Record<string, unknown> | undefined,
    actorId: string
  ): Promise<WorkflowInstanceDocument> {
    const instance = await WorkflowInstanceModel.findOne({ _id: instanceId, organizationId });
    if (!instance) {
      throw new NotFoundError('Workflow instance');
    }

    if (instance.status !== 'active') {
      throw new ValidationError(`Cannot complete step on ${instance.status} workflow`);
    }

    const stepIndex = instance.steps.findIndex((s) => s.stepId === stepId);
    if (stepIndex === -1) {
      throw new NotFoundError('Workflow step');
    }

    const step = instance.steps[stepIndex];
    if (step.status !== 'in_progress') {
      throw new ValidationError(`Step is not in progress (status: ${step.status})`);
    }

    // Complete current step
    step.status = 'completed';
    step.completedAt = new Date();
    step.completedBy = actorId as any;
    step.result = result;

    // Move to next step or complete workflow
    const nextStepIndex = stepIndex + 1;
    if (nextStepIndex < instance.steps.length) {
      instance.currentStepIndex = nextStepIndex;
      instance.steps[nextStepIndex].status = 'in_progress';
      instance.steps[nextStepIndex].startedAt = new Date();
    } else {
      // All steps complete
      instance.status = 'completed';
      instance.completedAt = new Date();
    }

    await instance.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'workflow_step.complete',
      entityType: 'workflow_instance',
      entityId: instanceId,
      metadata: {
        stepId,
        stepName: step.stepName,
        workflowCompleted: instance.status === 'completed',
      },
    });

    // Send notification to workflow owner
    const ownerId = instance.ownerId?.toString();
    if (ownerId) {
      try {
        if (instance.status === 'completed') {
          // Workflow completed
          await notificationService.send({
            organizationId,
            userId: ownerId,
            type: 'workflow_completed',
            title: 'Workflow Completed',
            message: `Workflow "${instance.templateName}" has been completed`,
            entityType: 'workflow_instance',
            entityId: instanceId,
            link: `/workflows/instances/${instanceId}`,
            triggeredBy: actorId,
          });
        } else if (nextStepIndex < instance.steps.length && ownerId !== actorId) {
          // Next step is ready
          const nextStep = instance.steps[nextStepIndex];
          await notificationService.send({
            organizationId,
            userId: ownerId,
            type: 'workflow_step_ready',
            title: 'Workflow Step Ready',
            message: `Step "${nextStep.stepName}" is ready in workflow "${instance.templateName}"`,
            entityType: 'workflow_instance',
            entityId: instanceId,
            link: `/workflows/instances/${instanceId}`,
            triggeredBy: actorId,
          });
        }
      } catch (err) {
        console.error('[WorkflowService] Failed to send workflow step notification:', err);
      }
    }

    return instance;
  }

  async skipStep(
    instanceId: string,
    organizationId: string,
    stepId: string,
    reason: string,
    actorId: string
  ): Promise<WorkflowInstanceDocument> {
    const instance = await WorkflowInstanceModel.findOne({ _id: instanceId, organizationId });
    if (!instance) {
      throw new NotFoundError('Workflow instance');
    }

    if (instance.status !== 'active') {
      throw new ValidationError(`Cannot skip step on ${instance.status} workflow`);
    }

    const stepIndex = instance.steps.findIndex((s) => s.stepId === stepId);
    if (stepIndex === -1) {
      throw new NotFoundError('Workflow step');
    }

    const step = instance.steps[stepIndex];
    if (step.status === 'completed') {
      throw new ValidationError('Step already completed');
    }

    // Skip current step
    step.status = 'skipped';
    step.completedAt = new Date();
    step.completedBy = actorId as any;
    step.metadata = { ...step.metadata, skipReason: reason };

    // Move to next step or complete workflow
    const nextStepIndex = stepIndex + 1;
    if (nextStepIndex < instance.steps.length) {
      instance.currentStepIndex = nextStepIndex;
      instance.steps[nextStepIndex].status = 'in_progress';
      instance.steps[nextStepIndex].startedAt = new Date();
    } else {
      instance.status = 'completed';
      instance.completedAt = new Date();
    }

    await instance.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'workflow_step.skip',
      entityType: 'workflow_instance',
      entityId: instanceId,
      metadata: { stepId, stepName: step.stepName, reason },
    });

    return instance;
  }

  async cancelWorkflow(
    instanceId: string,
    organizationId: string,
    reason: string,
    actorId: string
  ): Promise<WorkflowInstanceDocument> {
    const instance = await WorkflowInstanceModel.findOne({ _id: instanceId, organizationId });
    if (!instance) {
      throw new NotFoundError('Workflow instance');
    }

    if (instance.status !== 'active' && instance.status !== 'paused') {
      throw new ValidationError(`Cannot cancel ${instance.status} workflow`);
    }

    instance.status = 'cancelled';
    instance.cancelledAt = new Date();
    instance.cancelReason = reason;

    await instance.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'workflow_instance.cancel',
      entityType: 'workflow_instance',
      entityId: instanceId,
      metadata: { reason },
    });

    // Send notification to workflow owner
    const ownerId = instance.ownerId?.toString();
    if (ownerId && ownerId !== actorId) {
      try {
        const actor = await UserModel.findById(actorId);
        const actorName = actor ? `${actor.firstName} ${actor.lastName}` : 'Someone';

        await notificationService.send({
          organizationId,
          userId: ownerId,
          type: 'workflow_failed',
          title: 'Workflow Cancelled',
          message: `${actorName} cancelled workflow "${instance.templateName}"${reason ? `: ${reason}` : ''}`,
          entityType: 'workflow_instance',
          entityId: instanceId,
          link: `/workflows/instances/${instanceId}`,
          triggeredBy: actorId,
        });
      } catch (err) {
        console.error('[WorkflowService] Failed to send workflow cancelled notification:', err);
      }
    }

    return instance;
  }

  async pauseWorkflow(
    instanceId: string,
    organizationId: string,
    actorId: string
  ): Promise<WorkflowInstanceDocument> {
    const instance = await WorkflowInstanceModel.findOne({ _id: instanceId, organizationId });
    if (!instance) {
      throw new NotFoundError('Workflow instance');
    }

    if (instance.status !== 'active') {
      throw new ValidationError(`Cannot pause ${instance.status} workflow`);
    }

    instance.status = 'paused';
    await instance.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'workflow_instance.pause',
      entityType: 'workflow_instance',
      entityId: instanceId,
      metadata: {},
    });

    return instance;
  }

  async resumeWorkflow(
    instanceId: string,
    organizationId: string,
    actorId: string
  ): Promise<WorkflowInstanceDocument> {
    const instance = await WorkflowInstanceModel.findOne({ _id: instanceId, organizationId });
    if (!instance) {
      throw new NotFoundError('Workflow instance');
    }

    if (instance.status !== 'paused') {
      throw new ValidationError(`Cannot resume ${instance.status} workflow`);
    }

    instance.status = 'active';
    await instance.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'workflow_instance.resume',
      entityType: 'workflow_instance',
      entityId: instanceId,
      metadata: {},
    });

    return instance;
  }

  async reassignWorkflow(
    instanceId: string,
    organizationId: string,
    newOwnerId: string,
    actorId: string
  ): Promise<WorkflowInstanceDocument> {
    const instance = await WorkflowInstanceModel.findOne({ _id: instanceId, organizationId });
    if (!instance) {
      throw new NotFoundError('Workflow instance');
    }

    const oldOwnerId = instance.ownerId?.toString();
    instance.ownerId = newOwnerId as any;
    await instance.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'workflow_instance.reassign',
      entityType: 'workflow_instance',
      entityId: instanceId,
      metadata: { oldOwnerId, newOwnerId },
    });

    return instance;
  }

  // ============ Stats ============

  async getInstanceCountsByStatus(organizationId: string): Promise<Map<string, number>> {
    const results = await WorkflowInstanceModel.aggregate([
      { $match: { organizationId: organizationId } },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    results.forEach((r) => {
      countMap.set(r._id, r.count);
    });

    return countMap;
  }

  async getInstanceCountsByTemplate(organizationId: string): Promise<Map<string, number>> {
    const results = await WorkflowInstanceModel.aggregate([
      { $match: { organizationId: organizationId } },
      { $group: { _id: '$templateId', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    results.forEach((r) => {
      countMap.set(r._id.toString(), r.count);
    });

    return countMap;
  }

  async getAverageCompletionTime(
    organizationId: string,
    templateId?: string
  ): Promise<number | null> {
    const match: any = {
      organizationId: organizationId,
      status: 'completed',
      completedAt: { $exists: true },
    };
    if (templateId) {
      match.templateId = templateId;
    }

    const result = await WorkflowInstanceModel.aggregate([
      { $match: match },
      {
        $project: {
          duration: { $subtract: ['$completedAt', '$startedAt'] },
        },
      },
      {
        $group: {
          _id: null,
          avgDuration: { $avg: '$duration' },
        },
      },
    ]);

    return result.length > 0 ? result[0].avgDuration : null;
  }
}

export const workflowService = new WorkflowService();
