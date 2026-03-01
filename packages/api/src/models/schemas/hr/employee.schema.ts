import mongoose, { Schema, Document } from 'mongoose';
import type { Employee } from '@standard/shared';

export interface EmployeeDocument extends Omit<Employee, '_id'>, Document {}

// Emergency Contact Schema
const EmergencyContactSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    relationship: { type: String, trim: true },
    phone: { type: String, required: true, trim: true },
    email: { type: String, trim: true, lowercase: true },
    isPrimary: { type: Boolean, default: false },
  },
  { _id: false }
);

// Address Schema
const AddressSchema = new Schema(
  {
    street1: { type: String, trim: true },
    street2: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    postalCode: { type: String, trim: true },
    country: { type: String, trim: true, default: 'US' },
  },
  { _id: false }
);

// Compensation Schema
const CompensationSchema = new Schema(
  {
    baseSalary: { type: Number }, // Annual salary in cents
    payFrequency: {
      type: String,
      enum: ['weekly', 'bi_weekly', 'semi_monthly', 'monthly'],
      default: 'bi_weekly'
    },
    currency: { type: String, default: 'USD' },
    effectiveDate: { type: Date },
    payType: { type: String, enum: ['salary', 'hourly'], default: 'salary' },
    hourlyRate: { type: Number }, // In cents, for hourly employees
  },
  { _id: false }
);

// Bank Account Schema (for direct deposit)
const BankAccountSchema = new Schema(
  {
    bankName: { type: String, trim: true },
    accountType: { type: String, enum: ['checking', 'savings'] },
    routingNumber: { type: String }, // Should be encrypted in production
    accountNumberLast4: { type: String },
    isPrimary: { type: Boolean, default: true },
    percentage: { type: Number, default: 100 }, // For split deposits
  },
  { _id: false }
);

const EmployeeSchema = new Schema(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true },

    // Basic Info
    employeeNumber: { type: String, required: true, trim: true },
    userId: { type: Schema.Types.ObjectId, ref: 'User' }, // Link to system user if applicable

    // Personal Information
    firstName: { type: String, required: true, trim: true },
    lastName: { type: String, required: true, trim: true },
    middleName: { type: String, trim: true },
    preferredName: { type: String, trim: true },
    email: { type: String, required: true, trim: true, lowercase: true },
    workEmail: { type: String, trim: true, lowercase: true },
    phone: { type: String, trim: true },
    workPhone: { type: String, trim: true },
    dateOfBirth: { type: Date },
    gender: { type: String, enum: ['male', 'female', 'non_binary', 'prefer_not_to_say', 'other'] },
    pronouns: { type: String, trim: true },
    nationality: { type: String, trim: true },
    maritalStatus: { type: String, enum: ['single', 'married', 'divorced', 'widowed', 'domestic_partnership'] },

    // Photo
    photoUrl: { type: String },

    // Address
    homeAddress: { type: AddressSchema },
    mailingAddress: { type: AddressSchema },

    // Emergency Contacts
    emergencyContacts: [EmergencyContactSchema],

    // Employment Details
    employmentType: {
      type: String,
      enum: ['full_time', 'part_time', 'contractor', 'intern', 'temporary'],
      default: 'full_time'
    },
    employmentStatus: {
      type: String,
      enum: ['active', 'inactive', 'on_leave', 'terminated', 'pending'],
      default: 'pending'
    },
    hireDate: { type: Date },
    startDate: { type: Date },
    terminationDate: { type: Date },
    terminationReason: { type: String },
    terminationType: { type: String, enum: ['voluntary', 'involuntary', 'retirement', 'layoff'] },
    rehireEligible: { type: Boolean },

    // Job Information
    jobProfileId: { type: Schema.Types.ObjectId, ref: 'HRJobProfile' },
    jobTitle: { type: String, trim: true },
    departmentId: { type: Schema.Types.ObjectId, ref: 'HRDepartment' },
    locationId: { type: Schema.Types.ObjectId, ref: 'Location' },
    managerId: { type: Schema.Types.ObjectId, ref: 'Employee' },

    // Work Schedule
    workSchedule: {
      type: { type: String, enum: ['standard', 'flexible', 'shift', 'compressed'] },
      hoursPerWeek: { type: Number, default: 40 },
      timezone: { type: String },
    },
    isRemote: { type: Boolean, default: false },
    remoteWorkLocation: { type: String },

    // Compensation
    compensation: { type: CompensationSchema },

    // Banking
    bankAccounts: [BankAccountSchema],

    // Tax Information
    taxInfo: {
      ssn: { type: String }, // Should be encrypted in production
      federalFilingStatus: { type: String, enum: ['single', 'married', 'married_separate', 'head_of_household'] },
      federalAllowances: { type: Number, default: 0 },
      stateFilingStatus: { type: String },
      stateAllowances: { type: Number },
      additionalWithholding: { type: Number },
    },

    // Legal
    workAuthorization: {
      authorized: { type: Boolean },
      type: { type: String }, // e.g., 'citizen', 'permanent_resident', 'work_visa'
      visaType: { type: String },
      visaExpirationDate: { type: Date },
      i9Verified: { type: Boolean },
      i9VerifiedDate: { type: Date },
    },

    // Skills and qualifications
    skills: [{ type: String }],
    certifications: [{
      name: { type: String },
      issuingOrganization: { type: String },
      issueDate: { type: Date },
      expirationDate: { type: Date },
      credentialId: { type: String },
    }],
    education: [{
      institution: { type: String },
      degree: { type: String },
      fieldOfStudy: { type: String },
      graduationDate: { type: Date },
    }],

    // Custom fields
    customFields: { type: Schema.Types.Mixed, default: {} },

    // Metadata
    tags: [{ type: String }],
    notes: { type: String },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id;
        delete ret.__v;
        // Remove sensitive fields from JSON output
        delete ret.taxInfo?.ssn;
        delete ret.bankAccounts;
        return ret;
      },
    },
  }
);

// Indexes
EmployeeSchema.index({ organizationId: 1 });
EmployeeSchema.index({ organizationId: 1, employeeNumber: 1 }, { unique: true });
EmployeeSchema.index({ organizationId: 1, email: 1 });
EmployeeSchema.index({ organizationId: 1, employmentStatus: 1 });
EmployeeSchema.index({ organizationId: 1, departmentId: 1 });
EmployeeSchema.index({ organizationId: 1, managerId: 1 });
EmployeeSchema.index({ organizationId: 1, jobProfileId: 1 });
EmployeeSchema.index({ organizationId: 1, hireDate: -1 });
EmployeeSchema.index({ userId: 1 });

// Text search
EmployeeSchema.index({
  firstName: 'text',
  lastName: 'text',
  email: 'text',
  jobTitle: 'text',
  employeeNumber: 'text',
});

// Virtual for full name
EmployeeSchema.virtual('fullName').get(function () {
  const parts = [this.firstName];
  if (this.middleName) parts.push(this.middleName);
  parts.push(this.lastName);
  return parts.join(' ');
});

// Virtual for display name
EmployeeSchema.virtual('displayName').get(function () {
  return this.preferredName || this.firstName;
});

// Virtual to get direct reports
EmployeeSchema.virtual('directReports', {
  ref: 'Employee',
  localField: '_id',
  foreignField: 'managerId',
});

export const EmployeeModel = mongoose.model<EmployeeDocument>('Employee', EmployeeSchema);
