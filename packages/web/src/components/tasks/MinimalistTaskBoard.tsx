import { useRef } from 'react';
import { cn } from '../../lib/utils';
import { type Task } from '../../services/tasks.api';
import {
  Warning,
  CalendarBlank,
  Clock,
  Hourglass,
  CheckCircle,
  ArrowDown,
  DotsThree,
} from '@phosphor-icons/react';
import { Dropdown } from '../ui/Dropdown';

/**
 * Minimalist Task Board - ChatGPT-inspired design
 *
 * Features:
 * - Horizontal section headers with icons (no colored backgrounds)
 * - Light gray task cards (#F9F9FA)
 * - Green arrow indicator to scroll to completed tasks
 * - Generous whitespace and centered layout
 */

interface MinimalistTaskBoardProps {
  grouped: {
    overdue: Task[];
    today: Task[];
    upcoming: Task[];
    later: Task[];
    noDate: Task[];
    completed: Task[];
  };
  onTaskClick: (task: Task) => void;
  onTaskEdit: (task: Task) => void;
  onTaskComplete: (taskId: string) => void;
  onTaskStart: (taskId: string) => void;
}

const SECTIONS = [
  { key: 'overdue', title: 'Overdue', icon: Warning },
  { key: 'today', title: 'Today', icon: CalendarBlank },
  { key: 'upcoming', title: 'Upcoming', icon: Clock },
  { key: 'later', title: 'Later', icon: Hourglass },
  { key: 'noDate', title: 'No Date', icon: CalendarBlank },
] as const;

