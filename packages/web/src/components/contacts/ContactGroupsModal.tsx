import { useState } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/input';
import { EmptyState } from '../ui/EmptyState';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import {
  useContactGroups,
  useCreateContactGroup,
  useDeleteContactGroup,
  useContactGroupMembers,
  useAddContactsToGroup,
  useContacts,
  type ContactGroup,
} from '../../services/contacts.api';
import { toast } from '../../stores/notificationStore';
import { cn } from '../../lib/utils';
import {
  Plus,
  Trash,
  Users,
  FolderOpen,
  CaretRight,
  MagnifyingGlass,
  Check,
  X,
  Upload,
  UserPlus,
} from '@phosphor-icons/react';

interface ContactGroupsModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSelectGroup?: (groupId: string) => void;
}

// Color palette for groups
const GROUP_COLORS = [
  { value: '#3b82f6', label: 'Blue' },
  { value: '#10b981', label: 'Green' },
  { value: '#8b5cf6', label: 'Purple' },
  { value: '#f59e0b', label: 'Amber' },
  { value: '#ef4444', label: 'Red' },
  { value: '#ec4899', label: 'Pink' },
  { value: '#06b6d4', label: 'Cyan' },
  { value: '#6b7280', label: 'Gray' },
];

export function ContactGroupsModal({ isOpen, onClose, onSelectGroup }: ContactGroupsModalProps) {
  const [view, setView] = useState<'list' | 'create' | 'detail' | 'addContacts'>('list');
  const [selectedGroup, setSelectedGroup] = useState<ContactGroup | null>(null);
  const [deleteGroupId, setDeleteGroupId] = useState<string | null>(null);

  // Form state
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupDescription, setNewGroupDescription] = useState('');
  const [newGroupColor, setNewGroupColor] = useState(GROUP_COLORS[0].value);

  // Add contacts state
  const [contactSearch, setContactSearch] = useState('');
  const [selectedContactIds, setSelectedContactIds] = useState<Set<string>>(new Set());

  // API hooks
  const { data: groups = [], isLoading: loadingGroups } = useContactGroups();
  const { data: groupMembersData } = useContactGroupMembers(selectedGroup?._id || '');
  const { data: allContactsData } = useContacts({ search: contactSearch, limit: 50 });
  const createGroupMutation = useCreateContactGroup();
  const deleteGroupMutation = useDeleteContactGroup();
  const addContactsMutation = useAddContactsToGroup();

  const handleCreateGroup = async () => {
    if (!newGroupName.trim()) {
      toast.error('Please enter a group name');
      return;
    }

    try {
      await createGroupMutation.mutateAsync({
        name: newGroupName.trim(),
        description: newGroupDescription.trim() || undefined,
        color: newGroupColor,
      });
      toast.success('Group created');
      setNewGroupName('');
      setNewGroupDescription('');
      setNewGroupColor(GROUP_COLORS[0].value);
      setView('list');
    } catch {
      toast.error('Failed to create group');
    }
  };

  const handleDeleteGroup = async () => {
    if (!deleteGroupId) return;
    try {
      await deleteGroupMutation.mutateAsync(deleteGroupId);
      toast.success('Group deleted');
      setDeleteGroupId(null);
      if (selectedGroup?._id === deleteGroupId) {
        setSelectedGroup(null);
        setView('list');
      }
    } catch {
      toast.error('Failed to delete group');
    }
  };

  const handleAddContacts = async () => {
    if (!selectedGroup || selectedContactIds.size === 0) return;

    try {
      await addContactsMutation.mutateAsync({
        groupId: selectedGroup._id,
        contactIds: Array.from(selectedContactIds),
      });
      toast.success(`Added ${selectedContactIds.size} contact(s) to group`);
      setSelectedContactIds(new Set());
      setContactSearch('');
      setView('detail');
    } catch {
      toast.error('Failed to add contacts');
    }
  };

  const handleSelectGroup = (group: ContactGroup) => {
    setSelectedGroup(group);
    setView('detail');
    if (onSelectGroup) {
      onSelectGroup(group._id);
    }
  };

  const toggleContactSelection = (contactId: string) => {
    const newSet = new Set(selectedContactIds);
    if (newSet.has(contactId)) {
      newSet.delete(contactId);
    } else {
      newSet.add(contactId);
    }
    setSelectedContactIds(newSet);
  };

  // Filter out contacts already in the group
  const availableContacts = allContactsData?.contacts.filter(
    contact => !groupMembersData?.contacts.some(m => m._id === contact._id)
  ) || [];

  const resetAndClose = () => {
    setView('list');
    setSelectedGroup(null);
    setNewGroupName('');
    setNewGroupDescription('');
    setContactSearch('');
    setSelectedContactIds(new Set());
    onClose();
  };

  return (
    <>
      <Modal
        isOpen={isOpen}
        onClose={resetAndClose}
        title={
          view === 'list' ? 'Contact Groups' :
          view === 'create' ? 'Create Group' :
          view === 'addContacts' ? `Add Contacts to ${selectedGroup?.name}` :
          selectedGroup?.name || 'Group'
        }
        size="md"
      >
        {/* List View */}
        {view === 'list' && (
          <div className="space-y-4">
            <Button
              onClick={() => setView('create')}
              leftIcon={<Plus className="h-4 w-4" />}
              className="w-full"
            >
              Create New Group
            </Button>

            {loadingGroups ? (
              <div className="flex justify-center py-8">
                <div className="animate-spin rounded-full h-6 w-6 border-2 border-border border-t-primary" />
              </div>
            ) : groups.length === 0 ? (
              <EmptyState
                icon="users"
                title="No groups yet"
                description="Create a group to organize your contacts"
                className="py-8"
              />
            ) : (
              <div className="space-y-2">
                {groups.map(group => (
                  <div
                    key={group._id}
                    className="flex items-center justify-between p-3 rounded-lg border border-border hover:bg-accent transition-colors cursor-pointer group"
                    onClick={() => handleSelectGroup(group)}
                  >
                    <div className="flex items-center gap-3">
                      <div
                        className="w-8 h-8 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: `${group.color}20` }}
                      >
                        <FolderOpen className="h-4 w-4" style={{ color: group.color || '#6b7280' }} />
                      </div>
                      <div>
                        <p className="text-sm font-medium text-foreground">{group.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {group.contactCount} contact{group.contactCount !== 1 ? 's' : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setDeleteGroupId(group._id);
                        }}
                        className="p-1.5 rounded text-muted-foreground hover:text-red-500 hover:bg-red-500/10 opacity-0 group-hover:opacity-100 transition-all"
                      >
                        <Trash className="h-4 w-4" />
                      </button>
                      <CaretRight className="h-4 w-4 text-muted-foreground" />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Create View */}
        {view === 'create' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Group Name <span className="text-red-500">*</span>
              </label>
              <Input
                value={newGroupName}
                onChange={(e) => setNewGroupName(e.target.value)}
                placeholder="e.g., VIP Clients, Newsletter Subscribers"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Description
              </label>
              <Input
                value={newGroupDescription}
                onChange={(e) => setNewGroupDescription(e.target.value)}
                placeholder="Optional description"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                Color
              </label>
              <div className="flex gap-2 flex-wrap">
                {GROUP_COLORS.map(color => (
                  <button
                    key={color.value}
                    onClick={() => setNewGroupColor(color.value)}
                    className={cn(
                      "w-8 h-8 rounded-lg transition-all",
                      newGroupColor === color.value && "ring-2 ring-white ring-offset-2 ring-offset-background"
                    )}
                    style={{ backgroundColor: color.value }}
                    title={color.label}
                  />
                ))}
              </div>
            </div>

            <div className="flex gap-3 pt-4 border-t border-border">
              <Button variant="outline" onClick={() => setView('list')} className="flex-1">
                Cancel
              </Button>
              <Button
                onClick={handleCreateGroup}
                isLoading={createGroupMutation.isPending}
                className="flex-1"
              >
                Create Group
              </Button>
            </div>
          </div>
        )}

        {/* Detail View */}
        {view === 'detail' && selectedGroup && (
          <div className="space-y-4">
            <div className="flex items-center gap-3 p-3 rounded-lg bg-muted/50">
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ backgroundColor: `${selectedGroup.color}20` }}
              >
                <Users className="h-5 w-5" style={{ color: selectedGroup.color || '#6b7280' }} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-medium text-foreground">{selectedGroup.name}</p>
                {selectedGroup.description && (
                  <p className="text-xs text-muted-foreground">{selectedGroup.description}</p>
                )}
                <p className="text-xs text-muted-foreground mt-1">
                  {selectedGroup.contactCount} contact{selectedGroup.contactCount !== 1 ? 's' : ''}
                </p>
              </div>
            </div>

            <div className="flex gap-2">
              <Button
                variant="outline"
                onClick={() => setView('addContacts')}
                leftIcon={<UserPlus className="h-4 w-4" />}
                className="flex-1"
              >
                Add Existing Contacts
              </Button>
            </div>

            {/* Group members preview */}
            {groupMembersData && groupMembersData.contacts.length > 0 && (
              <div className="border border-border rounded-lg overflow-hidden">
                <div className="bg-muted/50 px-3 py-2 text-xs font-medium text-muted-foreground">
                  Members
                </div>
                <div className="max-h-48 overflow-y-auto divide-y divide-border">
                  {groupMembersData.contacts.slice(0, 10).map(contact => (
                    <div key={contact._id} className="px-3 py-2 text-sm">
                      {contact.attributes.firstName} {contact.attributes.lastName}
                      {contact.attributes.email && (
                        <span className="text-muted-foreground ml-2 text-xs">
                          {contact.attributes.email}
                        </span>
                      )}
                    </div>
                  ))}
                  {groupMembersData.contacts.length > 10 && (
                    <div className="px-3 py-2 text-xs text-muted-foreground">
                      +{groupMembersData.contacts.length - 10} more
                    </div>
                  )}
                </div>
              </div>
            )}

            <Button variant="outline" onClick={() => setView('list')} className="w-full">
              Back to Groups
            </Button>
          </div>
        )}

        {/* Add Contacts View */}
        {view === 'addContacts' && selectedGroup && (
          <div className="space-y-4">
            <div className="relative">
              <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
              <Input
                value={contactSearch}
                onChange={(e) => setContactSearch(e.target.value)}
                placeholder="Search contacts..."
                className="pl-9"
              />
            </div>

            <div className="border border-border rounded-lg overflow-hidden max-h-64 overflow-y-auto">
              {availableContacts.length === 0 ? (
                <div className="p-4 text-center text-sm text-muted-foreground">
                  {contactSearch ? 'No contacts found' : 'All contacts are already in this group'}
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {availableContacts.map(contact => (
                    <button
                      key={contact._id}
                      onClick={() => toggleContactSelection(contact._id)}
                      className={cn(
                        "w-full flex items-center gap-3 px-3 py-2 text-left transition-colors",
                        selectedContactIds.has(contact._id)
                          ? "bg-primary/10"
                          : "hover:bg-accent"
                      )}
                    >
                      <div className={cn(
                        "w-5 h-5 rounded border flex items-center justify-center transition-colors",
                        selectedContactIds.has(contact._id)
                          ? "bg-primary border-primary"
                          : "border-border"
                      )}>
                        {selectedContactIds.has(contact._id) && (
                          <Check className="h-3 w-3 text-white" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">
                          {contact.attributes.firstName} {contact.attributes.lastName}
                        </p>
                        {contact.attributes.email && (
                          <p className="text-xs text-muted-foreground truncate">
                            {contact.attributes.email}
                          </p>
                        )}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>

            {selectedContactIds.size > 0 && (
              <p className="text-sm text-muted-foreground">
                {selectedContactIds.size} contact{selectedContactIds.size !== 1 ? 's' : ''} selected
              </p>
            )}

            <div className="flex gap-3 pt-4 border-t border-border">
              <Button variant="outline" onClick={() => setView('detail')} className="flex-1">
                Cancel
              </Button>
              <Button
                onClick={handleAddContacts}
                isLoading={addContactsMutation.isPending}
                disabled={selectedContactIds.size === 0}
                className="flex-1"
              >
                Add to Group
              </Button>
            </div>
          </div>
        )}
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!deleteGroupId}
        onClose={() => setDeleteGroupId(null)}
        onConfirm={handleDeleteGroup}
        title="Delete Group"
        message="Are you sure you want to delete this group? Contacts in this group will not be deleted."
        confirmText="Delete"
        variant="danger"
        isLoading={deleteGroupMutation.isPending}
      />
    </>
  );
}
