import { SpreadsheetModel, SpreadsheetDocument } from '../models/schemas/spreadsheet.schema';
import { NotFoundError } from '../utils/errors';
import { auditService } from './audit.service';
import type { PaginationParams } from '@standard/shared';

// ============ Interfaces ============

interface CreateSpreadsheetInput {
  organizationId: string;
  name: string;
  description?: string;
  folderId?: string | null;
  data?: unknown; // FortuneSheet sheet array
  owner: string;
  visibility?: 'internal' | 'portal_visible' | 'shared';
  tags?: string[];
  linkedEntities?: Array<{ entityType: string; entityId: string }>;
}

interface UpdateSpreadsheetInput {
  name?: string;
  description?: string;
  folderId?: string | null;
  data?: unknown; // FortuneSheet sheet array
  visibility?: 'internal' | 'portal_visible' | 'shared';
  tags?: string[];
  linkedEntities?: Array<{ entityType: string; entityId: string }>;
}

interface SpreadsheetQuery extends PaginationParams {
  organizationId: string;
  owner?: string;
  visibility?: string;
  folderId?: string | null;
  search?: string;
  tags?: string[];
  linkedEntityId?: string;
  linkedEntityType?: string;
}

interface ShareSpreadsheetInput {
  userId: string;
  permission: 'view' | 'edit' | 'admin';
}

// Default empty spreadsheet data for FortuneSheet
const getDefaultSpreadsheetData = () => [
  {
    name: 'Sheet1',
    color: '',
    status: 1,
    order: 0,
    celldata: [],
    config: {},
    index: '0',
  },
];

class SpreadsheetService {
  // ============ Create ============

  async createSpreadsheet(input: CreateSpreadsheetInput, actorId: string): Promise<SpreadsheetDocument> {
    const spreadsheet = await SpreadsheetModel.create({
      organizationId: input.organizationId,
      name: input.name,
      description: input.description || '',
      folderId: input.folderId || null,
      data: input.data || getDefaultSpreadsheetData(),
      currentVersion: 1,
      versions: [],
      owner: input.owner,
      visibility: input.visibility || 'internal',
      linkedEntities: input.linkedEntities || [],
      sharedWith: [],
      tags: input.tags || [],
      lastModifiedBy: actorId,
      metadata: {},
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'spreadsheet.create',
      entityType: 'spreadsheet',
      entityId: spreadsheet._id.toString(),
      metadata: { name: input.name },
    });

    return spreadsheet;
  }

  // ============ Read ============

  async getSpreadsheetById(id: string, organizationId: string): Promise<SpreadsheetDocument> {
    const spreadsheet = await SpreadsheetModel.findOne({ _id: id, organizationId })
      .populate('owner', 'firstName lastName email')
      .populate('lastModifiedBy', 'firstName lastName email')
      .populate('sharedWith.userId', 'firstName lastName email');

    if (!spreadsheet) throw new NotFoundError('Spreadsheet');
    return spreadsheet;
  }

