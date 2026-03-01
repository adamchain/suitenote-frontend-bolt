import { useState } from 'react';
import { format, parseISO, startOfMonth, endOfMonth, subMonths } from 'date-fns';
import { type ColumnDef } from '@tanstack/react-table';
import {
  usePayouts,
  useGeneratePayout,
  useApprovePayout,
  useProcessPayout,
  useCompletePayout,
  useCancelPayout,
  type Payout,
  type PayoutStatus,
  type PayoutListParams,
} from '../../services/salon.api';
import { useContacts } from '../../services/contacts.api';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Card, CardContent } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { Select, Input } from '../../components/ui/Form';
import { Badge } from '../../components/ui/Badge';
import { Dropdown } from '../../components/ui/Dropdown';
import { formatCurrency } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { CheckCircle, Clock, CurrencyDollar, Play, Plus, WarningCircle, XCircle } from '@phosphor-icons/react';

const STATUS_CONFIG: Record<PayoutStatus, { label: string; color: string; variant: 'default' | 'success' | 'warning' | 'danger' }> = {
  pending: { label: 'Pending', color: 'bg-yellow-100 text-yellow-800', variant: 'warning' },
  approved: { label: 'Approved', color: 'bg-primary-100 text-blue-800', variant: 'default' },
  processing: { label: 'Processing', color: 'bg-purple-100 text-purple-800', variant: 'default' },
  completed: { label: 'Completed', color: 'bg-green-100 text-green-800', variant: 'success' },
  failed: { label: 'Failed', color: 'bg-red-100 text-red-800', variant: 'danger' },
  cancelled: { label: 'Cancelled', color: 'bg-gray-100 text-gray-800', variant: 'default' },
};

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'pending', label: 'Pending' },
  { value: 'approved', label: 'Approved' },
  { value: 'processing', label: 'Processing' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'Failed' },
  { value: 'cancelled', label: 'Cancelled' },
];

