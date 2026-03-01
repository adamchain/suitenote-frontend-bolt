import { cn } from '../../lib/utils';

/**
 * Page section: Main Content Area.
 * Flexible content area that fills remaining space with proper scrolling.
 *
 * Usage:
 * - `<PageSectionMain>` - Default padding (p-3)
 * - `<PageSectionMain padding="none">` - Full-bleed content
 */
export interface PageSectionMainProps {
  children: React.ReactNode;
  className?: string;
  /** Padding: 'default' adds p-2, 'none' for full-bleed content */
  padding?: 'none' | 'default';
}

export function PageSectionMain({
  children,
  className,
  padding = 'default',
}: PageSectionMainProps) {
  return (
    <main
      className={cn(
        'flex-1 min-h-0 min-w-0 overflow-y-auto no-scrollbar bg-background',
        padding === 'default' && 'p-2',
        className
      )}
    >
      {children}
    </main>
  );
}
