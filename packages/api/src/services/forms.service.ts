import mongoose from 'mongoose';
import { FormSchemaModel, FormSchemaDoc, FormFieldDefinition, FormNotificationSettings } from '../models/schemas/formSchema.schema';
import { FormSubmissionModel, FormSubmissionDoc } from '../models/schemas/formSubmission.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { UserModel } from '../models/schemas/user.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { BrandingConfigModel } from '../models/schemas/brandingConfig.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import { emailService } from './email.service';
import { emailTemplate } from '../utils/emailTemplate';
import { formPreviewService } from './formPreview.service';
import type { PaginationParams } from '@standard/shared';

// ============ Interfaces ============

interface CreateFormSchemaInput {
  organizationId: string;
  name: string;
  description?: string;
  category: string;
  fields: FormFieldDefinition[];
  allowMultipleSubmissions?: boolean;
  requiresAuthentication?: boolean;
  submitButtonText?: string;
  successMessage?: string;
  redirectUrl?: string;
  mapToContactFields?: Record<string, string>;
  createContactOnSubmit?: boolean;
  triggerWorkflowTemplateId?: string;
  notificationSettings?: Partial<FormNotificationSettings>;
}

interface UpdateFormSchemaInput {
  name?: string;
  description?: string;
  category?: string;
  fields?: FormFieldDefinition[];
  allowMultipleSubmissions?: boolean;
  requiresAuthentication?: boolean;
  submitButtonText?: string;
  successMessage?: string;
  redirectUrl?: string;
  mapToContactFields?: Record<string, string>;
  createContactOnSubmit?: boolean;
  triggerWorkflowTemplateId?: string;
  notificationSettings?: Partial<FormNotificationSettings>;
}

interface SubmitFormInput {
  organizationId: string;
  formSchemaId: string;
  data: Record<string, unknown>;
  submittedBy?: string;
  submitterType?: 'user' | 'external_user' | 'anonymous';
  ipAddress?: string;
  userAgent?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
}

interface FormSubmissionQuery extends PaginationParams {
  organizationId: string;
  formSchemaId?: string;
  contactId?: string;
  status?: string;
}

class FormsService {
  // ============ Form Schema CRUD ============

  async createFormSchema(input: CreateFormSchemaInput, actorId: string): Promise<FormSchemaDoc> {
    // Validate field keys are unique
    const fieldKeys = input.fields.map((f) => f.key);
    if (new Set(fieldKeys).size !== fieldKeys.length) {
      throw new ValidationError('Field keys must be unique');
    }

    // Set sort order if not provided
    const fields = input.fields.map((f, index) => ({
      ...f,
      sortOrder: f.sortOrder ?? index,
    }));

    const formSchema = await FormSchemaModel.create({
      organizationId: input.organizationId,
      name: input.name,
      description: input.description,
      category: input.category || 'custom',
      fields,
      allowMultipleSubmissions: input.allowMultipleSubmissions ?? true,
      requiresAuthentication: input.requiresAuthentication ?? false,
      submitButtonText: input.submitButtonText || 'Submit',
      successMessage: input.successMessage || 'Thank you for your submission!',
      redirectUrl: input.redirectUrl,
      mapToContactFields: input.mapToContactFields,
      createContactOnSubmit: input.createContactOnSubmit ?? false,
      triggerWorkflowTemplateId: input.triggerWorkflowTemplateId,
      notificationSettings: {
        enabled: input.notificationSettings?.enabled ?? true,
        notifyOnSubmission: input.notificationSettings?.notifyOnSubmission ?? true,
        recipientEmails: input.notificationSettings?.recipientEmails ?? [],
        notifyFormOwner: input.notificationSettings?.notifyFormOwner ?? true,
        notifyOrgAdmins: input.notificationSettings?.notifyOrgAdmins ?? false,
        includeSubmissionData: input.notificationSettings?.includeSubmissionData ?? true,
        customSubject: input.notificationSettings?.customSubject,
        customMessage: input.notificationSettings?.customMessage,
      },
      createdBy: actorId,
      version: 1,
      isPublished: false,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'form_schema.create',
      entityType: 'form_schema',
      entityId: formSchema._id.toString(),
      metadata: { name: input.name, category: input.category },
    });

    return formSchema;
  }

