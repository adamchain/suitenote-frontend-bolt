import type { Types } from 'mongoose';
import type { IndustryType } from '@standard/shared';
import { OrganizationModuleModel, type ModuleInstallStatus } from '../models/schemas/organizationModule.schema';
import { ModuleConfigModel } from '../models/schemas/moduleConfig.schema';
import { DEFAULT_MODULES, getModuleInstaller, type ModuleInstallConfig } from './modules';
import { businessAnalysisService, type BusinessAnalysisResult, type ModuleRecommendation } from '../services/businessAnalysis.service';

/**
 * Tenant Provisioning Service
 *
 * This service manages the provisioning lifecycle for new organizations.
 * When a user signs up, we:
 * 1. Create the organization record
 * 2. Start the provisioning process (this service)
 * 3. Install modules one by one
 * 4. Track progress in OrganizationModules collection
 * 5. Frontend polls for status updates
 */

export interface ProvisioningStatus {
  organizationId: string;
  status: 'pending' | 'in_progress' | 'completed' | 'failed';
  modules: Array<{
    moduleKey: string;
    moduleName: string;
    status: ModuleInstallStatus;
    installedAt?: Date;
    error?: string;
  }>;
  startedAt?: Date;
  completedAt?: Date;
  progress: number; // 0-100
}

export interface ProvisioningConfig {
  industry?: IndustryType;
  businessDescription?: string; // For AI analysis
  modules?: string[]; // Specific modules to install (defaults to DEFAULT_MODULES)
  moduleConfig?: ModuleInstallConfig; // Configuration from onboarding
  analysisResult?: BusinessAnalysisResult; // Pre-computed AI analysis (skips AI call)
}

class TenantProvisioningService {
  /**
   * Start provisioning for a new organization
   * This creates pending records for all modules, then starts installing them
   */
  async startProvisioning(
    organizationId: Types.ObjectId,
    config?: ProvisioningConfig
  ): Promise<void> {
    // Get AI analysis if we have a business description
    let analysis: BusinessAnalysisResult | undefined = config?.analysisResult;

    if (!analysis && config?.businessDescription) {
      try {
        analysis = await businessAnalysisService.analyzeBusinessDescription(
          config.businessDescription,
          config.industry
        );
      } catch (error) {
        console.error('AI analysis failed, using defaults:', error);
      }
    }

    // If no analysis yet, get defaults based on industry
    if (!analysis && config?.industry) {
      analysis = await businessAnalysisService.analyzeByIndustry(config.industry);
    }

    // Determine which modules to install
    let modulesToInstall: string[];
    let moduleRecommendations: ModuleRecommendation[] = [];

    if (analysis?.modules) {
      // Use AI-recommended modules that are enabled
      moduleRecommendations = analysis.modules;
      modulesToInstall = analysis.modules
        .filter(m => m.enabled)
        .map(m => m.moduleKey);
    } else {
      modulesToInstall = config?.modules || DEFAULT_MODULES;
    }

    // Create pending module records for enabled modules
    for (const moduleKey of modulesToInstall) {
      const installer = getModuleInstaller(moduleKey);
      if (!installer) continue;

      // Check if already exists
      const existing = await OrganizationModuleModel.findOne({
        organizationId,
        moduleKey,
      });

      if (!existing) {
        const recommendation = moduleRecommendations.find(r => r.moduleKey === moduleKey);
        await OrganizationModuleModel.create({
          organizationId,
          moduleKey,
          status: 'pending',
          config: {
            priority: recommendation?.priority || 'recommended',
            reason: recommendation?.reason || '',
          },
        });
      }
    }

    // Create ModuleConfig records for the sidebar (this is what the frontend reads)
    await this.createModuleConfigs(organizationId, analysis, modulesToInstall);

    // Start provisioning in the background (non-blocking)
    // Using setImmediate to not block the response
    setImmediate(() => {
      this.runProvisioning(organizationId, config, analysis).catch((error) => {
        console.error(`Provisioning failed for org ${organizationId}:`, error);
      });
    });
  }

