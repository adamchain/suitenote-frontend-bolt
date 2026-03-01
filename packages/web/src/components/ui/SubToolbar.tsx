import { ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { CaretLeft, CaretRight, Calendar } from '@phosphor-icons/react';

/**
 * SubToolbar - Secondary toolbar/navigation bar below the main header.
 * Used for date navigation, view toggles, breadcrumbs, etc.
 */
export interface SubToolbarProps {
  /** Toolbar content */
  children: ReactNode;
  /** Additional class names */
  className?: string;
}

export function SubToolbar({ children, className }: SubToolbarProps) {
  return (
    <div
      className={cn(
        'h-9 px-4 border-b border-border/50 flex items-center gap-2 flex-shrink-0 bg-background',
        className
      )}
    >
      {children}
    </div>
  );
}

/**
 * SubToolbar.DateNav - Date navigation with prev/next/today
 * Used in Calendar and similar date-based views
 */
export interface DateNavProps {
  /** Current date title to display */
  title: string;
  /** Previous button click handler */
  onPrevious: () => void;
  /** Next button click handler */
  onNext: () => void;
  /** Today button click handler */
  onToday: () => void;
  /** Show today button */
  showToday?: boolean;
  /** Today button label */
  todayLabel?: string;
  /** Toggle sidebar/panel callback */
  onTogglePanel?: () => void;
  /** Panel is currently visible */
  panelVisible?: boolean;
  /** Content before navigation (e.g., mobile menu button) */
  leading?: ReactNode;
  /** Additional content after navigation */
  trailing?: ReactNode;
  /** Additional class names */
  className?: string;
}

function DateNav({
  title,
  onPrevious,
  onNext,
  onToday,
  showToday = true,
  todayLabel = 'Today',
  onTogglePanel,
  panelVisible,
  leading,
  trailing,
  className,
}: DateNavProps) {
  return (
    <SubToolbar className={className}>
      {/* Leading content (e.g., mobile menu button) */}
      {leading}

      {/* Panel toggle button */}
      {onTogglePanel && (
        <button
          onClick={onTogglePanel}
          className={cn(
            'p-1.5 rounded-md transition-colors',
            panelVisible
              ? 'bg-[#E8F1FF] text-[#202244]'
              : 'text-muted-foreground hover:text-foreground hover:bg-muted'
          )}
          aria-label="Toggle calendar panel"
        >
          <Calendar className="w-4 h-4" />
        </button>
      )}

      {/* Today button */}
      {showToday && (
        <button
          onClick={onToday}
          className="px-2.5 h-7 text-xs font-medium rounded-md border border-border/50 bg-background hover:bg-muted transition-colors text-foreground"
        >
          {todayLabel}
        </button>
      )}

      {/* Prev/Next buttons */}
      <div className="flex items-center gap-0.5">
        <button
          onClick={onPrevious}
          className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          aria-label="Previous"
        >
          <CaretLeft className="w-4 h-4" />
        </button>
        <button
          onClick={onNext}
          className="p-1.5 rounded-md text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
          aria-label="Next"
        >
          <CaretRight className="w-4 h-4" />
        </button>
      </div>

      {/* Title */}
      <h2 className="text-xs font-semibold text-foreground">{title}</h2>

      {/* Spacer */}
      <div className="flex-1" />

      {/* Trailing content */}
      {trailing}
    </SubToolbar>
  );
}

/**
 * SubToolbar.Breadcrumb - Breadcrumb navigation
 * Used in Files and similar hierarchical views
 */
export interface BreadcrumbItem {
  label: string;
  onClick?: () => void;
}

export interface BreadcrumbProps {
  /** Breadcrumb items */
  items: BreadcrumbItem[];
  /** Separator character */
  separator?: string;
  /** Additional class names */
  className?: string;
}

function Breadcrumb({ items, separator = '/', className }: BreadcrumbProps) {
  return (
    <nav className={cn('flex items-center gap-1 text-sm', className)}>
      {items.map((item, index) => (
        <div key={index} className="flex items-center gap-1">
          {index > 0 && (
            <span className="text-muted-foreground mx-1">{separator}</span>
          )}
          {item.onClick ? (
            <button
              onClick={item.onClick}
              className="text-muted-foreground hover:text-foreground transition-colors"
            >
              {item.label}
            </button>
          ) : (
            <span className="text-foreground font-medium">{item.label}</span>
          )}
        </div>
      ))}
    </nav>
  );
}

/**
 * SubToolbar.Button - Standard toolbar button
 */
export interface ToolbarButtonProps {
  children: ReactNode;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  className?: string;
}

function ToolbarButton({
  children,
  onClick,
  active,
  disabled,
  className,
}: ToolbarButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={cn(
        'px-2.5 h-7 text-xs font-medium rounded-md border transition-colors',
        active
          ? 'bg-[#E8F1FF] text-[#202244] border-[#E8F1FF] dark:bg-[#E8F1FF] dark:text-[#202244]'
          : 'border-border/50 bg-background hover:bg-muted text-foreground',
        disabled && 'opacity-50 cursor-not-allowed',
        className
      )}
    >
      {children}
    </button>
  );
}

/**
 * SubToolbar.IconButton - Icon-only toolbar button
 */
export interface ToolbarIconButtonProps {
  icon: ReactNode;
  onClick?: () => void;
  active?: boolean;
  disabled?: boolean;
  title?: string;
  className?: string;
}

function ToolbarIconButton({
  icon,
  onClick,
  active,
  disabled,
  title,
  className,
}: ToolbarIconButtonProps) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      title={title}
      className={cn(
        'p-1.5 rounded-md transition-colors',
        active
          ? 'bg-[#E8F1FF] text-[#202244]'
          : 'text-muted-foreground hover:text-foreground hover:bg-muted',
        disabled && 'opacity-50 cursor-not-allowed',
        className
      )}
    >
      {icon}
    </button>
  );
}

/**
 * SubToolbar.Spacer - Flexible spacer
 */
function Spacer() {
  return <div className="flex-1" />;
}

/**
 * SubToolbar.Divider - Vertical divider
 */
function Divider({ className }: { className?: string }) {
  return <div className={cn('w-px h-4 bg-border/50', className)} />;
}

// Attach sub-components
SubToolbar.DateNav = DateNav;
SubToolbar.Breadcrumb = Breadcrumb;
SubToolbar.Button = ToolbarButton;
SubToolbar.IconButton = ToolbarIconButton;
SubToolbar.Spacer = Spacer;
SubToolbar.Divider = Divider;
