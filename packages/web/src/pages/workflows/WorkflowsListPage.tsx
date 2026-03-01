import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Button } from '../../components/ui/Button';
import { StartWorkflowModal, WorkflowTemplateModal, WorkflowStatusBadge } from '../../components/workflows';
import {
  useWorkflowInstances,
  useWorkflowTemplates,
  useCancelWorkflow,
  useActivateWorkflowTemplate,
  useArchiveWorkflowTemplate,
  useDuplicateWorkflowTemplate,
  useDeleteWorkflowTemplate,
  type WorkflowInstanceListParams,
} from '../../services/workflows.api';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { FilterBar } from '../../components/ui/FilterBar';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderTabs, PageHeaderTab, PageHeaderAction } from '../../components/page-sections';
import { cn, formatRelativeTime } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import type { WorkflowInstance, WorkflowInstanceStatus, WorkflowTemplate } from '@standard/shared';
import {
  Calendar,
  ClockCountdown,
  Copy,
  Eye,
  GitBranch,
  Hourglass,
  Lightning,
  Pause,
  Pencil,
  Play,
  Plus,
  Trash,
  XCircle,
  CheckCircle,
  Pulse,
  ArrowsClockwise,
} from '@phosphor-icons/react';

type MainTab = 'templates' | 'instances';

// Automation Activity Stats - Unique to Workflows
function AutomationActivityStats({
  templates,
  instances,
}: {
  templates: WorkflowTemplate[];
  instances: WorkflowInstance[];
}) {
  const activeTemplates = templates.filter((t) => t.isActive).length;
  const runningInstances = instances.filter((i) => i.status === 'active').length;
  const completedToday = instances.filter((i) => {
    if (i.status !== 'completed') return false;
    const completed = new Date(i.completedAt || i.updatedAt);
    const today = new Date();
    return completed.toDateString() === today.toDateString();
  }).length;
  const failedRecent = instances.filter((i) => i.status === 'failed').length;

  return (
    <div className="mb-4 grid grid-cols-2 md:grid-cols-4 gap-3">
      <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
        <div className="p-2.5 rounded-lg bg-emerald-500/10">
          <Lightning className="h-5 w-5 text-emerald-500" weight="duotone" />
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{activeTemplates}</p>
          <p className="text-xs text-muted-foreground">Active Automations</p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
        <div className="p-2.5 rounded-lg bg-blue-500/10">
          <Pulse className="h-5 w-5 text-blue-500" weight="duotone" />
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{runningInstances}</p>
          <p className="text-xs text-muted-foreground">Currently Running</p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
        <div className="p-2.5 rounded-lg bg-green-500/10">
          <CheckCircle className="h-5 w-5 text-green-500" weight="duotone" />
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{completedToday}</p>
          <p className="text-xs text-muted-foreground">Completed Today</p>
        </div>
      </div>

      <div className="p-4 rounded-xl bg-card border border-border flex items-center gap-3">
        <div className={cn('p-2.5 rounded-lg', failedRecent > 0 ? 'bg-red-500/10' : 'bg-muted')}>
          <XCircle className={cn('h-5 w-5', failedRecent > 0 ? 'text-red-500' : 'text-muted-foreground')} weight="duotone" />
        </div>
        <div>
          <p className="text-2xl font-bold text-foreground tabular-nums">{failedRecent}</p>
          <p className="text-xs text-muted-foreground">Failed</p>
        </div>
      </div>
    </div>
  );
}

