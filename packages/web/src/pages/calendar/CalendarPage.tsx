import { useState, useMemo, useCallback, useRef, useEffect, memo } from 'react';
import {
  format,
  addMonths,
  subMonths,
  addWeeks,
  subWeeks,
  addDays,
  subDays,
  addMinutes,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  isSameDay,
  isSameMonth,
  isToday,
  eachDayOfInterval,
  parseISO,
  setHours,
  setMinutes,
  differenceInMinutes,
  getHours,
  getMinutes,
} from 'date-fns';
import { useEvents, useUpdateEvent, type EventListParams } from '../../services/scheduling.api';
import { useAuthStore } from '../../stores/authStore';
import { useGoogleCalendarStatus, useSyncGoogleCalendar } from '../../services/googleCalendar.api';
import { toast } from '../../stores/notificationStore';
import { SubToolbar } from '../../components/ui/SubToolbar';
import { CreateEventModal, EventDrawer, GoogleCalendarSettingsModal } from '../../components/calendar';
import { ModulePage } from '../../components/modules/_shared';
import {
  PageHeaderTabs,
  PageHeaderTab,
  PageHeaderAction,
} from '../../components/page-sections';
import { cn } from '../../lib/utils';
import type { Event } from '@standard/shared';
import { Gear, Plus, X } from '@phosphor-icons/react';

type ViewMode = 'day' | 'week' | 'month' | 'year' | 'agenda';

const HOURS = Array.from({ length: 24 }, (_, i) => i);
const HOUR_HEIGHT = 48; // pixels per hour (compact)
const MINI_CALENDAR_MONTHS_AHEAD = 12; // show current month + this many ahead in left panel

// Event colors for variety - supports light and dark themes
const EVENT_COLORS = [
  { bg: 'bg-blue-500', text: 'text-white', light: 'bg-blue-500/20 dark:text-blue-300 text-blue-700 border border-blue-500/30' },
  { bg: 'bg-green-500', text: 'text-white', light: 'bg-green-500/20 dark:text-green-300 text-green-700 border border-green-500/30' },
  { bg: 'bg-purple-500', text: 'text-white', light: 'bg-purple-500/20 dark:text-purple-300 text-purple-700 border border-purple-500/30' },
  { bg: 'bg-red-500', text: 'text-white', light: 'bg-red-500/20 dark:text-red-300 text-red-700 border border-red-500/30' },
  { bg: 'bg-yellow-500', text: 'text-white', light: 'bg-yellow-500/20 dark:text-yellow-300 text-yellow-700 border border-yellow-500/30' },
  { bg: 'bg-pink-500', text: 'text-white', light: 'bg-pink-500/20 dark:text-pink-300 text-pink-700 border border-pink-500/30' },
  { bg: 'bg-indigo-500', text: 'text-white', light: 'bg-indigo-500/20 dark:text-indigo-300 text-indigo-700 border border-indigo-500/30' },
  { bg: 'bg-teal-500', text: 'text-white', light: 'bg-teal-500/20 dark:text-teal-300 text-teal-700 border border-teal-500/30' },
];

function getEventColor(eventId: string) {
  const index = eventId.charCodeAt(eventId.length - 1) % EVENT_COLORS.length;
  return EVENT_COLORS[index];
}

// Mini Calendar block - memoized to prevent re-renders
interface MiniCalendarBlockProps {
  displayMonth: Date;
  currentDate: Date;
  onSelectDate: (date: Date) => void;
  hasEventsOnDay: (day: Date) => boolean;
}

