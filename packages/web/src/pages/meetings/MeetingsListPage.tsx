import { useState, useMemo, useEffect } from 'react';
import {
  useMeetings,
  useCompleteMeeting,
  useCancelMeeting,
  useStartMeeting,
  useCreateMeetingWithCalendar,
  useUpdateMeeting,
  useGenerateGoogleMeetLink,
  type Meeting,
} from '../../services/meetings.api';
import { EmptyState } from '../../components/ui/EmptyState';
import { FilterBar } from '../../components/ui/FilterBar';
import { Button } from '../../components/ui/Button';
import { Modal } from '../../components/ui/Modal';
import { Input } from '../../components/ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../../components/ui/select';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderAction } from '../../components/page-sections';
import { cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import type { MeetingStatus, MeetingType } from '@standard/shared';
import {
  Calendar,
  CalendarPlus,
  CaretDown,
  CaretRight,
  CheckCircle,
  Clock,
  DotsThree,
  LinkSimple,
  MapPin,
  PencilSimple,
  Phone,
  Plus,
  Sparkle,
  User,
  Users,
  VideoCamera,
  X,
  Play,
} from '@phosphor-icons/react';
import { Dropdown } from '../../components/ui/Dropdown';
import { ContentListPanel, ContentCard } from '../../components/ui/ContentListPanel';
import MeetingDrawer from '../../components/meetings/MeetingDrawer';

type MeetingViewMode = 'list' | 'cards';

// Group meetings by date
function groupMeetings(meetings: Meeting[]) {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
  const nextWeek = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);

  const past: Meeting[] = [];
  const todayMeetings: Meeting[] = [];
  const tomorrowMeetings: Meeting[] = [];
  const upcoming: Meeting[] = [];
  const later: Meeting[] = [];
  const unscheduled: Meeting[] = [];

  meetings.forEach((meeting) => {
    if (meeting.status === 'completed' || meeting.status === 'cancelled' || meeting.status === 'no_show') {
      past.push(meeting);
      return;
    }

    // Handle meetings without a start time (impromptu)
    if (!meeting.startTime) {
      unscheduled.push(meeting);
      return;
    }

    const start = new Date(meeting.startTime);
    if (start < today) past.push(meeting);
    else if (start < tomorrow) todayMeetings.push(meeting);
    else if (start < new Date(tomorrow.getTime() + 24 * 60 * 60 * 1000)) tomorrowMeetings.push(meeting);
    else if (start < nextWeek) upcoming.push(meeting);
    else later.push(meeting);
  });

  return { past, today: todayMeetings, tomorrow: tomorrowMeetings, upcoming, later, unscheduled };
}

const SECTIONS: Array<{
  key: string;
  title: string;
  icon: React.ElementType;
  color?: string;
  getMeetings: (g: ReturnType<typeof groupMeetings>) => Meeting[];
}> = [
  { key: 'unscheduled', title: 'Impromptu', icon: Play, color: 'text-primary', getMeetings: (g) => g.unscheduled },
  { key: 'today', title: 'Today', icon: Clock, color: 'text-primary', getMeetings: (g) => g.today },
  { key: 'tomorrow', title: 'Tomorrow', icon: Calendar, getMeetings: (g) => g.tomorrow },
  { key: 'upcoming', title: 'This Week', icon: Calendar, getMeetings: (g) => g.upcoming },
  { key: 'later', title: 'Later', icon: Calendar, color: 'text-muted-foreground', getMeetings: (g) => g.later },
  { key: 'past', title: 'Past', icon: CheckCircle, color: 'text-muted-foreground', getMeetings: (g) => g.past },
];

const MEETING_TYPE_ICONS: Record<MeetingType, React.ElementType> = {
  video_call: Calendar,
  phone_call: Phone,
  in_person: MapPin,
  other: Calendar,
};

function MeetingStatusBadge({ status }: { status: MeetingStatus }) {
  const colors: Record<MeetingStatus, string> = {
    scheduled: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    in_progress: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    completed: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    cancelled: 'bg-zinc-500/10 text-muted-foreground border-zinc-500/20',
    no_show: 'bg-red-500/10 text-red-400 border-red-500/20',
  };

  const labels: Record<MeetingStatus, string> = {
    scheduled: 'Scheduled',
    in_progress: 'In Progress',
    completed: 'Completed',
    cancelled: 'Cancelled',
    no_show: 'No Show',
  };

  return (
    <span className={cn('inline-flex px-2 py-0.5 text-xs font-medium rounded-md border', colors[status])}>
      {labels[status]}
    </span>
  );
}

