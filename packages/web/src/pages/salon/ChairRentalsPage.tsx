import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { format, parseISO } from 'date-fns';
import { type ColumnDef } from '@tanstack/react-table';
import {
  useChairRentals,
  useRentalSummary,
  useCreateChairRental,
  useActivateRental,
  useSuspendRental,
  useReinstateRental,
  useTerminateRental,
  useRecordRentalBilling,
  type ChairRental,
  type RentalStatus,
  type ChairRentalListParams,
  type CreateChairRentalInput,
  type BillingFrequency,
} from '../../services/salon.api';
import { useAssets } from '../../services/assets.api';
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
import { Armchair, CheckCircle, CurrencyDollar, Pause, Play, Plus, TrendUp, Users, XCircle } from '@phosphor-icons/react';

const STATUS_CONFIG: Record<RentalStatus, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' }> = {
  active: { label: 'Active', variant: 'success' },
  pending: { label: 'Pending', variant: 'warning' },
  suspended: { label: 'Suspended', variant: 'danger' },
  terminated: { label: 'Terminated', variant: 'default' },
};

const FREQUENCY_LABELS: Record<BillingFrequency, string> = {
  daily: 'Daily',
  weekly: 'Weekly',
  biweekly: 'Bi-weekly',
  monthly: 'Monthly',
};

const statusOptions = [
  { value: '', label: 'All Statuses' },
  { value: 'active', label: 'Active' },
  { value: 'pending', label: 'Pending' },
  { value: 'suspended', label: 'Suspended' },
  { value: 'terminated', label: 'Terminated' },
];

