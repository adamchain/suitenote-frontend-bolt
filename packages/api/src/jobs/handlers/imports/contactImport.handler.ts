/**
 * Contact Import Handler
 */

import { ContactModel } from '../../../models/schemas/contact.schema';
import { UsageCountersModel } from '../../../models/schemas/usageCounters.schema';
import { ContactLifecycleConfigModel } from '../../../models/schemas/contactLifecycleConfig.schema';
import { OrganizationModel } from '../../../models/schemas/organization.schema';
import { BaseImportHandler, ImportContext, TransformedRecord, ValidationResult } from './baseHandler';
import * as transforms from '../../../services/import/transforms';
import { getPlanLimits, type PlanId } from '@standard/shared';

export class ContactImportHandler extends BaseImportHandler {
  entityType = 'contacts';
  requiredFields: string[] = []; // At least one of name/email/phone required
  optionalFields = [
    'firstName', 'lastName', 'fullName', 'email', 'phone',
    'company', 'title', 'street1', 'street2', 'city',
    'state', 'postalCode', 'country', 'notes', 'website', 'birthday'
  ];

  /**
   * Custom validation for contacts - need at least one identifier
   */
  validate(record: TransformedRecord, context: ImportContext): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Need at least one of: name, email, or phone
    const hasName = record.firstName || record.lastName || record.fullName;
    const hasEmail = record.email;
    const hasPhone = record.phone;

    if (!hasName && !hasEmail && !hasPhone) {
      errors.push('Contact must have at least a name, email, or phone number');
    }

    // Validate email if present
    if (record.email && !transforms.isValidEmail(record.email)) {
      warnings.push(`Invalid email format: ${record.email}`);
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Find duplicate contact by email or phone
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
        'attributes.email': transforms.normalizeEmail(record.email),
      });
    }

    // Match by phone
    if (duplicateMatchFields.includes('phone') && record.phone) {
      const phoneDigits = transforms.getPhoneDigits(record.phone);
      if (phoneDigits.length >= 7) {
        orConditions.push({
          'attributes.phone': { $regex: phoneDigits.slice(-7) },
        });
      }
    }

    if (orConditions.length === 0) {
      return null;
    }

    return ContactModel.findOne({
      organizationId,
      $or: orConditions,
    });
  }

  /**
   * Create a new contact
   */
  async create(
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any> {
    const { organizationId, userId, job } = context;

    // Check plan limits
    const org = await OrganizationModel.findById(organizationId).select('subscription').lean();
    const planId = org?.subscription?.planId as PlanId | undefined;
    const planLimits = getPlanLimits(planId);

    const counters = await UsageCountersModel.findOne({ organizationId });
    if (counters && counters.contactCount >= planLimits.maxContacts) {
      throw new Error(`Contact limit reached (${planLimits.maxContacts.toLocaleString()} max)`);
    }

    // Get contact type from options or default
    const contactType = job.options.contactType || 'client';

    // Get initial status from lifecycle config
    let contactStatus = 'new';
    const lifecycleConfig = await ContactLifecycleConfigModel.findOne({
      organizationId,
      contactType,
    });

    if (lifecycleConfig) {
      const initialState = lifecycleConfig.states.find((s: any) => s.isInitial);
      if (initialState) {
        contactStatus = initialState.name;
      }
    }

    // Build attributes
    const attributes: Record<string, any> = {};

    // Name handling - if no firstName/lastName but we have fullName
    if (record.fullName && !record.firstName && !record.lastName) {
      const names = transforms.parseFullName(record.fullName);
      attributes.firstName = names.firstName;
      attributes.lastName = names.lastName;
    } else {
      if (record.firstName) attributes.firstName = record.firstName;
      if (record.lastName) attributes.lastName = record.lastName;
    }

    // If still no name, use email prefix or phone
    if (!attributes.firstName && !attributes.lastName) {
      if (record.email) {
        const emailPrefix = record.email.split('@')[0];
        attributes.firstName = emailPrefix;
        attributes.lastName = '(Imported)';
      } else if (record.phone) {
        attributes.firstName = record.phone;
        attributes.lastName = '(Imported)';
      } else {
        attributes.firstName = '(Unknown)';
        attributes.lastName = '(Imported)';
      }
    }

    // Other attributes
    if (record.email) attributes.email = transforms.normalizeEmail(record.email);
    if (record.phone) attributes.phone = transforms.normalizePhone(record.phone);
    if (record.company) attributes.company = record.company;
    if (record.title) attributes.title = record.title;
    if (record.website) attributes.website = transforms.normalizeUrl(record.website);
    if (record.notes) attributes.notes = record.notes;
    if (record.birthday) attributes.birthday = transforms.parseDate(record.birthday);

    // Address
    if (record.street1 || record.city || record.state || record.postalCode || record.country) {
      attributes.address = {
        street1: record.street1 || '',
        street2: record.street2 || '',
        city: record.city || '',
        state: record.state || '',
        postalCode: record.postalCode || '',
        country: record.country || '',
      };
    }

    // Create contact
    const contact = await ContactModel.create({
      organizationId,
      contactType,
      status: contactStatus,
      attributes,
    });

    // Update usage counters
    await UsageCountersModel.updateOne(
      { organizationId },
      { $inc: { contactCount: 1 } }
    );

    return contact;
  }

  /**
   * Update an existing contact
   */
  async update(
    existing: any,
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any> {
    const updates: Record<string, any> = {};

    // Update attributes that have values
    if (record.firstName) updates['attributes.firstName'] = record.firstName;
    if (record.lastName) updates['attributes.lastName'] = record.lastName;
    if (record.email) updates['attributes.email'] = transforms.normalizeEmail(record.email);
    if (record.phone) updates['attributes.phone'] = transforms.normalizePhone(record.phone);
    if (record.company) updates['attributes.company'] = record.company;
    if (record.title) updates['attributes.title'] = record.title;
    if (record.website) updates['attributes.website'] = transforms.normalizeUrl(record.website);
    if (record.notes) updates['attributes.notes'] = record.notes;
    if (record.birthday) updates['attributes.birthday'] = transforms.parseDate(record.birthday);

    // Address updates
    if (record.street1) updates['attributes.address.street1'] = record.street1;
    if (record.street2) updates['attributes.address.street2'] = record.street2;
    if (record.city) updates['attributes.address.city'] = record.city;
    if (record.state) updates['attributes.address.state'] = record.state;
    if (record.postalCode) updates['attributes.address.postalCode'] = record.postalCode;
    if (record.country) updates['attributes.address.country'] = record.country;

    if (Object.keys(updates).length > 0) {
      await ContactModel.updateOne(
        { _id: existing._id },
        { $set: updates }
      );
    }

    return existing;
  }
}

// Export singleton instance
export const contactImportHandler = new ContactImportHandler();
