import { useState } from 'react';
import {
  useServiceProviders,
  useServices,
  useCreateServiceProvider,
  useUpdateServiceProvider,
  useDeleteServiceProvider,
  useUpdateProviderSchedule,
  type ServiceProvider,
  type ProviderDaySchedule,
} from '../../services/appointments.api';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Dropdown } from '../../components/ui/Dropdown';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Modal } from '../../components/ui/Modal';
import { toast } from '../../stores/notificationStore';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderAction } from '../../components/page-sections';
import {
  Calendar,
  Clock,
  DotsThreeVertical,
  Pencil,
  Plus,
  Trash,
  User,
} from '@phosphor-icons/react';

const DAYS_OF_WEEK = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const DAY_KEYS = ['0', '1', '2', '3', '4', '5', '6'];

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  active: { bg: 'bg-green-500/20', text: 'text-green-600 dark:text-green-400' },
  inactive: { bg: 'bg-secondary', text: 'text-muted-foreground' },
  on_leave: { bg: 'bg-yellow-500/20', text: 'text-yellow-600 dark:text-yellow-400' },
};

const DEFAULT_SCHEDULE: Record<string, ProviderDaySchedule> = {
  '0': { enabled: false, shifts: [] },
  '1': { enabled: true, shifts: [{ start: '09:00', end: '17:00' }] },
  '2': { enabled: true, shifts: [{ start: '09:00', end: '17:00' }] },
  '3': { enabled: true, shifts: [{ start: '09:00', end: '17:00' }] },
  '4': { enabled: true, shifts: [{ start: '09:00', end: '17:00' }] },
  '5': { enabled: true, shifts: [{ start: '09:00', end: '17:00' }] },
  '6': { enabled: false, shifts: [] },
};

