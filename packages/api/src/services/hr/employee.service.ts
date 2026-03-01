import { EmployeeModel, EmployeeDocument } from '../../models/schemas/hr/employee.schema';
import { HRDepartmentModel } from '../../models/schemas/hr/department.schema';
import { HRJobProfileModel } from '../../models/schemas/hr/jobProfile.schema';
import { NotFoundError, ValidationError, ConflictError } from '../../utils/errors';
import { auditService } from '../audit.service';
import type { PaginationParams, Employee, EmploymentStatus, EmploymentType } from '@standard/shared';
import mongoose from 'mongoose';

interface CreateEmployeeInput {
  organizationId: string;
  employeeNumber?: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  dateOfBirth?: Date;
  hireDate?: Date;
  startDate?: Date;
  departmentId?: string;
  jobProfileId?: string;
  jobTitle?: string;
  managerId?: string;
  locationId?: string;
  employmentType?: EmploymentType;
  employmentStatus?: EmploymentStatus;
  compensation?: Employee['compensation'];
  homeAddress?: Employee['homeAddress'];
  emergencyContacts?: Employee['emergencyContacts'];
  customFields?: Record<string, unknown>;
}

interface UpdateEmployeeInput extends Partial<Omit<CreateEmployeeInput, 'organizationId' | 'employeeNumber'>> {
  middleName?: string;
  preferredName?: string;
  workEmail?: string;
  workPhone?: string;
  gender?: Employee['gender'];
  pronouns?: string;
  nationality?: string;
  maritalStatus?: Employee['maritalStatus'];
  photoUrl?: string;
  mailingAddress?: Employee['mailingAddress'];
  workSchedule?: Employee['workSchedule'];
  isRemote?: boolean;
  remoteWorkLocation?: string;
  terminationDate?: Date;
  terminationReason?: string;
  terminationType?: Employee['terminationType'];
  rehireEligible?: boolean;
  skills?: string[];
  certifications?: Employee['certifications'];
  education?: Employee['education'];
  tags?: string[];
  notes?: string;
}

interface EmployeeQuery extends PaginationParams {
  organizationId: string;
  departmentId?: string;
  managerId?: string;
  locationId?: string;
  jobProfileId?: string;
  employmentStatus?: EmploymentStatus;
  employmentType?: EmploymentType;
  search?: string;
  includeTerminated?: boolean;
}

class EmployeeService {
  // Generate unique employee number
  private async generateEmployeeNumber(organizationId: string): Promise<string> {
    const count = await EmployeeModel.countDocuments({ organizationId });
    const prefix = 'EMP';
    const number = (count + 1).toString().padStart(5, '0');
    return `${prefix}${number}`;
  }

  // Create employee
  async create(input: CreateEmployeeInput, actorId: string): Promise<EmployeeDocument> {
    // Check for existing employee with same email
    const existing = await EmployeeModel.findOne({
      organizationId: input.organizationId,
      email: input.email.toLowerCase(),
    });
    if (existing) {
      throw new ConflictError('An employee with this email already exists');
    }

    // Generate employee number if not provided
    const employeeNumber = input.employeeNumber || await this.generateEmployeeNumber(input.organizationId);

    // Validate department exists if provided
    if (input.departmentId) {
      const dept = await HRDepartmentModel.findOne({
        _id: input.departmentId,
        organizationId: input.organizationId,
      });
      if (!dept) {
        throw new ValidationError('Department not found');
      }
    }

    // Validate job profile exists if provided
    if (input.jobProfileId) {
      const profile = await HRJobProfileModel.findOne({
        _id: input.jobProfileId,
        organizationId: input.organizationId,
      });
      if (!profile) {
        throw new ValidationError('Job profile not found');
      }
    }

    // Validate manager exists if provided
    if (input.managerId) {
      const manager = await EmployeeModel.findOne({
        _id: input.managerId,
        organizationId: input.organizationId,
      });
      if (!manager) {
        throw new ValidationError('Manager not found');
      }
    }

    const employee = await EmployeeModel.create({
      organizationId: input.organizationId,
      employeeNumber,
      firstName: input.firstName,
      lastName: input.lastName,
      email: input.email.toLowerCase(),
      phone: input.phone,
      dateOfBirth: input.dateOfBirth,
      hireDate: input.hireDate || new Date(),
      startDate: input.startDate,
      departmentId: input.departmentId,
      jobProfileId: input.jobProfileId,
      jobTitle: input.jobTitle,
      managerId: input.managerId,
      locationId: input.locationId,
      employmentType: input.employmentType || 'full_time',
      employmentStatus: input.employmentStatus || 'active',
      compensation: input.compensation,
      homeAddress: input.homeAddress,
      emergencyContacts: input.emergencyContacts,
      customFields: input.customFields,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.employee.create',
      entityType: 'employee',
      entityId: employee._id.toString(),
      metadata: {
        employeeNumber,
        email: input.email,
        name: `${input.firstName} ${input.lastName}`,
      },
    });

    return employee;
  }

