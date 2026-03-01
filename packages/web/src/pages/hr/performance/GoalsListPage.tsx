import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useGoals, useEmployees } from '../../../services/hr.api';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { FilterBar } from '../../../components/ui/FilterBar';
import { NoDataState, NoResultsState } from '../../../components/ui/EmptyState';
import { ModulePage } from '../../../components/modules/_shared';
import { PageHeaderAction } from '../../../components/page-sections';
import { ContentListPanel } from '../../../components/ui/ContentListPanel';
import { formatDate } from '../../../lib/utils';
import {
  Plus,
  Target,
  CaretLeft,
  CaretRight,
  PencilSimple,
} from '@phosphor-icons/react';

const PAGE_SIZE = 25;

const getStatusVariant = (status: string): 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' => {
  switch (status) {
    case 'completed':
    case 'achieved':
      return 'success';
    case 'in_progress':
    case 'on_track':
      return 'primary';
    case 'at_risk':
      return 'warning';
    case 'missed':
    case 'cancelled':
      return 'danger';
    case 'not_started':
      return 'secondary';
    default:
      return 'default';
  }
};

const getPriorityVariant = (priority: string): 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' => {
  switch (priority) {
    case 'high':
      return 'danger';
    case 'medium':
      return 'warning';
    case 'low':
      return 'info';
    default:
      return 'default';
  }
};

export default function GoalsListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const employeeIdParam = searchParams.get('employeeId');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState(employeeIdParam || '');
  const [page, setPage] = useState(1);

  const { data: employeesData } = useEmployees({ limit: 200 });
  const { data, isLoading } = useGoals({
    status: statusFilter || undefined,
    employeeId: employeeFilter || undefined,
    page,
    limit: PAGE_SIZE,
  });

  const goals = data?.goals || [];
  const meta = data?.meta;
  const total = meta?.total ?? 0;
  const totalPages = meta?.limit ? Math.ceil(total / meta.limit) : 1;
  const hasPagination = totalPages > 1;

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter, employeeFilter]);

  const employeeOptions = (employeesData?.employees || []).map(e => ({
    value: e._id,
    label: `${e.firstName} ${e.lastName}`,
  }));

  const statusOptions = [
    { value: 'not_started', label: 'Not Started' },
    { value: 'in_progress', label: 'In Progress' },
    { value: 'on_track', label: 'On Track' },
    { value: 'at_risk', label: 'At Risk' },
    { value: 'completed', label: 'Completed' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  const hasFilters = search || statusFilter || employeeFilter;

  return (
    <ModulePage
      title="Goals"
      titleExtra={<span className="text-sm text-muted-foreground">({total})</span>}
      toolbar={
        <FilterBar>
          <FilterBar.Search value={search} onChange={setSearch} placeholder="Search goals..." />
          <FilterBar.Select value={employeeFilter} onChange={setEmployeeFilter} options={employeeOptions} placeholder="All Employees" />
          <FilterBar.Select value={statusFilter} onChange={setStatusFilter} options={statusOptions} placeholder="All Statuses" />
        </FilterBar>
      }
      actions={<PageHeaderAction onClick={() => { /* TODO: Add create goal modal */ }} icon={Plus}>New Goal</PageHeaderAction>}
    >
      {/* Content */}
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : goals.length === 0 ? (
          hasFilters ? (
            <NoResultsState
              searchTerm={search}
              onClear={() => {
                setSearch('');
                setStatusFilter('');
                setEmployeeFilter('');
              }}
            />
          ) : (
            <NoDataState
              entityName="goals"
              onAdd={() => { /* TODO: Add create goal modal */ }}
            />
          )
        ) : (
          <>
            <ContentListPanel className="p-4">
              <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {goals.map((goal: any) => (
                <div
                  key={goal._id}
                  className="bg-card border border-border rounded-lg p-4 cursor-pointer hover:shadow-md transition-shadow"
                  onClick={() => navigate(`/hr/performance/goals/${goal._id}`)}
                >
                  <div className="flex items-start justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Target className="h-5 w-5 text-primary flex-shrink-0" />
                      <h3 className="font-semibold line-clamp-1">{goal.title}</h3>
                    </div>
                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/hr/performance/goals/${goal._id}/edit`);
                        }}
                      >
                        <PencilSimple className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>

                  {goal.description && (
                    <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                      {goal.description}
                    </p>
                  )}

                  {/* Progress Bar */}
                  <div className="mb-3">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-muted-foreground">Progress</span>
                      <span className="font-medium">{goal.progress || 0}%</span>
                    </div>
                    <div className="h-2 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-primary rounded-full transition-all"
                        style={{ width: `${goal.progress || 0}%` }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-sm">
                    <div className="flex items-center gap-2">
                      <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-primary text-xs">
                        {goal.employeeId?.firstName?.[0]}{goal.employeeId?.lastName?.[0]}
                      </div>
                      <span className="text-muted-foreground">
                        {goal.employeeId?.firstName} {goal.employeeId?.lastName?.[0]}.
                      </span>
                    </div>
                    <Badge variant={getStatusVariant(goal.status)}>
                      {goal.status?.replace('_', ' ')}
                    </Badge>
                  </div>

                  <div className="flex items-center justify-between mt-3 pt-3 border-t border-border text-xs text-muted-foreground">
                    <span>Due: {formatDate(goal.dueDate)}</span>
                    {goal.priority && (
                      <Badge variant={getPriorityVariant(goal.priority)} className="text-xs">
                        {goal.priority}
                      </Badge>
                    )}
                  </div>
                </div>
              ))}
              </div>
            </ContentListPanel>

            {/* Pagination */}
            {hasPagination && (
              <div className="flex items-center justify-between mt-6">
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
