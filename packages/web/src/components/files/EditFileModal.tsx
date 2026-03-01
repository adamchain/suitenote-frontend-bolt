import { useState, useEffect } from 'react';
import { Modal, ModalHeader, ModalTitle, ModalBody } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, TextArea } from '../ui/Form';
import { useUpdateFile } from '../../services/files.api';
import { toast } from '../../stores/notificationStore';
import { Eye, EyeSlash } from '@phosphor-icons/react';
import type { File } from '@standard/shared';

interface EditFileModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: File | null;
}

export function EditFileModal({ isOpen, onClose, file }: EditFileModalProps) {
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [portalVisible, setPortalVisible] = useState(false);

  const updateMutation = useUpdateFile();

  // Populate form when file changes
  useEffect(() => {
    if (file) {
      setName(file.name || '');
      setDescription(file.description || '');
      setPortalVisible(file.visibility === 'portal_visible');
    }
  }, [file]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!file) return;

    if (!name.trim()) {
      toast.error('Name is required');
      return;
    }

    try {
      await updateMutation.mutateAsync({
        _id: file._id,
        name: name.trim(),
        description: description.trim() || undefined,
        visibility: portalVisible ? 'portal_visible' : 'internal',
      });
      toast.success('File updated');
      onClose();
    } catch {
      toast.error('Failed to update file');
    }
  };

  const handleClose = () => {
    onClose();
  };

  if (!file) return null;

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="md">
      <ModalHeader>
        <ModalTitle>Edit File</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            label="Name"
            placeholder="File name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

          <TextArea
            label="Description"
            placeholder="Optional description"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
          />

          {/* Portal Visibility Toggle */}
          <div className="flex items-center justify-between p-3 bg-background rounded-lg border border-border">
            <div className="flex items-center gap-3">
              {portalVisible ? (
                <Eye className="h-5 w-5 text-green-500" />
              ) : (
                <EyeSlash className="h-5 w-5 text-muted-foreground" />
              )}
              <div>
                <p className="text-sm font-medium text-foreground">Client Portal Visibility</p>
                <p className="text-xs text-muted-foreground">
                  {portalVisible
                    ? 'This file will be visible in the client portal'
                    : 'This file is hidden from the client portal'}
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={portalVisible}
                onChange={(e) => setPortalVisible(e.target.checked)}
              />
              <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-800 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
            </label>
          </div>

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={updateMutation.isPending}
            >
              Save Changes
            </Button>
          </div>
        </form>
      </ModalBody>
    </Modal>
  );
}
