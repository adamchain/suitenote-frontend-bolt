import { ReactNode } from 'react';
import { cn } from '../../lib/utils';

/**
 * ListRow - Compact list item component for email-like UIs.
 * Provides consistent styling for Gmail-style list rows.
 */
export interface ListRowProps {
  /** Row is selected */
  selected?: boolean;
  /** Row is highlighted (pinned, special) */
  highlighted?: boolean;
  /** Click handler */
  onClick?: () => void;
  /** Leading content (checkbox, pin, avatar, indicator) */
  leading?: ReactNode;
  /** Primary content section */
  primary: ReactNode;
  /** Secondary/trailing content (date, badge, count) */
  trailing?: ReactNode;
  /** Actions shown on hover */
  hoverActions?: ReactNode;
  /** Row height variant */
  variant?: 'compact' | 'default';
  /** Additional class names */
  className?: string;
  /** Unread/bold styling */
  unread?: boolean;
  /** Row group for accessibility */
  role?: string;
}

export function ListRow({
  selected,
  highlighted,
  onClick,
  leading,
  primary,
  trailing,
  hoverActions,
  variant = 'compact',
  className,
  unread,
  role,
}: ListRowProps) {
  return (
    <div
      onClick={onClick}
      role={role || (onClick ? 'button' : undefined)}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      className={cn(
        'flex items-center px-2 transition-colors group',
        variant === 'compact' ? 'h-8' : 'h-12 py-2',
        onClick && 'cursor-pointer',
        'hover:bg-muted/50',
        selected && 'bg-primary/5',
        highlighted && 'bg-amber-500/5',
        unread && 'font-semibold',
        className
      )}
    >
      {/* Leading section */}
      {leading && <div className="flex items-center gap-1 flex-shrink-0">{leading}</div>}

      {/* Primary content */}
      <div className="flex-1 min-w-0 flex items-center">{primary}</div>

      {/* Hover actions (shown on hover, positioned absolutely) */}
      {hoverActions && (
        <div className="hidden group-hover:flex items-center gap-1 mr-2">
          {hoverActions}
        </div>
      )}

      {/* Trailing section */}
      {trailing && (
        <div className="flex items-center gap-2 flex-shrink-0">{trailing}</div>
      )}
    </div>
  );
}

/**
 * ListRow.Cell - Fixed-width content cell
 */
export interface ListRowCellProps {
  children: ReactNode;
  /** Width class (e.g., 'w-44', 'w-20') */
  width?: string;
  /** Text alignment */
  align?: 'left' | 'center' | 'right';
  /** Truncate overflow text */
  truncate?: boolean;
  /** Additional class names */
  className?: string;
  /** Bold text for unread items */
  bold?: boolean;
  /** Muted/secondary text color */
  muted?: boolean;
}

function ListRowCell({
  children,
  width,
  align = 'left',
  truncate = true,
  className,
  bold,
  muted,
}: ListRowCellProps) {
  return (
    <div
      className={cn(
        'text-sm',
        width,
        truncate && 'truncate',
        align === 'right' && 'text-right',
        align === 'center' && 'text-center',
        bold && 'font-semibold',
        muted ? 'text-muted-foreground' : 'text-foreground',
        className
      )}
    >
      {children}
    </div>
  );
}

/**
 * ListRow.Indicator - Unread/status indicator dot
 */
export interface ListRowIndicatorProps {
  /** Show indicator */
  show?: boolean;
  /** Indicator color */
  color?: 'primary' | 'danger' | 'warning' | 'success';
  /** Filled or ring style */
  variant?: 'filled' | 'ring';
  /** Additional class names */
  className?: string;
}

function ListRowIndicator({
  show = true,
  color = 'primary',
  variant = 'filled',
  className,
}: ListRowIndicatorProps) {
  if (!show) {
    return <div className="w-2 flex-shrink-0" />;
  }

  const colorClasses = {
    primary: variant === 'filled' ? 'bg-primary' : 'border-primary',
    danger: variant === 'filled' ? 'bg-red-500' : 'border-red-500',
    warning: variant === 'filled' ? 'bg-yellow-500' : 'border-yellow-500',
    success: variant === 'filled' ? 'bg-green-500' : 'border-green-500',
  };

  return (
    <div className="w-2 flex-shrink-0 flex justify-center">
      <div
        className={cn(
          'h-2 w-2 rounded-full',
          variant === 'ring' ? 'border-2 bg-transparent' : '',
          colorClasses[color],
          className
        )}
      />
    </div>
  );
}

