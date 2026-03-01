import { useState, useMemo } from 'react';
import { formatRelativeTime, formatDateTime, cn } from '../../lib/utils';
import { useTasks } from '../../services/tasks.api';
import { useEvents } from '../../services/scheduling.api';
import { useContactNotes } from '../../services/contacts.api';
import { Button } from '../ui/Button';
import { LoadingSpinner } from '../ui/LoadingSpinner';
import { ArrowRight, Calendar, CaretDown, ChatCircle, CheckCircle, Clock, Envelope, Funnel, ListChecks, Phone, UserPlus, VideoCamera } from '@phosphor-icons/react';

// Activity types for the unified timeline
type ActivityType =
  | 'note'
  | 'task_created'
  | 'task_completed'
  | 'event_scheduled'
  | 'event_completed'
  | 'email_sent'
  | 'email_received'
  | 'call_logged'
  | 'status_changed'
  | 'created';

interface Activity {
  id: string;
  type: ActivityType;
  title: string;
  description?: string;
  timestamp: string | Date;
  metadata?: Record<string, unknown>;
  source: 'note' | 'task' | 'event' | 'email' | 'call' | 'system';
}

interface ContactActivityTimelineProps {
  contactId: string;
  onLogCall?: () => void;
  onSendEmail?: () => void;
  onCreateTask?: () => void;
  onScheduleMeeting?: () => void;
}

const activityConfig: Record<
  ActivityType,
  {
    icon: React.ElementType;
    color: string;
    bgColor: string;
    label: string;
  }
> = {
  note: {
    icon: ChatCircle,
    color: 'text-gray-600',
    bgColor: 'bg-gray-100',
    label: 'Note',
  },
  task_created: {
    icon: ListChecks,
    color: 'text-primary-500',
    bgColor: 'bg-primary-100',
    label: 'Task Created',
  },
  task_completed: {
    icon: CheckCircle,
    color: 'text-green-600',
    bgColor: 'bg-green-100',
    label: 'Task Completed',
  },
  event_scheduled: {
    icon: Calendar,
    color: 'text-purple-600',
    bgColor: 'bg-purple-100',
    label: 'Meeting Scheduled',
  },
  event_completed: {
    icon: VideoCamera,
    color: 'text-purple-600',
    bgColor: 'bg-purple-100',
    label: 'Meeting Completed',
  },
  email_sent: {
    icon: Envelope,
    color: 'text-primary-500',
    bgColor: 'bg-indigo-100',
    label: 'Email Sent',
  },
  email_received: {
    icon: Envelope,
    color: 'text-primary-500',
    bgColor: 'bg-indigo-100',
    label: 'Email Received',
  },
  call_logged: {
    icon: Phone,
    color: 'text-orange-600',
    bgColor: 'bg-orange-100',
    label: 'Call Logged',
  },
  status_changed: {
    icon: ArrowRight,
    color: 'text-primary-500',
    bgColor: 'bg-primary-100',
    label: 'Status Changed',
  },
  created: {
    icon: UserPlus,
    color: 'text-green-600',
    bgColor: 'bg-green-100',
    label: 'Contact Created',
  },
};

const filterOptions = [
  { value: 'all', label: 'All Activities' },
  { value: 'note', label: 'Notes' },
  { value: 'task', label: 'Tasks' },
  { value: 'event', label: 'Meetings' },
  { value: 'email', label: 'Emails' },
  { value: 'call', label: 'Calls' },
];

// Priority badge component to avoid unknown type issues
function PriorityBadge({ priority }: { priority: string }) {
  return (
    <span
      className={cn(
        'px-1.5 py-0.5 rounded',
        priority === 'urgent' && 'bg-red-100 text-red-700',
        priority === 'high' && 'bg-orange-100 text-orange-700',
        priority === 'normal' && 'bg-gray-100 text-gray-700',
        priority === 'low' && 'bg-gray-100 text-gray-500'
      )}
    >
      {priority}
    </span>
  );
}