  /**
   * Create ModuleConfig records for all core modules
   * This controls what appears in the sidebar
   */
  private async createModuleConfigs(
    organizationId: Types.ObjectId,
    analysis?: BusinessAnalysisResult,
    enabledModules?: string[]
  ): Promise<void> {
    // Core module definitions with sort order
    const coreModules: Array<{
      moduleId: string;
      singularDefault: string;
      pluralDefault: string;
      sortOrder: number;
    }> = [
      { moduleId: 'dashboard', singularDefault: 'Dashboard', pluralDefault: 'Dashboard', sortOrder: 0 },
      { moduleId: 'contacts', singularDefault: 'Contact', pluralDefault: 'Contacts', sortOrder: 1 },
      { moduleId: 'crm', singularDefault: 'CRM', pluralDefault: 'CRM', sortOrder: 2 },
      { moduleId: 'tasks', singularDefault: 'Task', pluralDefault: 'Tasks', sortOrder: 3 },
      { moduleId: 'calendar', singularDefault: 'Event', pluralDefault: 'Calendar', sortOrder: 4 },
      { moduleId: 'documents', singularDefault: 'File', pluralDefault: 'Files', sortOrder: 5 },
      { moduleId: 'workflows', singularDefault: 'Workflow', pluralDefault: 'Workflows', sortOrder: 6 },
      { moduleId: 'invoices', singularDefault: 'Invoice', pluralDefault: 'Invoices', sortOrder: 7 },
      { moduleId: 'appointments', singularDefault: 'Appointment', pluralDefault: 'Appointments', sortOrder: 8 },
      { moduleId: 'portal', singularDefault: 'Portal', pluralDefault: 'Portal', sortOrder: 9 },
    ];

    // Map module keys to moduleIds (some differ)
    const keyToModuleId: Record<string, string> = {
      contacts: 'contacts',
      crm: 'crm',
      tasks: 'tasks',
      calendar: 'calendar',
      files: 'documents',
      workflows: 'workflows',
      invoices: 'invoices',
      appointments: 'appointments',
      portal: 'portal',
    };

    for (const mod of coreModules) {
      // Check if this module should be enabled
      const isEnabled = mod.moduleId === 'dashboard' || // Dashboard always enabled
        (enabledModules?.some(key => keyToModuleId[key] === mod.moduleId));

      // Get terminology from analysis
      let singular = mod.singularDefault;
      let plural = mod.pluralDefault;

      if (analysis?.terminology) {
        if (mod.moduleId === 'contacts' && analysis.terminology.contactLabel) {
          singular = analysis.terminology.contactLabel.singular;
          plural = analysis.terminology.contactLabel.plural;
        }
        if (mod.moduleId === 'crm' && analysis.terminology.dealLabel) {
          // CRM uses deal terminology
          singular = analysis.terminology.dealLabel.singular;
          plural = analysis.terminology.dealLabel.plural;
        }
      }

      // Upsert the config
      await ModuleConfigModel.findOneAndUpdate(
        { organizationId, moduleId: mod.moduleId },
        {
          organizationId,
          moduleId: mod.moduleId,
          enabled: isEnabled,
          singularLabel: singular,
          pluralLabel: plural,
          sortOrder: mod.sortOrder,
          customFields: [],
          customTabs: [],
        },
        { upsert: true, new: true }
      );
    }
  }

  /**
   * Run the actual provisioning process
   * This installs modules sequentially to avoid race conditions
   */
  private async runProvisioning(
    organizationId: Types.ObjectId,
    config?: ProvisioningConfig,
    analysis?: BusinessAnalysisResult
  ): Promise<void> {
    // Get modules that were actually created as pending
    const pendingModules = await OrganizationModuleModel.find({
      organizationId,
      status: 'pending',
    });

    const modulesToInstall = pendingModules.length > 0
      ? pendingModules.map(m => m.moduleKey)
      : (config?.modules || DEFAULT_MODULES);

    // Build module config from analysis
    const moduleConfig: ModuleInstallConfig = config?.moduleConfig || {};

    if (analysis) {
      // Pass pipeline stages
      if (analysis.pipelineStages) {
        moduleConfig.pipelineStages = analysis.pipelineStages;
      }
      // Pass lifecycle stages
      if (analysis.lifecycleStages) {
        moduleConfig.lifecycleStatuses = analysis.lifecycleStages;
      }
      // Pass event types
      if (analysis.eventTypes) {
        moduleConfig.eventTypes = analysis.eventTypes;
      }
      // Pass document types
      if (analysis.documentTypes) {
        moduleConfig.documentTypes = analysis.documentTypes;
      }
    }

    for (const moduleKey of modulesToInstall) {
      const installer = getModuleInstaller(moduleKey);
      if (!installer) continue;

      try {
        // Mark module as installing
        await OrganizationModuleModel.findOneAndUpdate(
          { organizationId, moduleKey },
          { status: 'installing' }
        );

        // Run the installer with AI-enhanced config
        const result = await installer.install(
          organizationId,
          moduleConfig,
          analysis?.suggestedIndustry || config?.industry
        );

        if (result.success) {
          // Mark as installed
          await OrganizationModuleModel.findOneAndUpdate(
            { organizationId, moduleKey },
            {
              status: 'installed',
              installedAt: new Date(),
              seedData: result.seedData,
            }
          );
        } else {
          // Mark as failed
          await OrganizationModuleModel.findOneAndUpdate(
            { organizationId, moduleKey },
            {
              status: 'failed',
              failedAt: new Date(),
              failureReason: result.error,
            }
          );
        }

        // Small delay between modules for more natural animation
        await new Promise((resolve) => setTimeout(resolve, 200));
      } catch (error) {
        // Mark as failed on exception
        await OrganizationModuleModel.findOneAndUpdate(
          { organizationId, moduleKey },
          {
            status: 'failed',
            failedAt: new Date(),
            failureReason: error instanceof Error ? error.message : 'Unknown error',
          }
        );
      }
    }
  }

