import { cn } from '../../lib/utils';

/**
 * Standard list container: card surface + border + optional header row.
 * Use for DataTable wrappers, custom list UIs, and record grids so list pages
 * don't repeat the same Tailwind classes (bg-card, border-border, rounded-lg, etc.).
 */
export interface ListShellProps {
  children: React.ReactNode;
  /** Optional header row above the list (e.g. column titles, bulk actions) */
  header?: React.ReactNode;
  className?: string;
}

export function ListShell({ children, header, className }: ListShellProps) {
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
