import { cn } from '../../lib/utils';

/**
 * Stats Bar - Secondary header bar showing key metrics with colored indicators.
 * Used below PageHeader to display status counts, pipeline values, etc.
 * Matches the Projects page layout pattern.
 */

export interface StatItem {
  /** Label for the stat */
  label: string;
  /** Numeric or string value */
  value: number | string;
  /** Tailwind color class for the indicator dot (e.g., 'bg-blue-500') */
  color: string;
  /** Optional: highlight this stat (e.g., overdue items) */
  highlight?: boolean;
  /** Optional: custom icon instead of colored dot */
  icon?: React.ReactNode;
}

export interface PageStatsBarProps {
  /** Array of stats to display */
  stats: StatItem[];
  /** Additional content on the right side */
  rightContent?: React.ReactNode;
  /** Additional className */
  className?: string;
}

export function PageStatsBar({ stats, rightContent, className }: PageStatsBarProps) {
  if (stats.length === 0) return null;

  return (
    <div
      className={cn(
        'flex items-center gap-4 px-4 py-2 border-b border-border text-sm flex-shrink-0 overflow-x-auto',
        className
      )}
    >
      {stats.map((stat, index) => (
        <div
          key={index}
          className={cn(
            'flex items-center gap-1.5 whitespace-nowrap',
            stat.highlight && 'text-destructive'
          )}
        >
          {stat.icon ? (
            stat.icon
          ) : (
            <span className={cn('w-2 h-2 rounded-full flex-shrink-0', stat.color)} />
          )}
          <span className={cn('text-muted-foreground', stat.highlight && 'text-destructive')}>
            {stat.label}:
          </span>
          <span className="font-medium">{stat.value}</span>
        </div>
      ))}

      {rightContent && (
        <>
          <div className="flex-1" />
          {rightContent}
        </>
      )}
    </div>
  );
}
