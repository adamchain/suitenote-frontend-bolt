import { CustomModuleRecordModel, CustomModuleRecordDocument } from '../models/schemas/customModuleRecord.schema';
import { CustomModuleModel } from '../models/schemas/customModule.schema';
import { RelationshipModel } from '../models/schemas/relationship.schema';
import { NotFoundError } from '../utils/errors';
import { auditService } from './audit.service';

interface CreateRecordInput {
  moduleName: string;
  data: Record<string, unknown>;
}

interface UpdateRecordInput {
  data: Record<string, unknown>;
}

interface ListRecordsParams {
  page?: number;
  limit?: number;
  search?: string;
}

class CustomModuleRecordService {
  // Create a record
  async create(
    organizationId: string,
    input: CreateRecordInput,
    userId: string
  ): Promise<CustomModuleRecordDocument> {
    // Find the module
    const module = await CustomModuleModel.findOne({
      organizationId,
      name: input.moduleName,
    });

    if (!module) {
      throw new NotFoundError('Custom module');
    }

    const record = await CustomModuleRecordModel.create({
      organizationId,
      moduleId: module._id,
      moduleName: input.moduleName,
      data: input.data,
      createdBy: userId,
    });

    await auditService.log({
      organizationId,
      actorId: userId,
      actorType: 'user',
      action: 'custom_record.create',
      entityType: `custom_module.${input.moduleName}`,
      entityId: record._id.toString(),
      metadata: { moduleName: input.moduleName },
    });

    return record;
  }

  // Get records for a module
  async list(
    organizationId: string,
    moduleName: string,
    params: ListRecordsParams = {}
  ): Promise<{ records: CustomModuleRecordDocument[]; total: number }> {
    const { page = 1, limit = 50, search } = params;
    const skip = (page - 1) * limit;

    const query: Record<string, unknown> = {
      organizationId,
      moduleName,
    };

    // Basic search across data fields (searches stringified data)
    if (search) {
      query.$or = [
        { 'data.name': { $regex: search, $options: 'i' } },
        { 'data.title': { $regex: search, $options: 'i' } },
      ];
    }

    const [records, total] = await Promise.all([
      CustomModuleRecordModel.find(query)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('createdBy', 'firstName lastName')
        .lean(),
      CustomModuleRecordModel.countDocuments(query),
    ]);

    return { records: records as CustomModuleRecordDocument[], total };
  }

  // Get a single record
  async getById(
    organizationId: string,
    recordId: string
  ): Promise<CustomModuleRecordDocument> {
    const record = await CustomModuleRecordModel.findOne({
      _id: recordId,
      organizationId,
    }).populate('createdBy', 'firstName lastName');

    if (!record) {
      throw new NotFoundError('Record');
    }

    return record;
  }

  // Update a record
  async update(
    organizationId: string,
    recordId: string,
    input: UpdateRecordInput,
    userId: string
  ): Promise<CustomModuleRecordDocument> {
    const record = await CustomModuleRecordModel.findOneAndUpdate(
      { _id: recordId, organizationId },
      {
        $set: {
          data: input.data,
          updatedBy: userId,
        },
      },
      { new: true }
    );

    if (!record) {
      throw new NotFoundError('Record');
    }

    await auditService.log({
      organizationId,
      actorId: userId,
      actorType: 'user',
      action: 'custom_record.update',
      entityType: `custom_module.${record.moduleName}`,
      entityId: recordId,
      metadata: { moduleName: record.moduleName },
    });

    return record;
  }

  // Delete a record
  async delete(
    organizationId: string,
    recordId: string,
    userId: string
  ): Promise<void> {
    const record = await CustomModuleRecordModel.findOneAndDelete({
      _id: recordId,
      organizationId,
    });

    if (!record) {
      throw new NotFoundError('Record');
    }

    // Clean up any relationships pointing to or from this record
    await RelationshipModel.deleteMany({
      organizationId,
      $or: [
        { fromEntityType: record.moduleName, fromEntityId: recordId },
        { toEntityType: record.moduleName, toEntityId: recordId },
      ],
    });

    await auditService.log({
      organizationId,
      actorId: userId,
      actorType: 'user',
      action: 'custom_record.delete',
      entityType: `custom_module.${record.moduleName}`,
      entityId: recordId,
      metadata: { moduleName: record.moduleName },
    });
  }

  // Delete all records for a module (used when deleting the module itself)
  async deleteAllForModule(
    organizationId: string,
    moduleName: string,
    userId: string
  ): Promise<number> {
    // Get all record IDs first for relationship cleanup
    const records = await CustomModuleRecordModel.find({
      organizationId,
      moduleName,
    }).select('_id');

    const recordIds = records.map(r => r._id.toString());

    // Delete all records
    const result = await CustomModuleRecordModel.deleteMany({
      organizationId,
      moduleName,
    });

    // Clean up all relationships for this module
    await RelationshipModel.deleteMany({
      organizationId,
      $or: [
        { fromEntityType: moduleName },
        { toEntityType: moduleName },
      ],
    });

    await auditService.log({
      organizationId,
      actorId: userId,
      actorType: 'user',
      action: 'custom_record.bulk_delete',
      entityType: `custom_module.${moduleName}`,
      entityId: moduleName,
      metadata: { moduleName, deletedCount: result.deletedCount },
    });

    return result.deletedCount;
  }
}

export const customModuleRecordService = new CustomModuleRecordService();
