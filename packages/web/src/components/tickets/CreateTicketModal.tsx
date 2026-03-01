import { useState } from 'react';
import { Modal, ModalHeader, ModalTitle, ModalBody, ModalFooter } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/input';
import { useCreateTicket, useTicketCategories } from '../../services/tickets.api';
import { useUsers } from '../../services/settings.api';
import { useTeams } from '../../services/settings.api';
import { toast } from '../../stores/notificationStore';
import type { TicketPriority } from '@standard/shared';

interface CreateTicketModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (ticket: any) => void;
  defaultContactId?: string;
}

export default function CreateTicketModal({
  isOpen,
  onClose,
  onSuccess,
  defaultContactId,
}: CreateTicketModalProps) {
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [priority, setPriority] = useState<TicketPriority>('normal');
  const [assignedTo, setAssignedTo] = useState('');
  const [teamId, setTeamId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [requesterEmail, setRequesterEmail] = useState('');

  const createTicketMutation = useCreateTicket();
  const { data: usersData } = useUsers();
  const { data: teamsData } = useTeams();
  const { data: categories = [] } = useTicketCategories();

  const users = usersData?.users || [];
  const teams = teamsData?.teams || [];
  const activeCategories = categories.filter(c => c.isActive);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!subject.trim()) {
      toast.error('Subject is required');
      return;
    }

    try {
      const ticket = await createTicketMutation.mutateAsync({
        subject: subject.trim(),
        description: description.trim() || undefined,
        priority,
        assignedTo: assignedTo || undefined,
        teamId: teamId || undefined,
        categoryId: categoryId || undefined,
        contactId: defaultContactId,
        requesterName: requesterName.trim() || undefined,
        requesterEmail: requesterEmail.trim() || undefined,
      });

      toast.success('Ticket created');
      onSuccess?.(ticket);
      handleClose();
    } catch {
      toast.error('Failed to create ticket');
    }
  };

  const handleClose = () => {
    setSubject('');
    setDescription('');
    setPriority('normal');
    setAssignedTo('');
    setTeamId('');
    setCategoryId('');
    setRequesterName('');
    setRequesterEmail('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="lg">
      <form onSubmit={handleSubmit}>
        <ModalHeader>
          <ModalTitle>Create Ticket</ModalTitle>
        </ModalHeader>

        <ModalBody className="space-y-4">
          {/* Subject */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Subject <span className="text-destructive">*</span>
            </label>
            <Input
              value={subject}
              onChange={(e) => setSubject(e.target.value)}
              placeholder="Brief description of the issue"
              autoFocus
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Detailed description..."
              rows={4}
              className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Priority */}
            <div>
              <label className="block text-sm font-medium mb-1">Priority</label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as TicketPriority)}
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="low">Low</option>
                <option value="normal">Normal</option>
                <option value="high">High</option>
                <option value="urgent">Urgent</option>
              </select>
            </div>

            {/* Category */}
            <div>
              <label className="block text-sm font-medium mb-1">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">No category</option>
                {activeCategories.map((category) => (
                  <option key={category._id} value={category._id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Team */}
            <div>
              <label className="block text-sm font-medium mb-1">Team</label>
              <select
                value={teamId}
                onChange={(e) => setTeamId(e.target.value)}
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">No team</option>
                {teams.map((team) => (
                  <option key={team._id} value={team._id}>
                    {team.name}
                  </option>
                ))}
              </select>
            </div>

            {/* Assignee */}
            <div>
              <label className="block text-sm font-medium mb-1">Assign To</label>
              <select
                value={assignedTo}
                onChange={(e) => setAssignedTo(e.target.value)}
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Unassigned</option>
                {users.map((user) => (
                  <option key={user._id} value={user._id}>
                    {user.firstName} {user.lastName}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Requester Info (if no contact) */}
          {!defaultContactId && (
            <>
              <div className="border-t pt-4">
                <h4 className="text-sm font-medium mb-3">Requester Information</h4>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-sm font-medium mb-1">Name</label>
                    <Input
                      value={requesterName}
                      onChange={(e) => setRequesterName(e.target.value)}
                      placeholder="Requester name"
                    />
                  </div>
                  <div>
                    <label className="block text-sm font-medium mb-1">Email</label>
                    <Input
                      type="email"
                      value={requesterEmail}
                      onChange={(e) => setRequesterEmail(e.target.value)}
                      placeholder="requester@example.com"
                    />
                  </div>
                </div>
              </div>
            </>
          )}
        </ModalBody>

        <ModalFooter>
          <Button type="button" variant="ghost" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={createTicketMutation.isPending}>
            {createTicketMutation.isPending ? 'Creating...' : 'Create Ticket'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
