import { config } from '../config';
import { DocuSealTemplateModel, DocuSealTemplateDocument } from '../models/schemas/docusealTemplate.schema';
import { DocuSealSubmissionModel, DocuSealSubmissionDocument } from '../models/schemas/docusealSubmission.schema';
import { FileModel } from '../models/schemas/file.schema';
import { UserModel } from '../models/schemas/user.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';
import type { DocuSealSubmitter } from '@standard/shared';
import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import path from 'path';
import fs from 'fs';

// DocuSeal API response types
interface DocuSealTemplateResponse {
  id: number;
  name: string;
  schema: Array<{
    name: string;
    role: string;
    fields: Array<{
      name: string;
      type: string;
      required?: boolean;
    }>;
  }>;
  preview_image_url?: string;
  documents: Array<{
    name: string;
    url: string;
  }>;
}

interface DocuSealSubmissionResponse {
  id: number;
  template_id: number;
  status: string;
  audit_log_url?: string;
  submitters: Array<{
    id: number;
    uuid: string;
    email: string;
    name?: string;
    phone?: string;
    role: string;
    status: string;
    sent_at?: string;
    opened_at?: string;
    completed_at?: string;
    embed_src?: string;
    values?: Array<{ field: string; value: unknown }>;
  }>;
  documents?: Array<{
    name: string;
    url: string;
  }>;
  completed_at?: string;
  expire_at?: string;
}

interface CreateTemplateInput {
  organizationId: string;
  name: string;
  description?: string;
  pdfBase64?: string; // Base64 encoded PDF
  pdfUrl?: string; // Or URL to PDF
  sourceFileId?: string;
}

interface CreateSubmissionInput {
  organizationId: string;
  templateId: string; // Our template ID
  fileId?: string; // Link to our file
  submitters: Array<{
    email: string;
    name?: string;
    phone?: string;
    role: string;
    values?: Record<string, unknown>; // Pre-fill values
  }>;
  sendEmail?: boolean;
  order?: 'preserved' | 'random';
  expireDays?: number;
  createdBy: string;
}

class DocuSealService {
  private baseUrl: string;
  private apiKey: string;

