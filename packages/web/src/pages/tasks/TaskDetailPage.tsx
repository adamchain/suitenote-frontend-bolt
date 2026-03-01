import { useState, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  useTask,
  useTaskNotes,
  useStartTask,
  useCompleteTask,
  useReopenTask,
  useBlockTask,
  useUnblockTask,
} from '../../services/tasks.api';
import { useTaskFiles, useUploadFile, useFileTypes, useDeleteFile } from '../../services/files.api';
import { Button } from '../../components/ui/Button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs';
import { Modal, ModalHeader, ModalTitle, ModalBody, ModalFooter } from '../../components/ui/Modal';
import { TextArea } from '../../components/ui/Form';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { TaskNotes, EditTaskModal, TaskTags } from '../../components/tasks';
import { FilePreviewModal } from '../../components/files/FilePreviewModal';
import { DocumentIcon } from '../../components/documents';
import { formatDate, formatDateTime, formatFileSize, cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import {
  ArrowsClockwise,
  Calendar,
  CheckCircle,
  ChatText,
  Clock,
  File as FileIcon,
  FlowArrow,
  Invoice,
  Package,
  Pencil,
  Play,
  Plus,
  Trash,
  UploadSimple,
  UserCircle,
  Users,
  X,
  XCircle,
  DownloadSimple,
  Eye,
} from '@phosphor-icons/react';

export default function TaskDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const { data: task, isLoading } = useTask(id!);
  const { data: filesData, refetch: refetchFiles } = useTaskFiles(id!);
  const { data: notesData } = useTaskNotes(id!);
  const { data: fileTypes } = useFileTypes();

  const [blockReason, setBlockReason] = useState('');
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [previewFile, setPreviewFile] = useState<typeof taskFiles[0] | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const startMutation = useStartTask();
  const completeMutation = useCompleteTask();
  const reopenMutation = useReopenTask();
  const blockMutation = useBlockTask();
  const unblockMutation = useUnblockTask();
  const uploadFileMutation = useUploadFile();
  const deleteFileMutation = useDeleteFile();

  const taskFiles = filesData?.files || [];
  const defaultFileType = fileTypes?.[0];

  if (isLoading) {
    return <PageLoader />;
  }

  if (!task) {
    return (
      <div className="text-center py-12">
        <h2 className="text-lg font-semibold text-foreground">Task not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">The task you're looking for doesn't exist.</p>
        <Button onClick={() => navigate('/tasks')} className="mt-4">
          Back to Tasks
        </Button>
      </div>
    );
  }

  const isOverdue = task.dueAt && new Date(task.dueAt) < new Date() && task.status !== 'completed';

  const handleStart = async () => {
    try {
      await startMutation.mutateAsync(task._id);
      toast.success('Task started');
    } catch {
      toast.error('Failed to start task');
    }
  };

  const handleComplete = async () => {
    try {
      await completeMutation.mutateAsync(task._id);
      toast.success('Task completed');
    } catch {
      toast.error('Failed to complete task');
    }
  };

  const handleBlock = async () => {
    if (!blockReason.trim()) {
      toast.error('Please provide a reason for blocking');
      return;
    }
    try {
      await blockMutation.mutateAsync({ taskId: task._id, reason: blockReason });
      setShowBlockModal(false);
      setBlockReason('');
      toast.success('Task blocked');
    } catch {
      toast.error('Failed to block task');
    }
  };

  const handleUnblock = async () => {
    try {
      await unblockMutation.mutateAsync(task._id);
      toast.success('Task unblocked');
    } catch {
      toast.error('Failed to unblock task');
    }
  };

  const handleReopen = async () => {
    try {
      await reopenMutation.mutateAsync(task._id);
      toast.success('Task reopened');
    } catch {
      toast.error('Failed to reopen task');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !defaultFileType) return;

    setIsUploading(true);
    try {
      for (const file of Array.from(files)) {
        await uploadFileMutation.mutateAsync({
          file,
          fileTypeId: defaultFileType._id,
          taskId: id,
          name: file.name,
        });
      }
      toast.success(files.length === 1 ? 'File uploaded' : `${files.length} files uploaded`);
      refetchFiles();
    } catch {
      toast.error('Failed to upload file');
    } finally {
      setIsUploading(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleDeleteFile = async (fileId: string) => {
    if (!confirm('Are you sure you want to delete this file?')) return;
    try {
      await deleteFileMutation.mutateAsync(fileId);
      toast.success('File deleted');
      refetchFiles();
    } catch {
      toast.error('Failed to delete file');
    }
  };

  // Build activity events from task data
  const activityEvents: { date: string; icon: React.ElementType; iconColor: string; title: string; description?: string; isNote?: boolean }[] = [];

  if (task.createdAt) {
    activityEvents.push({
      date: typeof task.createdAt === 'string' ? task.createdAt : task.createdAt.toISOString(),
      icon: Plus,
      iconColor: 'bg-blue-500/20 text-blue-400',
      title: 'Task created',
      description: task.createdByUser ? `by ${task.createdByUser.firstName} ${task.createdByUser.lastName}` : undefined,
    });
  }

  if (task.startedAt) {
    activityEvents.push({
      date: typeof task.startedAt === 'string' ? task.startedAt : task.startedAt.toISOString(),
      icon: Play,
      iconColor: 'bg-blue-500/20 text-blue-400',
      title: 'Task started',
    });
  }

  if (task.status === 'blocked' && task.blockedReason) {
    activityEvents.push({
      date: task.updatedAt ? (typeof task.updatedAt === 'string' ? task.updatedAt : task.updatedAt.toISOString()) : (typeof task.createdAt === 'string' ? task.createdAt : task.createdAt.toISOString()),
      icon: XCircle,
      iconColor: 'bg-red-500/20 text-red-400',
      title: 'Task blocked',
      description: task.blockedReason,
    });
  }

  if (task.completedAt) {
    activityEvents.push({
      date: typeof task.completedAt === 'string' ? task.completedAt : task.completedAt.toISOString(),
      icon: CheckCircle,
      iconColor: 'bg-green-500/20 text-green-400',
      title: 'Task completed',
    });
  }

  // Add notes to activity
  if (notesData) {
    notesData.forEach((note) => {
      const authorName = note.author ? `${note.author.firstName} ${note.author.lastName}` : 'Someone';
      activityEvents.push({
        date: typeof note.createdAt === 'string' ? note.createdAt : note.createdAt.toISOString(),
        icon: ChatText,
        iconColor: 'bg-black/10 text-black',
        title: 'Note added',
        description: `${authorName}: "${note.content.length > 60 ? note.content.substring(0, 60) + '...' : note.content}"`,
        isNote: true,
      });
    });
  }

  // Add files to activity
  if (taskFiles) {
    taskFiles.forEach((file) => {
      activityEvents.push({
        date: typeof file.createdAt === 'string' ? file.createdAt : file.createdAt.toISOString(),
        icon: UploadSimple,
        iconColor: 'bg-cyan-500/20 text-cyan-400',
        title: 'File uploaded',
        description: file.name,
      });
    });
  }

  // Sort by date descending (most recent first)
  activityEvents.sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

  // Status badge config with light/dark mode support
  const statusConfig: Record<string, { bg: string; text: string; icon: React.ElementType; label: string }> = {
    pending: { bg: 'bg-muted', text: 'text-foreground', icon: Clock, label: 'Pending' },
    in_progress: { bg: 'bg-blue-100 dark:bg-blue-500/20', text: 'text-blue-700 dark:text-blue-400', icon: Clock, label: 'In Progress' },
    completed: { bg: 'bg-green-100 dark:bg-green-500/20', text: 'text-green-700 dark:text-green-400', icon: CheckCircle, label: 'Completed' },
    blocked: { bg: 'bg-red-100 dark:bg-red-500/20', text: 'text-red-700 dark:text-red-400', icon: XCircle, label: 'Blocked' },
  };

  const currentStatus = statusConfig[task.status] || statusConfig.pending;
  const StatusIcon = currentStatus.icon;

  return (
    <div className="h-full min-h-0 flex flex-col bg-background">
      {/* Header: title + actions */}
      <div className="flex items-center justify-between gap-3 px-5 pt-3 pb-3 border-b border-border shrink-0">
        <h2 className="text-xl font-semibold text-foreground tracking-tight truncate min-w-0">{task.title}</h2>
        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            onClick={() => setShowEditModal(true)}
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors"
            aria-label="Edit task"
          >
            <Pencil className="h-4 w-4" />
          </button>
          <button
            type="button"
            className="p-2 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
            aria-label="Delete task"
          >
            <Trash className="h-4 w-4" />
          </button>
          <Link
            to="/tasks"
            className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors"
            aria-label="Close"
          >
            <X className="h-4 w-4" />
          </Link>
        </div>
      </div>

      {/* Meta bar: date, status, tags, actions */}
      <div className="flex flex-wrap items-center gap-3 px-5 py-3 border-b border-white/10 shrink-0">
        {/* Due date */}
        <div className={cn(
          'flex items-center gap-1.5 text-sm',
          isOverdue ? 'text-red-400' : 'text-muted-foreground'
        )}>
          <Calendar className="h-4 w-4" />
          <span>{task.dueAt ? formatDate(task.dueAt) : 'No due date'}</span>
        </div>

        {/* Divider */}
        <div className="w-px h-4 bg-white/10" />

        {/* Status badge */}
        <div className={cn(
          'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium',
          currentStatus.bg,
          currentStatus.text
        )}>
          <StatusIcon className="h-3.5 w-3.5" />
          {currentStatus.label}
        </div>

        {/* Tags */}
        <TaskTags tags={task.tags} size="sm" />

        {/* Source badges */}
        {(task.lead || task.leadId) && (
          <Link
            to={`/crm/leads/${task.lead?._id || task.leadId}`}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-purple-500/20 text-purple-400 text-xs font-medium hover:bg-purple-500/30 transition-colors"
          >
            <Users className="h-3 w-3" />
            {task.lead?.attributes ? `${task.lead.attributes.firstName || ''} ${task.lead.attributes.lastName || ''}`.trim() || 'Lead' : 'Lead'}
          </Link>
        )}
        {(task.contact || task.contactId) && !task.lead && !task.leadId && (
          <Link
            to={`/contacts/${task.contact?._id || task.contactId}`}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-blue-500/20 text-blue-400 text-xs font-medium hover:bg-blue-500/30 transition-colors"
          >
            <UserCircle className="h-3 w-3" />
            {task.contact?.attributes ? `${task.contact.attributes.firstName || ''} ${task.contact.attributes.lastName || ''}`.trim() || 'Contact' : 'Contact'}
          </Link>
        )}
        {(task.event || task.eventId) && (
          <Link
            to={`/calendar?event=${task.event?._id || task.eventId}`}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-400 text-xs font-medium hover:bg-amber-500/30 transition-colors"
          >
            <Calendar className="h-3 w-3" />
            {task.event?.title || 'Event'}
          </Link>
        )}
        {(task.invoice || task.invoiceId) && (
          <Link
            to={`/invoices/${task.invoice?._id || task.invoiceId}`}
            className="flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-400 text-xs font-medium hover:bg-emerald-500/30 transition-colors"
          >
            <Invoice className="h-3 w-3" />
            {task.invoice?.invoiceNumber ? `#${task.invoice.invoiceNumber}` : 'Invoice'}
          </Link>
        )}

        {/* Spacer */}
        <div className="flex-1" />

        {/* Action buttons */}
        <div className="flex items-center gap-2">
          {task.status === 'pending' && (
            <button
              type="button"
              onClick={handleStart}
              disabled={startMutation.isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-foreground text-xs font-medium hover:bg-white/20 transition-colors disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              Start
            </button>
          )}
          {task.status === 'in_progress' && (
            <>
              <button
                type="button"
                onClick={handleComplete}
                disabled={completeMutation.isPending}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-100 dark:bg-green-500/20 text-green-700 dark:text-green-400 text-xs font-medium hover:bg-green-200 dark:hover:bg-green-500/30 transition-colors disabled:opacity-50"
              >
                <CheckCircle className="h-3.5 w-3.5" />
                Complete
              </button>
              <button
                type="button"
                onClick={() => setShowBlockModal(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-100 dark:bg-red-500/10 text-red-700 dark:text-red-400 text-xs font-medium hover:bg-red-200 dark:hover:bg-red-500/20 transition-colors"
              >
                <XCircle className="h-3.5 w-3.5" />
                Block
              </button>
            </>
          )}
          {task.status === 'blocked' && (
            <button
              type="button"
              onClick={handleUnblock}
              disabled={unblockMutation.isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-foreground text-xs font-medium hover:bg-white/20 transition-colors disabled:opacity-50"
            >
              <ArrowsClockwise className="h-3.5 w-3.5" />
              Unblock
            </button>
          )}
          {task.status === 'completed' && (
            <button
              type="button"
              onClick={handleReopen}
              disabled={reopenMutation.isPending}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-foreground text-xs font-medium hover:bg-white/20 transition-colors disabled:opacity-50"
            >
              <ArrowsClockwise className="h-3.5 w-3.5" />
              Reopen
            </button>
          )}
        </div>
      </div>

      {/* Content area */}
      <div className="flex-1 overflow-y-auto">
        {/* Description */}
        {task.description && (
          <div className="px-5 py-4 border-b border-white/5">
            <p className="text-sm text-muted-foreground leading-relaxed">{task.description}</p>
          </div>
        )}

        {/* Tabs */}
        <Tabs defaultValue="activity" className="flex flex-col flex-1 min-h-0">
          <div className="px-5 pt-4 pb-2">
            <TabsList className="bg-transparent p-0 h-auto gap-1">
              <TabsTrigger
                value="activity"
                className="text-sm px-3 py-1.5 rounded-lg text-muted-foreground data-[state=active]:bg-white/10 data-[state=active]:text-foreground"
              >
                Activity
              </TabsTrigger>
              <TabsTrigger
                value="notes"
                className="text-sm px-3 py-1.5 rounded-lg text-muted-foreground data-[state=active]:bg-white/10 data-[state=active]:text-foreground"
              >
                Notes
              </TabsTrigger>
              <TabsTrigger
                value="files"
                className="text-sm px-3 py-1.5 rounded-lg text-muted-foreground data-[state=active]:bg-white/10 data-[state=active]:text-foreground"
              >
                Files {taskFiles.length > 0 && <span className="ml-1 text-muted-foreground">({taskFiles.length})</span>}
              </TabsTrigger>
            </TabsList>
          </div>

          {/* Activity Tab */}
          <TabsContent value="activity" className="m-0 px-5 py-4 flex-1 overflow-y-auto">
            <div className="space-y-3">
              {activityEvents.length === 0 ? (
                <div className="text-center py-8">
                  <p className="text-sm text-muted-foreground">No activity yet</p>
                </div>
              ) : (
                activityEvents.map((event, index) => {
                  const Icon = event.icon;
                  return (
                    <div
                      key={index}
                      className={cn(
                        "flex items-start gap-3 p-3 rounded-xl border",
                        event.isNote
                          ? "bg-amber-100 dark:bg-amber-900/30 border-amber-500/50 shadow-sm"
                          : "bg-white/5 border-white/5"
                      )}
                    >
                      <div className={cn('h-8 w-8 rounded-lg flex items-center justify-center flex-shrink-0', event.iconColor)}>
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className={cn("text-sm", event.isNote ? "text-black font-medium" : "text-foreground")}>{event.title}</p>
                        {event.description && (
                          <p className={cn("text-xs mt-0.5", event.isNote ? "text-black/70" : "text-muted-foreground")}>
                            {event.description}
                          </p>
                        )}
                        <p className={cn("text-xs mt-0.5", event.isNote ? "text-black/60" : "text-muted-foreground")}>
                          {formatDateTime(event.date)}
                        </p>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Related Items */}
            {(task.contact || task.lead || task.workflowInstance || task.event || task.document || task.invoice || task.asset) && (
              <div className="mt-6">
                <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-3">Related Items</h4>
                <div className="space-y-2">
                  {task.contact && (
                    <Link
                      to={`/contacts/${task.contactId}`}
                      className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition-colors"
                    >
                      <div className="h-8 w-8 rounded-lg bg-blue-500/20 flex items-center justify-center flex-shrink-0">
                        <UserCircle className="h-4 w-4 text-blue-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {task.contact.attributes.firstName} {task.contact.attributes.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground">Contact</p>
                      </div>
                    </Link>
                  )}
                  {task.lead && (
                    <Link
                      to={`/crm/leads/${task.lead._id}`}
                      className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition-colors"
                    >
                      <div className="h-8 w-8 rounded-lg bg-purple-500/20 flex items-center justify-center flex-shrink-0">
                        <Users className="h-4 w-4 text-purple-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {task.lead.attributes.firstName} {task.lead.attributes.lastName}
                        </p>
                        <p className="text-xs text-muted-foreground">Lead</p>
                      </div>
                    </Link>
                  )}
                  {task.event && (
                    <Link
                      to={`/calendar?event=${task.eventId}`}
                      className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition-colors"
                    >
                      <div className="h-8 w-8 rounded-lg bg-amber-500/20 flex items-center justify-center flex-shrink-0">
                        <Calendar className="h-4 w-4 text-amber-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {task.event.title}
                        </p>
                        <p className="text-xs text-muted-foreground">Event</p>
                      </div>
                    </Link>
                  )}
                  {task.document && (
                    <Link
                      to={`/documents/${task.documentId}`}
                      className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition-colors"
                    >
                      <div className="h-8 w-8 rounded-lg bg-green-500/20 flex items-center justify-center flex-shrink-0">
                        <FileIcon className="h-4 w-4 text-green-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {task.document.title}
                        </p>
                        <p className="text-xs text-muted-foreground">Document</p>
                      </div>
                    </Link>
                  )}
                  {task.invoice && (
                    <Link
                      to={`/invoices/${task.invoiceId}`}
                      className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition-colors"
                    >
                      <div className="h-8 w-8 rounded-lg bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                        <Invoice className="h-4 w-4 text-emerald-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          #{task.invoice.invoiceNumber}
                        </p>
                        <p className="text-xs text-muted-foreground">Invoice · {task.invoice.status}</p>
                      </div>
                    </Link>
                  )}
                  {task.asset && (
                    <Link
                      to={`/assets/${task.assetId}`}
                      className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition-colors"
                    >
                      <div className="h-8 w-8 rounded-lg bg-orange-500/20 flex items-center justify-center flex-shrink-0">
                        <Package className="h-4 w-4 text-orange-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {task.asset.name}
                        </p>
                        <p className="text-xs text-muted-foreground">Asset · {task.asset.type}</p>
                      </div>
                    </Link>
                  )}
                  {task.workflowInstance && (
                    <Link
                      to={`/workflows/instances/${task.workflowInstanceId}`}
                      className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition-colors"
                    >
                      <div className="h-8 w-8 rounded-lg bg-cyan-500/20 flex items-center justify-center flex-shrink-0">
                        <FlowArrow className="h-4 w-4 text-cyan-400" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {task.workflowInstance.templateName}
                        </p>
                        <p className="text-xs text-muted-foreground">Workflow</p>
                      </div>
                    </Link>
                  )}
                </div>
              </div>
            )}
          </TabsContent>

          {/* Notes Tab */}
          <TabsContent value="notes" className="m-0 px-5 py-4 flex-1 overflow-y-auto">
            <TaskNotes taskId={task._id} />
          </TabsContent>

          {/* Files Tab */}
          <TabsContent value="files" className="m-0 px-5 py-4 flex-1 overflow-y-auto">
            <div className="mb-4">
              <input ref={fileInputRef} type="file" multiple onChange={handleFileUpload} className="hidden" accept="*/*" />
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isUploading}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 text-foreground text-xs font-medium hover:bg-white/20 transition-colors disabled:opacity-50"
              >
                <Plus className="h-3.5 w-3.5" />
                {isUploading ? 'Uploading...' : 'Add File'}
              </button>
            </div>
            {taskFiles.length === 0 ? (
              <div className="text-center py-8">
                <FileIcon className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                <p className="text-sm text-muted-foreground">No files attached</p>
                <p className="text-xs text-muted-foreground mt-1">Upload files to attach them to this task</p>
              </div>
            ) : (
              <div className="space-y-2">
                {taskFiles.map((file) => {
                  const fileUrl = file.storagePath
                    ? `https://firebasestorage.googleapis.com/v0/b/suitenote-5fcb8.firebasestorage.app/o/${encodeURIComponent(file.storagePath)}?alt=media`
                    : null;

                  return (
                    <div
                      key={file._id}
                      onClick={() => setPreviewFile(file)}
                      className="flex items-center gap-3 p-3 rounded-xl bg-white/5 border border-white/5 hover:border-white/10 transition-colors group cursor-pointer"
                    >
                      <div className="h-10 w-10 bg-primary/10 rounded-lg flex items-center justify-center flex-shrink-0">
                        <DocumentIcon mimeType={file.mimeType} className="h-5 w-5 text-primary" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatFileSize(file.sizeBytes)} · {formatDate(file.createdAt)}
                        </p>
                      </div>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setPreviewFile(file);
                          }}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors"
                          title="Preview"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (fileUrl) {
                              window.open(fileUrl, '_blank');
                            }
                          }}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-white/10 transition-colors"
                          title="Download"
                        >
                          <DownloadSimple className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteFile(file._id);
                          }}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          title="Delete"
                        >
                          <Trash className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </TabsContent>
        </Tabs>
      </div>

      {/* Block Modal */}
      <Modal isOpen={showBlockModal} onClose={() => setShowBlockModal(false)}>
        <ModalHeader>
          <ModalTitle>Block Task</ModalTitle>
        </ModalHeader>
        <ModalBody>
          <p className="text-sm text-muted-foreground mb-4">
            Please provide a reason for blocking this task.
          </p>
          <TextArea
            value={blockReason}
            onChange={(e) => setBlockReason(e.target.value)}
            placeholder="Enter blocking reason..."
            rows={3}
            className="bg-card border-white/10 text-foreground placeholder:text-muted-foreground"
          />
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" onClick={() => setShowBlockModal(false)} className="border-white/10 text-foreground hover:bg-white/10">
            Cancel
          </Button>
          <Button
            onClick={handleBlock}
            isLoading={blockMutation.isPending}
            disabled={!blockReason.trim()}
            className="bg-red-500 hover:bg-red-600 text-foreground"
          >
            Block Task
          </Button>
        </ModalFooter>
      </Modal>

      {/* Edit Modal */}
      <EditTaskModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        task={task}
      />

      {/* File Preview Modal */}
      <FilePreviewModal
        isOpen={!!previewFile}
        onClose={() => setPreviewFile(null)}
        file={previewFile ? {
          _id: previewFile._id,
          name: previewFile.name,
          fileName: previewFile.fileName || previewFile.name,
          mimeType: previewFile.mimeType,
          sizeBytes: previewFile.sizeBytes,
          createdAt: typeof previewFile.createdAt === 'string' ? previewFile.createdAt : previewFile.createdAt.toISOString(),
          storagePath: previewFile.storagePath,
        } : null}
        hasPrevious={previewFile ? taskFiles.findIndex(f => f._id === previewFile._id) > 0 : false}
        hasNext={previewFile ? taskFiles.findIndex(f => f._id === previewFile._id) < taskFiles.length - 1 : false}
        onPrevious={() => {
          if (!previewFile) return;
          const currentIndex = taskFiles.findIndex(f => f._id === previewFile._id);
          if (currentIndex > 0) {
            setPreviewFile(taskFiles[currentIndex - 1]);
          }
        }}
        onNext={() => {
          if (!previewFile) return;
          const currentIndex = taskFiles.findIndex(f => f._id === previewFile._id);
          if (currentIndex < taskFiles.length - 1) {
            setPreviewFile(taskFiles[currentIndex + 1]);
          }
        }}
      />
    </div>
  );
}
