import { ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { ArrowRight } from '@phosphor-icons/react';

/**
 * QuickActionGrid - Grid of clickable action cards.
 * Used for dashboard actions, detail page quick actions, etc.
 *
 * Replaces: QuickActionCard (HR), module cards (Dashboard), action rows (Contact/Lead detail)
 */

export type QuickActionColor =
  | 'blue'
  | 'green'
  | 'amber'
  | 'red'
  | 'purple'
  | 'indigo'
  | 'cyan'
  | 'pink'
  | 'gray';

export interface QuickAction {
  /** Unique identifier */
  id?: string;
  /** Icon element */
  icon: ReactNode;
  /** Icon background color */
  iconColor?: QuickActionColor;
  /** Action title */
  title: string;
  /** Optional description */
  description?: string;
  /** Click handler */
  onClick: () => void;
  /** Disabled state */
  disabled?: boolean;
  /** Show arrow indicator */
  showArrow?: boolean;
}

export interface QuickActionGridProps {
  /** Array of actions to display */
  actions: QuickAction[];
  /** Number of columns */
  columns?: 2 | 3 | 4 | 6;
  /** Card size variant */
  size?: 'sm' | 'md' | 'lg';
  /** Additional class names */
  className?: string;
}

const iconColorClasses: Record<QuickActionColor, string> = {
  blue: 'bg-blue-500/20 text-blue-600 dark:text-blue-400',
  green: 'bg-green-500/20 text-green-600 dark:text-green-400',
  amber: 'bg-amber-500/20 text-amber-600 dark:text-amber-400',
  red: 'bg-red-500/20 text-red-600 dark:text-red-400',
  purple: 'bg-purple-500/20 text-purple-600 dark:text-purple-400',
  indigo: 'bg-indigo-500/20 text-indigo-600 dark:text-indigo-400',
  cyan: 'bg-cyan-500/20 text-cyan-600 dark:text-cyan-400',
  pink: 'bg-pink-500/20 text-pink-600 dark:text-pink-400',
  gray: 'bg-muted text-muted-foreground',
};

const columnClasses = {
  2: 'grid-cols-1 sm:grid-cols-2',
  3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
  4: 'grid-cols-2 lg:grid-cols-4',
  6: 'grid-cols-2 sm:grid-cols-3 lg:grid-cols-6',
};

const sizeClasses = {
  sm: {
    card: 'p-3',
    icon: 'w-8 h-8',
    iconInner: 'h-4 w-4',
    title: 'text-sm',
    description: 'text-xs',
  },
  md: {
    card: 'p-4',
    icon: 'w-10 h-10',
    iconInner: 'h-5 w-5',
    title: 'text-sm',
    description: 'text-xs',
  },
  lg: {
    card: 'p-5',
    icon: 'w-12 h-12',
    iconInner: 'h-6 w-6',
    title: 'text-base',
    description: 'text-sm',
  },
};

export function QuickActionGrid({
  actions,
  columns = 4,
  size = 'md',
  className,
}: QuickActionGridProps) {
  const sizes = sizeClasses[size];

  return (
    <div className={cn('grid gap-3', columnClasses[columns], className)}>
      {actions.map((action, index) => (
        <button
          key={action.id || index}
          onClick={action.onClick}
          disabled={action.disabled}
          className={cn(
            'flex items-start gap-3 rounded-xl border border-border bg-card text-left transition-all',
            'hover:border-primary/30 hover:shadow-sm',
            'focus:outline-none focus:ring-2 focus:ring-primary/20',
            'disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:border-border disabled:hover:shadow-none',
            sizes.card
          )}
        >
          {/* Icon */}
          <div
            className={cn(
              'rounded-lg flex items-center justify-center flex-shrink-0',
              sizes.icon,
              iconColorClasses[action.iconColor || 'blue']
            )}
          >
            <span className={sizes.iconInner}>{action.icon}</span>
          </div>

          {/* Content */}
          <div className="flex-1 min-w-0">
            <p className={cn('font-medium text-foreground', sizes.title)}>
              {action.title}
            </p>
            {action.description && (
              <p className={cn('text-muted-foreground mt-0.5 line-clamp-2', sizes.description)}>
                {action.description}
              </p>
            )}
          </div>

          {/* Arrow */}
          {action.showArrow && (
            <ArrowRight className="h-4 w-4 text-muted-foreground flex-shrink-0 mt-0.5" />
          )}
        </button>
      ))}
    </div>
  );
}

/**
 * QuickActionRow - Horizontal row of action buttons (for detail page headers)
 */
export interface QuickActionRowProps {
  actions: Array<{
    icon: ReactNode;
    label: string;
    onClick: () => void;
    variant?: 'default' | 'primary' | 'danger';
    disabled?: boolean;
  }>;
  className?: string;
}

export function QuickActionRow({ actions, className }: QuickActionRowProps) {
  const variantClasses = {
    default: 'text-muted-foreground hover:text-foreground hover:bg-muted',
    primary: 'text-primary hover:bg-primary/10',
    danger: 'text-red-500 hover:bg-red-500/10',
  };

  return (
    <div className={cn('flex items-center gap-1', className)}>
      {actions.map((action, index) => (
        <button
          key={index}
          onClick={action.onClick}
          disabled={action.disabled}
          className={cn(
            'flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
            'disabled:opacity-50 disabled:cursor-not-allowed',
            variantClasses[action.variant || 'default']
          )}
        >
          {action.icon}
          <span className="hidden sm:inline">{action.label}</span>
        </button>
      ))}
    </div>
  );
}

/**
 * QuickActionButton - Single action button with icon
 */
export interface QuickActionButtonProps {
  icon: ReactNode;
  label: string;
  onClick: () => void;
  iconColor?: QuickActionColor;
  size?: 'sm' | 'md' | 'lg';
  disabled?: boolean;
  className?: string;
}

export function QuickActionButton({
  icon,
  label,
  onClick,
  iconColor = 'blue',
  size = 'md',
  disabled,
  className,
}: QuickActionButtonProps) {
  const sizes = sizeClasses[size];

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'flex flex-col items-center gap-2 rounded-xl border border-border bg-card p-4 transition-all',
        'hover:border-primary/30 hover:shadow-sm',
        'focus:outline-none focus:ring-2 focus:ring-primary/20',
        'disabled:opacity-50 disabled:cursor-not-allowed',
        className
      )}
    >
      <div
        className={cn(
          'rounded-lg flex items-center justify-center',
          sizes.icon,
          iconColorClasses[iconColor]
        )}
      >
        <span className={sizes.iconInner}>{icon}</span>
      </div>
      <span className={cn('font-medium text-foreground', sizes.title)}>{label}</span>
    </button>
  );
}
