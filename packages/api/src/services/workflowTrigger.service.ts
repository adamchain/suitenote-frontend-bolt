import { workflowService } from './workflow.service';
import { TaskModel } from '../models/schemas/task.schema';
import { LeadModel } from '../models/schemas/lead.schema';
import { ContactModel } from '../models/schemas/contact.schema';

/**
 * WorkflowTriggerService handles event-based workflow triggers.
 * When an entity is created/updated/etc., this service finds matching
 * workflow templates and starts workflow instances for them.
 */

export type TriggerType =
  | 'task_created'
  | 'task_completed'
  | 'task_overdue'
  | 'contact_created'
  | 'contact_updated'
  | 'contact_state_change'
  | 'lead_created'
  | 'deal_stage_change'
  | 'deal_won'
  | 'deal_lost'
  | 'invoice_created'
  | 'invoice_paid'
  | 'invoice_overdue'
  | 'document_uploaded'
  | 'document_signed'
  | 'event_created'
  | 'event_completed'
  | 'meeting_created'
  | 'meeting_completed'
  | 'form_submitted';

interface TriggerContext {
  organizationId: string;
  actorId: string;
  // The entity that triggered the workflow
  entityId: string;
  entityType: 'task' | 'contact' | 'lead' | 'invoice' | 'document' | 'event' | 'meeting' | 'form_submission';
  // Additional context data
  metadata?: Record<string, unknown>;
  // For task triggers, the related entity (lead, contact, etc.)
  relatedEntityId?: string;
  relatedEntityType?: 'lead' | 'contact' | 'asset' | 'event' | 'document' | 'invoice';
}

class WorkflowTriggerService {
  /**
   * Fire a workflow trigger. This will:
   * 1. Find all active workflow templates that match this trigger type
   * 2. Filter by allowed subject types
   * 3. Start a workflow instance for each matching template
   */
  async fire(triggerType: TriggerType, context: TriggerContext): Promise<void> {
    try {
      console.log(`[WorkflowTrigger] Firing trigger: ${triggerType}`, {
        entityId: context.entityId,
        entityType: context.entityType,
        relatedEntityId: context.relatedEntityId,
        relatedEntityType: context.relatedEntityType,
      });

      // Determine the subject for the workflow based on the trigger
      const { subjectId, subjectType } = await this.resolveSubject(triggerType, context);

      if (!subjectId || !subjectType) {
        console.log(`[WorkflowTrigger] No subject resolved for trigger ${triggerType}, skipping`);
        return;
      }

      // Find matching workflow templates
      console.log(`[WorkflowTrigger] Looking for templates with trigger=${triggerType}, subjectType=${subjectType}, orgId=${context.organizationId}`);

      const templates = await workflowService.getTemplatesByTrigger(
        context.organizationId,
        triggerType,
        subjectType
      );

      if (templates.length === 0) {
        console.log(`[WorkflowTrigger] No matching templates for trigger ${triggerType} with subjectType ${subjectType}`);
        return;
      }

      console.log(`[WorkflowTrigger] Found ${templates.length} matching template(s)`);

      // Start a workflow instance for each matching template
      for (const template of templates) {
        try {
          // Check trigger config conditions if any
          if (!this.checkTriggerConditions(template.trigger, context)) {
            console.log(`[WorkflowTrigger] Template ${template.name} conditions not met, skipping`);
            continue;
          }

          console.log(`[WorkflowTrigger] Starting workflow: ${template.name}`);

          await workflowService.startWorkflow(
            {
              organizationId: context.organizationId,
              templateId: template._id.toString(),
              subjectId,
              subjectType,
              metadata: {
                triggeredBy: triggerType,
                triggerEntityId: context.entityId,
                triggerEntityType: context.entityType,
                ...context.metadata,
              },
            },
            context.actorId
          );

          console.log(`[WorkflowTrigger] Successfully started workflow: ${template.name}`);
        } catch (err) {
          console.error(`[WorkflowTrigger] Failed to start workflow ${template.name}:`, err);
          // Continue with other templates even if one fails
        }
      }
    } catch (err) {
      console.error(`[WorkflowTrigger] Error firing trigger ${triggerType}:`, err);
      // Don't throw - workflow triggers should not block the main operation
    }
  }

