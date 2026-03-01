import { useState, useMemo } from 'react';
import {
  useTrashItems,
  useTrashCount,
  useTrashCountByType,
  useRestoreFromTrash,
  usePermanentDelete,
  useEmptyTrash,
} from '../../services/trash.api';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderAction, PageHeaderTabs, PageHeaderTab } from '../../components/page-sections';
import { FilterBar } from '../../components/ui/FilterBar';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { EmptyState } from '../../components/ui/EmptyState';
import { Badge } from '../../components/ui/Badge';
import { cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import type { TrashEntityType, TrashItemWithUser } from '@standard/shared';
import {
  Trash,
  ArrowCounterClockwise,
  Warning,
  User,
  CheckSquare,
  File,
  Folder,
  Ticket,
  EnvelopeSimple,
  Briefcase,
  CaretLeft,
  CaretRight,
} from '@phosphor-icons/react';
import { formatDistanceToNow } from 'date-fns';

// Entity type configuration
const ENTITY_TYPE_CONFIG: Record<string, { label: string; icon: React.ElementType; color: string }> = {
  contact: { label: 'Contact', icon: User, color: 'text-blue-500' },
  task: { label: 'Task', icon: CheckSquare, color: 'text-green-500' },
  file: { label: 'File', icon: File, color: 'text-purple-500' },
  document: { label: 'Document', icon: Folder, color: 'text-orange-500' },
  project: { label: 'Project', icon: Briefcase, color: 'text-indigo-500' },
  ticket: { label: 'Ticket', icon: Ticket, color: 'text-pink-500' },
  email: { label: 'Email', icon: EnvelopeSimple, color: 'text-cyan-500' },
  deal: { label: 'Deal', icon: Briefcase, color: 'text-yellow-500' },
};

const PAGE_SIZE = 25;

export default function TrashPage() {
  const [search, setSearch] = useState('');
  const [entityTypeFilter, setEntityTypeFilter] = useState<TrashEntityType | ''>('');
  const [page, setPage] = useState(1);
  const [deleteItemId, setDeleteItemId] = useState<string | null>(null);
  const [restoreItemId, setRestoreItemId] = useState<string | null>(null);
  const [showEmptyConfirm, setShowEmptyConfirm] = useState(false);

  const { data, isLoading } = useTrashItems({
    search: search || undefined,
    entityType: entityTypeFilter || undefined,
    page,
    limit: PAGE_SIZE,
  });
  const { data: countData } = useTrashCount();
  const { data: countByType } = useTrashCountByType();

  const restoreMutation = useRestoreFromTrash();
  const permanentDeleteMutation = usePermanentDelete();
  const emptyTrashMutation = useEmptyTrash();

  const items = data?.data || [];
  const meta = data?.meta;
  const total = meta?.total ?? 0;
  const totalPages = meta?.limit ? Math.ceil(total / meta.limit) : 1;
  const hasPagination = totalPages > 1;
  const totalCount = countData?.count ?? 0;

  // Build filter options from actual data
  const filterOptions = useMemo(() => {
    if (!countByType) return [];
    return Object.entries(countByType)
      .filter(([, count]) => count > 0)
      .map(([type, count]) => ({
        value: type,
        label: `${ENTITY_TYPE_CONFIG[type]?.label || type} (${count})`,
      }));
  }, [countByType]);

  const handleRestore = async () => {
    if (!restoreItemId) return;
    try {
      await restoreMutation.mutateAsync(restoreItemId);
      toast.success('Item restored successfully');
      setRestoreItemId(null);
    } catch {
      toast.error('Failed to restore item');
    }
  };

  const handlePermanentDelete = async () => {
    if (!deleteItemId) return;
    try {
      await permanentDeleteMutation.mutateAsync(deleteItemId);
      toast.success('Item permanently deleted');
      setDeleteItemId(null);
    } catch {
      toast.error('Failed to delete item');
    }
  };

  const handleEmptyTrash = async () => {
    try {
      const result = await emptyTrashMutation.mutateAsync();
      toast.success(`${result.deletedCount} items permanently deleted`);
      setShowEmptyConfirm(false);
    } catch {
      toast.error('Failed to empty trash');
    }
  };

  const getEntityIcon = (entityType: string) => {
    const config = ENTITY_TYPE_CONFIG[entityType];
    if (!config) return File;
    return config.icon;
  };

  const getEntityColor = (entityType: string) => {
    return ENTITY_TYPE_CONFIG[entityType]?.color || 'text-gray-500';
  };

  const getTimeUntilExpiry = (expiresAt: Date) => {
    return formatDistanceToNow(new Date(expiresAt), { addSuffix: true });
  };

  return (
    <ModulePage
      title="Trash"
      subtitle={totalCount > 0 ? `${totalCount} item${totalCount !== 1 ? 's' : ''} in trash` : 'No items in trash'}
      actions={
        totalCount > 0 ? (
          <PageHeaderAction
            icon={Trash}
            onClick={() => setShowEmptyConfirm(true)}
            variant="danger"
          >
            Empty Trash
          </PageHeaderAction>
        ) : null
      }
    >
      {/* Info Banner */}
      <div className="mb-4 flex items-center gap-2 rounded-lg bg-amber-50 dark:bg-amber-950/30 px-4 py-3 text-sm text-amber-700 dark:text-amber-400">
        <Warning weight="fill" className="h-4 w-4 flex-shrink-0" />
        <span>Items in trash will be automatically deleted after 7 days</span>
      </div>

      {/* Filters */}
      {(totalCount > 0 || search || entityTypeFilter) && (
        <FilterBar
          searchValue={search}
          onSearchChange={setSearch}
          searchPlaceholder="Search deleted items..."
          filters={[
            {
              label: 'Type',
              value: entityTypeFilter,
              onChange: (v) => {
                setEntityTypeFilter(v as TrashEntityType | '');
                setPage(1);
              },
              options: [
                { value: '', label: 'All Types' },
                ...filterOptions,
              ],
            },
          ]}
        />
      )}

      {/* Content */}
      {isLoading ? (
        <div className="flex items-center justify-center py-12">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-primary border-t-transparent" />
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Trash}
          title="Trash is empty"
          description={search || entityTypeFilter ? 'No items match your filters' : 'Deleted items will appear here for 7 days before being permanently removed'}
        />
      ) : (
        <>
          {/* Items List */}
          <div className="rounded-lg border border-border bg-card overflow-hidden">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-muted/50">
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Item
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Type
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Deleted By
                  </th>
                  <th className="px-4 py-3 text-left text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Expires
                  </th>
                  <th className="px-4 py-3 text-right text-xs font-medium text-muted-foreground uppercase tracking-wider">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((item) => {
                  const Icon = getEntityIcon(item.entityType);
                  const iconColor = getEntityColor(item.entityType);
                  const deletedByName = typeof item.deletedBy === 'object'
                    ? `${item.deletedBy.firstName} ${item.deletedBy.lastName}`
                    : 'Unknown';

                  return (
                    <tr
                      key={item._id}
                      className="hover:bg-muted/30 transition-colors"
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-3">
                          <div className={cn('p-2 rounded-lg bg-muted', iconColor)}>
                            <Icon weight="duotone" className="h-4 w-4" />
                          </div>
                          <span className="font-medium text-foreground">
                            {item.displayName}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant="secondary">
                          {ENTITY_TYPE_CONFIG[item.entityType]?.label || item.entityType}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {deletedByName}
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {getTimeUntilExpiry(item.expiresAt)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => setRestoreItemId(item._id)}
                            className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                            title="Restore"
                          >
                            <ArrowCounterClockwise className="h-4 w-4" />
                          </button>
                          <button
                            onClick={() => setDeleteItemId(item._id)}
                            className="p-2 rounded-lg hover:bg-red-50 dark:hover:bg-red-950/30 text-muted-foreground hover:text-red-600 dark:hover:text-red-400 transition-colors"
                            title="Delete permanently"
                          >
                            <Trash className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          {hasPagination && (
            <div className="mt-4 flex items-center justify-between">
              <p className="text-sm text-muted-foreground">
                Showing {(page - 1) * PAGE_SIZE + 1} to {Math.min(page * PAGE_SIZE, total)} of {total} items
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage(p => Math.max(1, p - 1))}
                  disabled={page === 1}
                  className="p-2 rounded-lg border border-border hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CaretLeft className="h-4 w-4" />
                </button>
                <span className="text-sm text-muted-foreground">
                  Page {page} of {totalPages}
                </span>
                <button
                  onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  className="p-2 rounded-lg border border-border hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  <CaretRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Restore Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!restoreItemId}
        onClose={() => setRestoreItemId(null)}
        onConfirm={handleRestore}
        title="Restore Item"
        description="Are you sure you want to restore this item? It will be moved back to its original location."
        confirmText="Restore"
        confirmVariant="primary"
        isLoading={restoreMutation.isPending}
      />

      {/* Permanent Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={!!deleteItemId}
        onClose={() => setDeleteItemId(null)}
        onConfirm={handlePermanentDelete}
        title="Permanently Delete"
        description="Are you sure you want to permanently delete this item? This action cannot be undone."
        confirmText="Delete Forever"
        confirmVariant="danger"
        isLoading={permanentDeleteMutation.isPending}
      />

      {/* Empty Trash Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showEmptyConfirm}
        onClose={() => setShowEmptyConfirm(false)}
        onConfirm={handleEmptyTrash}
        title="Empty Trash"
        description={`Are you sure you want to permanently delete all ${totalCount} item${totalCount !== 1 ? 's' : ''} in trash? This action cannot be undone.`}
        confirmText="Empty Trash"
        confirmVariant="danger"
        isLoading={emptyTrashMutation.isPending}
      />
    </ModulePage>
  );
}
