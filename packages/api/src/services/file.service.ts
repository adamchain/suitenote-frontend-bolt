import { FileTypeModel, FileTypeDocument } from '../models/schemas/fileType.schema';
import { FileModel, FileDocument } from '../models/schemas/file.schema';
import { FolderModel, FolderDocument } from '../models/schemas/folder.schema';
import { UsageCountersModel } from '../models/schemas/usageCounters.schema';
import { NotFoundError, ValidationError, LimitExceededError } from '../utils/errors';
import { auditService } from './audit.service';
import { trashService } from './trash.service';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { getPlanLimits } from '@standard/shared';
import type { PaginationParams, FileVisibility, FileVersion, ESignatureStatus, PlanId } from '@standard/shared';
import crypto from 'crypto';

// ============ Interfaces ============

interface CreateFileTypeInput {
  organizationId: string;
  name: string;
  label: string;
  description?: string;
  requiredForWorkflows?: string[];
  defaultVisibility: FileVisibility;
  allowedMimeTypes?: string[];
  maxFileSizeBytes?: number;
  allowESignature?: boolean;
  defaultTemplateId?: string;
}

interface CreateFileInput {
  organizationId: string;
  fileTypeId: string;
  folderId?: string;
  name: string;
  description?: string;
  contactId?: string;
  leadId?: string;
  workflowInstanceId?: string;
  eventId?: string;
  invoiceId?: string;
  assetId?: string;
  taskId?: string;
  projectId?: string;
  fileName: string;
  mimeType: string;
  sizeBytes: number;
  visibility?: FileVisibility;
  uploadedBy: string;
  tags?: string[];
  metadata?: Record<string, unknown>;
}

interface CreateFolderInput {
  organizationId: string;
  name: string;
  parentId?: string;
  color?: string;
  createdBy: string;
}

interface UpdateFolderInput {
  name?: string;
  parentId?: string | null;
  color?: string;
}

interface UpdateFileInput {
  name?: string;
  description?: string;
  folderId?: string | null;
  visibility?: FileVisibility;
  tags?: string[];
}

interface FileQuery extends PaginationParams {
  organizationId: string;
  fileTypeId?: string;
  folderId?: string | null; // null means root level (no folder)
  contactId?: string;
  leadId?: string;
  workflowInstanceId?: string;
  eventId?: string;
  invoiceId?: string;
  assetId?: string;
  taskId?: string;
  projectId?: string;
  visibility?: FileVisibility;
  eSignatureStatus?: ESignatureStatus;
  search?: string;
  tags?: string[];
}

class FileService {
  // ============ File Types ============

  async createFileType(input: CreateFileTypeInput, actorId: string): Promise<FileTypeDocument> {
    const fileType = await FileTypeModel.create({
      ...input,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'file_type.create',
      entityType: 'file_type',
      entityId: fileType._id.toString(),
      metadata: { name: input.name },
    });

    return fileType;
  }

  async getFileTypes(organizationId: string, activeOnly: boolean = false): Promise<FileTypeDocument[]> {
    const filter: any = { organizationId };
    if (activeOnly) filter.isActive = true;
    return FileTypeModel.find(filter).sort({ name: 1 }).exec();
  }

  async getFileTypeById(id: string, organizationId: string): Promise<FileTypeDocument> {
    const fileType = await FileTypeModel.findOne({ _id: id, organizationId });
    if (!fileType) throw new NotFoundError('File type');
    return fileType;
  }

