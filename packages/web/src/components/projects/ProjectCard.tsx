import { formatDistanceToNow } from 'date-fns';
import { cn } from '../../lib/utils';
import ProjectStatusBadge from './ProjectStatusBadge';
import type { Project } from '../../services/projects.api';
import { Calendar, User, CheckCircle, Warning } from '@phosphor-icons/react';

interface ProjectCardProps {
  project: Project;
  onClick?: () => void;
  isSelected?: boolean;
}

export default function ProjectCard({ project, onClick, isSelected }: ProjectCardProps) {
  const isOverdue = project.targetDate && new Date(project.targetDate) < new Date() &&
    project.status !== 'completed' && project.status !== 'archived';

  const contactName = project.contact?.attributes
    ? `${project.contact.attributes.firstName || ''} ${project.contact.attributes.lastName || ''}`.trim()
    : null;

  const ownerName = project.owner
    ? `${project.owner.firstName} ${project.owner.lastName}`
    : null;

  const progressPercent = project.progressPercent || 0;

  return (
    <div
      onClick={onClick}
      className={cn(
        'p-4 border rounded-lg cursor-pointer transition-all hover:border-primary/50 hover:shadow-sm',
        isSelected ? 'border-primary bg-primary/5' : 'border-border bg-card',
        isOverdue && 'border-destructive/50'
      )}
    >
      {/* Header */}
      <div className="flex items-start justify-between gap-2 mb-3">
        <div className="flex-1 min-w-0">
          <h4 className="font-medium text-sm line-clamp-1 mb-1">{project.name}</h4>
          {contactName && (
            <p className="text-xs text-muted-foreground">
              Client: {contactName}
            </p>
          )}
        </div>
        <ProjectStatusBadge status={project.status} />
      </div>

      {/* Description */}
      {project.description && (
        <p className="text-xs text-muted-foreground line-clamp-2 mb-3">
          {project.description}
        </p>
      )}

      {/* Progress Bar */}
      <div className="mb-3">
        <div className="flex items-center justify-between text-xs mb-1">
          <span className="text-muted-foreground">Progress</span>
          <span className="font-medium">{progressPercent}%</span>
        </div>
        <div className="h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            className={cn(
              'h-full rounded-full transition-all',
              progressPercent === 100 ? 'bg-green-500' : 'bg-primary'
            )}
            style={{ width: `${progressPercent}%` }}
          />
        </div>
        <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
          <CheckCircle className="h-3 w-3 text-green-500" />
          <span>{project.completedTasks || 0} / {project.totalTasks || 0} tasks</span>
        </div>
      </div>

      {/* Footer */}
      <div className="flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-3">
          {/* Owner */}
          {ownerName && (
            <div className="flex items-center gap-1">
              <User className="h-3 w-3" />
              <span className="truncate max-w-[80px]">{ownerName}</span>
            </div>
          )}

          {/* Target Date */}
          {project.targetDate && (
            <div className={cn('flex items-center gap-1', isOverdue && 'text-destructive')}>
              {isOverdue && <Warning className="h-3 w-3" weight="fill" />}
              <Calendar className="h-3 w-3" />
              <span>{formatDistanceToNow(new Date(project.targetDate), { addSuffix: true })}</span>
            </div>
          )}
        </div>

        {/* Client Visible Indicator */}
        {project.isClientVisible && (
          <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-100 dark:bg-blue-900/30 text-blue-600 dark:text-blue-400">
            Portal
          </span>
        )}
      </div>
    </div>
  );
}
