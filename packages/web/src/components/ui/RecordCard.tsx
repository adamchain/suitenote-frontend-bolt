import { ReactNode } from 'react';
import { cn } from '../../lib/utils';

interface RecordCardProps {
  /** Main title */
  title: string;
  /** Secondary text below title */
  subtitle?: string;
  /** Icon or thumbnail on the left */
  icon?: ReactNode;
  /** Status badge or indicator */
  status?: ReactNode;
  /** Hover actions (buttons) */
  actions?: ReactNode;
  /** Footer content (metadata like date, size) */
  footer?: ReactNode;
  /** Additional content below subtitle */
  children?: ReactNode;
  /** Click handler */
  onClick?: () => void;
  /** Additional classes */
  className?: string;
  /** Card variant */
  variant?: 'default' | 'compact';
}

export function RecordCard({
  title,
  subtitle,
  icon,
  status,
  actions,
  footer,
  children,
  onClick,
  className,
  variant = 'default',
}: RecordCardProps) {
  const isCompact = variant === 'compact';

  return (
    <div
      onClick={onClick}
      className={cn(
        'bg-card rounded-xl border border-border transition-all group',
        'hover:border-primary/50',
        onClick && 'cursor-pointer',
        isCompact ? 'p-3' : 'p-4',
        className
      )}
    >
      {/* Header: Icon + Actions */}
      <div className="flex items-start justify-between mb-3">
        {icon && (
          <div className={cn(
            'bg-muted rounded-lg flex items-center justify-center flex-shrink-0',
            isCompact ? 'h-8 w-8' : 'h-10 w-10'
          )}>
            {icon}
          </div>
        )}
        {actions && (
          <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
            {actions}
          </div>
        )}
      </div>

      {/* Title */}
      <h3 className={cn(
        'font-medium text-foreground truncate',
        isCompact ? 'text-xs mb-0.5' : 'text-sm mb-1'
      )}>
        {title}
      </h3>

      {/* Subtitle */}
      {subtitle && (
        <p className={cn(
          'text-muted-foreground truncate',
          isCompact ? 'text-[10px] mb-1' : 'text-xs mb-2'
        )}>
          {subtitle}
        </p>
      )}

      {/* Status */}
      {status && (
        <div className="mb-2">
          {status}
        </div>
      )}

      {/* Additional content */}
      {children}

      {/* Footer */}
      {footer && (
        <div className={cn(
          'flex items-center justify-between text-muted-foreground',
          isCompact ? 'text-[10px]' : 'text-xs'
        )}>
          {footer}
        </div>
      )}
    </div>
  );
}

// ============ Action Button Helper ============
interface RecordCardActionProps {
  icon: ReactNode;
  onClick: (e: React.MouseEvent) => void;
  title?: string;
  variant?: 'default' | 'primary' | 'danger';
  className?: string;
}

export function RecordCardAction({
  icon,
  onClick,
  title,
  variant = 'default',
  className,
}: RecordCardActionProps) {
  const handleClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    onClick(e);
  };

  return (
    <button
      onClick={handleClick}
      className={cn(
        'p-1.5 rounded transition-colors',
        variant === 'default' && 'text-muted-foreground hover:bg-muted hover:text-foreground',
        variant === 'primary' && 'text-primary hover:bg-primary/10',
        variant === 'danger' && 'text-red-500 hover:bg-red-500/10',
        className
      )}
      title={title}
    >
      {icon}
    </button>
  );
}

// ============ Grid Container Helper ============
interface RecordCardGridProps {
  children: ReactNode;
  columns?: 2 | 3 | 4 | 5;
  className?: string;
}

export function RecordCardGrid({
  children,
  columns = 4,
  className,
}: RecordCardGridProps) {
  const colClasses: Record<number, string> = {
    2: 'grid-cols-1 md:grid-cols-2',
    3: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4',
    5: 'grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-5',
  };

  return (
    <div className={cn('grid gap-4', colClasses[columns], className)}>
      {children}
    </div>
  );
}
