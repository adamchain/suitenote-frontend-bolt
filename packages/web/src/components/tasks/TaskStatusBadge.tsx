import { cn } from '../../lib/utils';
import type { TaskStatus } from '@standard/shared';
import { Circle, Clock, CheckCircle, XCircle, Warning } from '@phosphor-icons/react';

interface TaskStatusBadgeProps {
  status: TaskStatus;
  showOverdue?: boolean;
  className?: string;
}

// Status configurations with light/dark mode support
const statusConfig: Record<TaskStatus, { bg: string; text: string; border: string; label: string; icon: React.ElementType }> = {
  pending: {
    bg: 'bg-zinc-100 dark:bg-zinc-800',
    text: 'text-zinc-600 dark:text-zinc-300',
    border: 'border-zinc-200 dark:border-zinc-700',
    label: 'Pending',
    icon: Circle
  },
  in_progress: {
    bg: 'bg-blue-100 dark:bg-blue-500/15',
    text: 'text-blue-600 dark:text-blue-400',
    border: 'border-blue-200 dark:border-blue-500/30',
    label: 'In Progress',
    icon: Clock
  },
  completed: {
    bg: 'bg-emerald-100 dark:bg-emerald-500/15',
    text: 'text-emerald-600 dark:text-emerald-400',
    border: 'border-emerald-200 dark:border-emerald-500/30',
    label: 'Completed',
    icon: CheckCircle
  },
  blocked: {
    bg: 'bg-red-100 dark:bg-red-500/15',
    text: 'text-red-600 dark:text-red-400',
    border: 'border-red-200 dark:border-red-500/30',
    label: 'Blocked',
    icon: XCircle
  },
};

export function TaskStatusBadge({ status, className }: TaskStatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.pending;
  const Icon = config.icon;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border',
        config.bg,
        config.text,
        config.border,
        className
      )}
    >
      <Icon className="h-3.5 w-3.5" weight={status === 'completed' ? 'fill' : 'regular'} />
      {config.label}
    </span>
  );
}

// Separate Overdue badge for clarity
export function OverdueBadge({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border',
        'bg-red-100 dark:bg-red-500/15 text-red-600 dark:text-red-400 border-red-200 dark:border-red-500/30',
        className
      )}
    >
      <Warning className="h-3.5 w-3.5" weight="fill" />
      Overdue
    </span>
  );
}
