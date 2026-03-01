import { cn } from '../../lib/utils';

/**
 * Snow Leopard-Inspired Status Bar Component
 *
 * A compact footer bar displaying item counts and status information,
 * inspired by the Finder status bar in macOS Snow Leopard.
 *
 * Usage:
 * ```tsx
 * <StatusBar>
 *   <StatusBar.ItemCount count={42} label="items" />
 *   <StatusBar.Text>Last updated 2 min ago</StatusBar.Text>
 * </StatusBar>
 * ```
 */

interface StatusBarProps {
  children: React.ReactNode;
  className?: string;
}

export function StatusBar({ children, className }: StatusBarProps) {
  return (
    <footer className={cn('macos-statusbar', className)}>
      {children}
    </footer>
  );
}

// Item count display (e.g., "42 items")
interface ItemCountProps {
  count: number;
  label?: string;
  singularLabel?: string;
}

function StatusBarItemCount({ count, label = 'items', singularLabel }: ItemCountProps) {
  const displayLabel = count === 1 ? (singularLabel || label.replace(/s$/, '')) : label;
  return (
    <span className="font-medium">
      {count.toLocaleString()} {displayLabel}
    </span>
  );
}

// Generic text display
interface TextProps {
  children: React.ReactNode;
  className?: string;
}

function StatusBarText({ children, className }: TextProps) {
  return (
    <span className={cn('text-muted-foreground', className)}>
      {children}
    </span>
  );
}

// Separator between items
function StatusBarSeparator() {
  return <span className="text-muted-foreground/50">•</span>;
}

// Spacer for alignment
function StatusBarSpacer() {
  return <div className="flex-1" />;
}

// Attach subcomponents
StatusBar.ItemCount = StatusBarItemCount;
StatusBar.Text = StatusBarText;
StatusBar.Separator = StatusBarSeparator;
StatusBar.Spacer = StatusBarSpacer;

export type { StatusBarProps, ItemCountProps };
