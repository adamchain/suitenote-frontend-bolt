import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  useTeams,
  useCreateTeam,
  useUpdateTeam,
  useDeleteTeam,
  useAddTeamMember,
  useRemoveTeamMember,
  useSetTeamLeader,
  useUpdateTeamCalendarSettings,
  useUpdateTeamPortalSettings,
  useInvitations,
  useCreateInvitation,
  useRevokeInvitation,
  useResendInvitation,
  useUsers,
  useRoles,
} from '../../services/settings.api';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input, Select, TextArea } from '../../components/ui/Form';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { toast } from '../../stores/notificationStore';
import type { Team, User, TeamInvitation } from '@standard/shared';
import { formatDistanceToNow } from 'date-fns';
import { ArrowsClockwise, Calendar, CheckCircle, Clock, Crown, Envelope, PaperPlaneTilt, Plus, ShareNetwork, Trash, UserMinus, UserPlus, Users, XCircle } from '@phosphor-icons/react';

// Schemas
const createTeamSchema = z.object({
  name: z.string().min(1, 'Team name is required'),
  description: z.string().optional(),
  color: z.string().optional(),
});

const inviteUserSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  roleId: z.string().min(1, 'Please select a role'),
  teamId: z.string().optional(),
  message: z.string().optional(),
});

type CreateTeamFormData = z.infer<typeof createTeamSchema>;
type InviteUserFormData = z.infer<typeof inviteUserSchema>;

// Color options for teams
const TEAM_COLORS = [
  { value: '#106ebe', label: 'Blue' },
  { value: '#107c41', label: 'Green' },
  { value: '#d83b01', label: 'Orange' },
  { value: '#8b5cf6', label: 'Purple' },
  { value: '#ec4899', label: 'Pink' },
  { value: '#f59e0b', label: 'Amber' },
  { value: '#14b8a6', label: 'Teal' },
  { value: '#0078d4', label: 'Blue' },
];

