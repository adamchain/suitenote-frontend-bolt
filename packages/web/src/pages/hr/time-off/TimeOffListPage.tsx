import { useState, useEffect } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useTimeOffRequests, useEmployees, useApproveTimeOffRequest, useRejectTimeOffRequest } from '../../../services/hr.api';
import { Button } from '../../../components/ui/Button';
import { Badge } from '../../../components/ui/Badge';
import { FilterBar } from '../../../components/ui/FilterBar';
import { NoDataState, NoResultsState } from '../../../components/ui/EmptyState';
import { ModulePage } from '../../../components/modules/_shared';
import { PageHeaderAction } from '../../../components/page-sections';
import { ContentListPanel } from '../../../components/ui/ContentListPanel';
import { Modal } from '../../../components/ui/Modal';
import { TextArea } from '../../../components/ui/Form';
import { formatDate } from '../../../lib/utils';
import { toast } from '../../../stores/notificationStore';
import {
  Plus,
  Calendar,
  Check,
  X,
  CaretLeft,
  CaretRight,
  Clock,
  Eye,
} from '@phosphor-icons/react';

const PAGE_SIZE = 25;

const getStatusVariant = (status: string): 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' => {
  switch (status) {
    case 'approved':
      return 'success';
    case 'pending':
      return 'warning';
    case 'rejected':
      return 'danger';
    case 'cancelled':
    case 'withdrawn':
      return 'secondary';
    default:
      return 'default';
  }
};

export default function TimeOffListPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const employeeIdParam = searchParams.get('employeeId');

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [employeeFilter, setEmployeeFilter] = useState(employeeIdParam || '');
  const [page, setPage] = useState(1);
  const [selectedRequest, setSelectedRequest] = useState<any>(null);
  const [showRejectModal, setShowRejectModal] = useState(false);
  const [rejectReason, setRejectReason] = useState('');

  const { data: employeesData } = useEmployees({ limit: 200 });
  const { data, isLoading } = useTimeOffRequests({
    status: statusFilter || undefined,
    employeeId: employeeFilter || undefined,
    page,
    limit: PAGE_SIZE,
  });

  const approveRequestMutation = useApproveTimeOffRequest();
  const rejectRequestMutation = useRejectTimeOffRequest();

  const requests = data?.requests || [];
  const meta = data?.meta;
  const total = meta?.total ?? 0;
  const totalPages = meta?.limit ? Math.ceil(total / meta.limit) : 1;
  const hasPagination = totalPages > 1;

  useEffect(() => {
    setPage(1);
  }, [statusFilter, employeeFilter]);

  const employeeOptions = (employeesData?.employees || []).map(e => ({
    value: e._id,
    label: `${e.firstName} ${e.lastName}`,
  }));

  const statusOptions = [
    { value: 'pending', label: 'Pending' },
    { value: 'approved', label: 'Approved' },
    { value: 'rejected', label: 'Rejected' },
    { value: 'cancelled', label: 'Cancelled' },
  ];

  const hasFilters = search || statusFilter || employeeFilter;

  const handleApprove = async (requestId: string) => {
    try {
      await approveRequestMutation.mutateAsync({ id: requestId });
      toast.success('Request approved');
    } catch {
      toast.error('Failed to approve request');
    }
  };

  const handleReject = async () => {
    if (!selectedRequest) return;
    try {
      await rejectRequestMutation.mutateAsync({
        id: selectedRequest._id,
        reason: rejectReason,
      });
      toast.success('Request rejected');
      setShowRejectModal(false);
      setSelectedRequest(null);
      setRejectReason('');
    } catch {
      toast.error('Failed to reject request');
    }
  };

  return (
    <ModulePage
      title="Time Off Requests"
      titleExtra={<span className="text-sm text-muted-foreground">({total})</span>}
      toolbar={
        <FilterBar>
          <FilterBar.Search value={search} onChange={setSearch} placeholder="Search requests..." />
          <FilterBar.Select value={employeeFilter} onChange={setEmployeeFilter} options={employeeOptions} placeholder="All Employees" />
          <FilterBar.Select value={statusFilter} onChange={setStatusFilter} options={statusOptions} placeholder="All Statuses" />
        </FilterBar>
      }
      actions={
        <>
          <PageHeaderAction variant="outline" onClick={() => navigate('/hr/time-off/calendar')} icon={Calendar}>Calendar View</PageHeaderAction>
          <PageHeaderAction onClick={() => { /* TODO: Add time off request modal */ }} icon={Plus}>New Request</PageHeaderAction>
        </>
      }
    >
      {/* Content */}
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
          </div>
        ) : requests.length === 0 ? (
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
              entityName="time off requests"
              onAdd={() => navigate('/hr/time-off/new')}
            />
          )
        ) : (
          <>
            <ContentListPanel className="overflow-hidden">
              <table className="w-full">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Employee</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Type</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Dates</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Duration</th>
                    <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Status</th>
                    <th className="text-right px-4 py-3 text-sm font-medium text-muted-foreground">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {requests.map((request: any) => (
                    <tr key={request._id} className="hover:bg-muted/50">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium text-sm">
                            {request.employeeId?.firstName?.[0]}{request.employeeId?.lastName?.[0]}
                          </div>
                          <div>
                            <div className="font-medium">
                              {request.employeeId?.firstName} {request.employeeId?.lastName}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {request.timeOffPolicyId?.name || 'Unknown'}
                      </td>
                      <td className="px-4 py-3 text-sm">
                        <div className="flex items-center gap-1">
                          <Clock className="h-4 w-4 text-muted-foreground" />
                          {formatDate(request.startDate)} - {formatDate(request.endDate)}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm">
                        {request.totalDays || Math.round(request.totalHours / 8)} day{(request.totalDays || Math.round(request.totalHours / 8)) !== 1 ? 's' : ''}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={getStatusVariant(request.status)}>
                          {request.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          {request.status === 'pending' && (
                            <>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => handleApprove(request._id)}
                                title="Approve"
                              >
                                <Check className="h-4 w-4 text-success" />
                              </Button>
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => {
                                  setSelectedRequest(request);
                                  setShowRejectModal(true);
                                }}
                                title="Reject"
                              >
                                <X className="h-4 w-4 text-danger" />
                              </Button>
                            </>
                          )}
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => navigate(`/hr/time-off/${request._id}`)}
                            title="View Details"
                          >
                            <Eye className="h-4 w-4" />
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

      {/* Reject Modal */}
      <Modal
        isOpen={showRejectModal}
        onClose={() => {
          setShowRejectModal(false);
          setSelectedRequest(null);
          setRejectReason('');
        }}
        title="Reject Time Off Request"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Are you sure you want to reject this time off request from{' '}
            <strong>{selectedRequest?.employeeId?.firstName} {selectedRequest?.employeeId?.lastName}</strong>?
          </p>
          <TextArea
            label="Reason for rejection"
            value={rejectReason}
            onChange={(e) => setRejectReason(e.target.value)}
            placeholder="Please provide a reason..."
            rows={3}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowRejectModal(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleReject}
              isLoading={rejectRequestMutation.isPending}
            >
              Reject Request
            </Button>
          </div>
        </div>
      </Modal>
    </ModulePage>
  );
}