  // Get employee by ID
  async getById(id: string, organizationId: string): Promise<EmployeeDocument> {
    const employee = await EmployeeModel.findOne({ _id: id, organizationId })
      .populate('departmentId', 'name code')
      .populate('jobProfileId', 'title code jobLevel')
      .populate('managerId', 'firstName lastName email employeeNumber')
      .populate('locationId', 'name');

    if (!employee) {
      throw new NotFoundError('Employee');
    }

    return employee;
  }

  // Query employees
  async query(query: EmployeeQuery): Promise<{ employees: EmployeeDocument[]; total: number }> {
    const {
      organizationId,
      departmentId,
      managerId,
      locationId,
      jobProfileId,
      employmentStatus,
      employmentType,
      search,
      includeTerminated = false,
      page = 1,
      limit = 20,
      sortBy = 'lastName',
      sortOrder = 'asc',
    } = query;

    const filter: any = { organizationId };

    if (departmentId) filter.departmentId = departmentId;
    if (managerId) filter.managerId = managerId;
    if (locationId) filter.locationId = locationId;
    if (jobProfileId) filter.jobProfileId = jobProfileId;
    if (employmentType) filter.employmentType = employmentType;

    if (employmentStatus) {
      filter.employmentStatus = employmentStatus;
    } else if (!includeTerminated) {
      filter.employmentStatus = { $ne: 'terminated' };
    }

    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
        { employeeNumber: { $regex: search, $options: 'i' } },
        { jobTitle: { $regex: search, $options: 'i' } },
      ];
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [employees, total] = await Promise.all([
      EmployeeModel.find(filter)
        .populate('departmentId', 'name code')
        .populate('jobProfileId', 'title')
        .populate('managerId', 'firstName lastName')
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      EmployeeModel.countDocuments(filter),
    ]);

