import { useState, useRef } from 'react';
import { formatDistanceToNow, format } from 'date-fns';
import { RightDrawer, DrawerSection, DrawerField } from '../ui/RightDrawer';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import ProjectStatusBadge from './ProjectStatusBadge';
import ProjectTaskCard from './ProjectTaskCard';
import {
  useProject,
  useUpdateProject,
  useProjectTasks,
  useProjectComments,
  useAddProjectComment,
  useProjectActivity,
  useCreateProjectTask,
  useUpdateProjectTask,
  useAddPhase,
  useUpdatePhase,
  useDeletePhase,
  type ProjectComment,
  type ProjectTask,
  type ProjectActivityWithActor,
} from '../../services/projects.api';
import { useFiles, useUploadFile, useDeleteFile, useFileTypes } from '../../services/files.api';
import { useMeetings, type Meeting } from '../../services/meetings.api';
import { useDeals, type Deal } from '../../services/deals.api';
import { useUsers } from '../../services/settings.api';
import { useAuthStore } from '../../stores/authStore';
import { toast } from '../../stores/notificationStore';
import { cn } from '../../lib/utils';
import type { ProjectStatus, ProjectPhase, File as FileType, FileTypeConfig } from '@standard/shared';
import {
  Clock,
  Tag,
  ChatCircle,
  PaperPlaneTilt,
  Plus,
  Eye,
  EyeSlash,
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
  Funnel,
  StackSimple,
  ChartLine,
  Warning,
  CalendarCheck,
  UsersThree,
  TrendUp,
  Lightning,
  User,
  Buildings,
  Handshake,
  CalendarBlank,
  ArrowSquareOut,
  CurrencyDollar,
} from '@phosphor-icons/react';

interface ProjectDrawerProps {
  projectId: string | null;
  onClose: () => void;
}

type TabType = 'overview' | 'details' | 'phases' | 'tasks' | 'files' | 'notes' | 'comments' | 'relationships' | 'activity';

