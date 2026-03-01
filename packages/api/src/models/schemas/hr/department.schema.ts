import mongoose, { Schema, Document } from 'mongoose';
import type { HRDepartment } from '@standard/shared';

export interface HRDepartmentDocument extends Omit<HRDepartment, '_id'>, Document {}

const HRDepartmentSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Basic Info
    name: { type: String, required: true, trim: true },
    code: { type: String, trim: true }, // Department code (e.g., "ENG", "MKT")
    description: { type: String, trim: true },

    // Hierarchy
    parentDepartmentId: { type: Schema.Types.ObjectId, ref: 'HRDepartment' },
    level: { type: Number, default: 0 }, // 0 = top level

    // Leadership
    headId: { type: Schema.Types.ObjectId, ref: 'Employee' }, // Department head
    deputyHeadId: { type: Schema.Types.ObjectId, ref: 'Employee' },

    // Location
    primaryLocationId: { type: Schema.Types.ObjectId, ref: 'Location' },

    // Cost center
    costCenterId: { type: String, trim: true },
    costCenterName: { type: String, trim: true },

    // Budget
    annualBudget: { type: Number }, // In cents
    headcountBudget: { type: Number }, // Approved headcount

    // Display
    color: { type: String, default: '#3B82F6' },
    icon: { type: String },
    sortOrder: { type: Number, default: 0 },

    // Status
    isActive: { type: Boolean, default: true },

    // Custom fields
    customFields: { type: Schema.Types.Mixed, default: {} },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Indexes
HRDepartmentSchema.index({ organizationId: 1 });
HRDepartmentSchema.index({ organizationId: 1, name: 1 });
HRDepartmentSchema.index({ organizationId: 1, code: 1 }, { sparse: true });
HRDepartmentSchema.index({ organizationId: 1, parentDepartmentId: 1 });
HRDepartmentSchema.index({ organizationId: 1, isActive: 1 });
HRDepartmentSchema.index({ headId: 1 });

// Virtual for child departments
HRDepartmentSchema.virtual('childDepartments', {
  ref: 'HRDepartment',
  localField: '_id',
  foreignField: 'parentDepartmentId',
});

// Virtual for employees in department
HRDepartmentSchema.virtual('employees', {
  ref: 'Employee',
  localField: '_id',
  foreignField: 'departmentId',
});

export const HRDepartmentModel = mongoose.model<HRDepartmentDocument>('HRDepartment', HRDepartmentSchema);
