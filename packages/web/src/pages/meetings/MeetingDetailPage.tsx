import { useState, useCallback } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  useMeeting,
  useUpdateMeeting,
  useCompleteMeeting,
  useCancelMeeting,
  useStartMeeting,
  useDeleteMeeting,
  useGenerateMeetingSummary,
  type MeetingAgendaItem,
  type MeetingActionItem,
} from '../../services/meetings.api';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/input';
import { PageSectionPage } from '../../components/page-sections';
import { cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import type { MeetingStatus, MeetingType } from '@standard/shared';
import {
  ArrowLeft,
  Calendar,
  CaretDown,
  CaretRight,
  Check,
  CheckCircle,
  Circle,
  Clock,
  DotsThree,
  LinkSimple,
  ListChecks,
  MapPin,
  NotePencil,
  PencilSimple,
  Phone,
  Play,
  Plus,
  Sparkle,
  Trash,
  User,
  Users,
  VideoCamera,
  X,
} from '@phosphor-icons/react';
import { Dropdown } from '../../components/ui/Dropdown';

const MEETING_TYPE_ICONS: Record<MeetingType, React.ElementType> = {
  video_call: Calendar,
  phone_call: Phone,
  in_person: MapPin,
  other: Calendar,
};

const MEETING_TYPE_LABELS: Record<MeetingType, string> = {
  video_call: 'Video Call',
  phone_call: 'Phone Call',
  in_person: 'In Person',
  other: 'Other',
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
    <span className={cn('inline-flex px-3 py-1 text-sm font-medium rounded-lg border', colors[status])}>
      {labels[status]}
    </span>
  );
}

// Agenda Item Component
function AgendaItemRow({
  item,
  onUpdate,
  onDelete,
}: {
  item: MeetingAgendaItem;
  onUpdate: (updates: Partial<MeetingAgendaItem>) => void;
  onDelete: () => void;
}) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(item.title);
  const [editNotes, setEditNotes] = useState(item.notes || '');

  const handleSave = () => {
    onUpdate({ title: editTitle, notes: editNotes });
    setIsEditing(false);
  };

  return (
    <div className="group">
      <div className="flex items-start gap-3 py-2 px-3 rounded-lg hover:bg-accent/50 transition-colors">
        <button
          type="button"
          onClick={() => onUpdate({ completed: !item.completed })}
          className={cn(
            'mt-0.5 flex-shrink-0 h-5 w-5 rounded-full border-2 flex items-center justify-center transition-colors',
            item.completed
              ? 'bg-emerald-500 border-emerald-500'
              : 'border-zinc-600 hover:border-emerald-500'
          )}
        >
          {item.completed && <Check className="h-3 w-3 text-foreground" weight="bold" />}
        </button>

        <div className="flex-1 min-w-0">
          {isEditing ? (
            <div className="space-y-2">
              <Input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                autoFocus
              />
              <textarea
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Add notes..."
                className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                rows={3}
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSave}>Save</Button>
                <Button size="sm" variant="secondary" onClick={() => setIsEditing(false)}>Cancel</Button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setIsExpanded(!isExpanded)}
                  className="text-muted-foreground hover:text-foreground"
                >
                  {isExpanded ? (
                    <CaretDown className="h-3.5 w-3.5" />
                  ) : (
                    <CaretRight className="h-3.5 w-3.5" />
                  )}
                </button>
                <span
                  className={cn(
                    'text-sm font-medium',
                    item.completed ? 'text-muted-foreground line-through' : 'text-foreground'
                  )}
                >
                  {item.title}
                </span>
                {item.duration && (
                  <span className="text-xs text-muted-foreground bg-muted px-2 py-0.5 rounded">
                    {item.duration} min
                  </span>
                )}
              </div>
              {isExpanded && item.notes && (
                <p className="mt-2 text-sm text-muted-foreground whitespace-pre-wrap pl-5">
                  {item.notes}
                </p>
              )}
            </>
          )}
        </div>

        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
          <button
            type="button"
            onClick={() => setIsEditing(true)}
            className="p-1 text-muted-foreground hover:text-foreground rounded"
          >
            <NotePencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="p-1 text-muted-foreground hover:text-red-400 rounded"
          >
            <Trash className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  );
}

