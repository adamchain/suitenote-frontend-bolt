import { useState, useEffect, useMemo, Fragment } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format, parseISO, addHours, parse } from 'date-fns';
import { Modal, ModalHeader, ModalTitle, ModalBody } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, TextArea } from '../ui/Form';
import { EventStatusBadge } from './EventStatusBadge';
import { useCancelEvent, useUpdateEvent, useDeleteEvent } from '../../services/scheduling.api';
import { useContacts } from '../../services/contacts.api';
import { useUsers } from '../../services/settings.api';
import { toast } from '../../stores/notificationStore';
import type { Event } from '@standard/shared';
import { Calendar, Eye, EyeSlash, Users, X, Pencil, Trash, MagnifyingGlass, MapPin, VideoCamera, Link as LinkIcon } from '@phosphor-icons/react';

// Helper to convert URLs in text to clickable links
function linkifyText(text: string): React.ReactNode[] {
  // Match URLs (http, https, or www)
  const urlRegex = /(https?:\/\/[^\s<>]+|www\.[^\s<>]+)/gi;
  const parts = text.split(urlRegex);

  return parts.map((part, index) => {
    if (urlRegex.test(part)) {
      // Reset regex lastIndex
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
  // Patterns for common meeting links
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

interface EventDetailModalProps {
  event: Event | null;
  isOpen: boolean;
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

export function EventDetailModal({ event, isOpen, onClose }: EventDetailModalProps) {
  const [isEditing, setIsEditing] = useState(false);
  const [participantSearch, setParticipantSearch] = useState('');
  const [selectedParticipants, setSelectedParticipants] = useState<Array<{
    type: 'contact' | 'internal';
    id: string;
    name: string;
  }>>([]);
  const [showParticipantDropdown, setShowParticipantDropdown] = useState(false);
  const [portalVisible, setPortalVisible] = useState(true);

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

  // Reset form when event changes or modal opens
  useEffect(() => {
    if (event && isOpen) {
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

      // Set participants from event
      // Note: This is simplified - in production you'd need to fetch participant details
      setSelectedParticipants([]);
      setPortalVisible(event.portalVisible !== false);
      setIsEditing(false);
    }
  }, [event, isOpen, reset]);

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

  // Extract meeting link from description if no conferenceLink is set
  // This must be before the early return to maintain hook order
  const extractedMeeting = useMemo(() => {
    if (!event) return null;
    if (event.conferenceLink) return null;
    if (!event.description) return null;
    return extractMeetingLink(event.description);
  }, [event]);

  if (!event) return null;

  const startDateParsed = typeof event.startAt === 'string' ? parseISO(event.startAt) : event.startAt;
  const endDateParsed = typeof event.endAt === 'string' ? parseISO(event.endAt) : event.endAt;

  const handleCancel = async () => {
    try {
      await cancelMutation.mutateAsync({ eventId: event._id, reason: 'Cancelled by user' });
      toast.success('Event cancelled');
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
      // Parse the local date/time and convert to ISO string with timezone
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

  // View mode
  if (!isEditing) {
    // Determine the conference link to display (explicit or extracted from description)
    const displayConferenceLink = event.conferenceLink || extractedMeeting?.link;
    const displayConferenceType = event.conferenceType || extractedMeeting?.type;

    return (
      <Modal isOpen={isOpen} onClose={handleClose} size="md">
        <ModalHeader>
          <div className="flex items-center justify-between">
            <ModalTitle>{event.title}</ModalTitle>
            <EventStatusBadge status={event.status} />
          </div>
        </ModalHeader>
        <ModalBody>
          <div className="space-y-4">
            <div className="space-y-3">
              {/* Date & Time */}
              <div className="flex items-start gap-3">
                <Calendar className="h-5 w-5 text-muted-foreground mt-0.5" />
                <div>
                  <p className="text-sm font-semibold text-foreground">
                    {format(startDateParsed, 'EEEE, MMMM d, yyyy')}
                  </p>
                  {!event.isAllDay && (
                    <p className="text-sm text-muted-foreground">
                      {format(startDateParsed, 'h:mm a')} - {format(endDateParsed, 'h:mm a')}
                    </p>
                  )}
                  {event.isAllDay && (
                    <p className="text-sm text-muted-foreground">All day</p>
                  )}
                </div>
              </div>

              {/* Location */}
              {event.location && (
                <div className="flex items-start gap-3">
                  <MapPin className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">Location</p>
                    <p className="text-sm text-muted-foreground">{event.location}</p>
                  </div>
                </div>
              )}

              {/* Conference Link (Google Meet, Zoom, Teams - from field or extracted from description) */}
              {displayConferenceLink && (
                <div className="flex items-start gap-3">
                  <VideoCamera className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">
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
              )}

              {/* Participants */}
              {event.participants && event.participants.length > 0 && (
                <div className="flex items-start gap-3">
                  <Users className="h-5 w-5 text-muted-foreground mt-0.5" />
                  <div>
                    <p className="text-sm font-semibold text-foreground">Participants</p>
                    <ul className="text-sm text-muted-foreground space-y-1">
                      {event.participants.map((participant: any, index) => {
                        // Get participant name based on type
                        let name = 'Unknown participant';
                        let email = '';

                        if (participant.type === 'external') {
                          name = participant.externalName || participant.externalEmail || 'External guest';
                          email = participant.externalEmail || '';
                        } else if (participant.type === 'internal' && participant.userId) {
                          // userId is populated with user object
                          const user = participant.userId;
                          if (typeof user === 'object' && user.firstName) {
                            name = `${user.firstName} ${user.lastName || ''}`.trim();
                            email = user.email || '';
                          }
                        } else if (participant.type === 'contact' && participant.contactId) {
                          // contactId is populated with contact object
                          const contact = participant.contactId;
                          if (typeof contact === 'object' && contact.attributes) {
                            const firstName = contact.attributes?.firstName || '';
                            const lastName = contact.attributes?.lastName || '';
                            name = `${firstName} ${lastName}`.trim() || 'Contact';
                            email = contact.attributes?.email || '';
                          }
                        }

                        return (
                          <li key={index} className="flex items-center justify-between">
                            <div>
                              <span className="text-foreground">{name}</span>
                              {email && name !== email && (
                                <span className="text-xs text-muted-foreground ml-1">({email})</span>
                              )}
                            </div>
                            <span className={`text-xs px-1.5 py-0.5 rounded capitalize ${
                              participant.status === 'confirmed' ? 'bg-green-500/20 text-green-400' :
                              participant.status === 'declined' ? 'bg-red-500/20 text-red-400' :
                              participant.status === 'tentative' ? 'bg-yellow-500/20 text-yellow-400' :
                              'bg-zinc-500/20 text-zinc-400'
                            }`}>
                              {participant.status}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  </div>
                </div>
              )}

              {/* Description with linkified URLs */}
              {event.description && (
                <div className="pt-3 border-t border-border">
                  <p className="text-sm font-semibold text-foreground mb-1">Description</p>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {linkifyText(event.description)}
                  </p>
                </div>
              )}

              {/* Notes */}
              {event.notes && (
                <div className="pt-3 border-t border-border">
                  <p className="text-sm font-semibold text-foreground mb-1">Notes</p>
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                    {linkifyText(event.notes)}
                  </p>
                </div>
              )}
            </div>

            {/* Actions */}
            {event.status !== 'cancelled' && event.status !== 'completed' && (
              <div className="flex justify-between gap-3 pt-4 border-t border-border">
                <Button
                  variant="ghost"
                  onClick={handleDelete}
                  isLoading={deleteMutation.isPending}
                  className="text-red-400 hover:text-red-300 hover:bg-red-500/10"
                >
                  <Trash className="h-4 w-4" />
                </Button>
                <div className="flex gap-3">
                  <Button
                    variant="outline"
                    onClick={handleCancel}
                    isLoading={cancelMutation.isPending}
                    leftIcon={<X className="h-4 w-4" />}
                  >
                    Cancel Event
                  </Button>
                  <Button
                    onClick={() => setIsEditing(true)}
                    leftIcon={<Pencil className="h-4 w-4" />}
                  >
                    Edit
                  </Button>
                </div>
              </div>
            )}
          </div>
        </ModalBody>
      </Modal>
    );
  }

  // Edit mode
  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="lg">
      <ModalHeader>
        <ModalTitle>Edit Event</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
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
            rows={2}
            {...register('description')}
          />

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isAllDay"
              {...register('isAllDay')}
              className="h-4 w-4 rounded border-border bg-background text-blue-600 focus:ring-blue-500/50 focus:ring-offset-0"
            />
            <label htmlFor="isAllDay" className="text-sm font-semibold text-foreground">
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

          {/* Participants with search */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-1">
              Participants
            </label>

            {/* Selected participants */}
            {selectedParticipants.length > 0 && (
              <div className="flex flex-wrap gap-2 mb-2">
                {selectedParticipants.map((p, i) => (
                  <span
                    key={`${p.type}-${p.id}`}
                    className={`inline-flex items-center gap-1 px-2 py-1 rounded-full text-sm ${
                      p.type === 'contact' ? 'bg-blue-500/20 text-blue-400' : 'bg-green-500/20 text-green-400'
                    }`}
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

            {/* Search input */}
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
                  className="w-full pl-9 pr-3 py-2 text-sm text-foreground bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500/50 focus:border-transparent placeholder:text-muted-foreground"
                />
              </div>

              {/* Dropdown */}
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
                          <div className="text-sm font-semibold text-foreground">{p.name}</div>
                          {p.email && <div className="text-xs text-muted-foreground">{p.email}</div>}
                        </div>
                        <span className={`text-xs px-2 py-0.5 rounded ${
                          p.type === 'contact' ? 'bg-blue-500/20 text-blue-400' : 'bg-green-500/20 text-green-400'
                        }`}>
                          {p.type === 'contact' ? 'Contact' : 'Team'}
                        </span>
                      </button>
                    ))
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Portal Visibility Toggle */}
          <div className="flex items-center justify-between p-3 bg-background rounded-lg border border-border">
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
              <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-800 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button type="button" variant="outline" onClick={() => setIsEditing(false)}>
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={updateMutation.isPending}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </ModalBody>
    </Modal>
  );
}
