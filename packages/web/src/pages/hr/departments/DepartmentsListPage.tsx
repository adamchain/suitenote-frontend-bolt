import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useDepartments, useDeleteDepartment } from '../../../services/hr.api';
import { Button } from '../../../components/ui/Button';
import { FilterBar } from '../../../components/ui/FilterBar';
import { NoDataState, NoResultsState } from '../../../components/ui/EmptyState';
import { ConfirmDialog } from '../../../components/ui/ConfirmDialog';
import { ModulePage } from '../../../components/modules/_shared';
import { PageHeaderAction } from '../../../components/page-sections';
import { Card, CardContent } from '../../../components/ui/Card';
import { toast } from '../../../stores/notificationStore';
import { Plus, Buildings, Users, PencilSimple, Trash, TreeStructure } from '@phosphor-icons/react';

export default function DepartmentsListPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [showActiveOnly, setShowActiveOnly] = useState(true);
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const { data, isLoading } = useDepartments({
    search: search || undefined,
    isActive: showActiveOnly ? true : undefined,
    limit: 100,
  });

  const deleteDepartmentMutation = useDeleteDepartment();

  const departments = data?.departments || [];

  const handleDelete = async () => {
    if (!deleteId) return;
    try {
      await deleteDepartmentMutation.mutateAsync(deleteId);
      toast.success('Department deleted');
      setDeleteId(null);
    } catch (error: any) {
      toast.error(error?.response?.data?.error?.message || 'Failed to delete department');
    }
  };

  const statusOptions = [
    { value: 'active', label: 'Active Only' },
    { value: 'all', label: 'All Departments' },
  ];

  const hasFilters = search || !showActiveOnly;

  return (
    <ModulePage
      title="Departments"
      titleExtra={<span className="text-sm text-muted-foreground">({departments.length})</span>}
      toolbar={
        <FilterBar>
          <FilterBar.Search value={search} onChange={setSearch} placeholder="Search departments..." />
          <FilterBar.Select value={showActiveOnly ? 'active' : 'all'} onChange={(value) => setShowActiveOnly(value === 'active')} options={statusOptions} placeholder="Status" />
        </FilterBar>
      }
      actions={
        <>
          <PageHeaderAction variant="outline" onClick={() => navigate('/hr/org-chart')} icon={TreeStructure}>Org Chart</PageHeaderAction>
          <PageHeaderAction onClick={() => navigate('/hr/departments/new')} icon={Plus}>Add Department</PageHeaderAction>
        </>
      }
    >
      {/* Content */}
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : departments.length === 0 ? (
          hasFilters ? (
            <NoResultsState
              searchTerm={search}
              onClear={() => {
                setSearch('');
                setShowActiveOnly(true);
              }}
            />
          ) : (
            <NoDataState
              entityName="departments"
              onAdd={() => navigate('/hr/departments/new')}
            />
          )
        ) : (
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {departments.map((dept) => (
              <Card
                key={dept._id}
                className="cursor-pointer hover:shadow-md transition-shadow"
                onClick={() => { /* TODO: Department detail page */ }}
              >
                <CardContent className="pt-6">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: `${dept.color || '#3B82F6'}20` }}
                      >
                        <Buildings className="h-5 w-5" style={{ color: dept.color || '#3B82F6' }} />
                      </div>
                      <div>
                        <h3 className="font-semibold">{dept.name}</h3>
                        {dept.code && (
                          <p className="text-xs text-muted-foreground">Code: {dept.code}</p>
                        )}
                      </div>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          /* TODO: Edit department modal */
                        }}
                      >
                        <PencilSimple className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteId(dept._id);
                        }}
                      >
                        <Trash className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {dept.description && (
                    <p className="text-sm text-muted-foreground mt-3 line-clamp-2">
                      {dept.description}
                    </p>
                  )}

                  <div className="flex items-center gap-4 mt-4 pt-4 border-t border-border">
                    {(dept as any).headId && (
                      <div className="flex items-center gap-2 text-sm">
                        <Users className="h-4 w-4 text-muted-foreground" />
                        <span className="text-muted-foreground">Head:</span>
                        <span>{(dept as any).headId.firstName} {(dept as any).headId.lastName}</span>
                      </div>
                    )}
                    {!dept.isActive && (
                      <span className="text-xs px-2 py-0.5 rounded-full bg-danger/10 text-danger">
                        Inactive
                      </span>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        onConfirm={handleDelete}
        title="Delete Department"
        message="Are you sure you want to delete this department? This action cannot be undone. You cannot delete departments with employees or child departments."
        confirmText="Delete"
        variant="danger"
        isLoading={deleteDepartmentMutation.isPending}
      />
    </ModulePage>
  );
}
