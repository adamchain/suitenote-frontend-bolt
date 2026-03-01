import { cn } from '../../lib/utils';

/**
 * Page section: Compact inline toolbar.
 * Finder-style toolbar segment with controls.
 */
export interface PageSectionToolbarProps {
  children: React.ReactNode;
  className?: string;
}

export function PageSectionToolbar({ children, className }: PageSectionToolbarProps) {
  return (
    <div
      className={cn(
        'inline-flex items-center h-6 px-1.5 gap-1 bg-background/50 border border-border/50 rounded-md',
        className
      )}
    >
      {children}
    </div>
  );
}
