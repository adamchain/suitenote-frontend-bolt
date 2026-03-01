import type { Types } from 'mongoose';
import type { IndustryType } from '@standard/shared';
import { DocumentTypeModel } from '../../models/schemas/documentType.schema';
import { ModuleConfigModel } from '../../models/schemas/moduleConfig.schema';
import type { ModuleInstaller, ModuleInstallConfig, ModuleInstallResult } from './base.installer';

/**
 * Default document types if none provided
 */
const DEFAULT_DOCUMENT_TYPES = [
  { name: 'contract', label: 'Contract' },
  { name: 'invoice', label: 'Invoice' },
  { name: 'proposal', label: 'Proposal' },
  { name: 'other', label: 'Other' },
];

/**
 * Industry-specific document types
 */
const INDUSTRY_DOCUMENT_TYPES: Record<IndustryType, Array<{ name: string; label: string }>> = {
  property_management: [
    { name: 'lease', label: 'Lease Agreement' },
    { name: 'management_agreement', label: 'Management Agreement' },
    { name: 'inspection_report', label: 'Inspection Report' },
    { name: 'notice', label: 'Notice' },
    { name: 'invoice', label: 'Invoice' },
  ],
  real_estate: [
    { name: 'listing_agreement', label: 'Listing Agreement' },
    { name: 'purchase_agreement', label: 'Purchase Agreement' },
    { name: 'disclosure', label: 'Disclosure' },
    { name: 'contract', label: 'Contract' },
  ],
  home_services: [
    { name: 'estimate', label: 'Estimate' },
    { name: 'invoice', label: 'Invoice' },
    { name: 'work_order', label: 'Work Order' },
    { name: 'photo', label: 'Job Photo' },
  ],
  professional_services: [
    { name: 'proposal', label: 'Proposal' },
    { name: 'contract', label: 'Contract' },
    { name: 'deliverable', label: 'Deliverable' },
    { name: 'report', label: 'Report' },
  ],
  behavioral_health: [
    { name: 'intake_form', label: 'Intake Form' },
    { name: 'consent', label: 'Consent Form' },
    { name: 'treatment_plan', label: 'Treatment Plan' },
    { name: 'progress_note', label: 'Progress Note' },
  ],
  legal: [
    { name: 'retainer_agreement', label: 'Retainer Agreement' },
    { name: 'pleading', label: 'Pleading' },
    { name: 'contract', label: 'Contract' },
    { name: 'correspondence', label: 'Correspondence' },
  ],
  accounting: [
    { name: 'engagement_letter', label: 'Engagement Letter' },
    { name: 'tax_return', label: 'Tax Return' },
    { name: 'financial_statement', label: 'Financial Statement' },
    { name: 'invoice', label: 'Invoice' },
  ],
  fitness_wellness: [
    { name: 'waiver', label: 'Waiver' },
    { name: 'membership_agreement', label: 'Membership Agreement' },
    { name: 'health_form', label: 'Health Form' },
    { name: 'program', label: 'Program' },
  ],
  auto_repair: [
    { name: 'estimate', label: 'Repair Estimate' },
    { name: 'invoice', label: 'Invoice' },
    { name: 'inspection_report', label: 'Inspection Report' },
    { name: 'warranty', label: 'Warranty' },
  ],
  salon: [
    { name: 'intake_form', label: 'Client Intake' },
    { name: 'consent', label: 'Consent Form' },
    { name: 'invoice', label: 'Invoice' },
  ],
  coworking: [
    { name: 'membership_agreement', label: 'Membership Agreement' },
    { name: 'invoice', label: 'Invoice' },
    { name: 'house_rules', label: 'House Rules' },
  ],
  financial_services: [
    { name: 'application', label: 'Application' },
    { name: 'disclosure', label: 'Disclosure' },
    { name: 'statement', label: 'Statement' },
    { name: 'contract', label: 'Contract' },
  ],
  other: DEFAULT_DOCUMENT_TYPES,
};

export class FilesInstaller implements ModuleInstaller {
  readonly moduleKey = 'files';
  readonly moduleName = 'Files & Documents';

  async install(
    organizationId: Types.ObjectId,
    config?: ModuleInstallConfig,
    industry?: IndustryType
  ): Promise<ModuleInstallResult> {
    try {
      const industryKey = industry || 'other';
      const documentTypes = config?.documentTypes || INDUSTRY_DOCUMENT_TYPES[industryKey] || DEFAULT_DOCUMENT_TYPES;
      let documentTypesCreated = 0;

      // Check if document types already exist
      const existingTypes = await DocumentTypeModel.countDocuments({ organizationId });

      if (existingTypes === 0) {
        // Create document types
        for (const dt of documentTypes) {
          await DocumentTypeModel.create({
            organizationId,
            name: dt.name,
            label: dt.label,
            defaultVisibility: 'internal',
            isActive: true,
          });
          documentTypesCreated++;
        }
      }

      // Create or update files module config
      await ModuleConfigModel.findOneAndUpdate(
        { organizationId, moduleId: 'files' },
        {
          organizationId,
          moduleId: 'files',
          enabled: true,
          singularLabel: 'File',
          pluralLabel: 'Files',
          sortOrder: 4,
          customFields: [],
          customTabs: [],
        },
        { upsert: true, new: true }
      );

      return {
        success: true,
        moduleKey: this.moduleKey,
        seedData: {
          documentTypesCount: documentTypesCreated,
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

export const filesInstaller = new FilesInstaller();
