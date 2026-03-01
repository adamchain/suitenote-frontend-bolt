import { cn } from '../../lib/utils';

/**
 * StatusBreakdown - Visual status/category distribution display.
 * Used for Invoice Status, Candidates by Stage, Ticket breakdown, etc.
 */

export type StatusBreakdownColor =
  | 'blue'
  | 'green'
  | 'amber'
  | 'red'
  | 'purple'
  | 'indigo'
  | 'cyan'
  | 'pink'
  | 'gray';

const colorClasses: Record<StatusBreakdownColor, { dot: string; bar: string; text: string }> = {
  blue: { dot: 'bg-blue-500', bar: 'bg-blue-500', text: 'text-blue-600 dark:text-blue-400' },
  green: { dot: 'bg-green-500', bar: 'bg-green-500', text: 'text-green-600 dark:text-green-400' },
  amber: { dot: 'bg-amber-500', bar: 'bg-amber-500', text: 'text-amber-600 dark:text-amber-400' },
  red: { dot: 'bg-red-500', bar: 'bg-red-500', text: 'text-red-600 dark:text-red-400' },
  purple: { dot: 'bg-purple-500', bar: 'bg-purple-500', text: 'text-purple-600 dark:text-purple-400' },
  indigo: { dot: 'bg-indigo-500', bar: 'bg-indigo-500', text: 'text-indigo-600 dark:text-indigo-400' },
  cyan: { dot: 'bg-cyan-500', bar: 'bg-cyan-500', text: 'text-cyan-600 dark:text-cyan-400' },
  pink: { dot: 'bg-pink-500', bar: 'bg-pink-500', text: 'text-pink-600 dark:text-pink-400' },
  gray: { dot: 'bg-gray-400', bar: 'bg-gray-400', text: 'text-muted-foreground' },
};

export interface StatusBreakdownItem {
  /** Unique status key */
  status: string;
  /** Display label */
  label: string;
  /** Count for this status */
  count: number;
  /** Color for the indicator */
  color: StatusBreakdownColor;
  /** Custom hex color (overrides color prop) */
  customColor?: string;
  /** Click handler */
  onClick?: () => void;
}

export interface StatusBreakdownProps {
  /** Array of status items */
  items: StatusBreakdownItem[];
  /** Total count (used for percentage calculation) */
  total?: number;
  /** Show progress bars */
  showBars?: boolean;
  /** Show percentages */
  showPercentages?: boolean;
  /** Layout direction */
  layout?: 'vertical' | 'horizontal' | 'grid';
  /** Grid columns (when layout is 'grid') */
  columns?: 2 | 3 | 4;
  /** Size variant */
  size?: 'sm' | 'md';
  /** Additional class names */
  className?: string;
}

