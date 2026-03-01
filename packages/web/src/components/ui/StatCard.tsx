import { ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { Card } from './Card';
import { ArrowUp, ArrowDown, Minus } from '@phosphor-icons/react';

/**
 * StatCard - Unified metric/KPI display card.
 * Used for dashboards, summaries, and stat displays across all pages.
 *
 * Replaces: MetricCard (Financials), StatCard (HR), inline stat cards (various)
 */

export type StatCardColor = 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'indigo' | 'cyan' | 'pink' | 'gray';

export interface StatCardProps {
  /** Icon to display */
  icon?: ReactNode;
  /** Icon background color */
  iconColor?: StatCardColor;
  /** Main value (number or formatted string) */
  value: string | number;
  /** Label describing the metric */
  label: string;
  /** Optional subtitle or additional context */
  subtitle?: string;
  /** Change indicator */
  change?: {
    value: string;
    direction: 'up' | 'down' | 'neutral';
    /** Whether up is good (green) or bad (red) */
    upIsGood?: boolean;
  };
  /** Card size variant */
  size?: 'sm' | 'md' | 'lg';
  /** Click handler (makes card interactive) */
  onClick?: () => void;
  /** Additional class names */
  className?: string;
  /** Layout direction */
  layout?: 'horizontal' | 'vertical';
}

const iconColorClasses: Record<StatCardColor, string> = {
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

const sizeClasses = {
  sm: {
    card: 'p-3',
    icon: 'w-8 h-8',
    iconInner: 'h-4 w-4',
    value: 'text-xl',
    label: 'text-xs',
  },
  md: {
    card: 'p-4',
    icon: 'w-10 h-10',
    iconInner: 'h-5 w-5',
    value: 'text-2xl',
    label: 'text-sm',
  },
  lg: {
    card: 'p-5',
    icon: 'w-12 h-12',
    iconInner: 'h-6 w-6',
    value: 'text-3xl',
    label: 'text-sm',
  },
};

export function StatCard({
  icon,
  iconColor = 'blue',
  value,
  label,
  subtitle,
  change,
  size = 'md',
  onClick,
  className,
  layout = 'vertical',
}: StatCardProps) {
  const sizes = sizeClasses[size];
  const isClickable = !!onClick;

  const changeColor = change
    ? change.direction === 'neutral'
      ? 'text-muted-foreground'
      : change.direction === 'up'
        ? change.upIsGood !== false
          ? 'text-green-600 dark:text-green-400'
          : 'text-red-600 dark:text-red-400'
        : change.upIsGood !== false
          ? 'text-red-600 dark:text-red-400'
          : 'text-green-600 dark:text-green-400'
    : '';

  const ChangeIcon = change?.direction === 'up' ? ArrowUp : change?.direction === 'down' ? ArrowDown : Minus;

  if (layout === 'horizontal') {
    return (
      <Card
        className={cn(
          sizes.card,
          isClickable && 'cursor-pointer hover:border-primary/30 transition-colors',
          className
        )}
        onClick={onClick}
      >
        <div className="flex items-center gap-4">
          {icon && (
            <div
              className={cn(
                'rounded-lg flex items-center justify-center flex-shrink-0',
                sizes.icon,
                iconColorClasses[iconColor]
              )}
            >
              <span className={sizes.iconInner}>{icon}</span>
            </div>
          )}
          <div className="flex-1 min-w-0">
            <p className={cn('font-semibold text-foreground', sizes.value)}>
              {typeof value === 'number' ? value.toLocaleString() : value}
            </p>
            <p className={cn('text-muted-foreground', sizes.label)}>{label}</p>
          </div>
          {change && (
            <div className={cn('flex items-center gap-1 flex-shrink-0', changeColor)}>
              <ChangeIcon className="h-3 w-3" weight="bold" />
              <span className="text-xs font-medium">{change.value}</span>
            </div>
          )}
        </div>
      </Card>
    );
  }

  return (
    <Card
      className={cn(
        sizes.card,
        isClickable && 'cursor-pointer hover:border-primary/30 transition-colors',
        className
      )}
      onClick={onClick}
    >
      <div className="flex flex-col">
        {/* Header: Icon and change indicator */}
        <div className="flex items-start justify-between mb-3">
          {icon && (
            <div
              className={cn(
                'rounded-lg flex items-center justify-center',
                sizes.icon,
                iconColorClasses[iconColor]
              )}
            >
              <span className={sizes.iconInner}>{icon}</span>
            </div>
          )}
          {change && (
            <div className={cn('flex items-center gap-1', changeColor)}>
              <ChangeIcon className="h-3 w-3" weight="bold" />
              <span className="text-xs font-medium">{change.value}</span>
            </div>
          )}
        </div>

        {/* Value and label */}
        <div>
          <p className={cn('font-semibold text-foreground', sizes.value)}>
            {typeof value === 'number' ? value.toLocaleString() : value}
          </p>
          <p className={cn('text-muted-foreground mt-0.5', sizes.label)}>{label}</p>
          {subtitle && (
            <p className="text-xs text-muted-foreground/70 mt-1">{subtitle}</p>
          )}
        </div>
      </div>
    </Card>
  );
}

/**
 * StatCardGrid - Container for multiple stat cards
 * Can be used with children or with a stats array prop
 */
export interface StatCardGridProps {
  /** Child stat cards */
  children?: ReactNode;
  /** Array of stat card props (alternative to children) */
  stats?: Array<StatCardProps & { id?: string }>;
  /** Number of columns */
  columns?: 2 | 3 | 4 | 5 | 6;
  /** Additional class names */
  className?: string;
}

export function StatCardGrid({ children, stats, columns = 4, className }: StatCardGridProps) {
  const columnClasses = {
    2: 'grid-cols-1 sm:grid-cols-2',
    3: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3',
    4: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-4',
    5: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5',
    6: 'grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6',
  };

  return (
    <div className={cn('grid gap-4', columnClasses[columns], className)}>
      {stats
        ? stats.map((stat, index) => (
            <StatCard key={stat.id || index} {...stat} />
          ))
        : children}
    </div>
  );
}

/**
 * StatCardCompact - Minimal inline stat display
 */
export interface StatCardCompactProps {
  value: string | number;
  label: string;
  color?: StatCardColor;
  className?: string;
}

export function StatCardCompact({ value, label, color, className }: StatCardCompactProps) {
  return (
    <div className={cn('flex items-center gap-2', className)}>
      {color && (
        <div className={cn('w-2 h-2 rounded-full', iconColorClasses[color].split(' ')[0])} />
      )}
      <span className="text-sm font-medium text-foreground">
        {typeof value === 'number' ? value.toLocaleString() : value}
      </span>
      <span className="text-xs text-muted-foreground">{label}</span>
    </div>
  );
}
