import { useState, useEffect } from 'react';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Input } from '../../components/ui/input';
import {
  useCreateEmailList,
  useUpdateEmailList,
  useAddEmailListMembers,
  useRemoveEmailListMembers,
  type EmailList,
  type EmailListMember,
} from '../../services/emailLists.api';
import { useContacts } from '../../services/contacts.api';
import { toast } from '../../stores/notificationStore';
import { Plus, X, User, EnvelopeSimple, MagnifyingGlass, Users } from '@phosphor-icons/react';
import { cn } from '../../lib/utils';

interface EmailListModalProps {
  isOpen: boolean;
  onClose: () => void;
  list?: EmailList | null;
}

const COLORS = [
  '#3b82f6', // blue
  '#10b981', // green
  '#f59e0b', // amber
  '#ef4444', // red
  '#8b5cf6', // purple
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#f97316', // orange
];

export function EmailListModal({ isOpen, onClose, list }: EmailListModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [color, setColor] = useState(COLORS[0]);
  const [members, setMembers] = useState<EmailListMember[]>([]);
  const [searchTerm, setSearchTerm] = useState('');
  const [externalEmail, setExternalEmail] = useState('');
  const [externalName, setExternalName] = useState('');
  const [showAddExternal, setShowAddExternal] = useState(false);

  const createList = useCreateEmailList();
  const updateList = useUpdateEmailList();
  const addMembers = useAddEmailListMembers();
  const removeMembers = useRemoveEmailListMembers();

  // Load contacts for search
  const { data: contactsData } = useContacts({ page: 1, limit: 100 });
  const contacts = contactsData?.contacts || [];

  // Reset form when modal opens/closes or list changes
  useEffect(() => {
    if (isOpen) {
      if (list) {
        setName(list.name);
        setDescription(list.description || '');
        setColor(list.color || COLORS[0]);
        setMembers(list.members || []);
      } else {
        setName('');
        setDescription('');
        setColor(COLORS[0]);
        setMembers([]);
      }
      setSearchTerm('');
      setExternalEmail('');
      setExternalName('');
      setShowAddExternal(false);
    }
  }, [isOpen, list]);

  // Filter contacts based on search
  const filteredContacts = contacts.filter((contact) => {
    if (!searchTerm) return true;
    const term = searchTerm.toLowerCase();
    const firstName = contact.attributes.firstName?.toLowerCase() || '';
    const lastName = contact.attributes.lastName?.toLowerCase() || '';
    const email = contact.attributes.email?.toLowerCase() || '';
    return firstName.includes(term) || lastName.includes(term) || email.includes(term);
  });

  // Check if contact is already a member
  const isContactMember = (contactId: string) => {
    return members.some((m) => m.type === 'contact' && m.contactId === contactId);
  };

  // Add contact to members
  const addContact = (contact: typeof contacts[0]) => {
    if (isContactMember(contact._id)) return;

    const newMember: EmailListMember = {
      type: 'contact',
      contactId: contact._id,
      addedAt: new Date().toISOString(),
      contact: {
        _id: contact._id,
        attributes: contact.attributes,
      },
    };
    setMembers([...members, newMember]);
  };

  // Add external email
  const addExternalEmail = () => {
    if (!externalEmail || !externalEmail.includes('@')) {
      toast.error('Please enter a valid email address');
      return;
    }

    // Check for duplicates
    const exists = members.some(
      (m) => m.type === 'external' && m.email?.toLowerCase() === externalEmail.toLowerCase()
    );
    if (exists) {
      toast.error('This email is already in the list');
      return;
    }

    const newMember: EmailListMember = {
      type: 'external',
      email: externalEmail.toLowerCase().trim(),
      name: externalName.trim() || undefined,
      addedAt: new Date().toISOString(),
    };
    setMembers([...members, newMember]);
    setExternalEmail('');
    setExternalName('');
    setShowAddExternal(false);
  };

  // Remove member
  const removeMember = (index: number) => {
    setMembers(members.filter((_, i) => i !== index));
  };

  // Save list
  const handleSave = async () => {
    if (!name.trim()) {
      toast.error('Please enter a list name');
      return;
    }

    try {
      if (list) {
        // Update existing list
        await updateList.mutateAsync({
          id: list._id,
          name: name.trim(),
          description: description.trim() || undefined,
          color,
        });

        // Handle member changes
        const existingMemberIds = new Set(
          list.members.filter((m) => m.type === 'contact').map((m) => m.contactId)
        );
        const existingEmails = new Set(
          list.members.filter((m) => m.type === 'external').map((m) => m.email)
        );

        const newMemberIds = new Set(
          members.filter((m) => m.type === 'contact').map((m) => m.contactId)
        );
        const newEmails = new Set(
          members.filter((m) => m.type === 'external').map((m) => m.email)
        );

        // Find members to add
        const membersToAdd = members.filter((m) => {
          if (m.type === 'contact') return !existingMemberIds.has(m.contactId);
          if (m.type === 'external') return !existingEmails.has(m.email);
          return false;
        });

        // Find members to remove
        const contactIdsToRemove = list.members
          .filter((m) => m.type === 'contact' && !newMemberIds.has(m.contactId))
          .map((m) => m.contactId!)
          .filter(Boolean);

        const emailsToRemove = list.members
          .filter((m) => m.type === 'external' && !newEmails.has(m.email))
          .map((m) => m.email!)
          .filter(Boolean);

        if (membersToAdd.length > 0) {
          await addMembers.mutateAsync({
            id: list._id,
            members: membersToAdd.map((m) => ({
              type: m.type,
              contactId: m.contactId,
              email: m.email,
              name: m.name,
            })),
          });
        }

        if (contactIdsToRemove.length > 0 || emailsToRemove.length > 0) {
          await removeMembers.mutateAsync({
            id: list._id,
            contactIds: contactIdsToRemove,
            emails: emailsToRemove,
          });
        }

        toast.success('Email list updated');
      } else {
        // Create new list
        await createList.mutateAsync({
          name: name.trim(),
          description: description.trim() || undefined,
          color,
          members: members.map((m) => ({
            type: m.type,
            contactId: m.contactId,
            email: m.email,
            name: m.name,
          })),
        });
        toast.success('Email list created');
      }
      onClose();
    } catch (err) {
      toast.error(list ? 'Failed to update list' : 'Failed to create list');
    }
  };

  const isLoading = createList.isPending || updateList.isPending || addMembers.isPending || removeMembers.isPending;

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={list ? 'Edit Email List' : 'Create Email List'}
      size="lg"
    >
      <div className="space-y-6">
        {/* Basic Info */}
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">List Name</label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g., Newsletter Subscribers"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Description</label>
            <Input
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Optional description..."
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-2">Color</label>
            <div className="flex gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setColor(c)}
                  className={cn(
                    'w-8 h-8 rounded-full transition-all',
                    color === c && 'ring-2 ring-offset-2 ring-offset-background ring-primary'
                  )}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
          </div>
        </div>

        {/* Members Section */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="block text-sm font-medium text-foreground">
              Members ({members.length})
            </label>
            <Button
              variant="ghost"
              size="sm"
              onClick={() => setShowAddExternal(!showAddExternal)}
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Add External Email
            </Button>
          </div>

          {/* Add External Email Form */}
          {showAddExternal && (
            <div className="p-3 bg-muted rounded-lg mb-3 space-y-2">
              <div className="flex gap-2">
                <Input
                  value={externalEmail}
                  onChange={(e) => setExternalEmail(e.target.value)}
                  placeholder="email@example.com"
                  className="flex-1"
                />
                <Input
                  value={externalName}
                  onChange={(e) => setExternalName(e.target.value)}
                  placeholder="Name (optional)"
                  className="flex-1"
                />
              </div>
              <div className="flex justify-end gap-2">
                <Button variant="ghost" size="sm" onClick={() => setShowAddExternal(false)}>
                  Cancel
                </Button>
                <Button size="sm" onClick={addExternalEmail}>
                  Add
                </Button>
              </div>
            </div>
          )}

          {/* Search Contacts */}
          <div className="relative mb-3">
            <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              placeholder="Search contacts to add..."
              className="pl-9"
            />
          </div>

          {/* Contact Search Results */}
          {searchTerm && (
            <div className="border border-border rounded-lg max-h-40 overflow-y-auto mb-3">
              {filteredContacts.length === 0 ? (
                <div className="p-3 text-sm text-muted-foreground text-center">
                  No contacts found
                </div>
              ) : (
                filteredContacts.slice(0, 10).map((contact) => (
                  <button
                    key={contact._id}
                    type="button"
                    onClick={() => addContact(contact)}
                    disabled={isContactMember(contact._id)}
                    className={cn(
                      'w-full flex items-center gap-3 p-2 hover:bg-muted text-left transition-colors',
                      isContactMember(contact._id) && 'opacity-50 cursor-not-allowed'
                    )}
                  >
                    <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center flex-shrink-0">
                      <User className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">
                        {contact.attributes.firstName} {contact.attributes.lastName}
                      </p>
                      <p className="text-xs text-muted-foreground truncate">
                        {contact.attributes.email}
                      </p>
                    </div>
                    {isContactMember(contact._id) && (
                      <Badge variant="secondary" className="text-xs">Added</Badge>
                    )}
                  </button>
                ))
              )}
            </div>
          )}

          {/* Current Members List */}
          <div className="border border-border rounded-lg max-h-60 overflow-y-auto">
            {members.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground">
                <Users className="h-8 w-8 mx-auto mb-2 opacity-50" />
                <p className="text-sm">No members added yet</p>
                <p className="text-xs">Search for contacts or add external emails</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {members.map((member, index) => (
                  <div key={index} className="flex items-center gap-3 p-2">
                    <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center flex-shrink-0">
                      {member.type === 'contact' ? (
                        <User className="h-4 w-4 text-muted-foreground" />
                      ) : (
                        <EnvelopeSimple className="h-4 w-4 text-muted-foreground" />
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      {member.type === 'contact' ? (
                        <>
                          <p className="text-sm font-medium text-foreground truncate">
                            {member.contact?.attributes.firstName} {member.contact?.attributes.lastName}
                          </p>
                          <p className="text-xs text-muted-foreground truncate">
                            {member.contact?.attributes.email}
                          </p>
                        </>
                      ) : (
                        <>
                          <p className="text-sm font-medium text-foreground truncate">
                            {member.name || member.email}
                          </p>
                          {member.name && (
                            <p className="text-xs text-muted-foreground truncate">{member.email}</p>
                          )}
                        </>
                      )}
                    </div>
                    <Badge variant="secondary" className="text-xs flex-shrink-0">
                      {member.type === 'contact' ? 'Contact' : 'External'}
                    </Badge>
                    <button
                      type="button"
                      onClick={() => removeMember(index)}
                      className="p-1 text-muted-foreground hover:text-destructive transition-colors"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <Button variant="outline" onClick={onClose} disabled={isLoading}>
            Cancel
          </Button>
          <Button onClick={handleSave} isLoading={isLoading}>
            {list ? 'Save Changes' : 'Create List'}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
