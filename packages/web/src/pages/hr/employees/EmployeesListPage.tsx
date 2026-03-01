import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { useEmployees, useDepartments } from '../../../services/hr.api';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { FilterBar } from '../../../components/ui/FilterBar';
import { NoDataState, NoResultsState } from '../../../components/ui/EmptyState';
import { ModulePage } from '../../../components/modules/_shared';
import { PageHeaderAction } from '../../../components/page-sections';
import { ContentListPanel } from '../../../components/ui/ContentListPanel';
import type { Employee } from '@standard/shared';
import { Plus, CaretLeft, CaretRight, Eye, PencilSimple } from '@phosphor-icons/react';

const PAGE_SIZE = 25;

const getStatusVariant = (status: string): 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' => {
  switch (status) {
    case 'active':
      return 'success';
    case 'inactive':
    case 'terminated':
      return 'danger';
    case 'on_leave':
      return 'warning';
    case 'pending':
      return 'info';
    default:
      return 'secondary';
  }
};

const getTypeVariant = (type: string): 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' => {
  switch (type) {
    case 'full_time':
      return 'primary';
    case 'part_time':
      return 'info';
    case 'contractor':
      return 'warning';
    case 'intern':
      return 'secondary';
    default:
      return 'default';
  }
};

export default function EmployeesListPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [page, setPage] = useState(1);

  const { data: departmentsData } = useDepartments({ isActive: true, limit: 100 });
  const { data, isLoading } = useEmployees({
    search: search || undefined,
    departmentId: departmentFilter || undefined,
    employmentStatus: statusFilter || undefined,
    employmentType: typeFilter || undefined,
    page,
    limit: PAGE_SIZE,
  });

  const employees = data?.employees || [];
  const meta = data?.meta;
  const total = meta?.total ?? 0;
  const totalPages = meta?.limit ? Math.ceil(total / meta.limit) : 1;
  const hasPagination = totalPages > 1;

  // Reset page when filters change
  useEffect(() => {
    setPage(1);
  }, [search, departmentFilter, statusFilter, typeFilter]);

  const departmentOptions = (departmentsData?.departments || []).map(d => ({
    value: d._id,
    label: d.name,
  }));

  const statusOptions = [
    { value: 'active', label: 'Active' },
    { value: 'inactive', label: 'Inactive' },
    { value: 'on_leave', label: 'On Leave' },
    { value: 'terminated', label: 'Terminated' },
    { value: 'pending', label: 'Pending' },
  ];

  const typeOptions = [
    { value: 'full_time', label: 'Full Time' },
    { value: 'part_time', label: 'Part Time' },
    { value: 'contractor', label: 'Contractor' },
    { value: 'intern', label: 'Intern' },
    { value: 'temporary', label: 'Temporary' },
  ];

  const hasFilters = search || departmentFilter || statusFilter || typeFilter;

  return (
    <ModulePage
      title="Employees"
      titleExtra={<span className="text-sm text-muted-foreground">({total})</span>}
      toolbar={
        <FilterBar>
          <FilterBar.Search value={search} onChange={setSearch} placeholder="Search employees..." />
          <FilterBar.Select value={departmentFilter} onChange={setDepartmentFilter} options={departmentOptions} placeholder="All Departments" />
          <FilterBar.Select value={statusFilter} onChange={setStatusFilter} options={statusOptions} placeholder="All Statuses" />
          <FilterBar.Select value={typeFilter} onChange={setTypeFilter} options={typeOptions} placeholder="All Types" />
        </FilterBar>
      }
      actions={<PageHeaderAction onClick={() => navigate('/hr/employees/new')} icon={Plus}>Add Employee</PageHeaderAction>}
    >
      {/* Content */}
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : employees.length === 0 ? (
          hasFilters ? (
            <NoResultsState
              searchTerm={search}
              onClear={() => {
                setSearch('');
                setDepartmentFilter('');
                setStatusFilter('');
                setTypeFilter('');
              }}
            />
          ) : (
            <NoDataState
              entityName="employees"
              onAdd={() => navigate('/hr/employees/new')}
            />
          )
        ) : (
          <>
            <ContentListPanel className="overflow-hidden">
              <table className="w-full">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Name</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Email</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Department</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Job Title</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Type</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Status</th>
                    <th className="text-right px-4 py-3 text-sm font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {employees.map((employee: Employee) => (
                    <tr
                      key={employee._id}
                      className="hover:bg-muted/50 cursor-pointer"
                      onClick={() => navigate(`/hr/employees/${employee._id}`)}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium text-sm">
                            {employee.firstName?.[0]}{employee.lastName?.[0]}
                          </div>
                          <div>
                            <div className="font-medium">{employee.firstName} {employee.lastName}</div>
                            {employee.employeeNumber && (
                              <div className="text-xs text-muted-foreground">#{employee.employeeNumber}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">{employee.email}</td>
                      <td className="px-4 py-3 text-sm">
                        {(employee as any).departmentId?.name || '—'}
                      </td>
                      <td className="px-4 py-3 text-sm">{employee.jobTitle || '—'}</td>
                      <td className="px-4 py-3">
                        <Badge variant={getTypeVariant(employee.employmentType || '')}>
                          {(employee.employmentType || '').replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={getStatusVariant(employee.employmentStatus || '')}>
                          {(employee.employmentStatus || '').replace('_', ' ')}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/hr/employees/${employee._id}`);
                            }}
                          >
                            <Eye className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/hr/employees/${employee._id}/edit`);
                            }}
                          >
                            <PencilSimple className="h-4 w-4" />
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </ContentListPanel>

            {/* Pagination */}
            {hasPagination && (
              <div className="flex items-center justify-between mt-4">
                <div className="text-sm text-muted-foreground">
                  Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, total)} of {total}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page === 1}
                    onClick={() => setPage(p => Math.max(1, p - 1))}
                  >
                    <CaretLeft className="h-4 w-4" />
                  </Button>
                  <span className="text-sm">
                    Page {page} of {totalPages}
                  </span>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={page === totalPages}
                    onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  >
                    <CaretRight className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
    </ModulePage>
  );
}
