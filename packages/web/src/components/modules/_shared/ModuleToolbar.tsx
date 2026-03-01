import { cn } from '../../../lib/utils';

/**
 * Standard toolbar slot for module pages. Wraps FilterBar (or custom toolbar content)
 * with consistent flex and gap so all modules share the same toolbar layout.
 */
export interface ModuleToolbarProps {
  children: React.ReactNode;
  className?: string;
}

export function ModuleToolbar({ children, className }: ModuleToolbarProps) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {children}
    </div>
  );
}
