import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import {
  useUsers,
  useCreateUser,
  useUpdateUser,
  useDeactivateUser,
  useReactivateUser,
  useDeleteUser,
  useRoles,
  type UserListParams,
} from '../../services/settings.api';
import { Button } from '../../components/ui/Button';
import { SearchInput } from '../../components/ui/SearchInput';
import { Badge } from '../../components/ui/Badge';
import { Modal } from '../../components/ui/Modal';
import { Input, Select } from '../../components/ui/Form';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { toast } from '../../stores/notificationStore';
import type { User } from '@standard/shared';
import { formatDistanceToNow } from 'date-fns';
import {
  CircleNotch,
  DotsThreeVertical,
  PencilSimple,
  Plus,
  ShieldCheck,
  Trash,
  User as UserIcon,
  UserMinus,
  UserPlus,
  Users
} from '@phosphor-icons/react';

const createUserSchema = z.object({
  email: z.string().email('Please enter a valid email address'),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  roleId: z.string().min(1, 'Please select a role'),
  phone: z.string().refine(
    (val) => val.replace(/\D/g, '').length === 10,
    'Please enter a valid 10-digit phone number'
  ),
});

type CreateUserFormData = z.infer<typeof createUserSchema>;

export default function UsersSettingsPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('active');
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [userToDeactivate, setUserToDeactivate] = useState<User | null>(null);
  const [userToReactivate, setUserToReactivate] = useState<User | null>(null);
  const [userToDelete, setUserToDelete] = useState<User | null>(null);
  const [userToEditRole, setUserToEditRole] = useState<User | null>(null);
  const [selectedRoleId, setSelectedRoleId] = useState<string>('');
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);

  const params: UserListParams = {
    search: searchTerm || undefined,
  };

  const { data: usersData, isLoading } = useUsers(params);
  const { data: roles = [] } = useRoles();
  const createUserMutation = useCreateUser();
  const updateUserMutation = useUpdateUser();
  const deactivateMutation = useDeactivateUser();
  const reactivateMutation = useReactivateUser();
  const deleteUserMutation = useDeleteUser();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateUserFormData>({
    resolver: zodResolver(createUserSchema),
    defaultValues: {
      email: '',
      firstName: '',
      lastName: '',
      roleId: '',
      phone: '',
    },
  });

  const onCreateSubmit = async (data: CreateUserFormData) => {
    try {
      // Extract just the digits from formatted phone number
      const phoneDigits = data.phone.replace(/\D/g, '');
      await createUserMutation.mutateAsync({
        ...data,
        phone: phoneDigits,
      });
      toast.success('User created successfully');
      setIsCreateModalOpen(false);
      reset();
    } catch {
      toast.error('Failed to create user');
    }
  };

  const handleDeactivate = async () => {
    if (!userToDeactivate) return;
    try {
      await deactivateMutation.mutateAsync(userToDeactivate._id);
      toast.success('User deactivated');
      setUserToDeactivate(null);
    } catch {
      toast.error('Failed to deactivate user');
    }
  };

  const handleReactivate = async () => {
    if (!userToReactivate) return;
    try {
      await reactivateMutation.mutateAsync(userToReactivate._id);
      toast.success('User reactivated');
      setUserToReactivate(null);
    } catch {
      toast.error('Failed to reactivate user');
    }
  };

  const handleDeleteUser = async () => {
    if (!userToDelete) return;
    try {
      await deleteUserMutation.mutateAsync(userToDelete._id);
      toast.success('User deleted permanently');
      setUserToDelete(null);
    } catch {
      toast.error('Failed to delete user');
    }
  };

  const handleChangeRole = async () => {
    if (!userToEditRole || !selectedRoleId) return;
    try {
      await updateUserMutation.mutateAsync({
        _id: userToEditRole._id,
        roleId: selectedRoleId,
      });
      const newRole = roles.find((r) => r._id === selectedRoleId);
      toast.success(`Role updated to ${newRole?.name || 'new role'}`);
      setUserToEditRole(null);
      setSelectedRoleId('');
    } catch {
      toast.error('Failed to update role');
    }
  };

  const openEditRoleModal = (user: User) => {
    const currentRoleId = (user.roleId as any)?._id || user.roleId;
    setSelectedRoleId(currentRoleId || '');
    setUserToEditRole(user);
  };

  const roleOptions = roles
    .filter((r) => !r.isPortalRole)
    .map((role) => ({
      value: role._id,
      label: role.name,
    }));

  // Filter users
  const filteredUsers = (usersData?.users || []).filter((user) => {
    if (statusFilter === 'active' && user.status !== 'active') return false;
    if (statusFilter === 'inactive' && user.status === 'active') return false;
    return true;
  });

  const activeCount = usersData?.users.filter((u) => u.status === 'active').length || 0;
  const inactiveCount = usersData?.users.filter((u) => u.status !== 'active').length || 0;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Users</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Manage users and their access to the system
          </p>
        </div>
        <Button
          leftIcon={<Plus className="h-4 w-4" />}
          onClick={() => setIsCreateModalOpen(true)}
        >
          Add User
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-primary/10 flex items-center justify-center">
              <Users className="h-5 w-5 text-primary" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{usersData?.users.length || 0}</p>
              <p className="text-sm text-muted-foreground">Total Users</p>
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-green-500/10 flex items-center justify-center">
              <UserPlus className="h-5 w-5 text-green-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{activeCount}</p>
              <p className="text-sm text-muted-foreground">Active</p>
            </div>
          </div>
        </div>
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-zinc-500/10 flex items-center justify-center">
              <UserMinus className="h-5 w-5 text-zinc-500" />
            </div>
            <div>
              <p className="text-2xl font-bold text-foreground">{inactiveCount}</p>
              <p className="text-sm text-muted-foreground">Inactive</p>
            </div>
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center gap-4">
        <SearchInput
          placeholder="Search users..."
          value={searchTerm}
          onChange={setSearchTerm}
          className="w-64"
        />
        <div className="flex gap-1 p-1 rounded-xl bg-muted">
          {(['all', 'active', 'inactive'] as const).map((status) => (
            <button
              key={status}
              onClick={() => setStatusFilter(status)}
              className={`px-4 py-2 text-sm font-medium rounded-lg transition-all ${
                statusFilter === status
                  ? 'bg-background text-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {status.charAt(0).toUpperCase() + status.slice(1)}
            </button>
          ))}
        </div>
      </div>

      {/* Users List */}
      <div className="bg-card rounded-xl border border-border overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center">
            <CircleNotch className="h-8 w-8 animate-spin text-muted-foreground mx-auto" />
            <p className="text-muted-foreground mt-2">Loading users...</p>
          </div>
        ) : filteredUsers.length === 0 ? (
          <div className="text-center py-16">
            <Users className="h-12 w-12 mx-auto text-muted-foreground/50 mb-3" />
            <p className="text-muted-foreground">
              {searchTerm ? 'No users match your search' : 'No users found'}
            </p>
            {!searchTerm && (
              <Button
                size="sm"
                variant="outline"
                className="mt-3"
                onClick={() => setIsCreateModalOpen(true)}
              >
                Add your first user
              </Button>
            )}
          </div>
        ) : (
          <table className="w-full">
            <thead className="bg-muted/50 border-b border-border">
              <tr>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">User</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Role</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Status</th>
                <th className="px-6 py-3 text-left text-xs font-semibold text-muted-foreground uppercase">Last Login</th>
                <th className="px-6 py-3 text-right text-xs font-semibold text-muted-foreground uppercase">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {filteredUsers.map((user) => {
                const role = roles.find((r) => r._id === (user.roleId as any)?._id || r._id === user.roleId);
                return (
                  <tr key={user._id} className="hover:bg-muted/50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                          <span className="text-sm font-semibold text-primary">
                            {user.firstName?.[0]}{user.lastName?.[0]}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-foreground truncate">
                            {user.firstName} {user.lastName}
                          </p>
                          <p className="text-sm text-muted-foreground truncate">{user.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        <ShieldCheck className="h-4 w-4 text-muted-foreground" />
                        <span className="text-sm text-foreground">{role?.name || 'No role'}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={user.status === 'active' ? 'success' : 'secondary'}>
                        {user.status}
                      </Badge>
                    </td>
                    <td className="px-6 py-4 text-sm text-muted-foreground">
                      {user.lastLoginAt
                        ? formatDistanceToNow(new Date(user.lastLoginAt), { addSuffix: true })
                        : 'Never'
                      }
                    </td>
                    <td className="px-6 py-4 text-right">
                      <div className="relative inline-block">
                        <button
                          onClick={() => setOpenDropdownId(openDropdownId === user._id ? null : user._id)}
                          className="p-2 rounded-lg hover:bg-muted transition-colors"
                        >
                          <DotsThreeVertical className="h-5 w-5 text-muted-foreground" />
                        </button>

                        {openDropdownId === user._id && (
                          <>
                            <div
                              className="fixed inset-0 z-10"
                              onClick={() => setOpenDropdownId(null)}
                            />
                            <div className="absolute right-0 bottom-full mb-1 w-48 bg-popover border border-border rounded-xl shadow-lg z-20 py-1 overflow-hidden">
                              <button
                                onClick={() => {
                                  openEditRoleModal(user);
                                  setOpenDropdownId(null);
                                }}
                                className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-foreground hover:bg-muted transition-colors"
                              >
                                <PencilSimple className="h-4 w-4 text-muted-foreground" />
                                Change Role
                              </button>
                              {user.status === 'active' ? (
                                <button
                                  onClick={() => {
                                    setUserToDeactivate(user);
                                    setOpenDropdownId(null);
                                  }}
                                  className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                                >
                                  <UserMinus className="h-4 w-4" />
                                  Deactivate User
                                </button>
                              ) : (
                                <>
                                  <button
                                    onClick={() => {
                                      setUserToReactivate(user);
                                      setOpenDropdownId(null);
                                    }}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-green-400 hover:bg-green-500/10 transition-colors"
                                  >
                                    <UserPlus className="h-4 w-4" />
                                    Reactivate User
                                  </button>
                                  <button
                                    onClick={() => {
                                      setUserToDelete(user);
                                      setOpenDropdownId(null);
                                    }}
                                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                                  >
                                    <Trash className="h-4 w-4" />
                                    Delete Permanently
                                  </button>
                                </>
                              )}
                            </div>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>

      {/* Add User Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => {
          setIsCreateModalOpen(false);
          reset();
        }}
        title="Add User"
      >
        <form onSubmit={handleSubmit(onCreateSubmit)} className="space-y-4">
          <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-xl mb-2">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <UserIcon className="h-6 w-6 text-primary" />
            </div>
            <div>
              <p className="font-medium text-foreground">Create a new user account</p>
              <p className="text-sm text-muted-foreground">The user can sign in immediately</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="First Name"
              error={errors.firstName?.message}
              required
              {...register('firstName')}
            />
            <Input
              label="Last Name"
              error={errors.lastName?.message}
              required
              {...register('lastName')}
            />
          </div>

          <Input
            label="Email Address"
            type="email"
            error={errors.email?.message}
            required
            {...register('email')}
          />

          <div>
            <label className="block text-sm font-medium text-foreground mb-1.5">
              Phone Number <span className="text-red-500">*</span>
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground text-sm">+1</span>
              <input
                type="tel"
                placeholder="(555) 123-4567"
                className="w-full h-10 pl-10 pr-3 rounded-lg border border-border bg-background text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                {...register('phone', {
                  onChange: (e) => {
                    // Extract digits only, max 10
                    const digits = e.target.value.replace(/\D/g, '').slice(0, 10);
                    // Format as (XXX) XXX-XXXX
                    let formatted = '';
                    if (digits.length > 0) {
                      formatted = '(' + digits.slice(0, 3);
                    }
                    if (digits.length >= 3) {
                      formatted += ') ' + digits.slice(3, 6);
                    }
                    if (digits.length >= 6) {
                      formatted += '-' + digits.slice(6, 10);
                    }
                    e.target.value = formatted;
                  }
                })}
              />
            </div>
            {errors.phone && (
              <p className="text-sm text-red-500 mt-1">{errors.phone.message}</p>
            )}
            <p className="text-xs text-muted-foreground mt-1">
              User will sign in with verification codes sent to this number
            </p>
          </div>

          <Select
            label="Role"
            options={roleOptions}
            error={errors.roleId?.message}
            required
            {...register('roleId')}
          />

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setIsCreateModalOpen(false);
                reset();
              }}
            >
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isSubmitting || createUserMutation.isPending}
            >
              Create User
            </Button>
          </div>
        </form>
      </Modal>

      {/* Change Role Modal */}
      <Modal
        isOpen={!!userToEditRole}
        onClose={() => {
          setUserToEditRole(null);
          setSelectedRoleId('');
        }}
        title="Change User Role"
      >
        <div className="space-y-4">
          <div className="flex items-center gap-4 p-4 bg-muted/50 rounded-xl">
            <div className="w-12 h-12 rounded-full bg-primary/10 flex items-center justify-center">
              <span className="text-lg font-semibold text-primary">
                {userToEditRole?.firstName?.[0]}{userToEditRole?.lastName?.[0]}
              </span>
            </div>
            <div>
              <p className="font-medium text-foreground">
                {userToEditRole?.firstName} {userToEditRole?.lastName}
              </p>
              <p className="text-sm text-muted-foreground">{userToEditRole?.email}</p>
            </div>
          </div>

          <Select
            label="Role"
            options={roleOptions}
            value={selectedRoleId}
            onChange={(e) => setSelectedRoleId(e.target.value)}
            required
          />

          <p className="text-sm text-muted-foreground">
            Changing the user's role will update their permissions immediately. They may need to refresh their browser to see the changes.
          </p>

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button
              type="button"
              variant="outline"
              onClick={() => {
                setUserToEditRole(null);
                setSelectedRoleId('');
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleChangeRole}
              isLoading={updateUserMutation.isPending}
              disabled={!selectedRoleId}
            >
              Update Role
            </Button>
          </div>
        </div>
      </Modal>

      {/* Deactivate Confirmation */}
      <ConfirmDialog
        isOpen={!!userToDeactivate}
        onClose={() => setUserToDeactivate(null)}
        onConfirm={handleDeactivate}
        title="Deactivate User"
        message={`Are you sure you want to deactivate ${userToDeactivate?.firstName} ${userToDeactivate?.lastName}? They will no longer be able to access the system.`}
        confirmText="Deactivate"
        variant="danger"
        isLoading={deactivateMutation.isPending}
      />

      {/* Reactivate Confirmation */}
      <ConfirmDialog
        isOpen={!!userToReactivate}
        onClose={() => setUserToReactivate(null)}
        onConfirm={handleReactivate}
        title="Reactivate User"
        message={`Are you sure you want to reactivate ${userToReactivate?.firstName} ${userToReactivate?.lastName}?`}
        confirmText="Reactivate"
        variant="info"
        isLoading={reactivateMutation.isPending}
      />

      {/* Delete User Confirmation */}
      <ConfirmDialog
        isOpen={!!userToDelete}
        onClose={() => setUserToDelete(null)}
        onConfirm={handleDeleteUser}
        title="Delete User Permanently"
        message={`Are you sure you want to permanently delete ${userToDelete?.firstName} ${userToDelete?.lastName}? This action cannot be undone and all user data will be lost.`}
        confirmText="Delete Permanently"
        variant="danger"
        isLoading={deleteUserMutation.isPending}
      />
    </div>
  );
}
