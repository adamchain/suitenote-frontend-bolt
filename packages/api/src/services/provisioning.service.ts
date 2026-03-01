import { ContactLifecycleConfigModel } from '../models/schemas/contactLifecycleConfig.schema';
import { PipelineStageModel } from '../models/schemas/pipelineStage.schema';
import { DocumentTypeModel } from '../models/schemas/documentType.schema';
import { ModuleConfigModel } from '../models/schemas/moduleConfig.schema';
import { EventTypeModel } from '../models/schemas/eventType.schema';
import type { CoreModuleId } from '@standard/shared';

interface DemoConfiguration {
  businessName?: string;
  businessDescription?: string;
  industry?: string;
  niche?: string;
  modules?: { moduleId: string; singularLabel: string; pluralLabel: string }[];
  contactTypes?: { name: string; label: string; states: string[] }[];
  lifecycleStatuses?: { value: string; label: string }[];
  pipelineStages?: { name: string; description: string }[];
  forms?: { name: string; category: string; fields: any[] }[];
  documentTypes?: { name: string; label: string; description?: string }[];
  workflows?: { name: string; description?: string; triggerType?: string }[];
  customModules?: { name: string; singularLabel: string; pluralLabel: string; description?: string; fields?: any[] }[];
  teamRoles?: { name: string; permissions: string }[];
}

interface IndustryPreset {
  contactTypes?: { value: string; label: string }[];
  lifecycleStatuses?: { value: string; label: string }[];
  pipelineStages?: { name: string; description?: string }[];
  documentTypes?: { name: string; label?: string }[];
  eventTypes?: { name: string; duration?: number; color?: string }[];
}

