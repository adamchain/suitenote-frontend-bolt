import { cn } from '../../../lib/utils';
import { PageSectionPage } from '../../page-sections/PageSectionPage';
import { PageHeader } from '../../page-sections/PageHeader';

/**
 * Standard module page wrapper: one layout contract for all list/detail module pages.
 * Uses PageSectionPage + PageHeader + content area with consistent padding and overflow.
 *
 * Spacing follows ChatGPT-like patterns:
 * - Compact header (h-11)
 * - Generous content padding (p-4 mobile, p-6 desktop)
 * - Optional max-width constraint for readability
 */
export interface ModulePageProps {
  /** Page title */
  title: string;
  /** Optional subtitle (e.g. "42 contacts") */
  subtitle?: string;
  /** Extra content next to title (badge, counter) */
  titleExtra?: React.ReactNode;
  /** Action buttons on the right (New, Import, etc.) */
  actions?: React.ReactNode;
  /** Left side of toolbar row (e.g. list/grid view toggle) — aligned left on gray bar */
  toolbarLeft?: React.ReactNode;
  /** Right side of toolbar row (usually FilterBar: search, filters) */
  toolbar?: React.ReactNode;
  /** Tab bar (PageHeaderTabs) — after toolbarLeft on gray row */
  tabs?: React.ReactNode;
  /** @deprecated Stats bar is no longer shown; prop kept for API compatibility */
  stats?: Array<{ label: string; value: number | string; color: string; highlight?: boolean; icon?: React.ReactNode }>;
  /** Main content */
  children: React.ReactNode;
  /** Class for the root PageSectionPage */
  className?: string;
  /** Class for the content wrapper (below header/stats) */
  contentClassName?: string;
  /** If true, content area gets overflow-hidden and min-h-0 for full-height views (calendar, kanban) */
  overflowHidden?: boolean;
  /** Content max width: 'full' (default), '5xl' (1024px - dashboard style), 'lg' (1024px), 'xl' (1280px), '2xl' (1536px) */
  maxWidth?: 'full' | '5xl' | 'lg' | 'xl' | '2xl';
  /** Panel menu button handler - for pages with panel sidebars (emails, calendar, etc.) */
  onPanelMenuClick?: () => void;
  /** Back link (e.g. { to: '/forms', label: 'Forms' }) */
  backLink?: { to: string; label: string };
}

export function ModulePage({
  title,
  subtitle,
  titleExtra,
  actions,
  toolbarLeft,
  toolbar,
  tabs,
  stats: _stats,
  children,
  className,
  contentClassName,
  overflowHidden = false,
  maxWidth = 'full',
  onPanelMenuClick,
  backLink,
}: ModulePageProps) {
  const maxWidthClasses = {
    full: '',
    lg: 'max-w-screen-lg mx-auto',
    xl: 'max-w-screen-xl mx-auto',
    '2xl': 'max-w-screen-2xl mx-auto',
    '5xl': 'max-w-5xl mx-auto', // Dashboard-style (1024px)
  };

  const hasToolbarRow = toolbarLeft || toolbar || tabs;

  return (
    <PageSectionPage
      className={cn(
        'h-full min-h-0 flex flex-col',
        overflowHidden && 'overflow-hidden',
        className
      )}
    >
      {/* 1. Header bar — title + actions (buttons) only */}
      <PageHeader
        title={title}
        subtitle={subtitle}
        titleExtra={titleExtra}
        actions={actions}
        onPanelMenuClick={onPanelMenuClick}
        backLink={backLink}
      />

      {/* 2. Toolbar row — toolbarLeft (e.g. view toggle) + tabs (left), FilterBar (right) */}
      {hasToolbarRow && (
        <div className="page-toolbar-row">
          <div className="page-toolbar-row__tools flex items-center gap-2 min-w-0 flex-1 overflow-x-auto overflow-y-visible">
            {toolbarLeft}
            {tabs}
          </div>
          <div className="page-toolbar-row__tools flex items-center gap-2 min-w-0 shrink-0 overflow-x-auto overflow-y-visible">
            {toolbar}
          </div>
        </div>
      )}

      {/* 3. Main content — gray background (matches tasks page) */}
      <div
        className={cn(
          'flex-1 min-h-0',
          overflowHidden && 'flex flex-col overflow-hidden',
          !overflowHidden && 'overflow-y-auto',
          'bg-background',
          contentClassName
        )}
      >
        <div className={cn(
          maxWidthClasses[maxWidth],
          'w-full',
          !overflowHidden && 'p-4',
          overflowHidden && 'h-full min-h-0 flex flex-col'
        )}>
          {children}
        </div>
      </div>
    </PageSectionPage>
  );
}
