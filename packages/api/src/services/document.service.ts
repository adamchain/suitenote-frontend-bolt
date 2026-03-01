import { DocumentTypeModel, DocumentTypeDocument } from '../models/schemas/documentType.schema';
import { DocumentModel, DocumentDocument } from '../models/schemas/document.schema';
import { UsageCountersModel } from '../models/schemas/usageCounters.schema';
import { NotFoundError, ValidationError, LimitExceededError } from '../utils/errors';
import { auditService } from './audit.service';
import { USAGE_LIMITS } from '@standard/shared';
import type { PaginationParams, DocumentVisibility, DocumentVersion } from '@standard/shared';
import crypto from 'crypto';

// ============ Interfaces ============

interface CreateDocumentTypeInput {
  organizationId: string;
  name: string;
  label: string;
  description?: string;
  requiredForWorkflows?: string[];
  defaultVisibility: DocumentVisibility;
  allowedMimeTypes?: string[];
  maxFileSizeBytes?: number;
}

interface CreateDocumentInput {
  organizationId: string;
  documentTypeId: string;
  name: string;
  description?: string;
  contactId?: string;
  leadId?: string;
  workflowInstanceId?: string;
  eventId?: string;
  invoiceId?: string;
  assetId?: string;
  taskId?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  visibility?: DocumentVisibility;
  uploadedBy: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

interface UpdateDocumentInput {
  name?: string;
  description?: string;
  visibility?: DocumentVisibility;
  tags?: string[];
}

interface DocumentQuery extends PaginationParams {
  organizationId: string;
  documentTypeId?: string;
  contactId?: string;
  leadId?: string;
  workflowInstanceId?: string;
  eventId?: string;
  invoiceId?: string;
  assetId?: string;
  taskId?: string;
  visibility?: DocumentVisibility;
  search?: string;
  tags?: string[];
}

class DocumentService {
  // ============ Document Types ============

  async createDocumentType(input: CreateDocumentTypeInput, actorId: string): Promise<DocumentTypeDocument> {
    const docType = await DocumentTypeModel.create({
      ...input,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'document_type.create',
      entityType: 'document_type',
      entityId: docType._id.toString(),
      metadata: { name: input.name },
    });

    return docType;
  }

  async getDocumentTypes(organizationId: string, activeOnly: boolean = false): Promise<DocumentTypeDocument[]> {
    const filter: any = { organizationId };
    if (activeOnly) filter.isActive = true;
    return DocumentTypeModel.find(filter).sort({ name: 1 }).exec();
  }

  async getDocumentTypeById(id: string, organizationId: string): Promise<DocumentTypeDocument> {
    const docType = await DocumentTypeModel.findOne({ _id: id, organizationId });
    if (!docType) throw new NotFoundError('Document type');
    return docType;
  }

