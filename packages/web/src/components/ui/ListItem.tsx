import * as React from 'react';
import { cn } from '@/lib/utils';

export type ListItemVariant = 'default' | 'alert' | 'warning' | 'success' | 'danger';

const variantStyles: Record<ListItemVariant, string> = {
  default: 'bg-card border border-border hover:border-primary/50',
  alert: 'bg-blue-500/10 border border-blue-500/20',
  warning: 'bg-orange-500/10 border border-orange-500/20',
  success: 'bg-green-500/10 border border-green-500/20',
  danger: 'bg-red-500/10 border border-red-500/20',
};

export interface ListItemProps extends Omit<React.HTMLAttributes<HTMLDivElement>, 'title'> {
  /** Icon element (usually Phosphor icon) */
  icon?: React.ReactNode;
  /** Icon color override - by default inherits from variant */
  iconColor?: string;
  /** Main title/content */
  title?: React.ReactNode;
  /** Subtitle/secondary text */
  subtitle?: React.ReactNode;
  /** Action element (button, icon, etc) */
  action?: React.ReactNode;
  /** Visual variant/state */
  variant?: ListItemVariant;
  /** Whether the item is clickable */
  isClickable?: boolean;
  /** Custom icon className override */
  iconClassName?: string;
}

/**
 * List Item - Core component for displaying an item with icon, content, and action
 * 
 * Pattern used across: Dashboard, Activity, Alerts, Tasks, and more
 * 
 * @example
 * <ListItem
 *   icon={<FileText className="h-5 w-5" />}
 *   title="Service Agreement.pdf"
 *   subtitle="Sent 2 days ago"
 *   variant="warning"
 *   action={<button>Remind</button>}
 * />
 */
export const ListItem = React.forwardRef<HTMLDivElement, ListItemProps>(
  ({
    icon,
    iconColor,
    title,
    subtitle,
    action,
    variant = 'default',
    isClickable = false,
    iconClassName,
    className,
    children,
    ...props
  }, ref) => {
    const getIconColorClass = () => {
      if (iconColor) return iconColor;

      const variantColors: Record<ListItemVariant, string> = {
        default: 'text-muted-foreground',
        alert: 'text-blue-400',
        warning: 'text-orange-400',
        success: 'text-green-400',
        danger: 'text-red-400',
      };

      return variantColors[variant];
    };

    return (
      <div
        ref={ref}
        className={cn(
          'flex items-center gap-3 p-3 rounded-xl transition-colors',
          variantStyles[variant],
          isClickable && 'cursor-pointer hover:opacity-90',
          className
        )}
        {...props}
      >
        {/* Icon */}
        {icon && (
          <div className={cn('flex-shrink-0', getIconColorClass(), iconClassName)}>
            {icon}
          </div>
        )}

        {/* Content */}
        {(title || subtitle || children) && (
          <div className="flex-1 min-w-0">
            {children ? (
              children
            ) : (
              <>
                {title && (
                  <p className={cn(
                    'text-sm font-medium truncate',
                    variant === 'default' ? 'text-foreground' : 'text-current'
                  )}>
                    {title}
                  </p>
                )}
                {subtitle && (
                  <p className={cn(
                    'text-xs truncate',
                    variant === 'default' ? 'text-muted-foreground' : 'text-current opacity-75'
                  )}>
                    {subtitle}
                  </p>
                )}
              </>
            )}
          </div>
        )}

        {/* Action */}
        {action && (
          <div className="flex-shrink-0">
            {action}
          </div>
        )}
      </div>
    );
  }
);

ListItem.displayName = 'ListItem';
