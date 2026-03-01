import { useState, useMemo, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { format, addHours, parse, setHours, setMinutes, getHours, getMinutes } from 'date-fns';
import { Modal, ModalHeader, ModalTitle, ModalBody } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, TextArea } from '../ui/Form';
import { useCreateEvent, type CreateEventInput } from '../../services/scheduling.api';
import { useContacts } from '../../services/contacts.api';
import { useUsers } from '../../services/settings.api';
import { useGoogleCalendarStatus, useGenerateGoogleMeetLink } from '../../services/googleCalendar.api';
import { toast } from '../../stores/notificationStore';
import { Eye, EyeSlash, MagnifyingGlass, X, VideoCamera, MapPin, GoogleLogo, SpinnerGap } from '@phosphor-icons/react';

// Default event start time (9 AM) when clicking a date without a specific time
const DEFAULT_START_HOUR = 9;
const DEFAULT_START_MINUTE = 0;

interface CreateEventModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialDate?: Date;
}

const createEventSchema = z.object({
  title: z.string().min(1, 'Title is required'),
  description: z.string().optional(),
  location: z.string().optional(),
  conferenceLink: z.string().optional(),
  startDate: z.string().min(1, 'Start date is required'),
  startTime: z.string().min(1, 'Start time is required'),
  endDate: z.string().min(1, 'End date is required'),
  endTime: z.string().min(1, 'End time is required'),
  isAllDay: z.boolean().optional(),
});

type CreateEventFormData = z.infer<typeof createEventSchema>;

