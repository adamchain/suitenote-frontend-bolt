import { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/**
 * AppShell - Phase One Global Layout Component
 *
 * Provides consistent layout structure across all pages:
 * - Centered content container with max-width
 * - Standard padding using Phase One spacing tokens
 * - Consistent background colors
 *
 * Layout Rules (Phase One):
 * - All pages must use the same sidebar (handled by MainLayout)
 * - All pages must use the same top header bar (handled by MainLayout)
 * - Page titles always appear in the same location (use PageHeader)
 * - Primary action button always appears top-right (use PageHeader)
 * - Content always sits inside a centered content container (this component)
 * - No page creates its own header or hero section
 */

interface AppShellProps {
  children: ReactNode;
  /** Additional className for customization */
  className?: string;
  /** Whether to use full width (no max-width constraint) */
  fullWidth?: boolean;
  /** Remove default padding */
  noPadding?: boolean;
}

export function AppShell({
  children,
  className,
  fullWidth = false,
  noPadding = false,
}: AppShellProps) {
  return (
    <div
      className={cn(
        'min-h-full bg-background',
        !noPadding && 'px-4 py-4 sm:px-6 lg:px-8',
        className
      )}
    >
      <div
        className={cn(
          'mx-auto',
          !fullWidth && 'max-w-[var(--content-max-width)]'
        )}
      >
        {children}
      </div>
    </div>
  );
}

/**
 * AppShellSection - For grouping content within AppShell
 * Uses Phase One spacing tokens
 */
interface AppShellSectionProps {
  children: ReactNode;
  className?: string;
  /** Section spacing from top */
  spacing?: 'none' | 'sm' | 'md' | 'lg';
}

const spacingClasses = {
  none: '',
  sm: 'mt-4',   // 16px - --spacing-4
  md: 'mt-6',   // 24px - --spacing-6
  lg: 'mt-8',   // 32px - --spacing-8
};

export function AppShellSection({
  children,
  className,
  spacing = 'md',
}: AppShellSectionProps) {
  return (
    <section className={cn(spacingClasses[spacing], className)}>
      {children}
    </section>
  );
}

export default AppShell;