  async updateFileType(
    id: string,
    organizationId: string,
    input: Partial<CreateFileTypeInput> & { isActive?: boolean },
    actorId: string
  ): Promise<FileTypeDocument> {
    const fileType = await FileTypeModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );
    if (!fileType) throw new NotFoundError('File type');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'file_type.update',
      entityType: 'file_type',
      entityId: id,
      metadata: { changes: input },
    });

    return fileType;
  }

  // ============ Files ============

  generateStoragePath(organizationId: string, fileName: string): string {
    const timestamp = Date.now();
    const randomId = crypto.randomBytes(8).toString('hex');
    const ext = fileName.split('.').pop() || '';
    return `organizations/${organizationId}/files/${timestamp}-${randomId}.${ext}`;
  }

  async createFile(input: CreateFileInput, actorId: string): Promise<FileDocument> {
    // Get organization to check plan-specific limits
    const org = await OrganizationModel.findById(input.organizationId).select('subscription').lean();
    const planId = org?.subscription?.planId as PlanId | undefined;
    const planLimits = getPlanLimits(planId);

    // Check storage limits based on plan
    const counters = await UsageCountersModel.findOne({ organizationId: input.organizationId });
    if (counters) {
      const currentStorage = counters.storageUsedBytes || 0;
      if (currentStorage + input.sizeBytes > planLimits.maxStorageBytes) {
        const maxGB = planLimits.maxStorageBytes / (1024 * 1024 * 1024);
        throw new LimitExceededError(`Storage limit reached (${maxGB} GB max for your plan)`);
      }
    }

    // Verify file type exists
    const fileType = await FileTypeModel.findOne({
      _id: input.fileTypeId,
      organizationId: input.organizationId,
      isActive: true,
    });
    if (!fileType) throw new NotFoundError('File type');

    // Validate mime type if restrictions exist
    if (fileType.allowedMimeTypes && fileType.allowedMimeTypes.length > 0) {
      const isAllowed = fileType.allowedMimeTypes.some((allowed: string) => {
        if (allowed.endsWith('/*')) {
          return input.mimeType.startsWith(allowed.replace('/*', '/'));
        }
        return input.mimeType === allowed;
      });
      if (!isAllowed) {
        throw new ValidationError(`File type ${input.mimeType} not allowed for this file type`);
      }
    }

    // Validate file size if limit exists
    if (fileType.maxFileSizeBytes && input.sizeBytes > fileType.maxFileSizeBytes) {
      throw new ValidationError(`File size exceeds maximum of ${fileType.maxFileSizeBytes} bytes`);
    }

    const storagePath = this.generateStoragePath(input.organizationId, input.fileName);

    const version: FileVersion = {
      versionNumber: 1,
      storagePath,
      fileName: input.fileName,
      mimeType: input.mimeType,
      sizeBytes: input.sizeBytes,
      uploadedBy: input.uploadedBy as any,
      uploadedAt: new Date(),
    };

    const file = await FileModel.create({
      organizationId: input.organizationId,
      fileTypeId: input.fileTypeId,
      folderId: input.folderId,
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
      visibility: input.visibility || fileType.defaultVisibility,
      eSignatureStatus: 'none',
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
      action: 'file.create',
      entityType: 'file',
      entityId: file._id.toString(),
      metadata: {
        name: input.name,
        fileName: input.fileName,
        fileTypeId: input.fileTypeId,
      },
    });

    return file;
  }

  async getFileById(id: string, organizationId: string): Promise<FileDocument> {
    const file = await FileModel.findOne({ _id: id, organizationId })
      .populate('fileTypeId', 'name label allowESignature')
      .populate('uploadedBy', 'firstName lastName')
      .populate('sentForSignatureBy', 'firstName lastName');
    if (!file) throw new NotFoundError('File');
    return file;
  }

  async queryFiles(query: FileQuery): Promise<{ files: FileDocument[]; total: number }> {
    const {
      organizationId,
      fileTypeId,
      folderId,
      contactId,
      leadId,
      workflowInstanceId,
      eventId,
      invoiceId,
      assetId,
      taskId,
      projectId,
      visibility,
      eSignatureStatus,
      search,
      tags,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };

    if (fileTypeId) filter.fileTypeId = fileTypeId;
    // Handle folder filtering - null means root level, undefined means all files
    if (folderId === null) {
      filter.folderId = { $exists: false };
    } else if (folderId) {
      filter.folderId = folderId;
    }
    if (contactId) filter.contactId = contactId;
    if (leadId) filter.leadId = leadId;
    if (workflowInstanceId) filter.workflowInstanceId = workflowInstanceId;
    if (eventId) filter.eventId = eventId;
    if (invoiceId) filter.invoiceId = invoiceId;
    if (assetId) filter.assetId = assetId;
    if (taskId) filter.taskId = taskId;
    if (projectId) filter.projectId = projectId;
    if (visibility) filter.visibility = visibility;
    if (eSignatureStatus) filter.eSignatureStatus = eSignatureStatus;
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

    const [files, total] = await Promise.all([
      FileModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('fileTypeId', 'name label allowESignature')
        .populate('uploadedBy', 'firstName lastName')
        .exec(),
      FileModel.countDocuments(filter),
    ]);

    return { files, total };
  }

  async updateFile(
    id: string,
    organizationId: string,
    input: UpdateFileInput,
    actorId: string
  ): Promise<FileDocument> {
    const file = await FileModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );
    if (!file) throw new NotFoundError('File');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'file.update',
      entityType: 'file',
      entityId: id,
      metadata: { changes: input },
    });

    return file;
  }

  async uploadNewVersion(
    id: string,
    organizationId: string,
    fileName: string,
    mimeType: string,
    sizeBytes: number,
    actorId: string,
    isSignedVersion: boolean = false
  ): Promise<{ file: FileDocument; storagePath: string }> {
    const file = await FileModel.findOne({ _id: id, organizationId });
    if (!file) throw new NotFoundError('File');

    // Get organization to check plan-specific limits
    const org = await OrganizationModel.findById(organizationId).select('subscription').lean();
    const planId = org?.subscription?.planId as PlanId | undefined;
    const planLimits = getPlanLimits(planId);

    // Check storage limits based on plan
    const counters = await UsageCountersModel.findOne({ organizationId });
    if (counters) {
      const currentStorage = counters.storageUsedBytes || 0;
      if (currentStorage + sizeBytes > planLimits.maxStorageBytes) {
        const maxGB = planLimits.maxStorageBytes / (1024 * 1024 * 1024);
        throw new LimitExceededError(`Storage limit reached (${maxGB} GB max for your plan)`);
      }
    }

    const storagePath = this.generateStoragePath(organizationId, fileName);
    const newVersionNumber = file.currentVersion + 1;

    const version: FileVersion = {
      versionNumber: newVersionNumber,
      storagePath,
      fileName,
      mimeType,
      sizeBytes,
      uploadedBy: actorId as any,
      uploadedAt: new Date(),
      isSignedVersion,
    };

    file.versions.push(version);
    file.currentVersion = newVersionNumber;
    file.storagePath = storagePath;
    file.fileName = fileName;
    file.mimeType = mimeType;
    file.sizeBytes = sizeBytes;

    if (isSignedVersion) {
      file.signedDocumentPath = storagePath;
    }

    await file.save();

    // Update storage usage
    await UsageCountersModel.updateOne(
      { organizationId },
      { $inc: { storageUsedBytes: sizeBytes } }
    );

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'file.new_version',
      entityType: 'file',
      entityId: id,
      metadata: { version: newVersionNumber, fileName, isSignedVersion },
    });

    return { file, storagePath };
  }

  async deleteFile(id: string, organizationId: string, actorId: string): Promise<string[]> {
    const file = await FileModel.findOne({ _id: id, organizationId });
    if (!file) throw new NotFoundError('File');

    // Get all storage paths for cleanup
    const storagePaths = file.versions.map((v: any) => v.storagePath);
    if (file.signedDocumentPath) {
      storagePaths.push(file.signedDocumentPath);
    }

    // Calculate total size for storage counter update
    const totalSize = file.versions.reduce((sum: number, v: any) => sum + v.sizeBytes, 0);

    // Move to trash before deletion
    await trashService.moveToTrash({
      organizationId,
      entityType: 'file',
      entityId: id,
      entityData: {
        ...file.toObject(),
        size: totalSize, // Store total size for restore
      },
      displayName: file.name || file.fileName || `File ${id.slice(-6)}`,
      deletedBy: actorId,
    });

    await file.deleteOne();

    // Update storage usage
    await UsageCountersModel.updateOne(
      { organizationId },
      { $inc: { storageUsedBytes: -totalSize } }
    );

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'file.delete',
      entityType: 'file',
      entityId: id,
      metadata: { name: file.name, fileName: file.fileName, movedToTrash: true },
    });

    return storagePaths; // Return paths for cleanup by caller
  }

  async getFilesForContact(
    organizationId: string,
    contactId: string,
    portalVisible: boolean = false
  ): Promise<FileDocument[]> {
    const filter: any = { organizationId, contactId };
    if (portalVisible) {
      filter.visibility = 'portal_visible';
    }
    return FileModel.find(filter)
      .sort({ createdAt: -1 })
      .populate('fileTypeId', 'name label')
      .exec();
  }

  async getFilesForWorkflow(
    organizationId: string,
    workflowInstanceId: string
  ): Promise<FileDocument[]> {
    return FileModel.find({ organizationId, workflowInstanceId })
      .sort({ createdAt: -1 })
      .populate('fileTypeId', 'name label')
      .exec();
  }

  async getFilesPendingSignature(organizationId: string): Promise<FileDocument[]> {
    return FileModel.find({
      organizationId,
      eSignatureStatus: { $in: ['pending', 'awaiting'] },
    })
      .sort({ sentForSignatureAt: -1 })
      .populate('fileTypeId', 'name label')
      .populate('sentForSignatureBy', 'firstName lastName')
      .exec();
  }

  // ============ Stats ============

  async getFileCountsByType(organizationId: string): Promise<Map<string, number>> {
    const results = await FileModel.aggregate([
      { $match: { organizationId: organizationId } },
      { $group: { _id: '$fileTypeId', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    results.forEach((r) => countMap.set(r._id.toString(), r.count));
    return countMap;
  }

  async getStorageUsed(organizationId: string): Promise<number> {
    const result = await FileModel.aggregate([
      { $match: { organizationId: organizationId } },
      { $unwind: '$versions' },
      { $group: { _id: null, totalSize: { $sum: '$versions.sizeBytes' } } },
    ]);

    return result.length > 0 ? result[0].totalSize : 0;
  }

  async getRecentFiles(organizationId: string, limit: number = 10): Promise<FileDocument[]> {
    return FileModel.find({ organizationId })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('fileTypeId', 'name label')
      .populate('uploadedBy', 'firstName lastName')
      .exec();
  }

  /**
   * Create a plain HTML document (like a simple Google Doc)
   */
  async createPlainDoc(
    input: {
      organizationId: string;
      name: string;
      content: string;
      folderId?: string;
      visibility?: FileVisibility;
    },
    actorId: string
  ): Promise<{ file: FileDocument; storagePath: string }> {
    // Get or create a "Document" file type
    let fileType = await FileTypeModel.findOne({
      organizationId: input.organizationId,
      name: 'plain_doc',
    });

    if (!fileType) {
      fileType = await FileTypeModel.create({
        organizationId: input.organizationId,
        name: 'plain_doc',
        label: 'Document',
        description: 'Plain text document',
        defaultVisibility: 'internal',
        allowedMimeTypes: ['text/html'],
        isActive: true,
      });
    }

    // Create HTML file content
    const htmlContent = `<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <title>${input.name}</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; padding: 40px; max-width: 800px; margin: 0 auto; line-height: 1.6; }
    h1 { font-size: 2em; margin-bottom: 0.5em; }
    h2 { font-size: 1.5em; margin-top: 1em; }
    ul, ol { padding-left: 2em; }
    a { color: #0066cc; }
  </style>
</head>
<body>
${input.content}
</body>
</html>`;

    const contentBuffer = Buffer.from(htmlContent, 'utf-8');
    const sizeBytes = contentBuffer.length;
    const fileName = `${input.name.replace(/[^a-zA-Z0-9-_\s]/g, '')}.html`;

    const storagePath = this.generateStoragePath(input.organizationId, fileName);

    const version: FileVersion = {
      versionNumber: 1,
      storagePath,
      fileName,
      mimeType: 'text/html',
      sizeBytes,
      uploadedBy: actorId as any,
      uploadedAt: new Date(),
    };

    const file = await FileModel.create({
      organizationId: input.organizationId,
      fileTypeId: fileType._id,
      folderId: input.folderId,
      name: input.name,
      currentVersion: 1,
      storagePath,
      fileName,
      mimeType: 'text/html',
      sizeBytes,
      versions: [version],
      visibility: input.visibility || 'internal',
      eSignatureStatus: 'none',
      uploadedBy: actorId,
      metadata: { isPlainDoc: true },
    });

    // Update storage usage
    await UsageCountersModel.updateOne(
      { organizationId: input.organizationId },
      { $inc: { storageUsedBytes: sizeBytes } },
      { upsert: true }
    );

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'file.create',
      entityType: 'file',
      entityId: file._id.toString(),
      metadata: {
        name: input.name,
        fileName,
        isPlainDoc: true,
      },
    });

    return { file, storagePath, contentBuffer } as any;
  }

  async getSignatureStats(organizationId: string): Promise<{
    pending: number;
    awaiting: number;
    completed: number;
    expired: number;
  }> {
    const results = await FileModel.aggregate([
      {
        $match: {
          organizationId: organizationId,
          eSignatureStatus: { $ne: 'none' },
        },
      },
      {
        $group: {
          _id: '$eSignatureStatus',
          count: { $sum: 1 },
        },
      },
    ]);

    const stats = { pending: 0, awaiting: 0, completed: 0, expired: 0 };
    results.forEach((r) => {
      if (r._id in stats) {
        stats[r._id as keyof typeof stats] = r.count;
      }
    });

    return stats;
  }

  // ============ Folders ============

  async createFolder(input: CreateFolderInput, actorId: string): Promise<FolderDocument> {
    // Verify parent folder exists if provided
    if (input.parentId) {
      const parent = await FolderModel.findOne({
        _id: input.parentId,
        organizationId: input.organizationId,
      });
      if (!parent) throw new NotFoundError('Parent folder');
    }

    const folder = await FolderModel.create({
      organizationId: input.organizationId,
      name: input.name,
      parentId: input.parentId,
      color: input.color,
      createdBy: input.createdBy,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'folder.create',
      entityType: 'folder',
      entityId: folder._id.toString(),
      metadata: { name: input.name, parentId: input.parentId },
    });

    return folder;
  }

  async getFolders(
    organizationId: string,
    parentId?: string | null
  ): Promise<FolderDocument[]> {
    const filter: any = { organizationId };

    if (parentId === null) {
      // Root level folders only
      filter.parentId = { $exists: false };
    } else if (parentId) {
      // Children of specific folder
      filter.parentId = parentId;
    }
    // If parentId is undefined, get all folders

    return FolderModel.find(filter)
      .sort({ name: 1 })
      .populate('createdBy', 'firstName lastName')
      .exec();
  }

  // Get all folders for tree view
  async getAllFolders(organizationId: string) {
    return FolderModel.find({ organizationId })
      .sort({ name: 1 })
      .populate('createdBy', 'firstName lastName')
      .lean()
      .exec();
  }

  async getFolderById(id: string, organizationId: string): Promise<FolderDocument> {
    const folder = await FolderModel.findOne({ _id: id, organizationId })
      .populate('createdBy', 'firstName lastName');
    if (!folder) throw new NotFoundError('Folder');
    return folder;
  }

  async updateFolder(
    id: string,
    organizationId: string,
    input: UpdateFolderInput,
    actorId: string
  ): Promise<FolderDocument> {
    // Prevent circular reference
    if (input.parentId === id) {
      throw new ValidationError('Folder cannot be its own parent');
    }

    // If setting a new parent, verify it exists and isn't a descendant
    if (input.parentId) {
      const parent = await FolderModel.findOne({
        _id: input.parentId,
        organizationId,
      });
      if (!parent) throw new NotFoundError('Parent folder');
    }

    const updateData: any = {};
    if (input.name !== undefined) updateData.name = input.name;
    if (input.color !== undefined) updateData.color = input.color;
    if (input.parentId !== undefined) {
      if (input.parentId === null) {
        updateData.$unset = { parentId: 1 };
      } else {
        updateData.parentId = input.parentId;
      }
    }

    const folder = await FolderModel.findOneAndUpdate(
      { _id: id, organizationId },
      updateData,
      { new: true }
    );
    if (!folder) throw new NotFoundError('Folder');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'folder.update',
      entityType: 'folder',
      entityId: id,
      metadata: { changes: input },
    });

    return folder;
  }

  async deleteFolder(
    id: string,
    organizationId: string,
    actorId: string,
    moveFilesToRoot: boolean = true
  ): Promise<void> {
    const folder = await FolderModel.findOne({ _id: id, organizationId });
    if (!folder) throw new NotFoundError('Folder');

    // Check for subfolders
    const subfolders = await FolderModel.countDocuments({
      organizationId,
      parentId: id,
    });
    if (subfolders > 0) {
      throw new ValidationError('Cannot delete folder with subfolders. Delete subfolders first.');
    }

    // Handle files in this folder
    if (moveFilesToRoot) {
      // Move files to root level
      await FileModel.updateMany(
        { organizationId, folderId: id },
        { $unset: { folderId: 1 } }
      );
    }

    await folder.deleteOne();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'folder.delete',
      entityType: 'folder',
      entityId: id,
      metadata: { name: folder.name },
    });
  }

  async getFolderBreadcrumb(
    id: string,
    organizationId: string
  ) {
    const breadcrumb: FolderDocument[] = [];
    let currentId: string | undefined = id;

    while (currentId) {
      const folder: FolderDocument | null = await FolderModel.findOne({
        _id: currentId,
        organizationId,
      });
      if (!folder) break;
      breadcrumb.unshift(folder);
      currentId = folder.parentId?.toString();
    }

    return breadcrumb;
  }
}

export const fileService = new FileService();

// Backward compatibility alias
export const documentService = fileService;
