import { cn } from '../../lib/utils';
import type { TaskTag } from '@standard/shared';
import { Tag } from '@phosphor-icons/react';

interface TaskTagBadgeProps {
  tag: TaskTag;
  className?: string;
  size?: 'sm' | 'md';
}

// Dark mode optimized tag configurations
const tagConfig: Record<TaskTag, { bg: string; text: string; border: string; label: string }> = {
  urgent: {
    bg: 'bg-red-500/15',
    text: 'text-red-400',
    border: 'border-red-500/30',
    label: 'Urgent'
  },
  follow_up: {
    bg: 'bg-blue-500/15',
    text: 'text-blue-400',
    border: 'border-blue-500/30',
    label: 'Follow-up'
  },
  review: {
    bg: 'bg-purple-500/15',
    text: 'text-purple-400',
    border: 'border-purple-500/30',
    label: 'Review'
  },
  waiting: {
    bg: 'bg-amber-500/15',
    text: 'text-amber-400',
    border: 'border-amber-500/30',
    label: 'Waiting'
  },
};

export function TaskTagBadge({ tag, className, size = 'md' }: TaskTagBadgeProps) {
  const config = tagConfig[tag];
  if (!config) return null;

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full border font-medium',
        size === 'sm' ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-xs',
        config.bg,
        config.text,
        config.border,
        className
      )}
    >
      <Tag className={size === 'sm' ? 'h-2.5 w-2.5' : 'h-3 w-3'} weight="fill" />
      {config.label}
    </span>
  );
}

interface TaskTagsProps {
  tags?: TaskTag[];
  className?: string;
  size?: 'sm' | 'md';
}

export function TaskTags({ tags, className, size = 'md' }: TaskTagsProps) {
  if (!tags || tags.length === 0) return null;

  return (
    <div className={cn('flex flex-wrap gap-1', className)}>
      {tags.map((tag) => (
        <TaskTagBadge key={tag} tag={tag} size={size} />
      ))}
    </div>
  );
}