export function ContactActivityTimeline({
  contactId,
  onLogCall,
  onSendEmail,
  onCreateTask,
  onScheduleMeeting,
}: ContactActivityTimelineProps) {
  const [filter, setFilter] = useState<string>('all');
  const [showFilters, setShowFilters] = useState(false);
  const [expandedActivities, setExpandedActivities] = useState<Set<string>>(new Set());

  // Fetch data from multiple sources
  const { data: notesData, isLoading: notesLoading } = useContactNotes(contactId);
  const { data: tasksData, isLoading: tasksLoading } = useTasks({ contactId, limit: 50 });
  const { data: eventsData, isLoading: eventsLoading } = useEvents({ contactId, limit: 50 });

  const isLoading = notesLoading || tasksLoading || eventsLoading;

  // Combine all activities into a unified timeline
  const activities = useMemo<Activity[]>(() => {
    const allActivities: Activity[] = [];

    // Add notes
    if (notesData) {
      notesData.forEach((note) => {
        allActivities.push({
          id: `note-${note._id}`,
          type: 'note',
          title: 'Note added',
          description: note.content,
          timestamp: note.createdAt,
          source: 'note',
        });
      });
    }

    // Add tasks
    if (tasksData?.tasks) {
      tasksData.tasks.forEach((task) => {
        // Task creation event
        allActivities.push({
          id: `task-created-${task._id}`,
          type: 'task_created',
          title: task.title,
          description: task.description,
          timestamp: task.createdAt,
          source: 'task',
          metadata: {
            taskId: task._id,
            status: task.status,
            priority: task.priority,
            dueAt: task.dueAt,
          },
        });

        // Task completed event (if completed)
        if (task.status === 'completed' && task.completedAt) {
          allActivities.push({
            id: `task-completed-${task._id}`,
            type: 'task_completed',
            title: `Completed: ${task.title}`,
            timestamp: task.completedAt,
            source: 'task',
            metadata: { taskId: task._id },
          });
        }
      });
    }

    // Add events/meetings
    if (eventsData?.events) {
      eventsData.events.forEach((event) => {
        const isPast = new Date(event.endAt) < new Date();
        allActivities.push({
          id: `event-${event._id}`,
          type: isPast ? 'event_completed' : 'event_scheduled',
          title: event.title,
          description: event.description,
          timestamp: event.startAt,
          source: 'event',
          metadata: {
            eventId: event._id,
            status: event.status,
            startAt: event.startAt,
            endAt: event.endAt,
          },
        });
      });
    }

    // Sort by timestamp (most recent first)
    return allActivities.sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    );
  }, [notesData, tasksData, eventsData]);

  // Filter activities
  const filteredActivities = useMemo(() => {
    if (filter === 'all') return activities;
    return activities.filter((activity) => activity.source === filter);
  }, [activities, filter]);

  // Group activities by date
  const groupedActivities = useMemo(() => {
    const groups: { [key: string]: Activity[] } = {};

    filteredActivities.forEach((activity) => {
      const date = new Date(activity.timestamp);
      const today = new Date();
      const yesterday = new Date(today);
      yesterday.setDate(yesterday.getDate() - 1);

      let groupKey: string;
      if (date.toDateString() === today.toDateString()) {
        groupKey = 'Today';
      } else if (date.toDateString() === yesterday.toDateString()) {
        groupKey = 'Yesterday';
      } else if (date.getFullYear() === today.getFullYear()) {
        groupKey = date.toLocaleDateString('en-US', { month: 'long', day: 'numeric' });
      } else {
        groupKey = date.toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric',
        });
      }

      if (!groups[groupKey]) {
        groups[groupKey] = [];
      }
      groups[groupKey].push(activity);
    });

    return groups;
  }, [filteredActivities]);

  const toggleExpanded = (activityId: string) => {
    setExpandedActivities((prev) => {
      const next = new Set(prev);
      if (next.has(activityId)) {
        next.delete(activityId);
      } else {
        next.add(activityId);
      }
      return next;
    });
  };

  if (isLoading) {
    return (
      <div className="flex justify-center py-12">
        <LoadingSpinner />
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {/* Quick Actions Bar - Salesforce-style */}
      <div className="flex items-center gap-2 p-3 bg-gray-50 rounded-lg border border-gray-300">
        <span className="text-sm font-semibold text-gray-700 mr-2">Quick Actions:</span>
        <Button
          size="sm"
          variant="outline"
          onClick={onLogCall}
          leftIcon={<Phone className="h-3.5 w-3.5" />}
        >
          Log Call
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={onSendEmail}
          leftIcon={<Envelope className="h-3.5 w-3.5" />}
        >
          Email
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={onCreateTask}
          leftIcon={<ListChecks className="h-3.5 w-3.5" />}
        >
          Task
        </Button>
        <Button
          size="sm"
          variant="outline"
          onClick={onScheduleMeeting}
          leftIcon={<Calendar className="h-3.5 w-3.5" />}
        >
          Meeting
        </Button>
      </div>

      {/* Filter Bar */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowFilters(!showFilters)}
            className={cn(
              'flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-md border transition-colors',
              showFilters
                ? 'border-primary-500 bg-primary-50 text-primary-700'
                : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
            )}
          >
            <Funnel className="h-4 w-4" />
            Filter
            <CaretDown
              className={cn('h-4 w-4 transition-transform', showFilters && 'rotate-180')}
            />
          </button>
          {filter !== 'all' && (
            <span className="inline-flex items-center px-2 py-1 text-xs font-semibold bg-primary-100 text-primary-700 rounded-full">
              {filterOptions.find((f) => f.value === filter)?.label}
              <button
                onClick={() => setFilter('all')}
                className="ml-1 hover:text-primary-900"
              >
                ×
              </button>
            </span>
          )}
        </div>
        <span className="text-sm text-gray-500">
          {filteredActivities.length} {filteredActivities.length === 1 ? 'activity' : 'activities'}
        </span>
      </div>

      {/* Filter Options */}
      {showFilters && (
        <div className="flex flex-wrap gap-2 p-3 bg-gray-50 rounded-lg">
          {filterOptions.map((option) => (
            <button
              key={option.value}
              onClick={() => setFilter(option.value)}
              className={cn(
                'px-3 py-1.5 text-sm rounded-md border transition-colors',
                filter === option.value
                  ? 'border-primary-500 bg-primary-100 text-primary-700'
                  : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-100'
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}

      {/* Timeline */}
      {filteredActivities.length === 0 ? (
        <div className="text-center py-12">
          <div className="mx-auto h-12 w-12 rounded-full bg-gray-100 flex items-center justify-center mb-4">
            <Clock className="h-6 w-6 text-gray-400" />
          </div>
          <h3 className="text-sm font-semibold text-gray-900">No activities yet</h3>
          <p className="mt-1 text-sm text-gray-500">
            Start engaging with this contact to build their activity history.
          </p>
        </div>
      ) : (
        <div className="space-y-6">
          {Object.entries(groupedActivities).map(([date, dateActivities]) => (
            <div key={date}>
              {/* Date Header */}
              <div className="sticky top-0 z-10 py-2 bg-white">
                <div className="flex items-center gap-3">
                  <span className="text-sm font-semibold text-gray-900">{date}</span>
                  <div className="flex-1 h-px bg-gray-200" />
                </div>
              </div>

              {/* Activities for this date */}
              <div className="relative ml-4 border-l-2 border-gray-300 pl-6 space-y-4">
                {dateActivities.map((activity) => {
                  const config = activityConfig[activity.type];
                  const Icon = config.icon;
                  const isExpanded = expandedActivities.has(activity.id);
                  const hasExpandableContent =
                    activity.description && activity.description.length > 100;

                  return (
                    <div key={activity.id} className="relative group">
                      {/* Timeline dot */}
                      <div
                        className={cn(
                          'absolute -left-[31px] h-6 w-6 rounded-full flex items-center justify-center ring-4 ring-white',
                          config.bgColor
                        )}
                      >
                        <Icon className={cn('h-3.5 w-3.5', config.color)} />
                      </div>

                      {/* Activity card */}
                      <div className="bg-white border border-gray-300 rounded-lg p-4 shadow-sm hover:shadow-md transition-shadow">
                        <div className="flex items-start justify-between gap-4">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span
                                className={cn(
                                  'inline-flex items-center px-2 py-0.5 text-xs font-semibold rounded-full',
                                  config.bgColor,
                                  config.color
                                )}
                              >
                                {config.label}
                              </span>
                              <span className="text-xs text-gray-500">
                                {formatRelativeTime(activity.timestamp)}
                              </span>
                            </div>
                            <h4 className="text-sm font-semibold text-gray-900 truncate">
                              {activity.title}
                            </h4>
                            {activity.description && (
                              <p
                                className={cn(
                                  'mt-1 text-sm text-gray-600',
                                  !isExpanded && hasExpandableContent && 'line-clamp-2'
                                )}
                              >
                                {activity.description}
                              </p>
                            )}
                            {hasExpandableContent && (
                              <button
                                onClick={() => toggleExpanded(activity.id)}
                                className="mt-1 text-xs text-primary-600 hover:text-primary-700"
                              >
                                {isExpanded ? 'Show less' : 'Show more'}
                              </button>
                            )}

                            {/* Metadata display for tasks */}
                            {activity.source === 'task' && activity.metadata && (
                              <div className="mt-2 flex items-center gap-3 text-xs text-gray-500">
                                {activity.metadata.priority != null && (
                                  <PriorityBadge priority={String(activity.metadata.priority)} />
                                )}
                                {activity.metadata.dueAt != null && (
                                  <span className="flex items-center gap-1">
                                    <Clock className="h-3 w-3" />
                                    Due {formatRelativeTime(String(activity.metadata.dueAt))}
                                  </span>
                                )}
                              </div>
                            )}

                            {/* Metadata display for events */}
                            {activity.source === 'event' && activity.metadata && (
                              <div className="mt-2 flex items-center gap-3 text-xs text-gray-500">
                                <span className="flex items-center gap-1">
                                  <Clock className="h-3 w-3" />
                                  {new Date(activity.metadata.startAt as string).toLocaleTimeString(
                                    'en-US',
                                    {
                                      hour: 'numeric',
                                      minute: '2-digit',
                                    }
                                  )}{' '}
                                  -{' '}
                                  {new Date(activity.metadata.endAt as string).toLocaleTimeString(
                                    'en-US',
                                    {
                                      hour: 'numeric',
                                      minute: '2-digit',
                                    }
                                  )}
                                </span>
                              </div>
                            )}
                          </div>

                          {/* Timestamp */}
                          <time
                            className="flex-shrink-0 text-xs text-gray-400"
                            dateTime={typeof activity.timestamp === 'string' ? activity.timestamp : activity.timestamp.toISOString()}
                            title={formatDateTime(activity.timestamp)}
                          >
                            {new Date(activity.timestamp).toLocaleTimeString('en-US', {
                              hour: 'numeric',
                              minute: '2-digit',
                            })}
                          </time>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// Legacy exports for backwards compatibility
export { ContactActivityTimeline as ContactTimeline };

// Placeholder timeline for when we don't have activity data
export function ContactTimelinePlaceholder() {
  return (
    <div className="text-center py-8">
      <p className="text-gray-500">Activity timeline will appear here.</p>
      <p className="text-sm text-gray-400 mt-1">
        As you interact with this contact, events will be tracked.
      </p>
    </div>
  );
}
