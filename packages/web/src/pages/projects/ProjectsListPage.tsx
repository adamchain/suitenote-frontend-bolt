import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useProjects,
  useProjectStats,
  useProjectCategories,
  useCreateProjectCategory,
  useUpdateProjectCategory,
  useDeleteProjectCategory,
  type Project,
  type ProjectListParams,
  type ProjectCategory,
} from '../../services/projects.api';
import { EmptyState } from '../../components/ui/EmptyState';
import { FilterBar } from '../../components/ui/FilterBar';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Form';
import {
  CreateProjectModal,
  ProjectCard,
  ProjectStatusBadge,
} from '../../components/projects';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderAction } from '../../components/page-sections';
import { ContentListPanel, ContentCard } from '../../components/ui/ContentListPanel';
import { cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import type { ProjectStatus } from '@standard/shared';
import {
  Plus,
  Warning,
  Calendar,
  CheckCircle,
  Gear,
  Tag,
  Trash,
  PencilSimple,
  X,
  Folders,
  ClockCountdown,
  ListChecks,
  TrendUp,
} from '@phosphor-icons/react';
import { format } from 'date-fns';

// Stats Card Component for project dashboard
function ProjectStatsCard({
  icon: Icon,
  label,
  value,
  subtext,
  color,
}: {
  icon: React.ElementType;
  label: string;
  value: number | string;
  subtext?: string;
  color: string;
}) {
  return (
    <div className="flex items-center gap-3 p-3 rounded-xl bg-card border border-border">
      <div className={cn('p-2.5 rounded-lg', color)}>
        <Icon className="h-5 w-5" weight="duotone" />
      </div>
      <div className="min-w-0">
        <p className="text-2xl font-bold text-foreground tabular-nums">{value}</p>
        <p className="text-xs text-muted-foreground truncate">{label}</p>
        {subtext && <p className="text-[10px] text-muted-foreground/70">{subtext}</p>}
      </div>
    </div>
  );
}

type ViewMode = 'list' | 'grid';

// Color options for categories
const CATEGORY_COLORS = [
  '#ef4444', '#f97316', '#f59e0b', '#eab308',
  '#84cc16', '#22c55e', '#10b981', '#14b8a6',
  '#06b6d4', '#0ea5e9', '#3b82f6', '#6366f1',
  '#8b5cf6', '#a855f7', '#d946ef', '#ec4899',
  '#f43f5e', '#64748b',
];

export default function ProjectsListPage() {
  const navigate = useNavigate();
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    const saved = localStorage.getItem('projects_view_mode');
    return saved === 'grid' ? 'grid' : 'list';
  });
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showSettingsModal, setShowSettingsModal] = useState(false);

  const handleViewModeChange = (mode: ViewMode) => {
    setViewMode(mode);
    localStorage.setItem('projects_view_mode', mode);
  };

  // Parse status filter for API
  const getStatusFilter = (): ProjectStatus[] | undefined => {
    if (!statusFilter) return undefined;
    if (statusFilter === 'active_all') return ['planning', 'active', 'blocked'];
    return [statusFilter as ProjectStatus];
  };

  const listParams: ProjectListParams = {
    status: getStatusFilter(),
    categoryId: categoryFilter || undefined,
    search: search || undefined,
    limit: 100,
    sortBy: 'createdAt',
    sortOrder: 'desc',
  };

  const { data: projectsData, isLoading } = useProjects(listParams);
  const { data: stats } = useProjectStats();
  const { data: categories = [] } = useProjectCategories();

  const projects = projectsData?.projects ?? [];

  const handleProjectClick = (project: Project) => {
    navigate(`/projects/${project._id}`);
  };

  // Build category filter options
  const categoryOptions = [
    { value: '', label: 'All categories' },
    ...categories.filter(c => c.isActive).map(c => ({ value: c._id, label: c.name })),
  ];

  return (
    <ModulePage
      title="Projects"
      subtitle={stats ? `${stats.active + stats.planning} active` : undefined}
      overflowHidden
      toolbarLeft={
        <FilterBar.ViewToggle
          value={viewMode === 'list' ? 'rows' : 'grid'}
          onChange={(v) => handleViewModeChange(v === 'rows' ? 'list' : 'grid')}
          options={['rows', 'grid']}
        />
      }
      toolbar={
        <FilterBar>
          <FilterBar.Search
            value={search}
            onChange={setSearch}
            placeholder="Search projects..."
          />
          <FilterBar.Select
            value={statusFilter}
            onChange={setStatusFilter}
            options={[
              { value: '', label: 'All statuses' },
              { value: 'active_all', label: 'Active (all)' },
              { value: 'planning', label: 'Planning' },
              { value: 'active', label: 'Active' },
              { value: 'blocked', label: 'Blocked' },
              { value: 'completed', label: 'Completed' },
              { value: 'archived', label: 'Archived' },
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
            title="Project Settings"
          >
            <Gear className="h-5 w-5" />
          </button>
          <PageHeaderAction onClick={() => setShowCreateModal(true)} icon={Plus}>
            New Project
          </PageHeaderAction>
        </>
      }
    >
        <div className="h-full overflow-y-auto flex flex-col">
          {/* Stats Dashboard - Unique to Projects */}
          {stats && (
            <div className="mb-4 grid grid-cols-2 md:grid-cols-4 gap-3 shrink-0 px-4 pt-4">
              <ProjectStatsCard
                icon={Folders}
                label="Active Projects"
                value={stats.active + stats.planning}
                subtext={`${stats.planning} planning, ${stats.active} in progress`}
                color="bg-primary/10 text-primary"
              />
              <ProjectStatsCard
                icon={ListChecks}
                label="Total Tasks"
                value={stats.totalTasks || 0}
                subtext={`${stats.completedTasks || 0} completed`}
                color="bg-green-500/10 text-green-500"
              />
              <ProjectStatsCard
                icon={ClockCountdown}
                label="Blocked"
                value={stats.blocked || 0}
                subtext="Require attention"
                color="bg-amber-500/10 text-amber-500"
              />
              <ProjectStatsCard
                icon={TrendUp}
                label="Completed"
                value={stats.completed || 0}
                subtext="All time"
                color="bg-emerald-500/10 text-emerald-500"
              />
            </div>
          )}

          {isLoading ? (
            <div className="flex justify-center py-12">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-border border-t-primary" />
            </div>
          ) : projects.length === 0 ? (
            <EmptyState
              icon="folder"
              title="No projects yet"
              description="Create your first project to start managing work"
              action={{
                label: 'Create Project',
                onClick: () => setShowCreateModal(true),
              }}
            />
          ) : viewMode === 'grid' ? (
            <div className="flex-1 overflow-y-auto">
              <ContentListPanel className="mx-4 mt-4 p-0">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 p-4">
                  {projects.map((project) => (
                    <ProjectCard
                      key={project._id}
                      project={project}
                      onClick={() => handleProjectClick(project)}
                    />
                  ))}
                </div>
              </ContentListPanel>
            </div>
          ) : (
            <div className="flex-1 overflow-y-auto">
            <div className="bg-muted/30 border-b border-border">
              <div className="list-row list-row--grid grid-cols-[1fr_auto_auto_auto_auto_1fr_auto] gap-3 text-[11px] font-semibold text-muted-foreground uppercase tracking-wide">
                <span>Project</span>
                <span className="w-20">Status</span>
                <span className="w-24">Category</span>
                <span className="w-28">Progress</span>
                <span className="w-28">Owner</span>
                <span className="w-24">Client</span>
                <span className="w-24">Target</span>
              </div>
            </div>
                {projects.map((project) => {
                  const contactName = project.contact?.attributes
                    ? `${project.contact.attributes.firstName || ''} ${project.contact.attributes.lastName || ''}`.trim()
                    : null;

                  const isOverdue = project.targetDate && new Date(project.targetDate) < new Date() &&
                    project.status !== 'completed' && project.status !== 'archived';

                  const progressPercent = project.progressPercent || 0;

                  const projectCategory = categories.find(c => c._id === (project as any).categoryId?._id || (project as any).categoryId);

                  return (
                    <div
                      key={project._id}
                      onClick={() => handleProjectClick(project)}
                      className={cn(
                        'list-row list-row--interactive list-row--grid grid-cols-[1fr_auto_auto_auto_auto_1fr_auto] gap-3 cursor-pointer',
                        isOverdue && 'bg-destructive/5'
                      )}
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        {isOverdue && <Warning className="h-4 w-4 text-destructive shrink-0" weight="fill" />}
                        <span className="text-[13px] font-semibold truncate text-foreground">{project.name}</span>
                      </div>
                      <div className="w-20 flex items-center shrink-0">
                        <ProjectStatusBadge status={project.status} />
                      </div>
                      <div className="w-24 shrink-0 truncate">
                        {projectCategory ? (
                          <span
                            className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[11px] font-medium truncate"
                            style={{
                              backgroundColor: `${projectCategory.color}15`,
                              color: projectCategory.color,
                            }}
                          >
                            <Tag className="h-3 w-3 shrink-0" weight="fill" />
                            <span className="truncate">{projectCategory.name}</span>
                          </span>
                        ) : (
                          <span className="text-[13px] text-muted-foreground">-</span>
                        )}
                      </div>
                      <div className="w-28 flex items-center gap-2 shrink-0">
                        <div className="w-16 h-1.5 bg-muted rounded-full overflow-hidden">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              progressPercent === 100 ? 'bg-green-500' : 'bg-primary'
                            )}
                            style={{ width: `${progressPercent}%` }}
                          />
                        </div>
                        <span className="text-[11px] text-muted-foreground w-6">{progressPercent}%</span>
                      </div>
                      <div className="w-28 truncate text-[13px] text-muted-foreground shrink-0">
                        {project.owner ? `${project.owner.firstName} ${project.owner.lastName}` : 'No owner'}
                      </div>
                      <div className="truncate text-[13px] text-muted-foreground min-w-0">
                        {contactName || '-'}
                      </div>
                      <div className="w-24 shrink-0">
                        {project.targetDate ? (
                          <span className={cn(
                            'flex items-center gap-1 text-[12px]',
                            isOverdue ? 'text-destructive' : 'text-muted-foreground'
                          )}>
                            <Calendar className="h-3 w-3 shrink-0" />
                            {format(new Date(project.targetDate), 'MMM d')}
                          </span>
                        ) : (
                          <span className="text-[13px] text-muted-foreground">-</span>
                        )}
                      </div>
                    </div>
                  );
                })}
          </div>
        )}
        </div>

      <CreateProjectModal
        isOpen={showCreateModal}
        onClose={() => setShowCreateModal(false)}
        onSuccess={(project) => {
          navigate(`/projects/${project._id}`);
        }}
      />

      <ProjectSettingsModal
        isOpen={showSettingsModal}
        onClose={() => setShowSettingsModal(false)}
        categories={categories}
      />
    </ModulePage>
  );
}

