import { useState, useCallback } from 'react';
import { useDropzone } from 'react-dropzone';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal, ModalHeader, ModalTitle, ModalBody } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, Select, TextArea } from '../ui/Form';
import { useUploadDocument, useDocumentTypes, useCreateDocumentType } from '../../services/documents.api';
import { useContacts } from '../../services/contacts.api';
import { toast } from '../../stores/notificationStore';
import { cn, formatFileSize } from '../../lib/utils';
import { Eye, EyeSlash, File, Plus, Upload, X } from '@phosphor-icons/react';

interface UploadDocumentModalProps {
  isOpen: boolean;
  onClose: () => void;
  contactId?: string;
}

const uploadSchema = z.object({
  documentTypeId: z.string().min(1, 'Document type is required'),
  name: z.string().optional(),
  description: z.string().optional(),
  contactId: z.string().optional(),
  visibility: z.enum(['internal', 'portal_visible']).optional(),
});

type UploadFormData = z.infer<typeof uploadSchema>;

export function UploadDocumentModal({ isOpen, onClose, contactId }: UploadDocumentModalProps) {
  const [file, setFile] = useState<File | null>(null);
  const [showNewTypeInput, setShowNewTypeInput] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const uploadMutation = useUploadDocument();
  const { data: documentTypes = [] } = useDocumentTypes();
  const { data: contactsData } = useContacts({});
  const createDocumentTypeMutation = useCreateDocumentType();

  const {
    register,
    handleSubmit,
    reset,
    setValue,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<UploadFormData>({
    resolver: zodResolver(uploadSchema),
    defaultValues: {
      documentTypeId: '',
      name: '',
      description: '',
      contactId: contactId || '',
      visibility: 'internal',
    },
  });

  const onDrop = useCallback((acceptedFiles: File[]) => {
    if (acceptedFiles.length > 0) {
      setFile(acceptedFiles[0]);
    }
  }, []);

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    onDrop,
    maxFiles: 1,
    maxSize: 10 * 1024 * 1024, // 10MB
  });

  const onSubmit = async (data: UploadFormData) => {
    if (!file) {
      toast.error('Please select a file to upload');
      return;
    }

    try {
      await uploadMutation.mutateAsync({
        file,
        documentTypeId: data.documentTypeId,
        name: data.name || file.name,
        description: data.description,
        contactId: data.contactId || undefined,
        visibility: data.visibility,
      });
      toast.success('Document uploaded successfully');
      handleClose();
    } catch (error) {
      toast.error('Failed to upload document');
    }
  };

  const handleClose = () => {
    reset();
    setFile(null);
    setShowNewTypeInput(false);
    setNewTypeName('');
    onClose();
  };

  const handleCreateDocumentType = async () => {
    if (!newTypeName.trim()) return;

    const name = newTypeName.trim().toLowerCase().replace(/\s+/g, '_');
    const label = newTypeName.trim();

    try {
      const newType = await createDocumentTypeMutation.mutateAsync({
        name,
        label,
        defaultVisibility: 'internal',
      });
      setValue('documentTypeId', newType._id);
      setShowNewTypeInput(false);
      setNewTypeName('');
      toast.success(`Document type "${label}" created`);
    } catch (error) {
      toast.error('Failed to create document type');
    }
  };

  const removeFile = () => {
    setFile(null);
  };

  const visibility = watch('visibility');

  const contactOptions = [
    { value: '', label: 'No contact' },
    ...(contactsData?.contacts || []).map((contact) => ({
      value: contact._id,
      label: `${contact.attributes.firstName} ${contact.attributes.lastName}`,
    })),
  ];

  return (
    <Modal isOpen={isOpen} onClose={handleClose} size="lg">
      <ModalHeader>
        <ModalTitle>Upload Document</ModalTitle>
      </ModalHeader>
      <ModalBody>
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {/* Dropzone */}
          <div
            {...getRootProps()}
            className={cn(
              'border-2 border-dashed rounded-lg p-6 text-center cursor-pointer transition-colors',
              isDragActive ? 'border-blue-500 bg-blue-500/10' : 'border-border hover:border-zinc-600',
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
                <p className="text-xs text-zinc-600 mt-1">Max file size: 10MB</p>
              </>
            )}
          </div>

          {/* Document Type with inline creation */}
          <div>
            <label className="block text-sm font-semibold text-zinc-300 mb-1">
              Document Type <span className="text-red-500">*</span>
            </label>
            {!showNewTypeInput ? (
              <div className="flex gap-2">
                <Select
                  placeholder="Select type..."
                  options={documentTypes.map((type) => ({
                    value: type._id,
                    label: type.label,
                  }))}
                  error={errors.documentTypeId?.message}
                  className="flex-1"
                  {...register('documentTypeId')}
                />
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setShowNewTypeInput(true)}
                  className="px-3"
                  title="Create new document type"
                >
                  <Plus className="h-4 w-4" />
                </Button>
              </div>
            ) : (
              <div className="space-y-2">
                <div className="flex gap-2">
                  <Input
                    placeholder="e.g., Contract, Invoice, Report..."
                    value={newTypeName}
                    onChange={(e) => setNewTypeName(e.target.value)}
                    className="flex-1"
                    autoFocus
                  />
                  <Button
                    type="button"
                    size="sm"
                    onClick={handleCreateDocumentType}
                    isLoading={createDocumentTypeMutation.isPending}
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
                <p className="text-xs text-muted-foreground">
                  Type a name and press Create to add a new document type
                </p>
              </div>
            )}
          </div>

          <Input
            label="Name"
            placeholder="Document name (optional, defaults to file name)"
            {...register('name')}
          />

          <TextArea
            label="Description"
            placeholder="Document description"
            rows={2}
            {...register('description')}
          />

          {/* Portal Visibility Toggle */}
          <div className="flex items-center justify-between p-3 bg-background rounded-lg border border-border">
            <div className="flex items-center gap-3">
              {visibility === 'portal_visible' ? (
                <Eye className="h-5 w-5 text-green-500" />
              ) : (
                <EyeSlash className="h-5 w-5 text-muted-foreground" />
              )}
              <div>
                <p className="text-sm font-medium text-foreground">Client Portal Visibility</p>
                <p className="text-xs text-muted-foreground">
                  {visibility === 'portal_visible'
                    ? 'This document will be visible in the client portal'
                    : 'This document is hidden from the client portal'}
                </p>
              </div>
            </div>
            <label className="relative inline-flex items-center cursor-pointer">
              <input
                type="checkbox"
                className="sr-only peer"
                checked={visibility === 'portal_visible'}
                onChange={(e) => setValue('visibility', e.target.checked ? 'portal_visible' : 'internal')}
              />
              <div className="w-11 h-6 bg-zinc-700 peer-focus:outline-none peer-focus:ring-4 peer-focus:ring-blue-800 rounded-full peer peer-checked:after:translate-x-full rtl:peer-checked:after:-translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:start-[2px] after:bg-white after:border-zinc-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-green-600"></div>
            </label>
          </div>

          {!contactId && (
            <Select
              label="Link to Contact"
              options={contactOptions}
              {...register('contactId')}
            />
          )}

          <div className="flex justify-end gap-3 pt-4 border-t border-border">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              type="submit"
              isLoading={isSubmitting || uploadMutation.isPending}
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
