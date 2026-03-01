import { formatDistanceToNow } from 'date-fns';
import { cn } from '../../lib/utils';
import { Badge } from '../ui/Badge';
import type { ProjectTask } from '../../services/projects.api';
import { CheckCircle, Circle, Clock, Warning, Trash } from '@phosphor-icons/react';

interface ProjectTaskCardProps {
  task: ProjectTask;
  onClick?: () => void;
  onToggleComplete?: () => void;
  onDelete?: () => void;
  isSelected?: boolean;
}

export default function ProjectTaskCard({
  task,
  onClick,
  onToggleComplete,
  onDelete,
  isSelected,
}: ProjectTaskCardProps) {
  const isOverdue = task.dueAt && new Date(task.dueAt) < new Date() &&
    task.status !== 'completed';

  const checklistCompleted = task.checklist?.filter((i) => i.isCompleted).length || 0;
  const checklistTotal = task.checklist?.length || 0;

  return (
    <div
      className={cn(
        'group p-3 bg-card border rounded-lg cursor-pointer transition-all hover:border-primary/50 hover:shadow-sm',
        isSelected && 'border-primary bg-primary/5',
        isOverdue && 'border-destructive/50'
      )}
    >
      <div className="flex items-start gap-2">
        {/* Completion Toggle */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggleComplete?.();
          }}
          className={cn(
            'mt-0.5 flex-shrink-0 transition-colors',
            task.status === 'completed' ? 'text-green-500' : 'text-muted-foreground hover:text-foreground'
          )}
        >
          {task.status === 'completed' ? (
            <CheckCircle className="h-5 w-5" weight="fill" />
          ) : (
            <Circle className="h-5 w-5" />
          )}
        </button>

        {/* Content */}
        <div className="flex-1 min-w-0" onClick={onClick}>
          <h4 className={cn(
            'font-medium text-sm line-clamp-2',
            task.status === 'completed' && 'line-through text-muted-foreground'
          )}>
            {task.title}
          </h4>

          {/* Meta info */}
          <div className="flex items-center gap-2 mt-2 flex-wrap">
            {/* Priority */}
            {task.priority !== 'normal' && (
              <Badge
                variant={task.priority === 'urgent' ? 'destructive' : task.priority === 'high' ? 'warning' : 'default'}
                size="sm"
              >
                {task.priority}
              </Badge>
            )}

            {/* Status if blocked */}
            {task.status === 'blocked' && (
              <Badge variant="destructive" size="sm">
                Blocked
              </Badge>
            )}

            {/* Due date */}
            {task.dueAt && (
              <div className={cn(
                'flex items-center gap-1 text-xs',
                isOverdue ? 'text-destructive' : 'text-muted-foreground'
              )}>
                {isOverdue && <Warning className="h-3 w-3" weight="fill" />}
                <Clock className="h-3 w-3" />
                <span>{formatDistanceToNow(new Date(task.dueAt), { addSuffix: true })}</span>
              </div>
            )}

            {/* Checklist progress */}
            {checklistTotal > 0 && (
              <div className="flex items-center gap-1 text-xs text-muted-foreground">
                <CheckCircle className="h-3 w-3" />
                <span>{checklistCompleted}/{checklistTotal}</span>
              </div>
            )}
          </div>
        </div>

        {/* Assignee */}
        {task.assignedToUser && (
          <div className="flex-shrink-0">
            <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-[10px] font-medium text-primary">
              {task.assignedToUser.firstName?.[0]}{task.assignedToUser.lastName?.[0]}
            </div>
          </div>
        )}

        {/* Delete button */}
        {onDelete && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onDelete();
            }}
            className="flex-shrink-0 p-1 text-muted-foreground hover:text-destructive transition-colors opacity-0 group-hover:opacity-100"
            title="Delete task"
          >
            <Trash className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}
