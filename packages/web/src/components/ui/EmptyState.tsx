import { cn } from '../../lib/utils';
import { Button } from './Button';
import {
  Calendar,
  CheckSquare,
  FileText,
  FolderOpen,
  MagnifyingGlass,
  Users,
  Envelope,
  ChatCircle,
  CurrencyDollar,
  ChartLineUp,
  type Icon as PhosphorIcon,
} from '@phosphor-icons/react';

/**
 * Phase One Standard Empty State Component
 *
 * Empty States must include:
 * - Icon
 * - Short title
 * - One sentence explanation
 * - Single primary action button
 */

type EmptyStateIcon =
  | 'folder'
  | 'search'
  | 'file'
  | 'users'
  | 'calendar'
  | 'tasks'
  | 'email'
  | 'message'
  | 'money'
  | 'chart';

interface EmptyStateProps {
  /** Icon type or custom Phosphor icon component */
  icon?: EmptyStateIcon | PhosphorIcon;
  /** Short title describing the empty state */
  title: string;
  /** One sentence explanation */
  description?: string;
  /** Single primary action button */
  action?: {
    label: string;
    onClick: () => void;
  };
  className?: string;
}

const iconMap: Record<EmptyStateIcon, PhosphorIcon> = {
  folder: FolderOpen,
  search: MagnifyingGlass,
  file: FileText,
  users: Users,
  calendar: Calendar,
  tasks: CheckSquare,
  email: Envelope,
  message: ChatCircle,
  money: CurrencyDollar,
  chart: ChartLineUp,
};

export function EmptyState({
  icon = 'folder',
  title,
  description,
  action,
  className,
}: EmptyStateProps) {
  // Support both string icon names and custom icon components
  const Icon = typeof icon === 'string' ? iconMap[icon] : icon;

  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center py-16 px-6 text-center',
        className
      )}
    >
      {/* Icon in rounded container - Phase One standard */}
      <div className="p-4 bg-muted rounded-[14px] mb-6">
        <Icon className="h-10 w-10 text-muted-foreground" />
      </div>

      {/* Short title */}
      <h3 className="text-lg font-semibold text-foreground">{title}</h3>

      {/* One sentence explanation */}
      {description && (
        <p className="mt-2 text-sm text-muted-foreground max-w-md">{description}</p>
      )}

      {/* Single primary action button */}
      {action && (
        <Button onClick={action.onClick} className="mt-6">
          {action.label}
        </Button>
      )}
    </div>
  );
}

/**
 * NoResultsState - Standard empty state for search results
 */
export function NoResultsState({
  searchTerm,
  onClear,
}: {
  searchTerm?: string;
  onClear?: () => void;
}) {
  return (
    <EmptyState
      icon="search"
      title="No results found"
      description={
        searchTerm
          ? `No results found for "${searchTerm}". Try adjusting your search or filters.`
          : 'Try adjusting your search or filters.'
      }
      action={onClear ? { label: 'Clear search', onClick: onClear } : undefined}
    />
  );
}

/**
 * NoDataState - Standard empty state when no data exists
 */
export function NoDataState({
  entityName,
  onAdd,
}: {
  entityName: string;
  onAdd?: () => void;
}) {
  return (
    <EmptyState
      icon="folder"
      title={`No ${entityName} yet`}
      description={`Get started by creating your first ${entityName.toLowerCase()}.`}
      action={onAdd ? { label: `Add ${entityName}`, onClick: onAdd } : undefined}
    />
  );
}