export default function WorkflowsListPage() {
  const navigate = useNavigate();
  const [activeTab, setActiveTab] = useState<MainTab>('templates');
  const [statusFilter, setStatusFilter] = useState<WorkflowInstanceStatus | ''>('');
  const [templateStatusFilter, setTemplateStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [templateSearch, setTemplateSearch] = useState('');
  const [instanceSearch, setInstanceSearch] = useState('');
  const [isStartModalOpen, setIsStartModalOpen] = useState(false);
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<WorkflowTemplate | null>(null);
  const [templateToArchive, setTemplateToArchive] = useState<WorkflowTemplate | null>(null);
  const [templateToDelete, setTemplateToDelete] = useState<WorkflowTemplate | null>(null);

  const instanceParams: WorkflowInstanceListParams = {
    status: statusFilter || undefined,
  };

  const { data: instancesData, isLoading: isLoadingInstances } = useWorkflowInstances(instanceParams);
  const { data: templatesData, isLoading: isLoadingTemplates } = useWorkflowTemplates({
    isActive: templateStatusFilter === 'all' ? undefined : templateStatusFilter === 'active',
    search: templateSearch || undefined,
  });
  const cancelMutation = useCancelWorkflow();
  const activateMutation = useActivateWorkflowTemplate();
  const archiveMutation = useArchiveWorkflowTemplate();
  const duplicateMutation = useDuplicateWorkflowTemplate();
  const deleteMutation = useDeleteWorkflowTemplate();

  const templates = templatesData?.templates || [];
  const instances = instancesData?.instances || [];

  // Filter instances by search
  const filteredInstances = instances.filter((instance) => {
    if (!instanceSearch) return true;
    const search = instanceSearch.toLowerCase();
    return (
      instance.templateName?.toLowerCase().includes(search) ||
      instance.subjectType?.toLowerCase().includes(search)
    );
  });

  const handleCancel = async (instanceId: string) => {
    try {
      await cancelMutation.mutateAsync({ instanceId, reason: 'Cancelled by user' });
      toast.success('Workflow cancelled');
    } catch {
      toast.error('Failed to cancel workflow');
    }
  };

  const handleActivateTemplate = async (templateId: string) => {
    try {
      await activateMutation.mutateAsync(templateId);
      toast.success('Template activated');
    } catch {
      toast.error('Failed to activate template');
    }
  };

  const handleArchiveTemplate = async () => {
    if (!templateToArchive) return;
    try {
      await archiveMutation.mutateAsync(templateToArchive._id);
      toast.success('Template archived');
      setTemplateToArchive(null);
    } catch {
      toast.error('Failed to archive template');
    }
  };

  const handleDuplicateTemplate = async (templateId: string) => {
    try {
      await duplicateMutation.mutateAsync(templateId);
      toast.success('Template duplicated');
    } catch {
      toast.error('Failed to duplicate template');
    }
  };

  const handleDeleteTemplate = async () => {
    if (!templateToDelete) return;
    try {
      await deleteMutation.mutateAsync(templateToDelete._id);
      toast.success('Template deleted');
      setTemplateToDelete(null);
    } catch {
      toast.error('Failed to delete template');
    }
  };

  const mainTabs = [
    { id: 'templates' as MainTab, label: 'Automations', icon: Lightning },
    { id: 'instances' as MainTab, label: 'Activity', icon: ClockCountdown },
  ];

  const statusOptions = [
    { value: '', label: 'All Activity' },
    { value: 'active', label: 'In Progress' },
    { value: 'completed', label: 'Completed' },
    { value: 'paused', label: 'On Hold' },
    { value: 'cancelled', label: 'Cancelled' },
    { value: 'failed', label: 'Failed' },
  ];

  const triggerLabels: Record<string, string> = {
    manual: 'Manual Start',
    scheduled: 'Scheduled',
    contact_created: 'New Contact',
    contact_updated: 'Contact Updated',
    contact_state_change: 'State Change',
    lead_created: 'New Lead',
    deal_stage_change: 'Deal Stage Change',
    deal_won: 'Deal Won',
    deal_lost: 'Deal Lost',
    task_created: 'Task Created',
    task_completed: 'Task Completed',
    task_overdue: 'Task Overdue',
    invoice_created: 'Invoice Created',
    invoice_paid: 'Invoice Paid',
    invoice_overdue: 'Invoice Overdue',
    form_submitted: 'Form Submitted',
    intake_completed: 'Intake Completed',
    document_uploaded: 'Document Uploaded',
    document_signed: 'Document Signed',
    event_created: 'Event Created',
    event_completed: 'Event Completed',
    meeting_created: 'Meeting Created',
    meeting_completed: 'Meeting Completed',
    webhook: 'Webhook',
    custom_field_change: 'Field Changed',
  };

  return (
    <ModulePage
      title="Workflows"
      subtitle={`${templates.length} templates`}
      tabs={
        <PageHeaderTabs>
          {mainTabs.map((tab) => (
            <PageHeaderTab key={tab.id} active={activeTab === tab.id} onClick={() => setActiveTab(tab.id)} icon={tab.icon}>
              {tab.label}
            </PageHeaderTab>
          ))}
        </PageHeaderTabs>
      }
      toolbar={
        <FilterBar>
          <FilterBar.Search
            value={activeTab === 'templates' ? templateSearch : instanceSearch}
            onChange={activeTab === 'templates' ? setTemplateSearch : setInstanceSearch}
            placeholder={activeTab === 'templates' ? 'Search automations...' : 'Search activity...'}
          />
          {activeTab === 'templates' ? (
            <FilterBar.Select
              value={templateStatusFilter}
              onChange={(v) => setTemplateStatusFilter(v as 'all' | 'active' | 'inactive')}
              options={[
                { value: 'all', label: 'All' },
                { value: 'active', label: 'Active' },
                { value: 'inactive', label: 'Inactive' },
              ]}
            />
          ) : (
            <FilterBar.Select
              value={statusFilter}
              onChange={(v) => setStatusFilter(v as WorkflowInstanceStatus | '')}
              options={statusOptions}
            />
          )}
        </FilterBar>
      }
      actions={
        activeTab === 'templates' ? (
          <PageHeaderAction onClick={() => setIsTemplateModalOpen(true)} icon={Plus}>New</PageHeaderAction>
        ) : (
          <PageHeaderAction onClick={() => setIsStartModalOpen(true)} icon={Play}>Run</PageHeaderAction>
        )
      }
    >
        {/* Automation Activity Stats - Unique to Workflows */}
        {templates.length > 0 && (
          <AutomationActivityStats templates={templates} instances={instances} />
        )}

        {activeTab === 'templates' && (
          <TemplatesTab
            templates={templates}
            isLoading={isLoadingTemplates}
            triggerLabels={triggerLabels}
            onEdit={setEditingTemplate}
            onDuplicate={handleDuplicateTemplate}
            onActivate={handleActivateTemplate}
            onArchive={setTemplateToArchive}
            onDelete={setTemplateToDelete}
            onCreate={() => setIsTemplateModalOpen(true)}
          />
        )}

        {activeTab === 'instances' && (
          <InstancesTab
            instances={filteredInstances}
            isLoading={isLoadingInstances}
            onView={(id) => navigate(`/workflows/instances/${id}`)}
            onCancel={handleCancel}
            onStartNew={() => setIsStartModalOpen(true)}
          />
        )}

      <StartWorkflowModal
        isOpen={isStartModalOpen}
        onClose={() => setIsStartModalOpen(false)}
      />

      <WorkflowTemplateModal
        isOpen={isTemplateModalOpen || !!editingTemplate}
        onClose={() => {
          setIsTemplateModalOpen(false);
          setEditingTemplate(null);
        }}
        existingTemplate={editingTemplate}
      />

      <ConfirmDialog
        isOpen={!!templateToArchive}
        onClose={() => setTemplateToArchive(null)}
        onConfirm={handleArchiveTemplate}
        title="Disable Automation"
        message={`Are you sure you want to disable "${templateToArchive?.name}"? This automation will stop running until you enable it again.`}
        confirmText="Disable"
        variant="danger"
        isLoading={archiveMutation.isPending}
      />

      <ConfirmDialog
        isOpen={!!templateToDelete}
        onClose={() => setTemplateToDelete(null)}
        onConfirm={handleDeleteTemplate}
        title="Delete Automation"
        message={`Are you sure you want to permanently delete "${templateToDelete?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </ModulePage>
  );
}

// ============================================================================
// TEMPLATES TAB
// ============================================================================

function TemplatesTab({
  templates,
  isLoading,
  triggerLabels,
  onEdit,
  onDuplicate,
  onActivate,
  onArchive,
  onDelete,
  onCreate,
}: {
  templates: WorkflowTemplate[];
  isLoading: boolean;
  triggerLabels: Record<string, string>;
  onEdit: (template: WorkflowTemplate) => void;
  onDuplicate: (id: string) => void;
  onActivate: (id: string) => void;
  onArchive: (template: WorkflowTemplate) => void;
  onDelete: (template: WorkflowTemplate) => void;
  onCreate: () => void;
}) {
  return (
    <div className="space-y-4">
      {/* Templates Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-white" />
        </div>
      ) : templates.length === 0 ? (
        <div className="bg-card rounded-lg border border-border">
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Lightning className="h-12 w-12 mb-3" />
            <p className="text-base font-medium text-foreground">No automations yet</p>
            <p className="text-sm text-muted-foreground mb-4">
              Create an automation to run tasks automatically when events occur
            </p>
            <Button size="sm" onClick={onCreate} leftIcon={<Plus className="h-4 w-4" />}>
              New Automation
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((template) => (
            <div
              key={template._id}
              className="bg-card rounded-lg border border-border p-4 hover:border-primary/50 transition-all cursor-pointer group"
              onClick={() => onEdit(template)}
            >
              <div className="flex items-start justify-between mb-3">
                <div className="h-10 w-10 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-center justify-center">
                  <GitBranch className="h-5 w-5 text-blue-400" />
                </div>
                <div className="flex items-center gap-1">
                  <Badge variant={template.isActive ? 'success' : 'secondary'} className="text-xs">
                    {template.isActive ? 'Enabled' : 'Disabled'}
                  </Badge>
                </div>
              </div>

              <h3 className="text-sm font-semibold text-foreground mb-1">{template.name}</h3>
              {template.description && (
                <p className="text-xs text-muted-foreground line-clamp-2 mb-3">{template.description}</p>
              )}

              <div className="flex items-center gap-3 text-xs text-muted-foreground mb-3">
                <span>{template.steps?.length || 0} step{(template.steps?.length || 0) !== 1 ? 's' : ''}</span>
                <span className="text-zinc-700">•</span>
                <span className="flex items-center gap-1">
                  <Lightning className="h-3 w-3" />
                  {triggerLabels[template.trigger.type] || template.trigger.type}
                </span>
              </div>

              <div className="flex flex-wrap gap-1 mb-3">
                {template.allowedSubjectTypes.map((type) => (
                  <span key={type} className="px-2 py-0.5 bg-muted text-muted-foreground rounded text-xs capitalize">
                    {type}
                  </span>
                ))}
              </div>

              <div className="flex items-center justify-between pt-3 border-t border-border">
                <span className="text-xs text-muted-foreground">
                  Updated {formatRelativeTime(template.updatedAt)}
                </span>
                <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button
                    onClick={(e) => { e.stopPropagation(); onEdit(template); }}
                    className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded transition-colors"
                    title="Edit"
                  >
                    <Pencil className="h-4 w-4" />
                  </button>
                  <button
                    onClick={(e) => { e.stopPropagation(); onDuplicate(template._id); }}
                    className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded transition-colors"
                    title="Duplicate"
                  >
                    <Copy className="h-4 w-4" />
                  </button>
                  {template.isActive ? (
                    <button
                      onClick={(e) => { e.stopPropagation(); onArchive(template); }}
                      className="p-1.5 text-muted-foreground hover:text-yellow-400 hover:bg-yellow-500/10 rounded transition-colors"
                      title="Disable"
                    >
                      <Pause className="h-4 w-4" />
                    </button>
                  ) : (
                    <button
                      onClick={(e) => { e.stopPropagation(); onActivate(template._id); }}
                      className="p-1.5 text-muted-foreground hover:text-green-400 hover:bg-green-500/10 rounded transition-colors"
                      title="Enable"
                    >
                      <Play className="h-4 w-4" />
                    </button>
                  )}
                  <button
                    onClick={(e) => { e.stopPropagation(); onDelete(template); }}
                    className="p-1.5 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
                    title="Delete"
                  >
                    <Trash className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ============================================================================
// INSTANCES TAB
// ============================================================================

function InstancesTab({
  instances,
  isLoading,
  onView,
  onCancel,
  onStartNew,
}: {
  instances: WorkflowInstance[];
  isLoading: boolean;
  onView: (id: string) => void;
  onCancel: (id: string) => void;
  onStartNew: () => void;
}) {
  return (
    <div className="space-y-4">
      {/* Instances List */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-white" />
        </div>
      ) : instances.length === 0 ? (
        <div className="bg-card rounded-lg border border-border">
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <Hourglass className="h-12 w-12 mb-3" />
            <p className="text-base font-medium text-foreground">No workflow activity</p>
            <p className="text-sm text-muted-foreground mb-4">
              When automations run, you'll see their progress here
            </p>
            <Button size="sm" onClick={onStartNew} leftIcon={<Play className="h-4 w-4" />}>
              Run Manually
            </Button>
          </div>
        </div>
      ) : (
        <div className="bg-card rounded-[10px] border border-border overflow-hidden">
          <table className="w-full">
            <thead className="bg-muted/50">
              <tr>
                <th className="h-11 px-4 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Workflow</th>
                <th className="h-11 px-4 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Status</th>
                <th className="h-11 px-4 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Progress</th>
                <th className="h-11 px-4 text-left text-xs font-semibold text-muted-foreground uppercase tracking-wider">Started</th>
                <th className="h-11 px-4 w-24"></th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {instances.map((instance) => {
                const completedSteps = instance.steps?.filter((s) => s.status === 'completed').length || 0;
                const totalSteps = instance.steps?.length || 0;
                const percentage = totalSteps > 0 ? Math.round((completedSteps / totalSteps) * 100) : 0;

                return (
                  <tr
                    key={instance._id}
                    className="h-12 hover:bg-accent transition-colors cursor-pointer group"
                    onClick={() => onView(instance._id)}
                  >
                    <td className="px-4">
                      <div>
                        <p className="text-sm font-medium text-foreground">
                          {instance.templateName || 'Unknown Template'}
                        </p>
                        <p className="text-xs text-muted-foreground capitalize">{instance.subjectType}</p>
                      </div>
                    </td>
                    <td className="px-4">
                      <WorkflowStatusBadge status={instance.status} />
                    </td>
                    <td className="px-4">
                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 bg-muted rounded-full overflow-hidden max-w-[80px]">
                          <div
                            className={cn(
                              'h-full rounded-full transition-all',
                              instance.status === 'completed' ? 'bg-green-500' :
                              instance.status === 'failed' ? 'bg-red-500' : 'bg-blue-500'
                            )}
                            style={{ width: `${percentage}%` }}
                          />
                        </div>
                        <span className="text-xs text-muted-foreground">{percentage}%</span>
                      </div>
                    </td>
                    <td className="px-4">
                      <div className="flex items-center text-xs text-muted-foreground">
                        <Calendar className="h-3 w-3 mr-1 text-muted-foreground" />
                        {formatRelativeTime(instance.startedAt)}
                      </div>
                    </td>
                    <td className="px-4">
                      <div className="flex items-center justify-end gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => { e.stopPropagation(); onView(instance._id); }}
                          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded transition-colors"
                          title="View Details"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        {instance.status === 'active' && (
                          <button
                            onClick={(e) => { e.stopPropagation(); onCancel(instance._id); }}
                            className="p-1.5 text-muted-foreground hover:text-red-400 hover:bg-red-500/10 rounded transition-colors"
                            title="Cancel"
                          >
                            <XCircle className="h-4 w-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