export default function ProjectDrawer({ projectId, onClose }: ProjectDrawerProps) {
  const [activeTab, setActiveTab] = useState<TabType>('overview');
  const [newComment, setNewComment] = useState('');
  const [newTaskTitle, setNewTaskTitle] = useState('');
  const [newPhaseName, setNewPhaseName] = useState('');
  const [editingPhaseId, setEditingPhaseId] = useState<string | null>(null);
  const [editingPhaseName, setEditingPhaseName] = useState('');
  const [isUploading, setIsUploading] = useState(false);
  const [newNote, setNewNote] = useState('');
  const [taskFilter, setTaskFilter] = useState<'all' | 'my_tasks' | 'overdue' | 'high_priority'>('all');
  const [taskGroupBy, setTaskGroupBy] = useState<'none' | 'phase' | 'status'>('none');
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [editedTitle, setEditedTitle] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const titleInputRef = useRef<HTMLInputElement>(null);

  const { data: project, isLoading } = useProject(projectId || '');
  const { data: tasks } = useProjectTasks(projectId || '');
  const { data: comments } = useProjectComments(projectId || '');
  const { data: activity } = useProjectActivity(projectId || '');
  const { data: usersData } = useUsers();
  const { data: filesData } = useFiles({ projectId: projectId || undefined });
  const { data: fileTypesData } = useFileTypes();
  const { data: meetingsData } = useMeetings({ contactId: project?.contact?._id });
  const { data: dealsData } = useDeals({ contactId: project?.contact?._id });

  const updateProjectMutation = useUpdateProject();
  const addCommentMutation = useAddProjectComment();
  const createTaskMutation = useCreateProjectTask();
  const updateTaskMutation = useUpdateProjectTask();
  const addPhaseMutation = useAddPhase();
  const updatePhaseMutation = useUpdatePhase();
  const deletePhaseMutation = useDeletePhase();
  const uploadFileMutation = useUploadFile();
  const deleteFileMutation = useDeleteFile();

  const currentUser = useAuthStore((state) => state.user);
  const users = usersData?.users || [];
  const files = filesData?.files || [];
  const fileTypes = fileTypesData || [];
  const relatedMeetings = meetingsData?.meetings || [];
  const relatedDeals = dealsData?.deals || [];

  // Filter tasks based on current filter
  const filteredTasks = (tasks || []).filter((task) => {
    if (taskFilter === 'my_tasks') {
      return task.assignedToUser?._id === currentUser?._id;
    }
    if (taskFilter === 'overdue') {
      return task.dueAt && new Date(task.dueAt) < new Date() && task.status !== 'completed';
    }
    if (taskFilter === 'high_priority') {
      return task.priority === 'high' || task.priority === 'urgent';
    }
    return true;
  });

  // Group tasks by phase or status
  const groupedTasks = (() => {
    if (taskGroupBy === 'none') {
      return { '': filteredTasks };
    }
    if (taskGroupBy === 'phase') {
      const groups: Record<string, ProjectTask[]> = { 'No Phase': [] };
      project?.phases?.forEach((phase) => {
        groups[phase.name] = [];
      });
      filteredTasks.forEach((task) => {
        const phaseName = project?.phases?.find((p) => p.id === task.phaseId)?.name || 'No Phase';
        if (!groups[phaseName]) groups[phaseName] = [];
        groups[phaseName].push(task);
      });
      return groups;
    }
    if (taskGroupBy === 'status') {
      const groups: Record<string, ProjectTask[]> = {
        'Pending': [],
        'In Progress': [],
        'Completed': [],
        'Blocked': [],
      };
      filteredTasks.forEach((task) => {
        const statusLabel = task.status === 'in_progress' ? 'In Progress' :
                           task.status.charAt(0).toUpperCase() + task.status.slice(1);
        if (!groups[statusLabel]) groups[statusLabel] = [];
        groups[statusLabel].push(task);
      });
      return groups;
    }
    return { '': filteredTasks };
  })();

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

  const handleOwnerChange = async (ownerId: string) => {
    if (!project || !ownerId) return;
    try {
      await updateProjectMutation.mutateAsync({ _id: project._id, ownerId });
      toast.success('Owner updated');
    } catch {
      toast.error('Failed to update owner');
    }
  };

  const handleAddComment = async () => {
    if (!project || !newComment.trim()) return;
    try {
      await addCommentMutation.mutateAsync({
        projectId: project._id,
        content: newComment.trim(),
        isInternal: false, // Comments are public, notes are internal
      });
      setNewComment('');
      toast.success('Comment added');
    } catch {
      toast.error('Failed to add comment');
    }
  };

  const handleAddTask = async () => {
    if (!project || !newTaskTitle.trim()) return;
    try {
      await createTaskMutation.mutateAsync({
        projectId: project._id,
        title: newTaskTitle.trim(),
      });
      setNewTaskTitle('');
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
    if (!tasks) return { total: 0, completed: 0 };
    const phaseTasks = tasks.filter((t) => t.phaseId === phaseId);
    return {
      total: phaseTasks.length,
      completed: phaseTasks.filter((t) => t.status === 'completed').length,
    };
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !project) return;

    // Get default file type (first one, or document type if available)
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
      // Reset file input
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
        isInternal: true, // Notes are always internal
      });
      setNewNote('');
      toast.success('Note added');
    } catch {
      toast.error('Failed to add note');
    }
  };

  // Filter comments into notes (internal) and comments (public)
  const internalNotes = comments?.filter((c) => c.isInternal) || [];
  const publicComments = comments?.filter((c) => !c.isInternal) || [];

  const contactName = project?.contact?.attributes
    ? `${project.contact.attributes.firstName || ''} ${project.contact.attributes.lastName || ''}`.trim()
    : null;

  const progressPercent = project?.progressPercent || 0;

  return (
    <RightDrawer
      open={!!projectId}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={project?.name || 'Loading...'}
      isLoading={isLoading}
      width="wide"
    >
      {project && (
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="px-4 pb-4 border-b">
            {/* Editable Title */}
            <div className="mb-3">
              {isEditingTitle ? (
                <div className="flex items-center gap-2">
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
                    className="flex-1 text-lg font-semibold bg-transparent border-b-2 border-primary focus:outline-none"
                  />
                </div>
              ) : (
                <button
                  onClick={handleTitleEdit}
                  className="group flex items-center gap-2 text-left hover:text-primary transition-colors"
                >
                  <h2 className="text-lg font-semibold">{project.name}</h2>
                  <PencilSimple className="h-3.5 w-3.5 opacity-0 group-hover:opacity-50 transition-opacity" />
                </button>
              )}
            </div>

            {/* Status & Tags Row */}
            <div className="flex items-center gap-2 flex-wrap mb-3">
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
            </div>

            {/* Quick Status Actions */}
            <div className="flex items-center gap-1 mb-3">
              {(['planning', 'active', 'blocked', 'completed'] as const).map((status) => (
                <button
                  key={status}
                  onClick={() => handleStatusChange(status)}
                  disabled={project.status === status}
                  className={cn(
                    'px-2 py-1 text-xs rounded-md transition-colors',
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
            <div>
              <div className="flex items-center justify-between text-xs mb-1">
                <span className="text-muted-foreground">Progress</span>
                <span className="font-medium">{progressPercent}%</span>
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
              <div className="flex items-center gap-2 mt-1 text-xs text-muted-foreground">
                <CheckCircle className="h-3 w-3 text-green-500" />
                <span>{project.completedTasks || 0} / {project.totalTasks || 0} tasks</span>
              </div>
            </div>
          </div>

          {/* Tabs */}
          <div className="flex border-b px-4 overflow-x-auto">
            {(['overview', 'details', 'phases', 'tasks', 'files', 'notes', 'comments', 'relationships', 'activity'] as const).map((tab) => {
              const internalNotes = comments?.filter((c) => c.isInternal) || [];
              const publicComments = comments?.filter((c) => !c.isInternal) || [];
              return (
                <button
                  key={tab}
                  onClick={() => setActiveTab(tab)}
                  className={cn(
                    'px-3 py-2 text-sm font-medium border-b-2 -mb-px transition-colors whitespace-nowrap',
                    activeTab === tab
                      ? 'border-primary text-primary'
                      : 'border-transparent text-muted-foreground hover:text-foreground'
                  )}
                >
                  {tab.charAt(0).toUpperCase() + tab.slice(1)}
                  {tab === 'phases' && project.phases && project.phases.length > 0 && (
                    <span className="ml-1.5 text-xs bg-muted px-1.5 py-0.5 rounded-full">
                      {project.phases.length}
                    </span>
                  )}
                  {tab === 'tasks' && tasks && tasks.length > 0 && (
                    <span className="ml-1.5 text-xs bg-muted px-1.5 py-0.5 rounded-full">
                      {tasks.length}
                    </span>
                  )}
                  {tab === 'files' && files.length > 0 && (
                    <span className="ml-1.5 text-xs bg-muted px-1.5 py-0.5 rounded-full">
                      {files.length}
                    </span>
                  )}
                  {tab === 'notes' && internalNotes.length > 0 && (
                    <span className="ml-1.5 text-xs bg-muted px-1.5 py-0.5 rounded-full">
                      {internalNotes.length}
                    </span>
                  )}
                  {tab === 'comments' && publicComments.length > 0 && (
                    <span className="ml-1.5 text-xs bg-muted px-1.5 py-0.5 rounded-full">
                      {publicComments.length}
                    </span>
                  )}
                  {tab === 'relationships' && (project.contact || project.company || relatedDeals.length > 0 || relatedMeetings.length > 0) && (
                    <span className="ml-1.5 text-xs bg-muted px-1.5 py-0.5 rounded-full">
                      {(project.contact ? 1 : 0) + (project.company ? 1 : 0) + relatedDeals.length + relatedMeetings.length}
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto">
            {activeTab === 'overview' && (
              <div className="p-4 space-y-4">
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
                      'flex items-center gap-3 p-3 rounded-lg border',
                      health === 'on_track' && 'bg-green-500/5 border-green-500/20',
                      health === 'behind' && 'bg-amber-500/5 border-amber-500/20',
                      health === 'at_risk' && 'bg-red-500/5 border-red-500/20'
                    )}>
                      {health === 'on_track' && <TrendUp className="h-5 w-5 text-green-500" weight="duotone" />}
                      {health === 'behind' && <Warning className="h-5 w-5 text-amber-500" weight="duotone" />}
                      {health === 'at_risk' && <Lightning className="h-5 w-5 text-red-500" weight="duotone" />}
                      <div>
                        <p className={cn(
                          'text-sm font-medium',
                          health === 'on_track' && 'text-green-700 dark:text-green-400',
                          health === 'behind' && 'text-amber-700 dark:text-amber-400',
                          health === 'at_risk' && 'text-red-700 dark:text-red-400'
                        )}>
                          {health === 'on_track' && 'On Track'}
                          {health === 'behind' && 'Running Behind'}
                          {health === 'at_risk' && 'At Risk'}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          {health === 'on_track' && 'Project is progressing well'}
                          {health === 'behind' && `${overdueTasks.length} overdue task${overdueTasks.length !== 1 ? 's' : ''}`}
                          {health === 'at_risk' && `${blockedTasks.length} blocked, ${overdueTasks.length} overdue`}
                        </p>
                      </div>
                    </div>
                  );
                })()}

                {/* Key Metrics */}
                <div className="grid grid-cols-2 gap-3">
                  {/* Tasks Progress */}
                  <div className="p-3 rounded-lg border bg-card">
                    <div className="flex items-center gap-2 text-muted-foreground mb-2">
                      <ListChecks className="h-4 w-4" />
                      <span className="text-xs">Tasks</span>
                    </div>
                    <p className="text-2xl font-semibold">{project.completedTasks || 0}/{project.totalTasks || 0}</p>
                    <p className="text-xs text-muted-foreground">completed</p>
                  </div>

                  {/* Progress */}
                  <div className="p-3 rounded-lg border bg-card">
                    <div className="flex items-center gap-2 text-muted-foreground mb-2">
                      <ChartLine className="h-4 w-4" />
                      <span className="text-xs">Progress</span>
                    </div>
                    <p className="text-2xl font-semibold">{progressPercent}%</p>
                    <p className="text-xs text-muted-foreground">complete</p>
                  </div>

                  {/* Days Remaining */}
                  <div className="p-3 rounded-lg border bg-card">
                    <div className="flex items-center gap-2 text-muted-foreground mb-2">
                      <CalendarCheck className="h-4 w-4" />
                      <span className="text-xs">Deadline</span>
                    </div>
                    {project.targetDate ? (
                      <>
                        <p className={cn(
                          'text-2xl font-semibold',
                          new Date(project.targetDate) < new Date() && project.status !== 'completed' && 'text-destructive'
                        )}>
                          {Math.ceil((new Date(project.targetDate).getTime() - new Date().getTime()) / (1000 * 60 * 60 * 24))}
                        </p>
                        <p className="text-xs text-muted-foreground">days left</p>
                      </>
                    ) : (
                      <p className="text-sm text-muted-foreground">No deadline</p>
                    )}
                  </div>

                  {/* Team Size */}
                  <div className="p-3 rounded-lg border bg-card">
                    <div className="flex items-center gap-2 text-muted-foreground mb-2">
                      <UsersThree className="h-4 w-4" />
                      <span className="text-xs">Team</span>
                    </div>
                    <p className="text-2xl font-semibold">{project.team ? 1 : 0}</p>
                    <p className="text-xs text-muted-foreground">team assigned</p>
                  </div>
                </div>

                {/* Phase Progress */}
                {project.phases && project.phases.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-3">Phase Progress</h4>
                    <div className="space-y-2">
                      {project.phases.map((phase, idx) => {
                        const phaseTaskCount = getPhaseTaskCount(phase.id);
                        const phaseProgress = phaseTaskCount.total > 0
                          ? Math.round((phaseTaskCount.completed / phaseTaskCount.total) * 100)
                          : 0;
                        return (
                          <div key={phase.id} className="flex items-center gap-3">
                            <div className={cn(
                              'flex-shrink-0 w-6 h-6 rounded-full flex items-center justify-center text-xs font-medium',
                              phase.status === 'completed' && 'bg-green-500 text-white',
                              phase.status === 'in_progress' && 'bg-primary text-primary-foreground',
                              phase.status === 'pending' && 'bg-muted text-muted-foreground'
                            )}>
                              {phase.status === 'completed' ? <Check className="h-3 w-3" /> : idx + 1}
                            </div>
                            <div className="flex-1 min-w-0">
                              <div className="flex items-center justify-between mb-1">
                                <span className="text-xs truncate">{phase.name}</span>
                                <span className="text-xs text-muted-foreground">{phaseProgress}%</span>
                              </div>
                              <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                                <div
                                  className={cn(
                                    'h-full rounded-full transition-all',
                                    phaseProgress === 100 ? 'bg-green-500' : 'bg-primary'
                                  )}
                                  style={{ width: `${phaseProgress}%` }}
                                />
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Recent Activity */}
                {activity && activity.length > 0 && (
                  <div>
                    <h4 className="text-sm font-medium mb-3">Recent Activity</h4>
                    <div className="space-y-2">
                      {activity.slice(0, 5).map((item: ProjectActivityWithActor) => (
                        <div key={item._id} className="flex gap-2 text-xs">
                          <div className="w-5 h-5 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                            <Clock className="h-2.5 w-2.5" />
                          </div>
                          <div className="flex-1">
                            <span className="font-medium">{item.actor?.firstName}</span>{' '}
                            <span className="text-muted-foreground">
                              {formatActivityAction(item.action, item.oldValue, item.newValue)}
                            </span>
                            <p className="text-muted-foreground">
                              {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'details' && (
              <div className="p-4 space-y-4">
                {/* Description */}
                {project.description && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">Description</h4>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {project.description}
                    </p>
                  </div>
                )}

                {/* Info Section */}
                <DrawerSection
                  title="Information"
                  collapsible
                >
                  <div className="space-y-3">
                    {/* Status */}
                    <DrawerField label="Status">
                      <select
                        value={project.status}
                        onChange={(e) => handleStatusChange(e.target.value as ProjectStatus)}
                        className="w-full px-2 py-1 text-sm border rounded bg-background"
                      >
                        <option value="planning">Planning</option>
                        <option value="active">Active</option>
                        <option value="blocked">Blocked</option>
                        <option value="completed">Completed</option>
                        <option value="archived">Archived</option>
                      </select>
                    </DrawerField>

                    {/* Owner */}
                    <DrawerField label="Owner">
                      <select
                        value={project.owner?._id || ''}
                        onChange={(e) => handleOwnerChange(e.target.value)}
                        className="w-full px-2 py-1 text-sm border rounded bg-background"
                      >
                        <option value="" disabled>Select owner</option>
                        {users.map((user) => (
                          <option key={user._id} value={user._id}>
                            {user.firstName} {user.lastName}
                          </option>
                        ))}
                      </select>
                    </DrawerField>

                    {/* Team */}
                    <DrawerField label="Team">
                      <span className="text-sm">{project.team?.name || 'No team'}</span>
                    </DrawerField>

                    {/* Client */}
                    {contactName && (
                      <DrawerField label="Client">
                        <span className="text-sm">{contactName}</span>
                      </DrawerField>
                    )}

                    {/* Start Date */}
                    <DrawerField label="Start Date">
                      <span className="text-sm">
                        {project.startDate
                          ? format(new Date(project.startDate), 'MMM d, yyyy')
                          : 'Not set'}
                      </span>
                    </DrawerField>

                    {/* Target Date */}
                    <DrawerField label="Target Date">
                      <span className={cn(
                        'text-sm',
                        project.targetDate && new Date(project.targetDate) < new Date() &&
                          project.status !== 'completed' && project.status !== 'archived' &&
                          'text-destructive'
                      )}>
                        {project.targetDate
                          ? format(new Date(project.targetDate), 'MMM d, yyyy')
                          : 'Not set'}
                      </span>
                    </DrawerField>

                    {/* Created */}
                    <DrawerField label="Created">
                      <span className="text-sm">
                        {format(new Date(project.createdAt), 'MMM d, yyyy h:mm a')}
                      </span>
                    </DrawerField>
                  </div>
                </DrawerSection>

                {/* Tags */}
                {project.tags && project.tags.length > 0 && (
                  <DrawerSection title="Tags">
                    <div className="flex flex-wrap gap-1">
                      {project.tags.map((tag) => (
                        <Badge key={tag} variant="secondary" size="sm">
                          <Tag className="h-3 w-3 mr-1" />
                          {tag}
                        </Badge>
                      ))}
                    </div>
                  </DrawerSection>
                )}
              </div>
            )}

            {activeTab === 'phases' && (
              <div className="flex flex-col h-full">
                {/* Phases List */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {!project.phases || project.phases.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Flag className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">No phases yet</p>
                      <p className="text-xs mt-1">Add phases to organize your project workflow</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {[...project.phases]
                        .sort((a, b) => a.order - b.order)
                        .map((phase: ProjectPhase, index: number) => {
                          const taskCount = getPhaseTaskCount(phase.id);
                          const progress = taskCount.total > 0
                            ? Math.round((taskCount.completed / taskCount.total) * 100)
                            : 0;

                          return (
                            <div
                              key={phase.id}
                              className={cn(
                                'border rounded-lg p-3 transition-all',
                                phase.status === 'completed' && 'bg-green-500/5 border-green-500/20',
                                phase.status === 'in_progress' && 'bg-primary/5 border-primary/20',
                                phase.status === 'pending' && 'bg-muted/50'
                              )}
                            >
                              <div className="flex items-start gap-3">
                                {/* Phase Number/Status Icon */}
                                <div className={cn(
                                  'flex-shrink-0 w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium',
                                  phase.status === 'completed' && 'bg-green-500 text-white',
                                  phase.status === 'in_progress' && 'bg-primary text-primary-foreground',
                                  phase.status === 'pending' && 'bg-muted text-muted-foreground'
                                )}>
                                  {phase.status === 'completed' ? (
                                    <Check className="h-4 w-4" weight="bold" />
                                  ) : (
                                    index + 1
                                  )}
                                </div>

                                {/* Phase Content */}
                                <div className="flex-1 min-w-0">
                                  {editingPhaseId === phase.id ? (
                                    <div className="flex gap-2">
                                      <input
                                        type="text"
                                        value={editingPhaseName}
                                        onChange={(e) => setEditingPhaseName(e.target.value)}
                                        onKeyDown={(e) => {
                                          if (e.key === 'Enter') {
                                            handleUpdatePhaseName(phase.id);
                                          } else if (e.key === 'Escape') {
                                            setEditingPhaseId(null);
                                            setEditingPhaseName('');
                                          }
                                        }}
                                        className="flex-1 px-2 py-1 text-sm border rounded bg-background"
                                        autoFocus
                                      />
                                      <Button
                                        size="sm"
                                        variant="ghost"
                                        onClick={() => handleUpdatePhaseName(phase.id)}
                                      >
                                        <Check className="h-4 w-4" />
                                      </Button>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2">
                                      <h4 className={cn(
                                        'font-medium text-sm',
                                        phase.status === 'completed' && 'line-through text-muted-foreground'
                                      )}>
                                        {phase.name}
                                      </h4>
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

                                  {phase.description && (
                                    <p className="text-xs text-muted-foreground mt-1">{phase.description}</p>
                                  )}

                                  {/* Task Progress */}
                                  {taskCount.total > 0 && (
                                    <div className="mt-2">
                                      <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                                        <span>{taskCount.completed} / {taskCount.total} tasks</span>
                                        <span>{progress}%</span>
                                      </div>
                                      <div className="h-1.5 bg-muted rounded-full overflow-hidden">
                                        <div
                                          className={cn(
                                            'h-full rounded-full transition-all',
                                            progress === 100 ? 'bg-green-500' : 'bg-primary'
                                          )}
                                          style={{ width: `${progress}%` }}
                                        />
                                      </div>
                                    </div>
                                  )}

                                  {/* Due Date */}
                                  {phase.dueDate && (
                                    <div className={cn(
                                      'flex items-center gap-1 mt-2 text-xs',
                                      new Date(phase.dueDate) < new Date() && phase.status !== 'completed'
                                        ? 'text-destructive'
                                        : 'text-muted-foreground'
                                    )}>
                                      <Clock className="h-3 w-3" />
                                      Due {format(new Date(phase.dueDate), 'MMM d, yyyy')}
                                    </div>
                                  )}
                                </div>

                                {/* Actions */}
                                <div className="flex items-center gap-1">
                                  {phase.status === 'pending' && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => handleUpdatePhaseStatus(phase.id, 'in_progress')}
                                      title="Start phase"
                                    >
                                      <Play className="h-3.5 w-3.5" />
                                    </Button>
                                  )}
                                  {phase.status === 'in_progress' && (
                                    <Button
                                      size="sm"
                                      variant="ghost"
                                      onClick={() => handleUpdatePhaseStatus(phase.id, 'completed')}
                                      title="Complete phase"
                                    >
                                      <Check className="h-3.5 w-3.5" />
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
                                    <PencilSimple className="h-3.5 w-3.5" />
                                  </Button>
                                  <Button
                                    size="sm"
                                    variant="ghost"
                                    onClick={() => handleDeletePhase(phase.id)}
                                    className="text-destructive hover:text-destructive"
                                    title="Delete phase"
                                  >
                                    <Trash className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  )}
                </div>

                {/* Add Phase Input */}
                <div className="p-4 border-t">
                  <div className="flex gap-2">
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
                      className="flex-1 px-3 py-2 text-sm border rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <Button
                      onClick={handleAddPhase}
                      disabled={!newPhaseName.trim() || addPhaseMutation.isPending}
                      size="sm"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'tasks' && (
              <div className="flex flex-col h-full">
                {/* Filters Bar */}
                <div className="px-4 py-2 border-b flex items-center gap-2 flex-wrap">
                  {/* Filter Dropdown */}
                  <div className="flex items-center gap-1">
                    <Funnel className="h-3.5 w-3.5 text-muted-foreground" />
                    <select
                      value={taskFilter}
                      onChange={(e) => setTaskFilter(e.target.value as typeof taskFilter)}
                      className="text-xs border-0 bg-transparent focus:ring-0 py-1 pr-6"
                    >
                      <option value="all">All Tasks</option>
                      <option value="my_tasks">My Tasks</option>
                      <option value="overdue">Overdue</option>
                      <option value="high_priority">High Priority</option>
                    </select>
                  </div>
                  <div className="w-px h-4 bg-border" />
                  {/* Group By Dropdown */}
                  <div className="flex items-center gap-1">
                    <StackSimple className="h-3.5 w-3.5 text-muted-foreground" />
                    <select
                      value={taskGroupBy}
                      onChange={(e) => setTaskGroupBy(e.target.value as typeof taskGroupBy)}
                      className="text-xs border-0 bg-transparent focus:ring-0 py-1 pr-6"
                    >
                      <option value="none">No Grouping</option>
                      <option value="phase">By Phase</option>
                      <option value="status">By Status</option>
                    </select>
                  </div>
                  {/* Task Count */}
                  <span className="ml-auto text-xs text-muted-foreground">
                    {filteredTasks.length} task{filteredTasks.length !== 1 ? 's' : ''}
                  </span>
                </div>

                {/* Tasks List */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {filteredTasks.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <ListChecks className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">{taskFilter === 'all' ? 'No tasks yet' : 'No matching tasks'}</p>
                    </div>
                  ) : taskGroupBy === 'none' ? (
                    <div className="space-y-2">
                      {filteredTasks.map((task: ProjectTask) => (
                        <ProjectTaskCard
                          key={task._id}
                          task={task}
                          onToggleComplete={() => handleToggleTaskComplete(task)}
                        />
                      ))}
                    </div>
                  ) : (
                    Object.entries(groupedTasks).map(([groupName, groupTasks]) => {
                      if (groupTasks.length === 0) return null;
                      return (
                        <div key={groupName} className="space-y-2">
                          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                            <span>{groupName}</span>
                            <span className="bg-muted px-1.5 py-0.5 rounded-full">{groupTasks.length}</span>
                          </div>
                          {groupTasks.map((task: ProjectTask) => (
                            <ProjectTaskCard
                              key={task._id}
                              task={task}
                              onToggleComplete={() => handleToggleTaskComplete(task)}
                            />
                          ))}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Add Task Input */}
                <div className="p-4 border-t">
                  <div className="flex gap-2">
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
                      placeholder="Add a new task..."
                      className="flex-1 px-3 py-2 text-sm border rounded-md bg-background focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <Button
                      onClick={handleAddTask}
                      disabled={!newTaskTitle.trim() || createTaskMutation.isPending}
                      size="sm"
                    >
                      <Plus className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'files' && (
              <div className="flex flex-col h-full">
                {/* Files List */}
                <div className="flex-1 overflow-y-auto p-4 space-y-2">
                  {files.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <File className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">No files yet</p>
                      <p className="text-xs mt-1">Upload files to attach them to this project</p>
                    </div>
                  ) : (
                    files.map((file: FileType) => {
                      const FileIcon = getFileIcon(file.mimeType);
                      return (
                        <div
                          key={file._id}
                          className="group flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors"
                        >
                          <div className={cn(
                            'flex-shrink-0 w-10 h-10 rounded-lg flex items-center justify-center',
                            file.mimeType.startsWith('image/') && 'bg-purple-500/10 text-purple-500',
                            file.mimeType === 'application/pdf' && 'bg-red-500/10 text-red-500',
                            file.mimeType.includes('word') && 'bg-blue-500/10 text-blue-500',
                            !file.mimeType.startsWith('image/') && file.mimeType !== 'application/pdf' && !file.mimeType.includes('word') && 'bg-muted text-muted-foreground'
                          )}>
                            <FileIcon className="h-5 w-5" weight="duotone" />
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
                    })
                  )}
                </div>

                {/* Upload Button */}
                <div className="p-4 border-t">
                  <input
                    ref={fileInputRef}
                    type="file"
                    onChange={handleFileUpload}
                    className="hidden"
                  />
                  <Button
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    variant="outline"
                    className="w-full"
                  >
                    <UploadSimple className="h-4 w-4 mr-2" />
                    {isUploading ? 'Uploading...' : 'Upload File'}
                  </Button>
                </div>
              </div>
            )}

            {activeTab === 'notes' && (
              <div className="flex flex-col h-full">
                {/* Notes List */}
                <div className="flex-1 overflow-y-auto p-4 space-y-3">
                  {internalNotes.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <Note className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">No notes yet</p>
                      <p className="text-xs mt-1">Add private notes for your team</p>
                    </div>
                  ) : (
                    internalNotes.map((note: ProjectComment) => (
                      <div
                        key={note._id}
                        className="p-4 rounded-lg bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900"
                      >
                        <div className="flex items-start gap-3">
                          <div className="w-8 h-8 rounded-full bg-amber-500/20 flex items-center justify-center text-xs font-medium text-amber-700 dark:text-amber-400 flex-shrink-0">
                            {note.author?.firstName?.[0]}{note.author?.lastName?.[0]}
                          </div>
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2 mb-1">
                              <span className="text-sm font-medium">
                                {note.author?.firstName} {note.author?.lastName}
                              </span>
                              <span className="text-xs text-muted-foreground">
                                {formatDistanceToNow(new Date(note.createdAt), { addSuffix: true })}
                              </span>
                            </div>
                            <p className="text-sm whitespace-pre-wrap">{note.content}</p>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>

                {/* Add Note Input */}
                <div className="p-4 border-t">
                  <div className="flex gap-2">
                    <textarea
                      value={newNote}
                      onChange={(e) => setNewNote(e.target.value)}
                      placeholder="Add a private note..."
                      rows={2}
                      className="flex-1 px-3 py-2 text-sm border rounded-md bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <Button
                      onClick={handleAddNote}
                      disabled={!newNote.trim() || addCommentMutation.isPending}
                      size="sm"
                    >
                      <PaperPlaneTilt className="h-4 w-4" />
                    </Button>
                  </div>
                  <p className="text-xs text-muted-foreground mt-2">
                    Notes are private and only visible to your team
                  </p>
                </div>
              </div>
            )}

            {activeTab === 'comments' && (
              <div className="flex flex-col h-full">
                {/* Comments List */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {publicComments.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <ChatCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">No comments yet</p>
                    </div>
                  ) : (
                    publicComments.map((comment: ProjectComment) => (
                      <div
                        key={comment._id}
                        className="p-3 rounded-lg bg-muted"
                      >
                        <div className="flex items-center gap-2 mb-2">
                          <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center text-xs font-medium">
                            {comment.author?.firstName?.[0]}{comment.author?.lastName?.[0]}
                          </div>
                          <span className="text-sm font-medium">
                            {comment.author?.firstName} {comment.author?.lastName}
                          </span>
                          {comment.isInternal && (
                            <Badge variant="warning" size="sm">
                              <EyeSlash className="h-3 w-3 mr-1" />
                              Internal
                            </Badge>
                          )}
                          <span className="text-xs text-muted-foreground ml-auto">
                            {formatDistanceToNow(new Date(comment.createdAt), { addSuffix: true })}
                          </span>
                        </div>
                        <p className="text-sm whitespace-pre-wrap">{comment.content}</p>
                      </div>
                    ))
                  )}
                </div>

                {/* Comment Input */}
                <div className="p-4 border-t">
                  <div className="flex gap-2">
                    <textarea
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder="Write a comment..."
                      rows={2}
                      className="flex-1 px-3 py-2 text-sm border rounded-md bg-background resize-none focus:outline-none focus:ring-2 focus:ring-ring"
                    />
                    <Button
                      onClick={handleAddComment}
                      disabled={!newComment.trim() || addCommentMutation.isPending}
                      size="sm"
                    >
                      <PaperPlaneTilt className="h-4 w-4" />
                    </Button>
                  </div>
                  {project.isClientVisible && (
                    <p className="text-xs text-muted-foreground mt-2">
                      <Eye className="h-3 w-3 inline mr-1" />
                      Comments may be visible to clients
                    </p>
                  )}
                </div>
              </div>
            )}

            {activeTab === 'relationships' && (
              <div className="p-4 space-y-6">
                {/* Linked Contact */}
                {project.contact && (
                  <div>
                    <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                      <User className="h-4 w-4 text-muted-foreground" />
                      Contact
                    </h4>
                    <div className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors group">
                      <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center text-sm font-medium text-primary">
                        {project.contact.attributes.firstName?.[0]}{project.contact.attributes.lastName?.[0]}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">
                          {project.contact.attributes.firstName} {project.contact.attributes.lastName}
                        </p>
                        {project.contact.attributes.email && (
                          <p className="text-xs text-muted-foreground truncate">
                            {project.contact.attributes.email}
                          </p>
                        )}
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => window.location.href = `/contacts/${project.contact?._id}`}
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <ArrowSquareOut className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* Linked Company */}
                {project.company && (
                  <div>
                    <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                      <Buildings className="h-4 w-4 text-muted-foreground" />
                      Company
                    </h4>
                    <div className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors group">
                      <div className="w-10 h-10 rounded-lg bg-blue-500/10 flex items-center justify-center text-sm font-bold text-blue-500">
                        {project.company.attributes.name?.[0]?.toUpperCase()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium">{project.company.attributes.name}</p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => window.location.href = `/companies/${project.company?._id}`}
                        className="opacity-0 group-hover:opacity-100 transition-opacity"
                      >
                        <ArrowSquareOut className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )}

                {/* Related Deals */}
                <div>
                  <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                    <Handshake className="h-4 w-4 text-muted-foreground" />
                    Deals
                    {relatedDeals.length > 0 && (
                      <span className="text-xs bg-muted px-1.5 py-0.5 rounded-full">
                        {relatedDeals.length}
                      </span>
                    )}
                  </h4>
                  {relatedDeals.length === 0 ? (
                    <div className="text-center py-6 text-muted-foreground border rounded-lg">
                      <CurrencyDollar className="h-6 w-6 mx-auto mb-2 opacity-50" />
                      <p className="text-xs">No related deals</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {relatedDeals.slice(0, 5).map((deal: Deal) => (
                        <div
                          key={deal._id}
                          className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors group cursor-pointer"
                          onClick={() => window.location.href = `/deals/${deal._id}`}
                        >
                          <div className={cn(
                            'w-2 h-2 rounded-full flex-shrink-0',
                            deal.stage === 'closed_won' && 'bg-green-500',
                            deal.stage === 'closed_lost' && 'bg-red-500',
                            !['closed_won', 'closed_lost'].includes(deal.stage) && 'bg-amber-500'
                          )} />
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{deal.name}</p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              <span className="capitalize">{deal.stage.replace('_', ' ')}</span>
                              <span>•</span>
                              <span>${(deal.requestedAmount / 100).toLocaleString()}</span>
                            </div>
                          </div>
                          <ArrowSquareOut className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      ))}
                      {relatedDeals.length > 5 && (
                        <p className="text-xs text-muted-foreground text-center py-2">
                          + {relatedDeals.length - 5} more deals
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Related Meetings */}
                <div>
                  <h4 className="text-sm font-medium mb-3 flex items-center gap-2">
                    <CalendarBlank className="h-4 w-4 text-muted-foreground" />
                    Meetings
                    {relatedMeetings.length > 0 && (
                      <span className="text-xs bg-muted px-1.5 py-0.5 rounded-full">
                        {relatedMeetings.length}
                      </span>
                    )}
                  </h4>
                  {relatedMeetings.length === 0 ? (
                    <div className="text-center py-6 text-muted-foreground border rounded-lg">
                      <CalendarBlank className="h-6 w-6 mx-auto mb-2 opacity-50" />
                      <p className="text-xs">No related meetings</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {relatedMeetings.slice(0, 5).map((meeting: Meeting) => (
                        <div
                          key={meeting._id}
                          className="flex items-center gap-3 p-3 rounded-lg border bg-card hover:bg-muted/50 transition-colors group cursor-pointer"
                          onClick={() => window.location.href = `/meetings/${meeting._id}`}
                        >
                          <div className={cn(
                            'w-8 h-8 rounded-lg flex items-center justify-center text-xs font-medium flex-shrink-0',
                            meeting.status === 'completed' && 'bg-green-500/10 text-green-600',
                            meeting.status === 'scheduled' && 'bg-blue-500/10 text-blue-600',
                            meeting.status === 'cancelled' && 'bg-red-500/10 text-red-600',
                            !['completed', 'scheduled', 'cancelled'].includes(meeting.status) && 'bg-muted text-muted-foreground'
                          )}>
                            {meeting.startTime ? format(new Date(meeting.startTime), 'd') : '?'}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm font-medium truncate">{meeting.title}</p>
                            <div className="flex items-center gap-2 text-xs text-muted-foreground">
                              {meeting.startTime && (
                                <span>{format(new Date(meeting.startTime), 'MMM d, h:mm a')}</span>
                              )}
                              <span>•</span>
                              <span className="capitalize">{meeting.status}</span>
                            </div>
                          </div>
                          <ArrowSquareOut className="h-4 w-4 text-muted-foreground opacity-0 group-hover:opacity-100 transition-opacity" />
                        </div>
                      ))}
                      {relatedMeetings.length > 5 && (
                        <p className="text-xs text-muted-foreground text-center py-2">
                          + {relatedMeetings.length - 5} more meetings
                        </p>
                      )}
                    </div>
                  )}
                </div>

                {/* Empty State */}
                {!project.contact && !project.company && relatedDeals.length === 0 && relatedMeetings.length === 0 && (
                  <div className="text-center py-8 text-muted-foreground">
                    <Handshake className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No relationships yet</p>
                    <p className="text-xs mt-1">Link a contact or company to this project to see related records</p>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'activity' && (
              <div className="p-4">
                {activity?.length === 0 ? (
                  <div className="text-center py-8 text-muted-foreground">
                    <Clock className="h-8 w-8 mx-auto mb-2 opacity-50" />
                    <p className="text-sm">No activity yet</p>
                  </div>
                ) : (
                  <div className="space-y-3">
                    {activity?.map((item: ProjectActivityWithActor) => (
                      <div key={item._id} className="flex gap-3 text-sm">
                        <div className="w-6 h-6 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                          <Clock className="h-3 w-3" />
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
                          <p className="text-xs text-muted-foreground">
                            {formatDistanceToNow(new Date(item.createdAt), { addSuffix: true })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </RightDrawer>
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
