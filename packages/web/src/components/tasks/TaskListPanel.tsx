import { useState, useMemo } from 'react';
import { useParams } from 'react-router-dom';
import { useTasks } from '../../services/tasks.api';
import { formatRelativeDate, formatRelativeTime } from '../../lib/utils';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { CreateTaskModal } from './CreateTaskModal';
import { TaskDrawer } from './TaskDrawer';
import { cn } from '../../lib/utils';
import type { Task } from '../../services/tasks.api';
import { CheckCircle, Clock, Plus } from '@phosphor-icons/react';

function TaskItem({
  task,
  isActive,
  onSelect,
}: {
  task: Task;
  isActive: boolean;
  onSelect: (taskId: string) => void;
}) {
  const isOverdue = task.dueAt && new Date(task.dueAt) < new Date() && task.status !== 'completed';
  const isCompleted = task.status === 'completed';

  return (
    <Card
      variant="minimalist"
      padding="default"
      className={cn(
        'p-4 cursor-pointer transition-colors border-border bg-card',
        isActive ? 'border-primary bg-muted/50' : 'hover:bg-muted/30',
        isCompleted && 'opacity-70'
      )}
      onClick={() => onSelect(task._id)}
    >
      <div className="flex justify-between items-start gap-2">
        <div className="min-w-0 flex-1">
          <h3
            className={cn(
              'text-sm font-medium text-foreground truncate',
              isCompleted && 'line-through text-muted-foreground'
            )}
          >
            {task.title}
          </h3>
          {task.description && (
            <p className="text-xs text-muted-foreground mt-0.5 line-clamp-1">
              {task.description}
            </p>
          )}
        </div>
        <div className="flex flex-col items-end gap-0.5 flex-shrink-0">
          {task.dueAt && (
            <span
              className={cn(
                'text-xs',
                isOverdue ? 'text-destructive font-medium' : 'text-muted-foreground'
              )}
            >
              {formatRelativeDate(task.dueAt)}
            </span>
          )}
          <span className="text-xs text-muted-foreground flex items-center gap-1">
            <Clock className="h-3 w-3" />
            {formatRelativeTime(task.updatedAt ?? task.createdAt)}
          </span>
        </div>
      </div>
    </Card>
  );
}

export function TaskListPanel() {
  const { id } = useParams<{ id: string }>();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);

  const { data, isLoading } = useTasks({ limit: 100 });
  const tasks = data?.tasks ?? [];

  const activeTasks = useMemo(
    () => tasks.filter((t) => t.status !== 'completed'),
    [tasks]
  );
  const completedTasks = useMemo(
    () => tasks.filter((t) => t.status === 'completed'),
    [tasks]
  );
  const [showCompletedModal, setShowCompletedModal] = useState(false);

  if (isLoading) {
    return (
      <div className="flex flex-col h-full bg-background">
        <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-border shrink-0">
          <h1 className="text-xl font-semibold text-foreground tracking-tight">Tasks</h1>
        </div>
        <div className="flex items-center justify-center flex-1">
          <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <div className="flex items-center justify-between px-4 pt-4 pb-3 border-b border-border shrink-0">
        <h1 className="text-xl font-semibold text-foreground tracking-tight">Tasks</h1>
        <button
          onClick={() => setShowCreateModal(true)}
          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-medium bg-white text-black hover:bg-zinc-200 transition-colors"
        >
          <Plus className="h-3.5 w-3.5" />
          Create task
        </button>
      </div>
      <div className="flex-1 min-h-0 overflow-y-auto p-4 space-y-2">
        {activeTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-12 text-center">
            <p className="text-sm font-medium text-foreground">No tasks yet</p>
            <p className="text-xs text-muted-foreground mt-1">Create your first task to get started</p>
            <Button
              size="sm"
              variant="outline"
              className="mt-4 border-border"
              onClick={() => setShowCreateModal(true)}
            >
              Create task
            </Button>
          </div>
        ) : (
          activeTasks.map((task) => (
            <TaskItem key={task._id} task={task} isActive={id === task._id} onSelect={setSelectedTaskId} />
          ))
        )}
      </div>
      {completedTasks.length > 0 && (
        <div className="px-4 py-2 border-t border-border shrink-0">
          <button
            type="button"
            onClick={() => setShowCompletedModal(true)}
            className="text-xs text-muted-foreground hover:text-foreground transition-colors flex items-center gap-1.5"
          >
            <CheckCircle className="h-3.5 w-3.5" />
            Show completed ({completedTasks.length})
          </button>
        </div>
      )}
      <CreateTaskModal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} />
      <Modal
        isOpen={showCompletedModal}
        onClose={() => setShowCompletedModal(false)}
        title="Completed tasks"
        size="md"
      >
        <div className="space-y-2">
          {completedTasks.map((task) => (
            <div key={task._id} className="cursor-pointer" onClick={() => setShowCompletedModal(false)}>
              <TaskItem task={task} isActive={id === task._id} onSelect={setSelectedTaskId} />
            </div>
          ))}
        </div>
      </Modal>
      <TaskDrawer
        taskId={selectedTaskId}
        open={!!selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
      />
    </div>
  );
}