const MiniCalendarBlock = memo(function MiniCalendarBlock({
  displayMonth,
  currentDate,
  onSelectDate,
  hasEventsOnDay
}: MiniCalendarBlockProps) {
  const monthStart = startOfMonth(displayMonth);
  const calendarStart = startOfWeek(monthStart);
  const calendarEnd = endOfWeek(endOfMonth(displayMonth));
  const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

  return (
    <div className="px-3 py-3">
      <div className="mb-2.5">
        <span className="text-[13px] font-semibold text-foreground">
          {format(displayMonth, 'MMMM yyyy')}
        </span>
      </div>

      <div className="grid grid-cols-7 gap-0.5">
        {['S', 'M', 'T', 'W', 'T', 'F', 'S'].map((day, i) => (
          <div key={i} className="text-center text-[11px] font-semibold text-muted-foreground py-1">
            {day}
          </div>
        ))}
        {days.map((day) => {
          const isCurrentMonth = isSameMonth(day, displayMonth);
          const isSelected = isSameDay(day, currentDate);
          const isTodayDate = isToday(day);
          const hasEvents = hasEventsOnDay(day);

          return (
            <button
              key={day.toISOString()}
              onClick={() => onSelectDate(day)}
              className={cn(
                'w-8 h-8 text-[13px] font-semibold rounded-xl flex items-center justify-center relative transition-colors',
                !isCurrentMonth && 'text-muted-foreground/50',
                isCurrentMonth && !isSelected && !isTodayDate && 'text-foreground hover:bg-muted',
                isTodayDate && !isSelected && 'bg-primary/10 text-primary',
                isSelected && 'bg-primary text-primary-foreground'
              )}
            >
              {format(day, 'd')}
              {hasEvents && !isSelected && (
                <span className="absolute bottom-1 w-1 h-1 rounded-full bg-primary" />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
});

export default function CalendarPage() {
  const [currentDate, setCurrentDate] = useState(new Date());
  const [viewMode, setViewMode] = useState<ViewMode>('month');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedEvent, setSelectedEvent] = useState<Event | null>(null);
  const [showMiniCalendar, setShowMiniCalendar] = useState(true);
  const [dragOverSlot, setDragOverSlot] = useState<{ day: Date; hour: number } | null>(null);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement>(null);
  const currentTimeRef = useRef<HTMLDivElement>(null);
  const dragScrollRef = useRef<number | null>(null);
  const dragScrollDirection = useRef<'up' | 'down' | null>(null);

  const updateEventMutation = useUpdateEvent();

  // Google Calendar sync
  const { data: googleCalendarStatus } = useGoogleCalendarStatus();
  const syncGoogleCalendar = useSyncGoogleCalendar();
  const hasSyncedRef = useRef(false);

  // Auto-sync with Google Calendar on page load (if connected)
  useEffect(() => {
    if (
      googleCalendarStatus?.connected &&
      googleCalendarStatus?.syncEnabled &&
      !hasSyncedRef.current &&
      !syncGoogleCalendar.isPending
    ) {
      hasSyncedRef.current = true;
      syncGoogleCalendar.mutate({});
    }
  }, [googleCalendarStatus?.connected, googleCalendarStatus?.syncEnabled]);

  // Calculate date range based on view mode
  const dateRange = useMemo(() => {
    if (viewMode === 'month') {
      const monthStart = startOfMonth(currentDate);
      const monthEnd = endOfMonth(currentDate);
      return {
        startDate: format(startOfWeek(monthStart), 'yyyy-MM-dd'),
        endDate: format(endOfWeek(monthEnd), 'yyyy-MM-dd'),
      };
    } else if (viewMode === 'day') {
      return {
        startDate: format(currentDate, 'yyyy-MM-dd'),
        endDate: format(currentDate, 'yyyy-MM-dd'),
      };
    } else {
      const weekStart = startOfWeek(currentDate);
      const weekEnd = endOfWeek(currentDate);
      return {
        startDate: format(weekStart, 'yyyy-MM-dd'),
        endDate: format(weekEnd, 'yyyy-MM-dd'),
      };
    }
  }, [currentDate, viewMode]);

  // Get current user for filtering events
  const currentUser = useAuthStore((state) => state.user);

  const params: EventListParams = {
    startDate: dateRange.startDate,
    endDate: dateRange.endDate,
    userId: currentUser?._id, // Only show events for current user
  };

  const { data: eventsData, isLoading } = useEvents(params);
  const events = eventsData?.events || [];

  // Calculate event stats
  const todayEvents = events.filter(event => {
    const eventDate = typeof event.startAt === 'string' ? parseISO(event.startAt) : event.startAt;
    return isToday(eventDate);
  }).length;

  const thisWeekEvents = events.filter(event => {
    const eventDate = typeof event.startAt === 'string' ? parseISO(event.startAt) : event.startAt;
    const weekStart = startOfWeek(new Date());
    const weekEnd = endOfWeek(new Date());
    return eventDate >= weekStart && eventDate <= weekEnd;
  }).length;

  // Scroll to current time on page load (with 2 hours of padding above)
  useEffect(() => {
    if (scrollContainerRef.current && (viewMode === 'week' || viewMode === 'day')) {
      const now = new Date();
      const currentHour = getHours(now);
      // Scroll to 2 hours before current time (or start of day if early morning)
      const scrollToHour = Math.max(0, currentHour - 2);
      const scrollPosition = scrollToHour * HOUR_HEIGHT;
      scrollContainerRef.current.scrollTop = scrollPosition;
    }
  }, [viewMode]);

  // Update current time indicator
  useEffect(() => {
    const updateCurrentTime = () => {
      if (currentTimeRef.current) {
        const now = new Date();
        const minutes = getHours(now) * 60 + getMinutes(now);
        const top = (minutes / 60) * HOUR_HEIGHT;
        currentTimeRef.current.style.top = `${top}px`;
      }
    };

    updateCurrentTime();
    const interval = setInterval(updateCurrentTime, 60000);
    return () => clearInterval(interval);
  }, []);

  // Cleanup drag scroll on unmount
  useEffect(() => {
    return () => {
      if (dragScrollRef.current) {
        cancelAnimationFrame(dragScrollRef.current);
      }
    };
  }, []);

  const handlePrevious = () => {
    switch (viewMode) {
      case 'day':
        setCurrentDate(subDays(currentDate, 1));
        break;
      case 'week':
        setCurrentDate(subWeeks(currentDate, 1));
        break;
      case 'month':
        setCurrentDate(subMonths(currentDate, 1));
        break;
    }
  };

  const handleNext = () => {
    switch (viewMode) {
      case 'day':
        setCurrentDate(addDays(currentDate, 1));
        break;
      case 'week':
        setCurrentDate(addWeeks(currentDate, 1));
        break;
      case 'month':
        setCurrentDate(addMonths(currentDate, 1));
        break;
    }
  };

  const handleToday = () => {
    setCurrentDate(new Date());
  };

  const handleDateClick = (date: Date, hour?: number) => {
    let eventDate = date;
    if (hour !== undefined) {
      eventDate = setHours(setMinutes(date, 0), hour);
    }
    setSelectedDate(eventDate);
    setIsCreateModalOpen(true);
  };

  const handleEventClick = (event: Event, e: React.MouseEvent) => {
    e.stopPropagation();
    setSelectedEvent(event);
  };

  const getTitle = () => {
    switch (viewMode) {
      case 'day':
        return format(currentDate, 'EEEE, MMMM d, yyyy');
      case 'week':
        const weekStart = startOfWeek(currentDate);
        const weekEnd = endOfWeek(currentDate);
        if (format(weekStart, 'MMM') === format(weekEnd, 'MMM')) {
          return `${format(weekStart, 'MMMM d')} - ${format(weekEnd, 'd, yyyy')}`;
        }
        return `${format(weekStart, 'MMM d')} - ${format(weekEnd, 'MMM d, yyyy')}`;
      case 'month':
        return format(currentDate, 'MMMM yyyy');
      default:
        return format(currentDate, 'MMMM yyyy');
    }
  };

  // Get events for a specific day
  const getEventsForDay = useCallback(
    (day: Date) => {
      return events.filter((event) => {
        const eventDate =
          typeof event.startAt === 'string' ? parseISO(event.startAt) : event.startAt;
        return isSameDay(eventDate, day);
      });
    },
    [events]
  );

  // Drag and drop handlers for events
  const handleEventDragStart = (e: React.DragEvent, event: Event) => {
    e.dataTransfer.setData('application/json', JSON.stringify({
      eventId: event._id,
      title: event.title,
      startAt: event.startAt,
      endAt: event.endAt,
    }));
    e.dataTransfer.effectAllowed = 'move';
  };

  // Continuous scroll during drag
  const startDragScroll = useCallback((direction: 'up' | 'down') => {
    if (dragScrollRef.current) return; // Already scrolling

    dragScrollDirection.current = direction;
    const scrollSpeed = 8;

    const scroll = () => {
      if (!scrollContainerRef.current || !dragScrollDirection.current) return;

      if (dragScrollDirection.current === 'up') {
        scrollContainerRef.current.scrollTop -= scrollSpeed;
      } else {
        scrollContainerRef.current.scrollTop += scrollSpeed;
      }

      dragScrollRef.current = requestAnimationFrame(scroll);
    };

    dragScrollRef.current = requestAnimationFrame(scroll);
  }, []);

  const stopDragScroll = useCallback(() => {
    if (dragScrollRef.current) {
      cancelAnimationFrame(dragScrollRef.current);
      dragScrollRef.current = null;
    }
    dragScrollDirection.current = null;
  }, []);

  const handleSlotDragOver = useCallback((e: React.DragEvent, day: Date, hour: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';

    // Auto-scroll when dragging near edges
    if (scrollContainerRef.current) {
      const container = scrollContainerRef.current;
      const rect = container.getBoundingClientRect();
      const edgeThreshold = 80;

      if (e.clientY < rect.top + edgeThreshold) {
        startDragScroll('up');
      } else if (e.clientY > rect.bottom - edgeThreshold) {
        startDragScroll('down');
      } else {
        stopDragScroll();
      }
    }

    // Only update state if the slot changed to prevent jitter
    setDragOverSlot(prev => {
      if (prev?.hour === hour && prev?.day?.getTime() === day.getTime()) {
        return prev;
      }
      return { day, hour };
    });
  }, [startDragScroll, stopDragScroll]);

  const handleSlotDragLeave = useCallback(() => {
    stopDragScroll();
  }, [stopDragScroll]);

  const handleSlotDrop = async (e: React.DragEvent, day: Date, hour: number) => {
    e.preventDefault();
    stopDragScroll();
    setDragOverSlot(null);

    const jsonData = e.dataTransfer.getData('application/json');
    if (!jsonData) return;

    try {
      const { eventId, startAt, endAt } = JSON.parse(jsonData);
      if (!eventId) return;

      // Calculate the original duration
      const originalStart = typeof startAt === 'string' ? parseISO(startAt) : startAt;
      const originalEnd = typeof endAt === 'string' ? parseISO(endAt) : endAt;
      const durationMinutes = differenceInMinutes(originalEnd, originalStart);

      // Create new start time at the dropped slot
      const newStart = setMinutes(setHours(day, hour), 0);
      const newEnd = addMinutes(newStart, durationMinutes);

      await updateEventMutation.mutateAsync({
        _id: eventId,
        startAt: newStart.toISOString(),
        endAt: newEnd.toISOString(),
      });

      toast.success('Event moved');
    } catch {
      toast.error('Failed to move event');
    }
  };

  // Months to show in left panel: current month + next N
  const leftPanelMonths = useMemo(() => {
    const start = startOfMonth(currentDate);
    return Array.from({ length: MINI_CALENDAR_MONTHS_AHEAD }, (_, i) =>
      addMonths(start, i)
    );
  }, [currentDate]);

  // Memoized callback for checking if day has events
  const hasEventsOnDay = useCallback((day: Date) => {
    return getEventsForDay(day).length > 0;
  }, [getEventsForDay]);

  // Week/Day View Component
  const TimeGrid = () => {
    const days =
      viewMode === 'day'
        ? [currentDate]
        : eachDayOfInterval({
            start: startOfWeek(currentDate),
            end: endOfWeek(currentDate),
          });

    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-hidden">
        {/* Day headers */}
        <div className="flex border-b border-border flex-shrink-0 z-10 bg-background">
          <div className="w-14 flex-shrink-0" />
          {days.map((day) => (
            <div
              key={day.toISOString()}
              className={cn(
                'flex-1 text-center py-2 border-l border-border/30',
                isToday(day) && 'bg-primary/5'
              )}
            >
              <div className="text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                {format(day, 'EEE')}
              </div>
              <div
                className={cn(
                  'text-[14px] font-semibold mt-0.5',
                  isToday(day)
                    ? 'w-8 h-8 mx-auto rounded-xl bg-primary text-primary-foreground flex items-center justify-center'
                    : 'text-foreground'
                )}
              >
                {format(day, 'd')}
              </div>
            </div>
          ))}
        </div>

        {/* Time grid */}
        <div ref={scrollContainerRef} className="flex-1 overflow-y-auto relative scroll-smooth" style={{ willChange: 'scroll-position' }}>
          <div className="flex" data-calendar-grid onDragLeave={() => { stopDragScroll(); setDragOverSlot(null); }}>
            {/* Time labels */}
            <div className="w-14 flex-shrink-0">
              {HOURS.map((hour) => (
                <div
                  key={hour}
                  className="pr-2 text-right text-[11px] font-medium text-muted-foreground"
                  style={{ height: HOUR_HEIGHT }}
                >
                  {hour === 0 ? '' : format(setHours(new Date(), hour), 'h a')}
                </div>
              ))}
            </div>

            {/* Day columns */}
            {days.map((day) => {
              const dayEvents = getEventsForDay(day);
              const isDayToday = isToday(day);

              return (
                <div
                  key={day.toISOString()}
                  className="flex-1 border-l border-border/30 relative"
                >
                  {HOURS.map((hour) => {
                    const isDropTarget = dragOverSlot?.day && isSameDay(dragOverSlot.day, day) && dragOverSlot.hour === hour;
                    return (
                      <div
                        key={hour}
                        className={cn(
                          "border-b border-border/20 cursor-pointer hover:bg-muted/50 transition-colors",
                          isDropTarget && "bg-primary/10 border-primary/30"
                        )}
                        style={{ height: HOUR_HEIGHT }}
                        onClick={() => handleDateClick(day, hour)}
                        onDragOver={(e) => handleSlotDragOver(e, day, hour)}
                        onDragLeave={handleSlotDragLeave}
                        onDrop={(e) => handleSlotDrop(e, day, hour)}
                      />
                    );
                  })}

                  {/* Current time indicator */}
                  {isDayToday && (
                    <div
                      ref={currentTimeRef}
                      className="absolute left-0 right-0 z-20 pointer-events-none"
                      style={{ top: 0 }}
                    >
                      <div className="flex items-center">
                        <div className="w-2.5 h-2.5 rounded-full bg-red-500 -ml-1 shadow-sm" />
                        <div className="flex-1 h-0.5 bg-red-500" />
                      </div>
                    </div>
                  )}

                  {/* Events */}
                  {dayEvents.map((event) => {
                    const startTime =
                      typeof event.startAt === 'string'
                        ? parseISO(event.startAt)
                        : event.startAt;
                    const endTime =
                      typeof event.endAt === 'string'
                        ? parseISO(event.endAt)
                        : event.endAt;

                    const startMinutes =
                      getHours(startTime) * 60 + getMinutes(startTime);
                    const duration = differenceInMinutes(endTime, startTime);
                    const top = (startMinutes / 60) * HOUR_HEIGHT;
                    const height = Math.max((duration / 60) * HOUR_HEIGHT, 20);
                    const color = getEventColor(event._id);

                    return (
                      <div
                        key={event._id}
                        draggable
                        onDragStart={(e) => handleEventDragStart(e, event)}
                        className={cn(
                          'absolute left-1 right-1 rounded-md px-2 py-1 text-xs cursor-grab overflow-hidden z-10 active:cursor-grabbing shadow-sm',
                          color.bg,
                          color.text,
                          event.status === 'cancelled' && 'opacity-50 line-through'
                        )}
                        style={{ top, height }}
                        onClick={(e) => handleEventClick(event, e)}
                      >
                        <div className="font-medium truncate">{event.title}</div>
                        {height > 28 && (
                          <div className="text-[10px] opacity-80 mt-0.5">
                            {format(startTime, 'h:mm a')} - {format(endTime, 'h:mm a')}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              );
            })}
          </div>
        </div>
      </div>
    );
  };

  // Month View Component
  const MonthGrid = () => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const calendarStart = startOfWeek(monthStart);
    const calendarEnd = endOfWeek(monthEnd);
    const days = eachDayOfInterval({ start: calendarStart, end: calendarEnd });

    return (
      <div className="flex-1 min-h-0 flex flex-col overflow-auto">
        {/* Week day headers */}
        <div className="grid grid-cols-7 border-b border-border flex-shrink-0 bg-muted/30">
          {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => (
            <div key={day} className="py-2 text-center text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
              {day}
            </div>
          ))}
        </div>

        <div className="flex-1 grid grid-cols-7 grid-rows-5">
          {days.map((day) => {
            const dayEvents = getEventsForDay(day);
            const isCurrentMonth = isSameMonth(day, currentDate);
            const isDayToday = isToday(day);

            return (
              <div
                key={day.toISOString()}
                className={cn(
                  'border-b border-r border-border/30 p-1.5 cursor-pointer hover:hover:bg-muted/30 overflow-hidden transition-colors',
                  !isCurrentMonth && 'bg-muted/10'
                )}
                onClick={() => handleDateClick(day)}
              >
                <div
                  className={cn(
                    'w-7 h-7 text-[13px] flex items-center justify-center rounded-xl font-semibold',
                    isDayToday && 'bg-primary text-primary-foreground',
                    !isDayToday && !isCurrentMonth && 'text-muted-foreground',
                    !isDayToday && isCurrentMonth && 'text-foreground'
                  )}
                >
                  {format(day, 'd')}
                </div>

                {/* Events */}
                <div className="mt-1 space-y-0.5">
                  {dayEvents.slice(0, 3).map((event) => {
                    const color = getEventColor(event._id);
                    const startTime =
                      typeof event.startAt === 'string'
                        ? parseISO(event.startAt)
                        : event.startAt;

                    return (
                      <div
                        key={event._id}
                        className={cn(
                          'text-[10px] px-1.5 py-0.5 rounded-md truncate cursor-pointer font-medium',
                          color.light,
                          event.status === 'cancelled' && 'line-through opacity-50'
                        )}
                        onClick={(e) => handleEventClick(event, e)}
                      >
                        <span className="font-semibold">
                          {format(startTime, 'h:mm')}
                        </span>{' '}
                        {event.title}
                      </div>
                    );
                  })}
                  {dayEvents.length > 3 && (
                    <div className="text-[10px] text-muted-foreground px-1.5 font-medium">
                      +{dayEvents.length - 3} more
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <ModulePage
      title="Calendar"
      subtitle={`${events.length} events`}
      overflowHidden
      onPanelMenuClick={() => setMobileSidebarOpen(true)}
      actions={
        <PageHeaderAction onClick={() => setIsCreateModalOpen(true)} icon={Plus}>
          New Event
        </PageHeaderAction>
      }
      tabs={
        <PageHeaderTabs>
          {(['day', 'week', 'month'] as ViewMode[]).map((mode) => (
            <PageHeaderTab
              key={mode}
              active={viewMode === mode}
              onClick={() => setViewMode(mode)}
            >
              {mode.charAt(0).toUpperCase() + mode.slice(1)}
            </PageHeaderTab>
          ))}
        </PageHeaderTabs>
      }
    >
      <div className="flex flex-1 min-h-0 overflow-hidden border-t border-border bg-white dark:bg-background text-[#202244] dark:text-foreground">
        {showMiniCalendar && (
          <aside className="hidden md:flex w-56 flex-shrink-0 flex-col min-h-0 overflow-hidden border-r border-border bg-background text-[#202244] dark:text-foreground">
            <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-border/30">
              {leftPanelMonths.map((month) => (
                <MiniCalendarBlock
                  key={format(month, 'yyyy-MM')}
                  displayMonth={month}
                  currentDate={currentDate}
                  onSelectDate={setCurrentDate}
                  hasEventsOnDay={hasEventsOnDay}
                />
              ))}
            </div>
          </aside>
        )}

        {/* Mobile sidebar overlay */}
        {mobileSidebarOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 md:hidden"
            onClick={() => setMobileSidebarOpen(false)}
          />
        )}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-50 w-72 flex flex-col bg-background text-[#202244] dark:text-foreground shadow-xl transition-transform duration-200 md:hidden border-r border-border',
            mobileSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          <div className="page-bar-row flex items-center justify-between border-b border-border">
            <span className="text-sm font-semibold text-[#202244] dark:text-foreground">Mini Calendar</span>
            <button
              onClick={() => setMobileSidebarOpen(false)}
              className="p-2 rounded-lg hover:bg-muted transition-colors"
            >
              <X className="h-5 w-5 text-muted-foreground" />
            </button>
          </div>
          <div className="flex-1 min-h-0 overflow-y-auto divide-y divide-border/30">
            {leftPanelMonths.map((month) => (
              <MiniCalendarBlock
                key={format(month, 'yyyy-MM')}
                displayMonth={month}
                currentDate={currentDate}
                onSelectDate={(date) => {
                  setCurrentDate(date);
                  setMobileSidebarOpen(false);
                }}
                hasEventsOnDay={hasEventsOnDay}
              />
            ))}
          </div>
        </aside>

        {/* Main content */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden min-w-0 bg-white dark:bg-background">
          {/* Sub-header with navigation - using shared SubToolbar.DateNav */}
          <SubToolbar.DateNav
            title={getTitle()}
            onPrevious={handlePrevious}
            onNext={handleNext}
            onToday={handleToday}
            onTogglePanel={() => setShowMiniCalendar(!showMiniCalendar)}
            panelVisible={showMiniCalendar}
            trailing={
              <SubToolbar.IconButton
                icon={<Gear className="w-4 h-4" />}
                onClick={() => setIsSettingsModalOpen(true)}
                title="Settings"
              />
            }
          />

          {isLoading ? (
            <div className="flex-1 flex items-center justify-center">
              <div className="animate-spin rounded-full h-9 w-9 border-2 border-border border-t-primary" />
            </div>
          ) : viewMode === 'month' ? (
            <MonthGrid />
          ) : (
            <TimeGrid />
          )}
        </div>
      </div>

      <CreateEventModal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          setSelectedDate(null);
        }}
        initialDate={selectedDate || undefined}
      />

      <EventDrawer
        event={selectedEvent}
        open={!!selectedEvent}
        onClose={() => setSelectedEvent(null)}
      />

      <GoogleCalendarSettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
      />
    </ModulePage>
  );
}
