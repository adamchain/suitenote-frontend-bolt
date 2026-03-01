import { cn } from '../../lib/utils';

export interface ModuleCardProps {
  /** Optional icon (e.g. Phosphor icon element) */
  icon?: React.ReactNode;
  /** Icon container background (e.g. 'bg-primary-100' or 'bg-gray-100') */
  iconClassName?: string;
  /** Optional inline style for icon container (e.g. custom background color) */
  iconStyle?: React.CSSProperties;
  title: React.ReactNode;
  /** Badge shown next to title (e.g. Active, Enabled) */
  badge?: React.ReactNode;
  description?: React.ReactNode;
  /** Action button(s) rendered below the description */
  action?: React.ReactNode;
  /** Optional trailing control (e.g. edit icon) - does not wrap with action */
  trailing?: React.ReactNode;
  /** Card is clickable (e.g. toggle); trailing has stopPropagation */
  onClick?: () => void;
  className?: string;
  /** Active/selected state for styling */
  active?: boolean;
  children?: React.ReactNode;
}

/**
 * Card for module list items: title and description above the action button.
 * Uses a vertical layout so description text is not squished.
 */
export function ModuleCard({
  icon,
  iconClassName,
  iconStyle,
  title,
  badge,
  description,
  action,
  trailing,
  onClick,
  className,
  active,
  children,
}: ModuleCardProps) {
  const isInteractive = typeof onClick === 'function';

  return (
    <div
      role={isInteractive ? 'button' : undefined}
      tabIndex={isInteractive ? 0 : undefined}
      onKeyDown={
        isInteractive
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      onClick={onClick}
      className={cn(
        'rounded-lg border p-3 flex flex-col gap-3 min-h-0',
        isInteractive && 'cursor-pointer transition-all',
        active
          ? 'bg-primary-50 border-primary-200 hover:bg-primary-100'
          : 'bg-white border-gray-300 hover:bg-gray-50 hover:border-gray-300',
        className
      )}
    >
      {/* Title row: icon + title + badge + trailing */}
      <div className="flex items-start gap-3 min-w-0">
        {icon != null && (
          <div
            className={cn(
              'p-2 rounded-lg flex-shrink-0 flex items-center justify-center',
              iconClassName ?? (active ? 'bg-primary-100' : 'bg-gray-100')
            )}
            style={iconStyle}
          >
            {icon}
          </div>
        )}
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span
              className={cn(
                'text-sm font-semibold',
                active ? 'text-primary-900' : 'text-gray-900'
              )}
            >
              {title}
            </span>
            {badge}
          </div>
        </div>
        {trailing}
      </div>
      {/* Description on its own row so it never gets squished */}
      {description != null && description !== '' && (
        <p className="text-xs text-gray-500 leading-relaxed break-words w-full">
          {description}
        </p>
      )}
      {/* Action button(s) below description */}
      {action != null && <div className="flex items-center gap-2">{action}</div>}
      {children}
    </div>
  );
}
