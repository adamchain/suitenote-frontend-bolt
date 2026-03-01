import { useState, useEffect, useCallback, ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { debounce } from '../../lib/utils';
import { MagnifyingGlass, X, SquaresFour, List, Rows, Kanban } from '@phosphor-icons/react';
import { ToolbarSelect, type ToolbarSelectOption } from './ToolbarSelect';

/**
 * Clean Minimalist Filter Bar
 *
 * Provides consistent filter/search placement across all modules.
 */

// ============ Root Component ============
interface FilterBarProps {
  children: ReactNode;
  className?: string;
}

export function FilterBar({ children, className }: FilterBarProps) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {children}
    </div>
  );
}

// ============ Search Component ============
interface FilterBarSearchProps {
  value?: string;
  onChange: (value: string) => void;
  placeholder?: string;
  className?: string;
  debounceMs?: number;
  autoFocus?: boolean;
}

function FilterBarSearch({
  value: controlledValue,
  onChange,
  placeholder = 'Search...',
  className,
  debounceMs = 300,
  autoFocus = false,
}: FilterBarSearchProps) {
  const [internalValue, setInternalValue] = useState(controlledValue || '');

  useEffect(() => {
    if (controlledValue !== undefined) {
      setInternalValue(controlledValue);
    }
  }, [controlledValue]);

  const debouncedOnChange = useCallback(
    debounce((val: string) => {
      onChange(val);
    }, debounceMs),
    [onChange, debounceMs]
  );

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newValue = e.target.value;
    setInternalValue(newValue);
    debouncedOnChange(newValue);
  };

  const handleClear = () => {
    setInternalValue('');
    onChange('');
  };

  /* Shared toolbar row style: matches .page-toolbar-row__tools input */
  const inputClass = cn(
    'w-full h-8 text-[0.875rem] font-medium rounded-lg',
    'bg-transparent border border-transparent',
    'text-foreground placeholder:text-muted-foreground',
    'hover:border-border focus:outline-none focus:border-primary focus:ring-2 focus:ring-primary/20',
    'transition-[border-color,box-shadow] duration-150',
    'pl-8 pr-8'
  );

  return (
    <div className={cn('relative w-full sm:w-52', className)}>
      <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground pointer-events-none" />
      <input
        type="text"
        value={internalValue}
        onChange={handleChange}
        placeholder={placeholder}
        autoFocus={autoFocus}
        className={inputClass}
      />
      {internalValue && (
        <button
          type="button"
          onClick={handleClear}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 text-muted-foreground hover:text-foreground transition-colors rounded"
        >
          <X className="h-4 w-4" />
        </button>
      )}
    </div>
  );
}

// ============ Select Component (uses shared ToolbarSelect) ============
interface FilterBarSelectProps {
  value: string;
  onChange: (value: string) => void;
  options: ToolbarSelectOption[];
  placeholder?: string;
  className?: string;
}

function FilterBarSelect(props: FilterBarSelectProps) {
  return <ToolbarSelect {...props} />;
}

// ============ View Toggle Component ============
type ViewMode = 'grid' | 'list' | 'board' | 'rows';

interface FilterBarViewToggleProps {
  value: ViewMode;
  onChange: (value: ViewMode) => void;
  options?: ViewMode[];
  className?: string;
}

const viewIcons: Record<ViewMode, typeof SquaresFour> = {
  grid: SquaresFour,
  list: List,
  board: Kanban,
  rows: Rows,
};

function FilterBarViewToggle({
  value,
  onChange,
  options = ['grid', 'list'],
  className,
}: FilterBarViewToggleProps) {
  return (
    <div className={cn(
      'flex items-center h-9 rounded-full p-1 bg-[#E8F1FF]/50 dark:bg-[#E8F1FF]/30 border border-transparent gap-0.5',
      className
    )}>
      {options.map((mode) => {
        const Icon = viewIcons[mode];
        const isActive = value === mode;
        return (
          <button
            key={mode}
            onClick={() => onChange(mode)}
            className={cn(
              'h-7 w-7 flex items-center justify-center rounded-full transition-all',
              isActive
                ? 'bg-[#E8F1FF] text-[#202244] dark:bg-[#E8F1FF] dark:text-[#202244]'
                : 'text-muted-foreground hover:text-foreground hover:bg-[#E8F1FF]/50 dark:hover:bg-[#E8F1FF]/30'
            )}
            title={mode.charAt(0).toUpperCase() + mode.slice(1)}
          >
            <Icon className="w-4 h-4" />
          </button>
        );
      })}
    </div>
  );
}

// ============ Divider Component ============
function FilterBarDivider() {
  return (
    <div className="h-4 w-px bg-border/50" />
  );
}

// ============ Spacer Component ============
function FilterBarSpacer() {
  return <div className="flex-1" />;
}

// ============ Group Component ============
interface FilterBarGroupProps {
  children: ReactNode;
  className?: string;
}

function FilterBarGroup({ children, className }: FilterBarGroupProps) {
  return (
    <div className={cn('flex items-center gap-1', className)}>
      {children}
    </div>
  );
}

// ============ Exports ============
FilterBar.Search = FilterBarSearch;
FilterBar.Select = FilterBarSelect;
FilterBar.ViewToggle = FilterBarViewToggle;
FilterBar.Divider = FilterBarDivider;
FilterBar.Spacer = FilterBarSpacer;
FilterBar.Group = FilterBarGroup;

export type { ToolbarSelectOption, ViewMode };
export { ToolbarSelect } from './ToolbarSelect';