export function MinimalistTaskBoard({
  grouped,
  onTaskClick,
  onTaskEdit,
  onTaskComplete,
  onTaskStart,
}: MinimalistTaskBoardProps) {
  const completedRef = useRef<HTMLDivElement>(null);

  const scrollToCompleted = () => {
    completedRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const totalActive = grouped.overdue.length + grouped.today.length +
    grouped.upcoming.length + grouped.later.length + grouped.noDate.length;

  return (
    <div className="h-full overflow-y-auto bg-white">
      <div className="max-w-[920px] mx-auto px-6 py-12">
        {/* Section Headers Row */}
        <div className="flex flex-wrap justify-center gap-10 mb-16">
          {SECTIONS.map(({ key, title, icon: Icon }) => {
            const tasks = grouped[key as keyof typeof grouped] as Task[];
            return (
              <div key={key} className="flex flex-col items-center gap-2 py-2 w-[140px]">
                <Icon className="w-8 h-8 text-black" weight="light" />
                <span className="text-lg font-semibold text-black">{title}</span>
                <span className="text-sm text-black/40">{tasks.length} tasks</span>
              </div>
            );
          })}
        </div>

        {/* Task Cards Grid - 3 columns */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mb-16">
          {SECTIONS.map(({ key }) => {
            const tasks = grouped[key as keyof typeof grouped] as Task[];
            return tasks.map((task) => (
              <MinimalistTaskCard
                key={task._id}
                task={task}
                onClick={() => onTaskClick(task)}
                onEdit={() => onTaskEdit(task)}
                onComplete={() => onTaskComplete(task._id)}
                onStart={() => onTaskStart(task._id)}
              />
            ));
          })}
        </div>

        {/* Empty state */}
        {totalActive === 0 && (
          <div className="text-center py-16">
            <CheckCircle className="w-12 h-12 text-black/20 mx-auto mb-4" weight="light" />
            <p className="text-lg text-black/40">All caught up!</p>
          </div>
        )}

        {/* Scroll to Completed Indicator */}
        {grouped.completed.length > 0 && (
          <div className="flex flex-col items-center gap-3 py-8">
            <button
              onClick={scrollToCompleted}
              className="flex flex-col items-center gap-2 text-green-600 hover:text-green-700 transition-colors"
            >
              <ArrowDown className="w-6 h-6 animate-bounce" />
              <span className="text-sm font-medium">
                {grouped.completed.length} completed tasks
              </span>
            </button>
          </div>
        )}

        {/* Completed Section */}
        {grouped.completed.length > 0 && (
          <div ref={completedRef} className="pt-8 border-t border-black/5">
            <div className="flex flex-col items-center gap-2 py-4 mb-8">
              <CheckCircle className="w-8 h-8 text-black" weight="light" />
              <span className="text-lg font-semibold text-black">Completed</span>
              <span className="text-sm text-black/40">{grouped.completed.length} tasks</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {grouped.completed.slice(0, 12).map((task) => (
                <MinimalistTaskCard
                  key={task._id}
                  task={task}
                  onClick={() => onTaskClick(task)}
                  onEdit={() => onTaskEdit(task)}
                  onComplete={() => onTaskComplete(task._id)}
                  onStart={() => onTaskStart(task._id)}
                  isCompleted
                />
              ))}
            </div>

            {grouped.completed.length > 12 && (
              <p className="text-center text-sm text-black/40 mt-6">
                +{grouped.completed.length - 12} more completed tasks
              </p>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface MinimalistTaskCardProps {
  task: Task;
  onClick: () => void;
  onEdit: () => void;
  onComplete: () => void;
  onStart: () => void;
  isCompleted?: boolean;
}

function MinimalistTaskCard({
  task,
  onClick,
  onEdit,
  onComplete,
  onStart,
  isCompleted,
}: MinimalistTaskCardProps) {
  const isOverdue = task.dueAt && new Date(task.dueAt) < new Date() && task.status !== 'completed';

  return (
    <div
      onClick={onClick}
      className={cn(
        'group relative bg-[#F9F9FA] rounded-lg px-4 py-3 cursor-pointer transition-all',
        'hover:bg-[#F0F0F2] hover:shadow-sm',
        isCompleted && 'opacity-60'
      )}
    >
      {/* Task title */}
      <p
        className={cn(
          'text-sm text-black leading-relaxed pr-6',
          isCompleted && 'line-through text-black/50'
        )}
      >
        {task.title}
      </p>

      {/* Due date indicator */}
      {task.dueAt && !isCompleted && (
        <p className={cn(
          'text-xs mt-2',
          isOverdue ? 'text-red-500' : 'text-black/40'
        )}>
          {isOverdue ? 'Overdue' : formatDueDate(task.dueAt)}
        </p>
      )}

      {/* Priority indicator - subtle dot */}
      {task.priority && task.priority !== 'normal' && !isCompleted && (
        <div className={cn(
          'absolute top-3 right-10 w-2 h-2 rounded-full',
          task.priority === 'urgent' && 'bg-red-500',
          task.priority === 'high' && 'bg-orange-500',
          task.priority === 'low' && 'bg-gray-400'
        )} />
      )}

      {/* Actions dropdown */}
      <div
        className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity"
        onClick={(e) => e.stopPropagation()}
      >
        <Dropdown
          items={[
            ...(task.status === 'pending' ? [{ label: 'Start', onClick: onStart }] : []),
            ...(task.status !== 'completed' ? [{ label: 'Complete', onClick: onComplete }] : []),
            { label: 'Edit', onClick: onEdit },
          ]}
          trigger={
            <button className="w-6 h-6 flex items-center justify-center rounded hover:bg-black/5 transition-colors">
              <DotsThree className="w-4 h-4 text-black/40" weight="bold" />
            </button>
          }
        />
      </div>

      {/* Completion checkbox - appears on hover */}
      {!isCompleted && (
        <button
          onClick={(e) => {
            e.stopPropagation();
            onComplete();
          }}
          className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-full mr-2 opacity-0 group-hover:opacity-100 transition-opacity p-1"
        >
          <div className="w-5 h-5 rounded-full border-2 border-black/20 hover:border-green-500 hover:bg-green-50 transition-colors" />
        </button>
      )}
    </div>
  );
}

function formatDueDate(date: string | Date): string {
  const d = new Date(date);
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const tomorrow = new Date(today.getTime() + 24 * 60 * 60 * 1000);
  const taskDate = new Date(d.getFullYear(), d.getMonth(), d.getDate());

  if (taskDate.getTime() === today.getTime()) return 'Today';
  if (taskDate.getTime() === tomorrow.getTime()) return 'Tomorrow';

  const diffDays = Math.ceil((taskDate.getTime() - today.getTime()) / (24 * 60 * 60 * 1000));
  if (diffDays <= 7) return `In ${diffDays} days`;

  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}
