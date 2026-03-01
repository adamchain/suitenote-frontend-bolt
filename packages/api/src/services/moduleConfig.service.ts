import { ModuleConfigModel, ModuleConfigDocument } from '../models/schemas/moduleConfig.schema';
import { CustomModuleModel, CustomModuleDocument } from '../models/schemas/customModule.schema';
import { CustomModuleRecordModel } from '../models/schemas/customModuleRecord.schema';
import { RelationshipModel } from '../models/schemas/relationship.schema';
import { LabelConfigModel, LabelConfigDocument } from '../models/schemas/labelConfig.schema';
import { NotFoundError, ConflictError } from '../utils/errors';
import { auditService } from './audit.service';
import type {
  CoreModuleId,
  ModuleConfig,
  CustomModule,
  LabelConfig,
  CustomFieldDefinition,
  CustomTabDefinition,
  CustomRelationshipConfig,
  IndustryType,
  INDUSTRY_DEFAULTS,
} from '@standard/shared';

// Default module configuration
const DEFAULT_MODULE_CONFIG: Record<CoreModuleId, { singular: string; plural: string; sortOrder: number }> = {
  dashboard: { singular: 'Dashboard', plural: 'Dashboard', sortOrder: 0 },
  emails: { singular: 'Email', plural: 'Emails', sortOrder: 1 },
  crm: { singular: 'CRM', plural: 'CRM', sortOrder: 2 },
  messages: { singular: 'Message', plural: 'Messages', sortOrder: 3 },
  tools: { singular: 'Tool', plural: 'Tools', sortOrder: 4 },
  forms: { singular: 'Form', plural: 'Forms', sortOrder: 5 },
  financials: { singular: 'Financial', plural: 'Financials', sortOrder: 6 },
  contacts: { singular: 'Contact', plural: 'Contacts', sortOrder: 7 },
  assets: { singular: 'Asset', plural: 'Assets', sortOrder: 8 },
  tasks: { singular: 'Task', plural: 'Tasks', sortOrder: 9 },
  calendar: { singular: 'Event', plural: 'Calendar', sortOrder: 10 },
  appointments: { singular: 'Appointment', plural: 'Appointments', sortOrder: 11 },
  files: { singular: 'File', plural: 'Files', sortOrder: 12 },
  invoices: { singular: 'Invoice', plural: 'Invoices', sortOrder: 13 },
  workflows: { singular: 'Workflow', plural: 'Workflows', sortOrder: 14 },
  reports: { singular: 'Report', plural: 'Reports', sortOrder: 15 },
  portal: { singular: 'Client Portal', plural: 'Client Portal', sortOrder: 16 },
  signatures: { singular: 'E-Signature', plural: 'E-Signatures', sortOrder: 17 },
  meetings: { singular: 'Meeting', plural: 'Meetings', sortOrder: 18 },
  tickets: { singular: 'Ticket', plural: 'Tickets', sortOrder: 19 },
  projects: { singular: 'Project', plural: 'Projects', sortOrder: 20 },
};

interface CreateModuleConfigInput {
  moduleId: CoreModuleId;
  enabled?: boolean;
  singularLabel: string;
  pluralLabel: string;
  icon?: string;
  sortOrder?: number;
  customFields?: CustomFieldDefinition[];
  customTabs?: CustomTabDefinition[];
}

interface UpdateModuleConfigInput {
  enabled?: boolean;
  singularLabel?: string;
  pluralLabel?: string;
  icon?: string;
  sortOrder?: number;
  customFields?: CustomFieldDefinition[];
  customTabs?: CustomTabDefinition[];
}

interface CreateCustomModuleInput {
  name: string;
  singularLabel: string;
  pluralLabel: string;
  description?: string;
  icon?: string;
  color?: string;
  sortOrder?: number;
  fields?: CustomFieldDefinition[];
  allowedRelationships?: CustomRelationshipConfig[];
  tabs?: CustomTabDefinition[];
}

