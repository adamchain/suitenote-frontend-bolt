import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useFormSchemasWithCounts,
  useDeleteFormSchema,
  usePublishFormSchema,
  type FormSchemaWithSubmissionCount,
  type FormCategory,
} from '../../services/forms.api';
import { Card, CardContent } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { FilterBar } from '../../components/ui/FilterBar';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderAction } from '../../components/page-sections';
import { toast } from '../../stores/notificationStore';
import { formatDate } from '../../lib/utils';
import {
  ChartBar,
  Copy,
  FileText,
  Globe,
  PencilSimple,
  Plus,
  Trash,
  Users,
  ListChecks,
  Eye,
} from '@phosphor-icons/react';
import { cn } from '../../lib/utils';

// Form Analytics Stats - Unique to Forms
function FormAnalyticsStats({
  forms,
}: {
  forms: FormSchemaWithSubmissionCount[];
}) {
  const totalForms = forms.length;
  const publishedForms = forms.filter((f) => f.isPublished).length;
  const totalSubmissions = forms.reduce((acc, f) => acc + (f.submissionCount || 0), 0);
  const totalFields = forms.reduce((acc, f) => acc + f.fields.length, 0);

  // Find the most popular form
  const mostPopular = forms.reduce((max, f) =>
    (f.submissionCount || 0) > (max?.submissionCount || 0) ? f : max,
    forms[0]
  );

  return (
    <div className="mb-4 grid grid-cols-2 md:grid-cols-4 gap-3">
      <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
        <div className="p-2.5 rounded-lg bg-blue-500/10">
          <FileText className="h-5 w-5 text-blue-500" weight="duotone" />
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{totalForms}</p>
          <p className="text-xs text-muted-foreground">Total Forms</p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
        <div className="p-2.5 rounded-lg bg-green-500/10">
          <Globe className="h-5 w-5 text-green-500" weight="duotone" />
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{publishedForms}</p>
          <p className="text-xs text-muted-foreground">Published</p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
        <div className="p-2.5 rounded-lg bg-purple-500/10">
          <Users className="h-5 w-5 text-purple-500" weight="duotone" />
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{totalSubmissions}</p>
          <p className="text-xs text-muted-foreground">Submissions</p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
        <div className="p-2.5 rounded-lg bg-amber-500/10">
          <Eye className="h-5 w-5 text-amber-500" weight="duotone" />
        </div>
        <div className="min-w-0">
          <p className="text-sm font-bold text-foreground truncate">
            {mostPopular?.name || 'N/A'}
          </p>
          <p className="text-xs text-muted-foreground">
            Most Active ({mostPopular?.submissionCount || 0})
          </p>
        </div>
      </div>
    </div>
  );
}

// Default icon/color for user-created form types
const getFormTypeConfig = (category: string) => {
  // Generate consistent colors based on category name hash
  const colors = [
    { color: 'text-emerald-400', bgColor: 'bg-emerald-500/10' },
    { color: 'text-amber-400', bgColor: 'bg-amber-500/10' },
    { color: 'text-purple-400', bgColor: 'bg-purple-500/10' },
    { color: 'text-rose-400', bgColor: 'bg-rose-500/10' },
    { color: 'text-blue-400', bgColor: 'bg-blue-500/10' },
    { color: 'text-cyan-400', bgColor: 'bg-cyan-500/10' },
    { color: 'text-orange-400', bgColor: 'bg-orange-500/10' },
    { color: 'text-pink-400', bgColor: 'bg-pink-500/10' },
  ];

  // Simple hash for consistent color assignment
  let hash = 0;
  for (let i = 0; i < category.length; i++) {
    hash = category.charCodeAt(i) + ((hash << 5) - hash);
  }
  const colorIndex = Math.abs(hash) % colors.length;

  return {
    label: category.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
    icon: FileText,
    ...colors[colorIndex],
  };
};

