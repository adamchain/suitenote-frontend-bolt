/**
 * Lead Import Handler
 */

import { LeadModel } from '../../../models/schemas/lead.schema';
import { UserModel } from '../../../models/schemas/user.schema';
import { BaseImportHandler, ImportContext, TransformedRecord, ValidationResult } from './baseHandler';
import * as transforms from '../../../services/import/transforms';

export class LeadImportHandler extends BaseImportHandler {
  entityType = 'leads';
  requiredFields: string[] = []; // At least one identifier required
  optionalFields = [
    'firstName', 'lastName', 'fullName', 'email', 'phone',
    'company', 'title', 'source', 'status', 'estimatedValue',
    'industry', 'website', 'notes', 'assignedTo',
    'street1', 'city', 'state', 'postalCode', 'country'
  ];

  // Valid lead statuses
  private validStatuses = ['new', 'contacted', 'qualified', 'unqualified', 'converted'];

  /**
   * Validate lead record - need at least one identifier
   */
  validate(record: TransformedRecord, context: ImportContext): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Need at least one of: name, email, phone, or company
    const hasName = record.firstName || record.lastName || record.fullName;
    const hasEmail = record.email;
    const hasPhone = record.phone;
    const hasCompany = record.company;

    if (!hasName && !hasEmail && !hasPhone && !hasCompany) {
      errors.push('Lead must have at least a name, email, phone, or company');
    }

    // Validate email if present
    if (record.email && !transforms.isValidEmail(record.email)) {
      warnings.push('Invalid email format');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Find duplicate lead by email or phone
   */
  async findDuplicate(
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any | null> {
    const { organizationId, job } = context;
    const duplicateMatchFields = job.options.duplicateMatchFields || ['email', 'phone'];

    const orConditions: any[] = [];

    // Match by email
    if (duplicateMatchFields.includes('email') && record.email) {
      orConditions.push({
        email: transforms.normalizeEmail(record.email),
      });
    }

    // Match by phone
    if (duplicateMatchFields.includes('phone') && record.phone) {
      const phoneDigits = transforms.getPhoneDigits(record.phone);
      if (phoneDigits.length >= 7) {
        orConditions.push({
          phone: { $regex: phoneDigits.slice(-7) },
        });
      }
    }

    if (orConditions.length === 0) {
      return null;
    }

    return LeadModel.findOne({
      organizationId,
      $or: orConditions,
    });
  }

  /**
   * Create a new lead
   */
  async create(
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any> {
    const { organizationId, userId, job } = context;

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

    // Handle name
    let firstName = record.firstName || '';
    let lastName = record.lastName || '';
    if (record.fullName && !firstName && !lastName) {
      const names = transforms.parseFullName(record.fullName);
      firstName = names.firstName;
      lastName = names.lastName;
    }

    // Fallback for missing name
    if (!firstName && !lastName) {
      if (record.company) {
        firstName = record.company;
        lastName = '(Lead)';
      } else if (record.email) {
        firstName = record.email.split('@')[0];
        lastName = '(Lead)';
      } else if (record.phone) {
        firstName = record.phone;
        lastName = '(Lead)';
      }
    }

    // Map status
    let status = job.options.leadStatus || 'new';
    if (record.status) {
      const normalizedStatus = record.status.toLowerCase().trim();
      if (this.validStatuses.includes(normalizedStatus)) {
        status = normalizedStatus;
      }
    }

    // Build lead data
    const leadData: Record<string, any> = {
      organizationId,
      firstName,
      lastName,
      email: record.email ? transforms.normalizeEmail(record.email) : null,
      phone: record.phone ? transforms.normalizePhone(record.phone) : null,
      company: record.company || null,
      title: record.title || null,
      source: record.source || 'import',
      status,
      estimatedValue: record.estimatedValue ? transforms.parseCurrency(record.estimatedValue) : null,
      industry: record.industry || null,
      website: record.website ? transforms.normalizeUrl(record.website) : null,
      notes: record.notes || null,
      createdBy: userId,
    };

    // Address
    if (record.street1 || record.city || record.state || record.postalCode) {
      leadData.address = {
        street1: record.street1 || '',
        city: record.city || '',
        state: record.state || '',
        postalCode: record.postalCode || '',
        country: record.country || '',
      };
    }

    if (assignedUserId) {
      leadData.assignedTo = assignedUserId;
    }

    // Create lead
    const lead = await LeadModel.create(leadData);

    return lead;
  }

  /**
   * Update an existing lead
   */
  async update(
    existing: any,
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any> {
    const updates: Record<string, any> = {};

    if (record.firstName) updates.firstName = record.firstName;
    if (record.lastName) updates.lastName = record.lastName;
    if (record.email) updates.email = transforms.normalizeEmail(record.email);
    if (record.phone) updates.phone = transforms.normalizePhone(record.phone);
    if (record.company) updates.company = record.company;
    if (record.title) updates.title = record.title;
    if (record.source) updates.source = record.source;
    if (record.status) {
      const normalizedStatus = record.status.toLowerCase().trim();
      if (this.validStatuses.includes(normalizedStatus)) {
        updates.status = normalizedStatus;
      }
    }
    if (record.estimatedValue) {
      updates.estimatedValue = transforms.parseCurrency(record.estimatedValue);
    }
    if (record.industry) updates.industry = record.industry;
    if (record.website) updates.website = transforms.normalizeUrl(record.website);
    if (record.notes) updates.notes = record.notes;

    if (Object.keys(updates).length > 0) {
      await LeadModel.updateOne({ _id: existing._id }, { $set: updates });
    }

    return existing;
  }
}

// Export singleton instance
export const leadImportHandler = new LeadImportHandler();
