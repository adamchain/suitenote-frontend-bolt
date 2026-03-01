import { ReactNode, useState } from 'react';
import { cn } from '../../../lib/utils';
import { CaretDown, CaretRight, Plus, MagnifyingGlass, CaretLeft, X } from '@phosphor-icons/react';

/**
 * ModuleSidebar - Unified left sidebar panel for module pages.
 * Used by Calendar, Emails, Messages, and similar pages with navigation sidebars.
 *
 * Mobile behavior:
 * - Default: sidebar is full width on mobile, hidden on desktop when content selected
 * - With `mobileOverlay`: sidebar overlays content with backdrop on mobile
 * - With `showWhen`: sidebar visibility controlled by condition
 */
export interface ModuleSidebarProps {
  /** Sidebar content */
  children: ReactNode;
  /** Width variant */
  width?: 'sm' | 'default';
  /** Additional class names */
  className?: string;
  /** Control visibility on mobile (for responsive layouts) */
  hiddenOnMobile?: boolean;
  /** Show when condition is true (for mobile back navigation) */
  showWhen?: boolean;
  /** Use overlay mode on mobile (slides in from left) */
  mobileOverlay?: boolean;
  /** Whether overlay is open (when mobileOverlay=true) */
  mobileOpen?: boolean;
  /** Close handler for mobile overlay */
  onMobileClose?: () => void;
}

export function ModuleSidebar({
  children,
  width = 'default',
  className,
  hiddenOnMobile = false,
  showWhen,
  mobileOverlay = false,
  mobileOpen = false,
  onMobileClose,
}: ModuleSidebarProps) {
  // If using mobile overlay mode
  if (mobileOverlay) {
    return (
      <>
        {/* Desktop sidebar - always visible */}
        <aside
          className={cn(
            'hidden md:flex w-full flex-shrink-0 flex-col min-h-0 overflow-hidden border-r border-border bg-background text-[#202244] dark:text-foreground',
            width === 'sm' ? 'md:w-48' : 'md:w-56',
            className
          )}
        >
          {children}
        </aside>

        {/* Mobile overlay backdrop */}
        {mobileOpen && (
          <div
            className="fixed inset-0 bg-black/50 z-40 md:hidden"
            onClick={onMobileClose}
          />
        )}

        {/* Mobile overlay sidebar */}
        <aside
          className={cn(
            'fixed inset-y-0 left-0 z-50 w-72 flex flex-col bg-background text-[#202244] dark:text-foreground shadow-xl transition-transform duration-200 md:hidden border-r border-border',
            mobileOpen ? 'translate-x-0' : '-translate-x-full'
          )}
        >
          {/* Close button for mobile */}
          <div className="absolute top-2 right-2">
            <button
              onClick={onMobileClose}
              className="p-2 rounded-lg hover:bg-muted transition-colors"
            >
              <X className="h-5 w-5 text-muted-foreground" />
            </button>
          </div>
          {children}
        </aside>
      </>
    );
  }

  // Standard sidebar behavior
  const mobileVisibility = showWhen !== undefined
    ? (showWhen ? 'flex' : 'hidden md:flex')
    : (hiddenOnMobile ? 'hidden md:flex' : 'flex');

  return (
    <aside
      className={cn(
        'w-full flex-shrink-0 flex-col min-h-0 overflow-hidden border-r border-border bg-background text-[#202244] dark:text-foreground',
        width === 'sm' ? 'md:w-48' : 'md:w-56',
        mobileVisibility,
        className
      )}
    >
      {children}
    </aside>
  );
}

/**
 * MobileMenuButton - Hamburger button to open mobile sidebar
 */
export interface MobileMenuButtonProps {
  onClick: () => void;
  className?: string;
}

export function MobileMenuButton({ onClick, className }: MobileMenuButtonProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'md:hidden p-2 -ml-2 rounded-lg hover:bg-muted transition-colors',
        className
      )}
    >
      <svg className="h-5 w-5 text-foreground" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
      </svg>
    </button>
  );
}

/**
 * MobileBackButton - Back button for mobile detail views
 */
export interface MobileBackButtonProps {
  onClick: () => void;
  label?: string;
  className?: string;
}

export function MobileBackButton({ onClick, label = 'Back', className }: MobileBackButtonProps) {
  return (
    <button
      onClick={onClick}
      className={cn(
        'md:hidden flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground transition-colors min-h-[44px] px-2',
        className
      )}
    >
      <CaretLeft className="h-4 w-4" />
      <span>{label}</span>
    </button>
  );
}

/**
 * SidebarHeader - Top row of sidebar with title or search
 */
export interface SidebarHeaderProps {
  /** Header content - can be text or search input */
  children?: ReactNode;
  /** Simple title text (alternative to children) */
  title?: string;
  /** Show search input */
  showSearch?: boolean;
  /** Search value (controlled) */
  searchValue?: string;
  /** Search change handler */
  onSearchChange?: (value: string) => void;
  /** Search placeholder */
  searchPlaceholder?: string;
  /** Additional class names */
  className?: string;
}

