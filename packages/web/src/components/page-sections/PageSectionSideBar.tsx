import { cn } from '../../lib/utils';

/**
 * Page section: Sidebar (compact).
 * Vertical sidebar for navigation, filters, or secondary content.
 * Default: 240px wide (w-60), left side with right border.
 *
 * Usage:
 * ```tsx
 * <div className="flex flex-1 min-h-0 overflow-hidden">
 *   <PageSectionSideBar>
 *     <div className="p-2">
 *       <SearchInput placeholder="Search..." />
 *     </div>
 *     <nav className="flex-1 overflow-y-auto px-2">
 *       // Navigation items
 *     </nav>
 *   </PageSectionSideBar>
 *   <PageSectionMain>...</PageSectionMain>
 * </div>
 * ```
 */
export interface PageSectionSideBarProps {
  children: React.ReactNode;
  className?: string;
  /** Which edge the sidebar is on. Affects border placement. */
  side?: 'left' | 'right';
  /** Width: 'narrow' (176px), 'default' (240px), 'wide' (288px), or custom number */
  width?: number | 'default' | 'narrow' | 'wide';
}

export function PageSectionSideBar({
  children,
  className,
  side = 'left',
  width = 'default',
}: PageSectionSideBarProps) {
  const widthClass = typeof width === 'number'
    ? undefined
    : width === 'narrow' ? 'w-44' : width === 'wide' ? 'w-72' : 'w-60';

  return (
    <aside
      className={cn(
        'flex flex-col flex-shrink-0 min-h-0',
        'bg-background',
        side === 'right' && 'border-l border-border',
        side === 'left' && 'border-r border-border',
        widthClass,
        className
      )}
      style={typeof width === 'number' ? { width } : undefined}
    >
      {children}
    </aside>
  );
}
