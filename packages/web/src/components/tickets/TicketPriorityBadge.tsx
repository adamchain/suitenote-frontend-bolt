import { Badge } from '../ui/Badge';
import type { TicketPriority } from '@standard/shared';

const PRIORITY_CONFIG: Record<TicketPriority, { label: string; variant: 'default' | 'secondary' | 'success' | 'warning' | 'destructive' }> = {
  low: { label: 'Low', variant: 'default' },
  normal: { label: 'Normal', variant: 'secondary' },
  high: { label: 'High', variant: 'warning' },
  urgent: { label: 'Urgent', variant: 'destructive' },
};

interface TicketPriorityBadgeProps {
  priority: TicketPriority;
  size?: 'sm' | 'md';
}

export default function TicketPriorityBadge({ priority, size = 'sm' }: TicketPriorityBadgeProps) {
  const config = PRIORITY_CONFIG[priority] || { label: priority, variant: 'default' as const };

  return (
    <Badge variant={config.variant} size={size}>
      {config.label}
    </Badge>
  );
}