export default function ChairRentalsPage() {
  const [statusFilter, setStatusFilter] = useState<RentalStatus | ''>('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  const params: ChairRentalListParams = {
    status: statusFilter || undefined,
  };

  const { data: rentalsData, isLoading } = useChairRentals(params);
  const { data: summary } = useRentalSummary();
  const { data: assetsData } = useAssets({ status: 'available' });
  const { data: contactsData } = useContacts({ contactType: 'stylist' });
  const createMutation = useCreateChairRental();
  const activateMutation = useActivateRental();
  const suspendMutation = useSuspendRental();
  const reinstateMutation = useReinstateRental();
  const terminateMutation = useTerminateRental();
  const billMutation = useRecordRentalBilling();

  const rentals = rentalsData?.rentals || [];
  const chairs = assetsData?.assets || [];
  const stylists = contactsData?.contacts || [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateChairRentalInput>({
    defaultValues: {
      billingFrequency: 'weekly',
      autoBillEnabled: true,
    },
  });

  const onSubmit = async (data: CreateChairRentalInput) => {
    try {
      await createMutation.mutateAsync(data);
      toast.success('Rental agreement created');
      setIsCreateModalOpen(false);
      reset();
    } catch (error) {
      toast.error('Failed to create rental');
    }
  };

  const handleActivate = async (id: string) => {
    try {
      await activateMutation.mutateAsync(id);
      toast.success('Rental activated');
    } catch (error) {
      toast.error('Failed to activate rental');
    }
  };

  const handleSuspend = async (id: string) => {
    try {
      await suspendMutation.mutateAsync({ id, reason: 'Suspended by admin' });
      toast.success('Rental suspended');
    } catch (error) {
      toast.error('Failed to suspend rental');
    }
  };

  const handleReinstate = async (id: string) => {
    try {
      await reinstateMutation.mutateAsync(id);
      toast.success('Rental reinstated');
    } catch (error) {
      toast.error('Failed to reinstate rental');
    }
  };

  const handleTerminate = async (id: string) => {
    try {
      await terminateMutation.mutateAsync({ id, reason: 'Terminated by admin' });
      toast.success('Rental terminated');
    } catch (error) {
      toast.error('Failed to terminate rental');
    }
  };

  const handleBill = async (id: string) => {
    try {
      await billMutation.mutateAsync(id);
      toast.success('Billing recorded');
    } catch (error) {
      toast.error('Failed to record billing');
    }
  };

  const getTenantName = (rental: ChairRental) => {
    if (typeof rental.tenantId === 'object' && rental.tenantId?.attributes) {
      const { firstName, lastName } = rental.tenantId.attributes;
      return `${firstName || ''} ${lastName || ''}`.trim() || 'Unknown';
    }
    return rental.tenantName || 'Unknown';
  };

  const getChairName = (rental: ChairRental) => {
    if (typeof rental.assetId === 'object' && rental.assetId?.name) {
      return rental.assetId.name;
    }
    return rental.assetName || 'Unknown Chair';
  };

  const columns: ColumnDef<ChairRental>[] = [
    {
      accessorKey: 'assetId',
      header: 'Chair/Booth',
      cell: ({ row }) => (
        <span className="font-semibold text-gray-900">{getChairName(row.original)}</span>
      ),
    },
    {
      accessorKey: 'tenantId',
      header: 'Tenant',
      cell: ({ row }) => getTenantName(row.original),
    },
    {
      accessorKey: 'rentalRate',
      header: 'Rate',
      cell: ({ row }) => (
        <div>
          <span className="font-semibold">{formatCurrency(row.original.rentalRate)}</span>
          <span className="text-sm text-gray-500">/{FREQUENCY_LABELS[row.original.billingFrequency].toLowerCase()}</span>
        </div>
      ),
    },
    {
      accessorKey: 'startDate',
      header: 'Start Date',
      cell: ({ row }) => {
        const date = typeof row.original.startDate === 'string'
          ? parseISO(row.original.startDate)
          : row.original.startDate;
        return format(date, 'MMM d, yyyy');
      },
    },
    {
      accessorKey: 'nextBillingDate',
      header: 'Next Billing',
      cell: ({ row }) => {
        if (!row.original.nextBillingDate) return '-';
        const date = typeof row.original.nextBillingDate === 'string'
          ? parseISO(row.original.nextBillingDate)
          : row.original.nextBillingDate;
        return format(date, 'MMM d, yyyy');
      },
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
        const rental = row.original;
        const actions = [];

        if (rental.status === 'pending') {
          actions.push({
            label: 'Activate',
            icon: <CheckCircle className="h-4 w-4" />,
            onClick: () => handleActivate(rental._id),
          });
        }

        if (rental.status === 'active') {
          actions.push({
            label: 'Record Billing',
            icon: <CurrencyDollar className="h-4 w-4" />,
            onClick: () => handleBill(rental._id),
          });
          actions.push({
            label: 'Suspend',
            icon: <Pause className="h-4 w-4" />,
            onClick: () => handleSuspend(rental._id),
          });
        }

        if (rental.status === 'suspended') {
          actions.push({
            label: 'Reinstate',
            icon: <Play className="h-4 w-4" />,
            onClick: () => handleReinstate(rental._id),
          });
        }

        if (rental.status !== 'terminated') {
          actions.push({
            label: 'Terminate',
            icon: <XCircle className="h-4 w-4" />,
            onClick: () => handleTerminate(rental._id),
            variant: 'danger' as const,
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
          <h1 className="text-3xl font-bold text-gray-900">Chair Rentals</h1>
          <p className="mt-1 text-sm text-gray-500">Manage chair and booth rental agreements</p>
        </div>
        <Button onClick={() => setIsCreateModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
          New Rental Agreement
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <Armchair className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Active Rentals</p>
                <p className="text-2xl font-bold text-gray-900">{summary?.activeRentals || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary-100 rounded-lg">
                <CurrencyDollar className="h-5 w-5 text-primary-500" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Monthly Revenue</p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrency(summary?.monthlyRevenue || 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <TrendUp className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Occupancy Rate</p>
                <p className="text-2xl font-bold text-gray-900">
                  {Math.round(summary?.occupancyRate || 0)}%
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-yellow-100 rounded-lg">
                <Users className="h-5 w-5 text-yellow-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Pending Agreements</p>
                <p className="text-2xl font-bold text-gray-900">{summary?.pendingRentals || 0}</p>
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
            onChange={(e) => setStatusFilter(e.target.value as RentalStatus | '')}
            className="w-40"
          />
        </div>
      </div>

      {/* Table */}
      <DataTable
        data={rentals}
        columns={columns}
        isLoading={isLoading}
        emptyMessage="No rental agreements found"
      />

      {/* Create Rental Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="New Rental Agreement"
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Chair/Booth *</label>
              <select
                {...register('assetId', { required: 'Please select a chair' })}
                className="w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
              >
                <option value="">Select a chair...</option>
                {chairs.map((chair) => (
                  <option key={chair._id} value={chair._id}>
                    {chair.name}
                  </option>
                ))}
              </select>
              {errors.assetId && <p className="text-sm text-red-500 mt-1">{errors.assetId.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Stylist/Tenant *</label>
              <select
                {...register('tenantId', { required: 'Please select a tenant' })}
                className="w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
              >
                <option value="">Select a stylist...</option>
                {stylists.map((s) => (
                  <option key={s._id} value={s._id}>
                    {`${s.attributes?.firstName || ''} ${s.attributes?.lastName || ''}`.trim() || 'Unknown'}
                  </option>
                ))}
              </select>
              {errors.tenantId && <p className="text-sm text-red-500 mt-1">{errors.tenantId.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Rental Rate *</label>
              <Input
                type="number"
                step="0.01"
                {...register('rentalRate', { required: true, valueAsNumber: true })}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Billing Frequency *</label>
              <select
                {...register('billingFrequency', { required: true })}
                className="w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
              >
                <option value="daily">Daily</option>
                <option value="weekly">Weekly</option>
                <option value="biweekly">Bi-weekly</option>
                <option value="monthly">Monthly</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Start Date *</label>
              <Input
                type="date"
                {...register('startDate', { required: true })}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">End Date</label>
              <Input
                type="date"
                {...register('endDate')}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Deposit Amount</label>
              <Input
                type="number"
                step="0.01"
                {...register('depositAmount', { valueAsNumber: true })}
              />
            </div>

            <div className="flex items-center">
              <label className="flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  {...register('autoBillEnabled')}
                  className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                />
                <span className="text-sm text-gray-700">Enable auto-billing</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createMutation.isPending}>
              Create Agreement
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
