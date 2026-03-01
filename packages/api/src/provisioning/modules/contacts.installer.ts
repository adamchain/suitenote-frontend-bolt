import type { Types } from 'mongoose';
import type { IndustryType } from '@standard/shared';
import { ContactLifecycleConfigModel } from '../../models/schemas/contactLifecycleConfig.schema';
import { ModuleConfigModel } from '../../models/schemas/moduleConfig.schema';
import type { ModuleInstaller, ModuleInstallConfig, ModuleInstallResult } from './base.installer';

/**
 * Default lifecycle statuses if none provided
 */
const DEFAULT_LIFECYCLE_STATUSES = [
  { value: 'lead', label: 'Lead' },
  { value: 'qualified', label: 'Qualified' },
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
];

/**
 * Default contact types if none provided
 */
const DEFAULT_CONTACT_TYPES: Array<{ name?: string; value?: string; label: string }> = [
  { name: 'customer', label: 'Customer' },
];

/**
 * Industry-specific contact type labels
 */
const INDUSTRY_CONTACT_LABELS: Record<IndustryType, { singular: string; plural: string }> = {
  property_management: { singular: 'Tenant', plural: 'Tenants' },
  real_estate: { singular: 'Client', plural: 'Clients' },
  home_services: { singular: 'Customer', plural: 'Customers' },
  professional_services: { singular: 'Client', plural: 'Clients' },
  behavioral_health: { singular: 'Patient', plural: 'Patients' },
  legal: { singular: 'Client', plural: 'Clients' },
  accounting: { singular: 'Client', plural: 'Clients' },
  fitness_wellness: { singular: 'Member', plural: 'Members' },
  auto_repair: { singular: 'Customer', plural: 'Customers' },
  salon: { singular: 'Client', plural: 'Clients' },
  coworking: { singular: 'Member', plural: 'Members' },
  financial_services: { singular: 'Client', plural: 'Clients' },
  other: { singular: 'Contact', plural: 'Contacts' },
};

export class ContactsInstaller implements ModuleInstaller {
  readonly moduleKey = 'contacts';
  readonly moduleName = 'Contacts';

  async install(
    organizationId: Types.ObjectId,
    config?: ModuleInstallConfig,
    industry?: IndustryType
  ): Promise<ModuleInstallResult> {
    try {
      // Normalize contact types - support both `name` and `value` formats
      const rawContactTypes = config?.contactTypes || DEFAULT_CONTACT_TYPES;
      const contactTypes = rawContactTypes.map(ct => ({
        name: ct.name || ct.value || 'customer',
        label: ct.label,
      }));
      const lifecycleStatuses = config?.lifecycleStatuses || DEFAULT_LIFECYCLE_STATUSES;
      const labels = INDUSTRY_CONTACT_LABELS[industry || 'other'];

      // Create lifecycle configs for each contact type
      let lifecycleCount = 0;

      for (const ct of contactTypes) {
        const existingConfig = await ContactLifecycleConfigModel.findOne({
          organizationId,
          contactType: ct.name,
        });

        if (!existingConfig) {
          await ContactLifecycleConfigModel.create({
            organizationId,
            contactType: ct.name,
            states: lifecycleStatuses.map((s, i) => ({
              name: s.value,
              label: s.label,
              order: i,
              isInitial: i === 0,
              isFinal: i === lifecycleStatuses.length - 1,
              allowedTransitions: i < lifecycleStatuses.length - 1
                ? [lifecycleStatuses[i + 1].value]
                : [],
            })),
          });
          lifecycleCount++;
        }
      }

      // Create a default lifecycle config if not already exists
      const defaultExists = await ContactLifecycleConfigModel.findOne({
        organizationId,
        contactType: 'default',
      });

      if (!defaultExists) {
        await ContactLifecycleConfigModel.create({
          organizationId,
          contactType: 'default',
          states: lifecycleStatuses.map((s, i) => ({
            name: s.value,
            label: s.label,
            order: i,
            isInitial: i === 0,
            isFinal: i === lifecycleStatuses.length - 1,
            allowedTransitions: i < lifecycleStatuses.length - 1
              ? [lifecycleStatuses[i + 1].value]
              : [],
          })),
        });
        lifecycleCount++;
      }

      // Create or update module config
      await ModuleConfigModel.findOneAndUpdate(
        { organizationId, moduleId: 'contacts' },
        {
          organizationId,
          moduleId: 'contacts',
          enabled: true,
          singularLabel: labels.singular,
          pluralLabel: labels.plural,
          sortOrder: 0,
          customFields: [],
          customTabs: [],
        },
        { upsert: true, new: true }
      );

      return {
        success: true,
        moduleKey: this.moduleKey,
        seedData: {
          lifecycleStatesCount: lifecycleCount,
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

export const contactsInstaller = new ContactsInstaller();
