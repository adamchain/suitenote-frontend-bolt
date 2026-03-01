import type { Types } from 'mongoose';
import type { IndustryType } from '@standard/shared';
import { PipelineStageModel } from '../../models/schemas/pipelineStage.schema';
import { ModuleConfigModel } from '../../models/schemas/moduleConfig.schema';
import type { ModuleInstaller, ModuleInstallConfig, ModuleInstallResult } from './base.installer';
import { getStageColor } from './base.installer';

/**
 * Default pipeline stages if none provided
 */
const DEFAULT_PIPELINE_STAGES = [
  { name: 'New', description: 'New lead or opportunity' },
  { name: 'Contacted', description: 'Initial contact made' },
  { name: 'Qualified', description: 'Lead has been qualified' },
  { name: 'Proposal', description: 'Proposal or quote sent' },
  { name: 'Won', description: 'Deal closed successfully' },
  { name: 'Lost', description: 'Deal lost or closed' },
];

export class CrmInstaller implements ModuleInstaller {
  readonly moduleKey = 'crm';
  readonly moduleName = 'CRM & Pipeline';

  async install(
    organizationId: Types.ObjectId,
    config?: ModuleInstallConfig,
    _industry?: IndustryType
  ): Promise<ModuleInstallResult> {
    try {
      const pipelineStages = config?.pipelineStages || DEFAULT_PIPELINE_STAGES;
      let stagesCreated = 0;

      // Check if stages already exist
      const existingStages = await PipelineStageModel.countDocuments({ organizationId });

      if (existingStages === 0) {
        // Create pipeline stages
        for (let i = 0; i < pipelineStages.length; i++) {
          const stage = pipelineStages[i];
          await PipelineStageModel.create({
            organizationId,
            name: stage.name,
            order: i,
            isActive: true,
            metadata: {
              description: stage.description,
              color: getStageColor(i),
            },
          });
          stagesCreated++;
        }
      }

      // Create or update CRM module config
      await ModuleConfigModel.findOneAndUpdate(
        { organizationId, moduleId: 'crm' },
        {
          organizationId,
          moduleId: 'crm',
          enabled: true,
          singularLabel: 'Deal',
          pluralLabel: 'Pipeline',
          sortOrder: 1,
          customFields: [],
          customTabs: [],
        },
        { upsert: true, new: true }
      );

      return {
        success: true,
        moduleKey: this.moduleKey,
        seedData: {
          pipelineStagesCount: stagesCreated,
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

export const crmInstaller = new CrmInstaller();
