import { cn } from '../../lib/utils';
import type { EventStatus } from '@standard/shared';

interface EventStatusBadgeProps {
  status: EventStatus;
  className?: string;
}

const statusConfig: Record<EventStatus, { bg: string; text: string; label: string }> = {
  scheduled: { bg: 'bg-primary-100', text: 'text-blue-800', label: 'Scheduled' },
  confirmed: { bg: 'bg-green-100', text: 'text-green-800', label: 'Confirmed' },
  in_progress: { bg: 'bg-yellow-100', text: 'text-yellow-800', label: 'In Progress' },
  completed: { bg: 'bg-gray-100', text: 'text-gray-800', label: 'Completed' },
  cancelled: { bg: 'bg-red-100', text: 'text-red-800', label: 'Cancelled' },
  no_show: { bg: 'bg-orange-100', text: 'text-orange-800', label: 'No Show' },
};

export function EventStatusBadge({ status, className }: EventStatusBadgeProps) {
  const config = statusConfig[status] || statusConfig.scheduled;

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
