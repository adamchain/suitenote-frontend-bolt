import { useMemo } from 'react';
import {
  format,
  startOfWeek,
  endOfWeek,
  eachDayOfInterval,
  eachHourOfInterval,
  isSameDay,
  isToday,
  parseISO,
  setHours,
  getHours,
  getMinutes,
  differenceInMinutes,
} from 'date-fns';
import { cn } from '../../lib/utils';
import type { Event } from '@standard/shared';

interface CalendarWeekViewProps {
  currentDate: Date;
  events: Event[];
  onTimeSlotClick?: (date: Date) => void;
  onEventClick?: (event: Event) => void;
  className?: string;
}

export function CalendarWeekView({
  currentDate,
  events,
  onTimeSlotClick,
  onEventClick,
  className,
}: CalendarWeekViewProps) {
  const weekDays = useMemo(() => {
    const weekStart = startOfWeek(currentDate);
    const weekEnd = endOfWeek(currentDate);
    return eachDayOfInterval({ start: weekStart, end: weekEnd });
  }, [currentDate]);

  const hours = useMemo(() => {
    const dayStart = setHours(new Date(), 7);
    const dayEnd = setHours(new Date(), 21);
    return eachHourOfInterval({ start: dayStart, end: dayEnd });
  }, []);

  const getEventsForDay = (day: Date) => {
    return events.filter((event) => {
      const eventDate = typeof event.startAt === 'string' ? parseISO(event.startAt) : event.startAt;
      return isSameDay(eventDate, day);
    });
  };

  const getEventPosition = (event: Event) => {
    const eventStart = typeof event.startAt === 'string' ? parseISO(event.startAt) : event.startAt;
    const eventEnd = typeof event.endAt === 'string' ? parseISO(event.endAt) : event.endAt;

    const startHour = getHours(eventStart) + getMinutes(eventStart) / 60;
    const duration = differenceInMinutes(eventEnd, eventStart);

    // Assuming grid starts at 7 AM
    const topOffset = (startHour - 7) * 64; // 64px per hour
    const height = (duration / 60) * 64;

    return {
      top: Math.max(0, topOffset),
      height: Math.max(32, height), // Minimum height of 32px
    };
  };

  return (
    <div className={cn('bg-card rounded-lg shadow-sm border border-border overflow-auto', className)}>
      {/* Header row with day names */}
      <div className="flex border-b border-border sticky top-0 bg-card z-10">
        <div className="w-16 flex-shrink-0 border-r border-border" />
        {weekDays.map((day) => (
          <div
            key={day.toISOString()}
            className={cn(
              'flex-1 py-3 text-center border-r last:border-r-0 border-border',
              isToday(day) && 'bg-primary/10'
            )}
          >
            <div className="text-sm font-semibold text-foreground/70">{format(day, 'EEE')}</div>
            <div
              className={cn(
                'w-8 h-8 mx-auto flex items-center justify-center rounded-full text-lg',
                isToday(day) && 'bg-primary text-primary-foreground'
              )}
            >
              {format(day, 'd')}
            </div>
          </div>
        ))}
      </div>

      {/* Time grid */}
      <div className="flex">
        {/* Time column */}
        <div className="w-16 flex-shrink-0 border-r border-border">
          {hours.map((hour) => (
            <div
              key={hour.toISOString()}
              className="h-16 border-b border-border text-xs text-muted-foreground text-right pr-2 pt-1"
            >
              {format(hour, 'h a')}
            </div>
          ))}
        </div>

        {/* Day columns */}
        {weekDays.map((day) => {
          const dayEvents = getEventsForDay(day);

          return (
            <div
              key={day.toISOString()}
              className={cn(
                'flex-1 relative border-r last:border-r-0 border-border',
                isToday(day) && 'bg-primary/5'
              )}
            >
              {/* Hour slots */}
              {hours.map((hour) => (
                <div
                  key={hour.toISOString()}
                  className="h-16 border-b border-border hover:bg-accent cursor-pointer"
                  onClick={() => {
                    const slotDate = new Date(day);
                    slotDate.setHours(getHours(hour), 0, 0, 0);
                    onTimeSlotClick?.(slotDate);
                  }}
                />
              ))}

              {/* Events */}
              {dayEvents.map((event) => {
                const position = getEventPosition(event);
                return (
                  <div
                    key={event._id}
                    className={cn(
                      'absolute left-1 right-1 px-2 py-1 rounded text-xs overflow-hidden cursor-pointer',
                      event.status === 'cancelled'
                        ? 'bg-red-100 text-red-800 line-through'
                        : 'bg-primary-100 text-primary-800 hover:bg-primary-200'
                    )}
                    style={{
                      top: `${position.top}px`,
                      height: `${position.height}px`,
                    }}
                    onClick={(e) => {
                      e.stopPropagation();
                      onEventClick?.(event);
                    }}
                  >
                    <div className="font-semibold truncate">{event.title}</div>
                    <div className="truncate">
                      {format(typeof event.startAt === 'string' ? parseISO(event.startAt) : event.startAt, 'h:mm a')}
                    </div>
                  </div>
                );
              })}
            </div>
          );
        })}
      </div>
    </div>
  );
}
