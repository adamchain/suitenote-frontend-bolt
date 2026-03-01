import { useState, useMemo } from 'react';
import {
  useTasks,
  useCompleteTask,
  useCreateTask,
  useReopenTask,
  type Task,
} from '../../services/tasks.api';
import { CreateTaskModal, EditTaskModal, TaskDrawer } from '../../components/tasks';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderAction, PageHeaderTabs, PageHeaderTab } from '../../components/page-sections';
import { FilterBar } from '../../components/ui/FilterBar';
import { cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { useAuthStore } from '../../stores/authStore';
import type { TaskPriority } from '@standard/shared';
import {
  Plus,
  CheckCircle,
  Tag,
  Calendar,
  ListBullets,
  Clock,
  CalendarBlank,
  CheckSquare,
  Warning,
  Rows,
  SquaresFour,
} from '@phosphor-icons/react';
import {
  isToday,
  isBefore,
  isAfter,
  startOfToday,
  addDays,
} from 'date-fns';

// Filter types for tabs
type TaskFilter = 'all' | 'overdue' | 'today' | 'upcoming' | 'completed';

// Priority badge colors
const PRIORITY_COLORS: Record<string, { bg: string; text: string }> = {
  urgent: { bg: 'bg-red-100 dark:bg-red-500/20', text: 'text-red-600 dark:text-red-400' },
  high: { bg: 'bg-orange-100 dark:bg-orange-500/20', text: 'text-orange-600 dark:text-orange-400' },
  normal: { bg: 'bg-yellow-100 dark:bg-yellow-500/20', text: 'text-yellow-700 dark:text-yellow-400' },
  low: { bg: 'bg-gray-100 dark:bg-gray-500/20', text: 'text-gray-600 dark:text-gray-400' },
};

// Tab items
const TABS: { id: TaskFilter; label: string; icon: React.ElementType }[] = [
  { id: 'all', label: 'All Tasks', icon: ListBullets },
  { id: 'today', label: 'Today', icon: CalendarBlank },
  { id: 'upcoming', label: 'Upcoming', icon: Clock },
  { id: 'overdue', label: 'Overdue', icon: Warning },
  { id: 'completed', label: 'Completed', icon: CheckSquare },
];

export default function TasksListPage() {
  const [activeFilter, setActiveFilter] = useState<TaskFilter>('all');
  const [quickAddValue, setQuickAddValue] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [taskToEdit, setTaskToEdit] = useState<Task | null>(null);
  const [selectedTaskId, setSelectedTaskId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'list' | 'board'>('list');

  const { user } = useAuthStore();
  const { data, isLoading } = useTasks({ limit: 500 });
  const completeTaskMutation = useCompleteTask();
  const reopenTaskMutation = useReopenTask();
  const createTaskMutation = useCreateTask();

  const tasks = data?.tasks ?? [];
  const today = startOfToday();
  const nextWeek = addDays(today, 7);

  // Calculate counts for each filter
  const counts = useMemo(() => {
    const all = tasks.length;
    const overdue = tasks.filter(t =>
      t.status !== 'completed' && t.dueAt && isBefore(new Date(t.dueAt), today)
    ).length;
    const todayCount = tasks.filter(t =>
      t.status !== 'completed' && t.dueAt && isToday(new Date(t.dueAt))
    ).length;
    const upcoming = tasks.filter(t =>
      t.status !== 'completed' && t.dueAt &&
      isAfter(new Date(t.dueAt), today) &&
      isBefore(new Date(t.dueAt), nextWeek)
    ).length;
    const completed = tasks.filter(t => t.status === 'completed').length;
    return { all, overdue, today: todayCount, upcoming, completed };
  }, [tasks, today, nextWeek]);

  // Filter tasks based on active filter and search
  const filteredTasks = useMemo(() => {
    let filtered = tasks;

    // Apply filter
    switch (activeFilter) {
      case 'overdue':
        filtered = tasks.filter(t =>
          t.status !== 'completed' && t.dueAt && isBefore(new Date(t.dueAt), today)
        );
        break;
      case 'today':
        filtered = tasks.filter(t =>
          t.status !== 'completed' && t.dueAt && isToday(new Date(t.dueAt))
        );
        break;
      case 'upcoming':
        filtered = tasks.filter(t =>
          t.status !== 'completed' && t.dueAt &&
          isAfter(new Date(t.dueAt), today) &&
          isBefore(new Date(t.dueAt), nextWeek)
        );
        break;
      case 'completed':
        filtered = tasks.filter(t => t.status === 'completed');
        break;
    }

    // Apply search
    if (searchQuery.trim()) {
      const query = searchQuery.toLowerCase();
      filtered = filtered.filter(t =>
        t.title.toLowerCase().includes(query) ||
        t.description?.toLowerCase().includes(query)
      );
    }

    return filtered;
  }, [tasks, activeFilter, searchQuery, today, nextWeek]);

  // Sort tasks: incomplete first, then by due date
  const sortedTasks = useMemo(() => {
    return [...filteredTasks].sort((a, b) => {
      // Completed tasks last
      if (a.status === 'completed' && b.status !== 'completed') return 1;
      if (a.status !== 'completed' && b.status === 'completed') return -1;

      // Then by due date (soonest first)
      if (a.dueAt && b.dueAt) {
        return new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime();
      }
      if (a.dueAt) return -1;
      if (b.dueAt) return 1;

      return 0;
    });
  }, [filteredTasks]);

  const handleComplete = async (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await completeTaskMutation.mutateAsync(taskId);
      toast.success('Task completed');
    } catch {
      toast.error('Failed to complete task');
    }
  };

  const handleReopen = async (taskId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await reopenTaskMutation.mutateAsync(taskId);
      toast.success('Task reopened');
    } catch {
      toast.error('Failed to reopen task');
    }
  };

  const handleQuickAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickAddValue.trim() || !user?._id) return;
    try {
      await createTaskMutation.mutateAsync({
        title: quickAddValue.trim(),
        assignedTo: user._id,
      });
      setQuickAddValue('');
      toast.success('Task created');
    } catch {
      toast.error('Failed to create task');
    }
  };

  return (
    <ModulePage
      title="Tasks"
      subtitle={`${counts.all - counts.completed} active`}
      overflowHidden
      contentClassName="p-0"
      actions={
        <PageHeaderAction onClick={() => setShowCreateModal(true)} icon={Plus}>
          New Task
        </PageHeaderAction>
      }
      tabs={
        <PageHeaderTabs>
          {TABS.map((tab) => {
            const Icon = tab.icon;
            const isActive = activeFilter === tab.id;
            const count = counts[tab.id];
            return (
              <PageHeaderTab
                key={tab.id}
                active={isActive}
                onClick={() => setActiveFilter(tab.id)}
                icon={Icon}
              >
                {tab.label}
                {count > 0 && (
                  <span className={cn(
                    'ml-0.5 px-1.5 py-0.5 text-[11px] font-bold rounded-full min-w-[18px] text-center',
                    isActive ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'
                  )}>
                    {count}
                  </span>
                )}
              </PageHeaderTab>
            );
          })}
        </PageHeaderTabs>
      }
      toolbarLeft={
        <FilterBar.ViewToggle
          value={viewMode === 'list' ? 'rows' : 'grid'}
          onChange={(v) => setViewMode(v === 'rows' ? 'list' : 'board')}
          options={['rows', 'grid']}
        />
      }
      toolbar={
        <FilterBar>
          <FilterBar.Search
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Search tasks..."
            debounceMs={0}
          />
        </FilterBar>
      }
    >
      {/* Quick add — shared toolbar row style */}
      <div className="page-toolbar-row">
        <form onSubmit={handleQuickAdd} className="flex gap-2 flex-1 min-w-0 px-3 py-1">
          <div className="flex-1 relative page-toolbar-row__tools">
            <Plus className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-primary pointer-events-none" />
            <input
              type="text"
              value={quickAddValue}
              onChange={(e) => setQuickAddValue(e.target.value)}
              placeholder="Add a task..."
              className="w-full h-8 pl-9 pr-4 rounded-lg bg-transparent border border-transparent text-[13px] text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
          </div>
          <button
            type="submit"
            disabled={!quickAddValue.trim() || createTaskMutation.isPending}
            className="h-8 px-4 rounded-lg bg-primary text-primary-foreground text-[13px] font-bold hover:bg-primary/90 transition-colors disabled:opacity-50 disabled:cursor-not-allowed page-toolbar-row__tools"
          >
            Add
          </button>
        </form>
      </div>

      {/* List — card container */}
      <div className="flex-1 overflow-y-auto bg-transparent">
        {isLoading ? (
          <div className="flex items-center justify-center h-64">
            <div className="w-8 h-8 border-2 border-border border-t-primary rounded-full animate-spin" />
          </div>
        ) : sortedTasks.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 text-center px-4">
            <div className="w-14 h-14 rounded-2xl bg-muted flex items-center justify-center mb-4">
              <CheckCircle className="w-7 h-7 text-primary dark:text-primary" weight="duotone" />
            </div>
            <h2 className="text-[15px] font-semibold text-foreground mb-1">
              {activeFilter === 'completed' ? 'No completed tasks' :
               activeFilter === 'overdue' ? 'No overdue tasks' :
               activeFilter === 'today' ? 'No tasks due today' :
               activeFilter === 'upcoming' ? 'No upcoming tasks' :
               searchQuery ? 'No tasks found' :
               'No tasks yet'}
            </h2>
            <p className="text-[13px] text-muted-foreground max-w-[260px]">
              {activeFilter === 'all' && !searchQuery ? 'Use the bar above to add your first task.' : 'Try another filter or search.'}
            </p>
          </div>
        ) : (
          <div>
            {sortedTasks.map((task) => (
              <TaskRow
                key={task._id}
                task={task}
                isSelected={selectedTaskId === task._id}
                onClick={() => setSelectedTaskId(task._id)}
                onComplete={(e) => handleComplete(task._id, e)}
                onReopen={(e) => handleReopen(task._id, e)}
                isCompleted={task.status === 'completed'}
              />
            ))}
          </div>
        )}
      </div>

      {/* Modals */}
      <CreateTaskModal isOpen={showCreateModal} onClose={() => setShowCreateModal(false)} />
      <EditTaskModal
        isOpen={!!taskToEdit}
        onClose={() => setTaskToEdit(null)}
        task={taskToEdit}
      />
      <TaskDrawer
        taskId={selectedTaskId}
        open={!!selectedTaskId}
        onClose={() => setSelectedTaskId(null)}
      />
    </ModulePage>
  );
}