interface UpdateCustomModuleInput extends Partial<CreateCustomModuleInput> {
  enabled?: boolean;
}

class ModuleConfigService {
  // ==========================================
  // MODULE CONFIGURATION (Core Modules)
  // ==========================================

  // Get all module configs for an organization
  // If no configs exist, initialize with defaults
  async getModuleConfigs(organizationId: string): Promise<ModuleConfigDocument[]> {
    const configs = await ModuleConfigModel.find({ organizationId }).sort({ sortOrder: 1 });

    // If no configs exist, create defaults
    if (configs.length === 0) {
      console.log(`[ModuleConfig] No configs found for org ${organizationId}, creating defaults`);
      const newConfigs: ModuleConfigDocument[] = [];

      for (const [moduleId, defaults] of Object.entries(DEFAULT_MODULE_CONFIG)) {
        const config = await ModuleConfigModel.create({
          organizationId,
          moduleId,
          enabled: true,
          singularLabel: defaults.singular,
          pluralLabel: defaults.plural,
          sortOrder: defaults.sortOrder,
          customFields: [],
          customTabs: [],
        });
        newConfigs.push(config);
      }

      return newConfigs.sort((a, b) => a.sortOrder - b.sortOrder);
    }

    return configs;
  }

  // Get or create module config (with defaults if not exists)
  async getModuleConfig(organizationId: string, moduleId: CoreModuleId): Promise<ModuleConfigDocument> {
    let config = await ModuleConfigModel.findOne({ organizationId, moduleId });

    if (!config) {
      // Create with defaults
      const defaults = DEFAULT_MODULE_CONFIG[moduleId];
      config = await ModuleConfigModel.create({
        organizationId,
        moduleId,
        enabled: true,
        singularLabel: defaults.singular,
        pluralLabel: defaults.plural,
        sortOrder: defaults.sortOrder,
        customFields: [],
        customTabs: [],
      });
    }

    return config;
  }

  // Initialize module configs for new organization based on industry
  async initializeForOrganization(organizationId: string, industry: IndustryType): Promise<ModuleConfigDocument[]> {
    const configs: ModuleConfigDocument[] = [];

    // Import industry defaults dynamically to avoid circular dependency
    const { INDUSTRY_DEFAULTS } = await import('@standard/shared');
    const industryDefaults = INDUSTRY_DEFAULTS[industry] || {};

    for (const [moduleId, defaults] of Object.entries(DEFAULT_MODULE_CONFIG)) {
      const industryLabels = industryDefaults[moduleId as CoreModuleId];

      const config = await ModuleConfigModel.create({
        organizationId,
        moduleId,
        enabled: true,
        singularLabel: industryLabels?.singular || defaults.singular,
        pluralLabel: industryLabels?.plural || defaults.plural,
        sortOrder: defaults.sortOrder,
        customFields: [],
        customTabs: [],
      });

      configs.push(config);
    }

    return configs;
  }