  async updateDocumentType(
    id: string,
    organizationId: string,
    input: Partial<CreateDocumentTypeInput> & { isActive?: boolean },
    actorId: string
  ): Promise<DocumentTypeDocument> {
    const docType = await DocumentTypeModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );
    if (!docType) throw new NotFoundError('Document type');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'document_type.update',
      entityType: 'document_type',
      entityId: id,
      metadata: { changes: input },
    });

    return docType;
  }

  // ============ Documents ============

  generateStoragePath(organizationId: string, fileName: string): string {
    const timestamp = Date.now();
    const randomId = crypto.randomBytes(8).toString('hex');
    const ext = fileName.split('.').pop() || '';
    return `organizations/${organizationId}/documents/${timestamp}-${randomId}.${ext}`;
  }

  async createDocument(input: CreateDocumentInput, actorId: string): Promise<DocumentDocument> {
    // Check storage limits
    const counters = await UsageCountersModel.findOne({ organizationId: input.organizationId });
    if (counters) {
      const currentStorage = counters.storageUsedBytes || 0;
      if (currentStorage + input.sizeBytes > USAGE_LIMITS.maxStorageBytes) {
        throw new LimitExceededError('Storage limit');
      }
    }

    // Verify document type exists
    const docType = await DocumentTypeModel.findOne({
      _id: input.documentTypeId,
      organizationId: input.organizationId,
      isActive: true,
    });
    if (!docType) throw new NotFoundError('Document type');

    // Validate mime type if restrictions exist
    if (docType.allowedMimeTypes && docType.allowedMimeTypes.length > 0) {
      const isAllowed = docType.allowedMimeTypes.some((allowed) => {
        if (allowed.endsWith('/*')) {
          return input.mimeType.startsWith(allowed.replace('/*', '/'));
        }
        return input.mimeType === allowed;
      });
      if (!isAllowed) {
        throw new ValidationError(`File type ${input.mimeType} not allowed for this document type`);
      }
    }

    // Validate file size if limit exists
    if (docType.maxFileSizeBytes && input.sizeBytes > docType.maxFileSizeBytes) {
      throw new ValidationError(`File size exceeds maximum of ${docType.maxFileSizeBytes} bytes`);
    }

    const storagePath = this.generateStoragePath(input.organizationId, input.fileName);

    const version: DocumentVersion = {
      versionNumber: 1,
      storagePath,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      uploadedBy: input.uploadedBy as any,
      uploadedAt: new Date(),
    };

    const document = await DocumentModel.create({
      organizationId: input.organizationId,
      documentTypeId: input.documentTypeId,
      name: input.name,
      description: input.description,
      contactId: input.contactId,
      leadId: input.leadId,
      workflowInstanceId: input.workflowInstanceId,
      eventId: input.eventId,
      invoiceId: input.invoiceId,
      assetId: input.assetId,
      taskId: input.taskId,
      currentVersion: 1,
      storagePath,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      versions: [version],
      visibility: input.visibility || docType.defaultVisibility,
      uploadedBy: input.uploadedBy,
      tags: input.tags,
      metadata: input.metadata,
    });

    // Update storage usage
    await UsageCountersModel.updateOne(
      { organizationId: input.organizationId },
      { $inc: { storageUsedBytes: input.sizeBytes } },
      { upsert: true }
    );

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'document.create',
      entityType: 'document',
      entityId: document._id.toString(),
      metadata: {
        name: input.name,
        fileName: input.fileName,
        documentTypeId: input.documentTypeId,
      },
    });

    // Notify portal user if document is portal-visible and linked to a contact
    if (input.contactId && document.visibility === 'portal_visible') {
      this.notifyPortalUserOfNewDocument(input.organizationId, input.contactId, document);
    }

    return document;
  }

  // Notify portal user of new document (async, non-blocking)
  private async notifyPortalUserOfNewDocument(
    organizationId: string,
    contactId: string,
    document: DocumentDocument
  ): Promise<void> {
    try {
      const { portalService } = await import('./portal.service');
      await portalService.notifyNewDocument(organizationId, contactId, {
        name: document.name,
        id: document._id.toString(),
      });
    } catch (error) {
      console.error('[DocumentService] Failed to notify portal user:', error);
    }
  }

  async getDocumentById(id: string, organizationId: string): Promise<DocumentDocument> {
    const document = await DocumentModel.findOne({ _id: id, organizationId })
      .populate('documentTypeId', 'name label')
      .populate('uploadedBy', 'firstName lastName');
    if (!document) throw new NotFoundError('Document');
    return document;
  }

  async queryDocuments(query: DocumentQuery): Promise<{ documents: DocumentDocument[]; total: number }> {
    const {
      organizationId,
      documentTypeId,
      contactId,
      leadId,
      workflowInstanceId,
      eventId,
      invoiceId,
      assetId,
      taskId,
      visibility,
      search,
      tags,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };

    if (documentTypeId) filter.documentTypeId = documentTypeId;
    if (contactId) filter.contactId = contactId;
    if (leadId) filter.leadId = leadId;
    if (workflowInstanceId) filter.workflowInstanceId = workflowInstanceId;
    if (eventId) filter.eventId = eventId;
    if (invoiceId) filter.invoiceId = invoiceId;
    if (assetId) filter.assetId = assetId;
    if (taskId) filter.taskId = taskId;
    if (visibility) filter.visibility = visibility;
    if (tags && tags.length > 0) filter.tags = { $in: tags };

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { fileName: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [documents, total] = await Promise.all([
      DocumentModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('documentTypeId', 'name label')
        .populate('uploadedBy', 'firstName lastName')
        .exec(),
      DocumentModel.countDocuments(filter),
    ]);

    return { documents, total };
  }

  async updateDocument(
    id: string,
    organizationId: string,
    input: UpdateDocumentInput,
    actorId: string
  ): Promise<DocumentDocument> {
    const document = await DocumentModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );
    if (!document) throw new NotFoundError('Document');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'document.update',
      entityType: 'document',
      entityId: id,
      metadata: { changes: input },
    });

    return document;
  }

  async uploadNewVersion(
    id: string,
    organizationId: string,
    fileName: string,
    mimeType: string,
    sizeBytes: number,
    actorId: string
  ): Promise<{ document: DocumentDocument; storagePath: string }> {
    const document = await DocumentModel.findOne({ _id: id, organizationId });
    if (!document) throw new NotFoundError('Document');

    // Check storage limits
    const counters = await UsageCountersModel.findOne({ organizationId });
    if (counters) {
      const currentStorage = counters.storageUsedBytes || 0;
      if (currentStorage + sizeBytes > USAGE_LIMITS.maxStorageBytes) {
        throw new LimitExceededError('Storage limit');
      }
    }

    const storagePath = this.generateStoragePath(organizationId, fileName);
    const newVersionNumber = document.currentVersion + 1;

    const version: DocumentVersion = {
      versionNumber: newVersionNumber,
      storagePath,
      fileName,
      mimeType,
      sizeBytes,
      uploadedBy: actorId as any,
      uploadedAt: new Date(),
    };

    document.versions.push(version);
    document.currentVersion = newVersionNumber;
    document.storagePath = storagePath;
    document.fileName = fileName;
    document.mimeType = mimeType;
    document.sizeBytes = sizeBytes;
    await document.save();

    // Update storage usage
    await UsageCountersModel.updateOne(
      { organizationId },
      { $inc: { storageUsedBytes: sizeBytes } }
    );

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'document.new_version',
      entityType: 'document',
      entityId: id,
      metadata: { version: newVersionNumber, fileName },
    });

    return { document, storagePath };
  }

  async deleteDocument(id: string, organizationId: string, actorId: string): Promise<string[]> {
    const document = await DocumentModel.findOne({ _id: id, organizationId });
    if (!document) throw new NotFoundError('Document');

    // Get all storage paths for cleanup
    const storagePaths = document.versions.map((v) => v.storagePath);

    // Calculate total size for storage counter update
    const totalSize = document.versions.reduce((sum, v) => sum + v.sizeBytes, 0);

    await document.deleteOne();

    // Update storage usage
    await UsageCountersModel.updateOne(
      { organizationId },
      { $inc: { storageUsedBytes: -totalSize } }
    );

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'document.delete',
      entityType: 'document',
      entityId: id,
      metadata: { name: document.name, fileName: document.fileName },
    });

    return storagePaths; // Return paths for cleanup by caller
  }

  async getDocumentsForContact(
    organizationId: string,
    contactId: string,
    portalVisible: boolean = false
  ): Promise<DocumentDocument[]> {
    const filter: any = { organizationId, contactId };
    if (portalVisible) {
      filter.visibility = 'portal_visible';
    }
    return DocumentModel.find(filter)
      .sort({ createdAt: -1 })
      .populate('documentTypeId', 'name label')
      .exec();
  }

  async getDocumentsForWorkflow(
    organizationId: string,
    workflowInstanceId: string
  ): Promise<DocumentDocument[]> {
    return DocumentModel.find({ organizationId, workflowInstanceId })
      .sort({ createdAt: -1 })
      .populate('documentTypeId', 'name label')
      .exec();
  }

  // ============ Stats ============

  async getDocumentCountsByType(organizationId: string): Promise<Map<string, number>> {
    const results = await DocumentModel.aggregate([
      { $match: { organizationId: organizationId } },
      { $group: { _id: '$documentTypeId', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    results.forEach((r) => countMap.set(r._id.toString(), r.count));
    return countMap;
  }

  async getStorageUsed(organizationId: string): Promise<number> {
    const result = await DocumentModel.aggregate([
      { $match: { organizationId: organizationId } },
      { $unwind: '$versions' },
      { $group: { _id: null, totalSize: { $sum: '$versions.sizeBytes' } } },
    ]);

    return result.length > 0 ? result[0].totalSize : 0;
  }

  async getRecentDocuments(organizationId: string, limit: number = 10): Promise<DocumentDocument[]> {
    return DocumentModel.find({ organizationId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('documentTypeId', 'name label')
      .populate('uploadedBy', 'firstName lastName')
      .exec();
  }
}

export const documentService = new DocumentService();
