import { cn } from '../../lib/utils';
import type { TaskPriority } from '@standard/shared';
import { Flag } from '@phosphor-icons/react';

interface TaskPriorityBadgeProps {
  priority: TaskPriority;
  className?: string;
}

// Dark mode optimized priority configurations
const priorityConfig: Record<TaskPriority, { bg: string; text: string; border: string; label: string; iconWeight: 'regular' | 'fill' }> = {
  low: {
    bg: 'bg-zinc-800',
    text: 'text-zinc-400',
    border: 'border-zinc-700',
    label: 'Low',
    iconWeight: 'regular'
  },
  normal: {
    bg: 'bg-sky-500/15',
    text: 'text-sky-400',
    border: 'border-sky-500/30',
    label: 'Normal',
    iconWeight: 'regular'
  },
  high: {
    bg: 'bg-orange-500/15',
    text: 'text-orange-400',
    border: 'border-orange-500/30',
    label: 'High',
    iconWeight: 'fill'
  },
  urgent: {
    bg: 'bg-red-500/15',
    text: 'text-red-400',
    border: 'border-red-500/30',
    label: 'Urgent',
    iconWeight: 'fill'
  },
};

export function TaskPriorityBadge({ priority, className }: TaskPriorityBadgeProps) {
  const config = priorityConfig[priority] || priorityConfig.normal;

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
      <Flag className="h-3.5 w-3.5" weight={config.iconWeight} />
      {config.label}
    </span>
  );
}