// Action Item Component
function ActionItemRow({
  item,
  onUpdate,
  onDelete,
}: {
  item: MeetingActionItem;
  onUpdate: (updates: Partial<MeetingActionItem>) => void;
  onDelete: () => void;
}) {
  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState(item.title);
  const [editAssigneeName, setEditAssigneeName] = useState(item.assigneeName || '');

  const handleSave = () => {
    onUpdate({ title: editTitle, assigneeName: editAssigneeName });
    setIsEditing(false);
  };

  const priorityColors = {
    low: 'bg-zinc-500/10 text-muted-foreground border-zinc-500/20',
    medium: 'bg-amber-500/10 text-amber-400 border-amber-500/20',
    high: 'bg-red-500/10 text-red-400 border-red-500/20',
  };

  const statusColors = {
    pending: 'border-zinc-600',
    in_progress: 'border-amber-500 bg-amber-500/20',
    completed: 'border-emerald-500 bg-emerald-500',
  };

  return (
    <div className="group flex items-start gap-3 py-2 px-3 rounded-lg hover:bg-accent/50 transition-colors">
      <button
        type="button"
        onClick={() => {
          const nextStatus = item.status === 'completed' ? 'pending' : 'completed';
          onUpdate({
            status: nextStatus,
            completedAt: nextStatus === 'completed' ? new Date() : undefined,
          });
        }}
        className={cn(
          'mt-0.5 flex-shrink-0 h-5 w-5 rounded-full border-2 flex items-center justify-center transition-colors',
          statusColors[item.status]
        )}
      >
        {item.status === 'completed' && <Check className="h-3 w-3 text-foreground" weight="bold" />}
      </button>

      <div className="flex-1 min-w-0">
        {isEditing ? (
          <div className="space-y-2">
            <Input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="Action item..."
              autoFocus
            />
            <Input
              value={editAssigneeName}
              onChange={(e) => setEditAssigneeName(e.target.value)}
              placeholder="Assignee name..."
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={handleSave}>Save</Button>
              <Button size="sm" variant="secondary" onClick={() => setIsEditing(false)}>Cancel</Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={cn(
                'text-sm font-medium',
                item.status === 'completed' ? 'text-muted-foreground line-through' : 'text-foreground'
              )}
            >
              {item.title}
            </span>
            {item.assigneeName && (
              <span className="text-xs text-muted-foreground">
                @{item.assigneeName}
              </span>
            )}
            <span className={cn('text-xs px-2 py-0.5 rounded border', priorityColors[item.priority])}>
              {item.priority}
            </span>
            {item.dueDate && (
              <span className="text-xs text-muted-foreground flex items-center gap-1">
                <Calendar className="h-3 w-3" />
                {new Date(item.dueDate).toLocaleDateString()}
              </span>
            )}
          </div>
        )}
      </div>

      <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
        <Dropdown
          items={[
            { label: 'Low Priority', onClick: () => onUpdate({ priority: 'low' }) },
            { label: 'Medium Priority', onClick: () => onUpdate({ priority: 'medium' }) },
            { label: 'High Priority', onClick: () => onUpdate({ priority: 'high' }) },
          ]}
          trigger={
            <button type="button" className="p-1 text-muted-foreground hover:text-foreground rounded">
              <DotsThree className="h-4 w-4" weight="bold" />
            </button>
          }
        />
        <button
          type="button"
          onClick={() => setIsEditing(true)}
          className="p-1 text-muted-foreground hover:text-foreground rounded"
        >
          <NotePencil className="h-4 w-4" />
        </button>
        <button
          type="button"
          onClick={onDelete}
          className="p-1 text-muted-foreground hover:text-red-400 rounded"
        >
          <Trash className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default function MeetingDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const { data: meeting, isLoading } = useMeeting(id!);
  const updateMeetingMutation = useUpdateMeeting();
  const completeMeetingMutation = useCompleteMeeting();
  const cancelMeetingMutation = useCancelMeeting();
  const startMeetingMutation = useStartMeeting();
  const deleteMeetingMutation = useDeleteMeeting();
  const generateSummaryMutation = useGenerateMeetingSummary();

  const [showAddAgenda, setShowAddAgenda] = useState(false);
  const [newAgendaTitle, setNewAgendaTitle] = useState('');
  const [showAddAction, setShowAddAction] = useState(false);
  const [newActionTitle, setNewActionTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [summary, setSummary] = useState('');
  const [isEditingNotes, setIsEditingNotes] = useState(false);
  const [isEditingSummary, setIsEditingSummary] = useState(false);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');

  // Sync notes/summary with meeting data
  const currentNotes = meeting?.notes || '';
  const currentSummary = meeting?.summary || '';

  const handleStart = async () => {
    try {
      await startMeetingMutation.mutateAsync(id!);
      toast.success('Meeting started');
    } catch {
      toast.error('Failed to start meeting');
    }
  };

  const handleComplete = async () => {
    try {
      await completeMeetingMutation.mutateAsync(id!);
      toast.success('Meeting completed');
    } catch {
      toast.error('Failed to complete meeting');
    }
  };

  const handleCancel = async () => {
    try {
      await cancelMeetingMutation.mutateAsync(id!);
      toast.success('Meeting cancelled');
    } catch {
      toast.error('Failed to cancel meeting');
    }
  };

  const handleDelete = async () => {
    if (!confirm('Are you sure you want to delete this meeting?')) return;
    try {
      await deleteMeetingMutation.mutateAsync(id!);
      toast.success('Meeting deleted');
      navigate('/meetings');
    } catch {
      toast.error('Failed to delete meeting');
    }
  };

  const handleSaveTitle = async () => {
    if (!editedTitle.trim() || editedTitle.trim() === meeting?.title) {
      setIsEditingTitle(false);
      return;
    }
    try {
      await updateMeetingMutation.mutateAsync({
        _id: id!,
        title: editedTitle.trim(),
      });
      toast.success('Meeting title updated');
      setIsEditingTitle(false);
    } catch {
      toast.error('Failed to update title');
    }
  };

  // Agenda handlers
  const handleAddAgendaItem = useCallback(async () => {
    if (!newAgendaTitle.trim() || !meeting) return;

    const newItem: MeetingAgendaItem = {
      id: crypto.randomUUID(),
      title: newAgendaTitle.trim(),
      order: (meeting.agenda?.length || 0),
      completed: false,
    };

    try {
      await updateMeetingMutation.mutateAsync({
        _id: id!,
        agenda: [...(meeting.agenda || []), newItem],
      });
      setNewAgendaTitle('');
      setShowAddAgenda(false);
    } catch {
      toast.error('Failed to add agenda item');
    }
  }, [id, meeting, newAgendaTitle, updateMeetingMutation]);

  const handleUpdateAgendaItem = useCallback(async (itemId: string, updates: Partial<MeetingAgendaItem>) => {
    if (!meeting) return;

    const updatedAgenda = meeting.agenda?.map((item) =>
      item.id === itemId ? { ...item, ...updates } : item
    ) || [];

    try {
      await updateMeetingMutation.mutateAsync({
        _id: id!,
        agenda: updatedAgenda,
      });
    } catch {
      toast.error('Failed to update agenda item');
    }
  }, [id, meeting, updateMeetingMutation]);

  const handleDeleteAgendaItem = useCallback(async (itemId: string) => {
    if (!meeting) return;

    const updatedAgenda = meeting.agenda?.filter((item) => item.id !== itemId) || [];

    try {
      await updateMeetingMutation.mutateAsync({
        _id: id!,
        agenda: updatedAgenda,
      });
    } catch {
      toast.error('Failed to delete agenda item');
    }
  }, [id, meeting, updateMeetingMutation]);

  // Action item handlers
  const handleAddActionItem = useCallback(async () => {
    if (!newActionTitle.trim() || !meeting) return;

    const newItem: MeetingActionItem = {
      id: crypto.randomUUID(),
      title: newActionTitle.trim(),
      priority: 'medium',
      status: 'pending',
      createdAt: new Date(),
    };

    try {
      await updateMeetingMutation.mutateAsync({
        _id: id!,
        actionItems: [...(meeting.actionItems || []), newItem],
      });
      setNewActionTitle('');
      setShowAddAction(false);
    } catch {
      toast.error('Failed to add action item');
    }
  }, [id, meeting, newActionTitle, updateMeetingMutation]);

  const handleUpdateActionItem = useCallback(async (itemId: string, updates: Partial<MeetingActionItem>) => {
    if (!meeting) return;

    const updatedActionItems = meeting.actionItems?.map((item) =>
      item.id === itemId ? { ...item, ...updates } : item
    ) || [];

    try {
      await updateMeetingMutation.mutateAsync({
        _id: id!,
        actionItems: updatedActionItems,
      });
    } catch {
      toast.error('Failed to update action item');
    }
  }, [id, meeting, updateMeetingMutation]);

  const handleDeleteActionItem = useCallback(async (itemId: string) => {
    if (!meeting) return;

    const updatedActionItems = meeting.actionItems?.filter((item) => item.id !== itemId) || [];

    try {
      await updateMeetingMutation.mutateAsync({
        _id: id!,
        actionItems: updatedActionItems,
      });
    } catch {
      toast.error('Failed to delete action item');
    }
  }, [id, meeting, updateMeetingMutation]);

  // Notes and summary handlers
  const handleSaveNotes = useCallback(async () => {
    try {
      await updateMeetingMutation.mutateAsync({
        _id: id!,
        notes,
      });
      setIsEditingNotes(false);
      toast.success('Notes saved');
    } catch {
      toast.error('Failed to save notes');
    }
  }, [id, notes, updateMeetingMutation]);

  const handleSaveSummary = useCallback(async () => {
    try {
      await updateMeetingMutation.mutateAsync({
        _id: id!,
        summary,
      });
      setIsEditingSummary(false);
      toast.success('Summary saved');
    } catch {
      toast.error('Failed to save summary');
    }
  }, [id, summary, updateMeetingMutation]);

  const handleGenerateSummary = useCallback(async () => {
    try {
      await generateSummaryMutation.mutateAsync(id!);
      toast.success('Summary generated');
    } catch {
      toast.error('Failed to generate summary');
    }
  }, [id, generateSummaryMutation]);

  if (isLoading) {
    return (
      <PageSectionPage className="h-full min-h-0 flex flex-col bg-background">
        <div className="flex-1 flex items-center justify-center">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
        </div>
      </PageSectionPage>
    );
  }

  if (!meeting) {
    return (
      <PageSectionPage className="h-full min-h-0 flex flex-col bg-background">
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center">
            <h2 className="text-xl font-semibold text-foreground mb-2">Meeting not found</h2>
            <Button variant="secondary" onClick={() => navigate('/meetings')}>
              Back to Meetings
            </Button>
          </div>
        </div>
      </PageSectionPage>
    );
  }

  const TypeIcon = MEETING_TYPE_ICONS[meeting.type];
  const hasSchedule = meeting.startTime && meeting.endTime;
  const startTime = meeting.startTime ? new Date(meeting.startTime) : null;
  const endTime = meeting.endTime ? new Date(meeting.endTime) : null;

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const formatDate = (date: Date) => {
    return date.toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
  };

  const agendaProgress = meeting.agenda?.length
    ? Math.round((meeting.agenda.filter((a) => a.completed).length / meeting.agenda.length) * 100)
    : 0;

  const actionProgress = meeting.actionItems?.length
    ? Math.round((meeting.actionItems.filter((a) => a.status === 'completed').length / meeting.actionItems.length) * 100)
    : 0;

  return (
    <PageSectionPage className="h-full min-h-0 flex flex-col bg-background">
      <div className="px-6 pt-4 pb-3 flex-shrink-0 bg-background border-b border-border">
        <button
          onClick={() => navigate('/meetings')}
          className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="h-5 w-5" />
          <span>Back to Meetings</span>
        </button>
      </div>

      <div className="flex-1 min-h-0 overflow-y-auto px-6 py-6 bg-background">
        <div className="max-w-4xl mx-auto">
          {/* Header */}
          <div className="mb-6">
            <div className="flex items-start gap-4">
              <div className={cn(
                'flex-shrink-0 flex h-14 w-14 items-center justify-center rounded-2xl',
                meeting.type === 'video_call' && 'bg-zinc-500/10 text-muted-foreground',
                meeting.type === 'phone_call' && 'bg-green-500/10 text-green-400',
                meeting.type === 'in_person' && 'bg-amber-500/10 text-amber-400',
                meeting.type === 'other' && 'bg-zinc-500/10 text-muted-foreground',
              )}>
                <TypeIcon className="h-7 w-7" weight="duotone" />
              </div>
              <div className="flex-1">
                {isEditingTitle ? (
                  <div className="flex items-center gap-2 mb-2">
                    <Input
                      value={editedTitle}
                      onChange={(e) => setEditedTitle(e.target.value)}
                      className="text-xl font-bold h-10"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleSaveTitle();
                        if (e.key === 'Escape') setIsEditingTitle(false);
                      }}
                    />
                    <Button
                      size="sm"
                      onClick={handleSaveTitle}
                      isLoading={updateMeetingMutation.isPending}
                    >
                      <Check className="h-4 w-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => setIsEditingTitle(false)}
                    >
                      <X className="h-4 w-4" />
                    </Button>
                  </div>
                ) : (
                  <div className="flex items-center gap-2 mb-2 group">
                    <h1 className="text-2xl font-bold text-foreground">{meeting.title}</h1>
                    <button
                      onClick={() => {
                        setEditedTitle(meeting.title);
                        setIsEditingTitle(true);
                      }}
                      className="p-1 text-muted-foreground hover:text-foreground opacity-0 group-hover:opacity-100 transition-opacity"
                      title="Edit title"
                    >
                      <PencilSimple className="h-4 w-4" />
                    </button>
                  </div>
                )}
                <div className="flex items-center gap-3 flex-wrap">
                  <MeetingStatusBadge status={meeting.status} />
                  {hasSchedule && startTime && endTime ? (
                    <>
                      <span className="text-sm text-muted-foreground flex items-center gap-1">
                        <Calendar className="h-4 w-4" />
                        {formatDate(startTime)}
                      </span>
                      <span className="text-sm text-muted-foreground flex items-center gap-1">
                        <Clock className="h-4 w-4" />
                        {formatTime(startTime)} - {formatTime(endTime)}
                      </span>
                    </>
                  ) : (
                    <span className="text-sm text-primary flex items-center gap-1">
                      <Play className="h-4 w-4" />
                      Impromptu
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* Actions */}
          <div className="flex flex-wrap gap-3 mb-8">
            {meeting.status === 'scheduled' && (
              <>
                <Button type="button" onClick={handleStart} leftIcon={<Play className="h-4 w-4" />}>
                  Start Meeting
                </Button>
                {meeting.meetingLink && (
                  <Button
                    type="button"
                    variant="secondary"
                    onClick={() => window.open(meeting.meetingLink, '_blank')}
                    leftIcon={<LinkSimple className="h-4 w-4" />}
                  >
                    Join Meeting
                  </Button>
                )}
              </>
            )}
            {meeting.status === 'in_progress' && (
              <Button type="button" onClick={handleComplete} leftIcon={<CheckCircle className="h-4 w-4" />}>
                Complete Meeting
              </Button>
            )}
            {(meeting.status === 'scheduled' || meeting.status === 'in_progress') && (
              <Button type="button" variant="secondary" onClick={handleCancel} leftIcon={<X className="h-4 w-4" />}>
                Cancel
              </Button>
            )}
            <Button
              type="button"
              variant="ghost"
              onClick={handleDelete}
              leftIcon={<Trash className="h-4 w-4" />}
              className="text-destructive hover:text-destructive"
            >
              Delete
            </Button>
          </div>

          {/* Main content grid - Notion-like layout */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Left column - Agenda & Action Items */}
            <div className="lg:col-span-2 space-y-6">
              {/* Agenda Section */}
              <div className="bg-card/50 rounded-xl border border-border overflow-hidden">
                <div className="px-5 py-4 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <ListChecks className="h-5 w-5 text-blue-400" />
                    <h3 className="text-sm font-semibold text-foreground">Agenda</h3>
                    {meeting.agenda && meeting.agenda.length > 0 && (
                      <span className={cn(
                        'text-xs px-2 py-0.5 rounded-full',
                        agendaProgress === 100
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-muted text-muted-foreground'
                      )}>
                        {agendaProgress}% complete
                      </span>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowAddAgenda(true)}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    Add
                  </Button>
                </div>
                <div className="p-2">
                  {meeting.agenda && meeting.agenda.length > 0 ? (
                    <div className="space-y-1">
                      {meeting.agenda
                        .sort((a, b) => a.order - b.order)
                        .map((item) => (
                          <AgendaItemRow
                            key={item.id}
                            item={item}
                            onUpdate={(updates) => handleUpdateAgendaItem(item.id, updates)}
                            onDelete={() => handleDeleteAgendaItem(item.id)}
                          />
                        ))}
                    </div>
                  ) : (
                    <div className="py-8 text-center">
                      <Circle className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">No agenda items yet</p>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="mt-2"
                        onClick={() => setShowAddAgenda(true)}
                      >
                        Add your first item
                      </Button>
                    </div>
                  )}
                  {showAddAgenda && (
                    <div className="mt-2 px-3 py-2 flex items-center gap-2">
                      <Input
                        value={newAgendaTitle}
                        onChange={(e) => setNewAgendaTitle(e.target.value)}
                        placeholder="Add agenda item..."
                        className="flex-1"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddAgendaItem();
                          if (e.key === 'Escape') {
                            setShowAddAgenda(false);
                            setNewAgendaTitle('');
                          }
                        }}
                      />
                      <Button size="sm" onClick={handleAddAgendaItem}>Add</Button>
                      <Button size="sm" variant="ghost" onClick={() => {
                        setShowAddAgenda(false);
                        setNewAgendaTitle('');
                      }}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Items Section */}
              <div className="bg-card/50 rounded-xl border border-border overflow-hidden">
                <div className="px-5 py-4 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <CheckCircle className="h-5 w-5 text-emerald-400" />
                    <h3 className="text-sm font-semibold text-foreground">Action Items</h3>
                    {meeting.actionItems && meeting.actionItems.length > 0 && (
                      <span className={cn(
                        'text-xs px-2 py-0.5 rounded-full',
                        actionProgress === 100
                          ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                          : 'bg-muted text-muted-foreground'
                      )}>
                        {actionProgress}% complete
                      </span>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowAddAction(true)}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    Add
                  </Button>
                </div>
                <div className="p-2">
                  {meeting.actionItems && meeting.actionItems.length > 0 ? (
                    <div className="space-y-1">
                      {meeting.actionItems.map((item) => (
                        <ActionItemRow
                          key={item.id}
                          item={item}
                          onUpdate={(updates) => handleUpdateActionItem(item.id, updates)}
                          onDelete={() => handleDeleteActionItem(item.id)}
                        />
                      ))}
                    </div>
                  ) : (
                    <div className="py-8 text-center">
                      <CheckCircle className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">No action items yet</p>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="mt-2"
                        onClick={() => setShowAddAction(true)}
                      >
                        Add your first action item
                      </Button>
                    </div>
                  )}
                  {showAddAction && (
                    <div className="mt-2 px-3 py-2 flex items-center gap-2">
                      <Input
                        value={newActionTitle}
                        onChange={(e) => setNewActionTitle(e.target.value)}
                        placeholder="Add action item..."
                        className="flex-1"
                        autoFocus
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleAddActionItem();
                          if (e.key === 'Escape') {
                            setShowAddAction(false);
                            setNewActionTitle('');
                          }
                        }}
                      />
                      <Button size="sm" onClick={handleAddActionItem}>Add</Button>
                      <Button size="sm" variant="ghost" onClick={() => {
                        setShowAddAction(false);
                        setNewActionTitle('');
                      }}>
                        <X className="h-4 w-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Notes Section */}
              <div className="bg-card/50 rounded-xl border border-border overflow-hidden">
                <div className="px-5 py-4 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <NotePencil className="h-5 w-5 text-amber-400" />
                    <h3 className="text-sm font-semibold text-foreground">Meeting Notes</h3>
                  </div>
                  {!isEditingNotes && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setNotes(currentNotes);
                        setIsEditingNotes(true);
                      }}
                    >
                      Edit
                    </Button>
                  )}
                </div>
                <div className="p-5">
                  {isEditingNotes ? (
                    <div className="space-y-3">
                      <textarea
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        placeholder="Add your meeting notes here..."
                        className="w-full bg-input border border-border rounded-lg px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none min-h-[200px]"
                        autoFocus
                      />
                      <div className="flex gap-2">
                        <Button size="sm" onClick={handleSaveNotes}>Save Notes</Button>
                        <Button size="sm" variant="secondary" onClick={() => setIsEditingNotes(false)}>Cancel</Button>
                      </div>
                    </div>
                  ) : currentNotes ? (
                    <p className="text-sm text-foreground whitespace-pre-wrap">{currentNotes}</p>
                  ) : (
                    <div className="text-center py-8">
                      <NotePencil className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground">No notes yet</p>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="mt-2"
                        onClick={() => {
                          setNotes('');
                          setIsEditingNotes(true);
                        }}
                      >
                        Add notes
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Right column - Details & Summary */}
            <div className="space-y-6">
              {/* Summary Card */}
              <div className="bg-card/50 rounded-xl border border-border overflow-hidden">
                <div className="px-5 py-4 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <Sparkle className="h-5 w-5 text-purple-400" />
                    <h3 className="text-sm font-semibold text-foreground">Summary</h3>
                  </div>
                  {!isEditingSummary && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setSummary(currentSummary);
                        setIsEditingSummary(true);
                      }}
                    >
                      Edit
                    </Button>
                  )}
                </div>
                <div className="p-5">
                  {isEditingSummary ? (
                    <div className="space-y-3">
                      <textarea
                        value={summary}
                        onChange={(e) => setSummary(e.target.value)}
                        placeholder="Add a meeting summary..."
                        className="w-full bg-input border border-border rounded-lg px-4 py-3 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none min-h-[120px]"
                        autoFocus
                      />
                      <div className="flex gap-2">
                        <Button size="sm" onClick={handleSaveSummary}>Save</Button>
                        <Button size="sm" variant="secondary" onClick={() => setIsEditingSummary(false)}>Cancel</Button>
                      </div>
                    </div>
                  ) : currentSummary ? (
                    <div className="space-y-3">
                      <p className="text-sm text-foreground whitespace-pre-wrap">{currentSummary}</p>
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={handleGenerateSummary}
                        disabled={generateSummaryMutation.isPending}
                        leftIcon={<Sparkle className="h-4 w-4" />}
                        className="w-full"
                      >
                        {generateSummaryMutation.isPending ? 'Regenerating...' : 'Regenerate Summary'}
                      </Button>
                    </div>
                  ) : (
                    <div className="text-center py-4">
                      <Sparkle className="h-8 w-8 text-muted-foreground mx-auto mb-2" />
                      <p className="text-sm text-muted-foreground mb-3">No summary yet</p>
                      <Button
                        size="sm"
                        onClick={handleGenerateSummary}
                        disabled={generateSummaryMutation.isPending}
                        leftIcon={<Sparkle className="h-4 w-4" />}
                        className="bg-purple-600 hover:bg-purple-700 text-white"
                      >
                        {generateSummaryMutation.isPending ? 'Generating...' : 'Create Summary'}
                      </Button>
                    </div>
                  )}
                </div>
              </div>

              {/* Host */}
              {meeting.host && (
                <div className="bg-card/50 rounded-xl border border-border p-5">
                  <h3 className="text-sm font-medium text-muted-foreground mb-4">Host</h3>
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                      <User className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <div className="font-medium text-foreground">
                        {meeting.host.firstName} {meeting.host.lastName}
                      </div>
                      <div className="text-sm text-muted-foreground">{meeting.host.email}</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Attendees */}
              {meeting.attendees && meeting.attendees.length > 0 && (
                <div className="bg-card/50 rounded-xl border border-border p-5">
                  <h3 className="text-sm font-medium text-muted-foreground mb-4">
                    Attendees ({meeting.attendees.length})
                  </h3>
                  <div className="space-y-3">
                    {meeting.attendees.map((attendee, index) => (
                      <div key={index} className="flex items-center gap-3">
                        <div className="h-8 w-8 rounded-full bg-muted flex items-center justify-center">
                          <Users className="h-4 w-4 text-muted-foreground" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <div className="text-sm font-medium text-foreground truncate">
                            {attendee.name || attendee.email || 'Unknown'}
                          </div>
                          {attendee.email && attendee.name && (
                            <div className="text-xs text-muted-foreground truncate">{attendee.email}</div>
                          )}
                        </div>
                        <span className={cn(
                          'text-xs px-2 py-0.5 rounded-full',
                          attendee.status === 'accepted' && 'bg-emerald-500/10 text-emerald-400',
                          attendee.status === 'declined' && 'bg-red-500/10 text-red-400',
                          attendee.status === 'tentative' && 'bg-amber-500/10 text-amber-400',
                          attendee.status === 'pending' && 'bg-zinc-500/10 text-muted-foreground',
                        )}>
                          {attendee.status}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Location / Link */}
              {(meeting.location || meeting.meetingLink) && (
                <div className="bg-card/50 rounded-xl border border-border p-5">
                  <h3 className="text-sm font-medium text-muted-foreground mb-4">Location</h3>
                  <div className="space-y-3">
                    {meeting.location && (
                      <div className="flex items-center gap-3 text-foreground">
                        <MapPin className="h-5 w-5 text-muted-foreground" />
                        <span className="text-sm">{meeting.location}</span>
                      </div>
                    )}
                    {meeting.meetingLink && (
                      <div className="flex items-center gap-3">
                        <LinkSimple className="h-5 w-5 text-muted-foreground" />
                        <a
                          href={meeting.meetingLink}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-sm text-primary hover:underline truncate"
                        >
                          {meeting.meetingLink}
                        </a>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Description */}
              {meeting.description && (
                <div className="bg-card/50 rounded-xl border border-border p-5">
                  <h3 className="text-sm font-medium text-muted-foreground mb-4">Description</h3>
                  <p className="text-sm text-foreground whitespace-pre-wrap">{meeting.description}</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </PageSectionPage>
  );
}