  // Update module config
  async updateModuleConfig(
    organizationId: string,
    moduleId: CoreModuleId,
    input: UpdateModuleConfigInput,
    actorId: string
  ): Promise<ModuleConfigDocument> {
    // Get or create the config first
    let config = await this.getModuleConfig(organizationId, moduleId);

    // Update fields
    if (input.enabled !== undefined) config.enabled = input.enabled;
    if (input.singularLabel !== undefined) config.singularLabel = input.singularLabel;
    if (input.pluralLabel !== undefined) config.pluralLabel = input.pluralLabel;
    if (input.icon !== undefined) config.icon = input.icon;
    if (input.sortOrder !== undefined) config.sortOrder = input.sortOrder;
    if (input.customFields !== undefined) config.customFields = input.customFields;
    if (input.customTabs !== undefined) config.customTabs = input.customTabs;

    await config.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'module_config.update',
      entityType: 'module_config',
      entityId: config._id.toString(),
      metadata: { moduleId, changes: input },
    });

    return config;
  }

  // Bulk update module configs (for reordering)
  async bulkUpdateModuleConfigs(
    organizationId: string,
    updates: Array<{ moduleId: CoreModuleId; sortOrder: number; enabled?: boolean }>,
    actorId: string
  ): Promise<ModuleConfigDocument[]> {
    const configs: ModuleConfigDocument[] = [];

    for (const update of updates) {
      const config = await this.updateModuleConfig(
        organizationId,
        update.moduleId,
        { sortOrder: update.sortOrder, enabled: update.enabled },
        actorId
      );
      configs.push(config);
    }

    return configs;
  }

  // ==========================================
  // CUSTOM MODULES
  // ==========================================

  // Get all custom modules for an organization
  async getCustomModules(organizationId: string): Promise<CustomModuleDocument[]> {
    return CustomModuleModel.find({ organizationId }).sort({ sortOrder: 1 });
  }

  // Get custom module by ID
  async getCustomModuleById(organizationId: string, id: string): Promise<CustomModuleDocument> {
    const module = await CustomModuleModel.findOne({ _id: id, organizationId });
    if (!module) {
      throw new NotFoundError('Custom module');
    }
    return module;
  }

  // Get custom module by name
  async getCustomModuleByName(organizationId: string, name: string): Promise<CustomModuleDocument | null> {
    return CustomModuleModel.findOne({ organizationId, name });
  }

  // Create custom module
  async createCustomModule(
    organizationId: string,
    input: CreateCustomModuleInput,
    actorId: string
  ): Promise<CustomModuleDocument> {
    // Check for duplicate name
    const existing = await this.getCustomModuleByName(organizationId, input.name);
    if (existing) {
      throw new ConflictError('A module with this name already exists');
    }

    const module = await CustomModuleModel.create({
      organizationId,
      name: input.name,
      singularLabel: input.singularLabel,
      pluralLabel: input.pluralLabel,
      description: input.description,
      icon: input.icon,
      color: input.color || '#6366f1',
      sortOrder: input.sortOrder ?? 100,
      enabled: true,
      fields: input.fields || [],
      allowedRelationships: input.allowedRelationships || [],
      tabs: input.tabs || [],
    });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'custom_module.create',
      entityType: 'custom_module',
      entityId: module._id.toString(),
      metadata: { name: input.name },
    });

    return module;
  }

  // Update custom module
  async updateCustomModule(
    organizationId: string,
    id: string,
    input: UpdateCustomModuleInput,
    actorId: string
  ): Promise<CustomModuleDocument> {
    const module = await this.getCustomModuleById(organizationId, id);

    // Check for name conflict if renaming
    if (input.name && input.name !== module.name) {
      const existing = await this.getCustomModuleByName(organizationId, input.name);
      if (existing) {
        throw new ConflictError('A module with this name already exists');
      }
    }

    // Update fields
    if (input.name !== undefined) module.name = input.name;
    if (input.singularLabel !== undefined) module.singularLabel = input.singularLabel;
    if (input.pluralLabel !== undefined) module.pluralLabel = input.pluralLabel;
    if (input.description !== undefined) module.description = input.description;
    if (input.icon !== undefined) module.icon = input.icon;
    if (input.color !== undefined) module.color = input.color;
    if (input.sortOrder !== undefined) module.sortOrder = input.sortOrder;
    if (input.enabled !== undefined) module.enabled = input.enabled;
    if (input.fields !== undefined) module.fields = input.fields;
    if (input.allowedRelationships !== undefined) module.allowedRelationships = input.allowedRelationships;
    if (input.tabs !== undefined) module.tabs = input.tabs;

    await module.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'custom_module.update',
      entityType: 'custom_module',
      entityId: id,
      metadata: { changes: input },
    });

    return module;
  }

  // Delete custom module
  async deleteCustomModule(
    organizationId: string,
    id: string,
    actorId: string
  ): Promise<void> {
    const module = await this.getCustomModuleById(organizationId, id);

    // Delete all records for this module
    const deletedRecordsResult = await CustomModuleRecordModel.deleteMany({
      organizationId,
      moduleName: module.name,
    });

    // Clean up all relationships involving this module (by module name)
    await RelationshipModel.deleteMany({
      organizationId,
      $or: [
        { fromEntityType: module.name },
        { toEntityType: module.name },
      ],
    });

    // Delete the module itself
    await CustomModuleModel.deleteOne({ _id: id, organizationId });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'custom_module.delete',
      entityType: 'custom_module',
      entityId: id,
      metadata: {
        name: module.name,
        deletedRecords: deletedRecordsResult.deletedCount,
      },
    });
  }

  // ==========================================
  // LABEL CONFIGURATION
  // ==========================================

  // Get label config for organization
  async getLabelConfig(organizationId: string): Promise<LabelConfigDocument> {
    let config = await LabelConfigModel.findOne({ organizationId });

    if (!config) {
      // Create empty config
      config = await LabelConfigModel.create({
        organizationId,
        labels: {},
        statusLabels: {},
        fieldLabels: {},
      });
    }

    return config;
  }

  // Update label config
  async updateLabelConfig(
    organizationId: string,
    input: Partial<Pick<LabelConfig, 'labels' | 'statusLabels' | 'fieldLabels'>>,
    actorId: string
  ): Promise<LabelConfigDocument> {
    const config = await this.getLabelConfig(organizationId);

    if (input.labels !== undefined) {
      config.labels = input.labels as any;
    }
    if (input.statusLabels !== undefined) {
      config.statusLabels = input.statusLabels as any;
    }
    if (input.fieldLabels !== undefined) {
      config.fieldLabels = input.fieldLabels as any;
    }

    await config.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'label_config.update',
      entityType: 'label_config',
      entityId: config._id.toString(),
      metadata: { changes: input },
    });

    return config;
  }

  // ==========================================
  // HELPERS
  // ==========================================

  // Get resolved label for a module (checks config, falls back to default)
  async getModuleLabel(organizationId: string, moduleId: CoreModuleId, form: 'singular' | 'plural'): Promise<string> {
    const config = await ModuleConfigModel.findOne({ organizationId, moduleId });

    if (config) {
      return form === 'singular' ? config.singularLabel : config.pluralLabel;
    }

    const defaults = DEFAULT_MODULE_CONFIG[moduleId];
    return form === 'singular' ? defaults.singular : defaults.plural;
  }

  // Get all enabled modules (core + custom) for navigation
  async getEnabledModules(organizationId: string): Promise<Array<{
    id: string;
    type: 'core' | 'custom';
    singularLabel: string;
    pluralLabel: string;
    icon?: string;
    sortOrder: number;
  }>> {
    const [coreConfigs, customModules] = await Promise.all([
      ModuleConfigModel.find({ organizationId, enabled: true }).sort({ sortOrder: 1 }),
      CustomModuleModel.find({ organizationId, enabled: true }).sort({ sortOrder: 1 }),
    ]);

    const modules = [
      ...coreConfigs.map((c) => ({
        id: c.moduleId,
        type: 'core' as const,
        singularLabel: c.singularLabel,
        pluralLabel: c.pluralLabel,
        icon: c.icon,
        sortOrder: c.sortOrder,
      })),
      ...customModules.map((m) => ({
        id: m.name,
        type: 'custom' as const,
        singularLabel: m.singularLabel,
        pluralLabel: m.pluralLabel,
        icon: m.icon,
        sortOrder: m.sortOrder,
      })),
    ];

    return modules.sort((a, b) => a.sortOrder - b.sortOrder);
  }
}

export const moduleConfigService = new ModuleConfigService();
