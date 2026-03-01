import * as React from 'react';
import { cn } from '@/lib/utils';
import { CaretDown, CaretRight } from '@phosphor-icons/react';

export interface CollapsibleHeaderProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** Section/group label */
  label: React.ReactNode;
  /** Item count badge */
  count?: number;
  /** Whether section is expanded */
  isExpanded?: boolean;
  /** Called when toggle is clicked */
  onToggle?: (expanded: boolean) => void;
  /** Custom icon instead of caret */
  icon?: React.ReactNode;
  /** Show count badge */
  showCount?: boolean;
  /** Custom class for icon */
  iconClassName?: string;
}

/**
 * Collapsible Header - Expandable section header with optional count badge
 * 
 * Used in: Activity grouping, Sidebar sections, Filterable lists
 * 
 * @example
 * <CollapsibleHeader
 *   label="Today"
 *   count={5}
 *   isExpanded={expanded}
 *   onToggle={(expanded) => setExpanded(expanded)}
 * />
 */
export const CollapsibleHeader = React.forwardRef<
  HTMLButtonElement,
  CollapsibleHeaderProps
>(({
  label,
  count,
  isExpanded = false,
  onToggle,
  icon,
  showCount = true,
  iconClassName,
  className,
  ...props
}, ref) => {
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    onToggle?.(!isExpanded);
    props.onClick?.(e);
  };

  return (
    <button
      ref={ref}
      type="button"
      onClick={handleClick}
      className={cn(
        'flex items-center gap-2 py-2 px-0 w-full',
        'hover:bg-white/5 transition-colors',
        'text-left font-medium',
        className
      )}
      {...props}
    >
      {/* Icon/Caret */}
      {icon ? (
        icon
      ) : (
        <>
          {isExpanded ? (
            <CaretDown className={cn('w-4 h-4 text-zinc-500 flex-shrink-0', iconClassName)} />
          ) : (
            <CaretRight className={cn('w-4 h-4 text-zinc-500 flex-shrink-0', iconClassName)} />
          )}
        </>
      )}

      {/* Label */}
      <span className="text-sm font-medium text-white">
        {label}
      </span>

      {/* Count Badge */}
      {showCount && count !== undefined && (
        <span className="text-xs text-zinc-500 ml-auto tabular-nums">
          {count}
        </span>
      )}
    </button>
  );
});

CollapsibleHeader.displayName = 'CollapsibleHeader';
