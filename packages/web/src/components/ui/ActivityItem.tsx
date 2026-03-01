import { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';

export type ActivityColor = 'blue' | 'green' | 'amber' | 'red' | 'purple' | 'indigo' | 'gray';

const colorClasses: Record<ActivityColor, { bg: string; text: string }> = {
  blue: { bg: 'bg-blue-500/20', text: 'text-blue-500' },
  green: { bg: 'bg-green-500/20', text: 'text-green-500' },
  amber: { bg: 'bg-amber-500/20', text: 'text-amber-500' },
  red: { bg: 'bg-red-500/20', text: 'text-red-500' },
  purple: { bg: 'bg-purple-500/20', text: 'text-purple-500' },
  indigo: { bg: 'bg-indigo-500/20', text: 'text-indigo-500' },
  gray: { bg: 'bg-muted', text: 'text-muted-foreground' },
};

export interface ActivityItemProps {
  /** Icon component or element */
  icon: ReactNode;
  /** Icon background color (semantic or hex) */
  iconColor?: ActivityColor | string;
  /** Main description text */
  title: string;
  /** Who performed the action */
  actor?: string;
  /** Relative or formatted timestamp */
  timestamp: string;
  /** Optional link to navigate to */
  href?: string;
  /** Click handler (alternative to href) */
  onClick?: () => void;
  /** Show timeline connector line */
  showConnector?: boolean;
  /** Is the last item (no connector below) */
  isLast?: boolean;
  /** Additional details/metadata */
  details?: ReactNode;
}

export function ActivityItem({
  icon,
  iconColor = 'blue',
  title,
  actor,
  timestamp,
  href,
  onClick,
  showConnector = false,
  isLast = false,
  details,
}: ActivityItemProps) {
  // Determine if using semantic color or custom hex
  const isSemanticColor = typeof iconColor === 'string' && iconColor in colorClasses;
  const colors = isSemanticColor
    ? colorClasses[iconColor as ActivityColor]
    : null;

  const content = (
    <div
      className={cn(
        'flex items-start gap-3 py-2 relative',
        (href || onClick) && 'hover:opacity-80 cursor-pointer'
      )}
    >
      {/* Timeline connector line */}
      {showConnector && !isLast && (
        <div className="absolute left-3 top-8 bottom-0 w-px bg-border -translate-x-1/2" />
      )}

      {/* Icon */}
      <div
        className={cn(
          'flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center mt-0.5 relative z-10',
          colors?.bg
        )}
        style={!colors ? { backgroundColor: `${iconColor}20` } : undefined}
      >
        <span
          className={cn('h-3.5 w-3.5', colors?.text)}
          style={!colors ? { color: iconColor as string } : undefined}
        >
          {icon}
        </span>
      </div>

      {/* Content */}
      <div className="flex-1 min-w-0">
        <p className="text-sm text-foreground leading-snug">{title}</p>
        <p className="text-xs text-muted-foreground mt-0.5">
          {actor && <span>{actor} · </span>}
          {timestamp}
        </p>
        {details && <div className="mt-2">{details}</div>}
      </div>
    </div>
  );

  if (href) {
    return <Link to={href}>{content}</Link>;
  }

  if (onClick) {
    return (
      <button onClick={onClick} className="block w-full text-left">
        {content}
      </button>
    );
  }

  return content;
}

// ============ Simple Activity List ============
export interface ActivityListProps {
  children: ReactNode;
  className?: string;
}

export function ActivityList({ children, className }: ActivityListProps) {
  return <div className={cn('space-y-1', className)}>{children}</div>;
}

// ============ Activity Timeline (with connectors) ============
export interface ActivityTimelineProps {
  children: ReactNode;
  className?: string;
}

export function ActivityTimeline({ children, className }: ActivityTimelineProps) {
  return <div className={cn('relative', className)}>{children}</div>;
}

// ============ Activity Group (for date grouping) ============
export interface ActivityGroupProps {
  label: string;
  children: ReactNode;
}

export function ActivityGroup({ label, children }: ActivityGroupProps) {
  return (
    <div className="mb-6">
      <h3 className="text-xs font-medium text-muted-foreground uppercase tracking-wider mb-3">
        {label}
      </h3>
      <ActivityList>{children}</ActivityList>
    </div>
  );
}

// ============ Empty Activity State ============
export interface ActivityEmptyProps {
  icon?: ReactNode;
  title?: string;
  description?: string;
}

export function ActivityEmpty({
  icon,
  title = 'No activity',
  description = 'Activity will appear here.',
}: ActivityEmptyProps) {
  return (
    <div className="flex flex-col items-center justify-center py-12 text-center">
      {icon && <div className="text-muted-foreground/50 mb-2">{icon}</div>}
      <p className="text-sm text-muted-foreground">{title}</p>
      <p className="text-xs text-muted-foreground/70 mt-1">{description}</p>
    </div>
  );
}

// ============ Activity Feed (compact version for dashboards) ============
export interface ActivityFeedItem {
  id: string;
  icon: ReactNode;
  iconColor?: ActivityColor;
  title: string;
  actor?: string;
  timestamp: string;
  href?: string;
}

export interface ActivityFeedProps {
  items: ActivityFeedItem[];
  emptyMessage?: string;
  showTimeline?: boolean;
  maxItems?: number;
  className?: string;
}

export function ActivityFeed({
  items,
  emptyMessage = 'No recent activity',
  showTimeline = false,
  maxItems,
  className,
}: ActivityFeedProps) {
  const displayItems = maxItems ? items.slice(0, maxItems) : items;

  if (displayItems.length === 0) {
    return <ActivityEmpty title={emptyMessage} />;
  }

  const Container = showTimeline ? ActivityTimeline : ActivityList;

  return (
    <Container className={className}>
      {displayItems.map((item, index) => (
        <ActivityItem
          key={item.id}
          icon={item.icon}
          iconColor={item.iconColor}
          title={item.title}
          actor={item.actor}
          timestamp={item.timestamp}
          href={item.href}
          showConnector={showTimeline}
          isLast={index === displayItems.length - 1}
        />
      ))}
    </Container>
  );
}