export default function TeamSettingsPage() {
  // State
  const [activeTab, setActiveTab] = useState<'teams' | 'invitations'>('teams');
  const [isCreateTeamModalOpen, setIsCreateTeamModalOpen] = useState(false);
  const [isInviteModalOpen, setIsInviteModalOpen] = useState(false);
  const [selectedTeam, setSelectedTeam] = useState<Team | null>(null);
  const [teamToDelete, setTeamToDelete] = useState<Team | null>(null);
  const [isAddMemberModalOpen, setIsAddMemberModalOpen] = useState(false);
  const [isMemberToRemove, setMemberToRemove] = useState<{ team: Team; user: User } | null>(null);
  const [isCalendarSettingsModalOpen, setIsCalendarSettingsModalOpen] = useState(false);
  const [isPortalSettingsModalOpen, setIsPortalSettingsModalOpen] = useState(false);
  const [invitationToRevoke, setInvitationToRevoke] = useState<TeamInvitation | null>(null);

  // Queries
  const { data: teamsData, isLoading: isLoadingTeams } = useTeams();
  const { data: invitationsData, isLoading: isLoadingInvitations } = useInvitations();
  const { data: usersData } = useUsers();
  const { data: roles = [] } = useRoles();

  // Mutations
  const createTeamMutation = useCreateTeam();
  const _updateTeamMutation = useUpdateTeam();
  const deleteTeamMutation = useDeleteTeam();
  const addMemberMutation = useAddTeamMember();
  const removeMemberMutation = useRemoveTeamMember();
  const setLeaderMutation = useSetTeamLeader();
  const updateCalendarSettingsMutation = useUpdateTeamCalendarSettings();
  const updatePortalSettingsMutation = useUpdateTeamPortalSettings();
  const createInvitationMutation = useCreateInvitation();
  const revokeInvitationMutation = useRevokeInvitation();
  const resendInvitationMutation = useResendInvitation();

  // Forms
  const createTeamForm = useForm<CreateTeamFormData>({
    resolver: zodResolver(createTeamSchema),
    defaultValues: { name: '', description: '', color: '#106ebe' },
  });

  const inviteForm = useForm<InviteUserFormData>({
    resolver: zodResolver(inviteUserSchema),
    defaultValues: { email: '', roleId: '', teamId: '', message: '' },
  });

  // Handlers
  const handleCreateTeam = async (data: CreateTeamFormData) => {
    try {
      await createTeamMutation.mutateAsync(data);
      toast.success('Team created successfully');
      setIsCreateTeamModalOpen(false);
      createTeamForm.reset();
    } catch {
      toast.error('Failed to create team');
    }
  };

  const handleDeleteTeam = async () => {
    if (!teamToDelete) return;
    try {
      await deleteTeamMutation.mutateAsync(teamToDelete._id);
      toast.success('Team deleted');
      setTeamToDelete(null);
      setSelectedTeam(null);
    } catch {
      toast.error('Failed to delete team');
    }
  };

  const handleInviteUser = async (data: InviteUserFormData) => {
    try {
      await createInvitationMutation.mutateAsync({
        email: data.email,
        roleId: data.roleId,
        teamId: data.teamId || undefined,
        message: data.message || undefined,
      });
      toast.success('Invitation sent successfully');
      setIsInviteModalOpen(false);
      inviteForm.reset();
    } catch {
      toast.error('Failed to send invitation');
    }
  };

  const handleAddMember = async (userId: string) => {
    if (!selectedTeam) return;
    try {
      await addMemberMutation.mutateAsync({ teamId: selectedTeam._id, userId });
      toast.success('Member added to team');
      setIsAddMemberModalOpen(false);
    } catch {
      toast.error('Failed to add member');
    }
  };

  const handleRemoveMember = async () => {
    if (!isMemberToRemove) return;
    try {
      await removeMemberMutation.mutateAsync({
        teamId: isMemberToRemove.team._id,
        userId: isMemberToRemove.user._id,
      });
      toast.success('Member removed from team');
      setMemberToRemove(null);
    } catch {
      toast.error('Failed to remove member');
    }
  };

  const handleSetLeader = async (userId: string | null) => {
    if (!selectedTeam) return;
    try {
      await setLeaderMutation.mutateAsync({ teamId: selectedTeam._id, userId });
      toast.success(userId ? 'Team leader set' : 'Team leader removed');
    } catch {
      toast.error('Failed to update team leader');
    }
  };

  const handleRevokeInvitation = async () => {
    if (!invitationToRevoke) return;
    try {
      await revokeInvitationMutation.mutateAsync(invitationToRevoke._id);
      toast.success('Invitation revoked');
      setInvitationToRevoke(null);
    } catch {
      toast.error('Failed to revoke invitation');
    }
  };

  const handleResendInvitation = async (invitation: TeamInvitation) => {
    try {
      await resendInvitationMutation.mutateAsync(invitation._id);
      toast.success('Invitation resent');
    } catch {
      toast.error('Failed to resend invitation');
    }
  };

  // Get users not in selected team
  const availableUsers = usersData?.users.filter(
    (user) =>
      user.status === 'active' &&
      !selectedTeam?.memberIds?.some((m: any) => (m._id || m) === user._id)
  ) || [];

  const roleOptions = roles
    .filter((r) => !r.isPortalRole)
    .map((role) => ({ value: role._id, label: role.name }));

  const teamOptions = [
    { value: '', label: 'No team (organization-wide)' },
    ...(teamsData?.teams.map((t) => ({ value: t._id, label: t.name })) || []),
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Team Management</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Create teams, manage members, and invite new users
          </p>
        </div>
        <div className="flex gap-3">
          <Button
            variant="outline"
            leftIcon={<Envelope className="h-4 w-4" />}
            onClick={() => setIsInviteModalOpen(true)}
          >
            Invite User
          </Button>
          <Button
            leftIcon={<Plus className="h-4 w-4" />}
            onClick={() => setIsCreateTeamModalOpen(true)}
          >
            Create Team
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 p-1 rounded-xl bg-muted w-fit">
        <button
          onClick={() => setActiveTab('teams')}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
            activeTab === 'teams'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Users className="h-4 w-4 inline mr-2" />
          Teams ({teamsData?.teams.length || 0})
        </button>
        <button
          onClick={() => setActiveTab('invitations')}
          className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
            activeTab === 'invitations'
              ? 'bg-background text-foreground shadow-sm'
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Envelope className="h-4 w-4 inline mr-2" />
          Invitations ({invitationsData?.invitations.filter((i) => i.status === 'pending').length || 0})
        </button>
      </div>

      {/* Teams Tab */}
      {activeTab === 'teams' && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Teams List */}
          <div className="lg:col-span-1 space-y-3">
            {isLoadingTeams ? (
              <div className="animate-pulse space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-20 bg-muted rounded-xl" />
                ))}
              </div>
            ) : teamsData?.teams.length === 0 ? (
              <div className="text-center py-12 bg-muted/50 rounded-xl border-2 border-dashed border-border">
                <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
                <p className="text-muted-foreground">No teams yet</p>
                <Button
                  size="sm"
                  variant="outline"
                  className="mt-3"
                  onClick={() => setIsCreateTeamModalOpen(true)}
                >
                  Create your first team
                </Button>
              </div>
            ) : (
              teamsData?.teams.map((team) => (
                <button
                  key={team._id}
                  onClick={() => setSelectedTeam(team)}
                  className={`w-full text-left p-4 rounded-xl border transition-all ${
                    selectedTeam?._id === team._id
                      ? 'border-primary bg-primary/5'
                      : 'border-border bg-card hover:border-border'
                  }`}
                >
                  <div className="flex items-center gap-3">
                    <div
                      className="w-10 h-10 rounded-lg flex items-center justify-center"
                      style={{ backgroundColor: `${team.color}20` }}
                    >
                      <Users className="h-5 w-5" style={{ color: team.color }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-semibold text-foreground truncate">{team.name}</p>
                      <p className="text-sm text-muted-foreground">
                        {(team.memberIds as any[])?.length || 0} members
                      </p>
                    </div>
                    {!team.isActive && (
                      <Badge variant="secondary">Inactive</Badge>
                    )}
                  </div>
                </button>
              ))
            )}
          </div>

          {/* Team Details */}
          <div className="lg:col-span-2">
            {selectedTeam ? (
              <div className="bg-card rounded-xl border border-border overflow-hidden">
                {/* Team Header */}
                <div className="px-6 py-4 border-b border-border flex items-center justify-between">
                  <div className="flex items-center gap-3">
                    <div
                      className="w-12 h-12 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: `${selectedTeam.color}20` }}
                    >
                      <Users className="h-6 w-6" style={{ color: selectedTeam.color }} />
                    </div>
                    <div>
                      <h2 className="text-lg font-semibold text-foreground">{selectedTeam.name}</h2>
                      {selectedTeam.description && (
                        <p className="text-sm text-muted-foreground">{selectedTeam.description}</p>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<Calendar className="h-4 w-4" />}
                      onClick={() => setIsCalendarSettingsModalOpen(true)}
                    >
                      Calendar
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<ShareNetwork className="h-4 w-4" />}
                      onClick={() => setIsPortalSettingsModalOpen(true)}
                    >
                      Portal Sharing
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      leftIcon={<Trash className="h-4 w-4" />}
                      onClick={() => setTeamToDelete(selectedTeam)}
                    />
                  </div>
                </div>

                {/* Members Section */}
                <div className="p-6">
                  <div className="flex items-center justify-between mb-4">
                    <h3 className="font-semibold text-foreground">Members</h3>
                    <Button
                      size="sm"
                      variant="outline"
                      leftIcon={<UserPlus className="h-4 w-4" />}
                      onClick={() => setIsAddMemberModalOpen(true)}
                    >
                      Add Member
                    </Button>
                  </div>

                  {(selectedTeam.memberIds as any[])?.length === 0 ? (
                    <div className="text-center py-8 bg-muted/50 rounded-lg">
                      <UserPlus className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
                      <p className="text-muted-foreground text-sm">No members yet</p>
                    </div>
                  ) : (
                    <div className="space-y-2">
                      {(selectedTeam.memberIds as any[])?.map((member: any) => {
                        const isLeader = selectedTeam.leaderId &&
                          ((selectedTeam.leaderId as any)?._id || selectedTeam.leaderId) === (member._id || member);
                        return (
                          <div
                            key={member._id || member}
                            className="flex items-center justify-between p-3 rounded-lg bg-muted/50 hover:bg-muted transition-colors"
                          >
                            <div className="flex items-center gap-3">
                              <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                                <span className="text-sm font-medium text-muted-foreground">
                                  {member.firstName?.[0]}{member.lastName?.[0]}
                                </span>
                              </div>
                              <div>
                                <p className="font-medium text-foreground flex items-center gap-2">
                                  {member.firstName} {member.lastName}
                                  {isLeader && (
                                    <Crown className="h-4 w-4 text-amber-500" />
                                  )}
                                </p>
                                <p className="text-sm text-muted-foreground">{member.email}</p>
                              </div>
                            </div>
                            <div className="flex items-center gap-2">
                              {!isLeader && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleSetLeader(member._id)}
                                  title="Set as team leader"
                                >
                                  <Crown className="h-4 w-4" />
                                </Button>
                              )}
                              {isLeader && (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  onClick={() => handleSetLeader(null)}
                                  title="Remove as team leader"
                                >
                                  <Crown className="h-4 w-4 text-amber-500" />
                                </Button>
                              )}
                              <Button
                                size="sm"
                                variant="ghost"
                                onClick={() => setMemberToRemove({ team: selectedTeam, user: member })}
                              >
                                <UserMinus className="h-4 w-4 text-red-500" />
                              </Button>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>

                {/* Team Gear */}
                <div className="px-6 py-4 border-t border-border bg-muted/50">
                  <h3 className="font-semibold text-foreground mb-3">Team Settings</h3>
                  <div className="grid grid-cols-2 gap-4 text-sm">
                    <div>
                      <p className="text-muted-foreground">Shared Calendar</p>
                      <p className="font-medium text-foreground">
                        {selectedTeam.settings?.sharedCalendarEnabled ? 'Enabled' : 'Disabled'}
                      </p>
                    </div>
                    <div>
                      <p className="text-muted-foreground">Portal Sharing</p>
                      <p className="font-medium text-foreground">
                        {selectedTeam.settings?.canSharePortals ? 'Enabled' : 'Disabled'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="bg-muted/50 rounded-xl border-2 border-dashed border-border flex items-center justify-center h-96">
                <div className="text-center">
                  <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
                  <p className="text-muted-foreground">Select a team to view details</p>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Invitations Tab */}
      {activeTab === 'invitations' && (
        <div className="bg-card rounded-xl border border-border overflow-hidden">
          {isLoadingInvitations ? (
            <div className="p-6">
              <div className="animate-pulse space-y-3">
                {[1, 2, 3].map((i) => (
                  <div key={i} className="h-16 bg-muted rounded-lg" />
                ))}
              </div>
            </div>
          ) : invitationsData?.invitations.length === 0 ? (
            <div className="text-center py-16">
              <Envelope className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
              <p className="text-muted-foreground">No invitations</p>
              <Button
                size="sm"
                variant="outline"
                className="mt-3"
                onClick={() => setIsInviteModalOpen(true)}
              >
                Invite a user
              </Button>
            </div>
          ) : (
            <table className="w-full">
              <thead className="bg-muted/50 border-b border-border">
                <tr>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Email</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Role</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Team</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Sent</th>
                  <th className="px-6 py-3 text-right text-xs font-semibold text-muted-foreground uppercase">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {invitationsData?.invitations.map((invitation) => {
                  const statusIcon = {
                    pending: <Clock className="h-4 w-4 text-amber-500" />,
                    accepted: <CheckCircle className="h-4 w-4 text-green-500" />,
                    expired: <XCircle className="h-4 w-4 text-muted-foreground" />,
                    revoked: <XCircle className="h-4 w-4 text-destructive" />,
                  }[invitation.status];

                  return (
                    <tr key={invitation._id} className="hover:bg-muted/50">
                      <td className="px-6 py-4">
                        <p className="font-medium text-foreground">{invitation.email}</p>
                      </td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">
                        {(invitation.roleId as any)?.name || '-'}
                      </td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">
                        {(invitation.teamId as any)?.name || 'No team'}
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          {statusIcon}
                          <span className="text-sm capitalize">{invitation.status}</span>
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">
                        {formatDistanceToNow(new Date(invitation.createdAt), { addSuffix: true })}
                      </td>
                      <td className="px-6 py-4 text-right">
                        {invitation.status === 'pending' && (
                          <div className="flex items-center justify-end gap-2">
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => handleResendInvitation(invitation)}
                              disabled={resendInvitationMutation.isPending}
                            >
                              <ArrowsClockwise className="h-4 w-4" />
                            </Button>
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setInvitationToRevoke(invitation)}
                            >
                              <Trash className="h-4 w-4 text-red-500" />
                            </Button>
                          </div>
                        )}
                        {invitation.status === 'expired' && (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => handleResendInvitation(invitation)}
                            disabled={resendInvitationMutation.isPending}
                          >
                            <ArrowsClockwise className="h-4 w-4" />
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Create Team Modal */}
      <Modal
        isOpen={isCreateTeamModalOpen}
        onClose={() => {
          setIsCreateTeamModalOpen(false);
          createTeamForm.reset();
        }}
        title="Create Team"
      >
        <form onSubmit={createTeamForm.handleSubmit(handleCreateTeam)} className="space-y-4">
          <Input
            label="Team Name"
            error={createTeamForm.formState.errors.name?.message}
            required
            {...createTeamForm.register('name')}
          />

          <TextArea
            label="Description"
            rows={3}
            {...createTeamForm.register('description')}
          />

          <div>
            <label className="label">Team Color</label>
            <div className="flex gap-2 mt-1">
              {TEAM_COLORS.map((color) => (
                <button
                  key={color.value}
                  type="button"
                  onClick={() => createTeamForm.setValue('color', color.value)}
                  className={`w-8 h-8 rounded-lg transition-transform ${
                    createTeamForm.watch('color') === color.value
                      ? 'ring-2 ring-offset-2 ring-gray-400 scale-110'
                      : ''
                  }`}
                  style={{ backgroundColor: color.value }}
                  title={color.label}
                />
              ))}
            </div>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsCreateTeamModalOpen(false);
                createTeamForm.reset();
              }}
            >
              Cancel
            </Button>
            <Button type="submit" isLoading={createTeamMutation.isPending}>
              Create Team
            </Button>
          </div>
        </form>
      </Modal>

      {/* Invite User Modal */}
      <Modal
        isOpen={isInviteModalOpen}
        onClose={() => {
          setIsInviteModalOpen(false);
          inviteForm.reset();
        }}
        title="Invite User"
      >
        <form onSubmit={inviteForm.handleSubmit(handleInviteUser)} className="space-y-4">
          <Input
            label="Email Address"
            type="email"
            error={inviteForm.formState.errors.email?.message}
            required
            {...inviteForm.register('email')}
          />

          <Select
            label="Role"
            options={roleOptions}
            error={inviteForm.formState.errors.roleId?.message}
            required
            {...inviteForm.register('roleId')}
          />

          <Select
            label="Add to Team (Optional)"
            options={teamOptions}
            {...inviteForm.register('teamId')}
          />

          <TextArea
            label="Personal Message (Optional)"
            rows={3}
            placeholder="Add a personal note to the invitation..."
            {...inviteForm.register('message')}
          />

          <p className="text-sm text-muted-foreground">
            The user will receive an email with a link to create their account. The invitation expires in 7 days.
          </p>

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsInviteModalOpen(false);
                inviteForm.reset();
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={createInvitationMutation.isPending}
              leftIcon={<PaperPlaneTilt className="h-4 w-4" />}
            >
              Send Invitation
            </Button>
          </div>
        </form>
      </Modal>

      {/* Add Member Modal */}
      <Modal
        isOpen={isAddMemberModalOpen}
        onClose={() => setIsAddMemberModalOpen(false)}
        title="Add Team Member"
      >
        <div className="space-y-2">
          {availableUsers.length === 0 ? (
            <div className="text-center py-8">
              <Users className="h-8 w-8 mx-auto text-muted-foreground/50 mb-2" />
              <p className="text-muted-foreground">All active users are already in this team</p>
            </div>
          ) : (
            availableUsers.map((user) => (
              <button
                key={user._id}
                onClick={() => handleAddMember(user._id)}
                disabled={addMemberMutation.isPending}
                className="w-full flex items-center justify-between p-3 rounded-lg hover:bg-muted/50 transition-colors"
              >
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                    <span className="text-sm font-medium text-muted-foreground">
                      {user.firstName[0]}{user.lastName[0]}
                    </span>
                  </div>
                  <div className="text-left">
                    <p className="font-medium text-foreground">
                      {user.firstName} {user.lastName}
                    </p>
                    <p className="text-sm text-muted-foreground">{user.email}</p>
                  </div>
                </div>
                <UserPlus className="h-5 w-5 text-muted-foreground" />
              </button>
            ))
          )}
        </div>
      </Modal>

      {/* Calendar Gear Modal */}
      <Modal
        isOpen={isCalendarSettingsModalOpen}
        onClose={() => setIsCalendarSettingsModalOpen(false)}
        title="Team Calendar Settings"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Enable a shared calendar for this team. You can designate a team member whose calendar will be used for staff scheduling.
          </p>

          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div>
              <p className="font-medium text-foreground">Shared Calendar</p>
              <p className="text-sm text-muted-foreground">Enable calendar sharing for this team</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={selectedTeam?.settings?.sharedCalendarEnabled || false}
                onChange={(e) => {
                  if (selectedTeam) {
                    updateCalendarSettingsMutation.mutate({
                      teamId: selectedTeam._id,
                      sharedCalendarEnabled: e.target.checked,
                    });
                  }
                }}
              />
              <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-ring/50 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-black after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
            </label>
          </div>

          {selectedTeam?.settings?.sharedCalendarEnabled && (
            <Select
              label="Admin Calendar (for staff scheduling)"
              options={[
                { value: '', label: 'No admin calendar' },
                ...((selectedTeam.memberIds as any[])?.map((m: any) => ({
                  value: m._id || m,
                  label: `${m.firstName} ${m.lastName}`,
                })) || []),
              ]}
              value={(selectedTeam.settings?.adminCalendarUserId as any)?._id || selectedTeam.settings?.adminCalendarUserId || ''}
              onChange={(e) => {
                updateCalendarSettingsMutation.mutate({
                  teamId: selectedTeam._id,
                  sharedCalendarEnabled: true,
                  adminCalendarUserId: e.target.value || undefined,
                });
              }}
            />
          )}

          <div className="flex justify-end pt-4 border-t border-border">
            <Button onClick={() => setIsCalendarSettingsModalOpen(false)}>Done</Button>
          </div>
        </div>
      </Modal>

      {/* Portal Gear Modal */}
      <Modal
        isOpen={isPortalSettingsModalOpen}
        onClose={() => setIsPortalSettingsModalOpen(false)}
        title="Portal Sharing Settings"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Allow team members to access shared client portals. This is useful when multiple team members need to collaborate on client accounts.
          </p>

          <div className="flex items-center justify-between p-4 bg-muted/50 rounded-lg">
            <div>
              <p className="font-medium text-foreground">Portal Sharing</p>
              <p className="text-sm text-muted-foreground">Allow team members to share client portals</p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={selectedTeam?.settings?.canSharePortals || false}
                onChange={(e) => {
                  if (selectedTeam) {
                    updatePortalSettingsMutation.mutate({
                      teamId: selectedTeam._id,
                      canSharePortals: e.target.checked,
                    });
                  }
                }}
              />
              <div className="w-11 h-6 bg-muted peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-ring/50 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-black after:border-border after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-primary"></div>
            </label>
          </div>

          <div className="flex justify-end pt-4 border-t border-border">
            <Button onClick={() => setIsPortalSettingsModalOpen(false)}>Done</Button>
          </div>
        </div>
      </Modal>

      {/* Delete Team Confirmation */}
      <ConfirmDialog
        isOpen={!!teamToDelete}
        onClose={() => setTeamToDelete(null)}
        onConfirm={handleDeleteTeam}
        title="Delete Team"
        message={`Are you sure you want to delete "${teamToDelete?.name}"? Team members will be removed from this team but their accounts will remain active.`}
        confirmText="Delete Team"
        variant="danger"
        isLoading={deleteTeamMutation.isPending}
      />

      {/* Remove Member Confirmation */}
      <ConfirmDialog
        isOpen={!!isMemberToRemove}
        onClose={() => setMemberToRemove(null)}
        onConfirm={handleRemoveMember}
        title="Remove Team Member"
        message={`Remove ${isMemberToRemove?.user.firstName} ${isMemberToRemove?.user.lastName} from ${isMemberToRemove?.team.name}?`}
        confirmText="Remove"
        variant="danger"
        isLoading={removeMemberMutation.isPending}
      />

      {/* Revoke Invitation Confirmation */}
      <ConfirmDialog
        isOpen={!!invitationToRevoke}
        onClose={() => setInvitationToRevoke(null)}
        onConfirm={handleRevokeInvitation}
        title="Revoke Invitation"
        message={`Revoke the invitation sent to ${invitationToRevoke?.email}? They will no longer be able to use this link to join.`}
        confirmText="Revoke"
        variant="danger"
        isLoading={revokeInvitationMutation.isPending}
      />
    </div>
  );
}
