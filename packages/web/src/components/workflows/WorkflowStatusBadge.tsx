import { cn } from '../../lib/utils';
import type { WorkflowInstanceStatus } from '@standard/shared';

interface WorkflowStatusBadgeProps {
  status: WorkflowInstanceStatus;
  className?: string;
}

const statusConfig: Record<WorkflowInstanceStatus, { bg: string; text: string; label: string }> = {
  active: { bg: 'bg-blue-500/20', text: 'text-blue-400', label: 'In Progress' },
  completed: { bg: 'bg-green-500/20', text: 'text-green-400', label: 'Completed' },
  cancelled: { bg: 'bg-zinc-500/20', text: 'text-zinc-400', label: 'Cancelled' },
  paused: { bg: 'bg-yellow-500/20', text: 'text-yellow-400', label: 'On Hold' },
  failed: { bg: 'bg-red-500/20', text: 'text-red-400', label: 'Failed' },
};

export function WorkflowStatusBadge({ status, className }: WorkflowStatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.active;

  return (
    <span
      className={cn(
        'inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold',
        config.bg,
        config.text,
        className
      )}
    >
      {config.label}
    </span>
  );
}
