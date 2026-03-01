import { useState } from 'react';
import { Modal, ModalHeader, ModalTitle, ModalBody, ModalFooter } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Form';
import { useCreateFolder } from '../../services/files.api';
import { toast } from '../../stores/notificationStore';

interface CreateFolderModalProps {
  isOpen: boolean;
  onClose: () => void;
  parentId?: string;
}

const FOLDER_COLORS = [
  { value: undefined, label: 'Default', bg: 'bg-zinc-600' },
  { value: '#3b82f6', label: 'Blue', bg: 'bg-blue-500' },
  { value: '#10b981', label: 'Green', bg: 'bg-emerald-500' },
  { value: '#f59e0b', label: 'Orange', bg: 'bg-amber-500' },
  { value: '#ef4444', label: 'Red', bg: 'bg-red-500' },
  { value: '#8b5cf6', label: 'Purple', bg: 'bg-violet-500' },
  { value: '#ec4899', label: 'Pink', bg: 'bg-pink-500' },
];

export function CreateFolderModal({ isOpen, onClose, parentId }: CreateFolderModalProps) {
  const [name, setName] = useState('');
  const [color, setColor] = useState<string | undefined>(undefined);

  const createMutation = useCreateFolder();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      toast.error('Please enter a folder name');
      return;
    }

    try {
      await createMutation.mutateAsync({
        name: name.trim(),
        parentId,
        color,
      });
      toast.success('Folder created');
      handleClose();
    } catch {
      toast.error('Failed to create folder');
    }
  };

  const handleClose = () => {
    setName('');
    setColor(undefined);
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="sm">
      <ModalHeader>
        <ModalTitle>Create Folder</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Folder Name"
            placeholder="Enter folder name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
          />

          <div>
            <label className="block text-sm font-medium text-zinc-300 mb-2">
              Color (optional)
            </label>
            <div className="flex gap-2 flex-wrap">
              {FOLDER_COLORS.map((c) => (
                <button
                  key={c.label}
                  type="button"
                  onClick={() => setColor(c.value)}
                  className={`w-8 h-8 rounded-lg ${c.bg} transition-all ${
                    color === c.value
                      ? 'ring-2 ring-white ring-offset-2 ring-offset-background'
                      : 'hover:scale-110'
                  }`}
                  title={c.label}
                />
              ))}
            </div>
          </div>

          <ModalFooter>
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createMutation.isPending} disabled={!name.trim()}>
              Create Folder
            </Button>
          </ModalFooter>
        </form>
      </ModalBody>
    </Modal>
  );
}