export default function FormsListPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('');
  const [deleteFormId, setDeleteFormId] = useState<string | null>(null);

  const { data: forms, isLoading } = useFormSchemasWithCounts({
    category: (categoryFilter || undefined) as FormCategory | undefined,
  });

  // Get unique categories from forms for filter dropdown
  const uniqueCategories = Array.from(new Set(forms?.map(f => f.category) || [])).sort();

  const deleteFormMutation = useDeleteFormSchema();
  const publishFormMutation = usePublishFormSchema();

  const filteredForms = forms?.filter((form) => {
    if (!search) return true;
    const searchLower = search.toLowerCase();
    return (
      form.name.toLowerCase().includes(searchLower) ||
      form.description?.toLowerCase().includes(searchLower)
    );
  });

  const handleDelete = async () => {
    if (!deleteFormId) return;
    try {
      await deleteFormMutation.mutateAsync(deleteFormId);
      toast.success('Form deleted successfully');
      setDeleteFormId(null);
    } catch {
      toast.error('Failed to delete form');
    }
  };

  const handlePublish = async (formId: string) => {
    try {
      await publishFormMutation.mutateAsync(formId);
      toast.success('Form published successfully');
    } catch {
      toast.error('Failed to publish form');
    }
  };

  const copyPublicUrl = (form: FormSchemaWithSubmissionCount) => {
    const baseUrl = window.location.origin;
    const url = `${baseUrl}/forms/public/${form.organizationId}/${form._id}`;
    navigator.clipboard.writeText(url);
    toast.success('Public URL copied to clipboard');
  };

  return (
    <ModulePage
      title="Forms"
      subtitle={forms ? `${forms.length} forms` : undefined}
      toolbar={
        <FilterBar>
          <FilterBar.Search
            value={search}
            onChange={setSearch}
            placeholder="Search forms..."
          />
          {uniqueCategories.length > 1 && (
            <FilterBar.Select
              value={categoryFilter}
              onChange={setCategoryFilter}
              options={[
                { value: '', label: 'All Types' },
                ...uniqueCategories.map(cat => ({
                  value: cat,
                  label: getFormTypeConfig(cat).label,
                })),
              ]}
            />
          )}
        </FilterBar>
      }
      actions={
        <PageHeaderAction onClick={() => navigate('/forms/new')} icon={Plus}>
          Create Form
        </PageHeaderAction>
      }
    >
        {/* Form Analytics Stats - Unique to Forms */}
        {forms && forms.length > 0 && <FormAnalyticsStats forms={forms} />}

        {/* Forms Grid */}
        {isLoading ? (
          <div className="flex items-center justify-center h-32">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-primary" />
          </div>
        ) : !filteredForms || filteredForms.length === 0 ? (
          <Card>
            <CardContent className="py-12">
              <div className="text-center">
                <FileText className="h-12 w-12 text-muted-foreground mx-auto mb-3" />
                <h3 className="text-lg font-semibold text-foreground mb-1">No forms yet</h3>
                <p className="text-sm text-muted-foreground mb-4">
                  {search || categoryFilter
                    ? 'Try adjusting your filters'
                    : 'Create custom forms to collect data from users'}
                </p>
                {!search && !categoryFilter && (
                  <Button
                    onClick={() => navigate('/forms/new')}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    Create Your First Form
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredForms.map((form) => (
              <FormCard
                key={form._id}
                form={form}
                onEdit={() => navigate(`/forms/${form._id}/edit`)}
                onViewSubmissions={() => navigate(`/forms/${form._id}/submissions`)}
                onPublish={() => handlePublish(form._id)}
                onCopyUrl={() => copyPublicUrl(form)}
                onDelete={() => setDeleteFormId(form._id)}
              />
            ))}
          </div>
        )}

        {/* Delete Confirmation */}
        <ConfirmDialog
          isOpen={!!deleteFormId}
          onClose={() => setDeleteFormId(null)}
          onConfirm={handleDelete}
          title="Delete Form"
          message="Are you sure you want to delete this form? All submissions will also be deleted. This action cannot be undone."
          confirmText="Delete"
          variant="danger"
          isLoading={deleteFormMutation.isPending}
        />
    </ModulePage>
  );
}

interface FormCardProps {
  form: FormSchemaWithSubmissionCount;
  onEdit: () => void;
  onViewSubmissions: () => void;
  onPublish: () => void;
  onCopyUrl: () => void;
  onDelete: () => void;
}

function FormCard({
  form,
  onEdit,
  onViewSubmissions,
  onPublish,
  onCopyUrl,
  onDelete,
}: FormCardProps) {
  const categoryInfo = getFormTypeConfig(form.category);

  return (
    <Card className="group hover:border-primary/50 transition-colors">
      <CardContent className="p-4">
        <div className="flex items-start justify-between mb-2">
          <div className="flex-1 min-w-0">
            <h4 className="font-semibold text-foreground truncate">{form.name}</h4>
            {form.description && (
              <p className="text-sm text-muted-foreground line-clamp-2 mt-1">{form.description}</p>
            )}
          </div>
          <div className="flex items-center gap-1 ml-2">
            {form.isPublished ? (
              <Globe className="h-4 w-4 text-green-400" />
            ) : (
              <FileText className="h-4 w-4 text-muted-foreground" />
            )}
          </div>
        </div>

        <div className="flex items-center gap-2 text-xs text-muted-foreground mb-3">
          <span className="px-2 py-0.5 bg-muted rounded">{categoryInfo.label}</span>
          <span>•</span>
          <span>{form.fields.length} field{form.fields.length !== 1 ? 's' : ''}</span>
          <span>•</span>
          <span>{form.submissionCount || 0} submission{(form.submissionCount || 0) !== 1 ? 's' : ''}</span>
        </div>

        <div className="flex items-center gap-2">
          <Button
            size="sm"
            onClick={onViewSubmissions}
            leftIcon={<ChartBar className="h-3.5 w-3.5" />}
            className="flex-1"
          >
            View
          </Button>
          <button
            onClick={onEdit}
            className="p-2 hover:bg-accent rounded text-muted-foreground hover:text-foreground"
            title="Edit"
          >
            <PencilSimple className="h-4 w-4" />
          </button>
          {form.isPublished ? (
            <button
              onClick={onCopyUrl}
              className="p-2 hover:bg-accent rounded text-muted-foreground hover:text-foreground"
              title="Copy public URL"
            >
              <Copy className="h-4 w-4" />
            </button>
          ) : (
            <button
              onClick={onPublish}
              className="p-2 hover:bg-accent rounded text-muted-foreground hover:text-foreground"
              title="Publish"
            >
              <Globe className="h-4 w-4" />
            </button>
          )}
          <button
            onClick={onDelete}
            className="p-2 hover:bg-red-500/10 rounded text-muted-foreground hover:text-red-500"
            title="Delete"
          >
            <Trash className="h-4 w-4" />
          </button>
        </div>

        <p className="text-xs text-muted-foreground mt-2">
          Updated {formatDate(form.updatedAt)}
        </p>
      </CardContent>
    </Card>
  );
}
