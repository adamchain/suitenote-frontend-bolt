import { useState, useMemo } from 'react';
import { format, parseISO, startOfDay, endOfDay, startOfWeek, endOfWeek, addDays, isToday } from 'date-fns';
import {
  useAppointments,
  useConfirmAppointment,
  useCancelAppointment,
  useCheckInAppointment,
  useCompleteAppointment,
  useMarkNoShow,
  type Appointment,
  type AppointmentListParams,
} from '../../services/appointments.api';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Dropdown } from '../../components/ui/Dropdown';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { FilterBar } from '../../components/ui/FilterBar';
import { CreateAppointmentModal } from '../../components/appointments';
import { toast } from '../../stores/notificationStore';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderTabs, PageHeaderTab, PageHeaderAction } from '../../components/page-sections';
import {
  CalendarCheck,
  CaretLeft,
  CaretRight,
  Check,
  Clock,
  DotsThreeVertical,
  Gear,
  Phone,
  Plus,
  Prohibit,
  User,
  X,
} from '@phosphor-icons/react';

type ViewMode = 'list' | 'calendar';
type StatusFilter = 'all' | 'requested' | 'confirmed' | 'today' | 'upcoming' | 'completed' | 'cancelled';

const STATUS_COLORS: Record<string, { bg: string; text: string }> = {
  requested: { bg: 'bg-yellow-500/20', text: 'text-yellow-600 dark:text-yellow-400' },
  confirmed: { bg: 'bg-blue-500/20', text: 'text-blue-600 dark:text-blue-400' },
  checked_in: { bg: 'bg-purple-500/20', text: 'text-purple-600 dark:text-purple-400' },
  in_progress: { bg: 'bg-indigo-500/20', text: 'text-indigo-600 dark:text-indigo-400' },
  completed: { bg: 'bg-green-500/20', text: 'text-green-600 dark:text-green-400' },
  cancelled: { bg: 'bg-red-500/20', text: 'text-red-600 dark:text-red-400' },
  no_show: { bg: 'bg-secondary', text: 'text-muted-foreground' },
};

const STATUS_LABELS: Record<string, string> = {
  requested: 'Requested',
  confirmed: 'Confirmed',
  checked_in: 'Checked In',
  in_progress: 'In Progress',
  completed: 'Completed',
  cancelled: 'Cancelled',
  no_show: 'No Show',
};

// Helper to get contact from populated field
const getContact = (apt: Appointment) => {
  if (typeof apt.contactId === 'object' && apt.contactId !== null) {
    return apt.contactId;
  }
  return null;
};

// Helper to get provider from populated field
const getProvider = (apt: Appointment) => {
  if (typeof apt.primaryProviderId === 'object' && apt.primaryProviderId !== null) {
    return apt.primaryProviderId;
  }
  return null;
};