class ProvisioningService {
  /**
   * Provision organization data based on demoConfig from setup-chat
   */
  async provisionWithDemoConfig(
    organizationId: string,
    demoConfig: DemoConfiguration | null | undefined,
    preset: IndustryPreset
  ): Promise<void> {
    console.log(`[Provisioning] Starting for org ${organizationId} with config:`,
      demoConfig ? 'custom' : 'default preset');

    // 1. Create Contact Types / Lifecycle Configs
    const contactTypes = demoConfig?.contactTypes || preset.contactTypes || [
      { value: 'client', label: 'Client' },
      { value: 'lead', label: 'Lead' },
    ];

    const lifecycleStatuses = demoConfig?.lifecycleStatuses || preset.lifecycleStatuses || [
      { value: 'new', label: 'New' },
      { value: 'active', label: 'Active' },
      { value: 'inactive', label: 'Inactive' },
    ];

    for (const ct of contactTypes) {
      const contactTypeValue = typeof ct === 'object' && 'name' in ct ? ct.name : ct.value;
      const states = typeof ct === 'object' && 'states' in ct && ct.states
        ? ct.states
        : lifecycleStatuses.map(s => s.value);

      try {
        await ContactLifecycleConfigModel.create({
          organizationId,
          contactType: contactTypeValue,
          states: states.map((s: string, i: number) => ({
            name: typeof s === 'string' ? s : (s as any).value,
            label: typeof s === 'string' ? s.charAt(0).toUpperCase() + s.slice(1) : (s as any).label,
            order: i,
            isInitial: i === 0,
            isFinal: i === states.length - 1,
            allowedTransitions: i < states.length - 1 ? [states[i + 1]] : [],
          })),
        });
      } catch (err) {
        console.error(`[Provisioning] Failed to create contact type ${contactTypeValue}:`, err);
      }
    }

    // Also create default lifecycle
    try {
      await ContactLifecycleConfigModel.create({
        organizationId,
        contactType: 'default',
        states: lifecycleStatuses.map((s, i) => ({
          name: s.value,
          label: s.label,
          order: i,
          isInitial: i === 0,
          isFinal: i === lifecycleStatuses.length - 1,
          allowedTransitions: i < lifecycleStatuses.length - 1 ? [lifecycleStatuses[i + 1].value] : [],
        })),
      });
    } catch (err) {
      // May already exist
    }

    // 2. Create Pipeline Stages
    const pipelineStages = demoConfig?.pipelineStages || preset.pipelineStages || [
      { name: 'New', description: 'New opportunity' },
      { name: 'Contacted', description: 'Initial contact made' },
      { name: 'Qualified', description: 'Opportunity qualified' },
      { name: 'Proposal', description: 'Proposal sent' },
      { name: 'Won', description: 'Deal closed' },
    ];

    const stageColors = ['#3B82F6', '#6366F1', '#8B5CF6', '#A855F7', '#D946EF', '#EC4899', '#10B981'];

    for (let i = 0; i < pipelineStages.length; i++) {
      try {
        await PipelineStageModel.create({
          organizationId,
          name: pipelineStages[i].name,
          order: i,
          isActive: true,
          metadata: {
            description: pipelineStages[i].description || '',
            color: stageColors[i % stageColors.length],
          },
        });
      } catch (err) {
        console.error(`[Provisioning] Failed to create pipeline stage ${pipelineStages[i].name}:`, err);
      }
    }

    // 3. Create Document Types
    const documentTypes = demoConfig?.documentTypes || preset.documentTypes || [
      { name: 'contract', label: 'Contract' },
      { name: 'proposal', label: 'Proposal' },
      { name: 'invoice', label: 'Invoice' },
    ];

    for (const dt of documentTypes) {
      try {
        await DocumentTypeModel.create({
          organizationId,
          name: dt.name,
          label: dt.label || dt.name,
          defaultVisibility: 'internal',
          isActive: true,
        });
      } catch (err) {
        console.error(`[Provisioning] Failed to create document type ${dt.name}:`, err);
      }
    }

    // 4. Create Event Types
    const eventTypes = preset.eventTypes || [
      { name: 'Meeting', duration: 60, color: '#3B82F6' },
      { name: 'Call', duration: 30, color: '#10B981' },
      { name: 'Follow-up', duration: 15, color: '#F59E0B' },
    ];

    for (const et of eventTypes) {
      try {
        await EventTypeModel.create({
          organizationId,
          name: et.name,
          label: et.name,
          defaultDuration: et.duration || 60,
          color: et.color || '#3B82F6',
          allowedParticipantTypes: ['internal', 'contact'],
          requiresResource: false,
          reminderDefaults: [],
          isActive: true,
        });
      } catch (err) {
        console.error(`[Provisioning] Failed to create event type ${et.name}:`, err);
      }
    }

    // 5. Create Module Configs based on demoConfig modules
    const modules = demoConfig?.modules || [
      { moduleId: 'contacts', singularLabel: 'Contact', pluralLabel: 'Contacts' },
      { moduleId: 'tasks', singularLabel: 'Task', pluralLabel: 'Tasks' },
      { moduleId: 'calendar', singularLabel: 'Event', pluralLabel: 'Calendar' },
      { moduleId: 'files', singularLabel: 'File', pluralLabel: 'Files' },
    ];

    const createdModules = new Set<string>();

    for (let i = 0; i < modules.length; i++) {
      const mod = modules[i];
      // Map frontend IDs to core IDs
      let coreId: CoreModuleId;
      switch (mod.moduleId) {
        case 'crm':
          coreId = 'contacts';
          break;
        case 'documents':
          coreId = 'files';
          break;
        case 'scheduling':
          coreId = 'calendar';
          break;
        case 'financial':
          coreId = 'invoices';
          break;
        default:
          coreId = mod.moduleId as CoreModuleId;
      }

      if (createdModules.has(coreId)) continue;

      try {
        await ModuleConfigModel.create({
          organizationId,
          moduleId: coreId,
          enabled: true,
          singularLabel: mod.singularLabel,
          pluralLabel: mod.pluralLabel,
          sortOrder: i,
          customFields: [],
          customTabs: [],
        });
        createdModules.add(coreId);
      } catch (err) {
        console.error(`[Provisioning] Failed to create module config ${coreId}:`, err);
      }
    }

    console.log(`[Provisioning] Complete for org ${organizationId}`);
  }
}

export const provisioningService = new ProvisioningService();
