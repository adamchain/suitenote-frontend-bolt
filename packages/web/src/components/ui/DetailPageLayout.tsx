import { ReactNode, useState } from 'react';
import { Link } from 'react-router-dom';
import { cn } from '../../lib/utils';
import { ArrowLeft } from '@phosphor-icons/react';

/**
 * DetailPageLayout - Unified layout for detail/view pages.
 * Used for Contact Detail, Lead Detail, Project Detail, Invoice Detail, etc.
 *
 * Pattern: Back Link → Header (Avatar + Title + Badges) → Grid (Main + Sidebar) → Tabs
 */

export interface DetailPageLayoutProps {
  /** Back navigation link */
  backLink: {
    to: string;
    label: string;
  };
  /** Avatar/icon display */
  avatar?: {
    initials: string;
    color?: string;
    size?: 'sm' | 'md' | 'lg';
  };
  /** Custom avatar element (overrides initials avatar) */
  avatarElement?: ReactNode;
  /** Page title */
  title: string;
  /** Subtitle text */
  subtitle?: string;
  /** Badges/status indicators next to title */
  badges?: ReactNode;
  /** Quick action dropdown or buttons */
  actions?: ReactNode;
  /** Dropdown menus (e.g., status change, type change) */
  dropdowns?: ReactNode;
  /** Tab configuration (if using tabs) */
  tabs?: Array<{
    id: string;
    label: string;
    icon?: ReactNode;
    content: ReactNode;
  }>;
  /** Default active tab ID */
  defaultTab?: string;
  /** Sidebar content (right column) */
  sidebar?: ReactNode;
  /** Main content (if not using tabs) */
  children?: ReactNode;
  /** Additional class names for the page container */
  className?: string;
  /** Show loading state */
  isLoading?: boolean;
  /** Custom loading element */
  loadingElement?: ReactNode;
}

const avatarSizes = {
  sm: 'w-10 h-10 text-sm',
  md: 'w-14 h-14 text-lg',
  lg: 'w-20 h-20 text-2xl',
};

export function DetailPageLayout({
  backLink,
  avatar,
  avatarElement,
  title,
  subtitle,
  badges,
  actions,
  dropdowns,
  tabs,
  defaultTab,
  sidebar,
  children,
  className,
  isLoading,
  loadingElement,
}: DetailPageLayoutProps) {
  const [activeTab, setActiveTab] = useState(defaultTab || tabs?.[0]?.id || '');

  if (isLoading) {
    return (
      <div className="h-full flex items-center justify-center">
        {loadingElement || (
          <div className="animate-spin rounded-full h-10 w-10 border-2 border-primary/20 border-t-primary" />
        )}
      </div>
    );
  }

  return (
    <div className={cn('h-full flex flex-col overflow-hidden bg-background', className)}>
      {/* Header */}
      <header className="flex-shrink-0 border-b border-border/50 bg-background">
        {/* Back link */}
        <div className="px-6 pt-4">
          <Link
            to={backLink.to}
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          >
            <ArrowLeft className="h-4 w-4" />
            {backLink.label}
          </Link>
        </div>

        {/* Title row */}
        <div className="px-6 py-4 flex items-start gap-4">
          {/* Avatar */}
          {(avatar || avatarElement) && (
            <div className="flex-shrink-0">
              {avatarElement || (
                <div
                  className={cn(
                    'rounded-full flex items-center justify-center font-semibold',
                    avatarSizes[avatar?.size || 'md'],
                    avatar?.color || 'bg-primary/10 text-primary'
                  )}
                >
                  {avatar?.initials}
                </div>
              )}
            </div>
          )}

          {/* Title and badges */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-xl font-semibold text-foreground truncate">{title}</h1>
              {badges}
            </div>
            {subtitle && (
              <p className="text-sm text-muted-foreground mt-1">{subtitle}</p>
            )}
            {dropdowns && (
              <div className="flex items-center gap-2 mt-2">{dropdowns}</div>
            )}
          </div>

          {/* Actions */}
          {actions && (
            <div className="flex-shrink-0 flex items-center gap-2">{actions}</div>
          )}
        </div>

        {/* Tabs (if provided) */}
        {tabs && tabs.length > 0 && (
          <div className="px-6 border-t border-border/30">
            <div className="flex gap-1 -mb-px">
              {tabs.map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    'px-4 py-3 text-sm font-medium border-b-2 transition-colors',
                    activeTab === tab.id
                      ? 'border-primary text-foreground'
                      : 'border-transparent text-muted-foreground hover:text-foreground hover:border-border'
                  )}
                >
                  <span className="flex items-center gap-2">
                    {tab.icon}
                    {tab.label}
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}
      </header>

      {/* Content */}
      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="p-6">
          {sidebar ? (
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Main content area */}
              <div className="lg:col-span-2">
                {tabs ? (
                  tabs.find((t) => t.id === activeTab)?.content
                ) : (
                  children
                )}
              </div>

              {/* Sidebar */}
              <div className="space-y-5">{sidebar}</div>
            </div>
          ) : (
            // Full width content
            tabs ? (
              tabs.find((t) => t.id === activeTab)?.content
            ) : (
              children
            )
          )}
        </div>
      </div>
    </div>
  );
}

/**
 * DetailSection - Section within detail page content
 */
export interface DetailSectionProps {
  title?: string;
  description?: string;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function DetailSection({
  title,
  description,
  actions,
  children,
  className,
}: DetailSectionProps) {
  return (
    <div className={cn('mb-6', className)}>
      {(title || actions) && (
        <div className="flex items-center justify-between mb-4">
          <div>
            {title && (
              <h3 className="text-sm font-semibold text-foreground">{title}</h3>
            )}
            {description && (
              <p className="text-xs text-muted-foreground mt-0.5">{description}</p>
            )}
          </div>
          {actions}
        </div>
      )}
      {children}
    </div>
  );
}

/**
 * DetailEmptyState - Empty state for detail sections
 */
export interface DetailEmptyStateProps {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
}

export function DetailEmptyState({
  icon,
  title,
  description,
  action,
  className,
}: DetailEmptyStateProps) {
  return (
    <div className={cn('text-center py-8', className)}>
      {icon && (
        <div className="text-muted-foreground/50 mb-3">{icon}</div>
      )}
      <p className="text-sm font-medium text-foreground">{title}</p>
      {description && (
        <p className="text-xs text-muted-foreground mt-1">{description}</p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