export default function AppointmentsPage() {
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [currentWeekStart, setCurrentWeekStart] = useState(startOfWeek(new Date()));
  const [selectedAppointment, setSelectedAppointment] = useState<Appointment | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);

  // Build query params based on filters
  const queryParams = useMemo((): AppointmentListParams => {
    const params: AppointmentListParams = {
      limit: 50,
      search: searchQuery || undefined,
    };

    if (statusFilter === 'today') {
      params.startDate = format(startOfDay(new Date()), 'yyyy-MM-dd');
      params.endDate = format(endOfDay(new Date()), 'yyyy-MM-dd');
    } else if (statusFilter === 'upcoming') {
      params.startDate = format(new Date(), 'yyyy-MM-dd');
      params.status = 'confirmed';
    } else if (statusFilter !== 'all') {
      params.status = statusFilter;
    }

    if (viewMode === 'calendar') {
      params.startDate = format(currentWeekStart, 'yyyy-MM-dd');
      params.endDate = format(endOfWeek(currentWeekStart), 'yyyy-MM-dd');
    }

    return params;
  }, [statusFilter, searchQuery, viewMode, currentWeekStart]);

  const { data, isLoading, error } = useAppointments(queryParams);
  const confirmMutation = useConfirmAppointment();
  const cancelMutation = useCancelAppointment();
  const checkInMutation = useCheckInAppointment();
  const completeMutation = useCompleteAppointment();
  const noShowMutation = useMarkNoShow();

  const appointments = data?.appointments || [];

  // Group appointments by date for calendar view
  const appointmentsByDate = useMemo(() => {
    const grouped: Record<string, Appointment[]> = {};
    appointments.forEach((apt) => {
      const dateKey = format(parseISO(apt.scheduledStart), 'yyyy-MM-dd');
      if (!grouped[dateKey]) grouped[dateKey] = [];
      grouped[dateKey].push(apt);
    });
    // Sort each day's appointments by time
    Object.values(grouped).forEach((dayApts) => {
      dayApts.sort((a, b) => new Date(a.scheduledStart).getTime() - new Date(b.scheduledStart).getTime());
    });
    return grouped;
  }, [appointments]);

  // Week days for calendar view
  const weekDays = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => addDays(currentWeekStart, i));
  }, [currentWeekStart]);

  const handleConfirm = async (apt: Appointment) => {
    try {
      await confirmMutation.mutateAsync(apt._id);
      toast.success('Appointment confirmed');
    } catch {
      toast.error('Failed to confirm appointment');
    }
  };

  const handleCancel = async () => {
    if (!selectedAppointment) return;
    try {
      await cancelMutation.mutateAsync({ id: selectedAppointment._id, reason: cancelReason });
      toast.success('Appointment cancelled');
      setCancelDialogOpen(false);
      setSelectedAppointment(null);
      setCancelReason('');
    } catch {
      toast.error('Failed to cancel appointment');
    }
  };

  const handleCheckIn = async (apt: Appointment) => {
    try {
      await checkInMutation.mutateAsync(apt._id);
      toast.success('Client checked in');
    } catch {
      toast.error('Failed to check in');
    }
  };

  const handleComplete = async (apt: Appointment) => {
    try {
      await completeMutation.mutateAsync(apt._id);
      toast.success('Appointment completed');
    } catch {
      toast.error('Failed to complete appointment');
    }
  };

  const handleNoShow = async (apt: Appointment) => {
    try {
      await noShowMutation.mutateAsync(apt._id);
      toast.success('Marked as no-show');
    } catch {
      toast.error('Failed to mark as no-show');
    }
  };

  const getAppointmentActions = (apt: Appointment) => {
    const actions = [];

    if (apt.status === 'requested') {
      actions.push({
        label: 'Confirm',
        icon: <Check className="h-4 w-4" />,
        onClick: () => handleConfirm(apt),
      });
    }

    if (apt.status === 'confirmed') {
      actions.push({
        label: 'Check In',
        icon: <User className="h-4 w-4" />,
        onClick: () => handleCheckIn(apt),
      });
    }

    if (apt.status === 'checked_in' || apt.status === 'in_progress') {
      actions.push({
        label: 'Complete',
        icon: <Check className="h-4 w-4" />,
        onClick: () => handleComplete(apt),
      });
    }

    if (['requested', 'confirmed'].includes(apt.status)) {
      actions.push({
        label: 'Cancel',
        icon: <X className="h-4 w-4" />,
        onClick: () => {
          setSelectedAppointment(apt);
          setCancelDialogOpen(true);
        },
        variant: 'danger' as const,
      });
    }

    if (apt.status === 'confirmed') {
      actions.push({
        label: 'No Show',
        icon: <Prohibit className="h-4 w-4" />,
        onClick: () => handleNoShow(apt),
        variant: 'danger' as const,
      });
    }

    return actions;
  };

  const renderAppointmentCard = (apt: Appointment) => {
    const statusColor = STATUS_COLORS[apt.status] || STATUS_COLORS.confirmed;
    const contact = getContact(apt);
    const provider = getProvider(apt);
    const contactName = contact
      ? `${contact.attributes.firstName || ''} ${contact.attributes.lastName || ''}`.trim() || 'Unknown'
      : 'Unknown';

    return (
      <div
        key={apt._id}
        className="bg-card border border-border rounded-lg p-4 hover:border-primary/50 transition-colors"
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-1">
              <span className="font-medium text-foreground truncate">{contactName}</span>
              <Badge className={`${statusColor.bg} ${statusColor.text}`}>
                {STATUS_LABELS[apt.status]}
              </Badge>
            </div>
            <div className="flex items-center gap-4 text-sm text-muted-foreground mb-2">
              <span className="flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" />
                {format(parseISO(apt.scheduledStart), 'MMM d, h:mm a')} - {format(parseISO(apt.scheduledEnd), 'h:mm a')}
              </span>
              {provider && (
                <span className="flex items-center gap-1">
                  <User className="h-3.5 w-3.5" />
                  {provider.displayName}
                </span>
              )}
            </div>
            <div className="text-sm text-muted-foreground">
              {apt.services.map((s) => s.serviceName).join(', ')}
            </div>
            <div className="text-xs text-muted-foreground mt-1">
              #{apt.appointmentNumber} &middot; {apt.source}
            </div>
          </div>
          <div className="flex items-center gap-2">
            {contact?.attributes.phone && (
              <a
                href={`tel:${contact.attributes.phone}`}
                className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors"
              >
                <Phone className="h-4 w-4" />
              </a>
            )}
            <Dropdown
              trigger={
                <button className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors">
                  <DotsThreeVertical className="h-4 w-4" />
                </button>
              }
              items={getAppointmentActions(apt)}
            />
          </div>
        </div>
      </div>
    );
  };

  const renderCalendarView = () => (
    <div className="flex-1 overflow-auto">
      {/* Week navigation */}
      <div className="flex items-center justify-between p-4 border-b border-border">
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setCurrentWeekStart(addDays(currentWeekStart, -7))}
          leftIcon={<CaretLeft className="h-4 w-4" />}
        >
          Previous
        </Button>
        <span className="text-sm font-medium text-foreground">
          {format(currentWeekStart, 'MMM d')} - {format(endOfWeek(currentWeekStart), 'MMM d, yyyy')}
        </span>
        <Button
          variant="ghost"
          size="sm"
          onClick={() => setCurrentWeekStart(addDays(currentWeekStart, 7))}
          rightIcon={<CaretRight className="h-4 w-4" />}
        >
          Next
        </Button>
      </div>

      {/* Week grid */}
      <div className="grid grid-cols-7 border-b border-border">
        {weekDays.map((day) => (
          <div
            key={day.toISOString()}
            className={`p-3 text-center border-r border-border last:border-r-0 ${
              isToday(day) ? 'bg-blue-500/10' : ''
            }`}
          >
            <div className="text-xs text-muted-foreground uppercase">{format(day, 'EEE')}</div>
            <div className={`text-lg font-medium ${isToday(day) ? 'text-blue-400' : 'text-foreground'}`}>
              {format(day, 'd')}
            </div>
          </div>
        ))}
      </div>

      {/* Appointments grid */}
      <div className="grid grid-cols-7 min-h-[400px]">
        {weekDays.map((day) => {
          const dateKey = format(day, 'yyyy-MM-dd');
          const dayAppointments = appointmentsByDate[dateKey] || [];

          return (
            <div
              key={day.toISOString()}
              className={`p-2 border-r border-border last:border-r-0 min-h-[200px] ${
                isToday(day) ? 'bg-blue-500/5' : ''
              }`}
            >
              {dayAppointments.map((apt) => {
                const statusColor = STATUS_COLORS[apt.status] || STATUS_COLORS.confirmed;
                return (
                  <div
                    key={apt._id}
                    className={`mb-2 p-2 rounded text-xs ${statusColor.bg} border border-border cursor-pointer hover:border-foreground/30`}
                    onClick={() => setSelectedAppointment(apt)}
                  >
                    <div className="font-medium text-foreground truncate">
                      {format(parseISO(apt.scheduledStart), 'h:mm a')}
                    </div>
                    <div className="text-muted-foreground truncate">
                      {(() => {
                        const contact = getContact(apt);
                        return contact
                          ? `${contact.attributes.firstName || ''} ${contact.attributes.lastName || ''}`.trim() || 'Unknown'
                          : 'Unknown';
                      })()}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );

  const renderListView = () => (
    <div className="flex-1 overflow-auto p-6">
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary/50 border-t-white" />
        </div>
      ) : error ? (
        <div className="text-center py-12 text-red-400">Failed to load appointments</div>
      ) : appointments.length === 0 ? (
        <div className="text-center py-12">
          <CalendarCheck className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
          <h3 className="text-lg font-medium text-foreground mb-2">No appointments found</h3>
          <p className="text-muted-foreground mb-4">
            {statusFilter !== 'all'
              ? 'Try changing your filters'
              : 'Create your first appointment or enable online booking'}
          </p>
          <Button onClick={() => setIsCreateModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>New Appointment</Button>
        </div>
      ) : (
        <div className="space-y-3">
          {appointments.map(renderAppointmentCard)}
        </div>
      )}
    </div>
  );

  return (
    <ModulePage
        title="Appointments"
        tabs={
          <PageHeaderTabs>
            <PageHeaderTab active={viewMode === 'list'} onClick={() => setViewMode('list')}>
              List
            </PageHeaderTab>
            <PageHeaderTab active={viewMode === 'calendar'} onClick={() => setViewMode('calendar')}>
              Calendar
            </PageHeaderTab>
          </PageHeaderTabs>
        }
        toolbar={
          <FilterBar>
            <FilterBar.Search
              value={searchQuery}
              onChange={setSearchQuery}
              placeholder="Search appointments..."
            />
            <FilterBar.Select
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as StatusFilter)}
              options={[
                { value: 'all', label: 'All Appointments' },
                { value: 'today', label: 'Today' },
                { value: 'upcoming', label: 'Upcoming' },
                { value: 'requested', label: 'Pending Approval' },
                { value: 'confirmed', label: 'Confirmed' },
                { value: 'completed', label: 'Completed' },
                { value: 'cancelled', label: 'Cancelled' },
              ]}
            />
          </FilterBar>
        }
        actions={
          <>
            <PageHeaderAction variant="outline" href="/appointments/settings" icon={Gear}>
              Settings
            </PageHeaderAction>
            <PageHeaderAction onClick={() => setIsCreateModalOpen(true)} icon={Plus}>
              New Appointment
            </PageHeaderAction>
          </>
        }
        contentClassName="p-0"
      >
        {viewMode === 'calendar' ? renderCalendarView() : renderListView()}
        <ConfirmDialog
          isOpen={cancelDialogOpen}
          onClose={() => {
            setCancelDialogOpen(false);
            setSelectedAppointment(null);
            setCancelReason('');
          }}
          onConfirm={handleCancel}
          title="Cancel Appointment"
          message="Are you sure you want to cancel this appointment? The client will be notified."
          confirmText="Cancel Appointment"
          variant="danger"
          isLoading={cancelMutation.isPending}
        />

        <CreateAppointmentModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
        />
      </ModulePage>
  );
}