  async getFormSchemas(
    organizationId: string,
    category?: string,
    publishedOnly: boolean = false
  ): Promise<FormSchemaDoc[]> {
    const filter: any = { organizationId, isActive: true };
    if (category) filter.category = category;
    if (publishedOnly) filter.isPublished = true;
    return FormSchemaModel.find(filter).sort({ name: 1 }).exec();
  }

  async getFormSchemaById(id: string, organizationId: string): Promise<FormSchemaDoc> {
    const formSchema = await FormSchemaModel.findOne({ _id: id, organizationId });
    if (!formSchema) throw new NotFoundError('Form schema');
    return formSchema;
  }

  async getPublishedFormSchema(id: string, organizationId: string): Promise<FormSchemaDoc> {
    const formSchema = await FormSchemaModel.findOne({
      _id: id,
      organizationId,
      isPublished: true,
      isActive: true,
    });
    if (!formSchema) throw new NotFoundError('Form schema');
    return formSchema;
  }

  async updateFormSchema(
    id: string,
    organizationId: string,
    input: UpdateFormSchemaInput,
    actorId: string
  ): Promise<FormSchemaDoc> {
    const formSchema = await FormSchemaModel.findOne({ _id: id, organizationId });
    if (!formSchema) throw new NotFoundError('Form schema');

    // If fields are being updated, validate and increment version
    if (input.fields) {
      const fieldKeys = input.fields.map((f) => f.key);
      if (new Set(fieldKeys).size !== fieldKeys.length) {
        throw new ValidationError('Field keys must be unique');
      }
      formSchema.fields = input.fields.map((f, index) => ({
        ...f,
        sortOrder: f.sortOrder ?? index,
      }));
      formSchema.version += 1;
    }

    if (input.name !== undefined) formSchema.name = input.name;
    if (input.description !== undefined) formSchema.description = input.description;
    if (input.category !== undefined) formSchema.category = input.category;
    if (input.allowMultipleSubmissions !== undefined)
      formSchema.allowMultipleSubmissions = input.allowMultipleSubmissions;
    if (input.requiresAuthentication !== undefined)
      formSchema.requiresAuthentication = input.requiresAuthentication;
    if (input.submitButtonText !== undefined) formSchema.submitButtonText = input.submitButtonText;
    if (input.successMessage !== undefined) formSchema.successMessage = input.successMessage;
    if (input.redirectUrl !== undefined) formSchema.redirectUrl = input.redirectUrl;
    if (input.mapToContactFields !== undefined)
      formSchema.mapToContactFields = input.mapToContactFields;
    if (input.createContactOnSubmit !== undefined)
      formSchema.createContactOnSubmit = input.createContactOnSubmit;
    if (input.triggerWorkflowTemplateId !== undefined)
      formSchema.triggerWorkflowTemplateId = input.triggerWorkflowTemplateId as any;
    if (input.notificationSettings !== undefined) {
      formSchema.notificationSettings = {
        enabled: input.notificationSettings.enabled ?? formSchema.notificationSettings?.enabled ?? true,
        notifyOnSubmission: input.notificationSettings.notifyOnSubmission ?? formSchema.notificationSettings?.notifyOnSubmission ?? true,
        recipientEmails: input.notificationSettings.recipientEmails ?? formSchema.notificationSettings?.recipientEmails ?? [],
        notifyFormOwner: input.notificationSettings.notifyFormOwner ?? formSchema.notificationSettings?.notifyFormOwner ?? true,
        notifyOrgAdmins: input.notificationSettings.notifyOrgAdmins ?? formSchema.notificationSettings?.notifyOrgAdmins ?? false,
        includeSubmissionData: input.notificationSettings.includeSubmissionData ?? formSchema.notificationSettings?.includeSubmissionData ?? true,
        customSubject: input.notificationSettings.customSubject ?? formSchema.notificationSettings?.customSubject,
        customMessage: input.notificationSettings.customMessage ?? formSchema.notificationSettings?.customMessage,
      };
    }

    await formSchema.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'form_schema.update',
      entityType: 'form_schema',
      entityId: id,
      metadata: { changes: input, newVersion: formSchema.version },
    });

    return formSchema;
  }

  async publishFormSchema(id: string, organizationId: string, actorId: string): Promise<FormSchemaDoc> {
    const formSchema = await FormSchemaModel.findOne({ _id: id, organizationId });
    if (!formSchema) throw new NotFoundError('Form schema');

    if (formSchema.fields.length === 0) {
      throw new ValidationError('Cannot publish form with no fields');
    }

    formSchema.isPublished = true;
    formSchema.publishedVersion = formSchema.version;

    // Generate preview image for social sharing (non-blocking)
    this.generatePreviewImage(formSchema, organizationId).catch((err) => {
      console.error('[FormsService] Failed to generate preview image:', err);
    });

    await formSchema.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'form_schema.publish',
      entityType: 'form_schema',
      entityId: id,
      metadata: { version: formSchema.version },
    });

    return formSchema;
  }

  /**
   * Regenerate preview image for a form (public method for API endpoint)
   */
  async regeneratePreviewImage(id: string, organizationId: string): Promise<FormSchemaDoc> {
    const formSchema = await FormSchemaModel.findOne({ _id: id, organizationId });
    if (!formSchema) throw new NotFoundError('Form schema');

    await this.generatePreviewImage(formSchema, organizationId);

    // Refresh and return the updated form
    const updated = await FormSchemaModel.findById(id);
    if (!updated) throw new NotFoundError('Form schema');
    return updated;
  }

  /**
   * Generate a preview image for social sharing
   */
  private async generatePreviewImage(formSchema: FormSchemaDoc, organizationId: string): Promise<void> {
    try {
      // Get organization and branding info
      const [organization, branding] = await Promise.all([
        OrganizationModel.findById(organizationId).select('displayName legalName'),
        BrandingConfigModel.findOne({ organizationId }).select('logoUrl'),
      ]);

      const organizationName = organization?.displayName || organization?.legalName;
      let logoUrl = branding?.logoUrl;

      // Convert relative logo URL to absolute URL if needed
      if (logoUrl && !logoUrl.startsWith('http')) {
        const { config } = await import('../config');
        logoUrl = `${config.apiUrl}/uploads/${logoUrl}`;
      }

      const previewImageUrl = await formPreviewService.generateFormPreviewImage({
        form: formSchema,
        organizationName,
        logoUrl,
      });

      // Update the form schema with the preview image URL
      await FormSchemaModel.updateOne(
        { _id: formSchema._id },
        { $set: { previewImageUrl } }
      );

      console.log(`[FormsService] Generated preview image for form ${formSchema._id}: ${previewImageUrl}`);
    } catch (error) {
      console.error('[FormsService] Error generating preview image:', error);
      throw error;
    }
  }

  async unpublishFormSchema(id: string, organizationId: string, actorId: string): Promise<FormSchemaDoc> {
    const formSchema = await FormSchemaModel.findOne({ _id: id, organizationId });
    if (!formSchema) throw new NotFoundError('Form schema');

    formSchema.isPublished = false;
    await formSchema.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'form_schema.unpublish',
      entityType: 'form_schema',
      entityId: id,
      metadata: {},
    });

    return formSchema;
  }

  async deleteFormSchema(id: string, organizationId: string, actorId: string): Promise<void> {
    // Check for existing submissions
    const submissionCount = await FormSubmissionModel.countDocuments({
      organizationId,
      formSchemaId: id,
    });

    if (submissionCount > 0) {
      // Soft delete - just mark as inactive
      await FormSchemaModel.updateOne(
        { _id: id, organizationId },
        { $set: { isActive: false, isPublished: false } }
      );
    } else {
      // Hard delete if no submissions
      const result = await FormSchemaModel.deleteOne({ _id: id, organizationId });
      if (result.deletedCount === 0) throw new NotFoundError('Form schema');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'form_schema.delete',
      entityType: 'form_schema',
      entityId: id,
      metadata: { hadSubmissions: submissionCount > 0 },
    });
  }

  // ============ Form Submissions ============

  private validateSubmissionData(
    data: Record<string, unknown>,
    fields: FormFieldDefinition[]
  ): string[] {
    const errors: string[] = [];

    for (const field of fields) {
      const value = data[field.key];

      // Check required
      if (field.required && (value === undefined || value === null || value === '')) {
        errors.push(`${field.label} is required`);
        continue;
      }

      if (value === undefined || value === null || value === '') continue;

      // Type-specific validation
      switch (field.type) {
        case 'email':
          if (typeof value !== 'string' || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
            errors.push(`${field.label} must be a valid email`);
          }
          break;
        case 'number':
          if (typeof value !== 'number' && isNaN(Number(value))) {
            errors.push(`${field.label} must be a number`);
          } else {
            const numVal = Number(value);
            if (field.validation?.min !== undefined && numVal < field.validation.min) {
              errors.push(`${field.label} must be at least ${field.validation.min}`);
            }
            if (field.validation?.max !== undefined && numVal > field.validation.max) {
              errors.push(`${field.label} must be at most ${field.validation.max}`);
            }
          }
          break;
        case 'text':
        case 'textarea':
          if (typeof value === 'string') {
            if (field.validation?.minLength && value.length < field.validation.minLength) {
              errors.push(`${field.label} must be at least ${field.validation.minLength} characters`);
            }
            if (field.validation?.maxLength && value.length > field.validation.maxLength) {
              errors.push(`${field.label} must be at most ${field.validation.maxLength} characters`);
            }
            if (field.validation?.pattern && !new RegExp(field.validation.pattern).test(value)) {
              errors.push(`${field.label} has an invalid format`);
            }
          }
          break;
        case 'select':
        case 'radio':
          if (field.options && !field.options.find((o) => o.value === value)) {
            errors.push(`${field.label} has an invalid selection`);
          }
          break;
        case 'multiselect':
          if (Array.isArray(value) && field.options) {
            const validValues = field.options.map((o) => o.value);
            for (const v of value) {
              if (!validValues.includes(v)) {
                errors.push(`${field.label} has an invalid selection: ${v}`);
              }
            }
          }
          break;
      }
    }

    return errors;
  }

  async submitForm(input: SubmitFormInput, actorId?: string): Promise<FormSubmissionDoc> {
    // Get form schema
    const formSchema = await FormSchemaModel.findOne({
      _id: input.formSchemaId,
      organizationId: input.organizationId,
      isPublished: true,
      isActive: true,
    });
    if (!formSchema) throw new NotFoundError('Form schema');

    // Check if authentication is required
    if (formSchema.requiresAuthentication && !input.submittedBy) {
      throw new ValidationError('This form requires authentication');
    }

    // Check multiple submissions
    if (!formSchema.allowMultipleSubmissions && input.submittedBy) {
      const existingSubmission = await FormSubmissionModel.findOne({
        organizationId: input.organizationId,
        formSchemaId: input.formSchemaId,
        submittedBy: input.submittedBy,
      });
      if (existingSubmission) {
        throw new ValidationError('You have already submitted this form');
      }
    }

    // Validate data
    const validationErrors = this.validateSubmissionData(input.data, formSchema.fields);
    if (validationErrors.length > 0) {
      throw new ValidationError(validationErrors.join('; '));
    }

    // Create or find contact if configured
    let contactId: string | undefined;
    if (formSchema.createContactOnSubmit && formSchema.mapToContactFields) {
      const contactData: any = { attributes: {} };
      for (const [fieldKey, contactPath] of Object.entries(formSchema.mapToContactFields)) {
        const value = input.data[fieldKey];
        if (value !== undefined) {
          if (contactPath.startsWith('attributes.')) {
            const attrKey = contactPath.replace('attributes.', '');
            contactData.attributes[attrKey] = value;
          } else {
            contactData[contactPath] = value;
          }
        }
      }

      // Check if contact with same email exists
      if (contactData.attributes.email) {
        const existingContact = await ContactModel.findOne({
          organizationId: input.organizationId,
          'attributes.email': contactData.attributes.email,
        });
        if (existingContact) {
          contactId = existingContact._id.toString();
        } else {
          const newContact = await ContactModel.create({
            organizationId: input.organizationId,
            contactType: 'customer',
            lifecycleStatus: 'lead',
            ...contactData,
          });
          contactId = newContact._id.toString();
        }
      }
    }

    // Create submission
    const submission = await FormSubmissionModel.create({
      organizationId: input.organizationId,
      formSchemaId: input.formSchemaId,
      formVersion: formSchema.version,
      submittedBy: input.submittedBy,
      submitterType: input.submitterType || 'anonymous',
      contactId,
      data: input.data,
      status: 'submitted',
      ipAddress: input.ipAddress,
      userAgent: input.userAgent,
      referrer: input.referrer,
      utmSource: input.utmSource,
      utmMedium: input.utmMedium,
      utmCampaign: input.utmCampaign,
    });

    // TODO: Trigger workflow if configured
    // if (formSchema.triggerWorkflowTemplateId) {
    //   const workflowInstance = await workflowService.startWorkflow(...);
    //   submission.workflowInstanceId = workflowInstance._id;
    //   await submission.save();
    // }

    // Send email notifications if enabled
    if (formSchema.notificationSettings?.enabled && formSchema.notificationSettings?.notifyOnSubmission) {
      this.sendFormSubmissionNotifications(formSchema, submission, input.data).catch((err) => {
        console.error('[FormsService] Failed to send form submission notifications:', err);
      });
    }

    await auditService.log({
      organizationId: input.organizationId,
      actorId: actorId || 'anonymous',
      actorType: input.submitterType === 'user' ? 'user' : 'external_user',
      action: 'form.submit',
      entityType: 'form_submission',
      entityId: submission._id.toString(),
      metadata: { formSchemaId: input.formSchemaId, formName: formSchema.name },
    });

    return submission;
  }

  async getSubmissionById(
    id: string,
    organizationId: string
  ): Promise<FormSubmissionDoc> {
    const submission = await FormSubmissionModel.findOne({ _id: id, organizationId })
      .populate('formSchemaId', 'name category')
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email');
    if (!submission) throw new NotFoundError('Form submission');
    return submission;
  }

  async querySubmissions(
    query: FormSubmissionQuery
  ): Promise<{ submissions: FormSubmissionDoc[]; total: number }> {
    const {
      organizationId,
      formSchemaId,
      contactId,
      status,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    // Convert string IDs to ObjectIds for proper query matching
    const filter: any = { organizationId: new mongoose.Types.ObjectId(organizationId) };
    if (formSchemaId) filter.formSchemaId = new mongoose.Types.ObjectId(formSchemaId);
    if (contactId) filter.contactId = new mongoose.Types.ObjectId(contactId);
    if (status) filter.status = status;

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [submissions, total] = await Promise.all([
      FormSubmissionModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('formSchemaId', 'name category')
        .populate('contactId', 'attributes.firstName attributes.lastName')
        .exec(),
      FormSubmissionModel.countDocuments(filter),
    ]);

    return { submissions, total };
  }

  async getSubmissionsForContact(
    organizationId: string,
    contactId: string
  ): Promise<FormSubmissionDoc[]> {
    return FormSubmissionModel.find({ organizationId, contactId })
      .populate('formSchemaId', 'name category')
      .sort({ createdAt: -1 })
      .exec();
  }

  // ============ Stats ============

  async getFormStats(
    organizationId: string
  ): Promise<{ totalForms: number; totalSubmissions: number; byCategory: Record<string, number> }> {
    const [totalForms, totalSubmissions, byCategory] = await Promise.all([
      FormSchemaModel.countDocuments({ organizationId, isActive: true }),
      FormSubmissionModel.countDocuments({ organizationId }),
      FormSchemaModel.aggregate([
        { $match: { organizationId: organizationId, isActive: true } },
        { $group: { _id: '$category', count: { $sum: 1 } } },
      ]),
    ]);

    const categoryMap: Record<string, number> = {};
    byCategory.forEach((c: { _id: string; count: number }) => {
      categoryMap[c._id] = c.count;
    });

    return { totalForms, totalSubmissions, byCategory: categoryMap };
  }

  async getFormSubmissionStats(
    organizationId: string,
    formSchemaId: string
  ): Promise<{ totalSubmissions: number; byStatus: Record<string, number>; recentCount: number }> {
    const weekAgo = new Date();
    weekAgo.setDate(weekAgo.getDate() - 7);

    // Convert to ObjectIds for proper query matching
    const orgId = new mongoose.Types.ObjectId(organizationId);
    const formId = new mongoose.Types.ObjectId(formSchemaId);

    const [totalSubmissions, statusCounts, recentCount] = await Promise.all([
      FormSubmissionModel.countDocuments({ organizationId: orgId, formSchemaId: formId }),
      FormSubmissionModel.aggregate([
        { $match: { organizationId: orgId, formSchemaId: formId } },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      FormSubmissionModel.countDocuments({
        organizationId: orgId,
        formSchemaId: formId,
        createdAt: { $gte: weekAgo },
      }),
    ]);

    const byStatus: Record<string, number> = {};
    statusCounts.forEach((s: { _id: string; count: number }) => {
      byStatus[s._id] = s.count;
    });

    return { totalSubmissions, byStatus, recentCount };
  }

  async getFormSchemasWithSubmissionCounts(
    organizationId: string,
    category?: string,
    publishedOnly?: boolean
  ): Promise<any[]> {
    const orgObjectId = new mongoose.Types.ObjectId(organizationId);
    const match: any = { organizationId: orgObjectId, isActive: true };
    if (category) match.category = category;
    if (publishedOnly) match.isPublished = true;

    const forms = await FormSchemaModel.aggregate([
      { $match: match },
      {
        $lookup: {
          from: 'formsubmissions',
          let: { formId: '$_id' },
          pipeline: [
            { $match: { $expr: { $eq: ['$formSchemaId', '$$formId'] } } },
            { $count: 'total' }
          ],
          as: 'submissionStats'
        }
      },
      {
        $addFields: {
          submissionCount: { $ifNull: [{ $arrayElemAt: ['$submissionStats.total', 0] }, 0] }
        }
      },
      { $project: { submissionStats: 0 } },
      { $sort: { updatedAt: -1 } }
    ]);

    return forms;
  }

  // ============ Email Notifications ============

  private async sendFormSubmissionNotifications(
    formSchema: FormSchemaDoc,
    submission: FormSubmissionDoc,
    data: Record<string, unknown>
  ): Promise<void> {
    const settings = formSchema.notificationSettings;
    if (!settings) return;

    const recipientEmails: Set<string> = new Set();

    // Add custom recipient emails
    if (settings.recipientEmails?.length) {
      settings.recipientEmails.forEach((email) => recipientEmails.add(email.toLowerCase()));
    }

    // Add form owner's email
    if (settings.notifyFormOwner && formSchema.createdBy) {
      const owner = await UserModel.findById(formSchema.createdBy);
      if (owner?.email) {
        recipientEmails.add(owner.email.toLowerCase());
      }
    }

    // Add org admin emails
    if (settings.notifyOrgAdmins) {
      const admins = await UserModel.find({
        organizationId: formSchema.organizationId,
        role: { $in: ['owner', 'admin'] },
        status: 'active',
      }).select('email');
      admins.forEach((admin) => {
        if (admin.email) recipientEmails.add(admin.email.toLowerCase());
      });
    }

    if (recipientEmails.size === 0) return;

    // Get organization info for branding
    const org = await OrganizationModel.findById(formSchema.organizationId);
    const orgName = org?.displayName || org?.legalName || 'Organization';

    // Build email content
    const subject = settings.customSubject
      ? settings.customSubject.replace('{{formName}}', formSchema.name)
      : `New Form Submission: ${formSchema.name}`;

    const message = settings.customMessage || `A new submission has been received for the form "${formSchema.name}".`;

    // Build submission data table if enabled
    let submissionDataHtml = '';
    if (settings.includeSubmissionData) {
      const tableItems = formSchema.fields.map((field) => {
        let value = data[field.key];
        if (value === undefined || value === null) value = '—';
        else if (typeof value === 'boolean') value = value ? 'Yes' : 'No';
        else if (Array.isArray(value)) value = value.join(', ');
        else if (typeof value === 'object') value = JSON.stringify(value);
        else if (typeof value === 'string' && value.startsWith('data:image')) value = '[Signature]';
        return { label: field.label, value: String(value) };
      });
      submissionDataHtml = emailTemplate.detailsTable(tableItems);
    }

    const submittedAt = new Date(submission.createdAt).toLocaleString('en-US', {
      dateStyle: 'medium',
      timeStyle: 'short',
    });

    const content = `
      ${emailTemplate.paragraph(message)}
      ${emailTemplate.paragraph(`<strong>Submitted on:</strong> ${submittedAt}`)}
      ${submissionDataHtml}
    `;

    const html = emailTemplate.wrap({
      content,
      title: 'New Form Submission',
      organizationName: orgName,
      footerText: `This notification was sent by ${orgName}. You can manage form notification settings in your account.`,
    });

    // Send email to all recipients
    const emailPromises = Array.from(recipientEmails).map((email) =>
      emailService.sendEmail({
        to: email,
        subject,
        htmlBody: html,
      }).catch((err) => {
        console.error(`[FormsService] Failed to send notification to ${email}:`, err);
      })
    );

    await Promise.all(emailPromises);
    console.log(`[FormsService] Sent form submission notifications to ${recipientEmails.size} recipient(s)`);
  }
}

export const formsService = new FormsService();