export function SidebarHeader({
  children,
  title,
  showSearch,
  searchValue,
  onSearchChange,
  searchPlaceholder = 'Search...',
  className,
}: SidebarHeaderProps) {
  return (
    <div className={cn('page-bar-row flex items-center border-b border-border', className)}>
      {showSearch ? (
        <div className="relative flex-1">
          <MagnifyingGlass className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-muted-foreground" />
          <input
            type="text"
            value={searchValue}
            onChange={(e) => onSearchChange?.(e.target.value)}
            placeholder={searchPlaceholder}
            className="w-full h-7 pl-8 pr-2 text-sm rounded-md bg-muted/50 border-0 text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-1 focus:ring-primary/30"
          />
        </div>
      ) : title ? (
        <span className="text-xs font-semibold text-[#202244] dark:text-foreground uppercase tracking-wide">{title}</span>
      ) : (
        children
      )}
    </div>
  );
}

/**
 * SidebarNav - Scrollable navigation area
 */
export interface SidebarNavProps {
  children: ReactNode;
  className?: string;
}

export function SidebarNav({ children, className }: SidebarNavProps) {
  return (
    <nav className={cn('flex-1 min-h-0 overflow-y-auto py-2', className)}>
      {children}
    </nav>
  );
}

/**
 * SidebarSection - Collapsible section with header and items
 */
export interface SidebarSectionProps {
  /** Section title */
  title: string;
  /** Section is expanded */
  expanded?: boolean;
  /** Default expanded state (uncontrolled) */
  defaultExpanded?: boolean;
  /** Toggle handler (controlled) */
  onToggle?: () => void;
  /** Show add button */
  showAddButton?: boolean;
  /** Add button click handler */
  onAdd?: () => void;
  /** Add button title/tooltip */
  addTitle?: string;
  /** Section items */
  children: ReactNode;
  /** Additional class names */
  className?: string;
}

export function SidebarSection({
  title,
  expanded: controlledExpanded,
  defaultExpanded = true,
  onToggle,
  showAddButton,
  onAdd,
  addTitle = `New ${title.toLowerCase().slice(0, -1)}`,
  children,
  className,
}: SidebarSectionProps) {
  const [internalExpanded, setInternalExpanded] = useState(defaultExpanded);
  const expanded = controlledExpanded ?? internalExpanded;

  const handleToggle = () => {
    if (onToggle) {
      onToggle();
    } else {
      setInternalExpanded(!internalExpanded);
    }
  };

  return (
    <div className={cn('mb-3', className)}>
      <div className="flex items-center gap-1 px-3 py-1.5">
        <button
          type="button"
          onClick={handleToggle}
          className="flex items-center gap-1.5 flex-1 text-left"
        >
          {expanded ? (
            <CaretDown className="h-3 w-3 text-muted-foreground" />
          ) : (
            <CaretRight className="h-3 w-3 text-muted-foreground" />
          )}
          <span className="text-xs font-semibold text-[#202244]/70 dark:text-muted-foreground uppercase tracking-wide">
            {title}
          </span>
        </button>
        {showAddButton && (
          <button
            type="button"
            onClick={onAdd}
            className="p-1 hover:bg-muted rounded-lg transition-colors"
            title={addTitle}
          >
            <Plus className="h-3.5 w-3.5 text-muted-foreground" />
          </button>
        )}
      </div>
      {expanded && (
        <div className="mt-1 space-y-0.5 px-2">
          {children}
        </div>
      )}
    </div>
  );
}

/**
 * SidebarItem - Individual navigation item
 */
export interface SidebarItemProps {
  /** Item icon */
  icon?: ReactNode;
  /** Item label */
  label: string;
  /** Active/selected state */
  active?: boolean;
  /** Click handler */
  onClick?: () => void;
  /** Trailing content (badge, count, etc.) */
  trailing?: ReactNode;
  /** Additional class names */
  className?: string;
  /** Title/tooltip */
  title?: string;
}

export function SidebarItem({
  icon,
  label,
  active = false,
  onClick,
  trailing,
  className,
  title,
}: SidebarItemProps) {
  return (
    <button
      type="button"
      onClick={onClick}
      title={title || label}
      className={cn(
        'w-full flex items-center gap-2 px-2 py-1.5 rounded-lg text-sm transition-colors',
        active
          ? 'bg-primary/10 text-[#202244] dark:text-foreground font-medium'
          : 'text-[#202244]/70 dark:text-muted-foreground hover:bg-muted/50 hover:text-[#202244] dark:hover:text-foreground',
        className
      )}
    >
      {icon && <span className="flex-shrink-0">{icon}</span>}
      <span className="truncate flex-1 text-left">{label}</span>
      {trailing && <span className="flex-shrink-0">{trailing}</span>}
    </button>
  );
}

/**
 * SidebarDivider - Visual separator between sections
 */
export function SidebarDivider({ className }: { className?: string }) {
  return <div className={cn('my-2 border-t border-border/50 mx-2', className)} />;
}

/**
 * SidebarItemAvatar - Item with avatar (for DMs, contacts, etc.)
 */
export interface SidebarItemAvatarProps extends Omit<SidebarItemProps, 'icon'> {
  /** Initials to show in avatar */
  initials: string;
  /** Avatar background color class */
  avatarClassName?: string;
}

export function SidebarItemAvatar({
  initials,
  avatarClassName,
  ...props
}: SidebarItemAvatarProps) {
  return (
    <SidebarItem
      {...props}
      icon={
        <div
          className={cn(
            'w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold',
            avatarClassName || 'bg-primary/10 text-foreground'
          )}
        >
          {initials}
        </div>
      }
    />
  );
}
