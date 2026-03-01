import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useRoles, useCreateRole, useUpdateRole, useDeleteRole, useSyncAdminCapabilities, useCapabilities } from '../../services/settings.api';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Badge } from '../../components/ui/Badge';
import { Dropdown } from '../../components/ui/Dropdown';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Modal } from '../../components/ui/Modal';
import { Input, TextArea } from '../../components/ui/Form';
import { toast } from '../../stores/notificationStore';
import type { Role, Capability } from '@standard/shared';
import { ArrowsClockwise, Check, PencilSimple, Plus, Shield, Trash, Warning, Users, Globe } from '@phosphor-icons/react';

type RoleTab = 'internal' | 'portal';

// Form schema
const roleFormSchema = z.object({
  name: z.string().min(1, 'Role name is required'),
  description: z.string().optional(),
  capabilities: z.array(z.string()).min(1, 'At least one capability is required'),
  isPortalRole: z.boolean().optional(),
});

type RoleFormData = z.infer<typeof roleFormSchema>;

// Portal-specific capabilities (limited set for portal users)
const PORTAL_CAPABILITIES: Capability[] = [
  'view_documents',
  'upload_documents',
  'view_schedule',
  'view_messages',
  'send_messages',
  'view_financials',
  'pay_invoice',
];

// Filter capabilities based on role type
function getCapabilitiesForRoleType(allCapabilities: Capability[], isPortalRole: boolean): Capability[] {
  if (isPortalRole) {
    return allCapabilities.filter(cap => PORTAL_CAPABILITIES.includes(cap));
  }
  return allCapabilities;
}

// Group capabilities by category
function groupCapabilities(capabilities: Capability[]): Record<string, Capability[]> {
  const groups: Record<string, Capability[]> = {};

  capabilities.forEach((cap) => {
    const parts = cap.split('_');
    const category = parts.length > 1 ? parts.slice(1).join('_') : 'general';
    if (!groups[category]) {
      groups[category] = [];
    }
    groups[category].push(cap);
  });

  return groups;
}

// Format capability name for display
function formatCapability(cap: string): string {
  return cap.split('_').map(word => word.charAt(0).toUpperCase() + word.slice(1)).join(' ');
}

