import { cn } from '../../lib/utils';

/**
 * Tasks-style list container: single white panel with design-system border, radius, shadow.
 * Use for list view (rows with content-panel-row) and for grid view (grid of ContentCard inside).
 * Matches TasksListPage, ContactsListPage list container.
 */
export interface ContentListPanelProps {
  children: React.ReactNode;
  /** Outer wrapper class (e.g. mx-4 mt-4 for page layout) */
  className?: string;
  /** No rounded/shadow; use when nesting inside another panel */
  flat?: boolean;
}

const PANEL_CLASS =
  'rounded-2xl border border-border bg-card shadow-sm dark:shadow-none overflow-hidden';

export function ContentListPanel({ children, className, flat }: ContentListPanelProps) {
  return (
    <div
      className={cn(
        !flat && PANEL_CLASS,
        flat && 'border border-border bg-card overflow-hidden',
        className
      )}
    >
      {children}
    </div>
  );
}

/**
 * Single card for grid view — same design as list panel (border, radius, typography).
 * Base card UI on tasks list row: content-panel-heading, content-panel-meta, same hover.
 */
export interface ContentCardProps {
  children: React.ReactNode;
  onClick?: () => void;
  className?: string;
  /** Slightly muted (e.g. past items) */
  muted?: boolean;
}

export function ContentCard({ children, onClick, className, muted }: ContentCardProps) {
  return (
    <div
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onClick={onClick}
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
        'rounded-2xl border border-border bg-card shadow-sm dark:shadow-none',
        'p-4 transition-all cursor-pointer',
        onClick && 'hover:border-primary/50 hover:shadow-md',
        muted && 'opacity-70',
        className
      )}
    >
      {children}
    </div>
  );
}

/** Heading inside ContentCard — matches Modal title weight/size */
export function ContentCardTitle({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('text-[14px] font-semibold leading-tight text-foreground', className)}>
      {children}
    </div>
  );
}

/** Meta/secondary line inside ContentCard — matches Modal description */
export function ContentCardMeta({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <div className={cn('text-[12px] font-medium mt-1 text-muted-foreground', className)}>
      {children}
    </div>
  );
}
