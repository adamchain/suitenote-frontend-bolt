import { RoleModel, RoleDocument } from '../models/schemas/role.schema';
import { UserModel } from '../models/schemas/user.schema';
import { ExternalUserModel } from '../models/schemas/externalUser.schema';
import { NotFoundError, ConflictError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import type { Capability, PaginationParams } from '@standard/shared';
import { ALL_CAPABILITIES } from '@standard/shared';

interface CreateRoleInput {
  organizationId: string;
  name: string;
  description?: string;
  capabilities: Capability[];
  isPortalRole?: boolean;
}

interface UpdateRoleInput {
  name?: string;
  description?: string;
  capabilities?: Capability[];
}

interface RoleQuery extends PaginationParams {
  organizationId: string;
  isPortalRole?: boolean;
}

class RoleService {
  // Create role
  async create(input: CreateRoleInput, actorId: string): Promise<RoleDocument> {
    // Check if name already exists in this org
    const existing = await RoleModel.findOne({
      organizationId: input.organizationId,
      name: input.name,
    });
    if (existing) {
      throw new ConflictError('Role with this name already exists');
    }

    const role = await RoleModel.create({
      organizationId: input.organizationId,
      name: input.name,
      description: input.description,
      capabilities: input.capabilities,
      isSystem: false,
      isPortalRole: input.isPortalRole || false,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'role.create',
      entityType: 'role',
      entityId: role._id.toString(),
      metadata: { name: input.name },
    });

    return role;
  }

  // Get role by ID
  async getById(id: string, organizationId: string): Promise<RoleDocument> {
    const role = await RoleModel.findOne({ _id: id, organizationId });
    if (!role) {
      throw new NotFoundError('Role');
    }
    return role;
  }

  // Query roles
  async query(query: RoleQuery): Promise<{ roles: RoleDocument[]; total: number }> {
    const {
      organizationId,
      isPortalRole,
      page = 1,
      limit = 50,
      sortBy = 'name',
      sortOrder = 'asc',
    } = query;

    const filter: any = { organizationId };

    if (isPortalRole !== undefined) {
      filter.isPortalRole = isPortalRole;
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [roles, total] = await Promise.all([
      RoleModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      RoleModel.countDocuments(filter),
    ]);

    return { roles, total };
  }

  // Update role
  async update(
    id: string,
    organizationId: string,
    input: UpdateRoleInput,
    actorId: string
  ): Promise<RoleDocument> {
    const role = await RoleModel.findOne({ _id: id, organizationId });
    if (!role) {
      throw new NotFoundError('Role');
    }

    // System roles can only have capabilities updated, not name
    if (role.isSystem && input.name && input.name !== role.name) {
      throw new ValidationError('Cannot rename system roles');
    }

    // Check for name conflicts
    if (input.name && input.name !== role.name) {
      const existing = await RoleModel.findOne({
        organizationId,
        name: input.name,
        _id: { $ne: id },
      });
      if (existing) {
        throw new ConflictError('Role with this name already exists');
      }
      role.name = input.name;
    }

    if (input.description !== undefined) {
      role.description = input.description;
    }

    if (input.capabilities !== undefined) {
      role.capabilities = input.capabilities;
    }

    await role.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'role.update',
      entityType: 'role',
      entityId: id,
      metadata: { changes: input },
    });

    return role;
  }

  // Delete role
  async delete(id: string, organizationId: string, actorId: string): Promise<void> {
    const role = await RoleModel.findOne({ _id: id, organizationId });
    if (!role) {
      throw new NotFoundError('Role');
    }

    if (role.isSystem) {
      throw new ValidationError('Cannot delete system roles');
    }

    // Check if any users have this role
    const usersWithRole = await UserModel.countDocuments({
      organizationId,
      roleId: id,
    });
    if (usersWithRole > 0) {
      throw new ConflictError('Cannot delete role that is assigned to users');
    }

    // Check if any portal users have this role
    const portalUsersWithRole = await ExternalUserModel.countDocuments({
      organizationId,
      portalRoleId: id,
    });
    if (portalUsersWithRole > 0) {
      throw new ConflictError('Cannot delete role that is assigned to portal users');
    }

    await role.deleteOne();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'role.delete',
      entityType: 'role',
      entityId: id,
      metadata: { name: role.name },
    });
  }

  // Get users count by role
  async getUsersCountByRole(organizationId: string): Promise<Map<string, number>> {
    const results = await UserModel.aggregate([
      { $match: { organizationId: organizationId } },
      { $group: { _id: '$roleId', count: { $sum: 1 } } },
    ]);

    const countMap = new Map<string, number>();
    results.forEach((r) => {
      countMap.set(r._id.toString(), r.count);
    });

    return countMap;
  }

  // Sync admin/system roles with all capabilities
  // This ensures admin roles get any new capabilities added to the system
  async syncAdminCapabilities(organizationId: string): Promise<{ updatedCount: number }> {
    const result = await RoleModel.updateMany(
      {
        organizationId,
        isSystem: true,
        isPortalRole: false,
      },
      {
        $set: { capabilities: ALL_CAPABILITIES },
      }
    );

    return { updatedCount: result.modifiedCount };
  }
}

export const roleService = new RoleService();