export default function ProvidersPage() {
  const [isProviderModalOpen, setIsProviderModalOpen] = useState(false);
  const [isScheduleModalOpen, setIsScheduleModalOpen] = useState(false);
  const [editingProvider, setEditingProvider] = useState<ServiceProvider | null>(null);
  const [deleteProvider, setDeleteProvider] = useState<ServiceProvider | null>(null);

  const { data: providers = [], isLoading } = useServiceProviders();
  const { data: services = [] } = useServices();

  const createMutation = useCreateServiceProvider();
  const updateMutation = useUpdateServiceProvider();
  const deleteMutation = useDeleteServiceProvider();
  const updateScheduleMutation = useUpdateProviderSchedule();

  // Provider form state
  const [providerForm, setProviderForm] = useState({
    displayName: '',
    title: '',
    bio: '',
    status: 'active' as ServiceProvider['status'],
    serviceIds: [] as string[],
    acceptsNewClients: true,
    allowOnlineBooking: true,
  });

  // Schedule form state
  const [scheduleForm, setScheduleForm] = useState<Record<string, ProviderDaySchedule>>(DEFAULT_SCHEDULE);

  const handleOpenProviderModal = (provider?: ServiceProvider) => {
    if (provider) {
      setEditingProvider(provider);
      setProviderForm({
        displayName: provider.displayName,
        title: provider.title || '',
        bio: provider.bio || '',
        status: provider.status,
        serviceIds: provider.serviceIds,
        acceptsNewClients: provider.acceptsNewClients,
        allowOnlineBooking: provider.allowOnlineBooking,
      });
    } else {
      setEditingProvider(null);
      setProviderForm({
        displayName: '',
        title: '',
        bio: '',
        status: 'active',
        serviceIds: [],
        acceptsNewClients: true,
        allowOnlineBooking: true,
      });
    }
    setIsProviderModalOpen(true);
  };

  const handleOpenScheduleModal = (provider: ServiceProvider) => {
    setEditingProvider(provider);
    setScheduleForm(provider.defaultSchedule || DEFAULT_SCHEDULE);
    setIsScheduleModalOpen(true);
  };

  const handleSaveProvider = async () => {
    try {
      if (editingProvider) {
        await updateMutation.mutateAsync({ id: editingProvider._id, ...providerForm });
        toast.success('Provider updated');
      } else {
        await createMutation.mutateAsync(providerForm);
        toast.success('Provider created');
      }
      setIsProviderModalOpen(false);
    } catch {
      toast.error('Failed to save provider');
    }
  };

  const handleSaveSchedule = async () => {
    if (!editingProvider) return;
    try {
      await updateScheduleMutation.mutateAsync({ id: editingProvider._id, schedule: scheduleForm });
      toast.success('Schedule updated');
      setIsScheduleModalOpen(false);
    } catch {
      toast.error('Failed to update schedule');
    }
  };

  const handleDeleteProvider = async () => {
    if (!deleteProvider) return;
    try {
      await deleteMutation.mutateAsync(deleteProvider._id);
      toast.success('Provider deleted');
      setDeleteProvider(null);
    } catch {
      toast.error('Failed to delete provider');
    }
  };

  const toggleDayEnabled = (dayKey: string) => {
    setScheduleForm((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        enabled: !prev[dayKey].enabled,
        shifts: !prev[dayKey].enabled ? [{ start: '09:00', end: '17:00' }] : [],
      },
    }));
  };

  const updateShiftTime = (dayKey: string, field: 'start' | 'end', value: string) => {
    setScheduleForm((prev) => ({
      ...prev,
      [dayKey]: {
        ...prev[dayKey],
        shifts: prev[dayKey].shifts.length > 0
          ? [{ ...prev[dayKey].shifts[0], [field]: value }]
          : [{ start: '09:00', end: '17:00', [field]: value }],
      },
    }));
  };

  const toggleServiceSelection = (serviceId: string) => {
    setProviderForm((prev) => ({
      ...prev,
      serviceIds: prev.serviceIds.includes(serviceId)
        ? prev.serviceIds.filter((id) => id !== serviceId)
        : [...prev.serviceIds, serviceId],
    }));
  };

  const getWorkingDays = (provider: ServiceProvider) => {
    const schedule = provider.defaultSchedule || {};
    return DAY_KEYS.filter((key) => schedule[key]?.enabled).map((key) => DAYS_OF_WEEK[parseInt(key)].slice(0, 3)).join(', ');
  };

  return (
    <>
      <ModulePage
        title="Service Providers"
        backLink={{ to: '/appointments', label: 'Appointments' }}
        actions={<PageHeaderAction onClick={() => handleOpenProviderModal()} icon={Plus}>Add Provider</PageHeaderAction>}
      >
        <div className="flex-1 overflow-auto p-6">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary/50 border-t-white" />
            </div>
          ) : providers.length === 0 ? (
            <div className="text-center py-12">
              <User className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-2">No providers yet</h3>
              <p className="text-muted-foreground mb-4">Add team members who will provide services</p>
              <Button onClick={() => handleOpenProviderModal()} leftIcon={<Plus className="h-4 w-4" />}>
                Add Provider
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {providers.map((provider) => {
                const statusColor = STATUS_COLORS[provider.status] || STATUS_COLORS.active;

                return (
                  <div
                    key={provider._id}
                    className="bg-card border border-border rounded-lg p-4 hover:border-primary/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-3 mb-3">
                      <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center text-primary font-medium">
                          {provider.displayName.charAt(0).toUpperCase()}
                        </div>
                        <div>
                          <h3 className="font-medium text-foreground">{provider.displayName}</h3>
                          {provider.title && <p className="text-sm text-muted-foreground">{provider.title}</p>}
                        </div>
                      </div>
                      <Dropdown
                        trigger={
                          <button className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded transition-colors">
                            <DotsThreeVertical className="h-4 w-4" />
                          </button>
                        }
                        items={[
                          {
                            label: 'Edit',
                            icon: <Pencil className="h-4 w-4" />,
                            onClick: () => handleOpenProviderModal(provider),
                          },
                          {
                            label: 'Edit Schedule',
                            icon: <Calendar className="h-4 w-4" />,
                            onClick: () => handleOpenScheduleModal(provider),
                          },
                          {
                            label: 'Delete',
                            icon: <Trash className="h-4 w-4" />,
                            onClick: () => setDeleteProvider(provider),
                            variant: 'danger',
                          },
                        ]}
                      />
                    </div>

                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      <Badge className={`${statusColor.bg} ${statusColor.text}`}>
                        {provider.status.replace('_', ' ')}
                      </Badge>
                      {provider.allowOnlineBooking && (
                        <Badge variant="info" className="text-xs">Online Booking</Badge>
                      )}
                      {provider.acceptsNewClients && (
                        <Badge variant="success" className="text-xs">New Clients</Badge>
                      )}
                    </div>

                    <div className="text-sm text-muted-foreground space-y-1">
                      <div className="flex items-center gap-2">
                        <Clock className="h-3.5 w-3.5" />
                        <span>{getWorkingDays(provider) || 'No schedule set'}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <User className="h-3.5 w-3.5" />
                        <span>{provider.serviceIds.length} services</span>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </ModulePage>

      {/* Provider Modal */}
      <Modal
        isOpen={isProviderModalOpen}
        onClose={() => setIsProviderModalOpen(false)}
        title={editingProvider ? 'Edit Provider' : 'Add Provider'}
        size="lg"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Display Name</label>
              <input
                type="text"
                value={providerForm.displayName}
                onChange={(e) => setProviderForm({ ...providerForm, displayName: e.target.value })}
                className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                placeholder="John Smith"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Title</label>
              <input
                type="text"
                value={providerForm.title}
                onChange={(e) => setProviderForm({ ...providerForm, title: e.target.value })}
                className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                placeholder="Senior Stylist"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Bio</label>
            <textarea
              value={providerForm.bio}
              onChange={(e) => setProviderForm({ ...providerForm, bio: e.target.value })}
              className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary resize-none"
              rows={2}
              placeholder="Brief description..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Status</label>
            <select
              value={providerForm.status}
              onChange={(e) => setProviderForm({ ...providerForm, status: e.target.value as ServiceProvider['status'] })}
              className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
            >
              <option value="active">Active</option>
              <option value="inactive">Inactive</option>
              <option value="on_leave">On Leave</option>
            </select>
          </div>

          {services.length > 0 && (
            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Services</label>
              <div className="grid grid-cols-2 gap-2 max-h-40 overflow-y-auto">
                {services.map((service) => (
                  <label key={service._id} className="flex items-center gap-2 cursor-pointer p-2 rounded hover:bg-accent">
                    <input
                      type="checkbox"
                      checked={providerForm.serviceIds.includes(service._id)}
                      onChange={() => toggleServiceSelection(service._id)}
                      className="w-4 h-4 rounded border-border bg-card text-primary focus:ring-primary"
                    />
                    <span className="text-sm text-foreground">{service.name}</span>
                  </label>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-center gap-6">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={providerForm.acceptsNewClients}
                onChange={(e) => setProviderForm({ ...providerForm, acceptsNewClients: e.target.checked })}
                className="w-4 h-4 rounded border-border bg-card text-primary focus:ring-primary"
              />
              <span className="text-sm text-foreground">Accepts new clients</span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={providerForm.allowOnlineBooking}
                onChange={(e) => setProviderForm({ ...providerForm, allowOnlineBooking: e.target.checked })}
                className="w-4 h-4 rounded border-border bg-card text-primary focus:ring-primary"
              />
              <span className="text-sm text-foreground">Allow online booking</span>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setIsProviderModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveProvider}
              disabled={!providerForm.displayName || createMutation.isPending || updateMutation.isPending}
            >
              {editingProvider ? 'Save Changes' : 'Add Provider'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Schedule Modal */}
      <Modal
        isOpen={isScheduleModalOpen}
        onClose={() => setIsScheduleModalOpen(false)}
        title={`Schedule for ${editingProvider?.displayName}`}
        size="lg"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">Set the default working hours for each day of the week.</p>

          <div className="space-y-2">
            {DAY_KEYS.map((dayKey) => {
              const daySchedule = scheduleForm[dayKey] || { enabled: false, shifts: [] };
              const dayName = DAYS_OF_WEEK[parseInt(dayKey)];

              return (
                <div
                  key={dayKey}
                  className={`flex items-center gap-4 p-3 rounded-lg border ${
                    daySchedule.enabled ? 'border-primary/50 bg-card' : 'border-border bg-card/50'
                  }`}
                >
                  <label className="flex items-center gap-2 cursor-pointer w-28">
                    <input
                      type="checkbox"
                      checked={daySchedule.enabled}
                      onChange={() => toggleDayEnabled(dayKey)}
                      className="w-4 h-4 rounded border-border bg-card text-primary focus:ring-primary"
                    />
                    <span className={`text-sm ${daySchedule.enabled ? 'text-foreground' : 'text-muted-foreground'}`}>
                      {dayName}
                    </span>
                  </label>

                  {daySchedule.enabled && daySchedule.shifts.length > 0 && (
                    <div className="flex items-center gap-2">
                      <input
                        type="time"
                        value={daySchedule.shifts[0].start}
                        onChange={(e) => updateShiftTime(dayKey, 'start', e.target.value)}
                        className="px-2 py-1 bg-card border border-border rounded text-sm text-foreground focus:outline-none focus:border-primary"
                      />
                      <span className="text-muted-foreground">to</span>
                      <input
                        type="time"
                        value={daySchedule.shifts[0].end}
                        onChange={(e) => updateShiftTime(dayKey, 'end', e.target.value)}
                        className="px-2 py-1 bg-card border border-border rounded text-sm text-foreground focus:outline-none focus:border-primary"
                      />
                    </div>
                  )}

                  {!daySchedule.enabled && (
                    <span className="text-sm text-muted-foreground italic">Not working</span>
                  )}
                </div>
              );
            })}
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setIsScheduleModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={handleSaveSchedule} disabled={updateScheduleMutation.isPending}>
              Save Schedule
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteProvider}
        onClose={() => setDeleteProvider(null)}
        onConfirm={handleDeleteProvider}
        title="Delete Provider"
        message={`Delete "${deleteProvider?.displayName}"? This cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </>
  );
}