export function CreateEventModal({ isOpen, onClose, initialDate }: CreateEventModalProps) {
  const createMutation = useCreateEvent();
  const { data: contactsData } = useContacts({});
  const { data: usersData } = useUsers({});
  const { data: googleCalendarStatus } = useGoogleCalendarStatus();
  const generateMeetLinkMutation = useGenerateGoogleMeetLink();

  // State for participant search
  const [participantSearch, setParticipantSearch] = useState('');
  const [selectedParticipants, setSelectedParticipants] = useState<Array<{
    type: 'contact' | 'internal' | 'external';
    id: string;
    name: string;
    email?: string;
  }>>([]);
  const [showParticipantDropdown, setShowParticipantDropdown] = useState(false);
  const [portalVisible, setPortalVisible] = useState(true);

  // Default start time at 9 AM
  const defaultStart = setMinutes(setHours(new Date(), DEFAULT_START_HOUR), DEFAULT_START_MINUTE);
  const defaultEnd = addHours(defaultStart, 1);

  const {
    register,
    handleSubmit,
    watch,
    reset,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<CreateEventFormData>({
    resolver: zodResolver(createEventSchema),
    defaultValues: {
      title: '',
      description: '',
      location: '',
      conferenceLink: '',
      startDate: format(defaultStart, 'yyyy-MM-dd'),
      startTime: format(defaultStart, 'HH:mm'),
      endDate: format(defaultEnd, 'yyyy-MM-dd'),
      endTime: format(defaultEnd, 'HH:mm'),
      isAllDay: false,
    },
  });

  const isAllDay = watch('isAllDay');
  const startDate = watch('startDate');
  const startTime = watch('startTime');

  // Update form when modal opens with initialDate
  useEffect(() => {
    if (isOpen && initialDate) {
      // Check if the time is midnight (00:00) - likely clicked from month view without specific time
      const isMidnight = getHours(initialDate) === 0 && getMinutes(initialDate) === 0;
      let startDateTime = initialDate;

      if (isMidnight) {
        // Use default start time (9 AM) instead of midnight
        startDateTime = setMinutes(setHours(initialDate, DEFAULT_START_HOUR), DEFAULT_START_MINUTE);
      }

      const endDateTime = addHours(startDateTime, 1);
      setValue('startDate', format(startDateTime, 'yyyy-MM-dd'));
      setValue('startTime', format(startDateTime, 'HH:mm'));
      setValue('endDate', format(endDateTime, 'yyyy-MM-dd'));
      setValue('endTime', format(endDateTime, 'HH:mm'));
    } else if (isOpen && !initialDate) {
      // No date provided - default to today at 9 AM
      const now = new Date();
      const startDateTime = setMinutes(setHours(now, DEFAULT_START_HOUR), DEFAULT_START_MINUTE);
      const endDateTime = addHours(startDateTime, 1);
      setValue('startDate', format(startDateTime, 'yyyy-MM-dd'));
      setValue('startTime', format(startDateTime, 'HH:mm'));
      setValue('endDate', format(endDateTime, 'yyyy-MM-dd'));
      setValue('endTime', format(endDateTime, 'HH:mm'));
    }
  }, [isOpen, initialDate, setValue]);

  // Auto-update end time to 1 hour after start time when start time changes
  useEffect(() => {
    if (startDate && startTime) {
      try {
        const startDateTime = parse(`${startDate} ${startTime}`, 'yyyy-MM-dd HH:mm', new Date());
        const endDateTime = addHours(startDateTime, 1);
        setValue('endDate', format(endDateTime, 'yyyy-MM-dd'));
        setValue('endTime', format(endDateTime, 'HH:mm'));
      } catch {
        // Ignore parsing errors during typing
      }
    }
  }, [startDate, startTime, setValue]);

  // Check if search input is a valid email
  const isValidEmail = (email: string) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  };

  // Filter participants based on search
  const filteredParticipants = useMemo(() => {
    const search = participantSearch.toLowerCase().trim();
    const results: Array<{ type: 'contact' | 'internal' | 'external'; id: string; name: string; email?: string }> = [];

    // Add contacts
    (contactsData?.contacts || []).forEach(contact => {
      const name = `${contact.attributes.firstName || ''} ${contact.attributes.lastName || ''}`.trim();
      const email = contact.attributes.email as string || '';
      if (name.toLowerCase().includes(search) || email.toLowerCase().includes(search)) {
        if (!selectedParticipants.some(p => p.type === 'contact' && p.id === contact._id)) {
          results.push({ type: 'contact', id: contact._id, name, email });
        }
      }
    });

    // Add team members
    (usersData?.users || []).forEach(user => {
      const name = `${user.firstName} ${user.lastName}`;
      if (name.toLowerCase().includes(search) || user.email.toLowerCase().includes(search)) {
        if (!selectedParticipants.some(p => p.type === 'internal' && p.id === user._id)) {
          results.push({ type: 'internal', id: user._id, name, email: user.email });
        }
      }
    });

    return results.slice(0, 10); // Limit to 10 results
  }, [participantSearch, contactsData, usersData, selectedParticipants]);

  // Check if we should show "Add external email" option
  const showAddExternalEmail = useMemo(() => {
    const search = participantSearch.trim();
    if (!isValidEmail(search)) return false;
    // Don't show if already added
    if (selectedParticipants.some(p => p.type === 'external' && p.email === search)) return false;
    // Don't show if matches existing contact/user
    if (filteredParticipants.some(p => p.email?.toLowerCase() === search.toLowerCase())) return false;
    return true;
  }, [participantSearch, selectedParticipants, filteredParticipants]);

  const onSubmit = async (data: CreateEventFormData) => {
    try {
      // Parse the local date/time and convert to ISO string with timezone
      const startDateTime = parse(`${data.startDate} ${data.startTime}`, 'yyyy-MM-dd HH:mm', new Date());
      const endDateTime = parse(`${data.endDate} ${data.endTime}`, 'yyyy-MM-dd HH:mm', new Date());
      const startAt = startDateTime.toISOString();
      const endAt = endDateTime.toISOString();

      // Detect conference type from link
      let conferenceType: 'google_meet' | 'zoom' | 'teams' | 'other' | undefined;
      if (data.conferenceLink) {
        if (data.conferenceLink.includes('meet.google.com')) {
          conferenceType = 'google_meet';
        } else if (data.conferenceLink.includes('zoom.us')) {
          conferenceType = 'zoom';
        } else if (data.conferenceLink.includes('teams.microsoft.com')) {
          conferenceType = 'teams';
        } else {
          conferenceType = 'other';
        }
      }

      const eventInput: CreateEventInput = {
        title: data.title,
        description: data.description,
        location: data.location || undefined,
        conferenceLink: data.conferenceLink || undefined,
        conferenceType,
        startAt,
        endAt,
        isAllDay: data.isAllDay,
        portalVisible,
        participants: selectedParticipants.map(p => {
          if (p.type === 'contact') {
            return { type: 'contact' as const, contactId: p.id };
          } else if (p.type === 'internal') {
            return { type: 'internal' as const, userId: p.id };
          } else {
            return { type: 'external' as const, externalEmail: p.email!, externalName: p.name };
          }
        }),
      };

      await createMutation.mutateAsync(eventInput);
      toast.success('Event created successfully');
      handleClose();
    } catch (error) {
      toast.error('Failed to create event');
    }
  };

  const handleClose = () => {
    reset();
    setSelectedParticipants([]);
    setParticipantSearch('');
    setPortalVisible(true);
    onClose();
  };

  const addParticipant = (participant: { type: 'contact' | 'internal' | 'external'; id: string; name: string; email?: string }) => {
    setSelectedParticipants(prev => [...prev, participant]);
    setParticipantSearch('');
    setShowParticipantDropdown(false);
  };

  const addExternalParticipant = (email: string) => {
    setSelectedParticipants(prev => [...prev, {
      type: 'external',
      id: `external-${email}`,
      name: email,
      email: email,
    }]);
    setParticipantSearch('');
    setShowParticipantDropdown(false);
  };

  const removeParticipant = (index: number) => {
    setSelectedParticipants(prev => prev.filter((_, i) => i !== index));
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="lg">
      <ModalHeader>
        <ModalTitle>Create Event</ModalTitle>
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

          {/* Location */}
          <div className="relative">
            <MapPin className="absolute left-3 top-9 w-4 h-4 text-muted-foreground" />
            <Input
              label="Location"
              placeholder="Add location (address, room, etc.)"
              className="pl-9"
              {...register('location')}
            />
          </div>

          {/* Conference Link */}
          <div>
            <label className="block text-sm font-semibold text-foreground mb-1">
              Video Conference Link
            </label>
            <div className="flex gap-2">
              <div className="relative flex-1">
                <VideoCamera className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  type="text"
                  placeholder="Paste Google Meet, Zoom, or Teams link"
                  className="w-full pl-9 pr-3 py-2 text-sm text-foreground bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-transparent placeholder:text-muted-foreground"
                  {...register('conferenceLink')}
                />
              </div>
              {googleCalendarStatus?.connected && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={async () => {
                    try {
                      const result = await generateMeetLinkMutation.mutateAsync();
                      setValue('conferenceLink', result.meetLink);
                      toast.success('Google Meet link created');
                    } catch (err: any) {
                      toast.error(err.message || 'Failed to create Google Meet link');
                    }
                  }}
                  disabled={generateMeetLinkMutation.isPending}
                  className="shrink-0"
                >
                  {generateMeetLinkMutation.isPending ? (
                    <SpinnerGap className="w-4 h-4 animate-spin" />
                  ) : (
                    <>
                      <GoogleLogo className="w-4 h-4 mr-1" weight="bold" />
                      Create Meet
                    </>
                  )}
                </Button>
              )}
            </div>
            {!googleCalendarStatus?.connected && (
              <p className="mt-1 text-xs text-muted-foreground">
                Connect Google Calendar in settings to auto-generate Meet links
              </p>
            )}
          </div>

          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isAllDay"
              {...register('isAllDay')}
              className="h-4 w-4 rounded border-border bg-background text-primary focus:ring-primary/50 focus:ring-offset-0"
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
                      p.type === 'contact'
                        ? 'bg-blue-500/20 text-blue-400'
                        : p.type === 'internal'
                        ? 'bg-green-500/20 text-green-400'
                        : 'bg-purple-500/20 text-purple-400'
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
                  placeholder="Search or enter email to invite..."
                  value={participantSearch}
                  onChange={(e) => {
                    setParticipantSearch(e.target.value);
                    setShowParticipantDropdown(true);
                  }}
                  onFocus={() => setShowParticipantDropdown(true)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' && showAddExternalEmail) {
                      e.preventDefault();
                      addExternalParticipant(participantSearch.trim());
                    }
                  }}
                  className="w-full pl-9 pr-3 py-2 text-sm text-foreground bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-transparent placeholder:text-muted-foreground"
                />
              </div>

              {/* Dropdown */}
              {showParticipantDropdown && participantSearch && (
                <div className="absolute z-10 w-full mt-1 bg-popover border border-border rounded-lg shadow-lg max-h-48 overflow-y-auto">
                  {/* Add external email option */}
                  {showAddExternalEmail && (
                    <button
                      type="button"
                      onClick={() => addExternalParticipant(participantSearch.trim())}
                      className="w-full px-3 py-2 text-left hover:bg-accent flex items-center justify-between border-b border-border"
                    >
                      <div>
                        <div className="text-sm font-semibold text-foreground">Invite "{participantSearch.trim()}"</div>
                        <div className="text-xs text-muted-foreground">Send email invitation</div>
                      </div>
                      <span className="text-xs px-2 py-0.5 rounded bg-purple-500/20 text-purple-400">
                        External
                      </span>
                    </button>
                  )}

                  {filteredParticipants.length === 0 && !showAddExternalEmail ? (
                    <div className="px-3 py-2 text-sm text-muted-foreground">
                      No results found. Enter an email address to invite someone external.
                    </div>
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
            <p className="mt-1 text-xs text-muted-foreground">
              Search contacts/team or type an email to invite external guests
            </p>
          </div>

          {/* Portal Visibility Toggle */}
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
              <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-800 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isSubmitting || createMutation.isPending}
            >
              Create Event
            </Button>
          </div>
        </form>
      </ModalBody>
    </Modal>
  );
}
