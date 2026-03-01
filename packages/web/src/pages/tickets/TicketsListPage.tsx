import { useState } from 'react';
import {
  useTickets,
  useTicketKanban,
  useTicketStats,
  useTicketCategories,
  useCreateTicketCategory,
  useUpdateTicketCategory,
  useDeleteTicketCategory,
  type Ticket,
  type TicketListParams,
  type TicketCategory,
} from '../../services/tickets.api';
import { EmptyState } from '../../components/ui/EmptyState';
import { FilterBar } from '../../components/ui/FilterBar';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Form';
import {
  CreateTicketModal,
  TicketDrawer,
  TicketKanbanBoard,
  TicketStatusBadge,
  TicketPriorityBadge,
} from '../../components/tickets';
import { ModulePage } from '../../components/modules/_shared';
import { ContentListPanel } from '../../components/ui/ContentListPanel';
import { PageHeaderAction } from '../../components/page-sections';
import { cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import type { TicketStatus, TicketPriority } from '@standard/shared';
import {
  Plus,
  Warning,
  User,
  Gear,
  Tag,
  Trash,
  PencilSimple,
  X,
  Fire,
  ArrowUp,
  Minus,
  ArrowDown,
  Clock,
  CheckCircle,
  Hourglass,
} from '@phosphor-icons/react';
import { formatDistanceToNow } from 'date-fns';

type ViewMode = 'list' | 'kanban';

// Priority Queue Stats - Unique to Tickets
function PriorityQueueStats({
  stats,
}: {
  stats: {
    urgent?: number;
    high?: number;
    normal?: number;
    low?: number;
    open?: number;
    inProgress?: number;
    waiting?: number;
    resolved?: number;
  };
}) {
  const urgentCount = stats.urgent || 0;
  const highCount = stats.high || 0;
  const normalCount = stats.normal || 0;
  const lowCount = stats.low || 0;
  const total = urgentCount + highCount + normalCount + lowCount;

  const priorityItems = [
    { label: 'Urgent', count: urgentCount, icon: Fire, color: 'text-red-500', bg: 'bg-red-500' },
    { label: 'High', count: highCount, icon: ArrowUp, color: 'text-orange-500', bg: 'bg-orange-500' },
    { label: 'Normal', count: normalCount, icon: Minus, color: 'text-blue-500', bg: 'bg-blue-500' },
    { label: 'Low', count: lowCount, icon: ArrowDown, color: 'text-slate-400', bg: 'bg-slate-400' },
  ];

  return (
    <div className="mb-4 p-4 rounded-xl bg-card border border-border">
      <div className="flex flex-col md:flex-row md:items-center gap-4">
        {/* Priority Queue Visual */}
        <div className="flex-1">
          <div className="flex items-center gap-2 mb-2">
            <h3 className="text-sm font-semibold text-foreground">Priority Queue</h3>
            <span className="text-xs text-muted-foreground">({total} open)</span>
          </div>
          <div className="flex h-3 rounded-full overflow-hidden bg-muted">
            {priorityItems.map((item) => (
              item.count > 0 && (
                <div
                  key={item.label}
                  className={cn('h-full transition-all', item.bg)}
                  style={{ width: `${(item.count / total) * 100}%` }}
                  title={`${item.label}: ${item.count}`}
                />
              )
            ))}
          </div>
          <div className="flex items-center gap-4 mt-2">
            {priorityItems.map((item) => (
              <div key={item.label} className="flex items-center gap-1.5">
                <item.icon className={cn('h-3.5 w-3.5', item.color)} weight="bold" />
                <span className="text-xs text-muted-foreground">{item.count}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Status Summary */}
        <div className="flex items-center gap-3 md:gap-4 md:border-l md:border-border md:pl-4">
          <div className="flex items-center gap-1.5">
            <Clock className="h-4 w-4 text-amber-500" />
            <div className="text-center">
              <p className="text-lg font-bold text-foreground tabular-nums">{stats.open || 0}</p>
              <p className="text-[10px] text-muted-foreground">Open</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <Hourglass className="h-4 w-4 text-blue-500" />
            <div className="text-center">
              <p className="text-lg font-bold text-foreground tabular-nums">{stats.inProgress || 0}</p>
              <p className="text-[10px] text-muted-foreground">In Progress</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <CheckCircle className="h-4 w-4 text-green-500" />
            <div className="text-center">
              <p className="text-lg font-bold text-foreground tabular-nums">{stats.resolved || 0}</p>
              <p className="text-[10px] text-muted-foreground">Resolved</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

// Color options for categories
const CATEGORY_COLORS = [
  '#ef4444', '#f97316', '#f59e0b', '#eab308',
  '#84cc16', '#22c55e', '#10b981', '#14b8a6',
  '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1',
  '#8b5cf6', '#a855f7', '#d946ef', '#ec4899',
  '#f43f5e', '#64748b',
];

export default function TicketsListPage() {
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const saved = localStorage.getItem('tickets_view_mode');
    return saved === 'kanban' ? 'kanban' : 'list';
  });
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<TicketPriority | ''>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(null);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode);
    localStorage.setItem('tickets_view_mode', mode);
  };

  // Parse status filter for API
  const getStatusFilter = (): TicketStatus[] | undefined => {
    if (!statusFilter) return undefined;
    if (statusFilter === 'active') return ['open', 'in_progress', 'waiting'];
    return [statusFilter as TicketStatus];
  };

  const listParams: TicketListParams = {
    status: getStatusFilter(),
    priority: priorityFilter || undefined,
    categoryId: categoryFilter || undefined,
    search: search || undefined,
    limit: 100,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  };

  const { data: ticketsData, isLoading: isLoadingList } = useTickets(listParams);
  const { data: kanbanData, isLoading: isLoadingKanban } = useTicketKanban();
  const { data: stats } = useTicketStats();
  const { data: categories = [] } = useTicketCategories();

  const tickets = ticketsData?.tickets ?? [];
  const isLoading = viewMode === 'kanban' ? isLoadingKanban : isLoadingList;

  const handleTicketClick = (ticket: Ticket) => {
    setSelectedTicketId(ticket._id);
  };

  // Build category filter options
  const categoryOptions = [
    { value: '', label: 'All categories' },
    ...categories.filter(c => c.isActive).map(c => ({ value: c._id, label: c.name })),
  ];

  return (
    <ModulePage
      title="Tickets"
      subtitle={stats ? `${stats.open + stats.inProgress} active` : undefined}
      overflowHidden
      toolbarLeft={
        <FilterBar.ViewToggle
          value={viewMode === 'list' ? 'rows' : 'grid'}
          onChange={(v) => handleViewModeChange(v === 'rows' ? 'list' : 'kanban')}
          options={['rows', 'grid']}
        />
      }
      toolbar={
        <FilterBar>
          <FilterBar.Search
            value={search}
            onChange={setSearch}
            placeholder="Search tickets..."
          />
          <FilterBar.Select
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'active', label: 'Active' },
              { value: 'open', label: 'Open' },
              { value: 'in_progress', label: 'In Progress' },
              { value: 'waiting', label: 'Waiting' },
              { value: 'resolved', label: 'Resolved' },
              { value: 'closed', label: 'Closed' },
            ]}
          />
          <FilterBar.Select
            value={priorityFilter}
            onChange={(v) => setPriorityFilter(v as TicketPriority | '')}
            options={[
              { value: '', label: 'All priorities' },
              { value: 'urgent', label: 'Urgent' },
              { value: 'high', label: 'High' },
              { value: 'normal', label: 'Normal' },
              { value: 'low', label: 'Low' },
            ]}
          />
          {categories.length > 0 && (
            <FilterBar.Select
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={categoryOptions}
            />
          )}
        </FilterBar>
      }
      actions={
        <>
          <button
            onClick={() => setShowSettingsModal(true)}
            className="p-2 rounded-lg hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
            title="Ticket Settings"
          >
            <Gear className="h-5 w-5" />
          </button>
          <PageHeaderAction onClick={() => setShowCreateModal(true)} icon={Plus}>
            New Ticket
          </PageHeaderAction>
        </>
      }
    >
        <div className="h-full overflow-y-auto flex flex-col">
          {/* Priority Queue Stats - Unique to Tickets */}
          {stats && viewMode === 'list' && (
            <div className="shrink-0 px-4 pt-4">
              <PriorityQueueStats stats={stats} />
            </div>
          )}

          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
            </div>
          ) : viewMode === 'kanban' && kanbanData ? (
            <div className="flex-1 p-4 overflow-x-auto">
              <TicketKanbanBoard
                board={kanbanData}
                onTicketClick={handleTicketClick}
                onCreateTicket={() => setShowCreateModal(true)}
                selectedTicketId={selectedTicketId || undefined}
              />
            </div>
          ) : tickets.length === 0 ? (
            <EmptyState
              icon="tasks"
              title="No tickets yet"
              description="Create your first ticket to start tracking support requests"
              action={{
                label: 'Create Ticket',
                onClick: () => setShowCreateModal(true),
              }}
            />
          ) : (
            <ContentListPanel className="flex-1 mx-4 mt-4 overflow-hidden">
            <table className="w-full">
              <thead className="bg-muted/50 sticky top-0">
                <tr>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Ticket</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Status</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Priority</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Category</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Requester</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Assignee</th>
                  <th className="text-left px-4 py-2 text-xs font-medium text-muted-foreground">Created</th>
                </tr>
              </thead>
              <tbody>
                {tickets.map((ticket) => {
                  const requesterName = ticket.contact?.attributes
                    ? `${ticket.contact.attributes.firstName || ''} ${ticket.contact.attributes.lastName || ''}`.trim()
                    : ticket.requesterName || ticket.requesterEmail || 'Unknown';

                  const isOverdue = ticket.slaDueAt && new Date(ticket.slaDueAt) < new Date() &&
                    ticket.status !== 'resolved' && ticket.status !== 'closed';

                  // Find category for this ticket
                  const ticketCategory = categories.find(c => c._id === (ticket as any).categoryId?._id || (ticket as any).categoryId);

                  return (
                    <tr
                      key={ticket._id}
                      onClick={() => handleTicketClick(ticket)}
                      className={cn(
                        'border-b cursor-pointer hover:bg-muted/50 transition-colors',
                        selectedTicketId === ticket._id && 'bg-primary/5',
                        isOverdue && 'bg-destructive/5'
                      )}
                    >
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          {isOverdue && <Warning className="h-4 w-4 text-destructive" weight="fill" />}
                          <div>
                            <span className="text-xs font-mono text-muted-foreground">{ticket.ticketNumber}</span>
                            <p className="font-medium text-sm line-clamp-1">{ticket.subject}</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <TicketStatusBadge status={ticket.status} />
                      </td>
                      <td className="px-4 py-3">
                        <TicketPriorityBadge priority={ticket.priority} />
                      </td>
                      <td className="px-4 py-3">
                        {ticketCategory ? (
                          <span
                            className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-xs font-medium"
                            style={{
                              backgroundColor: `${ticketCategory.color}15`,
                              color: ticketCategory.color,
                            }}
                          >
                            <Tag className="h-3 w-3" weight="fill" />
                            {ticketCategory.name}
                          </span>
                        ) : (
                          <span className="text-sm text-muted-foreground">-</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {requesterName}
                      </td>
                      <td className="px-4 py-3">
                        {ticket.assignedToUser ? (
                          <div className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium text-primary">
                              {ticket.assignedToUser.firstName?.[0]}{ticket.assignedToUser.lastName?.[0]}
                            </div>
                            <span className="text-sm">
                              {ticket.assignedToUser.firstName} {ticket.assignedToUser.lastName}
                            </span>
                          </div>
                        ) : (
                          <span className="text-sm text-muted-foreground">Unassigned</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-muted-foreground">
                        {formatDistanceToNow(new Date(ticket.createdAt), { addSuffix: true })}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </ContentListPanel>
          )}
        </div>

      <CreateTicketModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={(ticket) => {
          setSelectedTicketId(ticket._id);
        }}
      />

      {/* Detail Drawer */}
      <TicketDrawer
        ticketId={selectedTicketId}
        onClose={() => setSelectedTicketId(null)}
      />

      <TicketSettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        categories={categories}
      />
    </ModulePage>
  );
}

// Settings Modal Component
function TicketSettingsModal({
  isOpen,
  onClose,
  categories,
}: {
  isOpen: boolean;
  onClose: () => void;
  categories: TicketCategory[];
}) {
  const [activeTab, setActiveTab] = useState<'categories'>('categories');
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [editingCategory, setEditingCategory] = useState<TicketCategory | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [categoryDescription, setCategoryDescription] = useState('');
  const [categoryColor, setCategoryColor] = useState(CATEGORY_COLORS[0]);

  const createCategory = useCreateTicketCategory();
  const updateCategory = useUpdateTicketCategory();
  const deleteCategory = useDeleteTicketCategory();

  const resetForm = () => {
    setCategoryName('');
    setCategoryDescription('');
    setCategoryColor(CATEGORY_COLORS[0]);
    setShowAddCategory(false);
    setEditingCategory(null);
  };

  const handleSaveCategory = async () => {
    if (!categoryName.trim()) return;

    try {
      if (editingCategory) {
        await updateCategory.mutateAsync({
          _id: editingCategory._id,
          name: categoryName.trim(),
          description: categoryDescription.trim() || undefined,
          color: categoryColor,
        });
        toast.success('Category updated');
      } else {
        await createCategory.mutateAsync({
          name: categoryName.trim(),
          description: categoryDescription.trim() || undefined,
          color: categoryColor,
        });
        toast.success('Category created');
      }
      resetForm();
    } catch (error) {
      toast.error(editingCategory ? 'Failed to update category' : 'Failed to create category');
    }
  };

  const handleEditCategory = (category: TicketCategory) => {
    setEditingCategory(category);
    setCategoryName(category.name);
    setCategoryDescription(category.description || '');
    setCategoryColor(category.color);
    setShowAddCategory(true);
  };

  const handleDeleteCategory = async (category: TicketCategory) => {
    if (!confirm(`Delete category "${category.name}"? Tickets with this category will have it removed.`)) return;

    try {
      await deleteCategory.mutateAsync(category._id);
      toast.success('Category deleted');
    } catch (error) {
      toast.error('Failed to delete category');
    }
  };

  const handleToggleActive = async (category: TicketCategory) => {
    try {
      await updateCategory.mutateAsync({
        _id: category._id,
        isActive: !category.isActive,
      });
      toast.success(category.isActive ? 'Category disabled' : 'Category enabled');
    } catch (error) {
      toast.error('Failed to update category');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Ticket Settings"
      size="lg"
    >
      <div className="flex gap-6">
        {/* Sidebar */}
        <div className="w-40 flex-shrink-0">
          <nav className="space-y-1">
            <button
              onClick={() => setActiveTab('categories')}
              className={cn(
                'w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-medium transition-colors',
                activeTab === 'categories'
                  ? 'bg-primary/10 text-primary'
                  : 'text-muted-foreground hover:bg-muted hover:text-foreground'
              )}
            >
              <Tag className="h-4 w-4" />
              Categories
            </button>
          </nav>
        </div>

        {/* Content */}
        <div className="flex-1 min-w-0">
          {activeTab === 'categories' && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <div>
                  <h3 className="text-sm font-semibold text-foreground">Categories</h3>
                  <p className="text-xs text-muted-foreground mt-0.5">
                    Organize tickets by category for better filtering
                  </p>
                </div>
                {!showAddCategory && (
                  <Button
                    size="sm"
                    onClick={() => setShowAddCategory(true)}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    Add Category
                  </Button>
                )}
              </div>

              {/* Add/Edit Category Form */}
              {showAddCategory && (
                <div className="mb-4 p-4 bg-muted/50 rounded-lg border border-border">
                  <div className="flex items-center justify-between mb-3">
                    <h4 className="text-sm font-medium text-foreground">
                      {editingCategory ? 'Edit Category' : 'New Category'}
                    </h4>
                    <button
                      onClick={resetForm}
                      className="p-1 hover:bg-muted rounded text-muted-foreground"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                  <div className="space-y-3">
                    <Input
                      label="Name"
                      value={categoryName}
                      onChange={(e) => setCategoryName(e.target.value)}
                      placeholder="e.g., Bug Report, Feature Request"
                    />
                    <Input
                      label="Description"
                      value={categoryDescription}
                      onChange={(e) => setCategoryDescription(e.target.value)}
                      placeholder="Optional description"
                    />
                    <div>
                      <label className="block text-sm font-medium text-foreground mb-2">
                        Color
                      </label>
                      <div className="flex flex-wrap gap-2">
                        {CATEGORY_COLORS.map((color) => (
                          <button
                            key={color}
                            onClick={() => setCategoryColor(color)}
                            className={cn(
                              'w-7 h-7 rounded-lg border-2 transition-all',
                              categoryColor === color
                                ? 'border-foreground scale-110'
                                : 'border-transparent hover:scale-105'
                            )}
                            style={{ backgroundColor: color }}
                          />
                        ))}
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-2">
                      <Button variant="outline" size="sm" onClick={resetForm}>
                        Cancel
                      </Button>
                      <Button
                        size="sm"
                        onClick={handleSaveCategory}
                        isLoading={createCategory.isPending || updateCategory.isPending}
                        disabled={!categoryName.trim()}
                      >
                        {editingCategory ? 'Save Changes' : 'Create Category'}
                      </Button>
                    </div>
                  </div>
                </div>
              )}

              {/* Categories List */}
              <div className="space-y-2">
                {categories.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Tag className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No categories yet</p>
                    <p className="text-xs mt-1">Create categories to organize your tickets</p>
                  </div>
                ) : (
                  categories.map((category) => (
                    <div
                      key={category._id}
                      className={cn(
                        'flex items-center justify-between p-3 rounded-lg border transition-colors',
                        category.isActive
                          ? 'border-border bg-background'
                          : 'border-border/50 bg-muted/30 opacity-60'
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div
                          className="w-4 h-4 rounded-full flex-shrink-0"
                          style={{ backgroundColor: category.color }}
                        />
                        <div>
                          <p className="text-sm font-medium text-foreground">{category.name}</p>
                          {category.description && (
                            <p className="text-xs text-muted-foreground">{category.description}</p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => handleToggleActive(category)}
                          className={cn(
                            'px-2 py-1 rounded text-xs font-medium transition-colors',
                            category.isActive
                              ? 'text-green-600 hover:bg-green-500/10'
                              : 'text-muted-foreground hover:bg-muted'
                          )}
                        >
                          {category.isActive ? 'Active' : 'Disabled'}
                        </button>
                        <button
                          onClick={() => handleEditCategory(category)}
                          className="p-1.5 hover:bg-muted rounded text-muted-foreground hover:text-foreground transition-colors"
                          title="Edit"
                        >
                          <PencilSimple className="h-4 w-4" />
                        </button>
                        <button
                          onClick={() => handleDeleteCategory(category)}
                          className="p-1.5 hover:bg-destructive/10 rounded text-muted-foreground hover:text-destructive transition-colors"
                          title="Delete"
                        >
                          <Trash className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
