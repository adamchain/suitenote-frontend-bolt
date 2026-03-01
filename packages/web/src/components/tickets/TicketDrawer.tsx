import { useState } from 'react';
import { formatDistanceToNow, format } from 'date-fns';
import { RightDrawer, DrawerSection, DrawerField } from '../ui/RightDrawer';
import { Button } from '../ui/Button';
import { Badge } from '../ui/Badge';
import TicketStatusBadge from './TicketStatusBadge';
import TicketPriorityBadge from './TicketPriorityBadge';
import {
  useTicket,
  useUpdateTicket,
  useTicketComments,
  useAddTicketComment,
  useTicketActivity,
  useTicketChecklist,
  useUpdateTicketChecklist,
  type TicketComment,
  type ChecklistItem,
} from '../../services/tickets.api';
import { useUsers } from '../../services/settings.api';
import { toast } from '../../stores/notificationStore';
import { cn } from '../../lib/utils';
import type { TicketStatus, TicketPriority } from '@standard/shared';
import {
  Clock,
  Tag,
  ChatCircle,
  PaperPlaneTilt,
  CheckSquare,
  Square,
  Plus,
  Trash,
  Eye,
  EyeSlash,
} from '@phosphor-icons/react';

interface TicketDrawerProps {
  ticketId: string | null;
  onClose: () => void;
}

