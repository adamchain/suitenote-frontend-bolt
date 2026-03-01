import { TrashItemModel, TrashItemDocument } from '../models/schemas/trash.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { ContactNoteModel } from '../models/schemas/contactNote.schema';
import { RelationshipModel } from '../models/schemas/relationship.schema';
import { TaskModel } from '../models/schemas/task.schema';
import { TaskNoteModel } from '../models/schemas/taskNote.schema';
import { FileModel } from '../models/schemas/file.schema';
import { LeadModel } from '../models/schemas/lead.schema';
import { LeadNoteModel } from '../models/schemas/leadNote.schema';
import { UsageCountersModel } from '../models/schemas/usageCounters.schema';
import { NotFoundError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import type { PaginationParams } from '@standard/shared';
import mongoose from 'mongoose';

// Number of days items remain in trash before permanent deletion
const TRASH_RETENTION_DAYS = 7;

interface MoveToTrashInput {
  organizationId: string;
  entityType: string;
  entityId: string;
  entityData: Record<string, unknown>;
  relatedData?: Record<string, unknown>;
  displayName: string;
  deletedBy: string;
}

interface TrashQuery extends PaginationParams {
  organizationId: string;
  entityType?: string;
  search?: string;
}

class TrashService {
  /**
   * Move an entity to trash (soft delete)
   */
  async moveToTrash(input: MoveToTrashInput): Promise<TrashItemDocument> {
    const deletedAt = new Date();
    const expiresAt = new Date(deletedAt);
    expiresAt.setDate(expiresAt.getDate() + TRASH_RETENTION_DAYS);

    const trashItem = await TrashItemModel.create({
      organizationId: input.organizationId,
      entityType: input.entityType,
      entityId: input.entityId,
      entityData: input.entityData,
      relatedData: input.relatedData || {},
      deletedBy: input.deletedBy,
      deletedAt,
      expiresAt,
      displayName: input.displayName,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId: input.deletedBy,
      actorType: 'user',
      action: 'trash.move_to_trash',
      entityType: input.entityType,
      entityId: input.entityId,
      metadata: {
        displayName: input.displayName,
        expiresAt,
      },
    });

    return trashItem;
  }

  /**
   * List items in trash for an organization
   */
  async list(query: TrashQuery): Promise<{ items: TrashItemDocument[]; total: number }> {
    const { organizationId, entityType, search, page = 1, limit = 50 } = query;
    const skip = (page - 1) * limit;

    const filter: Record<string, unknown> = { organizationId };

    if (entityType) {
      filter.entityType = entityType;
    }

    if (search) {
      filter.$text = { $search: search };
    }

    const [items, total] = await Promise.all([
      TrashItemModel.find(filter)
        .sort({ deletedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('deletedBy', 'firstName lastName')
        .exec(),
      TrashItemModel.countDocuments(filter),
    ]);

    return { items, total };
  }

  /**
   * Get a single trash item by ID
   */
  async getById(id: string, organizationId: string): Promise<TrashItemDocument> {
    const trashItem = await TrashItemModel.findOne({ _id: id, organizationId })
      .populate('deletedBy', 'firstName lastName')
      .exec();

    if (!trashItem) {
      throw new NotFoundError('Trash item');
    }

    return trashItem;
  }

  /**
   * Permanently delete an item from trash
   */
  async permanentDelete(id: string, organizationId: string, actorId: string): Promise<void> {
    const trashItem = await TrashItemModel.findOne({ _id: id, organizationId });

    if (!trashItem) {
      throw new NotFoundError('Trash item');
    }

    await trashItem.deleteOne();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'trash.permanent_delete',
      entityType: trashItem.entityType,
      entityId: trashItem.entityId.toString(),
      metadata: {
        displayName: trashItem.displayName,
      },
    });
  }

  /**
   * Empty all trash for an organization
   */
  async emptyTrash(organizationId: string, actorId: string): Promise<number> {
    const result = await TrashItemModel.deleteMany({ organizationId });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'trash.empty_all',
      entityType: 'trash',
      entityId: organizationId,
      metadata: {
        deletedCount: result.deletedCount,
      },
    });

    return result.deletedCount;
  }

  /**
   * Get the data needed to restore an item
   * Returns the entity data and related data stored in the trash item
   */
  async getRestoreData(id: string, organizationId: string): Promise<{
    entityType: string;
    entityId: string;
    entityData: Record<string, unknown>;
    relatedData: Record<string, unknown>;
  }> {
    const trashItem = await TrashItemModel.findOne({ _id: id, organizationId });

    if (!trashItem) {
      throw new NotFoundError('Trash item');
    }

    return {
      entityType: trashItem.entityType,
      entityId: trashItem.entityId.toString(),
      entityData: trashItem.entityData as Record<string, unknown>,
      relatedData: trashItem.relatedData as Record<string, unknown>,
    };
  }

  /**
   * Remove item from trash after successful restore
   */
  async removeFromTrash(id: string, organizationId: string, actorId: string): Promise<void> {
    const trashItem = await TrashItemModel.findOne({ _id: id, organizationId });

    if (!trashItem) {
      throw new NotFoundError('Trash item');
    }

    await trashItem.deleteOne();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'trash.restore',
      entityType: trashItem.entityType,
      entityId: trashItem.entityId.toString(),
      metadata: {
        displayName: trashItem.displayName,
      },
    });
  }

  /**
   * Get count of items in trash
   */
  async getCount(organizationId: string): Promise<number> {
    return TrashItemModel.countDocuments({ organizationId });
  }

  /**
   * Get count by entity type
   */
  async getCountByType(organizationId: string): Promise<Record<string, number>> {
    const counts = await TrashItemModel.aggregate([
      { $match: { organizationId } },
      { $group: { _id: '$entityType', count: { $sum: 1 } } },
    ]);

    return counts.reduce((acc, item) => {
      acc[item._id] = item.count;
      return acc;
    }, {} as Record<string, number>);
  }

  /**
   * Restore an item from trash back to its original collection
   */
  async restore(
    id: string,
    organizationId: string,
    actorId: string
  ): Promise<{ entityType: string; entityId: string }> {
    const trashItem = await TrashItemModel.findOne({ _id: id, organizationId });

    if (!trashItem) {
      throw new NotFoundError('Trash item');
    }

    const entityType = trashItem.entityType;
    const entityData = trashItem.entityData as Record<string, unknown>;
    const relatedData = (trashItem.relatedData || {}) as Record<string, unknown>;

    // Restore the entity based on its type
    switch (entityType) {
      case 'contact':
        await this.restoreContact(entityData, relatedData, organizationId);
        break;
      case 'task':
        await this.restoreTask(entityData, relatedData, organizationId);
        break;
      case 'file':
        await this.restoreFile(entityData, organizationId);
        break;
      case 'deal':
        await this.restoreLead(entityData, relatedData);
        break;
      default:
        throw new ValidationError(`Restore not supported for entity type: ${entityType}`);
    }

    // Remove from trash after successful restore
    await trashItem.deleteOne();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'trash.restore',
      entityType,
      entityId: trashItem.entityId.toString(),
      metadata: {
        displayName: trashItem.displayName,
      },
    });

    return {
      entityType,
      entityId: trashItem.entityId.toString(),
    };
  }

  /**
   * Restore a contact and its related data
   */
  private async restoreContact(
    entityData: Record<string, unknown>,
    relatedData: Record<string, unknown>,
    organizationId: string
  ): Promise<void> {
    // Restore the contact
    const contactData = { ...entityData };
    delete contactData.__v;

    await ContactModel.create(contactData);

    // Restore notes
    const notes = (relatedData.notes || []) as Record<string, unknown>[];
    if (notes.length > 0) {
      const notesData = notes.map((note) => {
        const noteData = { ...note };
        delete noteData.__v;
        return noteData;
      });
      await ContactNoteModel.insertMany(notesData);
    }

    // Restore relationships
    const relationships = (relatedData.relationships || []) as Record<string, unknown>[];
    if (relationships.length > 0) {
      const relationshipsData = relationships.map((rel) => {
        const relData = { ...rel };
        delete relData.__v;
        return relData;
      });
      await RelationshipModel.insertMany(relationshipsData);
    }

    // Update usage counters
    await UsageCountersModel.updateOne(
      { organizationId },
      { $inc: { contactCount: 1 } }
    );
  }

  /**
   * Restore a task and its related data
   */
  private async restoreTask(
    entityData: Record<string, unknown>,
    relatedData: Record<string, unknown>,
    _organizationId: string
  ): Promise<void> {
    // Restore the task
    const taskData = { ...entityData };
    delete taskData.__v;

    await TaskModel.create(taskData);

    // Restore notes
    const notes = (relatedData.notes || []) as Record<string, unknown>[];
    if (notes.length > 0) {
      const notesData = notes.map((note) => {
        const noteData = { ...note };
        delete noteData.__v;
        return noteData;
      });
      await TaskNoteModel.insertMany(notesData);
    }
  }

  /**
   * Restore a file
   */
  private async restoreFile(
    entityData: Record<string, unknown>,
    organizationId: string
  ): Promise<void> {
    // Restore the file
    const fileData = { ...entityData };
    delete fileData.__v;

    await FileModel.create(fileData);

    // Update storage counters
    const fileSize = (entityData.size || 0) as number;
    await UsageCountersModel.updateOne(
      { organizationId },
      { $inc: { storageUsedBytes: fileSize } }
    );
  }

  /**
   * Restore a lead/deal
   */
  private async restoreLead(
    entityData: Record<string, unknown>,
    relatedData: Record<string, unknown>
  ): Promise<void> {
    // Restore the lead
    const leadData = { ...entityData };
    delete leadData.__v;

    await LeadModel.create(leadData);

    // Restore notes
    const notes = (relatedData.notes || []) as Record<string, unknown>[];
    if (notes.length > 0) {
      const notesData = notes.map((note) => {
        const noteData = { ...note };
        delete noteData.__v;
        return noteData;
      });
      await LeadNoteModel.insertMany(notesData);
    }
  }
}

export const trashService = new TrashService();
