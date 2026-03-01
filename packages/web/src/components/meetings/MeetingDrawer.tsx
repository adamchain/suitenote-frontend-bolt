import { useState, useCallback } from 'react';
import {
  useMeeting,
  useStartMeeting,
  useCompleteMeeting,
  useCancelMeeting,
  useUpdateMeeting,
  useGenerateGoogleMeetLink,
  useGenerateMeetingSummary,
  type MeetingAgendaItem,
  type MeetingActionItem,
} from '../../services/meetings.api';
import { RightDrawer, DrawerSection } from '../ui/RightDrawer';
import { Button } from '../ui/Button';
import { Modal, ModalHeader, ModalTitle, ModalBody, ModalFooter } from '../ui/Modal';
import { Input } from '../ui/input';
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from '../ui/select';
import { cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { Dropdown } from '../ui/Dropdown';
import type { MeetingStatus, MeetingType } from '@standard/shared';
import {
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
  Pencil,
  Phone,
  Play,
  Plus,
  Sparkle,
  Trash,
  User,
  Users,
  VideoCamera,
} from '@phosphor-icons/react';

/**
 * MeetingDrawer - Meeting details viewer in drawer
 *
 * Opens meeting details in a right drawer without navigating away.
 * Similar to TaskDrawer pattern.
 */

interface MeetingDrawerProps {
  meetingId: string | null;
  open: boolean;
  onClose: () => void;
}

const MEETING_TYPE_ICONS: Record<MeetingType, React.ElementType> = {
  video_call: VideoCamera,
  phone_call: Phone,
  in_person: MapPin,
  other: Calendar,
};

const statusConfig: Record<MeetingStatus, { bg: string; text: string; label: string }> = {
  scheduled: { bg: 'bg-blue-100 dark:bg-blue-500/20', text: 'text-blue-700 dark:text-blue-400', label: 'Scheduled' },
  in_progress: { bg: 'bg-amber-100 dark:bg-amber-500/20', text: 'text-amber-700 dark:text-amber-400', label: 'In Progress' },
  completed: { bg: 'bg-green-100 dark:bg-green-500/20', text: 'text-green-700 dark:text-green-400', label: 'Completed' },
  cancelled: { bg: 'bg-zinc-100 dark:bg-zinc-500/20', text: 'text-zinc-700 dark:text-muted-foreground', label: 'Cancelled' },
  no_show: { bg: 'bg-red-100 dark:bg-red-500/20', text: 'text-red-700 dark:text-red-400', label: 'No Show' },
};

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
    onUpdate({ title: editTitle, notes: editNotes || undefined });
    setIsEditing(false);
  };

  return (
    <div className="group">
      <div className="flex items-start gap-3 py-1.5 px-2 rounded-lg hover:bg-accent/50 transition-colors">
        <button
          type="button"
          onClick={() => onUpdate({ completed: !item.completed })}
          className={cn(
            'mt-0.5 flex-shrink-0 h-4 w-4 rounded-full border-2 flex items-center justify-center transition-colors',
            item.completed
              ? 'bg-emerald-500 border-emerald-500'
              : 'border-zinc-600 hover:border-emerald-500'
          )}
        >
          {item.completed && <Check className="h-2.5 w-2.5 text-white" weight="bold" />}
        </button>

        <div className="flex-1 min-w-0">
          {isEditing ? (
            <div className="space-y-2">
              <Input
                value={editTitle}
                onChange={(e) => setEditTitle(e.target.value)}
                className="h-8 text-sm"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && !e.shiftKey) {
                    e.preventDefault();
                    handleSave();
                  }
                  if (e.key === 'Escape') setIsEditing(false);
                }}
              />
              <textarea
                value={editNotes}
                onChange={(e) => setEditNotes(e.target.value)}
                placeholder="Add notes..."
                className="w-full bg-input border border-border rounded-lg px-2 py-1.5 text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none"
                rows={2}
              />
              <div className="flex gap-2">
                <Button size="sm" onClick={handleSave} className="h-7 text-xs">Save</Button>
                <Button size="sm" variant="secondary" onClick={() => setIsEditing(false)} className="h-7 text-xs">Cancel</Button>
              </div>
            </div>
          ) : (
            <>
              <div className="flex items-center gap-2">
                {item.notes && (
                  <button
                    type="button"
                    onClick={() => setIsExpanded(!isExpanded)}
                    className="text-muted-foreground hover:text-foreground"
                  >
                    {isExpanded ? (
                      <CaretDown className="h-3 w-3" />
                    ) : (
                      <CaretRight className="h-3 w-3" />
                    )}
                  </button>
                )}
                <span
                  className={cn(
                    'text-sm',
                    item.completed ? 'text-muted-foreground line-through' : 'text-foreground'
                  )}
                >
                  {item.title}
                </span>
                {item.duration && (
                  <span className="text-[10px] text-muted-foreground bg-muted px-1.5 py-0.5 rounded">
                    {item.duration}m
                  </span>
                )}
              </div>
              {isExpanded && item.notes && (
                <p className="mt-1 text-xs text-muted-foreground whitespace-pre-wrap pl-5">
                  {item.notes}
                </p>
              )}
            </>
          )}
        </div>

        {!isEditing && (
          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
            <button
              type="button"
              onClick={() => {
                setEditTitle(item.title);
                setEditNotes(item.notes || '');
                setIsEditing(true);
              }}
              className="p-1 text-muted-foreground hover:text-foreground rounded"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onDelete}
              className="p-1 text-muted-foreground hover:text-red-400 rounded"
            >
              <Trash className="h-3.5 w-3.5" />
            </button>
          </div>
        )}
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
    onUpdate({ title: editTitle, assigneeName: editAssigneeName || undefined });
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
    <div className="group flex items-start gap-3 py-1.5 px-2 rounded-lg hover:bg-accent/50 transition-colors">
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
          'mt-0.5 flex-shrink-0 h-4 w-4 rounded-full border-2 flex items-center justify-center transition-colors',
          statusColors[item.status]
        )}
      >
        {item.status === 'completed' && <Check className="h-2.5 w-2.5 text-white" weight="bold" />}
      </button>

      <div className="flex-1 min-w-0">
        {isEditing ? (
          <div className="space-y-2">
            <Input
              value={editTitle}
              onChange={(e) => setEditTitle(e.target.value)}
              placeholder="Action item..."
              className="h-8 text-sm"
              autoFocus
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  handleSave();
                }
                if (e.key === 'Escape') setIsEditing(false);
              }}
            />
            <Input
              value={editAssigneeName}
              onChange={(e) => setEditAssigneeName(e.target.value)}
              placeholder="Assignee name..."
              className="h-8 text-sm"
            />
            <div className="flex gap-2">
              <Button size="sm" onClick={handleSave} className="h-7 text-xs">Save</Button>
              <Button size="sm" variant="secondary" onClick={() => setIsEditing(false)} className="h-7 text-xs">Cancel</Button>
            </div>
          </div>
        ) : (
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={cn(
                'text-sm',
                item.status === 'completed' ? 'text-muted-foreground line-through' : 'text-foreground'
              )}
            >
              {item.title}
            </span>
            {item.assigneeName && (
              <span className="text-[10px] text-muted-foreground">
                @{item.assigneeName}
              </span>
            )}
            <span className={cn('text-[10px] px-1.5 py-0.5 rounded border', priorityColors[item.priority])}>
              {item.priority}
            </span>
          </div>
        )}
      </div>

      {!isEditing && (
        <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-1">
          <Dropdown
            items={[
              { label: 'Low', onClick: () => onUpdate({ priority: 'low' }) },
              { label: 'Medium', onClick: () => onUpdate({ priority: 'medium' }) },
              { label: 'High', onClick: () => onUpdate({ priority: 'high' }) },
            ]}
            trigger={
              <button type="button" className="p-1 text-muted-foreground hover:text-foreground rounded">
                <DotsThree className="h-3.5 w-3.5" weight="bold" />
              </button>
            }
          />
          <button
            type="button"
            onClick={() => {
              setEditTitle(item.title);
              setEditAssigneeName(item.assigneeName || '');
              setIsEditing(true);
            }}
            className="p-1 text-muted-foreground hover:text-foreground rounded"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>
          <button
            type="button"
            onClick={onDelete}
            className="p-1 text-muted-foreground hover:text-red-400 rounded"
          >
            <Trash className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}

export function MeetingDrawer({ meetingId, open, onClose }: MeetingDrawerProps) {
  const { data: meeting, isLoading } = useMeeting(meetingId || '');
  const [showEditModal, setShowEditModal] = useState(false);
  const [showCancelModal, setShowCancelModal] = useState(false);
  const [showAddAgenda, setShowAddAgenda] = useState(false);
  const [newAgendaTitle, setNewAgendaTitle] = useState('');
  const [showAddAction, setShowAddAction] = useState(false);
  const [newActionTitle, setNewActionTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [isEditingNotes, setIsEditingNotes] = useState(false);

  const startMutation = useStartMeeting();
  const completeMutation = useCompleteMeeting();
  const cancelMutation = useCancelMeeting();
  const updateMutation = useUpdateMeeting();
  const generateSummaryMutation = useGenerateMeetingSummary();

  const currentStatus = meeting ? (statusConfig[meeting.status] || statusConfig.scheduled) : statusConfig.scheduled;
  const TypeIcon = meeting ? MEETING_TYPE_ICONS[meeting.type] : Calendar;

  const hasSchedule = meeting?.startTime && meeting?.endTime;
  const startTime = meeting?.startTime ? new Date(meeting.startTime) : null;
  const endTime = meeting?.endTime ? new Date(meeting.endTime) : null;

  const formatTime = (date: Date) => {
    return date.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit', hour12: true });
  };

  const formatDateStr = (date: Date) => {
    return date.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
  };

  const handleStart = async () => {
    if (!meeting) return;
    try {
      await startMutation.mutateAsync(meeting._id);
      toast.success('Meeting started');
    } catch {
      toast.error('Failed to start meeting');
    }
  };

  const handleComplete = async () => {
    if (!meeting) return;
    try {
      await completeMutation.mutateAsync(meeting._id);
      toast.success('Meeting completed');
    } catch {
      toast.error('Failed to complete meeting');
    }
  };

  const handleCancel = async () => {
    if (!meeting) return;
    try {
      await cancelMutation.mutateAsync(meeting._id);
      toast.success('Meeting cancelled');
      setShowCancelModal(false);
    } catch {
      toast.error('Failed to cancel meeting');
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
      await updateMutation.mutateAsync({
        _id: meeting._id,
        agenda: [...(meeting.agenda || []), newItem],
      });
      setNewAgendaTitle('');
      setShowAddAgenda(false);
    } catch {
      toast.error('Failed to add agenda item');
    }
  }, [meeting, newAgendaTitle, updateMutation]);

  const handleUpdateAgendaItem = useCallback(async (itemId: string, updates: Partial<MeetingAgendaItem>) => {
    if (!meeting) return;

    const updatedAgenda = meeting.agenda?.map((item) =>
      item.id === itemId ? { ...item, ...updates } : item
    ) || [];

    try {
      await updateMutation.mutateAsync({
        _id: meeting._id,
        agenda: updatedAgenda,
      });
    } catch {
      toast.error('Failed to update agenda item');
    }
  }, [meeting, updateMutation]);

  const handleDeleteAgendaItem = useCallback(async (itemId: string) => {
    if (!meeting) return;

    const updatedAgenda = meeting.agenda?.filter((item) => item.id !== itemId) || [];

    try {
      await updateMutation.mutateAsync({
        _id: meeting._id,
        agenda: updatedAgenda,
      });
    } catch {
      toast.error('Failed to delete agenda item');
    }
  }, [meeting, updateMutation]);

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
      await updateMutation.mutateAsync({
        _id: meeting._id,
        actionItems: [...(meeting.actionItems || []), newItem],
      });
      setNewActionTitle('');
      setShowAddAction(false);
    } catch {
      toast.error('Failed to add action item');
    }
  }, [meeting, newActionTitle, updateMutation]);

  const handleUpdateActionItem = useCallback(async (itemId: string, updates: Partial<MeetingActionItem>) => {
    if (!meeting) return;

    const updatedActionItems = meeting.actionItems?.map((item) =>
      item.id === itemId ? { ...item, ...updates } : item
    ) || [];

    try {
      await updateMutation.mutateAsync({
        _id: meeting._id,
        actionItems: updatedActionItems,
      });
    } catch {
      toast.error('Failed to update action item');
    }
  }, [meeting, updateMutation]);

  const handleDeleteActionItem = useCallback(async (itemId: string) => {
    if (!meeting) return;

    const updatedActionItems = meeting.actionItems?.filter((item) => item.id !== itemId) || [];

    try {
      await updateMutation.mutateAsync({
        _id: meeting._id,
        actionItems: updatedActionItems,
      });
    } catch {
      toast.error('Failed to delete action item');
    }
  }, [meeting, updateMutation]);

  // Notes handler
  const handleSaveNotes = useCallback(async () => {
    if (!meeting) return;
    try {
      await updateMutation.mutateAsync({
        _id: meeting._id,
        notes,
      });
      setIsEditingNotes(false);
      toast.success('Notes saved');
    } catch {
      toast.error('Failed to save notes');
    }
  }, [meeting, notes, updateMutation]);

  const handleGenerateSummary = useCallback(async () => {
    if (!meeting) return;
    try {
      await generateSummaryMutation.mutateAsync(meeting._id);
      toast.success('Summary generated');
    } catch {
      toast.error('Failed to generate summary');
    }
  }, [meeting, generateSummaryMutation]);

  const agendaProgress = meeting?.agenda?.length
    ? Math.round((meeting.agenda.filter((a) => a.completed).length / meeting.agenda.length) * 100)
    : 0;

  const actionProgress = meeting?.actionItems?.length
    ? Math.round((meeting.actionItems.filter((a) => a.status === 'completed').length / meeting.actionItems.length) * 100)
    : 0;

  if (!open) return null;

  return (
    <>
      <RightDrawer
        open={open}
        onOpenChange={(isOpen) => !isOpen && onClose()}
        title={meeting?.title || 'Meeting'}
        width="wide"
        actions={
          meeting && meeting.status !== 'cancelled' && meeting.status !== 'completed' && (
            <>
              <Button variant="ghost" size="sm" onClick={() => setShowEditModal(true)}>
                <Pencil className="h-4 w-4 mr-1" />
                Edit
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowCancelModal(true)}
                className="text-destructive hover:text-destructive"
              >
                <Trash className="h-4 w-4" />
              </Button>
            </>
          )
        }
      >
        {isLoading ? (
          <div className="flex items-center justify-center h-48">
            <div className="animate-spin rounded-full h-6 w-6 border-2 border-border border-t-primary" />
          </div>
        ) : meeting ? (
          <div className="flex flex-col h-full">
            {/* Meta bar: type, status, time */}
            <div className="flex flex-wrap items-center gap-3 px-6 py-3 border-b border-border">
              {/* Type badge */}
              <div className={cn(
                'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium',
                meeting.type === 'video_call' && 'bg-blue-500/10 text-blue-500',
                meeting.type === 'phone_call' && 'bg-green-500/10 text-green-500',
                meeting.type === 'in_person' && 'bg-amber-500/10 text-amber-500',
                meeting.type === 'other' && 'bg-muted text-muted-foreground',
              )}>
                <TypeIcon className="h-3.5 w-3.5" />
                {meeting.type === 'video_call' && 'Video Call'}
                {meeting.type === 'phone_call' && 'Phone Call'}
                {meeting.type === 'in_person' && 'In Person'}
                {meeting.type === 'other' && 'Other'}
              </div>

              {/* Status badge */}
              <div className={cn(
                'flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium',
                currentStatus.bg,
                currentStatus.text
              )}>
                {currentStatus.label}
              </div>

              {/* Spacer */}
              <div className="flex-1" />

              {/* Quick actions */}
              {meeting.status === 'scheduled' && (
                <Button size="sm" onClick={handleStart} isLoading={startMutation.isPending}>
                  <Play className="h-4 w-4 mr-1" weight="fill" />
                  Start
                </Button>
              )}
              {meeting.status === 'in_progress' && (
                <Button size="sm" onClick={handleComplete} isLoading={completeMutation.isPending}>
                  <CheckCircle className="h-4 w-4 mr-1" weight="fill" />
                  Complete
                </Button>
              )}
              {meeting.meetingLink && (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => window.open(meeting.meetingLink, '_blank')}
                >
                  <LinkSimple className="h-4 w-4 mr-1" />
                  Join
                </Button>
              )}
            </div>

            {/* Content */}
            <div className="flex-1 overflow-y-auto">
              {/* Schedule */}
              <DrawerSection>
                <div className="flex items-start gap-3">
                  <Calendar className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                  <div>
                    <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Schedule</p>
                    {hasSchedule && startTime && endTime ? (
                      <div className="space-y-0.5">
                        <p className="text-sm text-foreground font-medium">{formatDateStr(startTime)}</p>
                        <p className="text-sm text-muted-foreground">
                          {formatTime(startTime)} - {formatTime(endTime)}
                        </p>
                      </div>
                    ) : (
                      <p className="text-sm text-primary font-medium flex items-center gap-1.5">
                        <Play className="h-4 w-4" />
                        Impromptu Meeting
                      </p>
                    )}
                  </div>
                </div>
              </DrawerSection>

              {/* Location */}
              {meeting.location && (
                <DrawerSection>
                  <div className="flex items-start gap-3">
                    <MapPin className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Location</p>
                      <p className="text-sm text-foreground">{meeting.location}</p>
                    </div>
                  </div>
                </DrawerSection>
              )}

              {/* Meeting Link */}
              {meeting.meetingLink && (
                <DrawerSection>
                  <div className="flex items-start gap-3">
                    <LinkSimple className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div className="flex-1 min-w-0">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Meeting Link</p>
                      <a
                        href={meeting.meetingLink}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-sm text-blue-500 hover:text-blue-400 hover:underline break-all"
                      >
                        {meeting.meetingLink}
                      </a>
                    </div>
                  </div>
                </DrawerSection>
              )}

              {/* Host */}
              {meeting.host && (
                <DrawerSection>
                  <div className="flex items-start gap-3">
                    <User className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div>
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-1">Host</p>
                      <p className="text-sm text-foreground">
                        {meeting.host.firstName} {meeting.host.lastName}
                      </p>
                    </div>
                  </div>
                </DrawerSection>
              )}

              {/* Attendees */}
              {meeting.attendees && meeting.attendees.length > 0 && (
                <DrawerSection>
                  <div className="flex items-start gap-3">
                    <Users className="h-5 w-5 text-muted-foreground mt-0.5 flex-shrink-0" />
                    <div className="flex-1">
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-2">
                        Attendees ({meeting.attendees.length})
                      </p>
                      <div className="space-y-1.5">
                        {meeting.attendees.map((attendee, index) => (
                          <div
                            key={index}
                            className="flex items-center gap-2 py-1"
                          >
                            <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-semibold text-primary">
                              {attendee.name?.[0] || attendee.email?.[0] || '?'}
                            </div>
                            <span className="text-sm text-foreground flex-1">
                              {attendee.name || attendee.email || 'Unknown'}
                            </span>
                            <span className={cn(
                              'text-[10px] px-1.5 py-0.5 rounded capitalize',
                              attendee.status === 'accepted' && 'bg-green-500/20 text-green-500',
                              attendee.status === 'declined' && 'bg-red-500/20 text-red-500',
                              attendee.status === 'tentative' && 'bg-amber-500/20 text-amber-500',
                              attendee.status === 'pending' && 'bg-muted text-muted-foreground',
                            )}>
                              {attendee.status}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </div>
                </DrawerSection>
              )}

              {/* Description */}
              {meeting.description && (
                <DrawerSection title="Description">
                  <p className="text-sm text-muted-foreground whitespace-pre-wrap leading-relaxed">
                    {meeting.description}
                  </p>
                </DrawerSection>
              )}

              {/* Agenda Section */}
              <DrawerSection>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <ListChecks className="h-5 w-5 text-blue-400" />
                    <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Agenda</h3>
                    {meeting.agenda && meeting.agenda.length > 0 && (
                      <span className={cn(
                        'text-[10px] px-1.5 py-0.5 rounded-full',
                        agendaProgress === 100
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-muted text-muted-foreground'
                      )}>
                        {agendaProgress}%
                      </span>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowAddAgenda(true)}
                    className="h-6 px-2"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
                {meeting.agenda && meeting.agenda.length > 0 ? (
                  <div className="space-y-0.5">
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
                  <div className="py-4 text-center">
                    <Circle className="h-6 w-6 text-muted-foreground mx-auto mb-1" />
                    <p className="text-xs text-muted-foreground">No agenda items</p>
                  </div>
                )}
                {showAddAgenda && (
                  <div className="mt-2 flex items-center gap-2">
                    <Input
                      value={newAgendaTitle}
                      onChange={(e) => setNewAgendaTitle(e.target.value)}
                      placeholder="Add agenda item..."
                      className="flex-1 h-8 text-sm"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddAgendaItem();
                        if (e.key === 'Escape') {
                          setShowAddAgenda(false);
                          setNewAgendaTitle('');
                        }
                      }}
                    />
                    <Button size="sm" onClick={handleAddAgendaItem} className="h-8">Add</Button>
                  </div>
                )}
              </DrawerSection>

              {/* Action Items Section */}
              <DrawerSection>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <CheckCircle className="h-5 w-5 text-emerald-400" />
                    <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Action Items</h3>
                    {meeting.actionItems && meeting.actionItems.length > 0 && (
                      <span className={cn(
                        'text-[10px] px-1.5 py-0.5 rounded-full',
                        actionProgress === 100
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-muted text-muted-foreground'
                      )}>
                        {actionProgress}%
                      </span>
                    )}
                  </div>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => setShowAddAction(true)}
                    className="h-6 px-2"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </Button>
                </div>
                {meeting.actionItems && meeting.actionItems.length > 0 ? (
                  <div className="space-y-0.5">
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
                  <div className="py-4 text-center">
                    <CheckCircle className="h-6 w-6 text-muted-foreground mx-auto mb-1" />
                    <p className="text-xs text-muted-foreground">No action items</p>
                  </div>
                )}
                {showAddAction && (
                  <div className="mt-2 flex items-center gap-2">
                    <Input
                      value={newActionTitle}
                      onChange={(e) => setNewActionTitle(e.target.value)}
                      placeholder="Add action item..."
                      className="flex-1 h-8 text-sm"
                      autoFocus
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') handleAddActionItem();
                        if (e.key === 'Escape') {
                          setShowAddAction(false);
                          setNewActionTitle('');
                        }
                      }}
                    />
                    <Button size="sm" onClick={handleAddActionItem} className="h-8">Add</Button>
                  </div>
                )}
              </DrawerSection>

              {/* Notes Section */}
              <DrawerSection>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <NotePencil className="h-5 w-5 text-amber-400" />
                    <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider">Notes</h3>
                  </div>
                  {!isEditingNotes && (
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => {
                        setNotes(meeting.notes || '');
                        setIsEditingNotes(true);
                      }}
                      className="h-6 px-2"
                    >
                      Edit
                    </Button>
                  )}
                </div>
                {isEditingNotes ? (
                  <div className="space-y-2">
                    <textarea
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      placeholder="Add meeting notes..."
                      className="w-full bg-input border border-border rounded-lg px-3 py-2 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring resize-none min-h-[100px]"
                      autoFocus
                    />
                    <div className="flex gap-2">
                      <Button size="sm" onClick={handleSaveNotes}>Save</Button>
                      <Button size="sm" variant="secondary" onClick={() => setIsEditingNotes(false)}>Cancel</Button>
                    </div>
                  </div>
                ) : meeting.notes ? (
                  <p className="text-sm text-foreground whitespace-pre-wrap">{meeting.notes}</p>
                ) : (
                  <div className="py-4 text-center">
                    <NotePencil className="h-6 w-6 text-muted-foreground mx-auto mb-1" />
                    <p className="text-xs text-muted-foreground">No notes yet</p>
                  </div>
                )}
              </DrawerSection>

              {/* AI Summary */}
              <DrawerSection>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <Sparkle className="h-5 w-5 text-purple-500" />
                    <h3 className="text-xs font-medium text-purple-500 uppercase tracking-wider">AI Summary</h3>
                  </div>
                </div>
                {meeting.summary ? (
                  <div className="space-y-2">
                    <p className="text-sm text-foreground whitespace-pre-wrap leading-relaxed">
                      {meeting.summary}
                    </p>
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={handleGenerateSummary}
                      disabled={generateSummaryMutation.isPending}
                      className="w-full"
                    >
                      <Sparkle className="h-3.5 w-3.5 mr-1" />
                      {generateSummaryMutation.isPending ? 'Regenerating...' : 'Regenerate'}
                    </Button>
                  </div>
                ) : (
                  <div className="py-4 text-center">
                    <Sparkle className="h-6 w-6 text-muted-foreground mx-auto mb-1" />
                    <p className="text-xs text-muted-foreground mb-2">No summary yet</p>
                    <Button
                      size="sm"
                      onClick={handleGenerateSummary}
                      disabled={generateSummaryMutation.isPending}
                      className="bg-purple-600 hover:bg-purple-700 text-white"
                    >
                      <Sparkle className="h-3.5 w-3.5 mr-1" />
                      {generateSummaryMutation.isPending ? 'Generating...' : 'Generate Summary'}
                    </Button>
                  </div>
                )}
              </DrawerSection>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-center h-48 text-muted-foreground">
            Meeting not found
          </div>
        )}
      </RightDrawer>

      {/* Edit Modal */}
      {meeting && (
        <EditMeetingModal
          meeting={meeting}
          isOpen={showEditModal}
          onClose={() => setShowEditModal(false)}
        />
      )}

      {/* Cancel Confirmation Modal */}
      <Modal isOpen={showCancelModal} onClose={() => setShowCancelModal(false)}>
        <ModalHeader>
          <ModalTitle>Cancel Meeting</ModalTitle>
        </ModalHeader>
        <ModalBody>
          <p className="text-sm text-muted-foreground">
            Are you sure you want to cancel this meeting? This action cannot be undone.
          </p>
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" onClick={() => setShowCancelModal(false)}>
            Keep Meeting
          </Button>
          <Button
            onClick={handleCancel}
            isLoading={cancelMutation.isPending}
            className="bg-red-500 hover:bg-red-600 text-white"
          >
            Cancel Meeting
          </Button>
        </ModalFooter>
      </Modal>
    </>
  );
}