// Settings Modal Component
function ProjectSettingsModal({
  isOpen,
  onClose,
  categories,
}: {
  isOpen: boolean;
  onClose: () => void;
  categories: ProjectCategory[];
}) {
  const [activeTab, setActiveTab] = useState<'categories'>('categories');
  const [showAddCategory, setShowAddCategory] = useState(false);
  const [editingCategory, setEditingCategory] = useState<ProjectCategory | null>(null);
  const [categoryName, setCategoryName] = useState('');
  const [categoryDescription, setCategoryDescription] = useState('');
  const [categoryColor, setCategoryColor] = useState(CATEGORY_COLORS[0]);

  const createCategory = useCreateProjectCategory();
  const updateCategory = useUpdateProjectCategory();
  const deleteCategory = useDeleteProjectCategory();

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

  const handleEditCategory = (category: ProjectCategory) => {
    setEditingCategory(category);
    setCategoryName(category.name);
    setCategoryDescription(category.description || '');
    setCategoryColor(category.color);
    setShowAddCategory(true);
  };

  const handleDeleteCategory = async (category: ProjectCategory) => {
    if (!confirm(`Delete category "${category.name}"? Projects with this category will have it removed.`)) return;

    try {
      await deleteCategory.mutateAsync(category._id);
      toast.success('Category deleted');
    } catch (error) {
      toast.error('Failed to delete category');
    }
  };

  const handleToggleActive = async (category: ProjectCategory) => {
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
      title="Project Settings"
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
                    Organize projects by category for better filtering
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
                      placeholder="e.g., Internal, Client Work, R&D"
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
                    <p className="text-xs mt-1">Create categories to organize your projects</p>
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
