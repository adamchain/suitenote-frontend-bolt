import { cn } from '@/lib/utils';

export interface TwoPanelLayoutProps {
  /** Left (list) panel content. Typically narrow. */
  listPanel: React.ReactNode;
  /** Right (detail) panel content. */
  detailPanel: React.ReactNode;
  /** Optional header rendered above the two-panel area */
  header?: React.ReactNode;
  /** Optional width for list panel (default 280px - compact). */
  listWidth?: number | string;
  /** Empty state for detail panel when nothing is selected */
  emptyState?: React.ReactNode;
  /** Whether to show empty state (when no item selected) */
  showEmptyState?: boolean;
  /** Optional class for layout + panels background (default bg-background). Use e.g. bg-white for tasks. */
  contentClassName?: string;
  className?: string;
}

/**
 * Two-panel layout (compact): list on the left, detail on the right.
 * Optionally renders a PageHeader above the panels.
 */
export function TwoPanelLayout({
  listPanel,
  detailPanel,
  header,
  listWidth = 280,
  emptyState,
  showEmptyState = false,
  contentClassName = 'bg-background',
  className,
}: TwoPanelLayoutProps) {
  const listWidthStyle =
    typeof listWidth === 'number' ? `${listWidth}px` : listWidth;

  return (
    <div
      className={cn(
        'flex flex-col h-full min-h-0 w-full overflow-hidden',
        contentClassName,
        className
      )}
    >
      {header}
      <div className="flex flex-1 min-h-0 w-full overflow-hidden">
        {/* List Panel - own scroll, does not scroll with detail */}
        <aside
          className="flex shrink-0 flex-col h-full border-r border-border overflow-hidden"
          style={{ width: listWidthStyle }}
        >
          <div className="flex-1 min-h-0 overflow-y-auto overflow-x-hidden overscroll-contain">
            {listPanel}
          </div>
        </aside>

        {/* Detail Panel - own scroll, does not scroll with list */}
        <div className="flex min-w-0 flex-1 flex-col min-h-0 overflow-hidden">
          {showEmptyState && emptyState ? (
            <div className="flex-1 flex items-center justify-center min-h-0">
              {emptyState}
            </div>
          ) : (
            <div className="min-h-0 flex-1 flex flex-col overflow-hidden">
              {detailPanel}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/** Default empty state component (compact) */
export function DefaultEmptyState({ message = 'No Item Selected' }: { message?: string }) {
  return (
    <p className="text-sm text-muted-foreground/50 font-light tracking-wide">
      {message}
    </p>
  );
}
