import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useContact,
  useUpdateContact,
  useDeleteContact,
  useContactLifecycleConfigs,
  useTransitionContactStatus,
  useAddContactNote,
} from '../../services/contacts.api';
import { usePortalUserByContact, useCreatePortalUser, useResendAccessCode } from '../../services/portalConfig.api';
import { useCreateTask, useTasks } from '../../services/tasks.api';
import { useCreateEvent, useEventTypes } from '../../services/scheduling.api';
import { useUsers } from '../../services/settings.api';
import { RightDrawer, DrawerSection } from '../ui/RightDrawer';
import { InlineEdit } from '../ui/InlineEdit';
import { Button } from '../ui/Button';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { Modal } from '../ui/Modal';
import { Input, TextArea, Select } from '../ui/Form';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../ui/Tabs';
import { getInitials, formatDate, cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { useAuthStore } from '../../stores/authStore';
import { RelationshipSection } from './RelationshipSection';
import {
  Envelope,
  Phone,
  Buildings,
  Pencil,
  Trash,
  Calendar,
  ListChecks,
  CaretDown,
  CheckCircle,
  User,
  Key,
  PaperPlaneTilt,
  MapPin,
  Check,
} from '@phosphor-icons/react';

/**
 * Phase Two: ContactDrawer - Contact profile viewer/editor in drawer
 *
 * Opens contact details in a right drawer without navigating away.
 * Supports inline editing for simple fields.
 */

interface ContactDrawerProps {
  /** Contact ID to display */
  contactId: string | null;
  /** Whether drawer is open */
  open: boolean;
  /** Callback to close drawer */
  onClose: () => void;
  /** Callback when contact is deleted */
  onDelete?: () => void;
}

export function ContactDrawer({ contactId, open, onClose, onDelete }: ContactDrawerProps) {
  const navigate = useNavigate();
  const currentUser = useAuthStore((state) => state.user);

  // UI State
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);

  // Modal states
  const [showCreateTaskModal, setShowCreateTaskModal] = useState(false);
  const [showLogCallModal, setShowLogCallModal] = useState(false);
  const [showScheduleMeetingModal, setShowScheduleMeetingModal] = useState(false);

  // Form states
  const [taskTitle, setTaskTitle] = useState('');
  const [taskDescription, setTaskDescription] = useState('');
  const [taskDueDate, setTaskDueDate] = useState('');
  const [taskAssignee, setTaskAssignee] = useState('');
  const [callNote, setCallNote] = useState('');
  const [meetingTitle, setMeetingTitle] = useState('');
  const [meetingDate, setMeetingDate] = useState('');
  const [meetingStartTime, setMeetingStartTime] = useState('');
  const [meetingEndTime, setMeetingEndTime] = useState('');

  // Queries
  const { data: contact, isLoading } = useContact(contactId || '');
  const { data: lifecycleConfigs } = useContactLifecycleConfigs();
  const { data: usersData } = useUsers();
  const { data: eventTypes } = useEventTypes();
  const { data: tasksData } = useTasks({ contactId: contactId || undefined });
  const { data: portalUser, isLoading: isLoadingPortalUser } = usePortalUserByContact(contactId || '');

  // Mutations
  const updateContactMutation = useUpdateContact();
  const deleteContactMutation = useDeleteContact();
  const transitionStatusMutation = useTransitionContactStatus();
  const addNoteMutation = useAddContactNote();
  const createTaskMutation = useCreateTask();
  const createEventMutation = useCreateEvent();
  const createPortalUserMutation = useCreatePortalUser();
  const resendAccessCodeMutation = useResendAccessCode();

  const contactTasks = tasksData?.tasks || [];
  const userOptions = usersData?.users?.map((user) => ({
    value: user._id,
    label: `${user.firstName} ${user.lastName}`,
  })) || [];

  // Get all available contact types
  const contactTypes = [...new Set(lifecycleConfigs?.map((c) => c.contactType) || [])];

  // Get available statuses for this contact type
  const availableStatuses = lifecycleConfigs?.find(
    (c) => c.contactType === contact?.contactType
  )?.states || [];

  // Handle inline field updates
  const handleUpdateField = async (field: string, value: string) => {
    if (!contact) return;

    try {
      if (field.startsWith('attributes.')) {
        const attrField = field.replace('attributes.', '');
        await updateContactMutation.mutateAsync({
          _id: contact._id,
          attributes: {
            ...contact.attributes,
            [attrField]: value,
          },
        });
      } else {
        await updateContactMutation.mutateAsync({
          _id: contact._id,
          [field]: value,
        });
      }
      toast.success('Contact updated');
    } catch {
      toast.error('Failed to update contact');
      throw new Error('Failed to update');
    }
  };

  // Handle status change
  const handleStatusChange = async (newStatus: string) => {
    if (!contact) return;

    try {
      await transitionStatusMutation.mutateAsync({
        contactId: contact._id,
        newStatus,
      });
      toast.success('Status updated');
      setShowStatusDropdown(false);
    } catch {
      toast.error('Failed to update status');
    }
  };

  // Handle type change
  const handleChangeType = async (newType: string) => {
    if (!contact || newType === contact.contactType) {
      setShowTypeDropdown(false);
      return;
    }
    try {
      await updateContactMutation.mutateAsync({
        _id: contact._id,
        contactType: newType,
      });
      toast.success('Contact type updated');
      setShowTypeDropdown(false);
    } catch {
      toast.error('Failed to update contact type');
    }
  };

  // Handle delete
  const handleDelete = async () => {
    if (!contact) return;

    try {
      await deleteContactMutation.mutateAsync(contact._id);
      toast.success('Contact deleted');
      setShowDeleteDialog(false);
      onClose();
      onDelete?.();
    } catch {
      toast.error('Failed to delete contact');
    }
  };

  // Handle create task
  const handleCreateTask = async () => {
    const missingFields = [];
    if (!taskTitle.trim()) missingFields.push('Title');
    if (!taskDueDate) missingFields.push('Due Date');
    if (!contact) missingFields.push('Contact');
    if (missingFields.length > 0) {
      toast.error(`Please fill in: ${missingFields.join(', ')}`);
      return;
    }
    try {
      await createTaskMutation.mutateAsync({
        title: taskTitle.trim(),
        description: taskDescription.trim() || undefined,
        assignedTo: taskAssignee || currentUser?._id || '',
        dueAt: new Date(taskDueDate).toISOString(),
        contactId: contact._id,
        priority: 'normal',
      });
      setTaskTitle('');
      setTaskDescription('');
      setTaskDueDate('');
      setTaskAssignee('');
      setShowCreateTaskModal(false);
      toast.success('Task created');
    } catch {
      toast.error('Failed to create task');
    }
  };

  // Handle log call
  const handleLogCall = async () => {
    if (!contact || !callNote.trim()) return;
    try {
      await addNoteMutation.mutateAsync({
        contactId: contact._id,
        content: `Call Log:\n${callNote.trim()}`,
        isInternal: true,
      });
      setCallNote('');
      setShowLogCallModal(false);
      toast.success('Call logged');
    } catch {
      toast.error('Failed to log call');
    }
  };

  // Handle schedule meeting
  const handleScheduleMeeting = async () => {
    if (!contact || !meetingTitle.trim() || !meetingDate || !meetingStartTime || !meetingEndTime) return;
    try {
      const startAt = new Date(`${meetingDate}T${meetingStartTime}`).toISOString();
      const endAt = new Date(`${meetingDate}T${meetingEndTime}`).toISOString();
      const defaultEventType = eventTypes?.[0];

      await createEventMutation.mutateAsync({
        eventTypeId: defaultEventType?._id || '',
        title: meetingTitle.trim(),
        startAt,
        endAt,
        participants: [{ type: 'contact', contactId: contact._id }],
      });
      setMeetingTitle('');
      setMeetingDate('');
      setMeetingStartTime('');
      setMeetingEndTime('');
      setShowScheduleMeetingModal(false);
      toast.success('Meeting scheduled');
    } catch {
      toast.error('Failed to schedule meeting');
    }
  };

  // Handle portal invite
  const handleInviteToPortal = async () => {
    if (!contact?.attributes.email) {
      toast.error('Contact must have an email address');
      return;
    }
    try {
      await createPortalUserMutation.mutateAsync({
        contactId: contact._id,
        email: contact.attributes.email,
        sendWelcomeEmail: true,
      });
      toast.success('Portal invitation sent');
    } catch (error: any) {
      toast.error(error?.response?.data?.error?.message || 'Failed to invite to portal');
    }
  };

  // Handle resend access code
  const handleResendAccessCode = async () => {
    if (!portalUser?.id) return;
    try {
      await resendAccessCodeMutation.mutateAsync(portalUser.id);
      toast.success('Access code resent');
    } catch {
      toast.error('Failed to resend access code');
    }
  };

  // Navigate to full page (for complex editing)
  const handleOpenFullPage = () => {
    if (contact) {
      navigate(`/contacts/${contact._id}`);
      onClose();
    }
  };

  // Toggle edit mode
  const toggleEditMode = () => {
    setIsEditMode(!isEditMode);
  };

  const fullName = contact
    ? `${contact.attributes.firstName} ${contact.attributes.lastName}`
    : '';

  return (
    <>
      <RightDrawer
        open={open}
        onOpenChange={(isOpen) => !isOpen && onClose()}
        title={fullName}
        subtitle={contact?.contactType ? `${contact.contactType.charAt(0).toUpperCase()}${contact.contactType.slice(1)}` : undefined}
        isLoading={isLoading}
        width="wide"
        actions={
          contact && (
            <>
              <Button
                variant={isEditMode ? 'primary' : 'ghost'}
                size="sm"
                onClick={toggleEditMode}
                title={isEditMode ? 'Done editing' : 'Edit contact'}
              >
                {isEditMode ? (
                  <>
                    <Check className="h-4 w-4 mr-1" />
                    Done
                  </>
                ) : (
                  <>
                    <Pencil className="h-4 w-4 mr-1" />
                    Edit
                  </>
                )}
              </Button>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setShowDeleteDialog(true)}
                className="text-destructive hover:text-destructive"
                title="Delete contact"
              >
                <Trash className="h-4 w-4" />
              </Button>
            </>
          )
        }
      >
        {contact && (
          <div className="divide-y divide-border">
            {/* Profile Header */}
            <DrawerSection>
              <div className="flex items-center gap-4">
                <div className="h-14 w-14 rounded-full bg-primary-500/10 flex items-center justify-center ring-2 ring-primary-500/20">
                  <span className="text-xl font-semibold text-primary-600 dark:text-primary-400">
                    {getInitials(fullName)}
                  </span>
                </div>
                <div className="flex-1 min-w-0">
                  <h2 className="text-lg font-semibold text-foreground truncate">
                    {fullName}
                  </h2>
                  {contact.attributes.company && (
                    <p className="text-sm text-muted-foreground flex items-center gap-1">
                      <Buildings className="h-3.5 w-3.5" />
                      {contact.attributes.company}
                    </p>
                  )}
                  <div className="flex items-center gap-2 mt-2 flex-wrap">
                    {/* Type Badge with Dropdown */}
                    <div className="relative">
                      <button
                        onClick={() => contactTypes.length > 1 && setShowTypeDropdown(!showTypeDropdown)}
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-colors',
                          'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400',
                          contactTypes.length > 1 && 'cursor-pointer hover:bg-blue-200 dark:hover:bg-blue-500/30'
                        )}
                      >
                        <span className="capitalize">{contact.contactType.replace(/_/g, ' ')}</span>
                        {contactTypes.length > 1 && (
                          <CaretDown className={cn('h-3 w-3 transition-transform', showTypeDropdown && 'rotate-180')} />
                        )}
                      </button>
                      {showTypeDropdown && contactTypes.length > 1 && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setShowTypeDropdown(false)} />
                          <div className="absolute left-0 top-full mt-1 w-40 bg-popover rounded-lg shadow-lg border border-border py-1 z-20">
                            {contactTypes.map((type) => (
                              <button
                                key={type}
                                onClick={() => handleChangeType(type)}
                                disabled={updateContactMutation.isPending}
                                className={cn(
                                  'w-full px-3 py-1.5 text-left text-sm hover:bg-muted transition-colors',
                                  type === contact.contactType && 'text-blue-600 dark:text-blue-400 font-medium'
                                )}
                              >
                                <span className="capitalize">{type.replace(/_/g, ' ')}</span>
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                    {/* Status Badge with Dropdown */}
                    <div className="relative">
                      <button
                        onClick={() => availableStatuses.length > 0 && setShowStatusDropdown(!showStatusDropdown)}
                        className={cn(
                          'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium transition-colors',
                          contact.status === 'active' || contact.status === 'customer'
                            ? 'bg-green-100 text-green-600 dark:bg-green-500/20 dark:text-green-400'
                            : contact.status === 'lead' || contact.status === 'prospect'
                            ? 'bg-primary-100 text-primary-600 dark:bg-primary-500/20 dark:text-primary-400'
                            : 'bg-muted text-muted-foreground',
                          availableStatuses.length > 0 && 'cursor-pointer hover:opacity-80'
                        )}
                      >
                        <span className="capitalize">{contact.status}</span>
                        {availableStatuses.length > 0 && (
                          <CaretDown className={cn('h-3 w-3 transition-transform', showStatusDropdown && 'rotate-180')} />
                        )}
                      </button>
                      {showStatusDropdown && availableStatuses.length > 0 && (
                        <>
                          <div className="fixed inset-0 z-10" onClick={() => setShowStatusDropdown(false)} />
                          <div className="absolute left-0 top-full mt-1 z-20 bg-popover border border-border rounded-lg shadow-lg py-1 min-w-[120px]">
                            {availableStatuses.map((s) => (
                              <button
                                key={s.name}
                                onClick={() => handleStatusChange(s.name)}
                                className="w-full px-3 py-1.5 text-left text-sm hover:bg-muted transition-colors"
                              >
                                {s.label}
                              </button>
                            ))}
                          </div>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </DrawerSection>

            {/* Tabs Section */}
            <DrawerSection className="!py-0">
              <Tabs defaultValue="activity" className="w-full">
                <TabsList className="w-full justify-start border-b border-border rounded-none bg-transparent p-0 h-auto">
                  <TabsTrigger value="activity" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary-500 data-[state=active]:bg-transparent px-3 py-2">
                    Activity
                  </TabsTrigger>
                  <TabsTrigger value="tasks" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary-500 data-[state=active]:bg-transparent px-3 py-2">
                    Tasks ({contactTasks.length})
                  </TabsTrigger>
                  <TabsTrigger value="info" className="rounded-none border-b-2 border-transparent data-[state=active]:border-primary-500 data-[state=active]:bg-transparent px-3 py-2">
                    Info
                  </TabsTrigger>
                </TabsList>

                <TabsContent value="activity" className="pt-4">
                  {/* Quick Actions */}
                  <div className="flex flex-wrap gap-2 pb-4 border-b border-border">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowCreateTaskModal(true)}
                    >
                      <ListChecks className="h-4 w-4 mr-1" />
                      Task
                    </Button>
                    {contact.attributes.email && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => navigate(`/emails?tab=compose&to=${encodeURIComponent(contact.attributes.email!)}&name=${encodeURIComponent(fullName)}`)}
                      >
                        <Envelope className="h-4 w-4 mr-1" />
                        Email
                      </Button>
                    )}
                    {contact.attributes.phone && (
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => window.location.href = `tel:${contact.attributes.phone}`}
                      >
                        <Phone className="h-4 w-4 mr-1" />
                        Call
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowLogCallModal(true)}
                    >
                      <Phone className="h-4 w-4 mr-1" />
                      Log
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowScheduleMeetingModal(true)}
                    >
                      <Calendar className="h-4 w-4 mr-1" />
                      Meet
                    </Button>
                  </div>

                  {/* Activity Timeline */}
                  <div className="space-y-2 mt-4 max-h-[300px] overflow-y-auto">
                    {contactTasks
                      .filter(task => task.status === 'completed')
                      .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime())
                      .map(task => (
                        <div key={`completed-${task._id}`} className="flex items-start gap-3 p-2 bg-muted/50 rounded-lg border border-border/50">
                          <div className="h-6 w-6 rounded-full bg-green-500/10 flex items-center justify-center flex-shrink-0">
                            <CheckCircle className="h-3 w-3 text-green-500" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-foreground">Task completed: {task.title}</p>
                            <p className="text-xs text-muted-foreground">{formatDate(task.updatedAt || task.createdAt)}</p>
                          </div>
                        </div>
                      ))}

                    {contactTasks
                      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                      .slice(0, 5)
                      .map(task => (
                        <div key={`created-${task._id}`} className="flex items-start gap-3 p-2 bg-muted/50 rounded-lg border border-border/50">
                          <div className="h-6 w-6 rounded-full bg-orange-500/10 flex items-center justify-center flex-shrink-0">
                            <ListChecks className="h-3 w-3 text-orange-500" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-xs text-foreground">Task created: {task.title}</p>
                            <p className="text-xs text-muted-foreground">{formatDate(task.createdAt)}</p>
                          </div>
                        </div>
                      ))}

                    <div className="flex items-start gap-3 p-2 bg-muted/50 rounded-lg border border-border/50">
                      <div className="h-6 w-6 rounded-full bg-primary-500/10 flex items-center justify-center flex-shrink-0">
                        <User className="h-3 w-3 text-primary-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-xs text-foreground">Contact created</p>
                        <p className="text-xs text-muted-foreground">{formatDate(contact.createdAt)}</p>
                      </div>
                    </div>
                  </div>
                </TabsContent>

                <TabsContent value="tasks" className="pt-4">
                  {contactTasks.length === 0 ? (
                    <div className="text-center py-6 text-muted-foreground">
                      <ListChecks className="h-10 w-10 mx-auto mb-2 opacity-40" />
                      <p className="text-sm">No tasks for this contact.</p>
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
                    <div className="space-y-2 max-h-[350px] overflow-y-auto">
                      {contactTasks.map((task) => (
                        <div
                          key={task._id}
                          className="flex items-center gap-3 p-2 bg-muted/50 rounded-lg border border-border/50 hover:bg-muted transition-colors"
                        >
                          <div className={cn(
                            'h-4 w-4 rounded-full border-2 flex items-center justify-center flex-shrink-0',
                            task.status === 'completed'
                              ? 'bg-green-500 border-green-500'
                              : 'border-muted-foreground/40'
                          )}>
                            {task.status === 'completed' && (
                              <CheckCircle className="h-2.5 w-2.5 text-white" weight="bold" />
                            )}
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className={cn(
                              'text-sm truncate',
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
                </TabsContent>

                <TabsContent value="info" className="pt-4 space-y-4">
                  {/* Contact Information - Inline Editable when in edit mode */}
                  {isEditMode ? (
                    <div className="space-y-1">
                      <InlineEdit
                        label="First Name"
                        value={contact.attributes.firstName}
                        onSave={(value) => handleUpdateField('attributes.firstName', value)}
                        placeholder="Enter first name"
                      />
                      <InlineEdit
                        label="Last Name"
                        value={contact.attributes.lastName}
                        onSave={(value) => handleUpdateField('attributes.lastName', value)}
                        placeholder="Enter last name"
                      />
                      <InlineEdit
                        label="Email"
                        value={contact.attributes.email || ''}
                        onSave={(value) => handleUpdateField('attributes.email', value)}
                        type="email"
                        placeholder="Enter email"
                      />
                      <InlineEdit
                        label="Phone"
                        value={contact.attributes.phone || ''}
                        onSave={(value) => handleUpdateField('attributes.phone', value)}
                        type="phone"
                        placeholder="Enter phone"
                      />
                      <InlineEdit
                        label="Company"
                        value={contact.attributes.company || ''}
                        onSave={(value) => handleUpdateField('attributes.company', value)}
                        placeholder="Enter company"
                      />
                    </div>
                  ) : (
                    <dl className="space-y-3">
                      {contact.attributes.email && (
                        <div>
                          <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Email</dt>
                          <dd className="mt-1 flex items-center text-sm text-foreground">
                            <Envelope className="h-4 w-4 mr-2 text-muted-foreground" />
                            <a href={`mailto:${contact.attributes.email}`} className="hover:text-primary-500 transition-colors">
                              {contact.attributes.email}
                            </a>
                          </dd>
                        </div>
                      )}
                      {contact.attributes.phone && (
                        <div>
                          <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Phone</dt>
                          <dd className="mt-1 flex items-center text-sm text-foreground">
                            <Phone className="h-4 w-4 mr-2 text-muted-foreground" />
                            <a href={`tel:${contact.attributes.phone}`} className="hover:text-primary-500 transition-colors">
                              {contact.attributes.phone}
                            </a>
                          </dd>
                        </div>
                      )}
                      {contact.attributes.company && (
                        <div>
                          <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Company</dt>
                          <dd className="mt-1 flex items-center text-sm text-foreground">
                            <Buildings className="h-4 w-4 mr-2 text-muted-foreground" />
                            {contact.attributes.company}
                          </dd>
                        </div>
                      )}
                      {contact.attributes.address?.street1 && (
                        <div>
                          <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Address</dt>
                          <dd className="mt-1 flex items-start text-sm text-foreground">
                            <MapPin className="h-4 w-4 mr-2 mt-0.5 text-muted-foreground" />
                            <span>
                              {contact.attributes.address.street1}
                              {contact.attributes.address.street2 && <>, {contact.attributes.address.street2}</>}
                              <br />
                              {contact.attributes.address.city}, {contact.attributes.address.state} {contact.attributes.address.postalCode}
                              {contact.attributes.address.country && <><br />{contact.attributes.address.country}</>}
                            </span>
                          </dd>
                        </div>
                      )}
                    </dl>
                  )}

                  {/* Details */}
                  <div className="pt-3 border-t border-border">
                    <h4 className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">Details</h4>
                    <dl className="space-y-2">
                      <div className="flex justify-between text-sm">
                        <dt className="text-muted-foreground">Created</dt>
                        <dd className="text-foreground">{formatDate(contact.createdAt)}</dd>
                      </div>
                      <div className="flex justify-between text-sm">
                        <dt className="text-muted-foreground">Updated</dt>
                        <dd className="text-foreground">{formatDate(contact.updatedAt)}</dd>
                      </div>
                    </dl>
                  </div>
                </TabsContent>
              </Tabs>
            </DrawerSection>

            {/* Portal Access */}
            <DrawerSection title="Portal Access" collapsible>
              {isLoadingPortalUser ? (
                <div className="flex justify-center py-2">
                  <div className="animate-spin rounded-full h-5 w-5 border-2 border-muted border-t-primary-500" />
                </div>
              ) : portalUser ? (
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Status</span>
                    <span className={cn(
                      'inline-flex items-center px-2 py-0.5 rounded-full text-xs font-medium',
                      portalUser.status === 'active' ? 'bg-green-100 text-green-600 dark:bg-green-500/20 dark:text-green-400' : 'bg-muted text-muted-foreground'
                    )}>
                      {portalUser.status === 'active' ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  {portalUser.lastLoginAt && (
                    <div className="flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">Last Login</span>
                      <span className="text-sm text-foreground">{formatDate(portalUser.lastLoginAt)}</span>
                    </div>
                  )}
                  <Button
                    variant="outline"
                    size="sm"
                    className="w-full"
                    onClick={handleResendAccessCode}
                    isLoading={resendAccessCodeMutation.isPending}
                  >
                    <Key className="h-4 w-4 mr-1" />
                    Resend Access Code
                  </Button>
                </div>
              ) : (
                <div className="text-center py-2">
                  <p className="text-sm text-muted-foreground mb-3">
                    {contact.attributes.email
                      ? 'No portal access.'
                      : 'Add email to invite.'}
                  </p>
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={handleInviteToPortal}
                    isLoading={createPortalUserMutation.isPending}
                    disabled={!contact.attributes.email}
                  >
                    <PaperPlaneTilt className="h-4 w-4 mr-1" />
                    Invite to Portal
                  </Button>
                </div>
              )}
            </DrawerSection>

            {/* Relationships */}
            <DrawerSection title="Relationships" collapsible defaultCollapsed>
              <RelationshipSection contactId={contact._id} compact />
            </DrawerSection>

            {/* View Full Page Link */}
            <DrawerSection>
              <Button
                variant="outline"
                size="sm"
                className="w-full"
                onClick={handleOpenFullPage}
              >
                View Full Profile
              </Button>
            </DrawerSection>
          </div>
        )}
      </RightDrawer>

      {/* Delete Confirmation Dialog */}
      <ConfirmDialog
        isOpen={showDeleteDialog}
        onClose={() => setShowDeleteDialog(false)}
        title="Delete Contact"
        message={`Are you sure you want to delete ${fullName}? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        onConfirm={handleDelete}
        isLoading={deleteContactMutation.isPending}
      />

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
            value={taskTitle}
            onChange={(e) => setTaskTitle(e.target.value)}
            required
          />
          <TextArea
            label="Description"
            placeholder="Add details about this task..."
            value={taskDescription}
            onChange={(e) => setTaskDescription(e.target.value)}
            rows={3}
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Due Date"
              type="date"
              value={taskDueDate}
              onChange={(e) => setTaskDueDate(e.target.value)}
              required
            />
            <Select
              label="Assign To"
              value={taskAssignee}
              onChange={(e) => setTaskAssignee(e.target.value)}
              options={[{ value: '', label: 'Myself' }, ...userOptions]}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowCreateTaskModal(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleCreateTask}
              isLoading={createTaskMutation.isPending}
            >
              Create Task
            </Button>
          </div>
        </div>
      </Modal>

      {/* Log Call Modal */}
      <Modal
        isOpen={showLogCallModal}
        onClose={() => setShowLogCallModal(false)}
        title="Log Call"
        size="md"
      >
        <div className="space-y-4">
          <TextArea
            label="Call Notes"
            placeholder="What was discussed during the call?"
            value={callNote}
            onChange={(e) => setCallNote(e.target.value)}
            rows={4}
          />
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setShowLogCallModal(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleLogCall}
              isLoading={addNoteMutation.isPending}
              disabled={!callNote.trim()}
            >
              Log Call
            </Button>
          </div>
        </div>
      </Modal>

      {/* Schedule Meeting Modal */}
      <Modal
        isOpen={showScheduleMeetingModal}
        onClose={() => setShowScheduleMeetingModal(false)}
        title="Schedule Meeting"
        size="md"
      >
        <div className="space-y-4">
          <Input
            label="Meeting Title"
            placeholder="Meeting with..."
            value={meetingTitle}
            onChange={(e) => setMeetingTitle(e.target.value)}
            required
          />
          <Input
            label="Date"
            type="date"
            value={meetingDate}
            onChange={(e) => setMeetingDate(e.target.value)}
            required
          />
          <div className="grid grid-cols-2 gap-3">
            <Input
              label="Start Time"
              type="time"
              value={meetingStartTime}
              onChange={(e) => setMeetingStartTime(e.target.value)}
              required
            />
            <Input
              label="End Time"
              type="time"
              value={meetingEndTime}
              onChange={(e) => setMeetingEndTime(e.target.value)}
              required
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <Button variant="outline" onClick={() => setShowScheduleMeetingModal(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleScheduleMeeting}
              isLoading={createEventMutation.isPending}
              disabled={!meetingTitle.trim() || !meetingDate || !meetingStartTime || !meetingEndTime}
            >
              Schedule Meeting
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}

export default ContactDrawer;