export default function MeetingsListPage() {
  const [statusFilter, setStatusFilter] = useState<MeetingStatus | ''>('');
  const [typeFilter, setTypeFilter] = useState<MeetingType | ''>('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingMeeting, setEditingMeeting] = useState<Meeting | null>(null);
  const [selectedMeetingId, setSelectedMeetingId] = useState<string | null>(null);
  const [viewMode, setViewMode] = useState<MeetingViewMode>(() => {
    const saved = localStorage.getItem('meetings_view_mode');
    return (saved === 'cards' || saved === 'list') ? saved : 'list';
  });
  const [expandedSections, setExpandedSections] = useState<Set<string>>(
    new Set(['unscheduled', 'today', 'tomorrow', 'upcoming', 'later', 'past'])
  );

  const handleViewModeChange = (mode: MeetingViewMode) => {
    setViewMode(mode);
    localStorage.setItem('meetings_view_mode', mode);
  };

  // Open drawer and close edit modal (they should be mutually exclusive)
  const handleOpenDrawer = (meetingId: string) => {
    setEditingMeeting(null);
    setSelectedMeetingId(meetingId);
  };

  // Open edit modal and close drawer (they should be mutually exclusive)
  const handleOpenEditModal = (meeting: Meeting) => {
    setSelectedMeetingId(null);
    setEditingMeeting(meeting);
  };

  const { data, isLoading } = useMeetings({
    status: statusFilter || undefined,
    type: typeFilter || undefined,
    limit: 100,
    sortBy: 'startTime',
    sortOrder: 'asc',
  });

  const completeMeetingMutation = useCompleteMeeting();
  const cancelMeetingMutation = useCancelMeeting();
  const startMeetingMutation = useStartMeeting();

  const meetings = data?.meetings ?? [];
  const grouped = useMemo(() => groupMeetings(meetings), [meetings]);

  const toggleSection = (key: string) => {
    setExpandedSections((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  };

  const handleComplete = async (meetingId: string) => {
    try {
      await completeMeetingMutation.mutateAsync(meetingId);
      toast.success('Meeting completed');
    } catch {
      toast.error('Failed to complete meeting');
    }
  };

  const handleCancel = async (meetingId: string) => {
    try {
      await cancelMeetingMutation.mutateAsync(meetingId);
      toast.success('Meeting cancelled');
    } catch {
      toast.error('Failed to cancel meeting');
    }
  };

  const handleStart = async (meetingId: string) => {
    try {
      await startMeetingMutation.mutateAsync(meetingId);
      toast.success('Meeting started');
    } catch {
      toast.error('Failed to start meeting');
    }
  };

  return (
    <ModulePage
      title="Meetings"
      overflowHidden
      toolbarLeft={
        <FilterBar.ViewToggle
          value={viewMode === 'list' ? 'rows' : 'grid'}
          onChange={(v) => handleViewModeChange(v === 'rows' ? 'list' : 'cards')}
          options={['rows', 'grid']}
        />
      }
      toolbar={
        <FilterBar>
          <FilterBar.Select
            value={statusFilter}
            onChange={(v) => setStatusFilter(v as MeetingStatus | '')}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'scheduled', label: 'Scheduled' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'completed', label: 'Completed' },
              { value: 'cancelled', label: 'Cancelled' },
              { value: 'no_show', label: 'No Show' },
            ]}
          />
          <FilterBar.Select
            value={typeFilter}
            onChange={(v) => setTypeFilter(v as MeetingType | '')}
            options={[
              { value: '', label: 'All types' },
              { value: 'video_call', label: 'Video Call' },
              { value: 'phone_call', label: 'Phone Call' },
              { value: 'in_person', label: 'In Person' },
              { value: 'other', label: 'Other' },
            ]}
          />
        </FilterBar>
      }
      actions={
        <PageHeaderAction onClick={() => setShowCreateModal(true)} icon={Plus}>
          Schedule meeting
        </PageHeaderAction>
      }
    >
      <div className="h-full overflow-y-auto flex flex-col">
        {isLoading ? (
          <div className="flex justify-center py-12">
            <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
          </div>
        ) : meetings.length === 0 ? (
          <EmptyState
            icon="calendar"
            title="No meetings"
            description="Schedule a meeting to get started"
            action={{ label: 'Schedule meeting', onClick: () => setShowCreateModal(true) }}
          />
        ) : viewMode === 'cards' ? (
          /* Card View - Kanban style columns by time */
          <div className="flex-1 p-4">
          <div className="flex gap-4 overflow-x-auto pb-4">
            {SECTIONS.filter(s => s.key !== 'past').map(({ key, title, icon: Icon, color, getMeetings }) => {
              const sectionMeetings = getMeetings(grouped);
              return (
                <div
                  key={key}
                  className="flex-shrink-0 w-[300px] flex flex-col bg-card border border-border rounded-2xl shadow-sm"
                >
                  <div className="px-3 py-3 border-b border-border">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Icon className={cn('h-4 w-4', color ?? 'text-foreground')} />
                        <h3 className="text-[13px] font-semibold text-foreground">{title}</h3>
                      </div>
                      <span className="text-[12px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                        {sectionMeetings.length}
                      </span>
                    </div>
                  </div>

                  {/* Cards */}
                  <div className="flex-1 px-2 py-2 space-y-2 overflow-y-auto max-h-[calc(100vh-280px)] min-h-[200px]">
                    {sectionMeetings.map((meeting) => (
                      <MeetingCard
                        key={meeting._id}
                        meeting={meeting}
                        onOpen={() => handleOpenDrawer(meeting._id)}
                        onComplete={() => handleComplete(meeting._id)}
                        onCancel={() => handleCancel(meeting._id)}
                        onStart={() => handleStart(meeting._id)}
                        onEdit={() => handleOpenEditModal(meeting)}
                      />
                    ))}
                    {sectionMeetings.length === 0 && (
                      <div className="text-center py-8 text-xs text-muted-foreground">
                        No meetings
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
            <div className="flex-shrink-0 w-[300px] flex flex-col bg-card border border-border rounded-2xl shadow-sm opacity-80">
              <div className="px-3 py-3 border-b border-border">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-4 w-4 text-muted-foreground" />
                    <h3 className="text-[13px] font-semibold text-foreground">Past</h3>
                  </div>
                  <span className="text-[12px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                    {grouped.past.length}
                  </span>
                </div>
              </div>
              <div className="flex-1 px-2 py-2 space-y-2 overflow-y-auto max-h-[calc(100vh-280px)] min-h-[200px]">
                {grouped.past.slice(0, 10).map((meeting) => (
                  <MeetingCard
                    key={meeting._id}
                    meeting={meeting}
                    onOpen={() => handleOpenDrawer(meeting._id)}
                    onComplete={() => handleComplete(meeting._id)}
                    onCancel={() => handleCancel(meeting._id)}
                    onStart={() => handleStart(meeting._id)}
                    onEdit={() => handleOpenEditModal(meeting)}
                  />
                ))}
                {grouped.past.length > 10 && (
                  <p className="text-center py-2 text-xs text-muted-foreground">
                    +{grouped.past.length - 10} more
                  </p>
                )}
                {grouped.past.length === 0 && (
                  <div className="text-center py-8 text-xs text-muted-foreground">
                    No past meetings
                  </div>
                )}
              </div>
            </div>
          </div>
          </div>
        ) : (
          /* List View — same panel as Tasks */
          <div className="flex-1 overflow-y-auto">
            <ContentListPanel className="mx-4 mt-4">
              {SECTIONS.map(({ key, title, icon: Icon, color, getMeetings }) => {
                const sectionMeetings = getMeetings(grouped);
                const isExpanded = expandedSections.has(key);

                return (
                  <div key={key}>
                    <button
                      type="button"
                      onClick={() => toggleSection(key)}
                      className="list-row flex w-full items-center gap-2 text-left hover:bg-muted/30 transition-colors cursor-pointer"
                    >
                      {isExpanded ? (
                        <CaretDown className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <CaretRight className="h-4 w-4 text-muted-foreground" />
                      )}
                      <Icon className={cn('h-4 w-4', color ?? 'text-foreground')} />
                      <span className={cn('text-[13px] font-semibold', color ?? 'text-foreground')}>{title}</span>
                      <span className="text-[12px] text-muted-foreground bg-muted px-2 py-0.5 rounded-full">
                        {sectionMeetings.length}
                      </span>
                    </button>
                    {isExpanded && (
                      <>
                        {sectionMeetings.length === 0 ? (
                          <div className="list-row text-[13px] text-muted-foreground">
                            No meetings
                          </div>
                        ) : (
                          sectionMeetings.map((meeting) => (
                            <MeetingRow
                              key={meeting._id}
                              meeting={meeting}
                              onOpen={() => handleOpenDrawer(meeting._id)}
                              onComplete={() => handleComplete(meeting._id)}
                              onCancel={() => handleCancel(meeting._id)}
                              onStart={() => handleStart(meeting._id)}
                              onEdit={() => handleOpenEditModal(meeting)}
                            />
                          ))
                        )}
                      </>
                    )}
                  </div>
                );
              })}
            </ContentListPanel>
          </div>
        )}
      </div>

      <CreateMeetingModal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} />
      <EditMeetingModal
        meeting={editingMeeting}
        isOpen={!!editingMeeting}
        onClose={() => setEditingMeeting(null)}
      />
      <MeetingDrawer
        meetingId={selectedMeetingId}
        open={!!selectedMeetingId}
        onClose={() => setSelectedMeetingId(null)}
      />
    </ModulePage>
  );
}

function MeetingRow({
  meeting,
  onOpen,
  onComplete,
  onCancel,
  onStart,
  onEdit,
}: {
  meeting: Meeting;
  onOpen: () => void;
  onComplete: () => void;
  onCancel: () => void;
  onStart: () => void;
  onEdit: () => void;
}) {
  const TypeIcon = MEETING_TYPE_ICONS[meeting.type];
  const isPast = meeting.status === 'completed' || meeting.status === 'cancelled' || meeting.status === 'no_show';
  const hasSchedule = meeting.startTime && meeting.endTime;
  const startTime = meeting.startTime ? new Date(meeting.startTime) : null;
  const endTime = meeting.endTime ? new Date(meeting.endTime) : null;

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  // Build dropdown items based on meeting status
  const dropdownItems = [];
  // Always allow edit
  dropdownItems.push({ label: 'Edit Meeting', icon: <PencilSimple className="h-4 w-4" />, onClick: onEdit });
  if (meeting.status === 'scheduled') {
    dropdownItems.push({ label: 'Start Meeting', icon: <Play className="h-4 w-4" />, onClick: onStart });
    if (meeting.meetingLink) {
      dropdownItems.push({
        label: 'Join Meeting',
        icon: <LinkSimple className="h-4 w-4" />,
        onClick: () => window.open(meeting.meetingLink, '_blank'),
      });
    }
    dropdownItems.push({ label: 'Cancel Meeting', icon: <X className="h-4 w-4" />, onClick: onCancel, variant: 'danger' as const });
  }
  if (meeting.status === 'in_progress') {
    dropdownItems.push({ label: 'Complete Meeting', icon: <CheckCircle className="h-4 w-4" />, onClick: onComplete });
    dropdownItems.push({ label: 'Cancel Meeting', icon: <X className="h-4 w-4" />, onClick: onCancel, variant: 'danger' as const });
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onOpen}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpen();
        }
      }}
      className={cn(
        'list-row list-row--interactive group cursor-pointer transition-colors',
        isPast && 'opacity-60'
      )}
    >
      {/* Type Icon */}
      <div className={cn(
        'flex-shrink-0 flex h-7 w-7 items-center justify-center rounded-lg mr-3',
        meeting.type === 'video_call' && 'bg-blue-500/10 text-blue-400',
        meeting.type === 'phone_call' && 'bg-green-500/10 text-green-400',
        meeting.type === 'in_person' && 'bg-amber-500/10 text-amber-400',
        meeting.type === 'other' && 'bg-zinc-500/10 text-muted-foreground',
      )}>
        <TypeIcon className="h-4 w-4" weight="duotone" />
      </div>

      {/* Content - single line for list-row */}
      <div className="flex-1 min-w-0 flex items-center gap-2 truncate">
        <span
          className={cn(
            'text-[13px] font-medium truncate',
            isPast && 'text-muted-foreground'
          )}
        >
          {meeting.title}
        </span>
        <MeetingStatusBadge status={meeting.status} />
      </div>

      {hasSchedule && startTime && endTime ? (
        <div className="flex items-center gap-1.5 text-[12px] text-muted-foreground shrink-0">
          <Clock className="h-3 w-3 shrink-0" />
          {formatTime(startTime)} - {formatTime(endTime)}
        </div>
      ) : (
        <span className="text-[12px] text-primary shrink-0">Impromptu</span>
      )}

      {meeting.host && (
        <div className="hidden sm:flex items-center gap-1 text-[12px] text-muted-foreground shrink-0 w-24 truncate">
          <User className="h-3 w-3 shrink-0" />
          <span className="truncate">{meeting.host.firstName} {meeting.host.lastName}</span>
        </div>
      )}

      {/* Actions */}
      {dropdownItems.length > 0 && (
        <div onClick={(e) => e.stopPropagation()}>
          <Dropdown
            items={dropdownItems}
            trigger={
              <button
                type="button"
                className="p-1.5 rounded-lg hover:bg-muted/80 transition-colors opacity-0 group-hover:opacity-100"
              >
                <DotsThree className="h-4 w-4" weight="bold" />
              </button>
            }
          />
        </div>
      )}
    </div>
  );
}

// Card component for kanban-style view
function MeetingCard({
  meeting,
  onOpen,
  onComplete,
  onCancel,
  onStart,
  onEdit,
}: {
  meeting: Meeting;
  onOpen: () => void;
  onComplete: () => void;
  onCancel: () => void;
  onStart: () => void;
  onEdit: () => void;
}) {
  const TypeIcon = MEETING_TYPE_ICONS[meeting.type];
  const isPast = meeting.status === 'completed' || meeting.status === 'cancelled' || meeting.status === 'no_show';
  const hasSchedule = meeting.startTime && meeting.endTime;
  const startTime = meeting.startTime ? new Date(meeting.startTime) : null;
  const endTime = meeting.endTime ? new Date(meeting.endTime) : null;

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  return (
    <ContentCard
      onClick={onOpen}
      className={cn('group', isPast && 'opacity-70')}
      muted={isPast}
    >
      {/* Header with type icon and title */}
      <div className="flex items-start gap-3 mb-3">
        <div className={cn(
          'flex-shrink-0 flex h-9 w-9 items-center justify-center rounded-lg',
          meeting.type === 'video_call' && 'bg-blue-500/10 text-blue-400',
          meeting.type === 'phone_call' && 'bg-green-500/10 text-green-400',
          meeting.type === 'in_person' && 'bg-amber-500/10 text-amber-400',
          meeting.type === 'other' && 'bg-zinc-500/10 text-muted-foreground',
        )}>
          <TypeIcon className="h-4 w-4" weight="duotone" />
        </div>
        <div className="flex-1 min-w-0">
          <h4 className={cn(
            'text-sm font-semibold text-foreground leading-tight truncate',
            isPast && 'text-muted-foreground'
          )}>
            {meeting.title}
          </h4>
          <MeetingStatusBadge status={meeting.status} />
        </div>
        <div className="flex-shrink-0" onClick={(e) => e.stopPropagation()}>
          <Dropdown
            items={[
              { label: 'Edit', onClick: onEdit },
              ...(meeting.status === 'scheduled' ? [
                { label: 'Start Meeting', onClick: onStart },
                ...(meeting.meetingLink ? [{ label: 'Join Meeting', onClick: () => window.open(meeting.meetingLink, '_blank') }] : []),
                { label: 'Cancel', onClick: onCancel, variant: 'danger' as const },
              ] : []),
              ...(meeting.status === 'in_progress' ? [
                { label: 'Complete', onClick: onComplete },
                { label: 'Cancel', onClick: onCancel, variant: 'danger' as const },
              ] : []),
            ]}
            trigger={
              <button className="w-6 h-6 flex items-center justify-center hover:bg-accent rounded opacity-0 group-hover:opacity-100 transition-opacity">
                <DotsThree className="h-4 w-4 text-muted-foreground" weight="bold" />
              </button>
            }
          />
        </div>
      </div>

      {/* Schedule info */}
      {hasSchedule && startTime && endTime ? (
        <div className="space-y-1 mb-3">
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Calendar className="h-3.5 w-3.5" />
            <span>{formatDate(startTime)}</span>
          </div>
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Clock className="h-3.5 w-3.5" />
            <span>{formatTime(startTime)} - {formatTime(endTime)}</span>
          </div>
        </div>
      ) : (
        <div className="flex items-center gap-1.5 text-xs text-primary mb-3">
          <Play className="h-3.5 w-3.5" />
          <span>Impromptu</span>
        </div>
      )}

      {/* Location or meeting link */}
      {meeting.location && (
        <div className="flex items-center gap-1.5 text-xs text-muted-foreground mb-2">
          <MapPin className="h-3.5 w-3.5" />
          <span className="truncate">{meeting.location}</span>
        </div>
      )}
      {meeting.meetingLink && !meeting.location && (
        <div className="flex items-center gap-1.5 text-xs text-blue-400 mb-2">
          <LinkSimple className="h-3.5 w-3.5" />
          <span>Meeting link available</span>
        </div>
      )}

      {/* AI Summary */}
      {meeting.summary && (
        <div className="flex items-start gap-1.5 text-xs text-muted-foreground mb-2">
          <Sparkle className="h-3.5 w-3.5 flex-shrink-0 text-purple-400" />
          <span className="line-clamp-2">{meeting.summary}</span>
        </div>
      )}

      {/* Footer: attendees + host */}
      <div className="flex items-center justify-between pt-2 border-t border-border">
        {meeting.attendees && meeting.attendees.length > 0 ? (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <Users className="h-3.5 w-3.5" />
            <span>{meeting.attendees.length} attendee{meeting.attendees.length !== 1 ? 's' : ''}</span>
          </div>
        ) : (
          <div className="text-xs text-muted-foreground">No attendees</div>
        )}
        {meeting.host && (
          <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
            <div className="w-5 h-5 rounded-full bg-muted flex items-center justify-center text-[10px] font-medium text-foreground">
              {meeting.host.firstName?.[0]}{meeting.host.lastName?.[0]}
            </div>
          </div>
        )}
      </div>

      {/* Quick action buttons on hover */}
      {(meeting.status === 'scheduled' || meeting.status === 'in_progress') && (
        <div
          className="mt-3 pt-2 border-t border-border flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity"
          onClick={(e) => e.stopPropagation()}
        >
          {meeting.status === 'scheduled' && (
            <button
              type="button"
              onClick={onStart}
              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium bg-blue-500/15 text-blue-400 border border-blue-500/30 hover:bg-blue-500/25 transition-colors"
            >
              <Play className="h-3 w-3" weight="fill" />
              Start
            </button>
          )}
          {meeting.status === 'in_progress' && (
            <button
              type="button"
              onClick={onComplete}
              className="flex-1 flex items-center justify-center gap-1 px-2 py-1.5 rounded-lg text-xs font-medium bg-emerald-500/15 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/25 transition-colors"
            >
              <CheckCircle className="h-3 w-3" weight="fill" />
              Complete
            </button>
          )}
          {meeting.meetingLink && (
            <button
              type="button"
              onClick={() => window.open(meeting.meetingLink, '_blank')}
              className="w-8 h-8 flex items-center justify-center rounded-lg text-blue-400 hover:bg-blue-500/15 transition-colors"
              title="Join meeting"
            >
              <LinkSimple className="h-4 w-4" />
            </button>
          )}
        </div>
      )}
    </ContentCard>
  );
}

function CreateMeetingModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<MeetingType>('video_call');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [location, setLocation] = useState('');
  const [meetingLink, setMeetingLink] = useState('');
  const [addToCalendar, setAddToCalendar] = useState(true);

  const createMeetingMutation = useCreateMeetingWithCalendar();
  const generateGoogleMeetMutation = useGenerateGoogleMeetLink();

  // Check if meeting is scheduled (has date and time)
  const isScheduled = startDate && startTime && endTime;

  const handleGenerateGoogleMeet = async () => {
    try {
      const result = await generateGoogleMeetMutation.mutateAsync();
      setMeetingLink(result.meetingLink);
      setType('video_call');
      toast.success('Google Meet link generated');
    } catch {
      toast.error('Failed to generate Google Meet link');
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title) {
      toast.error('Please enter a meeting title');
      return;
    }

    // Build date/time if provided
    let startDateTime: string | undefined;
    let endDateTime: string | undefined;

    if (startDate && startTime) {
      startDateTime = new Date(`${startDate}T${startTime}`).toISOString();
    }
    if (startDate && endTime) {
      endDateTime = new Date(`${startDate}T${endTime}`).toISOString();
    }

    // Validate times if both are provided
    if (startDateTime && endDateTime && new Date(endDateTime) <= new Date(startDateTime)) {
      toast.error('End time must be after start time');
      return;
    }

    try {
      await createMeetingMutation.mutateAsync({
        title,
        description: description || undefined,
        type,
        startTime: startDateTime,
        endTime: endDateTime,
        location: location || undefined,
        meetingLink: meetingLink || undefined,
        // Only add to calendar if meeting is scheduled (not impromptu)
        addToCalendar: addToCalendar && !!startDateTime && !!endDateTime,
      });
      const successMessage = addToCalendar && startDateTime && endDateTime
        ? 'Meeting created and added to calendar'
        : 'Meeting created';
      toast.success(successMessage);
      onClose();
      // Reset form
      setTitle('');
      setDescription('');
      setType('video_call');
      setStartDate('');
      setStartTime('');
      setEndTime('');
      setLocation('');
      setMeetingLink('');
      setAddToCalendar(true);
    } catch {
      toast.error('Failed to create meeting');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Create Meeting" size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Title <span className="text-red-500">*</span>
          </label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Meeting title"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Description
          </label>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Meeting description (optional)"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Type
          </label>
          <Select
            value={type}
            onValueChange={(v) => setType(v as MeetingType)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="video_call">Video Call</SelectItem>
              <SelectItem value="phone_call">Phone Call</SelectItem>
              <SelectItem value="in_person">In Person</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-foreground mb-1.5">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              Date
            </label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="[color-scheme:dark]"
            />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-foreground mb-1.5">
              <Clock className="h-4 w-4 text-muted-foreground" />
              Start Time
            </label>
            <Input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="[color-scheme:dark]"
            />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-foreground mb-1.5">
              <Clock className="h-4 w-4 text-muted-foreground" />
              End Time
            </label>
            <Input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="[color-scheme:dark]"
            />
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Date and time are optional. Leave blank for impromptu meetings (won't be added to calendar).
        </p>

        {type === 'in_person' && (
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-foreground mb-1.5">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              Location
            </label>
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Meeting location"
            />
          </div>
        )}

        {(type === 'video_call' || type === 'phone_call') && (
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-foreground mb-1.5">
              <LinkSimple className="h-4 w-4 text-muted-foreground" />
              Meeting Link
            </label>
            <div className="flex gap-2">
              <Input
                value={meetingLink}
                onChange={(e) => setMeetingLink(e.target.value)}
                placeholder="https://meet.google.com/..."
                className="flex-1"
              />
              <Button
                type="button"
                variant="secondary"
                onClick={handleGenerateGoogleMeet}
                isLoading={generateGoogleMeetMutation.isPending}
                className="flex-shrink-0"
              >
                <VideoCamera className="h-4 w-4 mr-1.5 text-blue-400" />
                Add Google Meet
              </Button>
            </div>
            {meetingLink && meetingLink.includes('meet.google.com') && (
              <p className="text-xs text-green-500 mt-1 flex items-center gap-1">
                <CheckCircle className="h-3 w-3" />
                Google Meet link ready
              </p>
            )}
          </div>
        )}

        {/* Add to calendar checkbox - only shown for scheduled meetings */}
        {isScheduled && (
          <div className="flex items-center gap-2 p-3 rounded-lg bg-muted/50 border border-border">
            <input
              type="checkbox"
              id="addToCalendar"
              checked={addToCalendar}
              onChange={(e) => setAddToCalendar(e.target.checked)}
              className="h-4 w-4 rounded border-border bg-background text-primary focus:ring-primary"
            />
            <label htmlFor="addToCalendar" className="flex items-center gap-2 text-sm text-foreground cursor-pointer">
              <CalendarPlus className="h-4 w-4 text-blue-400" />
              Add to calendar
            </label>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={createMeetingMutation.isPending}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Create Meeting
          </Button>
        </div>
      </form>
    </Modal>
  );
}

function EditMeetingModal({
  meeting,
  isOpen,
  onClose,
}: {
  meeting: Meeting | null;
  isOpen: boolean;
  onClose: () => void;
}) {
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [type, setType] = useState<MeetingType>('other');
  const [startDate, setStartDate] = useState('');
  const [startTime, setStartTime] = useState('');
  const [endTime, setEndTime] = useState('');
  const [location, setLocation] = useState('');
  const [meetingLink, setMeetingLink] = useState('');

  const updateMeetingMutation = useUpdateMeeting();

  // Populate form when meeting changes
  useEffect(() => {
    if (meeting) {
      setTitle(meeting.title || '');
      setDescription(meeting.description || '');
      setType(meeting.type || 'other');
      setLocation(meeting.location || '');
      setMeetingLink(meeting.meetingLink || '');

      if (meeting.startTime) {
        const start = new Date(meeting.startTime);
        setStartDate(start.toISOString().split('T')[0]);
        setStartTime(start.toTimeString().slice(0, 5));
      } else {
        setStartDate('');
        setStartTime('');
      }

      if (meeting.endTime) {
        const end = new Date(meeting.endTime);
        setEndTime(end.toTimeString().slice(0, 5));
      } else {
        setEndTime('');
      }
    }
  }, [meeting?._id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!meeting || !title) {
      toast.error('Please enter a meeting title');
      return;
    }

    // Build date/time if provided
    let startDateTime: string | undefined;
    let endDateTime: string | undefined;

    if (startDate && startTime) {
      startDateTime = new Date(`${startDate}T${startTime}`).toISOString();
    }
    if (startDate && endTime) {
      endDateTime = new Date(`${startDate}T${endTime}`).toISOString();
    }

    // Validate times if both are provided
    if (startDateTime && endDateTime && new Date(endDateTime) <= new Date(startDateTime)) {
      toast.error('End time must be after start time');
      return;
    }

    try {
      await updateMeetingMutation.mutateAsync({
        _id: meeting._id,
        title,
        description: description || undefined,
        type,
        startTime: startDateTime,
        endTime: endDateTime,
        location: location || undefined,
        meetingLink: meetingLink || undefined,
      });
      toast.success('Meeting updated');
      onClose();
    } catch {
      toast.error('Failed to update meeting');
    }
  };

  if (!meeting) return null;

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Edit Meeting" size="md">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Title <span className="text-red-500">*</span>
          </label>
          <Input
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Meeting title"
            required
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Description
          </label>
          <Input
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Meeting description (optional)"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Type
          </label>
          <Select
            value={type}
            onValueChange={(v) => setType(v as MeetingType)}
          >
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="video_call">Video Call</SelectItem>
              <SelectItem value="phone_call">Phone Call</SelectItem>
              <SelectItem value="in_person">In Person</SelectItem>
              <SelectItem value="other">Other</SelectItem>
            </SelectContent>
          </Select>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-foreground mb-1.5">
              <Calendar className="h-4 w-4 text-muted-foreground" />
              Date
            </label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="[color-scheme:dark]"
            />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-foreground mb-1.5">
              <Clock className="h-4 w-4 text-muted-foreground" />
              Start Time
            </label>
            <Input
              type="time"
              value={startTime}
              onChange={(e) => setStartTime(e.target.value)}
              className="[color-scheme:dark]"
            />
          </div>
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-foreground mb-1.5">
              <Clock className="h-4 w-4 text-muted-foreground" />
              End Time
            </label>
            <Input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="[color-scheme:dark]"
            />
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Date and time are optional. Leave blank for impromptu meetings.
        </p>

        {type === 'in_person' && (
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-foreground mb-1.5">
              <MapPin className="h-4 w-4 text-muted-foreground" />
              Location
            </label>
            <Input
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Meeting location"
            />
          </div>
        )}

        {(type === 'video_call' || type === 'phone_call') && (
          <div>
            <label className="flex items-center gap-1.5 text-sm font-medium text-foreground mb-1.5">
              <LinkSimple className="h-4 w-4 text-muted-foreground" />
              Meeting Link
            </label>
            <Input
              value={meetingLink}
              onChange={(e) => setMeetingLink(e.target.value)}
              placeholder="https://zoom.us/j/..."
            />
          </div>
        )}

        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={updateMeetingMutation.isPending}
            leftIcon={<PencilSimple className="h-4 w-4" />}
          >
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}
