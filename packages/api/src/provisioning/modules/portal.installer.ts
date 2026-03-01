import type { Types } from 'mongoose';
import type { IndustryType, PORTAL_CAPABILITIES } from '@standard/shared';
import { RoleModel } from '../../models/schemas/role.schema';
import { ModuleConfigModel } from '../../models/schemas/moduleConfig.schema';
import type { ModuleInstaller, ModuleInstallConfig, ModuleInstallResult } from './base.installer';

/**
 * Default portal capabilities for external users
 */
const DEFAULT_PORTAL_CAPABILITIES = [
  'view_contacts',
  'view_documents',
  'upload_documents',
  'view_schedule',
  'send_messages',
  'view_messages',
  'view_financials',
  'pay_invoice',
] as const;

export class PortalInstaller implements ModuleInstaller {
  readonly moduleKey = 'portal';
  readonly moduleName = 'Client Portal';

  async install(
    organizationId: Types.ObjectId,
    _config?: ModuleInstallConfig,
    _industry?: IndustryType
  ): Promise<ModuleInstallResult> {
    try {
      let rolesCreated = 0;

      // Check if portal role already exists
      const existingPortalRole = await RoleModel.findOne({
        organizationId,
        isPortalRole: true,
      });

      if (!existingPortalRole) {
        // Create default portal role
        await RoleModel.create({
          organizationId,
          name: 'Portal User',
          description: 'Default role for client portal access',
          capabilities: [...DEFAULT_PORTAL_CAPABILITIES],
          isSystem: true,
          isPortalRole: true,
        });
        rolesCreated++;
      }

      // Create or update portal module config
      await ModuleConfigModel.findOneAndUpdate(
        { organizationId, moduleId: 'portal' },
        {
          organizationId,
          moduleId: 'portal',
          enabled: true,
          singularLabel: 'Portal',
          pluralLabel: 'Portal',
          sortOrder: 6,
          customFields: [],
          customTabs: [],
        },
        { upsert: true, new: true }
      );

      return {
        success: true,
        moduleKey: this.moduleKey,
        seedData: {
          rolesCreated,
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

export const portalInstaller = new PortalInstaller();
