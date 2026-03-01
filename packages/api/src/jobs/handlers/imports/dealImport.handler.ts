/**
 * Deal Import Handler
 */

import { DealModel } from '../../../models/schemas/deal.schema';
import { ContactModel } from '../../../models/schemas/contact.schema';
import { UserModel } from '../../../models/schemas/user.schema';
import { BaseImportHandler, ImportContext, TransformedRecord, ValidationResult } from './baseHandler';
import * as transforms from '../../../services/import/transforms';
import { mapStatusValue } from '../../../services/import/fieldMapper';

export class DealImportHandler extends BaseImportHandler {
  entityType = 'deals';
  requiredFields = ['name'];
  optionalFields = [
    'value', 'stage', 'closeDate', 'contactEmail', 'contactName',
    'probability', 'source', 'description', 'assignedTo'
  ];

  // Default deal stages
  private defaultStages = ['lead', 'qualified', 'proposal', 'credit_review', 'documentation', 'funding', 'closed_won', 'closed_lost'];

  /**
   * Validate deal record
   */
  validate(record: TransformedRecord, context: ImportContext): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Deal name is required
    if (!record.name || String(record.name).trim() === '') {
      errors.push('Deal name is required');
    }

    // Validate value if present
    if (record.value !== undefined && record.value !== null) {
      const value = transforms.parseCurrency(record.value);
      if (isNaN(value)) {
        warnings.push('Invalid value format');
      }
    }

    // Validate probability if present
    if (record.probability !== undefined && record.probability !== null) {
      const prob = transforms.parsePercentage(record.probability);
      if (prob === null || prob < 0 || prob > 100) {
        warnings.push('Probability should be between 0 and 100');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Find duplicate deal by name and contact
   */
  async findDuplicate(
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any | null> {
    const { organizationId } = context;

    // Try to match by name
    const existing = await DealModel.findOne({
      organizationId,
      name: { $regex: new RegExp(`^${record.name}$`, 'i') },
    });

    return existing;
  }

  /**
   * Create a new deal
   */
  async create(
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any> {
    const { organizationId, userId, job } = context;

    // Look up contact if email or name provided
    let contactId = null;
    if (record.contactEmail) {
      const contact = await ContactModel.findOne({
        organizationId,
        'attributes.email': transforms.normalizeEmail(record.contactEmail),
      });
      if (contact) {
        contactId = contact._id;
      }
    } else if (record.contactName) {
      // Try to find by name
      const names = transforms.parseFullName(record.contactName);
      const contact = await ContactModel.findOne({
        organizationId,
        $or: [
          {
            'attributes.firstName': { $regex: new RegExp(names.firstName, 'i') },
            'attributes.lastName': { $regex: new RegExp(names.lastName, 'i') },
          },
        ],
      });
      if (contact) {
        contactId = contact._id;
      }
    }

    // Look up assigned user
    let assignedUserId = job.options.assignToUser || null;
    if (!assignedUserId && record.assignedTo) {
      const user = await UserModel.findOne({
        organizationId,
        $or: [
          { 'profile.firstName': { $regex: new RegExp(record.assignedTo, 'i') } },
          { email: { $regex: new RegExp(record.assignedTo, 'i') } },
        ],
      });
      if (user) {
        assignedUserId = user._id;
      }
    }

    // Map stage value
    let stage = job.options.dealStage || 'lead';
    if (record.stage) {
      const mappedStage = mapStatusValue(record.stage, 'deals', job.sourcePlatform);
      if (this.defaultStages.includes(mappedStage)) {
        stage = mappedStage;
      }
    }

    // Build deal data
    const dealData: Record<string, any> = {
      organizationId,
      name: record.name,
      stage,
      value: record.value ? transforms.parseCurrency(record.value) : 0,
      closeDate: record.closeDate ? transforms.parseDate(record.closeDate) : null,
      probability: record.probability ? transforms.parsePercentage(record.probability) : null,
      source: record.source || null,
      description: record.description || null,
      createdBy: userId,
    };

    if (contactId) {
      dealData.contactId = contactId;
    }

    if (assignedUserId) {
      dealData.assignedTo = assignedUserId;
    }

    // Create deal
    const deal = await DealModel.create(dealData);

    return deal;
  }

  /**
   * Update an existing deal
   */
  async update(
    existing: any,
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any> {
    const updates: Record<string, any> = {};

    if (record.value !== undefined) {
      updates.value = transforms.parseCurrency(record.value);
    }
    if (record.stage) {
      const mappedStage = mapStatusValue(record.stage, 'deals', context.job.sourcePlatform);
      if (this.defaultStages.includes(mappedStage)) {
        updates.stage = mappedStage;
      }
    }
    if (record.closeDate) {
      updates.closeDate = transforms.parseDate(record.closeDate);
    }
    if (record.probability !== undefined) {
      updates.probability = transforms.parsePercentage(record.probability);
    }
    if (record.source) {
      updates.source = record.source;
    }
    if (record.description) {
      updates.description = record.description;
    }

    if (Object.keys(updates).length > 0) {
      await DealModel.updateOne({ _id: existing._id }, { $set: updates });
    }

    return existing;
  }
}

// Export singleton instance
export const dealImportHandler = new DealImportHandler();
