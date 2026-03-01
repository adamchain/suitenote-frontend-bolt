import type { Types } from 'mongoose';
import type { IndustryType } from '@standard/shared';
import { ModuleConfigModel } from '../../models/schemas/moduleConfig.schema';
import type { ModuleInstaller, ModuleInstallConfig, ModuleInstallResult } from './base.installer';

// Note: In a full implementation, we would create workflow templates here
// For now, we just enable the module - workflow templates can be complex
// and are better created through the UI or imported

export class WorkflowsInstaller implements ModuleInstaller {
  readonly moduleKey = 'workflows';
  readonly moduleName = 'Workflows & Automation';

  async install(
    organizationId: Types.ObjectId,
    _config?: ModuleInstallConfig,
    _industry?: IndustryType
  ): Promise<ModuleInstallResult> {
    try {
      // Create or update workflows module config
      await ModuleConfigModel.findOneAndUpdate(
        { organizationId, moduleId: 'workflows' },
        {
          organizationId,
          moduleId: 'workflows',
          enabled: true,
          singularLabel: 'Workflow',
          pluralLabel: 'Workflows',
          sortOrder: 5,
          customFields: [],
          customTabs: [],
        },
        { upsert: true, new: true }
      );

      return {
        success: true,
        moduleKey: this.moduleKey,
        seedData: {
          workflowTemplatesCount: 0,
        },
      };
    } catch (error) {
      return {
        success: false,
        moduleKey: this.moduleKey,
        seedData: {},
        error: error instanceof Error ? error.message : 'Unknown error',
      };
    }
  }
}

export const workflowsInstaller = new WorkflowsInstaller();
