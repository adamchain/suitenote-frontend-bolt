import { WorkflowTemplateModel } from '../../models/schemas/workflowTemplate.schema';

/**
 * Process workflow templates with trigger.type === 'scheduled'.
 * Template trigger.config may contain: { cron?: string, subjectType?: string, ... }.
 * For each active scheduled template we could start instances for matching subjects;
 * for now we only log that the job ran and how many templates are scheduled.
 * Full implementation would: parse cron from config, find subjects (e.g. contacts created in last 24h), start instance per subject.
 */
export async function processScheduledWorkflows(): Promise<{ templatesFound: number; instancesStarted: number; errors: string[] }> {
  const templates = await WorkflowTemplateModel.find({
    isActive: true,
    'trigger.type': 'scheduled',
  }).lean();

  const errors: string[] = [];
  let instancesStarted = 0;

  for (const template of templates) {
    try {
      // Optional: read trigger.config for cron expression and subject query.
      // If config has subjectType and a way to get subject IDs (e.g. "newContactsLastDay"), start instances.
      const config = (template.trigger as { config?: Record<string, unknown> })?.config || {};
      const subjectType = (config.subjectType as string) || 'contact';
      // Placeholder: start 0 instances. To implement: e.g. find contacts created in last 24h, start one instance per contact
      // via workflowService.startWorkflow({ organizationId, templateId, subjectType, subjectId }, CRON_ACTOR_ID).
      void subjectType;
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      errors.push(`Template ${template._id}: ${msg}`);
      console.error('[cron] scheduledWorkflows: failed for template', template._id, err);
    }
  }

  return { templatesFound: templates.length, instancesStarted, errors };
}
