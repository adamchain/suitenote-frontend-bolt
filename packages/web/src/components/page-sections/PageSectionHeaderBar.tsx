import { cn } from '../../lib/utils';

/**
 * Shared header/toolbar bar style — same height as Tickets bar (padding in .page-bar-base).
 * Use for every page's header bar. Padding/height from .page-bar-base in index.css.
 */
export const PAGE_BAR_CLASS =
  'flex items-center justify-between border-b border-border bg-background shrink-0';

/**
 * Page section: Header Bar.
 * Spreadsheets-style compact bar: same look on every page (header and toolbar rows).
 */
export interface PageSectionHeaderBarProps {
  children: React.ReactNode;
  className?: string;
  as?: 'header' | 'div';
}

export function PageSectionHeaderBar({ children, className, as: As = 'div' }: PageSectionHeaderBarProps) {
  return (
    <As
      className={cn('page-bar-base', PAGE_BAR_CLASS, className)}
    >
      {children}
    </As>
  );
}
