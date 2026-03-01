import { useState, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  useLead,
  usePipelineStages,
  useMoveLeadToStage,
  useConvertLead,
  useMarkLeadLost,
  useDeleteLead,
  useUpdateLead,
  useDealValueOptions,
} from '../../services/sales.api';
import { useContactLifecycleConfigs } from '../../services/contacts.api';
import { useCreateTask, useTasks } from '../../services/tasks.api';
import { useUsers } from '../../services/settings.api';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { Modal } from '../../components/ui/Modal';
import { Input, Select, TextArea } from '../../components/ui/Form';
import { LeadNotes } from '../../components/crm/LeadNotes';
import { formatDistanceToNow } from 'date-fns';
import { useEntityActivity } from '../../services/dashboard.api';
import { useLeadNotes } from '../../services/sales.api';
import { getInitials, formatDate, cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { useAuthStore } from '../../stores/authStore';
import {
  ArrowLeft,
  Buildings,
  CaretDown,
  CheckCircle,
  Envelope,
  Handshake,
  ListChecks,
  Note,
  PencilSimple,
  Phone,
  Target,
  Trash,
  TrendUp,
  User,
  XCircle,
} from '@phosphor-icons/react';
import type { EntityActivityItem } from '../../services/dashboard.api';

// Helper to format activity display
function getActivityDisplay(activity: EntityActivityItem): {
  icon: React.ReactNode;
  bgColor: string;
  textColor: string;
  description: string;
} {
  const action = activity.action;
  const metadata = activity.metadata || {};

  switch (action) {
    case 'lead.create':
      return {
        icon: <User className="h-4 w-4 text-primary-500" />,
        bgColor: 'bg-primary-500/10',
        textColor: 'text-primary-500',
        description: 'Lead created',
      };
    case 'lead.update':
      return {
        icon: <PencilSimple className="h-4 w-4 text-blue-500" />,
        bgColor: 'bg-blue-500/10',
        textColor: 'text-blue-500',
        description: metadata.changes
          ? `Updated: ${Object.keys(metadata.changes as object).join(', ')}`
          : 'Lead details updated',
      };
    case 'lead.stage_change':
      return {
        icon: <Target className="h-4 w-4 text-purple-500" />,
        bgColor: 'bg-purple-500/10',
        textColor: 'text-purple-500',
        description: metadata.toStage
          ? `Moved to stage: ${metadata.toStage}`
          : 'Stage changed',
      };
    case 'lead.convert':
      return {
        icon: <CheckCircle className="h-4 w-4 text-green-500" />,
        bgColor: 'bg-green-500/10',
        textColor: 'text-green-500',
        description: `Converted to ${metadata.contactType || 'contact'}`,
      };
    case 'lead.lost':
      return {
        icon: <XCircle className="h-4 w-4 text-red-500" />,
        bgColor: 'bg-red-500/10',
        textColor: 'text-red-500',
        description: metadata.reason
          ? `Marked as lost: ${metadata.reason}`
          : 'Marked as lost',
      };
    case 'lead_note.create':
    case 'note.create':
      return {
        icon: <Note className="h-4 w-4 text-yellow-500" />,
        bgColor: 'bg-yellow-500/10',
        textColor: 'text-yellow-500',
        description: 'Note added',
      };
    case 'lead_note.update':
    case 'note.update':
      return {
        icon: <Note className="h-4 w-4 text-yellow-500" />,
        bgColor: 'bg-yellow-500/10',
        textColor: 'text-yellow-500',
        description: 'Note updated',
      };
    case 'lead_note.delete':
    case 'note.delete':
      return {
        icon: <Note className="h-4 w-4 text-red-500" />,
        bgColor: 'bg-red-500/10',
        textColor: 'text-red-500',
        description: 'Note deleted',
      };
    case 'task.create':
      return {
        icon: <ListChecks className="h-4 w-4 text-orange-500" />,
        bgColor: 'bg-orange-500/10',
        textColor: 'text-orange-500',
        description: metadata.title
          ? `Task created: ${metadata.title}`
          : 'Task created',
      };
    case 'task.complete':
      return {
        icon: <CheckCircle className="h-4 w-4 text-green-500" />,
        bgColor: 'bg-green-500/10',
        textColor: 'text-green-500',
        description: metadata.title
          ? `Task completed: ${metadata.title}`
          : 'Task completed',
      };
    case 'email.send':
      return {
        icon: <Envelope className="h-4 w-4 text-cyan-500" />,
        bgColor: 'bg-cyan-500/10',
        textColor: 'text-cyan-500',
        description: metadata.subject
          ? `Email sent: ${metadata.subject}`
          : 'Email sent',
      };
    default:
      // Format unknown actions nicely
      const formattedAction = action
        .replace(/[._]/g, ' ')
        .replace(/\b\w/g, (c) => c.toUpperCase());
      return {
        icon: <TrendUp className="h-4 w-4 text-muted-foreground" />,
        bgColor: 'bg-muted',
        textColor: 'text-muted-foreground',
        description: formattedAction,
      };
  }
}

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const currentUser = useAuthStore((state) => state.user);

  // State
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showConvertModal, setShowConvertModal] = useState(false);
  const [showLostModal, setShowLostModal] = useState(false);
  const [showCreateTaskModal, setShowCreateTaskModal] = useState(false);
  const [showStageDropdown, setShowStageDropdown] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);

  // Edit modal state
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editCompany, setEditCompany] = useState('');
  const [editDealValue, setEditDealValue] = useState('');
  const [editDealValueFrequency, setEditDealValueFrequency] = useState<'monthly' | 'annual' | 'one_time'>('monthly');
  const [editIsCustomDealValue, setEditIsCustomDealValue] = useState(false);
  const [editQualificationScore, setEditQualificationScore] = useState('');
  const [editProjectedUsers, setEditProjectedUsers] = useState('1');
  const [editAssignedTo, setEditAssignedTo] = useState('');

  // Convert modal state
  const [convertType, setConvertType] = useState('customer');
  const [createDealOnConvert, setCreateDealOnConvert] = useState(false);
  const [dealName, setDealName] = useState('');
  const [dealType, setDealType] = useState('loan');
  const [dealAmount, setDealAmount] = useState('');

  // Lost modal state
  const [lostReason, setLostReason] = useState('');

  // Task modal state
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newTaskDescription, setNewTaskDescription] = useState('');
  const [newTaskDueDate, setNewTaskDueDate] = useState('');
  const [newTaskAssignee, setNewTaskAssignee] = useState('');

  // Queries
  const { data: lead, isLoading } = useLead(id!);
  const { data: stagesData } = usePipelineStages();
  const { data: lifecycleConfigs } = useContactLifecycleConfigs();
  const { data: usersData } = useUsers();
  const { data: tasksData } = useTasks({ leadId: id });
  const { data: dealValueOptions } = useDealValueOptions();
  const { data: activityData } = useEntityActivity('lead', id!);
  const { data: notesData } = useLeadNotes(id!);

  // Mutations
  const moveLeadToStage = useMoveLeadToStage();
  const convertLead = useConvertLead();
  const markLost = useMarkLeadLost();
  const deleteLead = useDeleteLead();
  const createTask = useCreateTask();
  const updateLead = useUpdateLead();

  const stages = stagesData || [];
  const sortedStages = useMemo(() => [...stages].sort((a, b) => a.order - b.order), [stages]);
  const leadTasks = tasksData?.tasks || [];

  const contactTypes = useMemo(() => {
    if (!lifecycleConfigs) return ['customer'];
    return [...new Set(lifecycleConfigs.map((c) => c.contactType))];
  }, [lifecycleConfigs]);

  const userOptions = usersData?.users?.map((user) => ({
    value: user._id,
    label: `${user.firstName} ${user.lastName}`,
  })) || [];

  const currentStage = sortedStages.find((s) => s._id === lead?.stageId);

  if (isLoading) {
    return <PageLoader />;
  }

  if (!lead) {
    return (
      <div className="text-center py-12">
        <h2 className="text-lg font-semibold text-foreground">Lead not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">The lead you're looking for doesn't exist.</p>
        <Button onClick={() => navigate('/crm')} className="mt-4">
          Back to CRM
        </Button>
      </div>
    );
  }

  const { attributes } = lead;

  // Handlers
  const handleStageChange = async (stageId: string) => {
    try {
      await moveLeadToStage.mutateAsync({ id: lead._id, stageId });
      toast.success('Lead stage updated');
      setShowStageDropdown(false);
    } catch {
      toast.error('Failed to update stage');
    }
  };

  const handleConvert = async () => {
    try {
      await convertLead.mutateAsync({
        id: lead._id,
        contactType: convertType,
        createDeal: createDealOnConvert ? {
          name: dealName || `${attributes.firstName} ${attributes.lastName} - Deal`,
          dealType: dealType as 'loan' | 'lease' | 'line_of_credit' | 'other',
          requestedAmount: parseFloat(dealAmount) || 0,
        } : undefined,
      });
      toast.success('Lead converted successfully');
      setShowConvertModal(false);
      navigate('/crm');
    } catch {
      toast.error('Failed to convert lead');
    }
  };

  const handleMarkLost = async () => {
    if (!lostReason.trim()) {
      toast.error('Please provide a reason');
      return;
    }
    try {
      await markLost.mutateAsync({ id: lead._id, reason: lostReason });
      toast.success('Lead marked as lost');
      setShowLostModal(false);
      navigate('/crm');
    } catch {
      toast.error('Failed to mark lead as lost');
    }
  };

  const handleDelete = async () => {
    try {
      await deleteLead.mutateAsync(lead._id);
      toast.success('Lead deleted');
      navigate('/crm');
    } catch {
      toast.error('Failed to delete lead');
    }
  };

  const handleCreateTask = async () => {
    const missingFields = [];
    if (!newTaskTitle.trim()) missingFields.push('Title');
    if (!newTaskDueDate) missingFields.push('Due Date');
    if (missingFields.length > 0) {
      toast.error(`Please fill in: ${missingFields.join(', ')}`);
      return;
    }
    try {
      await createTask.mutateAsync({
        title: newTaskTitle.trim(),
        description: newTaskDescription.trim() || undefined,
        assignedTo: newTaskAssignee || currentUser?._id || '',
        dueAt: new Date(newTaskDueDate).toISOString(),
        leadId: lead._id,
        priority: 'normal',
      });
      setNewTaskTitle('');
      setNewTaskDescription('');
      setNewTaskDueDate('');
      setNewTaskAssignee('');
      setShowCreateTaskModal(false);
      toast.success('Task created');
    } catch {
      toast.error('Failed to create task');
    }
  };

  const openEditModal = () => {
    // Populate form with current values
    setEditFirstName(attributes.firstName || '');
    setEditLastName(attributes.lastName || '');
    setEditEmail(attributes.email || '');
    setEditPhone(attributes.phone || '');
    setEditCompany(attributes.company || '');
    setEditDealValue(lead.dealValue?.toString() || '');
    setEditDealValueFrequency(lead.dealValueFrequency || 'monthly');
    setEditIsCustomDealValue(lead.isCustomDealValue || false);
    setEditQualificationScore(lead.qualificationScore?.toString() || '');
    setEditProjectedUsers(lead.projectedUsers?.toString() || '1');
    setEditAssignedTo(lead.assignedTo || '');
    setShowEditModal(true);
  };

  const handleSaveEdit = async () => {
    try {
      await updateLead.mutateAsync({
        id: lead._id,
        attributes: {
          firstName: editFirstName.trim(),
          lastName: editLastName.trim(),
          email: editEmail.trim() || undefined,
          phone: editPhone.trim() || undefined,
          company: editCompany.trim() || undefined,
        },
        assignedTo: editAssignedTo || undefined,
        dealValue: editDealValue ? parseFloat(editDealValue) : undefined,
        dealValueFrequency: editIsCustomDealValue ? editDealValueFrequency : undefined,
        isCustomDealValue: editIsCustomDealValue,
        qualificationScore: editQualificationScore ? parseInt(editQualificationScore) : undefined,
        projectedUsers: editProjectedUsers ? parseInt(editProjectedUsers) : 1,
      });
      setShowEditModal(false);
      toast.success('Lead updated');
    } catch {
      toast.error('Failed to update lead');
    }
  };

  return (
    <div className="px-6 pt-4 pb-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-4">
        <button
          onClick={() => navigate('/crm')}
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors"
        >
          <ArrowLeft className="h-4 w-4 mr-1.5" />
          Back to Pipeline
        </button>

        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-4">
            <div className="h-14 w-14 rounded-full bg-primary-500/10 flex items-center justify-center ring-2 ring-primary-500/20">
              <span className="text-xl font-semibold text-primary-600 dark:text-primary-400">
                {getInitials(attributes.firstName, attributes.lastName)}
              </span>
            </div>
            <div>
              <div className="flex items-center gap-3 flex-wrap">
                <h1 className="text-2xl font-bold text-foreground">
                  {attributes.firstName} {attributes.lastName}
                </h1>
                {/* Stage dropdown */}
                <div className="relative">
                  <button
                    onClick={() => setShowStageDropdown(!showStageDropdown)}
                    className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium bg-primary-500/10 text-primary-600 dark:text-primary-400 hover:bg-primary-500/20 transition-colors"
                  >
                    {currentStage?.name || 'Unknown Stage'}
                    <CaretDown className={cn('h-3 w-3 transition-transform', showStageDropdown && 'rotate-180')} />
                  </button>
                  {showStageDropdown && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setShowStageDropdown(false)} />
                      <div className="absolute left-0 top-full mt-1 w-48 bg-popover rounded-lg shadow-lg border border-border py-1 z-20">
                        <div className="px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase border-b border-border">
                          Move to Stage
                        </div>
                        {sortedStages.map((stage) => (
                          <button
                            key={stage._id}
                            onClick={() => handleStageChange(stage._id)}
                            disabled={stage._id === lead.stageId || moveLeadToStage.isPending}
                            className={cn(
                              'w-full px-3 py-2 text-left text-sm hover:bg-muted flex items-center gap-2 disabled:opacity-50 transition-colors',
                              stage._id === lead.stageId ? 'text-primary-600 dark:text-primary-400 font-medium bg-primary-500/10' : 'text-foreground'
                            )}
                          >
                            <Target className="h-3 w-3" />
                            {stage.name}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
              <p className="text-sm text-muted-foreground mt-0.5">
                {attributes.company && <span>{attributes.company} · </span>}
                Lead
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <Button
              variant="outline"
              size="sm"
              onClick={openEditModal}
              leftIcon={<PencilSimple className="h-4 w-4" />}
            >
              Edit
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowConvertModal(true)}
              leftIcon={<CheckCircle className="h-4 w-4" />}
              className="text-green-600 dark:text-green-400 border-green-200 dark:border-green-800 hover:bg-green-50 dark:hover:bg-green-900/30"
            >
              Convert
            </Button>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowLostModal(true)}
              leftIcon={<XCircle className="h-4 w-4" />}
              className="text-red-600 dark:text-red-400 border-red-200 dark:border-red-800 hover:bg-red-50 dark:hover:bg-red-900/30"
            >
              Mark Lost
            </Button>
            <Button
              variant="danger"
              size="sm"
              onClick={() => setShowDeleteDialog(true)}
              leftIcon={<Trash className="h-4 w-4" />}
            >
              Delete
            </Button>
          </div>
        </div>
      </div>

      {/* Pipeline Progress - Salesforce-style arrow progress bar */}
      <div className="mb-4 bg-card rounded-2xl border border-border p-4 shadow-sm">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-sm font-semibold text-black dark:text-foreground">Pipeline Progress</h3>
          <button
            onClick={() => handleStageChange(sortedStages[sortedStages.findIndex(s => s._id === lead.stageId) + 1]?._id)}
            disabled={sortedStages.findIndex(s => s._id === lead.stageId) >= sortedStages.length - 1 || moveLeadToStage.isPending}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            <CheckCircle className="h-3.5 w-3.5" weight="bold" />
            Mark Status as Complete
          </button>
        </div>
        <div className="flex items-center border border-border rounded-xl overflow-hidden">
          {sortedStages.map((stage, index) => {
            const currentIndex = sortedStages.findIndex((s) => s._id === lead.stageId);
            const isCurrentStage = stage._id === lead.stageId;
            const isPastStage = index < currentIndex;
            const isFirst = index === 0;
            const isLast = index === sortedStages.length - 1;

            return (
              <button
                key={stage._id}
                onClick={() => handleStageChange(stage._id)}
                disabled={stage._id === lead.stageId || moveLeadToStage.isPending}
                className={cn(
                  'relative flex-1 flex items-center justify-center px-3 py-2.5 text-xs font-medium transition-all',
                  'focus:outline-none focus:z-10',
                  'disabled:cursor-default',
                  // Colors based on state
                  isCurrentStage
                    ? 'bg-blue-600 text-white z-10'
                    : isPastStage
                      ? 'bg-blue-100 dark:bg-blue-900/30 text-blue-700 dark:text-blue-300 hover:bg-blue-200 dark:hover:bg-blue-900/50'
                      : 'bg-gray-50 dark:bg-gray-800 text-gray-500 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700',
                  // Border between items
                  !isLast && 'border-r border-border'
                )}
                style={{
                  // Arrow clip-path for non-first/last items
                  clipPath: isFirst
                    ? 'polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%)'
                    : isLast
                      ? 'polygon(0 0, 100% 0, 100% 100%, 0 100%, 10px 50%)'
                      : 'polygon(0 0, calc(100% - 10px) 0, 100% 50%, calc(100% - 10px) 100%, 0 100%, 10px 50%)',
                  marginLeft: isFirst ? 0 : '-1px',
                }}
              >
                <span className="truncate">{stage.name}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-4">
          <Card padding="none">
            <Tabs defaultValue="activity" className="p-3">
              <TabsList>
                <TabsTrigger value="activity">Activity</TabsTrigger>
                <TabsTrigger value="tasks">Tasks ({leadTasks.length})</TabsTrigger>
                <TabsTrigger value="notes" className="flex items-center gap-1.5">
                  Notes
                  {notesData && notesData.length > 0 && (
                    <span className="inline-flex items-center justify-center min-w-[1.25rem] h-5 px-1.5 text-xs font-medium rounded-full bg-yellow-100 text-yellow-700 dark:bg-yellow-900/30 dark:text-yellow-400">
                      {notesData.length}
                    </span>
                  )}
                </TabsTrigger>
              </TabsList>

              <TabsContent value="activity">
                <div className="py-4 space-y-4">
                  {/* Quick Actions */}
                  <div className="flex gap-2 pb-4 border-b border-border">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowCreateTaskModal(true)}
                      leftIcon={<ListChecks className="h-4 w-4" />}
                    >
                      Create Task
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (attributes.email) {
                          navigate(`/emails?tab=compose&to=${encodeURIComponent(attributes.email)}&name=${encodeURIComponent(`${attributes.firstName || ''} ${attributes.lastName || ''}`.trim())}`);
                        } else {
                          toast.error('No email address available');
                        }
                      }}
                      leftIcon={<Envelope className="h-4 w-4" />}
                    >
                      Send Email
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        if (attributes.phone) {
                          window.location.href = `tel:${attributes.phone}`;
                        } else {
                          toast.error('No phone number available');
                        }
                      }}
                      leftIcon={<Phone className="h-4 w-4" />}
                    >
                      Call
                    </Button>
                  </div>

                  {/* Activity Timeline from Audit Logs */}
                  <div className="space-y-2">
                    {activityData && activityData.length > 0 ? (
                      activityData.map((activity) => {
                        const { icon, bgColor, description } = getActivityDisplay(activity);
                        const actorName = activity.actor
                          ? `${activity.actor.firstName} ${activity.actor.lastName}`
                          : 'System';
                        return (
                          <div key={activity._id} className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg border border-border/50">
                            <div className={cn('h-8 w-8 rounded-full flex items-center justify-center flex-shrink-0', bgColor)}>
                              {icon}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-foreground">{description}</p>
                              <p className="text-xs text-muted-foreground">
                                {actorName} · {formatDistanceToNow(new Date(activity.createdAt), { addSuffix: true })}
                              </p>
                            </div>
                          </div>
                        );
                      })
                    ) : (
                      <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg border border-border/50">
                        <div className="h-8 w-8 rounded-full bg-primary-500/10 flex items-center justify-center flex-shrink-0">
                          <User className="h-4 w-4 text-primary-500" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm text-foreground">Lead created</p>
                          <p className="text-xs text-muted-foreground">{formatDate(lead.createdAt)}</p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="tasks">
                <div className="py-4">
                  {leadTasks.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <ListChecks className="h-12 w-12 mx-auto mb-3 opacity-40" />
                      <p className="text-sm">No tasks for this lead yet.</p>
                      <Button
                        size="sm"
                        variant="outline"
                        className="mt-3"
                        onClick={() => setShowCreateTaskModal(true)}
                      >
                        Create Task
                      </Button>
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="flex justify-end">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => setShowCreateTaskModal(true)}
                          leftIcon={<ListChecks className="h-4 w-4" />}
                        >
                          Add Task
                        </Button>
                      </div>
                      {leadTasks.map((task) => (
                        <div
                          key={task._id}
                          className="flex items-center gap-3 p-3 bg-muted/50 rounded-lg border border-border/50 hover:bg-muted transition-colors"
                        >
                          <div className={cn(
                            'h-5 w-5 rounded-full border-2 flex items-center justify-center',
                            task.status === 'completed'
                              ? 'bg-green-500 border-green-500'
                              : 'border-muted-foreground/40'
                          )}>
                            {task.status === 'completed' && (
                              <CheckCircle className="h-3 w-3 text-white" weight="bold" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={cn(
                              'text-sm',
                              task.status === 'completed' ? 'text-muted-foreground line-through' : 'text-foreground'
                            )}>
                              {task.title}
                            </p>
                            {task.dueAt && (
                              <p className="text-xs text-muted-foreground">
                                Due: {formatDate(task.dueAt)}
                              </p>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </TabsContent>

              <TabsContent value="notes">
                <div className="py-4">
                  <LeadNotes leadId={lead._id} />
                </div>
              </TabsContent>
            </Tabs>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-4">
          {/* Lead Score */}
          {lead.qualificationScore !== undefined && (
            <Card className="border-border">
              <CardHeader className="pb-3">
                <CardTitle className="flex items-center gap-2 text-base">
                  <TrendUp className="h-4 w-4 text-primary-500" />
                  Qualification Score
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-4">
                  <div className="relative w-16 h-16">
                    <svg className="w-16 h-16 transform -rotate-90">
                      <circle
                        cx="32"
                        cy="32"
                        r="28"
                        className="stroke-muted"
                        strokeWidth="8"
                        fill="none"
                      />
                      <circle
                        cx="32"
                        cy="32"
                        r="28"
                        className="stroke-primary-500"
                        strokeWidth="8"
                        fill="none"
                        strokeDasharray={`${(lead.qualificationScore / 100) * 175.93} 175.93`}
                        strokeLinecap="round"
                      />
                    </svg>
                    <div className="absolute inset-0 flex items-center justify-center">
                      <span className="text-lg font-semibold text-foreground">{lead.qualificationScore}</span>
                    </div>
                  </div>
                  <div>
                    <p className="text-sm font-medium text-foreground">
                      {lead.qualificationScore >= 80 ? 'Hot Lead' : lead.qualificationScore >= 50 ? 'Warm Lead' : 'Cold Lead'}
                    </p>
                    <p className="text-xs text-muted-foreground">Based on engagement</p>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Contact Info */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Contact Information</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-4">
                {attributes.email && (
                  <div>
                    <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Email</dt>
                    <dd className="mt-1 flex items-center text-sm text-foreground">
                      <Envelope className="h-4 w-4 mr-2 text-muted-foreground" />
                      <a href={`mailto:${attributes.email}`} className="hover:text-primary-500 transition-colors">
                        {attributes.email}
                      </a>
                    </dd>
                  </div>
                )}

                {attributes.phone && (
                  <div>
                    <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Phone</dt>
                    <dd className="mt-1 flex items-center text-sm text-foreground">
                      <Phone className="h-4 w-4 mr-2 text-muted-foreground" />
                      <a href={`tel:${attributes.phone}`} className="hover:text-primary-500 transition-colors">
                        {attributes.phone}
                      </a>
                    </dd>
                  </div>
                )}

                {attributes.company && (
                  <div>
                    <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Company</dt>
                    <dd className="mt-1 flex items-center text-sm text-foreground">
                      <Buildings className="h-4 w-4 mr-2 text-muted-foreground" />
                      {attributes.company}
                    </dd>
                  </div>
                )}
              </dl>
            </CardContent>
          </Card>

          {/* Projected Value */}
          {lead.dealValue && (
            <Card className="border-border bg-gradient-to-br from-primary/5 to-primary/10">
              <CardHeader className="pb-2">
                <CardTitle className="text-base">Projected Value</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="space-y-2">
                  <div className="flex justify-between items-baseline">
                    <span className="text-sm text-muted-foreground">Per user</span>
                    <span className="text-sm font-medium text-foreground">
                      ${lead.dealValue.toLocaleString()}
                      {lead.isCustomDealValue && lead.dealValueFrequency === 'one_time' ? '' :
                       lead.isCustomDealValue && lead.dealValueFrequency === 'annual' ? '/yr' : '/mo'}
                    </span>
                  </div>
                  <div className="flex justify-between items-baseline">
                    <span className="text-sm text-muted-foreground">Users</span>
                    <span className="text-sm font-medium text-foreground">{lead.projectedUsers || 1}</span>
                  </div>
                  <div className="pt-2 border-t border-border">
                    <div className="flex justify-between items-baseline">
                      <span className="text-sm font-medium text-foreground">Total</span>
                      <span className="text-lg font-bold text-primary-600 dark:text-primary-400">
                        ${(lead.dealValue * (lead.projectedUsers || 1)).toLocaleString()}
                        {lead.isCustomDealValue && lead.dealValueFrequency === 'one_time' ? '' :
                         lead.isCustomDealValue && lead.dealValueFrequency === 'annual' ? '/yr' : '/mo'}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Lead Details */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Lead Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3">
                <div className="flex justify-between items-center">
                  <dt className="text-sm text-muted-foreground">Assigned To</dt>
                  <dd className="text-sm text-foreground">
                    {lead.assignedTo ? (
                      <div className="flex items-center gap-1.5">
                        <div className="h-5 w-5 rounded-full bg-primary-500/20 flex items-center justify-center text-[10px] font-medium text-primary-400">
                          {getInitials(
                            usersData?.users?.find(u => u._id === lead.assignedTo)?.firstName || '',
                            usersData?.users?.find(u => u._id === lead.assignedTo)?.lastName || ''
                          )}
                        </div>
                        <span>
                          {usersData?.users?.find(u => u._id === lead.assignedTo)?.firstName}{' '}
                          {usersData?.users?.find(u => u._id === lead.assignedTo)?.lastName}
                        </span>
                      </div>
                    ) : (
                      <span className="text-muted-foreground">Unassigned</span>
                    )}
                  </dd>
                </div>
                {lead.source && (
                  <div className="flex justify-between">
                    <dt className="text-sm text-muted-foreground">Source</dt>
                    <dd className="text-sm text-foreground capitalize">{lead.source}</dd>
                  </div>
                )}
                <div className="flex justify-between">
                  <dt className="text-sm text-muted-foreground">Created</dt>
                  <dd className="text-sm text-foreground">{formatDate(lead.createdAt)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm text-muted-foreground">Updated</dt>
                  <dd className="text-sm text-foreground">{formatDate(lead.updatedAt)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm text-muted-foreground">ID</dt>
                  <dd className="text-sm text-muted-foreground font-mono text-xs">{lead._id}</dd>
                </div>
              </dl>
            </CardContent>
          </Card>
        </div>
      </div>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        onConfirm={handleDelete}
        title="Delete Lead"
        message="Are you sure you want to delete this lead? This action cannot be undone."
        confirmText="Delete"
        variant="danger"
        isLoading={deleteLead.isPending}
      />

      {/* Convert Modal */}
      <Modal
        isOpen={showConvertModal}
        onClose={() => setShowConvertModal(false)}
        title="Convert Lead"
        size="md"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Convert this lead to a contact. You can optionally create a deal at the same time.
          </p>

          <Select
            label="Contact Type"
            value={convertType}
            onChange={(e) => setConvertType(e.target.value)}
            options={contactTypes.map((t) => ({ value: t, label: t.charAt(0).toUpperCase() + t.slice(1) }))}
          />

          <div className="border-t border-border pt-4">
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={createDealOnConvert}
                onChange={(e) => setCreateDealOnConvert(e.target.checked)}
                className="h-4 w-4 rounded border-border bg-background text-primary-500 focus:ring-primary-500"
              />
              <span className="text-sm font-medium text-foreground">Also create a Deal</span>
            </label>

            {createDealOnConvert && (
              <div className="mt-4 space-y-3 pl-6 border-l-2 border-primary-500/30">
                <Input
                  label="Deal Name"
                  placeholder="e.g., Equipment Financing"
                  value={dealName}
                  onChange={(e) => setDealName(e.target.value)}
                />
                <div className="grid grid-cols-2 gap-3">
                  <Select
                    label="Deal Type"
                    value={dealType}
                    onChange={(e) => setDealType(e.target.value)}
                    options={[
                      { value: 'loan', label: 'Loan' },
                      { value: 'lease', label: 'Lease' },
                      { value: 'line_of_credit', label: 'Line of Credit' },
                      { value: 'other', label: 'Other' },
                    ]}
                  />
                  <Input
                    label="Amount"
                    type="number"
                    placeholder="0.00"
                    value={dealAmount}
                    onChange={(e) => setDealAmount(e.target.value)}
                  />
                </div>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setShowConvertModal(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleConvert}
              isLoading={convertLead.isPending}
              leftIcon={<Handshake className="h-4 w-4" />}
            >
              Convert Lead
            </Button>
          </div>
        </div>
      </Modal>

      {/* Mark Lost Modal */}
      <Modal
        isOpen={showLostModal}
        onClose={() => setShowLostModal(false)}
        title="Mark Lead as Lost"
        size="sm"
      >
        <div className="space-y-4">
          <Input
            label="Reason"
            placeholder="Why was this lead lost?"
            value={lostReason}
            onChange={(e) => setLostReason(e.target.value)}
            required
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowLostModal(false)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={handleMarkLost}
              isLoading={markLost.isPending}
            >
              Mark as Lost
            </Button>
          </div>
        </div>
      </Modal>

      {/* Create Task Modal */}
      <Modal
        isOpen={showCreateTaskModal}
        onClose={() => setShowCreateTaskModal(false)}
        title="Create Task"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Task Title"
            placeholder="e.g., Follow up call"
            value={newTaskTitle}
            onChange={(e) => setNewTaskTitle(e.target.value)}
            required
          />
          <TextArea
            label="Description"
            placeholder="Add details about this task..."
            value={newTaskDescription}
            onChange={(e) => setNewTaskDescription(e.target.value)}
            rows={3}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Due Date"
              type="date"
              value={newTaskDueDate}
              onChange={(e) => setNewTaskDueDate(e.target.value)}
              required
            />
            <Select
              label="Assign To"
              value={newTaskAssignee}
              onChange={(e) => setNewTaskAssignee(e.target.value)}
              options={[{ value: '', label: 'Myself' }, ...userOptions]}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowCreateTaskModal(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateTask}
              isLoading={createTask.isPending}
            >
              Create Task
            </Button>
          </div>
        </div>
      </Modal>

      {/* Edit Lead Modal */}
      <Modal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        title="Edit Lead"
        size="md"
      >
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="First Name"
              placeholder="First name"
              value={editFirstName}
              onChange={(e) => setEditFirstName(e.target.value)}
              required
            />
            <Input
              label="Last Name"
              placeholder="Last name"
              value={editLastName}
              onChange={(e) => setEditLastName(e.target.value)}
              required
            />
          </div>
          <Input
            label="Email"
            type="email"
            placeholder="email@example.com"
            value={editEmail}
            onChange={(e) => setEditEmail(e.target.value)}
          />
          <Input
            label="Phone"
            placeholder="(555) 123-4567"
            value={editPhone}
            onChange={(e) => setEditPhone(e.target.value)}
          />
          <Input
            label="Company"
            placeholder="Company name"
            value={editCompany}
            onChange={(e) => setEditCompany(e.target.value)}
          />
          <Select
            label="Assigned To"
            value={editAssignedTo}
            onChange={(e) => setEditAssignedTo(e.target.value)}
            options={[
              { value: '', label: 'Unassigned' },
              ...userOptions,
            ]}
          />
          {/* Value Section */}
          <div className="space-y-3">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Value per User</label>
              <select
                value={editIsCustomDealValue ? 'custom' : editDealValue}
                onChange={(e) => {
                  if (e.target.value === 'custom') {
                    setEditIsCustomDealValue(true);
                    setEditDealValue('');
                  } else {
                    setEditIsCustomDealValue(false);
                    setEditDealValue(e.target.value);
                  }
                }}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:ring-2 focus:ring-primary-500 focus:border-transparent"
              >
                <option value="">Select value...</option>
                {dealValueOptions?.map((option) => (
                  <option key={option._id} value={option.value}>
                    {option.name} (${option.value.toLocaleString()})
                  </option>
                ))}
                <option value="custom">Custom Value</option>
              </select>
            </div>

            {editIsCustomDealValue && (
              <div className="grid grid-cols-2 gap-3 pl-4 border-l-2 border-primary/30">
                <Input
                  label="Custom Amount"
                  type="number"
                  placeholder="0.00"
                  min={0}
                  step="0.01"
                  value={editDealValue}
                  onChange={(e) => setEditDealValue(e.target.value)}
                />
                <div>
                  <label className="block text-sm font-medium text-foreground mb-1">Frequency</label>
                  <select
                    value={editDealValueFrequency}
                    onChange={(e) => setEditDealValueFrequency(e.target.value as 'monthly' | 'annual' | 'one_time')}
                    className="w-full px-3 py-2 bg-background border border-border rounded-lg text-foreground focus:ring-2 focus:ring-primary-500 focus:border-transparent"
                  >
                    <option value="monthly">Monthly</option>
                    <option value="annual">Annually</option>
                    <option value="one_time">One-time</option>
                  </select>
                </div>
              </div>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Projected Users"
              type="number"
              placeholder="1"
              min={1}
              value={editProjectedUsers}
              onChange={(e) => setEditProjectedUsers(e.target.value)}
            />
            <Input
              label="Qualification Score"
              type="number"
              placeholder="0-100"
              min={0}
              max={100}
              value={editQualificationScore}
              onChange={(e) => setEditQualificationScore(e.target.value)}
            />
          </div>
          {editDealValue && editProjectedUsers && (
            <div className="p-3 bg-primary-500/10 rounded-lg border border-primary-500/20">
              <p className="text-sm text-muted-foreground">
                Projected {editIsCustomDealValue ? (editDealValueFrequency === 'one_time' ? 'Total' : editDealValueFrequency === 'annual' ? 'Annual' : 'Monthly') : 'Monthly'} Value
              </p>
              <p className="text-lg font-semibold text-primary-600 dark:text-primary-400">
                ${(parseFloat(editDealValue) * parseInt(editProjectedUsers || '1')).toLocaleString()}
                {editIsCustomDealValue && editDealValueFrequency !== 'one_time' && `/${editDealValueFrequency === 'annual' ? 'year' : 'mo'}`}
                {!editIsCustomDealValue && '/mo'}
              </p>
            </div>
          )}
          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setShowEditModal(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveEdit}
              isLoading={updateLead.isPending}
            >
              Save Changes
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
