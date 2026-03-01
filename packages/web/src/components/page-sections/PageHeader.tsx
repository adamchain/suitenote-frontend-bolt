import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, DotsThree, List } from '@phosphor-icons/react';
import { cn } from '../../lib/utils';
import { useSidebar } from '@/components/ui/sidebar';
import { PAGE_BAR_CLASS } from './PageSectionHeaderBar';

/**
 * Shared page header — same bar style as spreadsheets/Doc editor (fortune-toolbar).
 * Every page uses this header bar look.
 */

export interface PageHeaderProps {
  /** Page title text */
  title: string;
  /** Optional subtitle */
  subtitle?: string;
  /** Optional content next to title (badge, counter) */
  titleExtra?: React.ReactNode;
  /** Action buttons on the right */
  actions?: React.ReactNode;
  /** Back link */
  backLink?: { to: string; label: string };
  /** Tab bar content */
  tabs?: React.ReactNode;
  /** Toolbar content (filters, search) */
  toolbar?: React.ReactNode;
  /** Panel menu button handler - for pages with panel sidebars (emails, calendar, etc.) */
  onPanelMenuClick?: () => void;
  className?: string;
}

export function PageHeader({
  title,
  subtitle,
  titleExtra,
  actions,
  backLink,
  tabs,
  toolbar,
  onPanelMenuClick,
  className,
}: PageHeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const hasToolbarOrActions = toolbar || actions;
  const { setOpenMobile } = useSidebar();

  return (
    <header
      className={cn(
        'page-bar-base',
        PAGE_BAR_CLASS,
        'min-w-0 gap-2 overflow-x-auto overflow-y-visible relative',
        className,
      )}
    >
      {/* Left: Mobile Sidebar Toggle + Panel Back + Title */}
      <div className="flex items-center gap-1 min-w-0">
        {/* Mobile sidebar toggle - always available on mobile */}
        <button
          onClick={() => setOpenMobile(true)}
          className="md:hidden flex items-center justify-center w-7 h-7 rounded hover:bg-muted transition-colors shrink-0 text-muted-foreground hover:text-foreground"
          aria-label="Open sidebar"
        >
          <List className="h-5 w-5" />
        </button>
        {/* Panel back button - for 2-panel pages (calendar, settings, etc.) */}
        {onPanelMenuClick && (
          <button
            onClick={onPanelMenuClick}
            className="md:hidden flex items-center justify-center w-7 h-7 rounded hover:bg-muted transition-colors shrink-0 text-muted-foreground hover:text-foreground"
            aria-label="Back to list"
          >
            <ArrowLeft className="h-4 w-4" />
          </button>
        )}
        {backLink && (
          <Link
            to={backLink.to}
            className="flex items-center justify-center w-8 h-8 rounded-full bg-gray-900 text-white hover:bg-black transition-colors shrink-0"
            title={backLink.label}
          >
            <ArrowLeft className="h-5 w-5" />
          </Link>
        )}
        <div className="flex items-center gap-2 min-w-0">
          <h1 className="text-[15px] font-semibold text-foreground truncate leading-[22px]">
            {title}
          </h1>
          {subtitle && (
            <span className="text-xs text-muted-foreground shrink-0 whitespace-nowrap">
              {subtitle}
            </span>
          )}
        </div>
        {titleExtra}
      </div>

      {/* Spacer */}
      <div className="flex-1 min-w-0" />

      {/* Center: Tabs */}
      {tabs && (
        <div className="hidden sm:flex items-center">
          {tabs}
        </div>
      )}

      {/* Desktop Toolbar */}
      {toolbar && (
        <div className="hidden md:flex items-center gap-1.5">
          {toolbar}
        </div>
      )}

      {/* Desktop Actions */}
      {actions && (
        <div className="hidden md:flex items-center gap-1.5 shrink-0">
          {actions}
        </div>
      )}

      {/* Mobile Menu Button - shows when toolbar or actions exist */}
      {hasToolbarOrActions && (
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="md:hidden p-2 rounded hover:bg-muted transition-colors text-muted-foreground hover:text-foreground"
          aria-label="More options"
        >
          <DotsThree className="h-5 w-5" weight="bold" />
        </button>
      )}

      {/* Mobile Dropdown Menu */}
      {mobileMenuOpen && hasToolbarOrActions && (
        <>
          {/* Backdrop */}
          <div
            className="fixed inset-0 z-40 md:hidden"
            onClick={() => setMobileMenuOpen(false)}
          />
          {/* Menu - styled to match drawer patterns */}
          <div className="fixed right-2 left-2 sm:left-auto sm:right-4 sm:w-64 top-14 z-50 md:hidden rounded-lg p-2 max-w-[calc(100vw-16px)] bg-background border border-border shadow-xl">
            {toolbar && (
              <div className="pb-2 mb-2 border-b border-border">
                {toolbar}
              </div>
            )}
            {actions && (
              <div className="flex flex-col gap-1">
                {actions}
              </div>
            )}
          </div>
        </>
      )}
    </header>
  );
}