    return { employees, total };
  }

  // Update employee
  async update(
    id: string,
    organizationId: string,
    input: UpdateEmployeeInput,
    actorId: string
  ): Promise<EmployeeDocument> {
    const employee = await EmployeeModel.findOne({ _id: id, organizationId });
    if (!employee) {
      throw new NotFoundError('Employee');
    }

    // Validate new manager if changed
    if (input.managerId && input.managerId !== employee.managerId?.toString()) {
      // Prevent self-management
      if (input.managerId === id) {
        throw new ValidationError('An employee cannot be their own manager');
      }
      const manager = await EmployeeModel.findOne({
        _id: input.managerId,
        organizationId,
      });
      if (!manager) {
        throw new ValidationError('Manager not found');
      }
    }

    // Apply updates
    Object.assign(employee, input);
    await employee.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.employee.update',
      entityType: 'employee',
      entityId: id,
      metadata: { changes: Object.keys(input) },
    });

    return employee;
  }

  // Change employment status
  async changeStatus(
    id: string,
    organizationId: string,
    newStatus: EmploymentStatus,
    actorId: string,
    details?: {
      terminationDate?: Date;
      terminationReason?: string;
      terminationType?: Employee['terminationType'];
      rehireEligible?: boolean;
    }
  ): Promise<EmployeeDocument> {
    const employee = await EmployeeModel.findOne({ _id: id, organizationId });
    if (!employee) {
      throw new NotFoundError('Employee');
    }

    const oldStatus = employee.employmentStatus;
    employee.employmentStatus = newStatus;

    if (newStatus === 'terminated' && details) {
      employee.terminationDate = details.terminationDate || new Date();
      employee.terminationReason = details.terminationReason;
      employee.terminationType = details.terminationType;
      employee.rehireEligible = details.rehireEligible;
    }

    await employee.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'hr.employee.status_change',
      entityType: 'employee',
      entityId: id,
      metadata: {
        oldStatus,
        newStatus,
        ...details,
      },
    });

    return employee;
  }

  // Get direct reports
  async getDirectReports(managerId: string, organizationId: string): Promise<EmployeeDocument[]> {
    return EmployeeModel.find({
      organizationId,
      managerId,
      employmentStatus: { $ne: 'terminated' },
    })
      .populate('departmentId', 'name')
      .populate('jobProfileId', 'title')
      .sort({ lastName: 1, firstName: 1 })
      .exec();
  }

  // Get org chart data
  async getOrgChart(organizationId: string, rootEmployeeId?: string): Promise<any> {
    const filter: any = {
      organizationId,
      employmentStatus: { $ne: 'terminated' },
    };

    if (rootEmployeeId) {
      filter.$or = [
        { _id: rootEmployeeId },
        { managerId: rootEmployeeId },
      ];
    }

    const employees = await EmployeeModel.find(filter)
      .select('firstName lastName jobTitle departmentId managerId photoUrl employmentStatus')
      .populate('departmentId', 'name')
      .lean()
      .exec();

    // Build tree structure
    const buildTree = (managerId: string | null): any[] => {
      return employees
        .filter(e => {
          const empManagerId = e.managerId?.toString() || null;
          return empManagerId === managerId;
        })
        .map(emp => ({
          ...emp,
          children: buildTree(emp._id.toString()),
        }));
    };

    if (rootEmployeeId) {
      const root = employees.find(e => e._id.toString() === rootEmployeeId);
      if (root) {
        return {
          ...root,
          children: buildTree(rootEmployeeId),
        };
      }
    }

    // Return top-level employees (no manager) as roots
    return buildTree(null);
  }

  // Get employee stats
  async getStats(organizationId: string): Promise<any> {
    const stats = await EmployeeModel.aggregate([
      { $match: { organizationId: new mongoose.Types.ObjectId(organizationId) } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          active: {
            $sum: { $cond: [{ $eq: ['$employmentStatus', 'active'] }, 1, 0] }
          },
          onLeave: {
            $sum: { $cond: [{ $eq: ['$employmentStatus', 'on_leave'] }, 1, 0] }
          },
          terminated: {
            $sum: { $cond: [{ $eq: ['$employmentStatus', 'terminated'] }, 1, 0] }
          },
          fullTime: {
            $sum: { $cond: [{ $eq: ['$employmentType', 'full_time'] }, 1, 0] }
          },
          partTime: {
            $sum: { $cond: [{ $eq: ['$employmentType', 'part_time'] }, 1, 0] }
          },
          contractor: {
            $sum: { $cond: [{ $eq: ['$employmentType', 'contractor'] }, 1, 0] }
          },
        }
      }
    ]);

    const byDepartment = await EmployeeModel.aggregate([
      {
        $match: {
          organizationId: new mongoose.Types.ObjectId(organizationId),
          employmentStatus: { $ne: 'terminated' }
        }
      },
      {
        $group: {
          _id: '$departmentId',
          count: { $sum: 1 }
        }
      },
      {
        $lookup: {
          from: 'hrdepartments',
          localField: '_id',
          foreignField: '_id',
          as: 'department'
        }
      },
      {
        $unwind: { path: '$department', preserveNullAndEmptyArrays: true }
      },
      {
        $project: {
          departmentId: '$_id',
          departmentName: { $ifNull: ['$department.name', 'Unassigned'] },
          count: 1
        }
      }
    ]);

    return {
      ...(stats[0] || {
        total: 0,
        active: 0,
        onLeave: 0,
        terminated: 0,
        fullTime: 0,
        partTime: 0,
        contractor: 0,
      }),
      byDepartment,
    };
  }

  // Bulk import employees
  async bulkCreate(
    organizationId: string,
    employees: CreateEmployeeInput[],
    actorId: string
  ): Promise<{ created: number; errors: Array<{ index: number; error: string }> }> {
    const errors: Array<{ index: number; error: string }> = [];
    let created = 0;

    for (let i = 0; i < employees.length; i++) {
      try {
        await this.create({ ...employees[i], organizationId }, actorId);
        created++;
      } catch (error: any) {
        errors.push({ index: i, error: error.message });
      }
    }

    return { created, errors };
  }

  // Search employees (for autocomplete)
  async search(organizationId: string, query: string, limit = 10): Promise<EmployeeDocument[]> {
    if (!query || query.length < 2) return [];

    return EmployeeModel.find({
      organizationId,
      employmentStatus: { $ne: 'terminated' },
      $or: [
        { firstName: { $regex: query, $options: 'i' } },
        { lastName: { $regex: query, $options: 'i' } },
        { email: { $regex: query, $options: 'i' } },
        { employeeNumber: { $regex: query, $options: 'i' } },
      ],
    })
      .select('firstName lastName email employeeNumber jobTitle photoUrl')
      .limit(limit)
      .exec();
  }
}

export const employeeService = new EmployeeService();
