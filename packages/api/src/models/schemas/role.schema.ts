import mongoose, { Schema, Document } from 'mongoose';
import type { Role, Capability, ALL_CAPABILITIES } from '@standard/shared';

export interface RoleDocument extends Omit<Role, '_id'>, Document {}

const RoleSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },
    name: { type: String, required: true, trim: true },
    description: { type: String, trim: true },
    capabilities: [{
      type: String,
      enum: [
        'view_contacts',
        'create_contacts',
        'edit_contacts',
        'delete_contacts',
        'view_documents',
        'upload_documents',
        'delete_documents',
        'view_schedule',
        'create_events',
        'edit_events',
        'delete_events',
        'view_financials',
        'create_invoices',
        'edit_invoices',
        'record_payments',
        'send_messages',
        'view_messages',
        'send_broadcasts',
        'view_workflows',
        'manage_workflows',
        'execute_workflow_steps',
        'view_tasks',
        'manage_tasks',
        'complete_tasks',
        'view_meetings',
        'manage_meetings',
        'view_assets',
        'manage_assets',
        'view_reports',
        'export_reports',
        'manage_users',
        'manage_roles',
        'manage_teams',
        'manage_organization',
        'view_audit_log',
        'manage_integrations',
        'pay_invoice',
        // HR capabilities
        'view_employees',
        'create_employees',
        'edit_employees',
        'delete_employees',
        'view_employee_compensation',
        'edit_employee_compensation',
        'view_employee_sensitive_data',
        'view_requisitions',
        'create_requisitions',
        'approve_requisitions',
        'view_candidates',
        'manage_candidates',
        'make_hiring_decisions',
        'view_performance_reviews',
        'conduct_reviews',
        'calibrate_reviews',
        'view_goals',
        'manage_goals',
        'view_compensation',
        'manage_compensation',
        'approve_compensation_changes',
        'view_benefits',
        'manage_benefits',
        'manage_benefit_enrollments',
        'view_payroll',
        'process_payroll',
        'approve_payroll',
        'view_time',
        'submit_time',
        'approve_time',
        'view_time_off_requests',
        'approve_time_off_requests',
        'manage_time_off_policies',
        'view_courses',
        'manage_courses',
        'assign_training',
        'view_learning_progress',
        'view_hr_analytics',
        'export_hr_reports',
        'manage_hr_settings',
        'manage_departments',
        'manage_job_profiles',
        'manage_org_chart',
      ] as Capability[],
    }],
    isSystem: { type: Boolean, required: true, default: false },
    isPortalRole: { type: Boolean, required: true, default: false },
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
RoleSchema.index({ organizationId: 1 });
RoleSchema.index({ organizationId: 1, name: 1 }, { unique: true });
RoleSchema.index({ organizationId: 1, isPortalRole: 1 });

// Prevent deletion of system roles
RoleSchema.pre('deleteOne', { document: true, query: false }, function (next) {
  if (this.isSystem) {
    next(new Error('Cannot delete system role'));
  } else {
    next();
  }
});

export const RoleModel = mongoose.model<RoleDocument>('Role', RoleSchema);
