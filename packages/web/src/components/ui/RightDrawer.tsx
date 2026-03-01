import * as React from 'react';
import { useEffect } from 'react';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import { X, ArrowsOut, ArrowsIn } from '@phosphor-icons/react';
import { cn } from '@/lib/utils';
import { Button } from './Button';

/**
 * Phase Two: RightDrawer - Universal Object Viewer
 *
 * A single reusable component across modules for viewing/editing records.
 * Used for contacts, assets, invoices, deals, events, files.
 *
 * Features:
 * - ESC closes drawer
 * - Loads data async (shows loading state)
 * - Configurable width (default, wide, full)
 * - Optional expand to full width
 * - Preserves scroll position in background
 */

type DrawerWidth = 'default' | 'wide' | 'full';

interface RightDrawerProps {
  /** Whether the drawer is open */
  open: boolean;
  /** Callback when drawer should close */
  onOpenChange: (open: boolean) => void;
  /** Drawer title */
  title?: string;
  /** Optional subtitle/description */
  subtitle?: string;
  /** Drawer content */
  children: React.ReactNode;
  /** Width variant */
  width?: DrawerWidth;
  /** Show loading state */
  isLoading?: boolean;
  /** Header actions (edit, delete buttons, etc.) */
  actions?: React.ReactNode;
  /** Footer content */
  footer?: React.ReactNode;
  /** Allow expanding to full width */
  allowExpand?: boolean;
  /** Custom className for content */
  className?: string;
}

const widthClasses: Record<DrawerWidth, string> = {
  default: 'w-full max-w-md',      // 448px
  wide: 'w-full max-w-2xl',        // 672px
  full: 'w-full max-w-4xl',        // 896px
};

export function RightDrawer({
  open,
  onOpenChange,
  title,
  subtitle,
  children,
  width = 'wide',
  isLoading = false,
  actions,
  footer,
  allowExpand = true,
  className,
}: RightDrawerProps) {
  const [isExpanded, setIsExpanded] = React.useState(false);

  // Reset expanded state when drawer closes
  useEffect(() => {
    if (!open) {
      setIsExpanded(false);
    }
  }, [open]);

  const currentWidth = isExpanded ? 'full' : width;

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        {/* Overlay - subtle so user sees list behind */}
        <DialogPrimitive.Overlay
          className={cn(
            'fixed inset-0 z-50',
            'data-[state=open]:animate-in data-[state=closed]:animate-out',
            'data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0'
          )}
          style={{ backgroundColor: 'rgb(0 0 0 / 5%)' }}
        />

        {/* Drawer Content */}
        <DialogPrimitive.Content
          className={cn(
            'fixed inset-y-0 right-0 z-50 h-full',
            'bg-background border-l border-border shadow-xl',
            'flex flex-col',
            'data-[state=open]:animate-in data-[state=closed]:animate-out',
            'data-[state=closed]:slide-out-to-right data-[state=open]:slide-in-from-right',
            'data-[state=closed]:duration-200 data-[state=open]:duration-300',
            'transition-[width] duration-200',
            widthClasses[currentWidth],
            className
          )}
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-4 px-6 py-4 border-b border-border shrink-0">
            <div className="flex-1 min-w-0">
              {title && (
                <DialogPrimitive.Title className="text-lg font-semibold text-foreground truncate">
                  {title}
                </DialogPrimitive.Title>
              )}
              {subtitle && (
                <DialogPrimitive.Description className="text-sm text-muted-foreground mt-0.5">
                  {subtitle}
                </DialogPrimitive.Description>
              )}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {actions}

              {allowExpand && (
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setIsExpanded(!isExpanded)}
                  title={isExpanded ? 'Collapse' : 'Expand'}
                >
                  {isExpanded ? (
                    <ArrowsIn className="h-4 w-4" />
                  ) : (
                    <ArrowsOut className="h-4 w-4" />
                  )}
                </Button>
              )}

              <DialogPrimitive.Close asChild>
                <Button variant="ghost" size="icon" title="Close (ESC)">
                  <X className="h-4 w-4" />
                </Button>
              </DialogPrimitive.Close>
            </div>
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto">
            {isLoading ? (
              <div className="flex items-center justify-center h-48">
                <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-primary" />
              </div>
            ) : (
              children
            )}
          </div>

          {/* Footer (optional) */}
          {footer && (
            <div className="px-6 py-4 border-t border-border shrink-0">
              {footer}
            </div>
          )}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

/**
 * DrawerSection - For grouping content within the drawer
 */
interface DrawerSectionProps {
  title?: string;
  children: React.ReactNode;
  className?: string;
  /** Collapsible section */
  collapsible?: boolean;
  /** Default collapsed state */
  defaultCollapsed?: boolean;
}

export function DrawerSection({
  title,
  children,
  className,
  collapsible = false,
  defaultCollapsed = false,
}: DrawerSectionProps) {
  const [isCollapsed, setIsCollapsed] = React.useState(defaultCollapsed);

  return (
    <div className={cn('px-6 py-4', className)}>
      {title && (
        <div
          className={cn(
            'flex items-center justify-between mb-3',
            collapsible && 'cursor-pointer'
          )}
          onClick={collapsible ? () => setIsCollapsed(!isCollapsed) : undefined}
        >
          <h3 className="text-sm font-medium text-foreground">{title}</h3>
          {collapsible && (
            <span className="text-muted-foreground text-xs">
              {isCollapsed ? 'Show' : 'Hide'}
            </span>
          )}
        </div>
      )}
      {(!collapsible || !isCollapsed) && children}
    </div>
  );
}

/**
 * DrawerFieldGroup - For displaying field/value pairs
 */
interface DrawerFieldProps {
  label: string;
  children: React.ReactNode;
  className?: string;
}

export function DrawerField({ label, children, className }: DrawerFieldProps) {
  return (
    <div className={cn('py-2', className)}>
      <dt className="text-xs font-medium text-muted-foreground mb-1">{label}</dt>
      <dd className="text-sm text-foreground">{children}</dd>
    </div>
  );
}

export default RightDrawer;