export function StatusBreakdown({
  items,
  total,
  showBars = false,
  showPercentages = false,
  layout = 'vertical',
  columns = 2,
  size = 'md',
  className,
}: StatusBreakdownProps) {
  const calculatedTotal = total ?? items.reduce((sum, item) => sum + item.count, 0);

  const getPercentage = (count: number) => {
    if (calculatedTotal === 0) return 0;
    return Math.round((count / calculatedTotal) * 100);
  };

  const layoutClasses = {
    vertical: 'flex flex-col gap-2',
    horizontal: 'flex flex-wrap gap-4',
    grid: cn('grid gap-3', {
      'grid-cols-2': columns === 2,
      'grid-cols-3': columns === 3,
      'grid-cols-4': columns === 4,
    }),
  };

  const sizeClasses = {
    sm: { text: 'text-xs', dot: 'w-2 h-2', bar: 'h-1.5' },
    md: { text: 'text-sm', dot: 'w-2.5 h-2.5', bar: 'h-2' },
  };

  const sizes = sizeClasses[size];

  return (
    <div className={cn(layoutClasses[layout], className)}>
      {items.map((item) => {
        const colors = item.customColor ? null : colorClasses[item.color];
        const percentage = getPercentage(item.count);

        return (
          <div
            key={item.status}
            className={cn(
              'flex items-center gap-2',
              item.onClick && 'cursor-pointer hover:opacity-80 transition-opacity',
              layout === 'grid' && 'p-2 rounded-lg bg-muted/30'
            )}
            onClick={item.onClick}
          >
            {/* Color dot */}
            <div
              className={cn('rounded-full flex-shrink-0', sizes.dot, colors?.dot)}
              style={item.customColor ? { backgroundColor: item.customColor } : undefined}
            />

            {/* Label and count */}
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className={cn('text-muted-foreground truncate', sizes.text)}>
                  {item.label}
                </span>
                <span className={cn('font-medium text-foreground flex-shrink-0', sizes.text)}>
                  {item.count.toLocaleString()}
                  {showPercentages && (
                    <span className="text-muted-foreground ml-1">({percentage}%)</span>
                  )}
                </span>
              </div>

              {/* Progress bar */}
              {showBars && (
                <div className={cn('mt-1 bg-muted rounded-full overflow-hidden', sizes.bar)}>
                  <div
                    className={cn('h-full rounded-full transition-all', colors?.bar)}
                    style={{
                      width: `${percentage}%`,
                      ...(item.customColor ? { backgroundColor: item.customColor } : {}),
                    }}
                  />
                </div>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

/**
 * StatusBreakdownCompact - Inline status indicators
 */
export interface StatusBreakdownCompactProps {
  items: Array<{
    label: string;
    count: number;
    color: StatusBreakdownColor;
  }>;
  className?: string;
}

export function StatusBreakdownCompact({ items, className }: StatusBreakdownCompactProps) {
  return (
    <div className={cn('flex items-center gap-4 flex-wrap', className)}>
      {items.map((item, index) => {
        const colors = colorClasses[item.color];
        return (
          <div key={index} className="flex items-center gap-1.5">
            <div className={cn('w-2 h-2 rounded-full', colors.dot)} />
            <span className="text-xs text-muted-foreground">{item.label}</span>
            <span className={cn('text-xs font-medium', colors.text)}>
              {item.count.toLocaleString()}
            </span>
          </div>
        );
      })}
    </div>
  );
}

/**
 * StatusBreakdownBadges - Badge-style status display (like Candidates by Stage)
 */
export interface StatusBreakdownBadgesProps {
  items: Array<{
    label: string;
    count: number;
    color: StatusBreakdownColor;
    onClick?: () => void;
  }>;
  className?: string;
}

export function StatusBreakdownBadges({ items, className }: StatusBreakdownBadgesProps) {
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {items.map((item, index) => {
        const colors = colorClasses[item.color];
        return (
          <button
            key={index}
            onClick={item.onClick}
            className={cn(
              'inline-flex items-center gap-2 px-3 py-1.5 rounded-lg transition-colors',
              `bg-${item.color}-500/10 hover:bg-${item.color}-500/20`,
              !item.onClick && 'cursor-default'
            )}
            style={{
              backgroundColor: `var(--${item.color}-500-10, rgba(59, 130, 246, 0.1))`,
            }}
          >
            <span className={cn('text-sm', colors.text)}>{item.label}</span>
            <span className={cn('text-sm font-semibold', colors.text)}>
              {item.count.toLocaleString()}
            </span>
          </button>
        );
      })}
    </div>
  );
}

/**
 * StatusPipeline - Horizontal pipeline visualization
 */
export interface StatusPipelineProps {
  stages: Array<{
    label: string;
    count: number;
    color: StatusBreakdownColor;
    active?: boolean;
  }>;
  className?: string;
}

export function StatusPipeline({ stages, className }: StatusPipelineProps) {
  return (
    <div className={cn('flex items-center', className)}>
      {stages.map((stage, index) => {
        const colors = colorClasses[stage.color];
        const isLast = index === stages.length - 1;

        return (
          <div key={index} className="flex items-center">
            <div
              className={cn(
                'flex flex-col items-center px-4 py-2 rounded-lg',
                stage.active ? 'bg-primary/10' : 'bg-muted/30'
              )}
            >
              <span className={cn('text-lg font-semibold', colors.text)}>
                {stage.count}
              </span>
              <span className="text-xs text-muted-foreground">{stage.label}</span>
            </div>
            {!isLast && (
              <div className="w-8 h-0.5 bg-border mx-1" />
            )}
          </div>
        );
      })}
    </div>
  );
}