  /**
   * Resolve the subject (entity) for the workflow based on trigger type and context.
   * For task_created on a lead, the subject is the lead, not the task.
   */
  private async resolveSubject(
    triggerType: TriggerType,
    context: TriggerContext
  ): Promise<{ subjectId: string | null; subjectType: string | null }> {
    switch (triggerType) {
      case 'task_created':
      case 'task_completed':
      case 'task_overdue': {
        // For task triggers, the subject is the related entity (lead, contact, etc.)
        if (context.relatedEntityId && context.relatedEntityType) {
          return {
            subjectId: context.relatedEntityId,
            subjectType: context.relatedEntityType,
          };
        }
        // If no related entity, try to get it from the task
        const task = await TaskModel.findById(context.entityId);
        if (task) {
          if (task.leadId) {
            return { subjectId: task.leadId.toString(), subjectType: 'lead' };
          }
          if (task.contactId) {
            return { subjectId: task.contactId.toString(), subjectType: 'contact' };
          }
          if (task.assetId) {
            return { subjectId: task.assetId.toString(), subjectType: 'asset' };
          }
        }
        // If task has no linked entity, use the task itself as the subject
        return { subjectId: context.entityId, subjectType: 'task' };
      }

      case 'lead_created':
      case 'deal_stage_change':
      case 'deal_won':
      case 'deal_lost':
        return { subjectId: context.entityId, subjectType: 'lead' };

      case 'contact_created':
      case 'contact_updated':
      case 'contact_state_change':
        return { subjectId: context.entityId, subjectType: 'contact' };

      case 'invoice_created':
      case 'invoice_paid':
      case 'invoice_overdue':
        // For invoices, subject could be the contact
        return { subjectId: context.relatedEntityId || null, subjectType: context.relatedEntityType || null };

      case 'meeting_created':
      case 'meeting_completed':
        return { subjectId: context.entityId, subjectType: 'meeting' };

      case 'event_created':
      case 'event_completed':
        return { subjectId: context.entityId, subjectType: 'event' };

      case 'document_uploaded':
      case 'document_signed':
        return { subjectId: context.relatedEntityId || null, subjectType: context.relatedEntityType || null };

      case 'form_submitted':
        return { subjectId: context.relatedEntityId || null, subjectType: context.relatedEntityType || null };

      default:
        return { subjectId: null, subjectType: null };
    }
  }

  /**
   * Check if trigger conditions are met (e.g., specific field values)
   */
  private checkTriggerConditions(
    trigger: { type: string; config?: Record<string, unknown> },
    context: TriggerContext
  ): boolean {
    // If no config or conditions, always match
    if (!trigger.config) return true;

    const config = trigger.config;

    // Check entity type filter if specified
    if (config.entityType && config.entityType !== context.relatedEntityType) {
      return false;
    }

    // Check specific conditions based on metadata
    if (config.conditions && Array.isArray(config.conditions)) {
      for (const condition of config.conditions as Array<{ field: string; operator: string; value: unknown }>) {
        const metadataValue = context.metadata?.[condition.field];

        switch (condition.operator) {
          case 'equals':
            if (metadataValue !== condition.value) return false;
            break;
          case 'not_equals':
            if (metadataValue === condition.value) return false;
            break;
          case 'contains':
            if (typeof metadataValue !== 'string' || !metadataValue.includes(String(condition.value))) return false;
            break;
          case 'exists':
            if (metadataValue === undefined || metadataValue === null) return false;
            break;
        }
      }
    }

    return true;
  }
}

export const workflowTriggerService = new WorkflowTriggerService();
