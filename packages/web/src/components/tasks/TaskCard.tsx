import { CardContent } from '../ui/Card';
import { TaskStatusBadge } from './TaskStatusBadge';
import { TaskPriorityBadge } from './TaskPriorityBadge';
import { formatDate, formatRelativeTime, cn } from '../../lib/utils';
import type { Task } from '../../services/tasks.api';
import { Calendar, Clock, User, Warning } from '@phosphor-icons/react';

interface TaskCardProps {
  task: Task;
  onClick?: () => void;
  showWorkflow?: boolean;
}

export function TaskCard({ task, onClick, showWorkflow = false }: TaskCardProps) {
  const isOverdue = task.dueAt && new Date(task.dueAt) < new Date() && task.status !== 'completed';

  return (
    <div
      className={cn(
        'rounded-xl border bg-zinc-900/50 border-zinc-800 hover:border-primary/50 hover:bg-zinc-900 transition-all cursor-pointer',
        isOverdue && 'border-red-500/30 bg-red-500/5'
      )}
      onClick={onClick}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2 flex-wrap">
              <TaskStatusBadge status={task.status} />
              <TaskPriorityBadge priority={task.priority} />
              {isOverdue && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-red-500/15 text-red-400 border border-red-500/30">
                  <Warning className="h-3 w-3" weight="fill" />
                  Overdue
                </span>
              )}
            </div>
            <h3 className="font-semibold text-white truncate">{task.title}</h3>
            {task.description && (
              <p className="text-sm text-zinc-400 line-clamp-2 mt-1">{task.description}</p>
            )}
          </div>
        </div>

        <div className="flex items-center gap-4 mt-3 text-xs text-zinc-500">
          {task.dueAt && (
            <div className="flex items-center">
              <Calendar className="h-3.5 w-3.5 mr-1" />
              <span className={isOverdue ? 'text-red-400 font-medium' : ''}>
                {formatDate(task.dueAt)}
              </span>
            </div>
          )}
          {task.assignedToUser && (
            <div className="flex items-center">
              <User className="h-3.5 w-3.5 mr-1" />
              <span>{task.assignedToUser.firstName} {task.assignedToUser.lastName}</span>
            </div>
          )}
          {task.startedAt && !task.completedAt && (
            <div className="flex items-center text-blue-400">
              <Clock className="h-3.5 w-3.5 mr-1" />
              <span>Started {formatRelativeTime(task.startedAt)}</span>
            </div>
          )}
        </div>

        {showWorkflow && task.workflowInstance && (
          <div className="mt-3 pt-3 border-t border-zinc-800">
            <span className="text-xs text-zinc-500">
              Workflow: <span className="font-medium text-zinc-400">{task.workflowInstance.templateName}</span>
            </span>
          </div>
        )}
      </CardContent>
    </div>
  );
}
