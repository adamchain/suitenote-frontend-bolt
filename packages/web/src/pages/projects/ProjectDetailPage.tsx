import { useState, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { formatDistanceToNow, format } from 'date-fns';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ProjectStatusBadge, ProjectTaskCard } from '../../components/projects';
import {
  useProject,
  useUpdateProject,
  useProjectTasks,
  useProjectComments,
  useAddProjectComment,
  useProjectActivity,
  useCreateProjectTask,
  useUpdateProjectTask,
  useDeleteProjectTask,
  useAddPhase,
  useUpdatePhase,
  useDeletePhase,
  type ProjectComment,
  type ProjectTask,
  type ProjectActivityWithActor,
} from '../../services/projects.api';
import { useFiles, useUploadFile, useDeleteFile, useFileTypes } from '../../services/files.api';
import { toast } from '../../stores/notificationStore';
import { cn } from '../../lib/utils';
import type { ProjectStatus, ProjectPhase, File as FileType, FileTypeConfig } from '@standard/shared';
import {
  ArrowLeft,
  Clock,
  Plus,
  Eye,
  CheckCircle,
  ListChecks,
  Flag,
  PencilSimple,
  Trash,
  Play,
  Check,
  File,
  FileText,
  FilePdf,
  FileImage,
  FileDoc,
  DownloadSimple,
  UploadSimple,
  Note,
  Warning,
  CalendarCheck,
  TrendUp,
  Lightning,
  FolderOpen,
  CaretDown,
  CaretRight,
  X,
} from '@phosphor-icons/react';

type TabType = 'overview' | 'phases' | 'files' | 'notes';

// Sticky note colors
const STICKY_COLORS = [
  { bg: 'bg-yellow-100', border: 'border-yellow-300', text: 'text-yellow-900' },
  { bg: 'bg-pink-100', border: 'border-pink-300', text: 'text-pink-900' },
  { bg: 'bg-blue-100', border: 'border-blue-300', text: 'text-blue-900' },
  { bg: 'bg-green-100', border: 'border-green-300', text: 'text-green-900' },
  { bg: 'bg-purple-100', border: 'border-purple-300', text: 'text-purple-900' },
  { bg: 'bg-orange-100', border: 'border-orange-300', text: 'text-orange-900' },
];

