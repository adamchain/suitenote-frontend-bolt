import { useState, useEffect, useMemo, Fragment } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format, parseISO, addHours, parse } from 'date-fns';
import { RightDrawer, DrawerSection } from '../ui/RightDrawer';
import { Button } from '../ui/Button';
import { Input, TextArea } from '../ui/Form';
import { Modal, ModalHeader, ModalTitle, ModalBody, ModalFooter } from '../ui/Modal';
import { EventStatusBadge } from './EventStatusBadge';
import { useCancelEvent, useUpdateEvent, useDeleteEvent } from '../../services/scheduling.api';
import { useContacts } from '../../services/contacts.api';
import { useUsers } from '../../services/settings.api';
import { toast } from '../../stores/notificationStore';
import type { Event } from '@standard/shared';
import { cn } from '../../lib/utils';
import {
  Calendar,
  Clock,
  Eye,
  EyeSlash,
  Link as LinkIcon,
  MapPin,
  MagnifyingGlass,
  Pencil,
  Trash,
  Users,
  VideoCamera,
  X,
  XCircle,
} from '@phosphor-icons/react';

/**
 * EventDrawer - Event details viewer in drawer
 *
 * Opens event details in a right drawer without navigating away.
 * Matches the style and behavior of TaskDrawer.
 */

// Helper to convert URLs in text to clickable links
function linkifyText(text: string): React.ReactNode[] {
  const urlRegex = /(https?:\/\/[^\s<>]+|www\.[^\s<>]+)/gi;
  const parts = text.split(urlRegex);

  return parts.map((part, index) => {
    if (urlRegex.test(part)) {
      urlRegex.lastIndex = 0;
      const href = part.startsWith('www.') ? `https://${part}` : part;
      return (
        <a
          key={index}
          href={href}
          target="_blank"
          rel="noopener noreferrer"
          className="text-blue-400 hover:text-blue-300 hover:underline break-all"
        >
          {part}
        </a>
      );
    }
    return <Fragment key={index}>{part}</Fragment>;
  });
}

// Extract the primary meeting link from description
function extractMeetingLink(description: string): { link: string; type: 'google_meet' | 'zoom' | 'teams' | 'other' } | null {
  const patterns = [
    { regex: /https:\/\/teams\.microsoft\.com\/[^\s<>]+/i, type: 'teams' as const },
    { regex: /https:\/\/meet\.google\.com\/[^\s<>]+/i, type: 'google_meet' as const },
    { regex: /https:\/\/[^\s<>]*zoom\.us\/[^\s<>]+/i, type: 'zoom' as const },
  ];

  for (const { regex, type } of patterns) {
    const match = description.match(regex);
    if (match) {
      return { link: match[0], type };
    }
  }
  return null;
}

interface EventDrawerProps {
  event: Event | null;
  open: boolean;
  onClose: () => void;
}

const eventSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  startDate: z.string().min(1, 'Start date is required'),
  startTime: z.string().min(1, 'Start time is required'),
  endDate: z.string().min(1, 'End date is required'),
  endTime: z.string().min(1, 'End time is required'),
  isAllDay: z.boolean().optional(),
});

type EventFormData = z.infer<typeof eventSchema>;

// Status config for badges
const statusConfig: Record<string, { bg: string; text: string; label: string }> = {
  scheduled: { bg: 'bg-blue-100 dark:bg-blue-500/20', text: 'text-blue-700 dark:text-blue-400', label: 'Scheduled' },
  confirmed: { bg: 'bg-green-100 dark:bg-green-500/20', text: 'text-green-700 dark:text-green-400', label: 'Confirmed' },
  completed: { bg: 'bg-muted', text: 'text-foreground', label: 'Completed' },
  cancelled: { bg: 'bg-red-100 dark:bg-red-500/20', text: 'text-red-700 dark:text-red-400', label: 'Cancelled' },
  no_show: { bg: 'bg-amber-100 dark:bg-amber-500/20', text: 'text-amber-700 dark:text-amber-400', label: 'No Show' },
};

