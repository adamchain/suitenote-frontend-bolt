import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useCreateDepartment, useDepartments, useEmployees } from '../../../services/hr.api';
import { Button } from '../../../components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../../../components/ui/Card';
import { Input, Select, TextArea } from '../../../components/ui/Form';
import { PageSectionPage, PageHeader } from '../../../components/page-sections';
import { toast } from '../../../stores/notificationStore';

const colorOptions = [
  { value: '#3B82F6', label: 'Blue' },
  { value: '#10B981', label: 'Green' },
  { value: '#F59E0B', label: 'Amber' },
  { value: '#EF4444', label: 'Red' },
  { value: '#8B5CF6', label: 'Purple' },
  { value: '#EC4899', label: 'Pink' },
  { value: '#06B6D4', label: 'Cyan' },
  { value: '#6366F1', label: 'Indigo' },
];

export default function CreateDepartmentPage() {
  const navigate = useNavigate();
  const createDepartmentMutation = useCreateDepartment();

  const { data: departmentsData } = useDepartments({ isActive: true, limit: 100 });
  const { data: employeesData } = useEmployees({ limit: 200 });

  const [formData, setFormData] = useState({
    name: '',
    code: '',
    description: '',
    parentDepartmentId: '',
    headId: '',
    deputyHeadId: '',
    costCenterId: '',
    costCenterName: '',
    annualBudget: '',
    headcountBudget: '',
    color: '#3B82F6',
    sortOrder: 0,
  });

  const departmentOptions = [
    { value: '', label: 'None (Top Level)' },
    ...(departmentsData?.departments || []).map(d => ({
      value: d._id,
      label: d.name,
    })),
  ];

  const employeeOptions = [
    { value: '', label: 'Select...' },
    ...(employeesData?.employees || []).map(e => ({
      value: e._id,
      label: `${e.firstName} ${e.lastName}`,
    })),
  ];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!formData.name.trim()) {
      toast.error('Department name is required');
      return;
    }

    try {
      const payload: any = {
        name: formData.name.trim(),
        code: formData.code.trim() || undefined,
        description: formData.description.trim() || undefined,
        parentDepartmentId: formData.parentDepartmentId || undefined,
        headId: formData.headId || undefined,
        deputyHeadId: formData.deputyHeadId || undefined,
        costCenterId: formData.costCenterId || undefined,
        costCenterName: formData.costCenterName || undefined,
        annualBudget: formData.annualBudget ? parseFloat(formData.annualBudget) * 100 : undefined,
        headcountBudget: formData.headcountBudget ? parseInt(formData.headcountBudget) : undefined,
        color: formData.color,
        sortOrder: formData.sortOrder,
      };

      const department = await createDepartmentMutation.mutateAsync(payload);
      toast.success('Department created successfully');
      navigate('/hr/departments');
    } catch (error: any) {
      toast.error(error?.response?.data?.error?.message || 'Failed to create department');
    }
  };

  return (
    <PageSectionPage className="h-full min-h-0 flex flex-col bg-background">
      <PageHeader
        title="Add Department"
        actions={
          <div className="flex items-center gap-2">
            <Button variant="outline" onClick={() => navigate('/hr/departments')}>
              Cancel
            </Button>
            <Button onClick={handleSubmit} isLoading={createDepartmentMutation.isPending}>
              Create Department
            </Button>
          </div>
        }
      />

      <div className="flex-1 overflow-y-auto p-6">
        <form onSubmit={handleSubmit} className="max-w-2xl mx-auto space-y-6">
          {/* Basic Information */}
          <Card>
            <CardHeader>
              <CardTitle>Basic Information</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Department Name"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  required
                />
                <Input
                  label="Department Code"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value })}
                  placeholder="e.g., ENG, HR, FIN"
                />
              </div>

              <div className="mt-4">
                <TextArea
                  label="Description"
                  value={formData.description}
                  onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                  rows={3}
                />
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <Select
                  label="Parent Department"
                  value={formData.parentDepartmentId}
                  onChange={(e) => setFormData({ ...formData, parentDepartmentId: e.target.value })}
                  options={departmentOptions}
                />
                <div>
                  <label className="block text-sm font-medium text-muted-foreground mb-2">
                    Color
                  </label>
                  <div className="flex items-center gap-2">
                    {colorOptions.map((color) => (
                      <button
                        key={color.value}
                        type="button"
                        onClick={() => setFormData({ ...formData, color: color.value })}
                        className={`w-8 h-8 rounded-full transition-all ${
                          formData.color === color.value ? 'ring-2 ring-offset-2 ring-offset-background ring-white' : ''
                        }`}
                        style={{ backgroundColor: color.value }}
                        title={color.label}
                      />
                    ))}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Leadership */}
          <Card>
            <CardHeader>
              <CardTitle>Leadership</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Select
                  label="Department Head"
                  value={formData.headId}
                  onChange={(e) => setFormData({ ...formData, headId: e.target.value })}
                  options={employeeOptions}
                />
                <Select
                  label="Deputy Head"
                  value={formData.deputyHeadId}
                  onChange={(e) => setFormData({ ...formData, deputyHeadId: e.target.value })}
                  options={employeeOptions}
                />
              </div>
            </CardContent>
          </Card>

          {/* Budget */}
          <Card>
            <CardHeader>
              <CardTitle>Budget & Planning</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Input
                  label="Cost Center ID"
                  value={formData.costCenterId}
                  onChange={(e) => setFormData({ ...formData, costCenterId: e.target.value })}
                />
                <Input
                  label="Cost Center Name"
                  value={formData.costCenterName}
                  onChange={(e) => setFormData({ ...formData, costCenterName: e.target.value })}
                />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mt-4">
                <Input
                  label="Annual Budget"
                  type="number"
                  value={formData.annualBudget}
                  onChange={(e) => setFormData({ ...formData, annualBudget: e.target.value })}
                  placeholder="0.00"
                />
                <Input
                  label="Headcount Budget"
                  type="number"
                  value={formData.headcountBudget}
                  onChange={(e) => setFormData({ ...formData, headcountBudget: e.target.value })}
                  placeholder="0"
                />
              </div>
            </CardContent>
          </Card>

          {/* Form Actions */}
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => navigate('/hr/departments')}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createDepartmentMutation.isPending}>
              Create Department
            </Button>
          </div>
        </form>
      </div>
    </PageSectionPage>
  );
}