export default function ProjectDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const projectId = id || '';

  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newPhaseName, setNewPhaseName] = useState('');
  const [editingPhaseId, setEditingPhaseId] = useState<string | null>(null);
  const [editingPhaseName, setEditingPhaseName] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [selectedNoteColor, setSelectedNoteColor] = useState(0);
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');
  const [expandedPhases, setExpandedPhases] = useState<Set<string>>(new Set());
  const [addingTaskToPhase, setAddingTaskToPhase] = useState<string | null>(null);
  const [newPhaseTaskTitle, setNewPhaseTaskTitle] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const { data: project, isLoading } = useProject(projectId);
  const { data: tasks } = useProjectTasks(projectId);
  const { data: comments } = useProjectComments(projectId);
  const { data: activity } = useProjectActivity(projectId);
  const { data: filesData } = useFiles({ projectId: projectId || undefined });
  const { data: fileTypesData } = useFileTypes();

  const updateProjectMutation = useUpdateProject();
  const addCommentMutation = useAddProjectComment();
  const createTaskMutation = useCreateProjectTask();
  const updateTaskMutation = useUpdateProjectTask();
  const deleteTaskMutation = useDeleteProjectTask();
  const addPhaseMutation = useAddPhase();
  const updatePhaseMutation = useUpdatePhase();
  const deletePhaseMutation = useDeletePhase();
  const uploadFileMutation = useUploadFile();
  const deleteFileMutation = useDeleteFile();

  const files = filesData?.files || [];
  const fileTypes = fileTypesData || [];

  // Filter comments into notes (internal) and comments (public)
  const internalNotes = comments?.filter((c) => c.isInternal) || [];

  // Group tasks by phase
  const tasksByPhase = (tasks || []).reduce((acc, task) => {
    const phaseId = task.phaseId || 'unassigned';
    if (!acc[phaseId]) acc[phaseId] = [];
    acc[phaseId].push(task);
    return acc;
  }, {} as Record<string, ProjectTask[]>);

  const handleStatusChange = async (status: ProjectStatus) => {
    if (!project) return;
    try {
      await updateProjectMutation.mutateAsync({ _id: project._id, status });
      toast.success('Status updated');
    } catch {
      toast.error('Failed to update status');
    }
  };

  const handleTitleEdit = () => {
    if (project) {
      setEditedTitle(project.name);
      setIsEditingTitle(true);
      setTimeout(() => titleInputRef.current?.focus(), 0);
    }
  };

  const handleTitleSave = async () => {
    if (!project || !editedTitle.trim()) return;
    if (editedTitle.trim() === project.name) {
      setIsEditingTitle(false);
      return;
    }
    try {
      await updateProjectMutation.mutateAsync({ _id: project._id, name: editedTitle.trim() });
      setIsEditingTitle(false);
      toast.success('Project renamed');
    } catch {
      toast.error('Failed to rename project');
    }
  };

  const handleAddTask = async (phaseId?: string) => {
    if (!project) return;
    const title = phaseId ? newPhaseTaskTitle : newTaskTitle;
    if (!title.trim()) return;
    try {
      await createTaskMutation.mutateAsync({
        projectId: project._id,
        title: title.trim(),
        phaseId: phaseId || undefined,
      });
      if (phaseId) {
        setNewPhaseTaskTitle('');
        setAddingTaskToPhase(null);
      } else {
        setNewTaskTitle('');
      }
      toast.success('Task added');
    } catch {
      toast.error('Failed to add task');
    }
  };

  const handleToggleTaskComplete = async (task: ProjectTask) => {
    if (!project) return;
    try {
      await updateTaskMutation.mutateAsync({
        projectId: project._id,
        taskId: task._id,
        status: task.status === 'completed' ? 'pending' : 'completed',
      });
    } catch {
      toast.error('Failed to update task');
    }
  };

  const handleDeleteTask = async (task: ProjectTask) => {
    if (!project) return;
    try {
      await deleteTaskMutation.mutateAsync({
        projectId: project._id,
        taskId: task._id,
      });
      toast.success('Task deleted');
    } catch {
      toast.error('Failed to delete task');
    }
  };

  const handleAddPhase = async () => {
    if (!project || !newPhaseName.trim()) return;
    try {
      await addPhaseMutation.mutateAsync({
        projectId: project._id,
        name: newPhaseName.trim(),
        order: (project.phases?.length || 0) + 1,
      });
      setNewPhaseName('');
      toast.success('Phase added');
    } catch {
      toast.error('Failed to add phase');
    }
  };

  const handleUpdatePhaseStatus = async (phaseId: string, status: 'pending' | 'in_progress' | 'completed') => {
    if (!project) return;
    try {
      await updatePhaseMutation.mutateAsync({
        projectId: project._id,
        phaseId,
        status,
      });
      toast.success('Phase updated');
    } catch {
      toast.error('Failed to update phase');
    }
  };

  const handleUpdatePhaseName = async (phaseId: string) => {
    if (!project || !editingPhaseName.trim()) return;
    try {
      await updatePhaseMutation.mutateAsync({
        projectId: project._id,
        phaseId,
        name: editingPhaseName.trim(),
      });
      setEditingPhaseId(null);
      setEditingPhaseName('');
      toast.success('Phase renamed');
    } catch {
      toast.error('Failed to rename phase');
    }
  };

  const handleDeletePhase = async (phaseId: string) => {
    if (!project) return;
    try {
      await deletePhaseMutation.mutateAsync({
        projectId: project._id,
        phaseId,
      });
      toast.success('Phase deleted');
    } catch {
      toast.error('Failed to delete phase');
    }
  };

  const getPhaseTaskCount = (phaseId: string) => {
    const phaseTasks = tasksByPhase[phaseId] || [];
    return {
      total: phaseTasks.length,
      completed: phaseTasks.filter((t) => t.status === 'completed').length,
    };
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !project) return;

    const defaultFileType = fileTypes.find((ft: FileTypeConfig) => ft.name === 'document') || fileTypes[0];
    if (!defaultFileType) {
      toast.error('No file types configured');
      return;
    }

    setIsUploading(true);
    try {
      await uploadFileMutation.mutateAsync({
        file,
        fileTypeId: defaultFileType._id,
        projectId: project._id,
        name: file.name,
      });
      toast.success('File uploaded');
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch {
      toast.error('Failed to upload file');
    } finally {
      setIsUploading(false);
    }
  };

  const handleDeleteFile = async (fileId: string) => {
    try {
      await deleteFileMutation.mutateAsync(fileId);
      toast.success('File deleted');
    } catch {
      toast.error('Failed to delete file');
    }
  };

  const getFileIcon = (mimeType: string) => {
    if (mimeType.startsWith('image/')) return FileImage;
    if (mimeType === 'application/pdf') return FilePdf;
    if (mimeType.includes('word') || mimeType.includes('document')) return FileDoc;
    if (mimeType.includes('text')) return FileText;
    return File;
  };

  const formatFileSize = (bytes: number) => {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  };

  const handleAddNote = async () => {
    if (!project || !newNote.trim()) return;
    try {
      await addCommentMutation.mutateAsync({
        projectId: project._id,
        content: newNote.trim(),
        isInternal: true,
      });
      setNewNote('');
      toast.success('Note added');
    } catch {
      toast.error('Failed to add note');
    }
  };

  const togglePhaseExpanded = (phaseId: string) => {
    setExpandedPhases((prev) => {
      const next = new Set(prev);
      if (next.has(phaseId)) {
        next.delete(phaseId);
      } else {
        next.add(phaseId);
      }
      return next;
    });
  };

  const contactName = project?.contact?.attributes
    ? `${project.contact.attributes.firstName || ''} ${project.contact.attributes.lastName || ''}`.trim()
    : null;

  const progressPercent = project?.progressPercent || 0;

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-border border-t-primary" />
      </div>
    );
  }

  if (!project) {
    return (
      <div className="flex flex-col items-center justify-center h-full gap-4">
        <p className="text-muted-foreground">Project not found</p>
        <Button onClick={() => navigate('/projects')}>Back to Projects</Button>
      </div>
    );
  }

  return (
    <div className="h-full flex flex-col bg-background">
      {/* Header */}
      <div className="border-b bg-card">
        <div className="px-6 py-4">
          {/* Back & Title Row */}
          <div className="flex items-center gap-4 mb-3">
            <button
              onClick={() => navigate('/projects')}
              className="p-2 -ml-2 rounded-lg hover:bg-muted transition-colors"
            >
              <ArrowLeft className="h-5 w-5" />
            </button>

            {isEditingTitle ? (
              <div className="flex items-center gap-2 flex-1">
                <input
                  ref={titleInputRef}
                  type="text"
                  value={editedTitle}
                  onChange={(e) => setEditedTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleTitleSave();
                    if (e.key === 'Escape') setIsEditingTitle(false);
                  }}
                  onBlur={handleTitleSave}
                  className="flex-1 text-2xl font-bold bg-transparent border-b-2 border-primary focus:outline-none"
                />
              </div>
            ) : (
              <button
                onClick={handleTitleEdit}
                className="group flex items-center gap-2 text-left hover:text-primary transition-colors"
              >
                <h1 className="text-2xl font-bold">{project.name}</h1>
                <PencilSimple className="h-4 w-4 opacity-0 group-hover:opacity-50 transition-opacity" />
              </button>
            )}
          </div>

          {/* Status & Info Row */}
          <div className="flex items-center gap-3 flex-wrap mb-4">
            <ProjectStatusBadge status={project.status} />
            {project.isClientVisible && (
              <Badge variant="secondary" size="sm">
                <Eye className="h-3 w-3 mr-1" />
                Client Visible
              </Badge>
            )}
            {contactName && (
              <Badge variant="outline" size="sm" className="text-primary">
                {contactName}
              </Badge>
            )}
            {project.targetDate && (
              <div className={cn(
                'flex items-center gap-1 text-sm',
                new Date(project.targetDate) < new Date() && project.status !== 'completed'
                  ? 'text-destructive'
                  : 'text-muted-foreground'
              )}>
                <CalendarCheck className="h-4 w-4" />
                Due {format(new Date(project.targetDate), 'MMM d, yyyy')}
              </div>
            )}
          </div>

          {/* Quick Status Actions */}
          <div className="flex items-center gap-2 mb-4">
            {(['planning', 'active', 'blocked', 'completed'] as const).map((status) => (
              <button
                key={status}
                onClick={() => handleStatusChange(status)}
                disabled={project.status === status}
                className={cn(
                  'px-3 py-1.5 text-sm rounded-lg font-medium transition-colors',
                  project.status === status
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-muted hover:bg-muted/80 text-muted-foreground'
                )}
              >
                {status.charAt(0).toUpperCase() + status.slice(1)}
              </button>
            ))}
          </div>

          {/* Progress Bar */}
          <div className="max-w-md">
            <div className="flex items-center justify-between text-sm mb-1">
              <span className="text-muted-foreground">Progress</span>
              <div className="flex items-center gap-2">
                <CheckCircle className="h-4 w-4 text-green-500" />
                <span>{project.completedTasks || 0}/{project.totalTasks || 0} tasks</span>
                <span className="font-medium">{progressPercent}%</span>
              </div>
            </div>
            <div className="h-2 bg-muted rounded-full overflow-hidden">
              <div
                className={cn(
                  'h-full rounded-full transition-all',
                  progressPercent === 100 ? 'bg-green-500' : 'bg-primary'
                )}
                style={{ width: `${progressPercent}%` }}
              />
            </div>
          </div>
        </div>

        {/* Tabs */}
        <div className="flex border-t px-6">
          {(['overview', 'phases', 'files', 'notes'] as const).map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={cn(
                'px-4 py-3 text-sm font-medium border-b-2 -mb-px transition-colors',
                activeTab === tab
                  ? 'border-primary text-primary'
                  : 'border-transparent text-muted-foreground hover:text-foreground'
              )}
            >
              {tab === 'overview' && 'Activity'}
              {tab === 'phases' && `Phases & Tasks${project.phases?.length ? ` (${project.phases.length})` : ''}`}
              {tab === 'files' && `Files${files.length ? ` (${files.length})` : ''}`}
              {tab === 'notes' && `Sticky Notes${internalNotes.length ? ` (${internalNotes.length})` : ''}`}
            </button>
          ))}
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 overflow-y-auto">
        {/* Overview / Activity Tab */}
        {activeTab === 'overview' && (
          <div className="p-6 max-w-4xl">
            {/* Project Health */}
            {(() => {
              const now = new Date();
              const overdueTasks = (tasks || []).filter(
                (t) => t.dueAt && new Date(t.dueAt) < now && t.status !== 'completed'
              );
              const blockedTasks = (tasks || []).filter((t) => t.status === 'blocked');
              const isOverdue = project.targetDate && new Date(project.targetDate) < now &&
                                project.status !== 'completed' && project.status !== 'archived';
              const health = blockedTasks.length > 0 || overdueTasks.length > 3 ? 'at_risk' :
                             isOverdue || overdueTasks.length > 0 ? 'behind' : 'on_track';

              return (
                <div className={cn(
                  'flex items-center gap-3 p-4 rounded-lg border mb-6',
                  health === 'on_track' && 'bg-green-500/5 border-green-500/20',
                  health === 'behind' && 'bg-amber-500/5 border-amber-500/20',
                  health === 'at_risk' && 'bg-red-500/5 border-red-500/20'
                )}>
                  {health === 'on_track' && <TrendUp className="h-6 w-6 text-green-500" weight="duotone" />}
                  {health === 'behind' && <Warning className="h-6 w-6 text-amber-500" weight="duotone" />}
                  {health === 'at_risk' && <Lightning className="h-6 w-6 text-red-500" weight="duotone" />}
                  <div>
                    <p className={cn(
                      'font-medium',
                      health === 'on_track' && 'text-green-700 dark:text-green-400',
                      health === 'behind' && 'text-amber-700 dark:text-amber-400',
                      health === 'at_risk' && 'text-red-700 dark:text-red-400'
                    )}>
                      {health === 'on_track' && 'On Track'}
                      {health === 'behind' && 'Running Behind'}
                      {health === 'at_risk' && 'At Risk'}
                    </p>
                    <p className="text-sm text-muted-foreground">
                      {health === 'on_track' && 'Project is progressing well'}
                      {health === 'behind' && `${overdueTasks.length} overdue task${overdueTasks.length !== 1 ? 's' : ''}`}
                      {health === 'at_risk' && `${blockedTasks.length} blocked, ${overdueTasks.length} overdue`}
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* Activity Feed */}
            <h2 className="text-lg font-semibold mb-4">Recent Activity</h2>
            {activity?.length === 0 ? (
              <div className="text-center py-12 text-muted-foreground border rounded-lg">
                <Clock className="h-10 w-10 mx-auto mb-3 opacity-50" />
                <p>No activity yet</p>
              </div>
            ) : (
              <div className="space-y-4">
                {activity?.map((item: ProjectActivityWithActor) => (
                  <div key={item._id} className="flex gap-4 p-4 rounded-lg border bg-card">
                    <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <span className="text-sm font-medium text-primary">
                        {item.actor?.firstName?.[0]}{item.actor?.lastName?.[0]}
                      </span>
                    </div>
                    <div className="flex-1">
                      <p>
                        <span className="font-medium">
                          {item.actor?.firstName} {item.actor?.lastName}
                        </span>{' '}
                        <span className="text-muted-foreground">
                          {formatActivityAction(item.action, item.oldValue, item.newValue)}
                        </span>
                      </p>
                      <p className="text-sm text-muted-foreground mt-1">
                        {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                      </p>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Phases & Tasks Tab */}
        {activeTab === 'phases' && (
          <div className="p-6">
            <div className="max-w-4xl">
              {/* Add Phase */}
              <div className="flex gap-2 mb-6">
                <input
                  type="text"
                  value={newPhaseName}
                  onChange={(e) => setNewPhaseName(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddPhase();
                    }
                  }}
                  placeholder="Add a new phase..."
                  className="flex-1 px-4 py-2 border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <Button
                  onClick={handleAddPhase}
                  disabled={!newPhaseName.trim() || addPhaseMutation.isPending}
                >
                  <Plus className="h-4 w-4 mr-2" />
                  Add Phase
                </Button>
              </div>

              {/* Phases with Tasks */}
              <div className="space-y-4">
                {(!project.phases || project.phases.length === 0) && (!tasks || tasks.length === 0) ? (
                  <div className="text-center py-12 text-muted-foreground border rounded-lg">
                    <Flag className="h-10 w-10 mx-auto mb-3 opacity-50" />
                    <p>No phases yet</p>
                    <p className="text-sm mt-1">Add phases to organize your project workflow</p>
                  </div>
                ) : (
                  <>
                    {/* Phases */}
                    {[...(project.phases || [])]
                      .sort((a, b) => a.order - b.order)
                      .map((phase: ProjectPhase) => {
                        const phaseTasks = tasksByPhase[phase.id] || [];
                        const taskCount = getPhaseTaskCount(phase.id);
                        const progress = taskCount.total > 0
                          ? Math.round((taskCount.completed / taskCount.total) * 100)
                          : 0;
                        const isExpanded = expandedPhases.has(phase.id);

                        return (
                          <div
                            key={phase.id}
                            className={cn(
                              'border rounded-lg overflow-hidden',
                              phase.status === 'completed' && 'bg-green-500/5 border-green-500/20',
                              phase.status === 'in_progress' && 'bg-primary/5 border-primary/20',
                              phase.status === 'pending' && 'bg-muted/30'
                            )}
                          >
                            {/* Phase Header */}
                            <div
                              className="flex items-center gap-3 p-4 cursor-pointer hover:bg-muted/50 transition-colors"
                              onClick={() => togglePhaseExpanded(phase.id)}
                            >
                              <button className="p-1">
                                {isExpanded ? (
                                  <CaretDown className="h-4 w-4" />
                                ) : (
                                  <CaretRight className="h-4 w-4" />
                                )}
                              </button>

                              <div className={cn(
                                'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium',
                                phase.status === 'completed' && 'bg-green-500 text-white',
                                phase.status === 'in_progress' && 'bg-primary text-primary-foreground',
                                phase.status === 'pending' && 'bg-muted text-muted-foreground'
                              )}>
                                {phase.status === 'completed' ? (
                                  <Check className="h-4 w-4" weight="bold" />
                                ) : (
                                  phase.order
                                )}
                              </div>

                              <div className="flex-1 min-w-0">
                                {editingPhaseId === phase.id ? (
                                  <div className="flex gap-2" onClick={(e) => e.stopPropagation()}>
                                    <input
                                      type="text"
                                      value={editingPhaseName}
                                      onChange={(e) => setEditingPhaseName(e.target.value)}
                                      onKeyDown={(e) => {
                                        if (e.key === 'Enter') handleUpdatePhaseName(phase.id);
                                        if (e.key === 'Escape') {
                                          setEditingPhaseId(null);
                                          setEditingPhaseName('');
                                        }
                                      }}
                                      className="flex-1 px-2 py-1 text-sm border rounded bg-background"
                                      autoFocus
                                    />
                                    <Button size="sm" variant="ghost" onClick={() => handleUpdatePhaseName(phase.id)}>
                                      <Check className="h-4 w-4" />
                                    </Button>
                                  </div>
                                ) : (
                                  <div className="flex items-center gap-2">
                                    <h3 className={cn(
                                      'font-medium',
                                      phase.status === 'completed' && 'line-through text-muted-foreground'
                                    )}>
                                      {phase.name}
                                    </h3>
                                    <Badge
                                      variant={
                                        phase.status === 'completed' ? 'success' :
                                        phase.status === 'in_progress' ? 'warning' : 'secondary'
                                      }
                                      size="sm"
                                    >
                                      {phase.status === 'in_progress' ? 'In Progress' :
                                       phase.status.charAt(0).toUpperCase() + phase.status.slice(1)}
                                    </Badge>
                                  </div>
                                )}

                                <div className="flex items-center gap-4 mt-1">
                                  {taskCount.total > 0 && (
                                    <span className="text-sm text-muted-foreground">
                                      {taskCount.completed}/{taskCount.total} tasks ({progress}%)
                                    </span>
                                  )}
                                  {phase.dueDate && (
                                    <span className={cn(
                                      'flex items-center gap-1 text-sm',
                                      new Date(phase.dueDate) < new Date() && phase.status !== 'completed'
                                        ? 'text-destructive'
                                        : 'text-muted-foreground'
                                    )}>
                                      <Clock className="h-3 w-3" />
                                      Due {format(new Date(phase.dueDate), 'MMM d')}
                                    </span>
                                  )}
                                </div>
                              </div>

                              {/* Phase Actions */}
                              <div className="flex items-center gap-1" onClick={(e) => e.stopPropagation()}>
                                {phase.status === 'pending' && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleUpdatePhaseStatus(phase.id, 'in_progress')}
                                    title="Start phase"
                                  >
                                    <Play className="h-4 w-4" />
                                  </Button>
                                )}
                                {phase.status === 'in_progress' && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleUpdatePhaseStatus(phase.id, 'completed')}
                                    title="Complete phase"
                                  >
                                    <Check className="h-4 w-4" />
                                  </Button>
                                )}
                                {phase.status === 'completed' && (
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleUpdatePhaseStatus(phase.id, 'in_progress')}
                                    title="Reopen phase"
                                  >
                                    <Play className="h-4 w-4" />
                                  </Button>
                                )}
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => {
                                    setEditingPhaseId(phase.id);
                                    setEditingPhaseName(phase.name);
                                  }}
                                  title="Edit phase"
                                >
                                  <PencilSimple className="h-4 w-4" />
                                </Button>
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleDeletePhase(phase.id)}
                                  className="text-destructive hover:text-destructive"
                                  title="Delete phase"
                                >
                                  <Trash className="h-4 w-4" />
                                </Button>
                              </div>
                            </div>

                            {/* Phase Tasks */}
                            {isExpanded && (
                              <div className="border-t bg-background/50">
                                <div className="p-4 space-y-2">
                                  {phaseTasks.length === 0 ? (
                                    <p className="text-sm text-muted-foreground text-center py-4">
                                      No tasks in this phase
                                    </p>
                                  ) : (
                                    phaseTasks.map((task: ProjectTask) => (
                                      <ProjectTaskCard
                                        key={task._id}
                                        task={task}
                                        onToggleComplete={() => handleToggleTaskComplete(task)}
                                        onDelete={() => handleDeleteTask(task)}
                                      />
                                    ))
                                  )}

                                  {/* Add Task to Phase */}
                                  {addingTaskToPhase === phase.id ? (
                                    <div className="flex gap-2 mt-2">
                                      <input
                                        type="text"
                                        value={newPhaseTaskTitle}
                                        onChange={(e) => setNewPhaseTaskTitle(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') handleAddTask(phase.id);
                                          if (e.key === 'Escape') {
                                            setAddingTaskToPhase(null);
                                            setNewPhaseTaskTitle('');
                                          }
                                        }}
                                        placeholder="Task title..."
                                        className="flex-1 px-3 py-2 text-sm border rounded bg-background"
                                        autoFocus
                                      />
                                      <Button size="sm" onClick={() => handleAddTask(phase.id)}>
                                        Add
                                      </Button>
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => {
                                          setAddingTaskToPhase(null);
                                          setNewPhaseTaskTitle('');
                                        }}
                                      >
                                        <X className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  ) : (
                                    <button
                                      onClick={() => setAddingTaskToPhase(phase.id)}
                                      className="flex items-center gap-2 w-full p-2 text-sm text-muted-foreground hover:text-foreground hover:bg-muted rounded transition-colors"
                                    >
                                      <Plus className="h-4 w-4" />
                                      Add task to this phase
                                    </button>
                                  )}
                                </div>
                              </div>
                            )}
                          </div>
                        );
                      })}

                    {/* Unassigned Tasks */}
                    {tasksByPhase['unassigned']?.length > 0 && (
                      <div className="border rounded-lg overflow-hidden">
                        <div
                          className="flex items-center gap-3 p-4 cursor-pointer hover:bg-muted/50 transition-colors bg-muted/30"
                          onClick={() => togglePhaseExpanded('unassigned')}
                        >
                          <button className="p-1">
                            {expandedPhases.has('unassigned') ? (
                              <CaretDown className="h-4 w-4" />
                            ) : (
                              <CaretRight className="h-4 w-4" />
                            )}
                          </button>
                          <ListChecks className="h-5 w-5 text-muted-foreground" />
                          <div className="flex-1">
                            <h3 className="font-medium">Unassigned Tasks</h3>
                            <p className="text-sm text-muted-foreground">
                              {tasksByPhase['unassigned'].length} task{tasksByPhase['unassigned'].length !== 1 ? 's' : ''}
                            </p>
                          </div>
                        </div>
                        {expandedPhases.has('unassigned') && (
                          <div className="border-t bg-background/50 p-4 space-y-2">
                            {tasksByPhase['unassigned'].map((task: ProjectTask) => (
                              <ProjectTaskCard
                                key={task._id}
                                task={task}
                                onToggleComplete={() => handleToggleTaskComplete(task)}
                                onDelete={() => handleDeleteTask(task)}
                              />
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Quick Add Task (unassigned) */}
              <div className="mt-6 flex gap-2">
                <input
                  type="text"
                  value={newTaskTitle}
                  onChange={(e) => setNewTaskTitle(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddTask();
                    }
                  }}
                  placeholder="Quick add task (no phase)..."
                  className="flex-1 px-4 py-2 border rounded-lg bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                />
                <Button
                  onClick={() => handleAddTask()}
                  disabled={!newTaskTitle.trim() || createTaskMutation.isPending}
                  variant="outline"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}

        {/* Files Tab */}
        {activeTab === 'files' && (
          <div className="p-6">
            <div className="max-w-4xl">
              {/* Upload Button */}
              <div className="mb-6">
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <Button
                  onClick={() => fileInputRef.current?.click()}
                  disabled={isUploading}
                >
                  <UploadSimple className="h-4 w-4 mr-2" />
                  {isUploading ? 'Uploading...' : 'Upload File'}
                </Button>
              </div>

              {/* Files Grid */}
              {files.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground border rounded-lg">
                  <FolderOpen className="h-10 w-10 mx-auto mb-3 opacity-50" />
                  <p>No files yet</p>
                  <p className="text-sm mt-1">Upload files to attach them to this project</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                  {files.map((file: FileType) => {
                    const FileIcon = getFileIcon(file.mimeType);
                    return (
                      <div
                        key={file._id}
                        className="group flex items-center gap-3 p-4 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                      >
                        <div className={cn(
                          'flex-shrink-0 w-12 h-12 rounded-lg flex items-center justify-center',
                          file.mimeType.startsWith('image/') && 'bg-purple-500/10 text-purple-500',
                          file.mimeType === 'application/pdf' && 'bg-red-500/10 text-red-500',
                          file.mimeType.includes('word') && 'bg-blue-500/10 text-blue-500',
                          !file.mimeType.startsWith('image/') && file.mimeType !== 'application/pdf' && !file.mimeType.includes('word') && 'bg-muted text-muted-foreground'
                        )}>
                          <FileIcon className="h-6 w-6" weight="duotone" />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-medium truncate">{file.name}</p>
                          <div className="flex items-center gap-2 text-xs text-muted-foreground">
                            <span>{formatFileSize(file.sizeBytes)}</span>
                            <span>•</span>
                            <span>{formatDistanceToNow(new Date(file.createdAt), { addSuffix: true })}</span>
                          </div>
                        </div>
                        <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => window.open(`/api/v1/files/${file._id}/download`, '_blank')}
                            title="Download"
                          >
                            <DownloadSimple className="h-4 w-4" />
                          </Button>
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleDeleteFile(file._id)}
                            className="text-destructive hover:text-destructive"
                            title="Delete"
                          >
                            <Trash className="h-4 w-4" />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* Sticky Notes Tab */}
        {activeTab === 'notes' && (
          <div className="p-6">
            <div className="max-w-5xl">
              {/* Add Note */}
              <div className="mb-6">
                <div className="flex gap-2 mb-2">
                  {STICKY_COLORS.map((color, idx) => (
                    <button
                      key={idx}
                      onClick={() => setSelectedNoteColor(idx)}
                      className={cn(
                        'w-6 h-6 rounded border-2 transition-all',
                        color.bg,
                        selectedNoteColor === idx ? 'border-foreground scale-110' : 'border-transparent'
                      )}
                    />
                  ))}
                </div>
                <div className="flex gap-2">
                  <textarea
                    value={newNote}
                    onChange={(e) => setNewNote(e.target.value)}
                    placeholder="Write a sticky note..."
                    rows={3}
                    className={cn(
                      'flex-1 px-4 py-3 border rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-ring',
                      STICKY_COLORS[selectedNoteColor].bg,
                      STICKY_COLORS[selectedNoteColor].border,
                      STICKY_COLORS[selectedNoteColor].text
                    )}
                  />
                  <Button
                    onClick={handleAddNote}
                    disabled={!newNote.trim() || addCommentMutation.isPending}
                    className="self-end"
                  >
                    <Note className="h-4 w-4 mr-2" />
                    Add Note
                  </Button>
                </div>
              </div>

              {/* Notes Grid */}
              {internalNotes.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground border rounded-lg">
                  <Note className="h-10 w-10 mx-auto mb-3 opacity-50" />
                  <p>No sticky notes yet</p>
                  <p className="text-sm mt-1">Add notes to keep track of important information</p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                  {internalNotes.map((note: ProjectComment, idx) => {
                    const colorIdx = idx % STICKY_COLORS.length;
                    const color = STICKY_COLORS[colorIdx];
                    return (
                      <div
                        key={note._id}
                        className={cn(
                          'p-4 rounded-lg border shadow-sm transform hover:-rotate-1 hover:shadow-md transition-all',
                          color.bg,
                          color.border
                        )}
                        style={{ minHeight: '150px' }}
                      >
                        <p className={cn('text-sm whitespace-pre-wrap', color.text)}>
                          {note.content}
                        </p>
                        <div className={cn('mt-4 pt-2 border-t flex items-center gap-2 text-xs', color.border, color.text, 'opacity-70')}>
                          <span className="font-medium">
                            {note.author?.firstName} {note.author?.lastName?.[0]}.
                          </span>
                          <span>•</span>
                          <span>{formatDistanceToNow(new Date(note.createdAt), { addSuffix: true })}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function formatActivityAction(action: string, oldValue?: string, newValue?: string): string {
  switch (action) {
    case 'created':
      return 'created this project';
    case 'status_changed':
      return `changed status from ${oldValue} to ${newValue}`;
    case 'owner_changed':
      return 'changed the project owner';
    case 'task_added':
      return 'added a task';
    case 'task_completed':
      return 'completed a task';
    case 'task_status_changed':
      return 'updated task status';
    case 'phase_added':
      return 'added a phase';
    case 'phase_completed':
      return 'completed a phase';
    case 'milestone_added':
      return 'added a milestone';
    case 'milestone_completed':
      return 'completed a milestone';
    case 'comment_added':
      return 'added a comment';
    case 'comment_internal':
      return 'added an internal note';
    default:
      return action;
  }
}