export function EventDrawer({ event, open, onClose }: EventDrawerProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [participantSearch, setParticipantSearch] = useState('');
  const [selectedParticipants, setSelectedParticipants] = useState<Array<{
    type: 'contact' | 'internal';
    id: string;
    name: string;
  }>>([]);
  const [showParticipantDropdown, setShowParticipantDropdown] = useState(false);
  const [portalVisible, setPortalVisible] = useState(true);
  const [showCancelModal, setShowCancelModal] = useState(false);

  const cancelMutation = useCancelEvent();
  const updateMutation = useUpdateEvent();
  const deleteMutation = useDeleteEvent();
  const { data: contactsData } = useContacts({});
  const { data: usersData } = useUsers({});

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors },
  } = useForm<EventFormData>({
    resolver: zodResolver(eventSchema),
  });

  const isAllDay = watch('isAllDay');
  const startDate = watch('startDate');
  const startTime = watch('startTime');

  // Reset form when event changes
  useEffect(() => {
    if (event && open) {
      const start = typeof event.startAt === 'string' ? parseISO(event.startAt) : event.startAt;
      const end = typeof event.endAt === 'string' ? parseISO(event.endAt) : event.endAt;

      reset({
        title: event.title,
        description: event.description || '',
        startDate: format(start, 'yyyy-MM-dd'),
        startTime: format(start, 'HH:mm'),
        endDate: format(end, 'yyyy-MM-dd'),
        endTime: format(end, 'HH:mm'),
        isAllDay: event.isAllDay || false,
      });

      setSelectedParticipants([]);
      setPortalVisible(event.portalVisible !== false);
      setIsEditing(false);
    }
  }, [event, open, reset]);

  // Auto-update end time when start time changes (only in edit mode)
  useEffect(() => {
    if (isEditing && startDate && startTime) {
      try {
        const startDateTime = parse(`${startDate} ${startTime}`, 'yyyy-MM-dd HH:mm', new Date());
        const endDateTime = addHours(startDateTime, 1);
        setValue('endDate', format(endDateTime, 'yyyy-MM-dd'));
        setValue('endTime', format(endDateTime, 'HH:mm'));
      } catch {
        // Ignore parsing errors
      }
    }
  }, [startDate, startTime, isEditing, setValue]);

  // Filter participants based on search
  const filteredParticipants = useMemo(() => {
    const search = participantSearch.toLowerCase();
    const results: Array<{ type: 'contact' | 'internal'; id: string; name: string; email?: string }> = [];

    (contactsData?.contacts || []).forEach(contact => {
      const name = `${contact.attributes.firstName || ''} ${contact.attributes.lastName || ''}`.trim();
      const email = contact.attributes.email as string || '';
      if (name.toLowerCase().includes(search) || email.toLowerCase().includes(search)) {
        if (!selectedParticipants.some(p => p.type === 'contact' && p.id === contact._id)) {
          results.push({ type: 'contact', id: contact._id, name, email });
        }
      }
    });

    (usersData?.users || []).forEach(user => {
      const name = `${user.firstName} ${user.lastName}`;
      if (name.toLowerCase().includes(search) || user.email.toLowerCase().includes(search)) {
        if (!selectedParticipants.some(p => p.type === 'internal' && p.id === user._id)) {
          results.push({ type: 'internal', id: user._id, name, email: user.email });
        }
      }
    });

    return results.slice(0, 10);
  }, [participantSearch, contactsData, usersData, selectedParticipants]);

  // Extract meeting link from description
  const extractedMeeting = useMemo(() => {
    if (!event) return null;
    if (event.conferenceLink) return null;
    if (!event.description) return null;
    return extractMeetingLink(event.description);
  }, [event]);

  if (!event) return null;

  const startDateParsed = typeof event.startAt === 'string' ? parseISO(event.startAt) : event.startAt;
  const endDateParsed = typeof event.endAt === 'string' ? parseISO(event.endAt) : event.endAt;
  const currentStatus = statusConfig[event.status] || statusConfig.scheduled;

  const displayConferenceLink = event.conferenceLink || extractedMeeting?.link;
  const displayConferenceType = event.conferenceType || extractedMeeting?.type;

  const handleCancel = async () => {
    try {
      await cancelMutation.mutateAsync({ eventId: event._id, reason: 'Cancelled by user' });
      toast.success('Event cancelled');
      setShowCancelModal(false);
      onClose();
    } catch {
      toast.error('Failed to cancel event');
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this event?')) return;
    try {
      await deleteMutation.mutateAsync(event._id);
      toast.success('Event deleted');
      onClose();
    } catch {
      toast.error('Failed to delete event');
    }
  };

  const onSubmit = async (data: EventFormData) => {
    try {
      const startDateTime = parse(`${data.startDate} ${data.startTime}`, 'yyyy-MM-dd HH:mm', new Date());
      const endDateTime = parse(`${data.endDate} ${data.endTime}`, 'yyyy-MM-dd HH:mm', new Date());
      const startAt = startDateTime.toISOString();
      const endAt = endDateTime.toISOString();

      await updateMutation.mutateAsync({
        _id: event._id,
        title: data.title,
        description: data.description,
        startAt,
        endAt,
        isAllDay: data.isAllDay,
        portalVisible,
        participants: selectedParticipants.map(p =>
          p.type === 'contact'
            ? { type: 'contact' as const, contactId: p.id }
            : { type: 'internal' as const, userId: p.id }
        ),
      });

      toast.success('Event updated');
      setIsEditing(false);
    } catch {
      toast.error('Failed to update event');
    }
  };

  const handleClose = () => {
    setIsEditing(false);
    setParticipantSearch('');
    setShowParticipantDropdown(false);
    onClose();
  };

  const addParticipant = (participant: { type: 'contact' | 'internal'; id: string; name: string }) => {
    setSelectedParticipants(prev => [...prev, participant]);
    setParticipantSearch('');
    setShowParticipantDropdown(false);
  };

  const removeParticipant = (index: number) => {
    setSelectedParticipants(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <>
      <RightDrawer
        open={open}
        onOpenChange={(isOpen) => !isOpen && handleClose()}
        title={event.title}
        width="wide"
        actions={
          event.status !== 'cancelled' && event.status !== 'completed' && (
            <>
              <Button variant="ghost" size="sm" onClick={() => setIsEditing(!isEditing)}>
                <Pencil className="h-4 w-4 mr-1" />
                {isEditing ? 'Cancel' : 'Edit'}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={handleDelete}
                className="text-destructive hover:text-destructive"
              >
                <Trash className="h-4 w-4" />
              </Button>
            </>
          )
        }
      >
        <div className="flex flex-col h-full">
          {/* Meta bar: date, status */}
          <div className="flex flex-wrap items-center gap-3 px-6 py-3 border-b border-border">
            {/* Date */}
            <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
              <Calendar className="h-4 w-4" />
              <span>{format(startDateParsed, 'EEE, MMM d, yyyy')}</span>
            </div>

            {/* Time */}
            {!event.isAllDay && (
              <>
                <div className="w-px h-4 bg-border" />
                <div className="flex items-center gap-1.5 text-sm text-muted-foreground">
                  <Clock className="h-4 w-4" />
                  <span>{format(startDateParsed, 'h:mm a')} - {format(endDateParsed, 'h:mm a')}</span>
                </div>
              </>
            )}
            {event.isAllDay && (
              <>
                <div className="w-px h-4 bg-border" />
                <span className="text-sm text-muted-foreground">All day</span>
              </>
            )}

            {/* Divider */}
            <div className="w-px h-4 bg-border" />

            {/* Status badge */}
            <div className={cn(
              'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium',
              currentStatus.bg,
              currentStatus.text
            )}>
              {currentStatus.label}
            </div>

            {/* Spacer */}
            <div className="flex-1" />

            {/* Cancel button */}
            {event.status !== 'cancelled' && event.status !== 'completed' && !isEditing && (
              <button
                type="button"
                onClick={() => setShowCancelModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-100 dark:bg-red-500/10 text-red-700 dark:text-red-400 text-xs font-medium hover:bg-red-200 dark:hover:bg-red-500/20 transition-colors"
              >
                <XCircle className="h-3.5 w-3.5" />
                Cancel Event
              </button>
            )}
          </div>

          {/* View Mode */}
          {!isEditing ? (
            <div className="flex-1 overflow-y-auto">
              {/* Location */}
              {event.location && (
                <DrawerSection>
                  <div className="flex items-start gap-3">
                    <MapPin className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Location</p>
                      <p className="text-sm text-foreground">{event.location}</p>
                    </div>
                  </div>
                </DrawerSection>
              )}

              {/* Conference Link */}
              {displayConferenceLink && (
                <DrawerSection>
                  <div className="flex items-start gap-3">
                    <VideoCamera className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">
                        {displayConferenceType === 'google_meet' ? 'Google Meet' :
                         displayConferenceType === 'zoom' ? 'Zoom' :
                         displayConferenceType === 'teams' ? 'Microsoft Teams' :
                         'Video Conference'}
                      </p>
                      <a
                        href={displayConferenceLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-blue-400 hover:text-blue-300 hover:underline flex items-center gap-1"
                      >
                        <LinkIcon className="h-3 w-3" />
                        Join meeting
                      </a>
                    </div>
                  </div>
                </DrawerSection>
              )}

              {/* Participants */}
              {event.participants && event.participants.length > 0 && (
                <DrawerSection>
                  <div className="flex items-start gap-3">
                    <Users className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">Participants</p>
                      <div className="space-y-2">
                        {event.participants.map((participant: any, index) => {
                          let name = 'Unknown participant';
                          let email = '';

                          if (participant.type === 'external') {
                            name = participant.externalName || participant.externalEmail || 'External guest';
                            email = participant.externalEmail || '';
                          } else if (participant.type === 'internal' && participant.userId) {
                            const user = participant.userId;
                            if (typeof user === 'object' && user.firstName) {
                              name = `${user.firstName} ${user.lastName || ''}`.trim();
                              email = user.email || '';
                            }
                          } else if (participant.type === 'contact' && participant.contactId) {
                            const contact = participant.contactId;
                            if (typeof contact === 'object' && contact.attributes) {
                              const firstName = contact.attributes?.firstName || '';
                              const lastName = contact.attributes?.lastName || '';
                              name = `${firstName} ${lastName}`.trim() || 'Contact';
                              email = contact.attributes?.email || '';
                            }
                          }

                          return (
                            <div
                              key={index}
                              className="flex items-center justify-between p-2 rounded-lg bg-muted/50"
                            >
                              <div>
                                <span className="text-sm text-foreground">{name}</span>
                                {email && name !== email && (
                                  <span className="text-xs text-muted-foreground ml-1">({email})</span>
                                )}
                              </div>
                              <span className={cn(
                                'text-xs px-1.5 py-0.5 rounded capitalize',
                                participant.status === 'confirmed' ? 'bg-green-500/20 text-green-400' :
                                participant.status === 'declined' ? 'bg-red-500/20 text-red-400' :
                                participant.status === 'tentative' ? 'bg-yellow-500/20 text-yellow-400' :
                                'bg-zinc-500/20 text-zinc-400'
                              )}>
                                {participant.status}
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  </div>
                </DrawerSection>
              )}

              {/* Description */}
              {event.description && (
                <DrawerSection title="Description">
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                    {linkifyText(event.description)}
                  </p>
                </DrawerSection>
              )}

              {/* Notes */}
              {event.notes && (
                <DrawerSection title="Notes">
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                    {linkifyText(event.notes)}
                  </p>
                </DrawerSection>
              )}
            </div>
          ) : (
            /* Edit Mode */
            <form onSubmit={handleSubmit(onSubmit)} className="flex-1 overflow-y-auto">
              <DrawerSection>
                <div className="space-y-4">
                  <Input
                    label="Title"
                    error={errors.title?.message}
                    placeholder="Event title"
                    required
                    {...register('title')}
                  />

                  <TextArea
                    label="Description"
                    placeholder="Event description"
                    rows={3}
                    {...register('description')}
                  />

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="isAllDay"
                      {...register('isAllDay')}
                      className="h-4 w-4 rounded border-border bg-background text-primary focus:ring-primary/50 focus:ring-offset-0"
                    />
                    <label htmlFor="isAllDay" className="text-sm font-medium text-foreground">
                      All day event
                    </label>
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <Input
                      type="date"
                      label="Start Date"
                      error={errors.startDate?.message}
                      required
                      {...register('startDate')}
                    />

                    {!isAllDay && (
                      <Input
                        type="time"
                        label="Start Time"
                        error={errors.startTime?.message}
                        required
                        {...register('startTime')}
                      />
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    <Input
                      type="date"
                      label="End Date"
                      error={errors.endDate?.message}
                      required
                      {...register('endDate')}
                    />

                    {!isAllDay && (
                      <Input
                        type="time"
                        label="End Time"
                        error={errors.endTime?.message}
                        required
                        {...register('endTime')}
                      />
                    )}
                  </div>

                  {/* Participants */}
                  <div>
                    <label className="block text-sm font-medium text-foreground mb-1">
                      Participants
                    </label>

                    {selectedParticipants.length > 0 && (
                      <div className="flex flex-wrap gap-2 mb-2">
                        {selectedParticipants.map((p, i) => (
                          <span
                            key={`${p.type}-${p.id}`}
                            className={cn(
                              'inline-flex items-center gap-1 px-2 py-1 rounded-full text-sm',
                              p.type === 'contact' ? 'bg-blue-500/20 text-blue-400' : 'bg-green-500/20 text-green-400'
                            )}
                          >
                            {p.name}
                            <button
                              type="button"
                              onClick={() => removeParticipant(i)}
                              className="hover:bg-white/10 rounded-full p-0.5"
                            >
                              <X className="w-3 h-3" />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="relative">
                      <div className="relative">
                        <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                        <input
                          type="text"
                          placeholder="Search contacts or team members..."
                          value={participantSearch}
                          onChange={(e) => {
                            setParticipantSearch(e.target.value);
                            setShowParticipantDropdown(true);
                          }}
                          onFocus={() => setShowParticipantDropdown(true)}
                          className="w-full pl-9 pr-3 py-2 text-sm text-foreground bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-transparent placeholder:text-muted-foreground"
                        />
                      </div>

                      {showParticipantDropdown && participantSearch && (
                        <div className="absolute z-10 w-full mt-1 bg-card border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                          {filteredParticipants.length === 0 ? (
                            <div className="px-3 py-2 text-sm text-muted-foreground">No results found</div>
                          ) : (
                            filteredParticipants.map(p => (
                              <button
                                key={`${p.type}-${p.id}`}
                                type="button"
                                onClick={() => addParticipant(p)}
                                className="w-full px-3 py-2 text-left hover:bg-accent flex items-center justify-between"
                              >
                                <div>
                                  <div className="text-sm font-medium text-foreground">{p.name}</div>
                                  {p.email && <div className="text-xs text-muted-foreground">{p.email}</div>}
                                </div>
                                <span className={cn(
                                  'text-xs px-2 py-0.5 rounded',
                                  p.type === 'contact' ? 'bg-blue-500/20 text-blue-400' : 'bg-green-500/20 text-green-400'
                                )}>
                                  {p.type === 'contact' ? 'Contact' : 'Team'}
                                </span>
                              </button>
                            ))
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Portal Visibility */}
                  <div className="flex items-center justify-between p-3 bg-muted/50 rounded-lg border border-border">
                    <div className="flex items-center gap-3">
                      {portalVisible ? (
                        <Eye className="h-5 w-5 text-green-500" />
                      ) : (
                        <EyeSlash className="h-5 w-5 text-muted-foreground" />
                      )}
                      <div>
                        <p className="text-sm font-medium text-foreground">Client Portal Visibility</p>
                        <p className="text-xs text-muted-foreground">
                          {portalVisible
                            ? 'Contact participants will see this in their portal'
                            : 'Hidden from client portal'}
                        </p>
                      </div>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        className="sr-only peer"
                        checked={portalVisible}
                        onChange={(e) => setPortalVisible(e.target.checked)}
                      />
                      <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-primary/20 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
                    </label>
                  </div>

                  {/* Save button */}
                  <div className="flex justify-end gap-3 pt-4">
                    <Button type="button" variant="outline" onClick={() => setIsEditing(false)}>
                      Cancel
                    </Button>
                    <Button type="submit" isLoading={updateMutation.isPending}>
                      Save Changes
                    </Button>
                  </div>
                </div>
              </DrawerSection>
            </form>
          )}
        </div>
      </RightDrawer>

      {/* Cancel Confirmation Modal */}
      <Modal isOpen={showCancelModal} onClose={() => setShowCancelModal(false)}>
        <ModalHeader>
          <ModalTitle>Cancel Event</ModalTitle>
        </ModalHeader>
        <ModalBody>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to cancel this event? Participants will be notified.
          </p>
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" onClick={() => setShowCancelModal(false)}>
            Keep Event
          </Button>
          <Button
            onClick={handleCancel}
            isLoading={cancelMutation.isPending}
            className="bg-red-500 hover:bg-red-600 text-white"
          >
            Cancel Event
          </Button>
        </ModalFooter>
      </Modal>
    </>
  );
}

export default EventDrawer;
