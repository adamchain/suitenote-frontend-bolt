import { HRDepartmentModel, HRDepartmentDocument } from '../../models/schemas/hr/department.schema';
import { EmployeeModel } from '../../models/schemas/hr/employee.schema';
import { NotFoundError, ValidationError, ConflictError } from '../../utils/errors';
import { auditService } from '../audit.service';
import type { PaginationParams, HRDepartment } from '@standard/shared';

interface CreateDepartmentInput {
  organizationId: string;
  name: string;
  code?: string;
  description?: string;
  parentDepartmentId?: string;
  headId?: string;
  deputyHeadId?: string;
  primaryLocationId?: string;
  costCenterId?: string;
  costCenterName?: string;
  annualBudget?: number;
  headcountBudget?: number;
  color?: string;
  icon?: string;
  sortOrder?: number;
  customFields?: Record<string, unknown>;
}

interface UpdateDepartmentInput extends Partial<Omit<CreateDepartmentInput, 'organizationId'>> {
  isActive?: boolean;
  level?: number;
}

interface DepartmentQuery extends PaginationParams {
  organizationId: string;
  parentDepartmentId?: string;
  isActive?: boolean;
  search?: string;
}

class DepartmentService {
  // Create department
  async create(input: CreateDepartmentInput, actorId: string): Promise<HRDepartmentDocument> {
    // Check for duplicate name
    const existing = await HRDepartmentModel.findOne({
      organizationId: input.organizationId,
      name: { $regex: new RegExp(`^${input.name}$`, 'i') },
    });
    if (existing) {
      throw new ConflictError('A department with this name already exists');
    }

    // Validate parent department if provided
    let level = 0;
    if (input.parentDepartmentId) {
      const parent = await HRDepartmentModel.findOne({
        _id: input.parentDepartmentId,
        organizationId: input.organizationId,
      });
      if (!parent) {
        throw new ValidationError('Parent department not found');
      }
      level = (parent.level || 0) + 1;
    }

    // Validate head if provided
    if (input.headId) {
      const head = await EmployeeModel.findOne({
        _id: input.headId,
        organizationId: input.organizationId,
      });
      if (!head) {
        throw new ValidationError('Department head not found');
      }
    }

    const department = await HRDepartmentModel.create({
      ...input,
      level,
      isActive: true,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.department.create',
      entityType: 'department',
      entityId: department._id.toString(),
      metadata: { name: input.name },
    });

    return department;
  }

  // Get department by ID
  async getById(id: string, organizationId: string): Promise<HRDepartmentDocument> {
    const department = await HRDepartmentModel.findOne({ _id: id, organizationId })
      .populate('parentDepartmentId', 'name code')
      .populate('headId', 'firstName lastName email employeeNumber')
      .populate('deputyHeadId', 'firstName lastName email')
      .populate('primaryLocationId', 'name');

    if (!department) {
      throw new NotFoundError('Department');
    }

    return department;
  }

  // Query departments
  async query(query: DepartmentQuery): Promise<{ departments: HRDepartmentDocument[]; total: number }> {
    const {
      organizationId,
      parentDepartmentId,
      isActive,
      search,
      page = 1,
      limit = 50,
      sortBy = 'sortOrder',
      sortOrder = 'asc',
    } = query;

    const filter: any = { organizationId };

    if (parentDepartmentId !== undefined) {
      filter.parentDepartmentId = parentDepartmentId || null;
    }

    if (isActive !== undefined) {
      filter.isActive = isActive;
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { code: { $regex: search, $options: 'i' } },
      ];
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [departments, total] = await Promise.all([
      HRDepartmentModel.find(filter)
        .populate('headId', 'firstName lastName')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      HRDepartmentModel.countDocuments(filter),
    ]);

    return { departments, total };
  }

  // Get department tree
  async getTree(organizationId: string, rootId?: string): Promise<any[]> {
    const departments = await HRDepartmentModel.find({
      organizationId,
      isActive: true,
    })
      .populate('headId', 'firstName lastName')
      .sort({ sortOrder: 1, name: 1 })
      .lean()
      .exec();

    // Get employee counts
    const counts = await EmployeeModel.aggregate([
      {
        $match: {
          organizationId: { $exists: true },
          employmentStatus: { $ne: 'terminated' },
        },
      },
      {
        $group: {
          _id: '$departmentId',
          count: { $sum: 1 },
        },
      },
    ]);

    const countMap = new Map(counts.map((c) => [c._id?.toString(), c.count]));

    const buildTree = (parentId: string | null): any[] => {
      return departments
        .filter((d) => {
          const deptParentId = d.parentDepartmentId?.toString() || null;
          return deptParentId === parentId;
        })
        .map((dept) => ({
          ...dept,
          employeeCount: countMap.get(dept._id.toString()) || 0,
          children: buildTree(dept._id.toString()),
        }));
    };

    if (rootId) {
      const root = departments.find((d) => d._id.toString() === rootId);
      if (root) {
        return [{
          ...root,
          employeeCount: countMap.get(root._id.toString()) || 0,
          children: buildTree(rootId),
        }];
      }
    }

    return buildTree(null);
  }

