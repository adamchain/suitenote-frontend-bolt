import { cn } from '../../lib/utils';

/**
 * Page section: Page wrapper.
 * Full-height flexbox container for header + content layout.
 * Use as the root for all page views.
 *
 * Standard layout pattern:
 * ```tsx
 * <PageSectionPage>
 *   <PageSectionHeaderBar>...</PageSectionHeaderBar>
 *   <div className="flex flex-1 min-h-0 overflow-hidden">
 *     <PageSectionSideBar>...</PageSectionSideBar>
 *     <PageSectionMain>...</PageSectionMain>
 *   </div>
 * </PageSectionPage>
 * ```
 */
export interface PageSectionPageProps {
  children: React.ReactNode;
  className?: string;
}

export function PageSectionPage({ children, className }: PageSectionPageProps) {
  return (
    <div className={cn('relative w-full max-w-full h-full min-h-0 min-w-0 flex flex-col bg-background overflow-hidden', className)}>
      {children}
    </div>
  );
}