  constructor() {
    this.baseUrl = config.docuseal.baseUrl;
    this.apiKey = config.docuseal.apiKey;
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {}
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;

    const response = await fetch(url, {
      ...options,
      headers: {
        'X-Auth-Token': this.apiKey,
        'Content-Type': 'application/json',
        ...options.headers,
      },
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('DocuSeal API error:', response.status, errorText);
      throw new Error(`DocuSeal API error: ${response.status} - ${errorText}`);
    }

    return response.json() as T;
  }

  // ============ Templates ============

  async createTemplateFromPdf(
    input: CreateTemplateInput,
    actorId: string
  ): Promise<DocuSealTemplateDocument> {
    if (!input.pdfBase64 && !input.pdfUrl) {
      throw new ValidationError('Either pdfBase64 or pdfUrl is required');
    }

    // Create template in DocuSeal
    const docusealResponse = await this.request<DocuSealTemplateResponse>('/templates/pdf', {
      method: 'POST',
      body: JSON.stringify({
        name: input.name,
        documents: input.pdfBase64
          ? [{ name: `${input.name}.pdf`, file: input.pdfBase64 }]
          : [{ name: `${input.name}.pdf`, url: input.pdfUrl }],
      }),
    });

    // Extract roles and fields from schema
    const roles: string[] = [];
    const fields: Array<{ name: string; type: string; role: string; required: boolean }> = [];

    if (docusealResponse.schema) {
      for (const schema of docusealResponse.schema) {
        if (schema.role && !roles.includes(schema.role)) {
          roles.push(schema.role);
        }
        if (schema.fields) {
          for (const field of schema.fields) {
            fields.push({
              name: field.name,
              type: field.type as any,
              role: schema.role,
              required: field.required ?? true,
            });
          }
        }
      }
    }

    // Create our template record
    const template = await DocuSealTemplateModel.create({
      organizationId: input.organizationId,
      docusealId: docusealResponse.id,
      name: input.name,
      description: input.description,
      sourceFileId: input.sourceFileId,
      roles: roles.length > 0 ? roles : ['First Party'],
      fields,
      isActive: true,
      createdFromPdf: true,
      previewUrl: docusealResponse.preview_image_url,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'docuseal_template.create',
      entityType: 'docuseal_template',
      entityId: template._id.toString(),
      metadata: { name: input.name, docusealId: docusealResponse.id },
    });

    return template;
  }

  async getTemplates(organizationId: string, activeOnly: boolean = true): Promise<DocuSealTemplateDocument[]> {
    const filter: any = { organizationId };
    if (activeOnly) filter.isActive = true;
    return DocuSealTemplateModel.find(filter).sort({ createdAt: -1 }).exec();
  }

  async getTemplateById(id: string, organizationId: string): Promise<DocuSealTemplateDocument> {
    const template = await DocuSealTemplateModel.findOne({ _id: id, organizationId });
    if (!template) throw new NotFoundError('Template');
    return template;
  }

  async syncTemplateFromDocuSeal(templateId: string, organizationId: string): Promise<DocuSealTemplateDocument> {
    const template = await this.getTemplateById(templateId, organizationId);

    // Fetch latest from DocuSeal
    const docusealResponse = await this.request<DocuSealTemplateResponse>(
      `/templates/${template.docusealId}`
    );

    // Update roles and fields
    const roles: string[] = [];
    const fields: DocuSealTemplateDocument['fields'] = [];

    if (docusealResponse.schema) {
      for (const schema of docusealResponse.schema) {
        if (schema.role && !roles.includes(schema.role)) {
          roles.push(schema.role);
        }
        if (schema.fields) {
          for (const field of schema.fields) {
            fields.push({
              name: field.name,
              type: field.type as 'text' | 'signature' | 'initials' | 'date' | 'checkbox' | 'image' | 'stamp',
              role: schema.role,
              required: field.required ?? true,
            });
          }
        }
      }
    }

    template.name = docusealResponse.name;
    template.roles = roles.length > 0 ? roles : template.roles;
    template.fields = fields;
    template.previewUrl = docusealResponse.preview_image_url;
    await template.save();

    return template;
  }

  async deleteTemplate(id: string, organizationId: string, actorId: string): Promise<void> {
    const template = await this.getTemplateById(id, organizationId);

    // Delete from DocuSeal
    try {
      await this.request(`/templates/${template.docusealId}`, { method: 'DELETE' });
    } catch (error) {
      console.warn('Failed to delete template from DocuSeal:', error);
    }

    // Soft delete our record
    template.isActive = false;
    await template.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'docuseal_template.delete',
      entityType: 'docuseal_template',
      entityId: id,
      metadata: { docusealId: template.docusealId },
    });
  }

  // ============ Submissions (Send for Signature) ============

  async createSubmission(
    input: CreateSubmissionInput,
    actorId: string
  ): Promise<DocuSealSubmissionDocument> {
    const template = await this.getTemplateById(input.templateId, input.organizationId);

    // Validate submitters have required roles
    const providedRoles = input.submitters.map((s) => s.role);
    for (const role of template.roles) {
      if (!providedRoles.includes(role)) {
        throw new ValidationError(`Missing submitter for role: ${role}`);
      }
    }

    // Calculate expiration date
    const expireAt = input.expireDays
      ? new Date(Date.now() + input.expireDays * 24 * 60 * 60 * 1000)
      : undefined;

    // Create submission in DocuSeal
    // Note: DocuSeal returns an array of submitters directly, not a submission object
    const docusealSubmitters = await this.request<Array<{
      id: number;
      submission_id: number;
      uuid: string;
      email: string;
      name?: string;
      phone?: string;
      role: string;
      status: string;
      sent_at?: string;
      opened_at?: string;
      completed_at?: string;
      embed_src?: string;
      values?: Array<{ field: string; value: unknown }>;
    }>>('/submissions', {
      method: 'POST',
      body: JSON.stringify({
        template_id: template.docusealId,
        send_email: input.sendEmail ?? true,
        order: input.order || 'preserved',
        expire_at: expireAt?.toISOString(),
        submitters: input.submitters.map((s) => ({
          email: s.email,
          name: s.name,
          phone: s.phone,
          role: s.role,
          values: s.values,
        })),
      }),
    });

    // Get the submission_id from the first submitter
    const submissionId = docusealSubmitters[0]?.submission_id;
    if (!submissionId) {
      throw new Error('DocuSeal did not return a submission ID');
    }

    // Map submitters from response
    const submitters: DocuSealSubmitter[] = docusealSubmitters.map((s) => ({
      id: s.id,
      email: s.email,
      name: s.name,
      phone: s.phone,
      role: s.role,
      status: this.mapDocuSealStatus(s.status),
      sentAt: s.sent_at ? new Date(s.sent_at) : undefined,
      openedAt: s.opened_at ? new Date(s.opened_at) : undefined,
      completedAt: s.completed_at ? new Date(s.completed_at) : undefined,
      embedSrc: s.embed_src,
    }));

    // Determine initial status based on submitters
    const initialStatus = docusealSubmitters.every(s => s.status === 'completed')
      ? 'completed'
      : docusealSubmitters.some(s => s.status === 'sent' || s.status === 'opened')
        ? 'awaiting'
        : 'pending';

    // Create our submission record
    const submission = await DocuSealSubmissionModel.create({
      organizationId: input.organizationId,
      docusealId: submissionId,
      templateId: template._id,
      templateName: template.name,
      docusealTemplateId: template.docusealId,
      fileId: input.fileId,
      status: initialStatus,
      submitters,
      createdBy: input.createdBy,
      expireAt,
    });

    // Update the linked file if provided
    if (input.fileId) {
      await FileModel.findByIdAndUpdate(input.fileId, {
        eSignatureStatus: 'pending',
        docusealSubmissionId: submissionId,
        signers: submitters.map((s) => ({
          email: s.email,
          name: s.name,
          phone: s.phone,
          role: s.role,
          status: 'pending',
          submitterId: s.id,
          embedSrc: s.embedSrc,
        })),
        sentForSignatureAt: new Date(),
        sentForSignatureBy: input.createdBy,
      });
    }

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'docuseal_submission.create',
      entityType: 'docuseal_submission',
      entityId: submission._id.toString(),
      metadata: {
        templateId: input.templateId,
        fileId: input.fileId,
        submitterEmails: input.submitters.map((s) => s.email),
      },
    });

    // Get the file name for notification
    let fileName = template.name;
    if (input.fileId) {
      const file = await FileModel.findById(input.fileId);
      if (file) fileName = file.name || file.fileName || template.name;
    }

    // Notify all organization users about signature request (could be refined to specific users)
    try {
      const actor = await UserModel.findById(actorId);
      const actorName = actor ? `${actor.firstName} ${actor.lastName}` : 'Someone';
      const signerNames = input.submitters.map((s) => s.name || s.email).join(', ');

      // Notify the actor that the request was sent
      await notificationService.send({
        organizationId: input.organizationId,
        userId: actorId,
        type: 'signature_requested',
        title: 'Signature Request Sent',
        message: `Document "${fileName}" sent for signature to ${signerNames}`,
        entityType: 'file',
        entityId: input.fileId || submission._id.toString(),
        link: `/files`,
        triggeredBy: actorId,
      });
    } catch (err) {
      console.error('[DocuSealService] Failed to send signature request notification:', err);
    }

    return submission;
  }

  async getSubmission(id: string, organizationId: string): Promise<DocuSealSubmissionDocument> {
    const submission = await DocuSealSubmissionModel.findOne({ _id: id, organizationId })
      .populate('templateId', 'name')
      .populate('fileId', 'name fileName');
    if (!submission) throw new NotFoundError('Submission');
    return submission;
  }

  async getSubmissions(
    organizationId: string,
    options?: {
      status?: string;
      templateId?: string;
      fileId?: string;
      limit?: number;
    }
  ): Promise<DocuSealSubmissionDocument[]> {
    const filter: any = { organizationId };
    if (options?.status) filter.status = options.status;
    if (options?.templateId) filter.templateId = options.templateId;
    if (options?.fileId) filter.fileId = options.fileId;

    return DocuSealSubmissionModel.find(filter)
      .sort({ createdAt: -1 })
      .limit(options?.limit || 50)
      .populate('templateId', 'name')
      .populate('fileId', 'name fileName')
      .exec();
  }

  async syncSubmissionStatus(
    submissionId: string,
    organizationId: string
  ): Promise<DocuSealSubmissionDocument> {
    const submission = await this.getSubmission(submissionId, organizationId);

    // Fetch latest from DocuSeal
    const docusealResponse = await this.request<DocuSealSubmissionResponse>(
      `/submissions/${submission.docusealId}`
    );

    // Update submitters
    const submitters: DocuSealSubmitter[] = docusealResponse.submitters.map((s) => ({
      id: s.id,
      email: s.email,
      name: s.name,
      phone: s.phone,
      role: s.role,
      status: this.mapDocuSealStatus(s.status),
      sentAt: s.sent_at ? new Date(s.sent_at) : undefined,
      openedAt: s.opened_at ? new Date(s.opened_at) : undefined,
      completedAt: s.completed_at ? new Date(s.completed_at) : undefined,
      embedSrc: s.embed_src,
      values: s.values?.reduce((acc, v) => ({ ...acc, [v.field]: v.value }), {}),
    }));

    const newStatus = this.mapSubmissionStatus(docusealResponse.status);

    submission.status = newStatus;
    submission.submitters = submitters;
    submission.auditLogUrl = docusealResponse.audit_log_url;
    submission.documentUrls = docusealResponse.documents?.map((d) => d.url) || [];

    if (docusealResponse.completed_at) {
      submission.completedAt = new Date(docusealResponse.completed_at);
    }

    await submission.save();

    // Update linked file status
    if (submission.fileId) {
      const fileUpdate: any = {
        eSignatureStatus: newStatus === 'completed' ? 'completed' :
                          newStatus === 'expired' ? 'expired' : 'awaiting',
        signers: submitters.map((s) => ({
          email: s.email,
          name: s.name,
          phone: s.phone,
          role: s.role,
          status: s.status === 'completed' ? 'signed' : s.status,
          submitterId: s.id,
          signedAt: s.completedAt,
        })),
      };

      if (newStatus === 'completed' && submission.completedAt) {
        fileUpdate.signedAt = submission.completedAt;
      }

      await FileModel.findByIdAndUpdate(submission.fileId, fileUpdate);

      // Send notification when document is fully signed
      if (newStatus === 'completed' && submission.createdBy) {
        try {
          const file = await FileModel.findById(submission.fileId);
          const fileName = file?.name || file?.fileName || submission.templateName || 'Document';
          const signerNames = submitters.map((s) => s.name || s.email).join(', ');

          await notificationService.send({
            organizationId,
            userId: submission.createdBy.toString(),
            type: 'document_signed',
            title: 'Document Signed',
            message: `"${fileName}" has been signed by all parties: ${signerNames}`,
            entityType: 'file',
            entityId: submission.fileId.toString(),
            link: `/files`,
          });
        } catch (err) {
          console.error('[DocuSealService] Failed to send document signed notification:', err);
        }
      }
    }

    return submission;
  }

  async getEmbedUrl(submissionId: string, organizationId: string, submitterEmail: string): Promise<string> {
    const submission = await this.getSubmission(submissionId, organizationId);
    const submitter = submission.submitters.find((s) => s.email === submitterEmail);

    if (!submitter) {
      throw new NotFoundError('Submitter not found in this submission');
    }

    if (submitter.embedSrc) {
      return submitter.embedSrc;
    }

    // Fetch fresh embed URL from DocuSeal
    const docusealResponse = await this.request<DocuSealSubmissionResponse>(
      `/submissions/${submission.docusealId}`
    );

    const docusealSubmitter = docusealResponse.submitters.find(
      (s: any) => s.email === submitterEmail
    );

    if (!docusealSubmitter?.embed_src) {
      throw new ValidationError('No embed URL available for this submitter');
    }

    // Update our record
    const submitterIndex = submission.submitters.findIndex((s: any) => s.email === submitterEmail);
    if (submitterIndex >= 0) {
      submission.submitters[submitterIndex].embedSrc = docusealSubmitter.embed_src;
      await submission.save();
    }

    return docusealSubmitter.embed_src;
  }

  async downloadSignedDocuments(submissionId: string, organizationId: string): Promise<string[]> {
    const submission = await this.getSubmission(submissionId, organizationId);

    if (submission.status !== 'completed') {
      throw new ValidationError('Submission is not yet completed');
    }

    // Fetch document URLs from DocuSeal
    const docusealResponse = await this.request<DocuSealSubmissionResponse>(
      `/submissions/${submission.docusealId}`
    );

    const urls = docusealResponse.documents?.map((d) => d.url) || [];

    // Update our record
    submission.documentUrls = urls;
    await submission.save();

    return urls;
  }

  // ============ Webhook Handler ============

  async handleWebhook(
    event: string,
    data: any
  ): Promise<void> {
    console.log('DocuSeal webhook received:', event, data);

    if (event === 'submission.completed' || event === 'submission.expired') {
      const submission = await DocuSealSubmissionModel.findOne({
        docusealId: data.submission_id || data.id,
      });

      if (submission) {
        await this.syncSubmissionStatus(submission._id.toString(), submission.organizationId.toString());
      }
    }

    if (event === 'submitter.completed' || event === 'submitter.opened') {
      const submission = await DocuSealSubmissionModel.findOne({
        docusealId: data.submission_id,
      });

      if (submission) {
        await this.syncSubmissionStatus(submission._id.toString(), submission.organizationId.toString());
      }
    }
  }

  // ============ Builder Embed JWT Generation ============

  /**
   * Generate a JWT token for embedding the DocuSeal template builder.
   * This allows users to edit template fields directly in our UI.
   */
  generateBuilderToken(options: {
    userEmail: string;
    templateId?: number; // DocuSeal template ID to edit existing template
    templateName?: string; // Name for new template
    documentUrls?: string[]; // PDF URLs for new template
    externalId?: string; // Our internal reference
  }): string {
    const payload: any = {
      user_email: options.userEmail,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600, // 1 hour expiry
    };

    if (options.templateId) {
      payload.template_id = options.templateId;
    }

    if (options.templateName) {
      payload.name = options.templateName;
    }

    if (options.documentUrls && options.documentUrls.length > 0) {
      payload.document_urls = options.documentUrls;
    }

    if (options.externalId) {
      payload.external_id = options.externalId;
    }

    // Sign with the DocuSeal API key
    return jwt.sign(payload, this.apiKey, { algorithm: 'HS256' });
  }

  /**
   * Generate a JWT token for embedding the signing form.
   * This allows signers to sign documents directly in our UI.
   */
  generateSignerToken(options: {
    submitterSlug: string; // The submitter's unique slug from DocuSeal
    userEmail: string;
  }): string {
    const payload = {
      user_email: options.userEmail,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + 3600, // 1 hour expiry
    };

    return jwt.sign(payload, this.apiKey, { algorithm: 'HS256' });
  }

  /**
   * Get builder embed data for an existing template.
   */
  async getBuilderEmbedData(
    templateId: string,
    organizationId: string,
    userEmail: string
  ): Promise<{ token: string; templateId: number }> {
    const template = await this.getTemplateById(templateId, organizationId);

    const token = this.generateBuilderToken({
      userEmail,
      templateId: template.docusealId,
    });

    return {
      token,
      templateId: template.docusealId,
    };
  }

  /**
   * Get builder embed data for creating a new template from a PDF URL.
   */
  generateNewTemplateBuilderToken(options: {
    userEmail: string;
    templateName: string;
    pdfUrl: string;
    externalId?: string;
  }): string {
    return this.generateBuilderToken({
      userEmail: options.userEmail,
      templateName: options.templateName,
      documentUrls: [options.pdfUrl],
      externalId: options.externalId,
    });
  }

  // ============ Helper Methods ============

  private mapDocuSealStatus(status: string): DocuSealSubmitter['status'] {
    switch (status) {
      case 'completed':
        return 'completed';
      case 'opened':
        return 'opened';
      case 'sent':
        return 'sent';
      case 'declined':
        return 'declined';
      default:
        return 'pending';
    }
  }

  private mapSubmissionStatus(status: string): 'pending' | 'awaiting' | 'completed' | 'expired' {
    switch (status) {
      case 'completed':
        return 'completed';
      case 'expired':
        return 'expired';
      case 'awaiting':
      case 'pending':
      default:
        return 'awaiting';
    }
  }
}

export const docusealService = new DocuSealService();