// ---------------------------------------------------------------------------
// PageHeaderTabs — Styled to match drawer section patterns
// ---------------------------------------------------------------------------

export interface PageHeaderTabsProps {
  children: React.ReactNode;
}

export function PageHeaderTabs({ children }: PageHeaderTabsProps) {
  return (
    <div className="flex items-center gap-2 overflow-x-auto no-scrollbar">
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// PageHeaderTab — Styled to match drawer section patterns
// ---------------------------------------------------------------------------

export interface PageHeaderTabProps {
  active: boolean;
  onClick: () => void;
  icon?: React.ElementType;
  children: React.ReactNode;
  /** Show only icon on mobile screens */
  mobileIconOnly?: boolean;
}

export function PageHeaderTab({ active, onClick, icon: Icon, children, mobileIconOnly = true }: PageHeaderTabProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-full transition-all whitespace-nowrap',
        active
          ? 'bg-[#E8F1FF] text-[#202244] dark:bg-[#E8F1FF] dark:text-[#202244]'
          : 'bg-transparent border border-border text-muted-foreground hover:bg-[#E8F1FF]/50 hover:border-foreground/30 dark:hover:bg-[#E8F1FF]/30',
      )}
      title={typeof children === 'string' ? children : undefined}
    >
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
      <span className={cn(mobileIconOnly && Icon ? 'hidden sm:inline' : '')}>{children}</span>
    </button>
  );
}

// ---------------------------------------------------------------------------
// PageHeaderAction — Styled to match drawer button patterns
// ---------------------------------------------------------------------------

export interface PageHeaderActionProps {
  onClick?: () => void;
  href?: string;
  icon?: React.ElementType;
  variant?: 'primary' | 'outline' | 'ghost';
  disabled?: boolean;
  children?: React.ReactNode;
  iconOnly?: boolean;
  title?: string;
  /** Mobile-first: show icon only on mobile, full on desktop */
  mobileIconOnly?: boolean;
}

export function PageHeaderAction({
  onClick,
  href,
  icon: Icon,
  variant = 'primary',
  disabled,
  children,
  iconOnly,
  title,
  mobileIconOnly,
}: PageHeaderActionProps) {
  // Base classes - pill buttons (match /modules page and empty state/modal)
  const baseClass = cn(
    'inline-flex items-center justify-center gap-1.5 h-8 px-4 text-xs font-semibold rounded-full transition-all',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring',
    'disabled:pointer-events-none disabled:opacity-50',
    !children && Icon && 'p-2 w-8 h-8 rounded-full',
    // Mobile dropdown styling
    'md:inline-flex w-full md:w-auto justify-start md:justify-center',
  );

  // Primary = same as empty state / modal buttons; outline/ghost = secondary as /modules page
  const variantClasses = {
    primary: 'bg-[#0961F5] text-white hover:bg-[#084dd4] dark:bg-[#0961F5] dark:text-white dark:hover:bg-[#084dd4]',
    outline: 'bg-[#E8F1FF] text-[#202244] hover:bg-[#d4e5ff] dark:bg-[#E8F1FF] dark:text-[#202244] dark:hover:bg-[#d4e5ff] border border-transparent',
    ghost: 'bg-[#E8F1FF]/50 text-[#202244] hover:bg-[#E8F1FF] dark:bg-[#E8F1FF]/50 dark:text-[#202244] dark:hover:bg-[#E8F1FF]',
  };

  const content = (
    <>
      {Icon && <Icon className="h-3.5 w-3.5 shrink-0" />}
      {children && (
        <span className={cn(
          iconOnly ? 'sr-only sm:not-sr-only' : '',
          mobileIconOnly ? 'inline md:inline' : ''
        )}>
          {children}
        </span>
      )}
    </>
  );

  if (href) {
    return (
      <Link
        to={href}
        className={cn(baseClass, variantClasses[variant])}
        title={title}
      >
        {content}
      </Link>
    );
  }

  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(baseClass, variantClasses[variant])}
      title={title}
    >
      {content}
    </button>
  );
}