// Task Row Component - shared list-row style (matches contacts, emails)
interface TaskRowProps {
  task: Task;
  isSelected?: boolean;
  onClick: () => void;
  onComplete?: (e: React.MouseEvent) => void;
  onReopen?: (e: React.MouseEvent) => void;
  isCompleted?: boolean;
}

function TaskRow({ task, isSelected, onClick, onComplete, onReopen, isCompleted }: TaskRowProps) {
  const formatDate = (date: string | Date) => {
    const d = new Date(date);
    return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
  };

  const isOverdue = task.dueAt && !isCompleted && isBefore(new Date(task.dueAt), startOfToday());
  const isDueToday = task.dueAt && isToday(new Date(task.dueAt));

  const priorityColors = task.priority ? PRIORITY_COLORS[task.priority] || PRIORITY_COLORS.normal : null;

  return (
    <div
      onClick={onClick}
      className={cn(
        'list-row list-row--interactive cursor-pointer transition-colors',
        isSelected && 'bg-primary/5'
      )}
    >
      <button
        onClick={(e) => { e.stopPropagation(); (isCompleted ? onReopen : onComplete)?.(e); }}
        className={cn(
          'flex-shrink-0 w-4 h-4 rounded-full border-2 flex items-center justify-center transition-all mr-3',
          isCompleted
            ? 'bg-[#10B981] border-[#10B981] text-white'
            : 'border-border bg-muted hover:border-primary'
        )}
      >
        {isCompleted && <CheckCircle className="w-2.5 h-2.5 text-white" weight="fill" />}
      </button>

      <div className="flex-1 min-w-0 truncate text-[13px] font-medium pr-3">
        <span className={cn(isCompleted && 'line-through text-muted-foreground')}>
          {task.title}
        </span>
      </div>

      {priorityColors && !isCompleted && (
        <span className={cn('flex-shrink-0 px-1.5 py-0.5 rounded text-[11px] font-semibold mr-3', priorityColors.bg, priorityColors.text)}>
          {task.priority}
        </span>
      )}

      {task.dueAt && (
        <div className={cn(
          'flex items-center gap-1 text-[12px] font-medium shrink-0',
          isCompleted ? 'text-muted-foreground' : isOverdue ? 'text-destructive' : isDueToday ? 'text-primary' : 'text-muted-foreground'
        )}>
          <Calendar className="w-3 h-3 shrink-0" />
          {isOverdue ? 'Overdue' : isDueToday ? 'Today' : formatDate(task.dueAt)}
        </div>
      )}
    </div>
  );
}