export default function PayoutsPage() {
  const [statusFilter, setStatusFilter] = useState<PayoutStatus | ''>('');
  const [isGenerateModalOpen, setIsGenerateModalOpen] = useState(false);
  const [selectedProviderId, setSelectedProviderId] = useState('');
  const [periodStart, setPeriodStart] = useState(format(startOfMonth(subMonths(new Date(), 1)), 'yyyy-MM-dd'));
  const [periodEnd, setPeriodEnd] = useState(format(endOfMonth(subMonths(new Date(), 1)), 'yyyy-MM-dd'));

  const params: PayoutListParams = {
    status: statusFilter || undefined,
  };

  const { data: payoutsData, isLoading } = usePayouts(params);
  const { data: contactsData } = useContacts({ contactType: 'stylist' });
  const generateMutation = useGeneratePayout();
  const approveMutation = useApprovePayout();
  const processMutation = useProcessPayout();
  const completeMutation = useCompletePayout();
  const cancelMutation = useCancelPayout();

  const payouts = payoutsData?.payouts || [];
  const stylists = contactsData?.contacts || [];

  const handleGenerate = async () => {
    if (!selectedProviderId) {
      toast.error('Please select a stylist');
      return;
    }
    try {
      await generateMutation.mutateAsync({
        recipientId: selectedProviderId,
        periodStart,
        periodEnd,
      });
      toast.success('Payout generated successfully');
      setIsGenerateModalOpen(false);
      setSelectedProviderId('');
    } catch (error) {
      toast.error('Failed to generate payout');
    }
  };

  const handleApprove = async (id: string) => {
    try {
      await approveMutation.mutateAsync(id);
      toast.success('Payout approved');
    } catch (error) {
      toast.error('Failed to approve payout');
    }
  };

  const handleProcess = async (id: string) => {
    try {
      await processMutation.mutateAsync({ id });
      toast.success('Payout processing started');
    } catch (error) {
      toast.error('Failed to process payout');
    }
  };

  const handleComplete = async (id: string) => {
    try {
      await completeMutation.mutateAsync(id);
      toast.success('Payout completed');
    } catch (error) {
      toast.error('Failed to complete payout');
    }
  };

  const handleCancel = async (id: string) => {
    try {
      await cancelMutation.mutateAsync({ id, reason: 'Cancelled by admin' });
      toast.success('Payout cancelled');
    } catch (error) {
      toast.error('Failed to cancel payout');
    }
  };

  const getRecipientName = (payout: Payout) => {
    if (typeof payout.recipientId === 'object' && payout.recipientId?.attributes) {
      const { firstName, lastName } = payout.recipientId.attributes;
      return `${firstName || ''} ${lastName || ''}`.trim() || 'Unknown';
    }
    return 'Unknown';
  };

  // Calculate summary stats
  const pendingTotal = payouts.filter(p => p.status === 'pending').reduce((sum, p) => sum + p.netAmount, 0);
  const completedThisMonth = payouts.filter(p => p.status === 'completed').reduce((sum, p) => sum + p.netAmount, 0);

  const columns: ColumnDef<Payout>[] = [
    {
      accessorKey: 'recipientId',
      header: 'Stylist',
      cell: ({ row }) => (
        <span className="font-semibold text-gray-900">{getRecipientName(row.original)}</span>
      ),
    },
    {
      accessorKey: 'periodStart',
      header: 'Period',
      cell: ({ row }) => {
        const start = typeof row.original.periodStart === 'string'
          ? parseISO(row.original.periodStart)
          : row.original.periodStart;
        const end = typeof row.original.periodEnd === 'string'
          ? parseISO(row.original.periodEnd)
          : row.original.periodEnd;
        return (
          <span className="text-sm text-gray-600">
            {format(start, 'MMM d')} - {format(end, 'MMM d, yyyy')}
          </span>
        );
      },
    },
    {
      accessorKey: 'grossEarnings',
      header: 'Gross',
      cell: ({ row }) => formatCurrency(row.original.grossEarnings),
    },
    {
      accessorKey: 'commissionAmount',
      header: 'Commission',
      cell: ({ row }) => (
        <span className="text-red-600">-{formatCurrency(row.original.commissionAmount)}</span>
      ),
    },
    {
      accessorKey: 'netAmount',
      header: 'Net Payout',
      cell: ({ row }) => (
        <span className="font-semibold text-green-600">{formatCurrency(row.original.netAmount)}</span>
      ),
    },
    {
      accessorKey: 'status',
      header: 'Status',
      cell: ({ row }) => {
        const config = STATUS_CONFIG[row.original.status];
        return <Badge variant={config.variant}>{config.label}</Badge>;
      },
    },
    {
      id: 'actions',
      cell: ({ row }) => {
        const payout = row.original;
        const actions = [];

        if (payout.status === 'pending') {
          actions.push({
            label: 'Approve',
            icon: <CheckCircle className="h-4 w-4" />,
            onClick: () => handleApprove(payout._id),
          });
          actions.push({
            label: 'Cancel',
            icon: <XCircle className="h-4 w-4" />,
            onClick: () => handleCancel(payout._id),
            variant: 'danger' as const,
          });
        }

        if (payout.status === 'approved') {
          actions.push({
            label: 'Start Processing',
            icon: <Play className="h-4 w-4" />,
            onClick: () => handleProcess(payout._id),
          });
        }

        if (payout.status === 'processing') {
          actions.push({
            label: 'Mark Complete',
            icon: <CheckCircle className="h-4 w-4" />,
            onClick: () => handleComplete(payout._id),
          });
        }

        if (actions.length === 0) return null;
        return <Dropdown items={actions} />;
      },
    },
  ];

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Payouts</h1>
          <p className="mt-1 text-sm text-gray-500">Manage stylist payouts and disbursements</p>
        </div>
        <Button onClick={() => setIsGenerateModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
          Generate Payout
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Clock className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Pending Payouts</p>
                <p className="text-2xl font-bold text-gray-900">{formatCurrency(pendingTotal)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <CurrencyDollar className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Completed This Period</p>
                <p className="text-2xl font-bold text-gray-900">{formatCurrency(completedThisMonth)}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary-100 rounded-lg">
                <WarningCircle className="h-5 w-5 text-primary-500" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Payouts</p>
                <p className="text-2xl font-bold text-gray-900">{payouts.length}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-300 p-4 mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <Select
            options={statusOptions}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as PayoutStatus | '')}
            className="w-40"
          />
        </div>
      </div>

      {/* Table */}
      <DataTable
        data={payouts}
        columns={columns}
        isLoading={isLoading}
        emptyMessage="No payouts found"
      />

      {/* Generate Payout Modal */}
      <Modal
        isOpen={isGenerateModalOpen}
        onClose={() => setIsGenerateModalOpen(false)}
        title="Generate Payout"
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Stylist</label>
            <Select
              options={[
                { value: '', label: 'Select a stylist...' },
                ...stylists.map((s) => ({
                  value: s._id,
                  label: `${s.attributes?.firstName || ''} ${s.attributes?.lastName || ''}`.trim() || 'Unknown',
                })),
              ]}
              value={selectedProviderId}
              onChange={(e) => setSelectedProviderId(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Period Start</label>
              <Input
                type="date"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Period End</label>
              <Input
                type="date"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setIsGenerateModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleGenerate} isLoading={generateMutation.isPending}>
              Generate Payout
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
