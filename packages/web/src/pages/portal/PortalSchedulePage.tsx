import { useState } from 'react';
import {
  usePortalUpcomingEvents,
  usePortalPastEvents,
  useConfirmEvent,
  useCancelEvent,
  type PortalEvent,
} from '../../services/portal.api';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { toast } from '../../stores/notificationStore';
import { format, parseISO } from 'date-fns';
import { Calendar, CheckCircle, Clock, MapPin, User, XCircle } from '@phosphor-icons/react';

const STATUS_CONFIG: Record<string, { label: string; variant: 'default' | 'success' | 'warning' | 'danger' }> = {
  scheduled: { label: 'Scheduled', variant: 'warning' },
  confirmed: { label: 'Confirmed', variant: 'success' },
  cancelled: { label: 'Cancelled', variant: 'danger' },
  completed: { label: 'Completed', variant: 'default' },
};

export default function PortalSchedulePage() {
  const [view, setView] = useState<'upcoming' | 'past'>('upcoming');
  const [selectedEvent, setSelectedEvent] = useState<PortalEvent | null>(null);
  const [cancelReason, setCancelReason] = useState('');
  const [showCancelModal, setShowCancelModal] = useState(false);

  const { data: upcomingData, isLoading: loadingUpcoming } = usePortalUpcomingEvents();
  const { data: pastData, isLoading: loadingPast } = usePortalPastEvents({ limit: 20 });
  const confirmMutation = useConfirmEvent();
  const cancelMutation = useCancelEvent();

  const events = view === 'upcoming' ? upcomingData?.events || [] : pastData?.events || [];
  const isLoading = view === 'upcoming' ? loadingUpcoming : loadingPast;

  const handleConfirm = async (event: PortalEvent) => {
    try {
      await confirmMutation.mutateAsync(event._id);
      toast.success('Event confirmed');
    } catch {
      toast.error('Failed to confirm event');
    }
  };

  const handleCancel = async () => {
    if (!selectedEvent) return;
    try {
      await cancelMutation.mutateAsync({ id: selectedEvent._id, reason: cancelReason });
      toast.success('Event cancelled');
      setShowCancelModal(false);
      setSelectedEvent(null);
      setCancelReason('');
    } catch {
      toast.error('Failed to cancel event');
    }
  };

  const openCancelModal = (event: PortalEvent) => {
    setSelectedEvent(event);
    setShowCancelModal(true);
  };

  // Group events by date
  const groupedEvents = events.reduce((acc, event) => {
    const date = format(parseISO(event.startTime), 'yyyy-MM-dd');
    if (!acc[date]) acc[date] = [];
    acc[date].push(event);
    return acc;
  }, {} as Record<string, PortalEvent[]>);

  return (
    <div className="max-w-4xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-foreground">Schedule</h1>
          <p className="mt-1 text-muted-foreground">View and manage your appointments</p>
        </div>
      </div>

      {/* View Toggle */}
      <div className="bg-card rounded-lg shadow-sm border border-border p-1 mb-6 inline-flex">
        <button
          onClick={() => setView('upcoming')}
          className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors ${
            view === 'upcoming'
              ? 'bg-primary/10 text-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Upcoming
        </button>
        <button
          onClick={() => setView('past')}
          className={`px-4 py-2 text-sm font-semibold rounded-md transition-colors ${
            view === 'past'
              ? 'bg-primary/10 text-primary'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          Past
        </button>
      </div>

      {/* Events List */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-primary" />
        </div>
      ) : events.length > 0 ? (
        <div className="space-y-6">
          {Object.entries(groupedEvents).map(([date, dateEvents]) => (
            <div key={date}>
              <h3 className="text-sm font-semibold text-muted-foreground uppercase tracking-wide mb-3">
                {format(parseISO(date), 'EEEE, MMMM d, yyyy')}
              </h3>
              <div className="space-y-3">
                {dateEvents.map((event) => {
                  const statusConfig = STATUS_CONFIG[event.status] || STATUS_CONFIG.scheduled;
                  const canConfirm = event.status === 'scheduled' && view === 'upcoming';
                  const canCancel =
                    ['scheduled', 'confirmed'].includes(event.status) && view === 'upcoming';

                  return (
                    <Card key={event._id} className="overflow-hidden">
                      <CardContent className="p-0">
                        <div className="flex">
                          {/* Time sidebar */}
                          <div className="w-24 flex-shrink-0 bg-muted/50 p-4 flex flex-col items-center justify-center border-r border-border">
                            <span className="text-2xl font-bold text-foreground">
                              {format(parseISO(event.startTime), 'h:mm')}
                            </span>
                            <span className="text-sm text-muted-foreground">
                              {format(parseISO(event.startTime), 'a')}
                            </span>
                          </div>

                          {/* Event details */}
                          <div className="flex-1 p-4">
                            <div className="flex items-start justify-between">
                              <div>
                                <h4 className="font-semibold text-foreground">{event.title}</h4>
                                {event.description && (
                                  <p className="text-sm text-muted-foreground mt-1">{event.description}</p>
                                )}
                                <div className="flex flex-wrap items-center gap-4 mt-3 text-sm text-muted-foreground">
                                  <div className="flex items-center gap-1">
                                    <Clock className="h-4 w-4" />
                                    <span>
                                      {format(parseISO(event.startTime), 'h:mm a')} -{' '}
                                      {format(parseISO(event.endTime), 'h:mm a')}
                                    </span>
                                  </div>
                                  {event.location && (
                                    <div className="flex items-center gap-1">
                                      <MapPin className="h-4 w-4" />
                                      <span>{event.location}</span>
                                    </div>
                                  )}
                                  {event.assignedTo && (
                                    <div className="flex items-center gap-1">
                                      <User className="h-4 w-4" />
                                      <span>
                                        {event.assignedTo.firstName} {event.assignedTo.lastName}
                                      </span>
                                    </div>
                                  )}
                                </div>
                              </div>
                              <Badge variant={statusConfig.variant}>{statusConfig.label}</Badge>
                            </div>

                            {/* Actions */}
                            {(canConfirm || canCancel) && (
                              <div className="flex items-center gap-2 mt-4 pt-4 border-t border-border">
                                {canConfirm && (
                                  <Button
                                    size="sm"
                                    onClick={() => handleConfirm(event)}
                                    isLoading={confirmMutation.isPending}
                                    leftIcon={<CheckCircle className="h-4 w-4" />}
                                  >
                                    Confirm
                                  </Button>
                                )}
                                {canCancel && (
                                  <Button
                                    size="sm"
                                    variant="outline"
                                    onClick={() => openCancelModal(event)}
                                    leftIcon={<XCircle className="h-4 w-4" />}
                                  >
                                    Cancel
                                  </Button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <Card>
          <CardContent className="py-16 text-center">
            <Calendar className="h-12 w-12 text-muted-foreground/50 mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No {view} events
            </h3>
            <p className="text-muted-foreground">
              {view === 'upcoming'
                ? "You don't have any upcoming appointments"
                : "You don't have any past appointments"}
            </p>
          </CardContent>
        </Card>
      )}

      {/* Cancel Modal */}
      <Modal
        isOpen={showCancelModal}
        onClose={() => {
          setShowCancelModal(false);
          setSelectedEvent(null);
          setCancelReason('');
        }}
        title="Cancel Appointment"
      >
        <div className="space-y-4">
          <p className="text-muted-foreground">
            Are you sure you want to cancel your appointment for{' '}
            <strong className="text-foreground">{selectedEvent?.title}</strong>?
          </p>
          <div>
            <label className="block text-sm font-semibold text-foreground mb-1">
              Reason (optional)
            </label>
            <textarea
              value={cancelReason}
              onChange={(e) => setCancelReason(e.target.value)}
              rows={3}
              className="w-full rounded-md border-border shadow-sm focus:border-ring focus:ring-ring bg-background"
              placeholder="Let us know why you're cancelling..."
            />
          </div>
          <div className="flex justify-end gap-3 pt-4">
            <Button
              variant="outline"
              onClick={() => {
                setShowCancelModal(false);
                setSelectedEvent(null);
                setCancelReason('');
              }}
            >
              Keep Appointment
            </Button>
            <Button
              variant="danger"
              onClick={handleCancel}
              isLoading={cancelMutation.isPending}
            >
              Cancel Appointment
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
