import { forwardRef, useState, useRef, useEffect } from 'react';
import { format, startOfMonth, endOfMonth, eachDayOfInterval, isSameMonth, isSameDay, addMonths, subMonths, isToday } from 'date-fns';
import { cn } from '../../../lib/utils';
import { Calendar, CaretLeft, CaretRight } from '@phosphor-icons/react';

interface DatePickerProps {
  value?: Date | null;
  onChange: (date: Date | null) => void;
  label?: string;
  error?: string;
  hint?: string;
  placeholder?: string;
  minDate?: Date;
  maxDate?: Date;
  disabled?: boolean;
  required?: boolean;
  name?: string;
}

export const DatePicker = forwardRef<HTMLInputElement, DatePickerProps>(
  ({ value, onChange, label, error, hint, placeholder = 'Select date', minDate, maxDate, disabled, required, name }, ref) => {
    const [isOpen, setIsOpen] = useState(false);
    const [currentMonth, setCurrentMonth] = useState(value || new Date());
    const containerRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
      const handleClickOutside = (event: MouseEvent) => {
        if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
          setIsOpen(false);
        }
      };

      document.addEventListener('mousedown', handleClickOutside);
      return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const days = eachDayOfInterval({
      start: startOfMonth(currentMonth),
      end: endOfMonth(currentMonth),
    });

    const startDayOfWeek = startOfMonth(currentMonth).getDay();

    const handleDateSelect = (date: Date) => {
      onChange(date);
      setIsOpen(false);
    };

    const isDateDisabled = (date: Date) => {
      if (minDate && date < minDate) return true;
      if (maxDate && date > maxDate) return true;
      return false;
    };

    return (
      <div className="w-full" ref={containerRef}>
        {label && (
          <label className="block text-sm font-semibold text-foreground mb-1">
            {label}
            {required && <span className="text-red-500 ml-1">*</span>}
          </label>
        )}
        <div className="relative">
          <input
            ref={ref}
            type="text"
            name={name}
            readOnly
            value={value ? format(value, 'MMM d, yyyy') : ''}
            placeholder={placeholder}
            disabled={disabled}
            onClick={() => !disabled && setIsOpen(!isOpen)}
            className={cn(
              'block w-full px-3 py-2 pr-10 text-sm text-foreground cursor-pointer',
              'bg-background border rounded-md',
              'placeholder:text-muted-foreground',
              'focus:outline-none focus:ring-2 focus:ring-offset-0',
              error
                ? 'border-red-500/50 focus:border-red-500 focus:ring-red-500/50'
                : 'border-border focus:border-primary focus:ring-primary/50',
              'disabled:bg-muted disabled:text-muted-foreground disabled:cursor-not-allowed'
            )}
          />
          <Calendar className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />

          {isOpen && (
            <div className="absolute z-50 mt-1 p-3 bg-popover border border-border rounded-lg shadow-lg">
              {/* Calendar header */}
              <div className="flex items-center justify-between mb-2">
                <button
                  type="button"
                  onClick={() => setCurrentMonth(subMonths(currentMonth, 1))}
                  className="p-1 hover:bg-accent rounded text-muted-foreground hover:text-foreground"
                >
                  <CaretLeft className="h-5 w-5" />
                </button>
                <span className="text-sm font-semibold text-foreground">
                  {format(currentMonth, 'MMMM yyyy')}
                </span>
                <button
                  type="button"
                  onClick={() => setCurrentMonth(addMonths(currentMonth, 1))}
                  className="p-1 hover:bg-accent rounded text-muted-foreground hover:text-foreground"
                >
                  <CaretRight className="h-5 w-5" />
                </button>
              </div>

              {/* Day headers */}
              <div className="grid grid-cols-7 gap-1 mb-1">
                {['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'].map((day) => (
                  <div key={day} className="w-8 h-8 flex items-center justify-center text-xs text-muted-foreground">
                    {day}
                  </div>
                ))}
              </div>

              {/* Days grid */}
              <div className="grid grid-cols-7 gap-1">
                {/* Empty cells for days before start of month */}
                {Array.from({ length: startDayOfWeek }).map((_, i) => (
                  <div key={`empty-${i}`} className="w-8 h-8" />
                ))}

                {days.map((day) => {
                  const isSelected = value && isSameDay(day, value);
                  const isCurrentMonth = isSameMonth(day, currentMonth);
                  const disabled = isDateDisabled(day);

                  return (
                    <button
                      key={day.toISOString()}
                      type="button"
                      onClick={() => !disabled && handleDateSelect(day)}
                      disabled={disabled}
                      className={cn(
                        'w-8 h-8 flex items-center justify-center text-sm rounded text-foreground/80',
                        'transition-colors',
                        isSelected && 'bg-primary text-primary-foreground',
                        !isSelected && isToday(day) && 'bg-primary/20 text-primary',
                        !isSelected && !isToday(day) && isCurrentMonth && 'hover:bg-accent',
                        !isCurrentMonth && 'text-muted-foreground/50',
                        disabled && 'opacity-50 cursor-not-allowed'
                      )}
                    >
                      {format(day, 'd')}
                    </button>
                  );
                })}
              </div>

              {/* Today button */}
              <div className="mt-2 pt-2 border-t border-border">
                <button
                  type="button"
                  onClick={() => handleDateSelect(new Date())}
                  className="w-full px-3 py-1 text-sm text-primary hover:bg-primary/10 rounded"
                >
                  Today
                </button>
              </div>
            </div>
          )}
        </div>
        {error && (
          <p className="mt-1 text-sm text-destructive">{error}</p>
        )}
        {hint && !error && (
          <p className="mt-1 text-sm text-muted-foreground">{hint}</p>
        )}
      </div>
    );
  }
);

DatePicker.displayName = 'DatePicker';