  /**
   * Get the current provisioning status for an organization
   */
  async getProvisioningStatus(organizationId: Types.ObjectId): Promise<ProvisioningStatus> {
    const modules = await OrganizationModuleModel.find({ organizationId }).sort({ createdAt: 1 });

    if (modules.length === 0) {
      return {
        organizationId: organizationId.toString(),
        status: 'pending',
        modules: [],
        progress: 0,
      };
    }

    // Calculate overall status
    const installedCount = modules.filter((m) => m.status === 'installed').length;
    const failedCount = modules.filter((m) => m.status === 'failed').length;
    const installingCount = modules.filter((m) => m.status === 'installing').length;

    let status: ProvisioningStatus['status'];
    if (failedCount > 0 && installedCount + failedCount === modules.length) {
      status = 'failed';
    } else if (installedCount === modules.length) {
      status = 'completed';
    } else if (installingCount > 0 || installedCount > 0) {
      status = 'in_progress';
    } else {
      status = 'pending';
    }

    // Calculate progress
    const progress = Math.round((installedCount / modules.length) * 100);

    // Find start and end times
    const startedAt = modules.length > 0 ? modules[0].createdAt : undefined;
    const completedAt =
      status === 'completed'
        ? modules.reduce((latest, m) => {
            const date = m.installedAt || m.createdAt;
            return date > latest ? date : latest;
          }, new Date(0))
        : undefined;

    // Map module data
    const installer = DEFAULT_MODULES.reduce((acc, key) => {
      const inst = getModuleInstaller(key);
      if (inst) acc[key] = inst.moduleName;
      return acc;
    }, {} as Record<string, string>);

    return {
      organizationId: organizationId.toString(),
      status,
      modules: modules.map((m) => ({
        moduleKey: m.moduleKey,
        moduleName: installer[m.moduleKey] || m.moduleKey,
        status: m.status,
        installedAt: m.installedAt,
        error: m.failureReason,
      })),
      startedAt,
      completedAt,
      progress,
    };
  }

  /**
   * Check if provisioning is complete for an organization
   */
  async isProvisioningComplete(organizationId: Types.ObjectId): Promise<boolean> {
    const status = await this.getProvisioningStatus(organizationId);
    return status.status === 'completed';
  }

  /**
   * Retry failed module installations
   */
  async retryFailedModules(
    organizationId: Types.ObjectId,
    config?: ProvisioningConfig
  ): Promise<void> {
    const failedModules = await OrganizationModuleModel.find({
      organizationId,
      status: 'failed',
    });

    for (const module of failedModules) {
      const installer = getModuleInstaller(module.moduleKey);
      if (!installer) continue;

      try {
        // Mark as installing
        await OrganizationModuleModel.findOneAndUpdate(
          { organizationId, moduleKey: module.moduleKey },
          { status: 'installing', failureReason: undefined }
        );

        // Run the installer
        const result = await installer.install(
          organizationId,
          config?.moduleConfig,
          config?.industry
        );

        if (result.success) {
          await OrganizationModuleModel.findOneAndUpdate(
            { organizationId, moduleKey: module.moduleKey },
            {
              status: 'installed',
              installedAt: new Date(),
              seedData: result.seedData,
            }
          );
        } else {
          await OrganizationModuleModel.findOneAndUpdate(
            { organizationId, moduleKey: module.moduleKey },
            {
              status: 'failed',
              failedAt: new Date(),
              failureReason: result.error,
            }
          );
        }
      } catch (error) {
        await OrganizationModuleModel.findOneAndUpdate(
          { organizationId, moduleKey: module.moduleKey },
          {
            status: 'failed',
            failedAt: new Date(),
            failureReason: error instanceof Error ? error.message : 'Unknown error',
          }
        );
      }
    }
  }
}

export const tenantProvisioningService = new TenantProvisioningService();
