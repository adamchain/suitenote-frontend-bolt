import { useState, useRef, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  useTask,
  useTaskNotes,
  useStartTask,
  useCompleteTask,
  useReopenTask,
  useBlockTask,
  useUnblockTask,
  useAddSubtask,
  useToggleSubtask,
  useDeleteSubtask,
} from '../../services/tasks.api';
import { useTaskFiles, useUploadFile, useFileTypes, useDeleteFile } from '../../services/files.api';
import { RightDrawer, DrawerSection } from '../ui/RightDrawer';
import { Button } from '../ui/Button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../ui/Tabs';
import { Modal, ModalHeader, ModalTitle, ModalBody, ModalFooter } from '../ui/Modal';
import { TextArea } from '../ui/Form';
import { TaskNotes, EditTaskModal, TaskTags, TaskPriorityBadge } from '.';
import { FilePreviewModal } from '../files/FilePreviewModal';
import { DocumentIcon } from '../documents';
import { formatDate, formatDateTime, formatFileSize, cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import {
  ArrowsClockwise,
  Calendar,
  CheckCircle,
  ChatText,
  CheckSquare,
  Clock,
  File as FileIcon,
  FlowArrow,
  Invoice,
  ListChecks,
  Package,
  Pencil,
  Play,
  Plus,
  Square,
  Trash,
  UploadSimple,
  UserCircle,
  Users,
  XCircle,
  DownloadSimple,
  Eye,
} from '@phosphor-icons/react';

/**
 * Phase Two: TaskDrawer - Task details viewer in drawer
 *
 * Opens task details in a right drawer without navigating away.
 * Includes activity timeline, notes, and files tabs.
 */

interface TaskDrawerProps {
  /** Task ID to display */
  taskId: string | null;
  /** Whether drawer is open */
  open: boolean;
  /** Callback to close drawer */
  onClose: () => void;
}

// Status badge config with light/dark mode support
const statusConfig: Record<string, { bg: string; text: string; icon: React.ElementType; label: string }> = {
  pending: { bg: 'bg-muted', text: 'text-foreground', icon: Clock, label: 'Pending' },
  in_progress: { bg: 'bg-blue-100 dark:bg-blue-500/20', text: 'text-blue-700 dark:text-blue-400', icon: Clock, label: 'In Progress' },
  completed: { bg: 'bg-green-100 dark:bg-green-500/20', text: 'text-green-700 dark:text-green-400', icon: CheckCircle, label: 'Completed' },
  blocked: { bg: 'bg-red-100 dark:bg-red-500/20', text: 'text-red-700 dark:text-red-400', icon: XCircle, label: 'Blocked' },
};

export function TaskDrawer({ taskId, open, onClose }: TaskDrawerProps) {
  const { data: task, isLoading, isError } = useTask(taskId || '');
  const { data: filesData, refetch: refetchFiles } = useTaskFiles(taskId || '');
  const { data: notesData } = useTaskNotes(taskId || '');
  const { data: fileTypes } = useFileTypes();

  // Close drawer if task not found (404 error)
  useEffect(() => {
    if (isError && open) {
      toast.error('Task not found');
      onClose();
    }
  }, [isError, open, onClose]);

  const [blockReason, setBlockReason] = useState('');
  const [showBlockModal, setShowBlockModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [previewFile, setPreviewFile] = useState<typeof taskFiles[0] | null>(null);
  const [newSubtaskTitle, setNewSubtaskTitle] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const startMutation = useStartTask();
  const completeMutation = useCompleteTask();
  const reopenMutation = useReopenTask();
  const blockMutation = useBlockTask();
  const unblockMutation = useUnblockTask();
  const uploadFileMutation = useUploadFile();
  const deleteFileMutation = useDeleteFile();
  const addSubtaskMutation = useAddSubtask();
  const toggleSubtaskMutation = useToggleSubtask();
  const deleteSubtaskMutation = useDeleteSubtask();

  const taskFiles = filesData?.files || [];
  const defaultFileType = fileTypes?.[0];

  const isOverdue = task?.dueAt && new Date(task.dueAt) < new Date() && task.status !== 'completed';
  const currentStatus = task ? (statusConfig[task.status] || statusConfig.pending) : statusConfig.pending;
  const StatusIcon = currentStatus.icon;

  const handleStart = async () => {
    if (!task) return;
    try {
      await startMutation.mutateAsync(task._id);
      toast.success('Task started');
    } catch {
      toast.error('Failed to start task');
    }
  };

  const handleComplete = async () => {
    if (!task) return;
    try {
      await completeMutation.mutateAsync(task._id);
      toast.success('Task completed');
    } catch {
      toast.error('Failed to complete task');
    }
  };

  const handleBlock = async () => {
    if (!task || !blockReason.trim()) {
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
    if (!task) return;
    try {
      await unblockMutation.mutateAsync(task._id);
      toast.success('Task unblocked');
    } catch {
      toast.error('Failed to unblock task');
    }
  };

  const handleReopen = async () => {
    if (!task) return;
    try {
      await reopenMutation.mutateAsync(task._id);
      toast.success('Task reopened');
    } catch {
      toast.error('Failed to reopen task');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0 || !defaultFileType || !taskId) return;

    setIsUploading(true);
    try {
      for (const file of Array.from(files)) {
        await uploadFileMutation.mutateAsync({
          file,
          fileTypeId: defaultFileType._id,
          taskId,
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

  if (task?.createdAt) {
    activityEvents.push({
      date: typeof task.createdAt === 'string' ? task.createdAt : task.createdAt.toISOString(),
      icon: Plus,
      iconColor: 'bg-blue-500/20 text-blue-400',
      title: 'Task created',
      description: task.createdByUser ? `by ${task.createdByUser.firstName} ${task.createdByUser.lastName}` : undefined,
    });
  }

  if (task?.startedAt) {
    activityEvents.push({
      date: typeof task.startedAt === 'string' ? task.startedAt : task.startedAt.toISOString(),
      icon: Play,
      iconColor: 'bg-blue-500/20 text-blue-400',
      title: 'Task started',
    });
  }

  if (task?.status === 'blocked' && task.blockedReason) {
    activityEvents.push({
      date: task.updatedAt ? (typeof task.updatedAt === 'string' ? task.updatedAt : task.updatedAt.toISOString()) : (typeof task.createdAt === 'string' ? task.createdAt : task.createdAt.toISOString()),
      icon: XCircle,
      iconColor: 'bg-red-500/20 text-red-400',
      title: 'Task blocked',
      description: task.blockedReason,
    });
  }

  if (task?.completedAt) {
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

  return (
    <>
      <RightDrawer
        open={open}
        onOpenChange={(isOpen) => !isOpen && onClose()}
        title={task?.title || 'Task'}
        isLoading={isLoading}
        width="wide"
        actions={
          task && (
            <>
              <Button variant="ghost" size="sm" onClick={() => setShowEditModal(true)}>
                <Pencil className="h-4 w-4 mr-1" />
                Edit
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="text-destructive hover:text-destructive"
              >
                <Trash className="h-4 w-4" />
              </Button>
            </>
          )
        }
      >
        {task && (
          <div className="flex flex-col h-full">
            {/* Meta bar: date, status, tags, actions */}
            <div className="flex flex-wrap items-center gap-3 px-6 py-3 border-b border-border">
              {/* Due date */}
              <div className={cn(
                'flex items-center gap-1.5 text-sm',
                isOverdue ? 'text-red-400' : 'text-muted-foreground'
              )}>
                <Calendar className="h-4 w-4" />
                <span>{task.dueAt ? formatDate(task.dueAt) : 'No due date'}</span>
              </div>

              {/* Divider */}
              <div className="w-px h-4 bg-border" />

              {/* Status badge */}
              <div className={cn(
                'flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium',
                currentStatus.bg,
                currentStatus.text
              )}>
                <StatusIcon className="h-3.5 w-3.5" />
                {currentStatus.label}
              </div>

              {/* Priority */}
              <TaskPriorityBadge priority={task.priority} />

              {/* Tags */}
              <TaskTags tags={task.tags} size="sm" />

              {/* Spacer */}
              <div className="flex-1" />

              {/* Action buttons */}
              <div className="flex items-center gap-2">
                {task.status === 'pending' && (
                  <button
                    type="button"
                    onClick={handleStart}
                    disabled={startMutation.isPending}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted text-foreground text-xs font-medium hover:bg-muted/80 transition-colors disabled:opacity-50"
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
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted text-foreground text-xs font-medium hover:bg-muted/80 transition-colors disabled:opacity-50"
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
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted text-foreground text-xs font-medium hover:bg-muted/80 transition-colors disabled:opacity-50"
                  >
                    <ArrowsClockwise className="h-3.5 w-3.5" />
                    Reopen
                  </button>
                )}
              </div>
            </div>

            {/* Description */}
            {task.description && (
              <DrawerSection>
                <p className="text-sm text-muted-foreground leading-relaxed">{task.description}</p>
              </DrawerSection>
            )}

            {/* Tabs */}
            <Tabs defaultValue="activity" className="flex-1 flex flex-col min-h-0">
              <div className="px-6 pt-4 pb-2 border-b border-border">
                <TabsList className="bg-transparent p-0 h-auto gap-1">
                  <TabsTrigger
                    value="activity"
                    className="text-sm px-3 py-1.5 rounded-lg text-muted-foreground data-[state=active]:bg-muted data-[state=active]:text-foreground"
                  >
                    Activity
                  </TabsTrigger>
                  <TabsTrigger
                    value="notes"
                    className="text-sm px-3 py-1.5 rounded-lg text-muted-foreground data-[state=active]:bg-muted data-[state=active]:text-foreground"
                  >
                    Notes
                  </TabsTrigger>
                  <TabsTrigger
                    value="subtasks"
                    className="text-sm px-3 py-1.5 rounded-lg text-muted-foreground data-[state=active]:bg-muted data-[state=active]:text-foreground"
                  >
                    <ListChecks className="h-4 w-4 mr-1" />
                    Subtasks {(task.subtasks?.length || 0) > 0 && <span className="ml-1 text-muted-foreground">({task.subtasks?.filter(s => s.completed).length}/{task.subtasks?.length})</span>}
                  </TabsTrigger>
                  <TabsTrigger
                    value="files"
                    className="text-sm px-3 py-1.5 rounded-lg text-muted-foreground data-[state=active]:bg-muted data-[state=active]:text-foreground"
                  >
                    Files {taskFiles.length > 0 && <span className="ml-1 text-muted-foreground">({taskFiles.length})</span>}
                  </TabsTrigger>
                </TabsList>
              </div>

              {/* Activity Tab */}
              <TabsContent value="activity" className="m-0 px-6 py-4 flex-1 overflow-y-auto">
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
                              ? "bg-[#eedc74] border-[#e6ab1f] shadow-sm"
                              : "bg-muted/50 border-border"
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
                          className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border border-border hover:border-primary/50 transition-colors"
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
                          className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border border-border hover:border-primary/50 transition-colors"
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
                          className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border border-border hover:border-primary/50 transition-colors"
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
                          className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border border-border hover:border-primary/50 transition-colors"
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
                          className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border border-border hover:border-primary/50 transition-colors"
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
                          className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border border-border hover:border-primary/50 transition-colors"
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
                          className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border border-border hover:border-primary/50 transition-colors"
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
              <TabsContent value="notes" className="m-0 px-6 py-4 flex-1 overflow-y-auto">
                <TaskNotes taskId={task._id} />
              </TabsContent>

              {/* Subtasks Tab */}
              <TabsContent value="subtasks" className="m-0 px-6 py-4 flex-1 overflow-y-auto">
                {/* Add new subtask */}
                <div className="mb-4">
                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!newSubtaskTitle.trim()) return;
                      addSubtaskMutation.mutate(
                        { taskId: task._id, title: newSubtaskTitle.trim() },
                        {
                          onSuccess: () => setNewSubtaskTitle(''),
                          onError: () => toast.error('Failed to add subtask'),
                        }
                      );
                    }}
                    className="flex items-center gap-2"
                  >
                    <input
                      type="text"
                      value={newSubtaskTitle}
                      onChange={(e) => setNewSubtaskTitle(e.target.value)}
                      placeholder="Add a subtask..."
                      className="flex-1 px-3 py-2 rounded-lg bg-muted border-0 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary"
                    />
                    <button
                      type="submit"
                      disabled={!newSubtaskTitle.trim() || addSubtaskMutation.isPending}
                      className="flex items-center gap-1.5 px-3 py-2 rounded-lg bg-primary text-primary-foreground text-sm font-medium hover:bg-primary/90 transition-colors disabled:opacity-50"
                    >
                      <Plus className="h-4 w-4" />
                      Add
                    </button>
                  </form>
                </div>

                {/* Subtasks list */}
                {(!task.subtasks || task.subtasks.length === 0) ? (
                  <div className="text-center py-8">
                    <ListChecks className="h-8 w-8 mx-auto mb-2 text-muted-foreground" />
                    <p className="text-sm text-muted-foreground">No subtasks yet</p>
                    <p className="text-xs text-muted-foreground mt-1">Add subtasks to break down this task into smaller steps</p>
                  </div>
                ) : (
                  <div className="space-y-2">
                    {/* Progress bar */}
                    <div className="mb-4">
                      <div className="flex items-center justify-between text-xs text-muted-foreground mb-1">
                        <span>Progress</span>
                        <span>{task.subtasks.filter(s => s.completed).length} of {task.subtasks.length} completed</span>
                      </div>
                      <div className="h-2 bg-muted rounded-full overflow-hidden">
                        <div
                          className="h-full bg-green-500 transition-all duration-300"
                          style={{ width: `${(task.subtasks.filter(s => s.completed).length / task.subtasks.length) * 100}%` }}
                        />
                      </div>
                    </div>

                    {/* Subtask items */}
                    {[...task.subtasks].sort((a, b) => a.order - b.order).map((subtask) => (
                      <div
                        key={subtask.id}
                        className={cn(
                          "flex items-center gap-3 p-3 rounded-xl border transition-colors group",
                          subtask.completed
                            ? "bg-green-50 dark:bg-green-500/10 border-green-200 dark:border-green-500/20"
                            : "bg-muted/50 border-border hover:border-primary/50"
                        )}
                      >
                        <button
                          type="button"
                          onClick={() => {
                            toggleSubtaskMutation.mutate(
                              { taskId: task._id, subtaskId: subtask.id },
                              { onError: () => toast.error('Failed to update subtask') }
                            );
                          }}
                          disabled={toggleSubtaskMutation.isPending}
                          className="shrink-0"
                        >
                          {subtask.completed ? (
                            <CheckSquare className="h-5 w-5 text-green-600 dark:text-green-400" weight="fill" />
                          ) : (
                            <Square className="h-5 w-5 text-muted-foreground hover:text-primary transition-colors" />
                          )}
                        </button>
                        <span
                          className={cn(
                            "flex-1 text-sm",
                            subtask.completed && "line-through text-muted-foreground"
                          )}
                        >
                          {subtask.title}
                        </span>
                        <button
                          type="button"
                          onClick={() => {
                            deleteSubtaskMutation.mutate(
                              { taskId: task._id, subtaskId: subtask.id },
                              { onError: () => toast.error('Failed to delete subtask') }
                            );
                          }}
                          disabled={deleteSubtaskMutation.isPending}
                          className="p-1.5 rounded-lg text-muted-foreground hover:text-red-400 hover:bg-red-500/10 transition-colors opacity-0 group-hover:opacity-100"
                          title="Delete subtask"
                        >
                          <Trash className="h-4 w-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </TabsContent>

              {/* Files Tab */}
              <TabsContent value="files" className="m-0 px-6 py-4 flex-1 overflow-y-auto">
                <div className="mb-4">
                  <input ref={fileInputRef} type="file" multiple onChange={handleFileUpload} className="hidden" accept="*/*" />
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={isUploading}
                    className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-muted text-foreground text-xs font-medium hover:bg-muted/80 transition-colors disabled:opacity-50"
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
                          className="flex items-center gap-3 p-3 rounded-xl bg-muted/50 border border-border hover:border-primary/50 transition-colors group cursor-pointer"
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
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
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
                              className="p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors"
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
        )}
      </RightDrawer>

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
          />
        </ModalBody>
        <ModalFooter>
          <Button variant="outline" onClick={() => setShowBlockModal(false)}>
            Cancel
          </Button>
          <Button
            onClick={handleBlock}
            isLoading={blockMutation.isPending}
            disabled={!blockReason.trim()}
            className="bg-red-500 hover:bg-red-600 text-white"
          >
            Block Task
          </Button>
        </ModalFooter>
      </Modal>

      {/* Edit Modal */}
      {task && (
        <EditTaskModal
          isOpen={showEditModal}
          onClose={() => setShowEditModal(false)}
          task={task}
        />
      )}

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
    </>
  );
}

export default TaskDrawer;