// Edit Meeting Modal (inline)
function EditMeetingModal({
  meeting,
  isOpen,
  onClose,
}: {
  meeting: NonNullable<ReturnType<typeof useMeeting>['data']>;
  isOpen: boolean;
  onClose: () => void;
}) {
  const [title, setTitle] = useState(meeting.title);
  const [description, setDescription] = useState(meeting.description || '');
  const [type, setType] = useState<MeetingType>(meeting.type);
  const [startDate, setStartDate] = useState(
    meeting.startTime ? new Date(meeting.startTime).toISOString().split('T')[0] : ''
  );
  const [startTime, setStartTime] = useState(
    meeting.startTime ? new Date(meeting.startTime).toTimeString().slice(0, 5) : ''
  );
  const [endTime, setEndTime] = useState(
    meeting.endTime ? new Date(meeting.endTime).toTimeString().slice(0, 5) : ''
  );
  const [location, setLocation] = useState(meeting.location || '');
  const [meetingLink, setMeetingLink] = useState(meeting.meetingLink || '');

  const updateMutation = useUpdateMeeting();
  const generateGoogleMeetMutation = useGenerateGoogleMeetLink();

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

    let startDateTime: string | undefined;
    let endDateTime: string | undefined;

    if (startDate && startTime) {
      startDateTime = new Date(`${startDate}T${startTime}`).toISOString();
    }
    if (startDate && endTime) {
      endDateTime = new Date(`${startDate}T${endTime}`).toISOString();
    }

    if (startDateTime && endDateTime && new Date(endDateTime) <= new Date(startDateTime)) {
      toast.error('End time must be after start time');
      return;
    }

    try {
      await updateMutation.mutateAsync({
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
          <Select value={type} onValueChange={(v) => setType(v as MeetingType)}>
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
              Start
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
              End
            </label>
            <Input
              type="time"
              value={endTime}
              onChange={(e) => setEndTime(e.target.value)}
              className="[color-scheme:dark]"
            />
          </div>
        </div>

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
                Google Meet
              </Button>
            </div>
          </div>
        )}

        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={updateMutation.isPending}>
            Save Changes
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default MeetingDrawer;