/**
 * ListRow.PinButton - Pin/unpin button for list items
 */
export interface ListRowPinButtonProps {
  /** Item is pinned */
  pinned?: boolean;
  /** Click handler */
  onClick?: (e: React.MouseEvent) => void;
  /** Additional class names */
  className?: string;
}

function ListRowPinButton({ pinned, onClick, className }: ListRowPinButtonProps) {
  return (
    <button
      onClick={(e) => {
        e.stopPropagation();
        onClick?.(e);
      }}
      className={cn(
        'w-6 flex-shrink-0 flex justify-center p-0.5 rounded transition-colors',
        pinned
          ? 'text-amber-500'
          : 'text-muted-foreground/30 hover:text-muted-foreground opacity-0 group-hover:opacity-100',
        className
      )}
      title={pinned ? 'Unpin' : 'Pin'}
    >
      <svg
        className="h-3.5 w-3.5"
        viewBox="0 0 256 256"
        fill="currentColor"
      >
        {pinned ? (
          // Filled pin icon
          <path d="M235.33,104l-53.47-53.47,15.31-15.31a8,8,0,0,0-11.31-11.31L170.55,39.18,117.08,85.65a8,8,0,0,0,0,11.31L139.31,119l-71.45,71.45L35.31,157.9a8,8,0,0,0-11.31,11.31l20.69,20.69a8,8,0,0,0,11.31,0l71.45-71.45L149.69,140.7a8,8,0,0,0,11.31,0l46.47-46.47,15.31,15.31a8,8,0,0,0,11.31-11.31Z" />
        ) : (
          // Outline pin icon
          <path d="M235.33,104l-53.47-53.47,15.31-15.31a8,8,0,0,0-11.31-11.31L170.55,39.18,117.08,85.65a8,8,0,0,0,0,11.31L139.31,119l-71.45,71.45L35.31,157.9a8,8,0,0,0-11.31,11.31l20.69,20.69a8,8,0,0,0,11.31,0l71.45-71.45L149.69,140.7a8,8,0,0,0,11.31,0l46.47-46.47,15.31,15.31a8,8,0,0,0,11.31-11.31Z" />
        )}
      </svg>
    </button>
  );
}

/**
 * ListRow.Badge - Small badge/count indicator
 */
export interface ListRowBadgeProps {
  children: ReactNode;
  /** Badge style */
  variant?: 'default' | 'primary' | 'muted';
  /** Additional class names */
  className?: string;
}

function ListRowBadge({ children, variant = 'default', className }: ListRowBadgeProps) {
  const variantClasses = {
    default: 'bg-muted text-muted-foreground',
    primary: 'bg-primary/20 text-primary',
    muted: 'bg-muted/50 text-muted-foreground',
  };

  return (
    <span
      className={cn(
        'text-xs px-1.5 py-0.5 rounded flex-shrink-0',
        variantClasses[variant],
        className
      )}
    >
      {children}
    </span>
  );
}

/**
 * ListRow.Date - Formatted date display
 */
export interface ListRowDateProps {
  children: ReactNode;
  /** Bold for unread items */
  bold?: boolean;
  /** Additional class names */
  className?: string;
}

function ListRowDate({ children, bold, className }: ListRowDateProps) {
  return (
    <div
      className={cn(
        'w-20 text-right text-xs flex-shrink-0',
        bold ? 'font-semibold text-foreground' : 'text-muted-foreground',
        className
      )}
    >
      {children}
    </div>
  );
}

/**
 * ListRow.Container - Container for list of rows
 */
export interface ListRowContainerProps {
  children: ReactNode;
  /** Show dividers between rows */
  dividers?: boolean;
  /** Additional class names */
  className?: string;
}

function ListRowContainer({ children, dividers = true, className }: ListRowContainerProps) {
  return (
    <div className={cn(dividers && 'divide-y divide-border', className)}>
      {children}
    </div>
  );
}

// Attach sub-components
ListRow.Cell = ListRowCell;
ListRow.Indicator = ListRowIndicator;
ListRow.PinButton = ListRowPinButton;
ListRow.Badge = ListRowBadge;
ListRow.Date = ListRowDate;
ListRow.Container = ListRowContainer;
