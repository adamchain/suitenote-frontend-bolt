import { Badge } from '../ui/Badge';
import type { ProjectStatus } from '@standard/shared';

const STATUS_CONFIG: Record<ProjectStatus, { label: string; variant: 'default' | 'secondary' | 'success' | 'warning' | 'destructive' }> = {
  planning: { label: 'Planning', variant: 'secondary' },
  active: { label: 'Active', variant: 'warning' },
  blocked: { label: 'Blocked', variant: 'destructive' },
  completed: { label: 'Completed', variant: 'success' },
  archived: { label: 'Archived', variant: 'default' },
};

interface ProjectStatusBadgeProps {
  status: ProjectStatus;
  size?: 'sm' | 'default' | 'lg';
}

export default function ProjectStatusBadge({ status, size = 'sm' }: ProjectStatusBadgeProps) {
  const config = STATUS_CONFIG[status] || { label: status, variant: 'default' as const };

  return (
    <Badge variant={config.variant} size={size}>
      {config.label}
    </Badge>
  );
}