  async querySpreadsheets(
    query: SpreadsheetQuery
  ): Promise<{ spreadsheets: SpreadsheetDocument[]; total: number; page: number; limit: number }> {
    const { organizationId, owner, visibility, folderId, search, tags, linkedEntityId, linkedEntityType, page = 1, limit = 20 } = query;

    const filter: Record<string, unknown> = { organizationId };

    if (owner) filter.owner = owner;
    if (visibility) filter.visibility = visibility;
    if (tags && tags.length > 0) filter.tags = { $in: tags };

    // Handle folderId filtering - null means root folder
    if (folderId !== undefined) {
      filter.folderId = folderId === null ? null : folderId;
    }

    if (linkedEntityId && linkedEntityType) {
      filter['linkedEntities'] = {
        $elemMatch: { entityType: linkedEntityType, entityId: linkedEntityId },
      };
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    const [spreadsheets, total] = await Promise.all([
      SpreadsheetModel.find(filter)
        .populate('owner', 'firstName lastName email')
        .populate('lastModifiedBy', 'firstName lastName email')
        .sort({ updatedAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .select('-data -versions') // Exclude heavy data for list view
        .exec(),
      SpreadsheetModel.countDocuments(filter),
    ]);

    return { spreadsheets, total, page, limit };
  }

  // ============ Update ============

  async updateSpreadsheet(
    id: string,
    organizationId: string,
    input: UpdateSpreadsheetInput,
    actorId: string,
    saveVersion: boolean = false
  ): Promise<SpreadsheetDocument> {
    const spreadsheet = await SpreadsheetModel.findOne({ _id: id, organizationId });
    if (!spreadsheet) throw new NotFoundError('Spreadsheet');

    // If saving version and data is being updated, store current version
    if (saveVersion && input.data) {
      spreadsheet.versions.push({
        versionNumber: spreadsheet.currentVersion,
        data: spreadsheet.data,
        savedAt: new Date(),
        savedBy: actorId as any,
        changeDescription: `Version ${spreadsheet.currentVersion}`,
      });
      spreadsheet.currentVersion += 1;

      // Keep only last 50 versions
      if (spreadsheet.versions.length > 50) {
        spreadsheet.versions = spreadsheet.versions.slice(-50);
      }
    }

    // Apply updates
    if (input.name !== undefined) spreadsheet.name = input.name;
    if (input.description !== undefined) spreadsheet.description = input.description;
    if (input.folderId !== undefined) spreadsheet.folderId = input.folderId as any;
    if (input.data !== undefined) {
      spreadsheet.data = input.data;
      // Mark Mixed type field as modified for Mongoose to detect changes
      spreadsheet.markModified('data');
    }
    if (input.visibility !== undefined) spreadsheet.visibility = input.visibility;
    if (input.tags !== undefined) spreadsheet.tags = input.tags;
    if (input.linkedEntities !== undefined) spreadsheet.linkedEntities = input.linkedEntities as any;

    spreadsheet.lastModifiedBy = actorId as any;
    await spreadsheet.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'spreadsheet.update',
      entityType: 'spreadsheet',
      entityId: id,
      metadata: { name: spreadsheet.name },
    });

    return spreadsheet;
  }

  // ============ Delete ============

  async deleteSpreadsheet(id: string, organizationId: string, actorId: string): Promise<void> {
    const spreadsheet = await SpreadsheetModel.findOne({ _id: id, organizationId });
    if (!spreadsheet) throw new NotFoundError('Spreadsheet');

    await spreadsheet.deleteOne();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'spreadsheet.delete',
      entityType: 'spreadsheet',
      entityId: id,
      metadata: { name: spreadsheet.name },
    });
  }

  // ============ Sharing ============

  async shareSpreadsheet(
    id: string,
    organizationId: string,
    sharing: ShareSpreadsheetInput,
    actorId: string
  ): Promise<SpreadsheetDocument> {
    const spreadsheet = await SpreadsheetModel.findOne({ _id: id, organizationId });
    if (!spreadsheet) throw new NotFoundError('Spreadsheet');

    // Remove existing share for this user if any
    spreadsheet.sharedWith = spreadsheet.sharedWith.filter(
      (s) => s.userId.toString() !== sharing.userId
    );

    // Add new share
    spreadsheet.sharedWith.push({
      userId: sharing.userId as any,
      permission: sharing.permission,
    });

    await spreadsheet.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'spreadsheet.share',
      entityType: 'spreadsheet',
      entityId: id,
      metadata: { sharedWith: sharing.userId, permission: sharing.permission },
    });

    return spreadsheet;
  }

  async unshareSpreadsheet(
    id: string,
    organizationId: string,
    userId: string,
    actorId: string
  ): Promise<SpreadsheetDocument> {
    const spreadsheet = await SpreadsheetModel.findOne({ _id: id, organizationId });
    if (!spreadsheet) throw new NotFoundError('Spreadsheet');

    spreadsheet.sharedWith = spreadsheet.sharedWith.filter(
      (s) => s.userId.toString() !== userId
    );

    await spreadsheet.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'spreadsheet.unshare',
      entityType: 'spreadsheet',
      entityId: id,
      metadata: { unsharedUser: userId },
    });

    return spreadsheet;
  }

  // ============ Version History ============

  async getSpreadsheetVersion(
    id: string,
    organizationId: string,
    versionNumber: number
  ): Promise<unknown | null> {
    const spreadsheet = await SpreadsheetModel.findOne({ _id: id, organizationId });
    if (!spreadsheet) throw new NotFoundError('Spreadsheet');

    const version = spreadsheet.versions.find((v) => v.versionNumber === versionNumber);
    return version ? version.data : null;
  }

  async restoreSpreadsheetVersion(
    id: string,
    organizationId: string,
    versionNumber: number,
    actorId: string
  ): Promise<SpreadsheetDocument> {
    const spreadsheet = await SpreadsheetModel.findOne({ _id: id, organizationId });
    if (!spreadsheet) throw new NotFoundError('Spreadsheet');

    const version = spreadsheet.versions.find((v) => v.versionNumber === versionNumber);
    if (!version) throw new NotFoundError('Version');

    // Save current as new version before restoring
    spreadsheet.versions.push({
      versionNumber: spreadsheet.currentVersion,
      data: spreadsheet.data as Record<string, unknown>,
      savedAt: new Date(),
      savedBy: actorId as any,
      changeDescription: `Before restore to v${versionNumber}`,
    });

    spreadsheet.data = version.data;
    spreadsheet.currentVersion += 1;
    spreadsheet.lastModifiedBy = actorId as any;

    await spreadsheet.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'spreadsheet.restore_version',
      entityType: 'spreadsheet',
      entityId: id,
      metadata: { restoredVersion: versionNumber },
    });

    return spreadsheet;
  }

  // ============ Duplicate ============

  async duplicateSpreadsheet(
    id: string,
    organizationId: string,
    newName: string,
    actorId: string
  ): Promise<SpreadsheetDocument> {
    const original = await SpreadsheetModel.findOne({ _id: id, organizationId });
    if (!original) throw new NotFoundError('Spreadsheet');

    const duplicate = await SpreadsheetModel.create({
      organizationId,
      name: newName,
      description: original.description,
      folderId: original.folderId || null,
      data: original.data,
      currentVersion: 1,
      versions: [],
      owner: actorId,
      visibility: 'internal',
      linkedEntities: [],
      sharedWith: [],
      tags: original.tags,
      lastModifiedBy: actorId,
      metadata: {},
    });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'spreadsheet.duplicate',
      entityType: 'spreadsheet',
      entityId: duplicate._id.toString(),
      metadata: { originalId: id, name: newName },
    });

    return duplicate;
  }
}

export const spreadsheetService = new SpreadsheetService();
