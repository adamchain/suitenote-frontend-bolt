import { ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { Card, CardHeader, CardTitle, CardContent } from './Card';

/**
 * SidebarDetailCard - Card component for detail page sidebars.
 * Used in Contact Detail, Lead Detail, Invoice Detail sidebars.
 *
 * Supports: Icon header, key-value fields, custom content, actions.
 */

export interface SidebarDetailCardProps {
  /** Card title */
  title: string;
  /** Icon in header */
  icon?: ReactNode;
  /** Key-value field items */
  fields?: Array<{
    label: string;
    value: ReactNode;
    copyable?: boolean;
    href?: string;
  }>;
  /** Custom content (alternative to fields) */
  children?: ReactNode;
  /** Action buttons in header */
  headerAction?: ReactNode;
  /** Footer content */
  footer?: ReactNode;
  /** Collapsible state */
  collapsible?: boolean;
  /** Default collapsed (when collapsible) */
  defaultCollapsed?: boolean;
  /** Additional class names */
  className?: string;
}

export function SidebarDetailCard({
  title,
  icon,
  fields,
  children,
  headerAction,
  footer,
  className,
}: SidebarDetailCardProps) {
  return (
    <Card className={cn('overflow-hidden', className)}>
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <div className="flex items-center gap-2">
          {icon && (
            <span className="text-muted-foreground h-4 w-4">{icon}</span>
          )}
          <CardTitle className="text-sm font-medium">{title}</CardTitle>
        </div>
        {headerAction}
      </CardHeader>
      <CardContent className="pt-0">
        {fields ? (
          <div className="space-y-3">
            {fields.map((field, index) => (
              <SidebarField
                key={index}
                label={field.label}
                value={field.value}
                copyable={field.copyable}
                href={field.href}
              />
            ))}
          </div>
        ) : (
          children
        )}
        {footer && (
          <div className="mt-4 pt-4 border-t border-border">{footer}</div>
        )}
      </CardContent>
    </Card>
  );
}

/**
 * SidebarField - Key-value field display
 */
export interface SidebarFieldProps {
  /** Field label */
  label: string;
  /** Field value */
  value: ReactNode;
  /** Show copy button */
  copyable?: boolean;
  /** Make value a link */
  href?: string;
  /** Vertical layout */
  vertical?: boolean;
  /** Additional class names */
  className?: string;
}

export function SidebarField({
  label,
  value,
  copyable,
  href,
  vertical,
  className,
}: SidebarFieldProps) {
  const handleCopy = () => {
    if (typeof value === 'string') {
      navigator.clipboard.writeText(value);
    }
  };

  const valueContent = href ? (
    <a
      href={href}
      target={href.startsWith('http') ? '_blank' : undefined}
      rel={href.startsWith('http') ? 'noopener noreferrer' : undefined}
      className="text-primary hover:underline"
    >
      {value}
    </a>
  ) : (
    value
  );

  if (vertical) {
    return (
      <div className={cn('space-y-1', className)}>
        <dt className="text-xs text-muted-foreground">{label}</dt>
        <dd className="text-sm text-foreground">{valueContent}</dd>
      </div>
    );
  }

  return (
    <div className={cn('flex items-start justify-between gap-2', className)}>
      <dt className="text-xs text-muted-foreground flex-shrink-0">{label}</dt>
      <dd className="text-sm text-foreground text-right flex items-center gap-1 min-w-0">
        <span className="truncate">{valueContent}</span>
        {copyable && typeof value === 'string' && (
          <button
            onClick={handleCopy}
            className="text-muted-foreground hover:text-foreground p-0.5 rounded transition-colors flex-shrink-0"
            title="Copy"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 256 256"
              className="h-3 w-3"
              fill="currentColor"
            >
              <path d="M216,32H88a8,8,0,0,0-8,8V80H40a8,8,0,0,0-8,8V216a8,8,0,0,0,8,8H168a8,8,0,0,0,8-8V176h40a8,8,0,0,0,8-8V40A8,8,0,0,0,216,32ZM160,208H48V96H160Zm48-48H176V88a8,8,0,0,0-8-8H96V48H208Z" />
            </svg>
          </button>
        )}
      </dd>
    </div>
  );
}

/**
 * SidebarSection - Group multiple cards with a section header
 */
export interface SidebarSectionProps {
  title?: string;
  children: ReactNode;
  className?: string;
}

export function SidebarSection({ title, children, className }: SidebarSectionProps) {
  return (
    <div className={cn('space-y-4', className)}>
      {title && (
        <h3 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">
          {title}
        </h3>
      )}
      <div className="space-y-4">{children}</div>
    </div>
  );
}

/**
 * SidebarActions - Row of action buttons for sidebar
 */
export interface SidebarActionsProps {
  children: ReactNode;
  className?: string;
}

export function SidebarActions({ children, className }: SidebarActionsProps) {
  return (
    <div className={cn('flex flex-wrap gap-2', className)}>
      {children}
    </div>
  );
}

/**
 * SidebarStat - Inline stat display for sidebars
 */
export interface SidebarStatProps {
  label: string;
  value: string | number;
  icon?: ReactNode;
  color?: 'default' | 'success' | 'warning' | 'danger';
  className?: string;
}

export function SidebarStat({
  label,
  value,
  icon,
  color = 'default',
  className,
}: SidebarStatProps) {
  const colorClasses = {
    default: 'text-foreground',
    success: 'text-green-600 dark:text-green-400',
    warning: 'text-amber-600 dark:text-amber-400',
    danger: 'text-red-600 dark:text-red-400',
  };

  return (
    <div className={cn('flex items-center justify-between', className)}>
      <div className="flex items-center gap-2">
        {icon && <span className="text-muted-foreground h-4 w-4">{icon}</span>}
        <span className="text-sm text-muted-foreground">{label}</span>
      </div>
      <span className={cn('text-sm font-medium', colorClasses[color])}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </span>
    </div>
  );
}
