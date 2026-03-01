import { useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { useContact, useDeleteContact, useTransitionContactStatus, useContactLifecycleConfigs, useAddContactNote, useUpdateContact } from '../../services/contacts.api';
import { usePortalUserByContact, useCreatePortalUser, useResendAccessCode } from '../../services/portalConfig.api';
import { useCreateTask, useTasks } from '../../services/tasks.api';
import { useCreateEvent, useEventTypes } from '../../services/scheduling.api';
import { useUsers } from '../../services/settings.api';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../../components/ui/Tabs';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { PageLoader } from '../../components/ui/LoadingSpinner';
import { Modal } from '../../components/ui/Modal';
import { Input, TextArea, Select } from '../../components/ui/Form';
import { getInitials, formatDate, cn } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { useAuthStore } from '../../stores/authStore';
import {
  ArrowLeft,
  Buildings,
  Calendar,
  CaretDown,
  CaretRight,
  CheckCircle,
  Envelope,
  Key,
  ListChecks,
  MapPin,
  PaperPlaneTilt,
  Pencil,
  Phone,
  Trash,
  User,
  UserCheck,
} from '@phosphor-icons/react';
import { RelationshipSection } from '../../components/contacts/RelationshipSection';

export default function ContactDetailPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const currentUser = useAuthStore((state) => state.user);

  // State
  const [showDeleteDialog, setShowDeleteDialog] = useState(false);
  const [showStatusDropdown, setShowStatusDropdown] = useState(false);
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);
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
  const { data: contact, isLoading } = useContact(id!);
  const { data: lifecycleConfigs } = useContactLifecycleConfigs();
  const { data: usersData } = useUsers();
  const { data: eventTypes } = useEventTypes();
  const { data: tasksData } = useTasks({ contactId: id });
  const { data: portalUser, isLoading: isLoadingPortalUser } = usePortalUserByContact(id!);

  // Mutations
  const deleteContactMutation = useDeleteContact();
  const transitionStatusMutation = useTransitionContactStatus();
  const updateContactMutation = useUpdateContact();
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

  if (isLoading) {
    return <PageLoader />;
  }

  if (!contact) {
    return (
      <div className="text-center py-12">
        <h2 className="text-lg font-semibold text-foreground">Contact not found</h2>
        <p className="mt-2 text-sm text-muted-foreground">The contact you're looking for doesn't exist.</p>
        <Button onClick={() => navigate('/contacts')} className="mt-4">
          Back to Contacts
        </Button>
      </div>
    );
  }

  const { attributes } = contact;

  // Get lifecycle config for this contact type
  const lifecycleConfig = lifecycleConfigs?.find((c) => c.contactType === contact.contactType);
  const currentState = lifecycleConfig?.states.find((s) => s.name === contact.status);
  const allowedTransitions = currentState?.allowedTransitions || [];
  const availableNextStates = lifecycleConfig?.states.filter((s) => allowedTransitions.includes(s.name)) || [];

  // Get all available contact types
  const contactTypes = [...new Set(lifecycleConfigs?.map((c) => c.contactType) || [])];

  // Handlers
  const handleDelete = async () => {
    try {
      await deleteContactMutation.mutateAsync(contact._id);
      toast.success('Contact deleted');
      navigate('/contacts');
    } catch {
      toast.error('Failed to delete contact');
    }
  };

  const handleTransition = async (newStatus: string) => {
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

  const handleChangeType = async (newType: string) => {
    if (newType === contact.contactType) {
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

  const handleCreateTask = async () => {
    const missingFields = [];
    if (!taskTitle.trim()) missingFields.push('Title');
    if (!taskDueDate) missingFields.push('Due Date');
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

  const handleLogCall = async () => {
    if (!callNote.trim()) return;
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

  const handleScheduleMeeting = async () => {
    if (!meetingTitle.trim() || !meetingDate || !meetingStartTime || !meetingEndTime) return;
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

  const handleInviteToPortal = async () => {
    if (!contact.attributes.email) {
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

  const handleResendAccessCode = async () => {
    if (!portalUser?.id) return;
    try {
      await resendAccessCodeMutation.mutateAsync(portalUser.id);
      toast.success('Access code resent');
    } catch {
      toast.error('Failed to resend access code');
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto">
      {/* Header */}
      <div className="mb-8">
        <Link
          to="/contacts"
          className="inline-flex items-center text-sm text-muted-foreground hover:text-foreground mb-4 transition-colors"
        >
          <ArrowLeft className="h-4 w-4 mr-1.5" />
          Back to Contacts
        </Link>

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
                {/* Type dropdown */}
                <div className="relative">
                  <button
                    onClick={() => contactTypes.length > 1 && setShowTypeDropdown(!showTypeDropdown)}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium transition-colors',
                      'bg-blue-100 text-blue-600 dark:bg-blue-500/20 dark:text-blue-400',
                      contactTypes.length > 1 && 'cursor-pointer hover:bg-blue-200 dark:hover:bg-blue-500/30'
                    )}
                    title={contactTypes.length > 1 ? 'Click to change type' : 'Only one contact type available'}
                  >
                    <span className="capitalize">{contact.contactType.replace(/_/g, ' ')}</span>
                    {contactTypes.length > 1 && (
                      <CaretDown className={cn('h-3 w-3 transition-transform', showTypeDropdown && 'rotate-180')} />
                    )}
                  </button>
                  {showTypeDropdown && contactTypes.length > 1 && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setShowTypeDropdown(false)} />
                      <div className="absolute left-0 top-full mt-1 w-48 bg-popover rounded-lg shadow-lg border border-border py-1 z-20">
                        <div className="px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase border-b border-border">
                          Change Type
                        </div>
                        {contactTypes.map((type) => (
                          <button
                            key={type}
                            onClick={() => handleChangeType(type)}
                            disabled={updateContactMutation.isPending}
                            className={cn(
                              'w-full px-3 py-2 text-left text-sm hover:bg-muted flex items-center gap-2 disabled:opacity-50 transition-colors',
                              type === contact.contactType ? 'text-blue-600 dark:text-blue-400 font-medium' : 'text-foreground'
                            )}
                          >
                            {type === contact.contactType && <CheckCircle className="h-3 w-3" />}
                            {type !== contact.contactType && <CaretRight className="h-3 w-3 text-muted-foreground" />}
                            <span className="capitalize">{type.replace(/_/g, ' ')}</span>
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
                {/* Status dropdown */}
                <div className="relative">
                  <button
                    onClick={() => availableNextStates.length > 0 && setShowStatusDropdown(!showStatusDropdown)}
                    className={cn(
                      'inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-sm font-medium transition-colors',
                      contact.status === 'active' || contact.status === 'customer'
                        ? 'bg-green-100 text-green-600 dark:bg-green-500/20 dark:text-green-400'
                        : contact.status === 'lead' || contact.status === 'prospect'
                        ? 'bg-primary-100 text-primary-600 dark:bg-primary-500/20 dark:text-primary-400'
                        : 'bg-muted text-muted-foreground',
                      availableNextStates.length > 0 && 'cursor-pointer hover:opacity-80'
                    )}
                    title={availableNextStates.length > 0 ? 'Click to change status' : 'No status transitions available'}
                  >
                    <span className="capitalize">{contact.status}</span>
                    {availableNextStates.length > 0 && (
                      <CaretDown className={cn('h-3 w-3 transition-transform', showStatusDropdown && 'rotate-180')} />
                    )}
                  </button>
                  {showStatusDropdown && availableNextStates.length > 0 && (
                    <>
                      <div className="fixed inset-0 z-10" onClick={() => setShowStatusDropdown(false)} />
                      <div className="absolute left-0 top-full mt-1 w-48 bg-popover rounded-lg shadow-lg border border-border py-1 z-20">
                        <div className="px-3 py-1.5 text-xs font-semibold text-muted-foreground uppercase border-b border-border">
                          Update Status
                        </div>
                        {availableNextStates.map((state) => (
                          <button
                            key={state.name}
                            onClick={() => handleTransition(state.name)}
                            disabled={transitionStatusMutation.isPending}
                            className="w-full px-3 py-2 text-left text-sm text-foreground hover:bg-muted flex items-center gap-2 disabled:opacity-50 transition-colors"
                          >
                            <CaretRight className="h-3 w-3 text-muted-foreground" />
                            {state.label}
                          </button>
                        ))}
                      </div>
                    </>
                  )}
                </div>
              </div>
              <p className="text-sm text-muted-foreground mt-0.5">
                {attributes.company && <span>{attributes.company}</span>}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap justify-end">
            <Button
              variant="outline"
              onClick={() => navigate(`/contacts/${contact._id}/edit`)}
              leftIcon={<Pencil className="h-4 w-4" />}
            >
              Edit
            </Button>
            <Button
              variant="danger"
              onClick={() => setShowDeleteDialog(true)}
              leftIcon={<Trash className="h-4 w-4" />}
            >
              Delete
            </Button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Main Content */}
        <div className="lg:col-span-2 space-y-6">
          <Card padding="none">
            <Tabs defaultValue="activity" className="p-4">
              <TabsList>
                <TabsTrigger value="activity">Activity</TabsTrigger>
                <TabsTrigger value="tasks">Tasks ({contactTasks.length})</TabsTrigger>
                <TabsTrigger value="documents">Documents</TabsTrigger>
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
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowLogCallModal(true)}
                      leftIcon={<Phone className="h-4 w-4" />}
                    >
                      Log Call
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setShowScheduleMeetingModal(true)}
                      leftIcon={<Calendar className="h-4 w-4" />}
                    >
                      Schedule
                    </Button>
                  </div>

                  {/* Activity Timeline */}
                  <div className="space-y-2">
                    {/* Show completed tasks */}
                    {contactTasks
                      .filter(task => task.status === 'completed')
                      .sort((a, b) => new Date(b.updatedAt || b.createdAt).getTime() - new Date(a.updatedAt || a.createdAt).getTime())
                      .map(task => (
                        <div key={`completed-${task._id}`} className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg border border-border/50">
                          <div className="h-8 w-8 rounded-full bg-green-500/10 flex items-center justify-center flex-shrink-0">
                            <CheckCircle className="h-4 w-4 text-green-500" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-foreground">Task completed: {task.title}</p>
                            <p className="text-xs text-muted-foreground">{formatDate(task.updatedAt || task.createdAt)}</p>
                          </div>
                        </div>
                      ))}

                    {/* Show created tasks */}
                    {contactTasks
                      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
                      .map(task => (
                        <div key={`created-${task._id}`} className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg border border-border/50">
                          <div className="h-8 w-8 rounded-full bg-orange-500/10 flex items-center justify-center flex-shrink-0">
                            <ListChecks className="h-4 w-4 text-orange-500" />
                          </div>
                          <div className="flex-1 min-w-0">
                            <p className="text-sm text-foreground">Task created: {task.title}</p>
                            <p className="text-xs text-muted-foreground">{formatDate(task.createdAt)}</p>
                          </div>
                        </div>
                      ))}

                    <div className="flex items-start gap-3 p-3 bg-muted/50 rounded-lg border border-border/50">
                      <div className="h-8 w-8 rounded-full bg-primary-500/10 flex items-center justify-center flex-shrink-0">
                        <User className="h-4 w-4 text-primary-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm text-foreground">Contact created</p>
                        <p className="text-xs text-muted-foreground">{formatDate(contact.createdAt)}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </TabsContent>

              <TabsContent value="tasks">
                <div className="py-4">
                  {contactTasks.length === 0 ? (
                    <div className="text-center py-8 text-muted-foreground">
                      <ListChecks className="h-12 w-12 mx-auto mb-3 opacity-40" />
                      <p className="text-sm">No tasks for this contact yet.</p>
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
                    <div className="space-y-2">
                      {contactTasks.map((task) => (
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

              <TabsContent value="documents">
                <div className="py-4">
                  <div className="text-center py-8 text-muted-foreground">
                    <p className="text-sm">No documents attached to this contact.</p>
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </Card>
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          {/* Relationships */}
          <RelationshipSection contactId={contact._id} />

          {/* Portal Access */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="flex items-center gap-2 text-base">
                <UserCheck className="h-4 w-4 text-primary-500" />
                Portal Access
              </CardTitle>
            </CardHeader>
            <CardContent>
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
                  <div className="flex items-center justify-between">
                    <span className="text-sm text-muted-foreground">Email</span>
                    <span className="text-sm text-foreground">{portalUser.email}</span>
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
                    className="w-full mt-2"
                    onClick={handleResendAccessCode}
                    isLoading={resendAccessCodeMutation.isPending}
                    leftIcon={<Key className="h-4 w-4" />}
                  >
                    Resend Access Code
                  </Button>
                </div>
              ) : (
                <div className="text-center py-2">
                  <p className="text-sm text-muted-foreground mb-3">
                    {contact.attributes.email
                      ? 'This contact does not have portal access.'
                      : 'Add an email address to invite to portal.'}
                  </p>
                  <Button
                    size="sm"
                    className="w-full"
                    onClick={handleInviteToPortal}
                    isLoading={createPortalUserMutation.isPending}
                    disabled={!contact.attributes.email}
                    leftIcon={<PaperPlaneTilt className="h-4 w-4" />}
                  >
                    Invite to Portal
                  </Button>
                </div>
              )}
            </CardContent>
          </Card>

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

                {attributes.address?.street1 && (
                  <div>
                    <dt className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Address</dt>
                    <dd className="mt-1 flex items-start text-sm text-foreground">
                      <MapPin className="h-4 w-4 mr-2 mt-0.5 text-muted-foreground" />
                      <span>
                        {attributes.address.street1}
                        {attributes.address.street2 && <>, {attributes.address.street2}</>}
                        <br />
                        {attributes.address.city}, {attributes.address.state} {attributes.address.postalCode}
                        {attributes.address.country && <><br />{attributes.address.country}</>}
                      </span>
                    </dd>
                  </div>
                )}
              </dl>
            </CardContent>
          </Card>

          {/* Details */}
          <Card className="border-border">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">Details</CardTitle>
            </CardHeader>
            <CardContent>
              <dl className="space-y-3">
                <div className="flex justify-between">
                  <dt className="text-sm text-muted-foreground">Created</dt>
                  <dd className="text-sm text-foreground">{formatDate(contact.createdAt)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm text-muted-foreground">Updated</dt>
                  <dd className="text-sm text-foreground">{formatDate(contact.updatedAt)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-sm text-muted-foreground">ID</dt>
                  <dd className="text-sm text-muted-foreground font-mono text-xs">{contact._id}</dd>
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
        title="Delete Contact"
        message="Are you sure you want to delete this contact? All associated data will be permanently removed. This action cannot be undone."
        confirmText="Delete"
        variant="danger"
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
    </div>
  );
}
