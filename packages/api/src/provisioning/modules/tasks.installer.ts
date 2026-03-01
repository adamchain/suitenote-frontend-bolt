import type { Types } from 'mongoose';
import type { IndustryType } from '@standard/shared';
import { ModuleConfigModel } from '../../models/schemas/moduleConfig.schema';
import type { ModuleInstaller, ModuleInstallConfig, ModuleInstallResult } from './base.installer';

/**
 * Industry-specific task labels
 */
const INDUSTRY_TASK_LABELS: Record<IndustryType, { singular: string; plural: string }> = {
  property_management: { singular: 'Work Order', plural: 'Work Orders' },
  real_estate: { singular: 'Task', plural: 'Tasks' },
  home_services: { singular: 'Job', plural: 'Jobs' },
  professional_services: { singular: 'Matter', plural: 'Matters' },
  behavioral_health: { singular: 'Action Item', plural: 'Action Items' },
  legal: { singular: 'Matter', plural: 'Matters' },
  accounting: { singular: 'Task', plural: 'Tasks' },
  fitness_wellness: { singular: 'Task', plural: 'Tasks' },
  auto_repair: { singular: 'Service', plural: 'Services' },
  salon: { singular: 'Task', plural: 'Tasks' },
  coworking: { singular: 'Task', plural: 'Tasks' },
  financial_services: { singular: 'Task', plural: 'Tasks' },
  other: { singular: 'Task', plural: 'Tasks' },
};

export class TasksInstaller implements ModuleInstaller {
  readonly moduleKey = 'tasks';
  readonly moduleName = 'Tasks & Operations';

  async install(
    organizationId: Types.ObjectId,
    _config?: ModuleInstallConfig,
    industry?: IndustryType
  ): Promise<ModuleInstallResult> {
    try {
      const labels = INDUSTRY_TASK_LABELS[industry || 'other'];

      // Create or update tasks module config
      await ModuleConfigModel.findOneAndUpdate(
        { organizationId, moduleId: 'tasks' },
        {
          organizationId,
          moduleId: 'tasks',
          enabled: true,
          singularLabel: labels.singular,
          pluralLabel: labels.plural,
          sortOrder: 2,
          customFields: [],
          customTabs: [],
        },
        { upsert: true, new: true }
      );

      return {
        success: true,
        moduleKey: this.moduleKey,
        seedData: {},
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

export const tasksInstaller = new TasksInstaller();
