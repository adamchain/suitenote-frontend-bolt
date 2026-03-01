import { useState, useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { useEmployee, useUpdateEmployee, useDepartments, useEmployees } from '../../../services/hr.api';
import { Button } from '../../../components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import { Input, Select } from '../../../components/ui/Form';
import { PageSectionPage, PageHeader } from '../../../components/page-sections';
import { PageLoader } from '../../../components/ui/LoadingSpinner';
import { toast } from '../../../stores/notificationStore';

const employmentStatusOptions = [
  { value: 'active', label: 'Active' },
  { value: 'inactive', label: 'Inactive' },
  { value: 'on_leave', label: 'On Leave' },
  { value: 'pending', label: 'Pending' },
  { value: 'terminated', label: 'Terminated' },
];

const employmentTypeOptions = [
  { value: 'full_time', label: 'Full Time' },
  { value: 'part_time', label: 'Part Time' },
  { value: 'contractor', label: 'Contractor' },
  { value: 'intern', label: 'Intern' },
  { value: 'temporary', label: 'Temporary' },
];

const genderOptions = [
  { value: '', label: 'Select...' },
  { value: 'male', label: 'Male' },
  { value: 'female', label: 'Female' },
  { value: 'non_binary', label: 'Non-Binary' },
  { value: 'other', label: 'Other' },
  { value: 'prefer_not_to_say', label: 'Prefer not to say' },
];

interface FormData {
  firstName: string;
  lastName: string;
  middleName: string;
  email: string;
  workEmail: string;
  phone: string;
  workPhone: string;
  employmentStatus: string;
  employmentType: string;
  jobTitle: string;
  hireDate: string;
  startDate: string;
  terminationDate: string;
  gender: string;
  dateOfBirth: string;
  nationality: string;
  isRemote: boolean;
  remoteWorkLocation: string;
  homeAddress: {
    street1: string;
    street2: string;
    city: string;
    state: string;
    postalCode: string;
    country: string;
  };
  emergencyContacts: Array<{
    name: string;
    relationship: string;
    phone: string;
    email: string;
  }>;
}

export default function EditEmployeePage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: employee, isLoading } = useEmployee(id!);
  const updateEmployeeMutation = useUpdateEmployee();
  const { data: departmentsData } = useDepartments({ isActive: true, limit: 100 });
  const { data: employeesData } = useEmployees({ limit: 200 });

  const [formData, setFormData] = useState<FormData>({
    firstName: '',
    lastName: '',
    middleName: '',
    email: '',
    workEmail: '',
    phone: '',
    workPhone: '',
    employmentStatus: 'active',
    employmentType: 'full_time',
    jobTitle: '',
    hireDate: '',
    startDate: '',
    terminationDate: '',
    gender: '',
    dateOfBirth: '',
    nationality: '',
    isRemote: false,
    remoteWorkLocation: '',
    homeAddress: {
      street1: '',
      street2: '',
      city: '',
      state: '',
      postalCode: '',
      country: '',
    },
    emergencyContacts: [{
      name: '',
      relationship: '',
      phone: '',
      email: '',
    }],
  });
  const [departmentId, setDepartmentId] = useState('');
  const [managerId, setManagerId] = useState('');

  const formatDateForInput = (date: Date | string | undefined): string => {
    if (!date) return '';
    const d = new Date(date);
    return d.toISOString().split('T')[0];
  };

  useEffect(() => {
    if (employee) {
      const ec = employee.emergencyContacts?.[0] || { name: '', relationship: '', phone: '', email: '' };
      setFormData({
        firstName: employee.firstName || '',
        lastName: employee.lastName || '',
        middleName: employee.middleName || '',
        email: employee.email || '',
        workEmail: employee.workEmail || '',
        phone: employee.phone || '',
        workPhone: employee.workPhone || '',
        employmentStatus: employee.employmentStatus || 'active',
        employmentType: employee.employmentType || 'full_time',
        jobTitle: employee.jobTitle || '',
        hireDate: formatDateForInput(employee.hireDate),
        startDate: formatDateForInput(employee.startDate),
        terminationDate: formatDateForInput(employee.terminationDate),
        gender: employee.gender || '',
        dateOfBirth: formatDateForInput(employee.dateOfBirth),
        nationality: employee.nationality || '',
        isRemote: employee.isRemote || false,
        remoteWorkLocation: employee.remoteWorkLocation || '',
        homeAddress: {
          street1: employee.homeAddress?.street1 || '',
          street2: employee.homeAddress?.street2 || '',
          city: employee.homeAddress?.city || '',
          state: employee.homeAddress?.state || '',
          postalCode: employee.homeAddress?.postalCode || '',
          country: employee.homeAddress?.country || '',
        },
        emergencyContacts: [{
          name: ec.name || '',
          relationship: ec.relationship || '',
          phone: ec.phone || '',
          email: ec.email || '',
        }],
      });
      setDepartmentId((employee as any).departmentId?._id || '');
      setManagerId((employee as any).managerId?._id || '');
    }
  }, [employee]);

  const departmentOptions = [
    { value: '', label: 'Select department...' },
    ...(departmentsData?.departments || []).map(d => ({
      value: d._id,
      label: d.name,
    })),
  ];

  const managerOptions = [
    { value: '', label: 'No manager' },
    ...(employeesData?.employees || [])
      .filter(e => e._id !== id) // Exclude self
      .map(e => ({
        value: e._id,
        label: `${e.firstName} ${e.lastName}`,
      })),
  ];

  if (isLoading) {
    return <PageLoader />;
  }

  if (!employee) {
    return (
      <PageSectionPage className="h-full min-h-0 flex flex-col bg-background">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-lg font-semibold">Employee not found</h2>
            <p className="mt-2 text-sm text-muted-foreground">The employee you're looking for doesn't exist.</p>
            <Button onClick={() => navigate('/hr/employees')} className="mt-4">
              Back to Employees
            </Button>
          </div>
        </div>
      </PageSectionPage>
    );
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.firstName?.trim() || !formData.lastName?.trim()) {
      toast.error('First name and last name are required');
      return;
    }

    if (!formData.email?.trim()) {
      toast.error('Work email is required');
      return;
    }

    try {
      const payload: any = {
        firstName: formData.firstName.trim(),
        lastName: formData.lastName.trim(),
        middleName: formData.middleName?.trim() || undefined,
        email: formData.email.trim(),
        workEmail: formData.workEmail?.trim() || undefined,
        phone: formData.phone?.trim() || undefined,
        workPhone: formData.workPhone?.trim() || undefined,
        employmentStatus: formData.employmentStatus,
        employmentType: formData.employmentType,
        jobTitle: formData.jobTitle?.trim() || undefined,
        hireDate: formData.hireDate ? new Date(formData.hireDate) : undefined,
        startDate: formData.startDate ? new Date(formData.startDate) : undefined,
        terminationDate: formData.terminationDate ? new Date(formData.terminationDate) : undefined,
        gender: formData.gender || undefined,
        dateOfBirth: formData.dateOfBirth ? new Date(formData.dateOfBirth) : undefined,
        nationality: formData.nationality?.trim() || undefined,
        isRemote: formData.isRemote,
        remoteWorkLocation: formData.remoteWorkLocation?.trim() || undefined,
        departmentId: departmentId || undefined,
        managerId: managerId || undefined,
      };

      // Add home address if any field is filled
      if (formData.homeAddress.street1 || formData.homeAddress.city) {
        payload.homeAddress = {
          street1: formData.homeAddress.street1 || undefined,
          street2: formData.homeAddress.street2 || undefined,
          city: formData.homeAddress.city || undefined,
          state: formData.homeAddress.state || undefined,
          postalCode: formData.homeAddress.postalCode || undefined,
          country: formData.homeAddress.country || undefined,
        };
      }

      // Add emergency contact if name is filled
      const ec = formData.emergencyContacts[0];
      if (ec.name?.trim()) {
        payload.emergencyContacts = [{
          name: ec.name.trim(),
          relationship: ec.relationship?.trim() || undefined,
          phone: ec.phone?.trim() || undefined,
          email: ec.email?.trim() || undefined,
        }];
      }

      await updateEmployeeMutation.mutateAsync({ id: id!, ...payload });
      toast.success('Employee updated successfully');
      navigate(`/hr/employees/${id}`);
    } catch (error: any) {
      toast.error(error?.response?.data?.error?.message || 'Failed to update employee');
    }
  };

  const updateField = (field: string, value: any) => {
    setFormData(prev => {
      const keys = field.split('.');
      if (keys.length === 1) {
        return { ...prev, [field]: value };
      }
      const [parent, child] = keys;
      return {
        ...prev,
        [parent]: {
          ...(prev as any)[parent],
          [child]: value,
        },
      };
    });
  };

  const updateEmergencyContact = (field: string, value: string) => {
    setFormData(prev => ({
      ...prev,
      emergencyContacts: [{
        ...prev.emergencyContacts[0],
        [field]: value,
      }],
    }));
  };

  return (
    <PageSectionPage className="h-full min-h-0 flex flex-col bg-background">
      <PageHeader
        title="Edit Employee"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => navigate(`/hr/employees/${id}`)}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} isLoading={updateEmployeeMutation.isPending}>
              Save Changes
            </Button>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto p-6">
        <form onSubmit={handleSubmit} className="max-w-4xl mx-auto space-y-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <Input
                  label="First Name"
                  value={formData.firstName}
                  onChange={(e) => updateField('firstName', e.target.value)}
                  required
                />
                <Input
                  label="Middle Name"
                  value={formData.middleName}
                  onChange={(e) => updateField('middleName', e.target.value)}
                />
                <Input
                  label="Last Name"
                  value={formData.lastName}
                  onChange={(e) => updateField('lastName', e.target.value)}
                  required
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <Input
                  label="Work Email"
                  type="email"
                  value={formData.email}
                  onChange={(e) => updateField('email', e.target.value)}
                  required
                />
                <Input
                  label="Personal Email"
                  type="email"
                  value={formData.workEmail}
                  onChange={(e) => updateField('workEmail', e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <Input
                  label="Work Phone"
                  type="tel"
                  value={formData.workPhone}
                  onChange={(e) => updateField('workPhone', e.target.value)}
                />
                <Input
                  label="Mobile Phone"
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => updateField('phone', e.target.value)}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mt-4">
                <Input
                  label="Date of Birth"
                  type="date"
                  value={formData.dateOfBirth}
                  onChange={(e) => updateField('dateOfBirth', e.target.value)}
                />
                <Select
                  label="Gender"
                  value={formData.gender}
                  onChange={(e) => updateField('gender', e.target.value)}
                  options={genderOptions}
                />
                <Input
                  label="Nationality"
                  value={formData.nationality}
                  onChange={(e) => updateField('nationality', e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Employment Details */}
          <Card>
            <CardHeader>
              <CardTitle>Employment Details</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Job Title"
                  value={formData.jobTitle}
                  onChange={(e) => updateField('jobTitle', e.target.value)}
                />
                <Select
                  label="Department"
                  value={departmentId}
                  onChange={(e) => setDepartmentId(e.target.value)}
                  options={departmentOptions}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <Select
                  label="Employment Status"
                  value={formData.employmentStatus}
                  onChange={(e) => updateField('employmentStatus', e.target.value)}
                  options={employmentStatusOptions}
                />
                <Select
                  label="Employment Type"
                  value={formData.employmentType}
                  onChange={(e) => updateField('employmentType', e.target.value)}
                  options={employmentTypeOptions}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mt-4">
                <Input
                  label="Hire Date"
                  type="date"
                  value={formData.hireDate}
                  onChange={(e) => updateField('hireDate', e.target.value)}
                />
                <Input
                  label="Start Date"
                  type="date"
                  value={formData.startDate}
                  onChange={(e) => updateField('startDate', e.target.value)}
                />
                <Input
                  label="Termination Date"
                  type="date"
                  value={formData.terminationDate}
                  onChange={(e) => updateField('terminationDate', e.target.value)}
                />
                <Select
                  label="Manager"
                  value={managerId}
                  onChange={(e) => setManagerId(e.target.value)}
                  options={managerOptions}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <div className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    id="isRemote"
                    checked={formData.isRemote}
                    onChange={(e) => updateField('isRemote', e.target.checked)}
                    className="h-4 w-4"
                  />
                  <label htmlFor="isRemote" className="text-sm">Remote Worker</label>
                </div>
                {formData.isRemote && (
                  <Input
                    label="Remote Work Location"
                    value={formData.remoteWorkLocation}
                    onChange={(e) => updateField('remoteWorkLocation', e.target.value)}
                    placeholder="e.g., New York, NY"
                  />
                )}
              </div>
            </CardContent>
          </Card>

          {/* Address */}
          <Card>
            <CardHeader>
              <CardTitle>Home Address</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 gap-4">
                <Input
                  label="Street Address"
                  value={formData.homeAddress.street1}
                  onChange={(e) => updateField('homeAddress.street1', e.target.value)}
                />
                <Input
                  label="Street Address 2"
                  value={formData.homeAddress.street2}
                  onChange={(e) => updateField('homeAddress.street2', e.target.value)}
                />
              </div>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-4">
                <Input
                  label="City"
                  value={formData.homeAddress.city}
                  onChange={(e) => updateField('homeAddress.city', e.target.value)}
                />
                <Input
                  label="State/Province"
                  value={formData.homeAddress.state}
                  onChange={(e) => updateField('homeAddress.state', e.target.value)}
                />
                <Input
                  label="Postal Code"
                  value={formData.homeAddress.postalCode}
                  onChange={(e) => updateField('homeAddress.postalCode', e.target.value)}
                />
                <Input
                  label="Country"
                  value={formData.homeAddress.country}
                  onChange={(e) => updateField('homeAddress.country', e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Emergency Contact */}
          <Card>
            <CardHeader>
              <CardTitle>Emergency Contact</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Contact Name"
                  value={formData.emergencyContacts[0].name}
                  onChange={(e) => updateEmergencyContact('name', e.target.value)}
                />
                <Input
                  label="Relationship"
                  value={formData.emergencyContacts[0].relationship}
                  onChange={(e) => updateEmergencyContact('relationship', e.target.value)}
                  placeholder="e.g., Spouse, Parent, Sibling"
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <Input
                  label="Phone"
                  type="tel"
                  value={formData.emergencyContacts[0].phone}
                  onChange={(e) => updateEmergencyContact('phone', e.target.value)}
                />
                <Input
                  label="Email"
                  type="email"
                  value={formData.emergencyContacts[0].email}
                  onChange={(e) => updateEmergencyContact('email', e.target.value)}
                />
              </div>
            </CardContent>
          </Card>

          {/* Form Actions */}
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => navigate(`/hr/employees/${id}`)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={updateEmployeeMutation.isPending}>
              Save Changes
            </Button>
          </div>
        </form>
      </div>
    </PageSectionPage>
  );
}
