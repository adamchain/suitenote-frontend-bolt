import { useState, useCallback, useEffect } from 'react';
import { useDropzone } from 'react-dropzone';
import { Modal, ModalHeader, ModalTitle, ModalBody } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, Select, TextArea } from '../ui/Form';
import { useUploadFile, useFileTypes, useCreateFileType } from '../../services/files.api';
import { toast } from '../../stores/notificationStore';
import { cn, formatFileSize } from '../../lib/utils';
import { Eye, EyeSlash, File, Plus, Upload, X } from '@phosphor-icons/react';

interface UploadFileModalProps {
  isOpen: boolean;
  onClose: () => void;
  taskId?: string;
  folderId?: string;
}

export function UploadFileModal({ isOpen, onClose, taskId, folderId }: UploadFileModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [fileTypeId, setFileTypeId] = useState('');
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [showNewTypeInput, setShowNewTypeInput] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const [portalVisible, setPortalVisible] = useState(false);

  const uploadMutation = useUploadFile();
  const { data: fileTypes = [] } = useFileTypes();
  const createFileTypeMutation = useCreateFileType();

  // Auto-select first file type or create a default one
  useEffect(() => {
    if (fileTypes.length > 0 && !fileTypeId) {
      setFileTypeId(fileTypes[0]._id);
    }
  }, [fileTypes, fileTypeId]);

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setFile(acceptedFiles[0]);
      // Auto-fill name from filename
      if (!name) {
        setName(acceptedFiles[0].name.replace(/\.[^/.]+$/, ''));
      }
    }
  }, [name]);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxFiles: 1,
    maxSize: 50 * 1024 * 1024, // 50MB
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!file) {
      toast.error('Please select a file to upload');
      return;
    }

    // If no file types exist, create a default one
    let typeId = fileTypeId;
    if (!typeId && fileTypes.length === 0) {
      try {
        const newType = await createFileTypeMutation.mutateAsync({
          name: 'general',
          label: 'General',
          defaultVisibility: 'internal',
        });
        typeId = newType._id;
      } catch {
        toast.error('Failed to create default file type');
        return;
      }
    }

    if (!typeId) {
      toast.error('Please select a file type');
      return;
    }

    try {
      await uploadMutation.mutateAsync({
        file,
        fileTypeId: typeId,
        folderId,
        name: name || file.name,
        description: description || undefined,
        taskId,
        visibility: portalVisible ? 'portal_visible' : 'internal',
      });
      toast.success('File uploaded successfully');
      handleClose();
    } catch {
      toast.error('Failed to upload file');
    }
  };

  const handleClose = () => {
    setFile(null);
    setFileTypeId(fileTypes[0]?._id || '');
    setName('');
    setDescription('');
    setShowNewTypeInput(false);
    setNewTypeName('');
    setPortalVisible(false);
    onClose();
  };

  const handleCreateFileType = async () => {
    if (!newTypeName.trim()) return;

    const typeName = newTypeName.trim().toLowerCase().replace(/\s+/g, '_');
    const label = newTypeName.trim();

    try {
      const newType = await createFileTypeMutation.mutateAsync({
        name: typeName,
        label,
        defaultVisibility: 'internal',
      });
      setFileTypeId(newType._id);
      setShowNewTypeInput(false);
      setNewTypeName('');
      toast.success(`File type "${label}" created`);
    } catch {
      toast.error('Failed to create file type');
    }
  };

  const removeFile = () => {
    setFile(null);
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="lg">
      <ModalHeader>
        <ModalTitle>Upload File</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Dropzone */}
          <div
            {...getRootProps()}
            className={cn(
              'border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors',
              isDragActive ? 'border-primary bg-primary/10' : 'border-border hover:border-zinc-600',
              file && 'border-green-500 bg-green-500/10'
            )}
          >
            <input {...getInputProps()} />
            {file ? (
              <div className="flex items-center justify-center gap-3">
                <File className="h-8 w-8 text-muted-foreground" />
                <div className="text-left">
                  <p className="text-sm font-semibold text-foreground">{file.name}</p>
                  <p className="text-xs text-muted-foreground">{formatFileSize(file.size)}</p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeFile();
                  }}
                  className="ml-2 p-1 rounded-full hover:bg-muted"
                >
                  <X className="h-4 w-4 text-muted-foreground" />
                </button>
              </div>
            ) : (
              <>
                <Upload className="h-10 w-10 text-muted-foreground mx-auto mb-3" />
                <p className="text-sm text-muted-foreground">
                  {isDragActive ? 'Drop the file here' : 'Drag & drop a file here, or click to select'}
                </p>
                <p className="text-xs text-zinc-600 mt-1">Max file size: 50MB</p>
              </>
            )}
          </div>

          {/* File Type - only show if there are types to choose from */}
          {fileTypes.length > 0 && (
            <div>
              <label className="block text-sm font-semibold text-zinc-300 mb-1">
                File Type
              </label>
              {!showNewTypeInput ? (
                <div className="flex gap-2">
                  <Select
                    placeholder="Select type..."
                    options={fileTypes.map((type) => ({
                      value: type._id,
                      label: type.label,
                    }))}
                    value={fileTypeId}
                    onChange={(e) => setFileTypeId(e.target.value)}
                    className="flex-1"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={() => setShowNewTypeInput(true)}
                    className="px-3"
                    title="Create new file type"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              ) : (
                <div className="space-y-2">
                  <div className="flex gap-2">
                    <Input
                      placeholder="e.g., Contract, Report, Image..."
                      value={newTypeName}
                      onChange={(e) => setNewTypeName(e.target.value)}
                      className="flex-1"
                      autoFocus
                    />
                    <Button
                      type="button"
                      size="sm"
                      onClick={handleCreateFileType}
                      isLoading={createFileTypeMutation.isPending}
                      disabled={!newTypeName.trim()}
                    >
                      Create
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setShowNewTypeInput(false);
                        setNewTypeName('');
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              )}
            </div>
          )}

          <Input
            label="Name"
            placeholder="File name"
            value={name}
            onChange={(e) => setName(e.target.value)}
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
              isLoading={uploadMutation.isPending || createFileTypeMutation.isPending}
              disabled={!file}
            >
              Upload
            </Button>
          </div>
        </form>
      </ModalBody>
    </Modal>
  );
}