export default function RolesSettingsPage() {
  const [roleToDelete, setRoleToDelete] = useState<Role | null>(null);
  const [roleToEdit, setRoleToEdit] = useState<Role | null>(null);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<RoleTab>('internal');
  const { data: roles = [], isLoading } = useRoles();
  const { data: allCapabilities = [] } = useCapabilities();
  const createMutation = useCreateRole();
  const updateMutation = useUpdateRole();
  const deleteMutation = useDeleteRole();
  const syncMutation = useSyncAdminCapabilities();

  // Filter roles based on active tab
  const filteredRoles = roles.filter((role: Role & { isPortalRole?: boolean }) =>
    activeTab === 'portal' ? role.isPortalRole : !role.isPortalRole
  );

  // Get capabilities for current tab
  const availableCapabilities = getCapabilitiesForRoleType(allCapabilities, activeTab === 'portal');

  const form = useForm<RoleFormData>({
    resolver: zodResolver(roleFormSchema),
    defaultValues: {
      name: '',
      description: '',
      capabilities: [],
    },
  });

  const handleCreate = async (data: RoleFormData) => {
    try {
      await createMutation.mutateAsync({
        name: data.name,
        description: data.description,
        capabilities: data.capabilities as Capability[],
        isPortalRole: activeTab === 'portal',
      });
      toast.success('Role created successfully');
      setIsCreateModalOpen(false);
      form.reset();
    } catch {
      toast.error('Failed to create role');
    }
  };

  const handleUpdate = async (data: RoleFormData) => {
    if (!roleToEdit) return;
    try {
      await updateMutation.mutateAsync({
        _id: roleToEdit._id,
        name: data.name,
        description: data.description,
        capabilities: data.capabilities as Capability[],
      });
      toast.success('Role updated successfully');
      setRoleToEdit(null);
      form.reset();
    } catch {
      toast.error('Failed to update role');
    }
  };

  const handleDelete = async () => {
    if (!roleToDelete) return;
    try {
      await deleteMutation.mutateAsync(roleToDelete._id);
      toast.success('Role deleted');
      setRoleToDelete(null);
    } catch {
      toast.error('Failed to delete role');
    }
  };

  const handleSyncCapabilities = async () => {
    try {
      const result = await syncMutation.mutateAsync();
      toast.success(`${result.updatedRoles} admin role(s) updated with all capabilities. Please log out and log back in to refresh your permissions.`);
    } catch {
      toast.error('Failed to sync capabilities');
    }
  };

  const openEditModal = (role: Role) => {
    setRoleToEdit(role);
    form.reset({
      name: role.name,
      description: role.description || '',
      capabilities: role.capabilities,
    });
  };

  const openCreateModal = () => {
    setIsCreateModalOpen(true);
    form.reset({
      name: '',
      description: '',
      capabilities: [],
    });
  };

  const closeModal = () => {
    setRoleToEdit(null);
    setIsCreateModalOpen(false);
    form.reset();
  };

  const groupedCapabilities = groupCapabilities(availableCapabilities);
  const selectedCapabilities = form.watch('capabilities') || [];

  const toggleCapability = (cap: string) => {
    const current = form.getValues('capabilities') || [];
    if (current.includes(cap)) {
      form.setValue('capabilities', current.filter((c) => c !== cap));
    } else {
      form.setValue('capabilities', [...current, cap]);
    }
  };

  const selectAll = () => {
    form.setValue('capabilities', [...availableCapabilities]);
  };

  const selectNone = () => {
    form.setValue('capabilities', []);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary"></div>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Roles & Permissions</h1>
          <p className="mt-1 text-sm text-muted-foreground">Manage roles and their capabilities</p>
        </div>
        <div className="flex gap-2">
          {activeTab === 'internal' && (
            <Button
              variant="outline"
              leftIcon={<ArrowsClockwise className="h-4 w-4" />}
              onClick={handleSyncCapabilities}
              isLoading={syncMutation.isPending}
            >
              Sync Admin Capabilities
            </Button>
          )}
          <Button leftIcon={<Plus className="h-4 w-4" />} onClick={openCreateModal}>
            Create {activeTab === 'portal' ? 'Portal ' : ''}Role
          </Button>
        </div>
      </div>

      {/* Tabs */}
      <div className="border-b border-border mb-6">
        <nav className="flex space-x-6">
          <button
            onClick={() => setActiveTab('internal')}
            className={`flex items-center gap-2 py-3 border-b-2 text-sm font-medium transition-colors ${
              activeTab === 'internal'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Users className="h-4 w-4" />
            Internal Roles
          </button>
          <button
            onClick={() => setActiveTab('portal')}
            className={`flex items-center gap-2 py-3 border-b-2 text-sm font-medium transition-colors ${
              activeTab === 'portal'
                ? 'border-primary text-primary'
                : 'border-transparent text-muted-foreground hover:text-foreground'
            }`}
          >
            <Globe className="h-4 w-4" />
            Portal Roles
          </button>
        </nav>
      </div>

      {/* Info banner about syncing - only for internal roles */}
      {activeTab === 'internal' && (
        <div className="mb-6 p-4 bg-blue-500/10 border border-blue-500/20 rounded-lg flex items-start gap-3">
          <Warning className="h-5 w-5 text-blue-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-blue-400 font-medium">Missing permissions?</p>
            <p className="text-sm text-muted-foreground mt-1">
              If you're an admin but can't perform certain actions, click "Sync Admin Capabilities" to update your role
              with all available permissions. You'll need to log out and back in after syncing.
            </p>
          </div>
        </div>
      )}

      {/* Portal roles info banner */}
      {activeTab === 'portal' && (
        <div className="mb-6 p-4 bg-purple-500/10 border border-purple-500/20 rounded-lg flex items-start gap-3">
          <Globe className="h-5 w-5 text-purple-400 flex-shrink-0 mt-0.5" />
          <div>
            <p className="text-sm text-purple-400 font-medium">Portal Roles</p>
            <p className="text-sm text-muted-foreground mt-1">
              Portal roles control what your clients and partners can access in their client portal.
              These roles have a limited set of capabilities focused on viewing their own data.
            </p>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredRoles.map((role) => (
          <Card key={role._id}>
            <CardHeader className="flex flex-row items-start justify-between space-y-0">
              <div>
                <CardTitle className="flex items-center gap-2">
                  <Shield className="h-5 w-5 text-primary" />
                  {role.name}
                  {role.isSystem && (
                    <Badge variant="secondary" className="text-xs">System</Badge>
                  )}
                </CardTitle>
              </div>
              <Dropdown
                items={[
                  {
                    label: 'Edit',
                    icon: <PencilSimple className="h-4 w-4" />,
                    onClick: () => openEditModal(role),
                  },
                  {
                    label: 'Delete',
                    icon: <Trash className="h-4 w-4" />,
                    onClick: () => setRoleToDelete(role),
                    variant: 'danger',
                    disabled: role.isSystem,
                  },
                ]}
              />
            </CardHeader>
            <CardContent>
              {role.description && (
                <p className="text-sm text-muted-foreground mb-3">{role.description}</p>
              )}
              <div>
                <p className="text-xs font-semibold text-muted-foreground mb-2">
                  Capabilities ({role.capabilities.length})
                </p>
                <div className="flex flex-wrap gap-1">
                  {role.capabilities.slice(0, 5).map((cap) => (
                    <Badge key={cap} variant="secondary" className="text-xs">
                      {formatCapability(cap)}
                    </Badge>
                  ))}
                  {role.capabilities.length > 5 && (
                    <Badge variant="secondary" className="text-xs">
                      +{role.capabilities.length - 5} more
                    </Badge>
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        ))}

        {filteredRoles.length === 0 && (
          <div className="col-span-full text-center py-12 text-muted-foreground">
            {activeTab === 'portal'
              ? 'No portal roles configured. Create your first portal role to assign to client portal users.'
              : 'No roles configured. Create your first role to get started.'}
          </div>
        )}
      </div>

      {/* Create/Edit Modal */}
      <Modal
        isOpen={isCreateModalOpen || !!roleToEdit}
        onClose={closeModal}
        title={roleToEdit ? 'Edit Role' : 'Create Role'}
        size="lg"
      >
        <form onSubmit={form.handleSubmit(roleToEdit ? handleUpdate : handleCreate)} className="space-y-4">
          <Input
            label="Role Name"
            error={form.formState.errors.name?.message}
            required
            disabled={roleToEdit?.isSystem}
            {...form.register('name')}
          />

          <TextArea
            label="Description"
            rows={2}
            {...form.register('description')}
          />

          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="block text-sm font-semibold text-zinc-300">
                Capabilities <span className="text-red-500">*</span>
              </label>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={selectAll}
                  className="text-xs text-blue-400 hover:text-blue-300"
                >
                  Select All
                </button>
                <span className="text-zinc-600">|</span>
                <button
                  type="button"
                  onClick={selectNone}
                  className="text-xs text-blue-400 hover:text-blue-300"
                >
                  Select None
                </button>
              </div>
            </div>

            {form.formState.errors.capabilities && (
              <p className="text-sm text-red-400 mb-2">{form.formState.errors.capabilities.message}</p>
            )}

            <div className="max-h-64 overflow-y-auto border border-border rounded-lg p-3 space-y-4 bg-background">
              {Object.entries(groupedCapabilities).map(([category, caps]) => (
                <div key={category}>
                  <p className="text-xs font-semibold text-muted-foreground uppercase mb-2">
                    {category.replace(/_/g, ' ')}
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {caps.map((cap) => {
                      const isSelected = selectedCapabilities.includes(cap);
                      return (
                        <button
                          key={cap}
                          type="button"
                          onClick={() => toggleCapability(cap)}
                          className={`px-2 py-1 text-xs rounded-md border transition-colors flex items-center gap-1 ${
                            isSelected
                              ? 'bg-blue-500/20 border-blue-500/50 text-blue-400'
                              : 'bg-card border-border text-muted-foreground hover:border-zinc-600'
                          }`}
                        >
                          {isSelected && <Check className="h-3 w-3" />}
                          {formatCapability(cap)}
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>

            <p className="text-xs text-muted-foreground mt-2">
              {selectedCapabilities.length} capabilities selected
            </p>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button type="button" variant="outline" onClick={closeModal}>
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={createMutation.isPending || updateMutation.isPending}
            >
              {roleToEdit ? 'Update Role' : 'Create Role'}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!roleToDelete}
        onClose={() => setRoleToDelete(null)}
        onConfirm={handleDelete}
        title="Delete Role"
        message={`Are you sure you want to delete the "${roleToDelete?.name}" role? Users with this role will lose their permissions.`}
        confirmText="Delete"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </div>
  );
}