export default function TicketDrawer({ ticketId, onClose }: TicketDrawerProps) {
  const [activeTab, setActiveTab] = useState<'details' | 'comments' | 'activity'>('details');
  const [newComment, setNewComment] = useState('');
  const [isInternalComment, setIsInternalComment] = useState(false);
  const [newChecklistItem, setNewChecklistItem] = useState('');

  const { data: ticket, isLoading } = useTicket(ticketId || '');
  const { data: comments } = useTicketComments(ticketId || '');
  const { data: activity } = useTicketActivity(ticketId || '');
  const { data: checklist } = useTicketChecklist(ticketId || '');
  const { data: usersData } = useUsers();

  const updateTicketMutation = useUpdateTicket();
  const addCommentMutation = useAddTicketComment();
  const updateChecklistMutation = useUpdateTicketChecklist();

  const users = usersData?.users || [];

  const handleStatusChange = async (status: TicketStatus) => {
    if (!ticket) return;
    try {
      await updateTicketMutation.mutateAsync({ _id: ticket._id, status });
      toast.success('Status updated');
    } catch {
      toast.error('Failed to update status');
    }
  };

  const handlePriorityChange = async (priority: TicketPriority) => {
    if (!ticket) return;
    try {
      await updateTicketMutation.mutateAsync({ _id: ticket._id, priority });
      toast.success('Priority updated');
    } catch {
      toast.error('Failed to update priority');
    }
  };

  const handleAssigneeChange = async (assignedTo: string) => {
    if (!ticket) return;
    try {
      await updateTicketMutation.mutateAsync({
        _id: ticket._id,
        assignedTo: assignedTo || null,
      });
      toast.success('Assignee updated');
    } catch {
      toast.error('Failed to update assignee');
    }
  };

  const handleAddComment = async () => {
    if (!ticket || !newComment.trim()) return;
    try {
      await addCommentMutation.mutateAsync({
        ticketId: ticket._id,
        content: newComment.trim(),
        isInternal: isInternalComment,
      });
      setNewComment('');
      toast.success('Comment added');
    } catch {
      toast.error('Failed to add comment');
    }
  };

  const handleAddChecklistItem = async () => {
    if (!ticket || !newChecklistItem.trim()) return;
    const items = checklist?.items || [];
    const newItem: ChecklistItem = {
      id: `item_${Date.now()}`,
      text: newChecklistItem.trim(),
      isCompleted: false,
      order: items.length,
    };
    try {
      await updateChecklistMutation.mutateAsync({
        ticketId: ticket._id,
        items: [...items, newItem],
      });
      setNewChecklistItem('');
    } catch {
      toast.error('Failed to add checklist item');
    }
  };

  const handleToggleChecklistItem = async (itemId: string) => {
    if (!ticket || !checklist) return;
    const items = checklist.items.map((item: ChecklistItem) =>
      item.id === itemId ? { ...item, isCompleted: !item.isCompleted } : item
    );
    try {
      await updateChecklistMutation.mutateAsync({ ticketId: ticket._id, items });
    } catch {
      toast.error('Failed to update checklist');
    }
  };

  const handleDeleteChecklistItem = async (itemId: string) => {
    if (!ticket || !checklist) return;
    const items = checklist.items.filter((item: ChecklistItem) => item.id !== itemId);
    try {
      await updateChecklistMutation.mutateAsync({ ticketId: ticket._id, items });
    } catch {
      toast.error('Failed to delete checklist item');
    }
  };

  const requesterName = ticket?.contact?.attributes
    ? `${ticket.contact.attributes.firstName || ''} ${ticket.contact.attributes.lastName || ''}`.trim()
    : ticket?.requesterName || ticket?.requesterEmail || 'Unknown';

  return (
    <RightDrawer
      open={!!ticketId}
      onOpenChange={(isOpen) => !isOpen && onClose()}
      title={ticket?.ticketNumber || 'Loading...'}
      isLoading={isLoading}
      width="wide"
    >
      {ticket && (
        <div className="flex flex-col h-full">
          {/* Header */}
          <div className="px-4 pb-4 border-b">
            <h2 className="text-lg font-semibold mb-2">{ticket.subject}</h2>
            <div className="flex items-center gap-2 flex-wrap">
              <TicketStatusBadge status={ticket.status} />
              <TicketPriorityBadge priority={ticket.priority} />
              {ticket.source && (
                <Badge variant="secondary" size="sm">
                  {ticket.source}
                </Badge>
              )}
            </div>
          </div>

          {/* Tabs */}
          <div className="flex border-b px-4">
            {(['details', 'comments', 'activity'] as const).map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={cn(
                  'px-4 py-2 text-sm font-medium border-b-2 -mb-px transition-colors',
                  activeTab === tab
                    ? 'border-primary text-primary'
                    : 'border-transparent text-muted-foreground hover:text-foreground'
                )}
              >
                {tab.charAt(0).toUpperCase() + tab.slice(1)}
                {tab === 'comments' && comments && comments.length > 0 && (
                  <span className="ml-1.5 text-xs bg-muted px-1.5 py-0.5 rounded-full">
                    {comments.length}
                  </span>
                )}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="flex-1 overflow-y-auto">
            {activeTab === 'details' && (
              <div className="p-4 space-y-4">
                {/* Description */}
                {ticket.description && (
                  <div>
                    <h4 className="text-sm font-medium mb-2">Description</h4>
                    <p className="text-sm text-muted-foreground whitespace-pre-wrap">
                      {ticket.description}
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
                        value={ticket.status}
                        onChange={(e) => handleStatusChange(e.target.value as TicketStatus)}
                        className="w-full px-2 py-1 text-sm border rounded bg-background"
                      >
                        <option value="open">Open</option>
                        <option value="in_progress">In Progress</option>
                        <option value="waiting">Waiting</option>
                        <option value="resolved">Resolved</option>
                        <option value="closed">Closed</option>
                      </select>
                    </DrawerField>

                    {/* Priority */}
                    <DrawerField label="Priority">
                      <select
                        value={ticket.priority}
                        onChange={(e) => handlePriorityChange(e.target.value as TicketPriority)}
                        className="w-full px-2 py-1 text-sm border rounded bg-background"
                      >
                        <option value="low">Low</option>
                        <option value="normal">Normal</option>
                        <option value="high">High</option>
                        <option value="urgent">Urgent</option>
                      </select>
                    </DrawerField>

                    {/* Assignee */}
                    <DrawerField label="Assignee">
                      <select
                        value={ticket.assignedTo?.toString() || ''}
                        onChange={(e) => handleAssigneeChange(e.target.value)}
                        className="w-full px-2 py-1 text-sm border rounded bg-background"
                      >
                        <option value="">Unassigned</option>
                        {users.map((user) => (
                          <option key={user._id} value={user._id}>
                            {user.firstName} {user.lastName}
                          </option>
                        ))}
                      </select>
                    </DrawerField>

                    {/* Requester */}
                    <DrawerField label="Requester">
                      <span className="text-sm">{requesterName}</span>
                    </DrawerField>

                    {/* Created */}
                    <DrawerField label="Created">
                      <span className="text-sm">
                        {format(new Date(ticket.createdAt), 'MMM d, yyyy h:mm a')}
                      </span>
                    </DrawerField>

                    {/* SLA Due */}
                    {ticket.slaDueAt && (
                      <DrawerField label="SLA Due">
                        <span className={cn(
                          'text-sm',
                          new Date(ticket.slaDueAt) < new Date() && 'text-destructive'
                        )}>
                          {format(new Date(ticket.slaDueAt), 'MMM d, yyyy h:mm a')}
                        </span>
                      </DrawerField>
                    )}
                  </div>
                </DrawerSection>

                {/* Checklist Section */}
                <DrawerSection
                  title="Checklist"
                  collapsible
                >
                  <div className="space-y-2">
                    {checklist?.items?.map((item: ChecklistItem) => (
                      <div
                        key={item.id}
                        className="flex items-center gap-2 group"
                      >
                        <button
                          onClick={() => handleToggleChecklistItem(item.id)}
                          className="text-muted-foreground hover:text-foreground"
                        >
                          {item.isCompleted ? (
                            <CheckSquare className="h-4 w-4 text-green-500" weight="fill" />
                          ) : (
                            <Square className="h-4 w-4" />
                          )}
                        </button>
                        <span className={cn(
                          'flex-1 text-sm',
                          item.isCompleted && 'line-through text-muted-foreground'
                        )}>
                          {item.text}
                        </span>
                        <button
                          onClick={() => handleDeleteChecklistItem(item.id)}
                          className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-opacity"
                        >
                          <Trash className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}

                    {/* Add new item */}
                    <div className="flex items-center gap-2">
                      <Plus className="h-4 w-4 text-muted-foreground" />
                      <input
                        type="text"
                        value={newChecklistItem}
                        onChange={(e) => setNewChecklistItem(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            handleAddChecklistItem();
                          }
                        }}
                        placeholder="Add checklist item..."
                        className="flex-1 text-sm bg-transparent border-none outline-none placeholder:text-muted-foreground"
                      />
                    </div>
                  </div>
                </DrawerSection>

                {/* Tags */}
                {ticket.tags && ticket.tags.length > 0 && (
                  <DrawerSection title="Tags">
                    <div className="flex flex-wrap gap-1">
                      {ticket.tags.map((tag) => (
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

            {activeTab === 'comments' && (
              <div className="flex flex-col h-full">
                {/* Comments List */}
                <div className="flex-1 overflow-y-auto p-4 space-y-4">
                  {comments?.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <ChatCircle className="h-8 w-8 mx-auto mb-2 opacity-50" />
                      <p className="text-sm">No comments yet</p>
                    </div>
                  ) : (
                    comments?.map((comment: TicketComment) => (
                      <div
                        key={comment._id}
                        className={cn(
                          'p-3 rounded-lg',
                          comment.isInternal ? 'bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900' : 'bg-muted'
                        )}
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
                  <div className="flex items-center gap-2 mb-2">
                    <button
                      onClick={() => setIsInternalComment(!isInternalComment)}
                      className={cn(
                        'flex items-center gap-1 text-xs px-2 py-1 rounded',
                        isInternalComment
                          ? 'bg-amber-100 dark:bg-amber-900/30 text-amber-700 dark:text-amber-400'
                          : 'bg-muted text-muted-foreground'
                      )}
                    >
                      {isInternalComment ? (
                        <>
                          <EyeSlash className="h-3 w-3" />
                          Internal note
                        </>
                      ) : (
                        <>
                          <Eye className="h-3 w-3" />
                          Public reply
                        </>
                      )}
                    </button>
                  </div>
                  <div className="flex gap-2">
                    <textarea
                      value={newComment}
                      onChange={(e) => setNewComment(e.target.value)}
                      placeholder={isInternalComment ? 'Add an internal note...' : 'Write a reply...'}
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
                </div>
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
                    {activity?.map((item) => (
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
      return 'created this ticket';
    case 'status_changed':
      return `changed status from ${oldValue} to ${newValue}`;
    case 'priority_changed':
      return `changed priority from ${oldValue} to ${newValue}`;
    case 'assigned':
      return 'assigned this ticket';
    case 'reassigned':
      return 'reassigned this ticket';
    case 'comment_added':
      return 'added a comment';
    case 'comment_internal':
      return 'added an internal note';
    case 'resolved':
      return 'resolved this ticket';
    case 'closed':
      return 'closed this ticket';
    case 'reopened':
      return 'reopened this ticket';
    default:
      return action;
  }
}
