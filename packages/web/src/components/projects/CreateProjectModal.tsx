import { useState } from 'react';
import { Modal, ModalHeader, ModalTitle, ModalBody, ModalFooter } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/input';
import { useCreateProject, useProjectCategories } from '../../services/projects.api';
import { useUsers, useTeams } from '../../services/settings.api';
import { toast } from '../../stores/notificationStore';

interface CreateProjectModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: (project: any) => void;
  defaultContactId?: string;
  defaultCompanyId?: string;
}

export default function CreateProjectModal({
  isOpen,
  onClose,
  onSuccess,
  defaultContactId,
  defaultCompanyId,
}: CreateProjectModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [ownerId, setOwnerId] = useState('');
  const [teamId, setTeamId] = useState('');
  const [categoryId, setCategoryId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [targetDate, setTargetDate] = useState('');
  const [isClientVisible, setIsClientVisible] = useState(false);

  const createProjectMutation = useCreateProject();
  const { data: usersData } = useUsers();
  const { data: teamsData } = useTeams();
  const { data: categoriesData } = useProjectCategories();

  const users = usersData?.users || [];
  const teams = teamsData?.teams || [];
  const categories = categoriesData || [];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error('Project name is required');
      return;
    }

    if (!ownerId) {
      toast.error('Project owner is required');
      return;
    }

    try {
      const project = await createProjectMutation.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
        ownerId,
        teamId: teamId || undefined,
        categoryId: categoryId || undefined,
        contactId: defaultContactId,
        companyId: defaultCompanyId,
        startDate: startDate || undefined,
        targetDate: targetDate || undefined,
        isClientVisible,
      });

      toast.success('Project created');
      onSuccess?.(project);
      handleClose();
    } catch {
      toast.error('Failed to create project');
    }
  };

  const handleClose = () => {
    setName('');
    setDescription('');
    setOwnerId('');
    setTeamId('');
    setCategoryId('');
    setStartDate('');
    setTargetDate('');
    setIsClientVisible(false);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="lg">
      <form onSubmit={handleSubmit}>
        <ModalHeader>
          <ModalTitle>Create Project</ModalTitle>
        </ModalHeader>

        <ModalBody className="space-y-4">
          {/* Name */}
          <div>
            <label className="block text-sm font-medium mb-1">
              Project Name <span className="text-destructive">*</span>
            </label>
            <Input
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Enter project name"
              autoFocus
            />
          </div>

          {/* Description */}
          <div>
            <label className="block text-sm font-medium mb-1">Description</label>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Project description..."
              rows={3}
              className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-none"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            {/* Owner */}
            <div>
              <label className="block text-sm font-medium mb-1">
                Owner <span className="text-destructive">*</span>
              </label>
              <select
                value={ownerId}
                onChange={(e) => setOwnerId(e.target.value)}
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Select owner</option>
                {users.map((user) => (
                  <option key={user._id} value={user._id}>
                    {user.firstName} {user.lastName}
                  </option>
                ))}
              </select>
            </div>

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
          </div>

          {/* Category */}
          {categories.length > 0 && (
            <div>
              <label className="block text-sm font-medium mb-1">Category</label>
              <select
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                className="w-full px-3 py-2 border border-input rounded-md bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">No category</option>
                {categories.filter(c => c.isActive).map((category) => (
                  <option key={category._id} value={category._id}>
                    {category.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            {/* Start Date */}
            <div>
              <label className="block text-sm font-medium mb-1">Start Date</label>
              <Input
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
              />
            </div>

            {/* Target Date */}
            <div>
              <label className="block text-sm font-medium mb-1">Target Date</label>
              <Input
                type="date"
                value={targetDate}
                onChange={(e) => setTargetDate(e.target.value)}
              />
            </div>
          </div>

          {/* Client Visible */}
          <div className="flex items-center gap-2">
            <input
              type="checkbox"
              id="isClientVisible"
              checked={isClientVisible}
              onChange={(e) => setIsClientVisible(e.target.checked)}
              className="h-4 w-4 rounded border-input"
            />
            <label htmlFor="isClientVisible" className="text-sm">
              Visible in client portal
            </label>
          </div>
        </ModalBody>

        <ModalFooter>
          <Button type="button" variant="ghost" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={createProjectMutation.isPending}>
            {createProjectMutation.isPending ? 'Creating...' : 'Create Project'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
