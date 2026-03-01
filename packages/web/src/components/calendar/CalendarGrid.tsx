import { useMemo } from 'react';
import {
  format,
  startOfMonth,
  endOfMonth,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  isSameMonth,
  isSameDay,
  isToday,
  parseISO,
} from 'date-fns';
import { cn } from '../../lib/utils';
import type { Event } from '@standard/shared';

interface CalendarGridProps {
  currentDate: Date;
  events: Event[];
  onDateClick?: (date: Date) => void;
  onEventClick?: (event: Event) => void;
  className?: string;
}

export function CalendarGrid({
  currentDate,
  events,
  onDateClick,
  onEventClick,
  className,
}: CalendarGridProps) {
  const calendarDays = useMemo(() => {
    const monthStart = startOfMonth(currentDate);
    const monthEnd = endOfMonth(monthStart);
    const calendarStart = startOfWeek(monthStart);
    const calendarEnd = endOfWeek(monthEnd);

    return eachDayOfInterval({ start: calendarStart, end: calendarEnd });
  }, [currentDate]);

  const getEventsForDay = (day: Date) => {
    return events.filter((event) => {
      const eventDate = typeof event.startAt === 'string' ? parseISO(event.startAt) : event.startAt;
      return isSameDay(eventDate, day);
    });
  };

  const weekDays = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

  return (
    <div className={cn('bg-white rounded-lg shadow-sm border border-gray-300', className)}>
      {/* Week day headers */}
      <div className="grid grid-cols-7 border-b border-gray-300">
        {weekDays.map((day) => (
          <div
            key={day}
            className="py-3 text-center text-sm font-semibold text-gray-700 border-r last:border-r-0 border-gray-300"
          >
            {day}
          </div>
        ))}
      </div>

      {/* Calendar grid */}
      <div className="grid grid-cols-7">
        {calendarDays.map((day, index) => {
          const dayEvents = getEventsForDay(day);
          const isCurrentMonth = isSameMonth(day, currentDate);
          const isCurrentDay = isToday(day);

          return (
            <div
              key={day.toISOString()}
              className={cn(
                'min-h-[100px] p-2 border-r border-b border-gray-300 last:border-r-0 cursor-pointer hover:bg-gray-50',
                !isCurrentMonth && 'bg-gray-50',
                index >= calendarDays.length - 7 && 'border-b-0'
              )}
              onClick={() => onDateClick?.(day)}
            >
              <div
                className={cn(
                  'w-7 h-7 flex items-center justify-center rounded-full text-sm',
                  isCurrentDay && 'bg-primary-600 text-white font-semibold',
                  !isCurrentDay && !isCurrentMonth && 'text-gray-400',
                  !isCurrentDay && isCurrentMonth && 'text-gray-900'
                )}
              >
                {format(day, 'd')}
              </div>

              {/* Events */}
              <div className="mt-1 space-y-1">
                {dayEvents.slice(0, 3).map((event) => (
                  <div
                    key={event._id}
                    className={cn(
                      'text-xs px-2 py-1 rounded truncate cursor-pointer',
                      event.status === 'cancelled'
                        ? 'bg-red-100 text-red-800 line-through'
                        : 'bg-primary-100 text-primary-800 hover:bg-primary-200'
                    )}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEventClick?.(event);
                    }}
                  >
                    {event.title}
                  </div>
                ))}
                {dayEvents.length > 3 && (
                  <div className="text-xs text-gray-500 px-2">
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
}
