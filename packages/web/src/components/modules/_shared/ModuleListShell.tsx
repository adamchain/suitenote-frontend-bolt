import { cn } from '../../../lib/utils';

/**
 * Standard list container for module pages. Applies consistent card surface and border
 * so list UIs (DataTable, RecordCardGrid, custom lists) don't repeat the same Tailwind
 * classes everywhere.
 */
export interface ModuleListShellProps {
  children: React.ReactNode;
  /** Optional header row above the list (e.g. column titles, bulk actions) */
  header?: React.ReactNode;
  className?: string;
}

export function ModuleListShell({ children, header, className }: ModuleListShellProps) {
  return (
    <div
      className={cn(
        'bg-card border border-border rounded-lg overflow-hidden',
        className
      )}
    >
      {header && (
        <div className="flex items-center border-b border-border bg-muted/30 px-4 py-2">
          {header}
        </div>
      )}
      {children}
    </div>
  );
}