  // Update department
  async update(
    id: string,
    organizationId: string,
    input: UpdateDepartmentInput,
    actorId: string
  ): Promise<HRDepartmentDocument> {
    const department = await HRDepartmentModel.findOne({ _id: id, organizationId });
    if (!department) {
      throw new NotFoundError('Department');
    }

    // Check for duplicate name if changing
    if (input.name && input.name !== department.name) {
      const existing = await HRDepartmentModel.findOne({
        organizationId,
        name: { $regex: new RegExp(`^${input.name}$`, 'i') },
        _id: { $ne: id },
      });
      if (existing) {
        throw new ConflictError('A department with this name already exists');
      }
    }

    // Prevent circular parent reference
    if (input.parentDepartmentId) {
      if (input.parentDepartmentId === id) {
        throw new ValidationError('A department cannot be its own parent');
      }

      // Check if the new parent is a child of this department
      const descendants = await this.getDescendants(id, organizationId);
      if (descendants.some((d) => d._id.toString() === input.parentDepartmentId)) {
        throw new ValidationError('Cannot set a child department as parent');
      }

      // Update level
      const parent = await HRDepartmentModel.findById(input.parentDepartmentId);
      if (parent) {
        input.level = (parent.level || 0) + 1;
      }
    } else if (input.parentDepartmentId === null) {
      input.level = 0;
    }

    Object.assign(department, input);
    await department.save();

    // Update child levels if parent changed
    if (input.parentDepartmentId !== undefined) {
      await this.updateChildLevels(id, department.level || 0);
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.department.update',
      entityType: 'department',
      entityId: id,
      metadata: { changes: Object.keys(input) },
    });

    return department;
  }

  // Get all descendants of a department
  private async getDescendants(departmentId: string, organizationId: string): Promise<any[]> {
    const children = await HRDepartmentModel.find({
      organizationId,
      parentDepartmentId: departmentId,
    });

    let descendants: any[] = [...children];
    for (const child of children) {
      const childDescendants = await this.getDescendants(child._id.toString(), organizationId);
      descendants = [...descendants, ...childDescendants];
    }

    return descendants;
  }

  // Update levels for all children recursively
  private async updateChildLevels(parentId: string, parentLevel: number): Promise<void> {
    const children = await HRDepartmentModel.find({ parentDepartmentId: parentId });

    for (const child of children) {
      child.level = parentLevel + 1;
      await child.save();
      await this.updateChildLevels(child._id.toString(), child.level);
    }
  }

  // Delete department
  async delete(id: string, organizationId: string, actorId: string): Promise<void> {
    const department = await HRDepartmentModel.findOne({ _id: id, organizationId });
    if (!department) {
      throw new NotFoundError('Department');
    }

    // Check for child departments
    const childCount = await HRDepartmentModel.countDocuments({
      organizationId,
      parentDepartmentId: id,
    });
    if (childCount > 0) {
      throw new ValidationError('Cannot delete department with child departments');
    }

    // Check for employees
    const employeeCount = await EmployeeModel.countDocuments({
      organizationId,
      departmentId: id,
      employmentStatus: { $ne: 'terminated' },
    });
    if (employeeCount > 0) {
      throw new ValidationError('Cannot delete department with active employees');
    }

    await department.deleteOne();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.department.delete',
      entityType: 'department',
      entityId: id,
      metadata: { name: department.name },
    });
  }

  // Get department stats
  async getStats(organizationId: string, departmentId: string): Promise<any> {
    const [employeeStats, childCount] = await Promise.all([
      EmployeeModel.aggregate([
        {
          $match: {
            organizationId: { $exists: true },
            departmentId: { $exists: true },
            employmentStatus: { $ne: 'terminated' },
          },
        },
        {
          $group: {
            _id: null,
            total: { $sum: 1 },
            fullTime: {
              $sum: { $cond: [{ $eq: ['$employmentType', 'full_time'] }, 1, 0] },
            },
            partTime: {
              $sum: { $cond: [{ $eq: ['$employmentType', 'part_time'] }, 1, 0] },
            },
          },
        },
      ]),
      HRDepartmentModel.countDocuments({
        organizationId,
        parentDepartmentId: departmentId,
      }),
    ]);

    return {
      ...(employeeStats[0] || { total: 0, fullTime: 0, partTime: 0 }),
      childDepartments: childCount,
    };
  }
}

export const departmentService = new DepartmentService();
