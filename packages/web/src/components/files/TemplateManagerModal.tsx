import { useState, useRef } from 'react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input } from '../ui/Form';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { TemplateEditorModal } from './TemplateEditorModal';
import {
  useDocuSealTemplates,
  useCreateDocuSealTemplate,
  useDeleteDocuSealTemplate,
  useSyncDocuSealTemplate,
} from '../../services/files.api';
import { toast } from '../../stores/notificationStore';
import { formatRelativeTime } from '../../lib/utils';
import type { DocuSealTemplate } from '@standard/shared';
import { ArrowSquareOut, ArrowsClockwise, PencilLine, FilePdf, FileText, Plus, Trash, Upload, Users } from '@phosphor-icons/react';

interface TemplateManagerModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function TemplateManagerModal({ isOpen, onClose }: TemplateManagerModalProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [templateToDelete, setTemplateToDelete] = useState<DocuSealTemplate | null>(null);
  const [templateToEdit, setTemplateToEdit] = useState<DocuSealTemplate | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const { data: templates = [], isLoading } = useDocuSealTemplates();
  const createMutation = useCreateDocuSealTemplate();
  const deleteMutation = useDeleteDocuSealTemplate();
  const syncMutation = useSyncDocuSealTemplate();

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      if (file.type !== 'application/pdf') {
        toast.error('Only PDF files are allowed');
        return;
      }
      setSelectedFile(file);
      if (!newTemplateName) {
        setNewTemplateName(file.name.replace('.pdf', ''));
      }
    }
  };

  const handleCreateTemplate = async () => {
    if (!selectedFile) {
      toast.error('Please select a PDF file');
      return;
    }
    if (!newTemplateName.trim()) {
      toast.error('Please enter a template name');
      return;
    }

    try {
      await createMutation.mutateAsync({
        file: selectedFile,
        name: newTemplateName,
      });
      toast.success('Template created successfully');
      setIsCreating(false);
      setNewTemplateName('');
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    } catch (error) {
      toast.error('Failed to create template');
    }
  };

  const handleSyncTemplate = async (templateId: string) => {
    try {
      await syncMutation.mutateAsync(templateId);
      toast.success('Template synced');
    } catch (error) {
      toast.error('Failed to sync template');
    }
  };

  const handleDeleteTemplate = async () => {
    if (!templateToDelete) return;
    try {
      await deleteMutation.mutateAsync(templateToDelete._id);
      toast.success('Template deleted');
      setTemplateToDelete(null);
    } catch (error) {
      toast.error('Failed to delete template');
    }
  };

  return (
    <>
      <Modal isOpen={isOpen} onClose={onClose} title="E-Signature Templates" size="xl">
        <div className="space-y-6">
          {/* Header Actions */}
          <div className="flex items-center justify-between">
            <p className="text-sm text-gray-600">
              Manage your e-signature templates. Upload PDFs and configure signature fields.
            </p>
            {!isCreating && (
              <Button
                size="sm"
                onClick={() => setIsCreating(true)}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                New Template
              </Button>
            )}
          </div>

          {/* Create New Template */}
          {isCreating && (
            <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg space-y-4">
              <h3 className="text-sm font-medium text-blue-800">Create New Template</h3>
              <p className="text-xs text-primary-500">
                Upload a PDF document. After creation, you can configure signature fields in DocuSeal.
              </p>

              <div className="space-y-3">
                <Input
                  placeholder="Template name"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                />

                <div className="flex items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept=".pdf,application/pdf"
                    onChange={handleFileSelect}
                    className="hidden"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    onClick={() => fileInputRef.current?.click()}
                    leftIcon={<Upload className="h-4 w-4" />}
                  >
                    Select PDF
                  </Button>
                  {selectedFile && (
                    <span className="text-sm text-gray-600">
                      {selectedFile.name}
                    </span>
                  )}
                </div>

                <div className="flex gap-2 pt-2">
                  <Button
                    size="sm"
                    onClick={handleCreateTemplate}
                    isLoading={createMutation.isPending}
                    disabled={!selectedFile || !newTemplateName.trim()}
                  >
                    Create Template
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      setIsCreating(false);
                      setNewTemplateName('');
                      setSelectedFile(null);
                      if (fileInputRef.current) {
                        fileInputRef.current.value = '';
                      }
                    }}
                  >
                    Cancel
                  </Button>
                </div>
              </div>
            </div>
          )}

          {/* Templates List */}
          {isLoading ? (
            <div className="flex items-center justify-center py-12">
              <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
            </div>
          ) : templates.length === 0 ? (
            <div className="text-center py-12 bg-gray-50 rounded-lg">
              <FilePdf className="h-12 w-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600 mb-2">No templates yet</p>
              <p className="text-sm text-gray-500">
                Create a template to start sending documents for e-signature.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {templates.map((template) => (
                <div
                  key={template._id}
                  className="p-4 bg-white border border-gray-300 rounded-lg hover:border-gray-300 transition-colors"
                >
                  <div className="flex items-start justify-between">
                    <div className="flex items-start gap-3">
                      <div className="p-2 bg-primary-50 rounded-lg">
                        <FilePdf className="h-5 w-5 text-primary-600" />
                      </div>
                      <div>
                        <h4 className="font-medium text-gray-900">{template.name}</h4>
                        {template.description && (
                          <p className="text-sm text-gray-500 mt-0.5">{template.description}</p>
                        )}
                        <div className="flex items-center gap-4 mt-2 text-xs text-gray-500">
                          <span className="flex items-center gap-1">
                            <Users className="h-3 w-3" />
                            {template.roles?.length || 0} signer role
                            {template.roles?.length !== 1 ? 's' : ''}
                          </span>
                          <span className="flex items-center gap-1">
                            <FileText className="h-3 w-3" />
                            {template.fields?.length || 0} field
                            {template.fields?.length !== 1 ? 's' : ''}
                          </span>
                          <span>
                            Created {formatRelativeTime(template.createdAt)}
                          </span>
                        </div>
                        {template.roles && template.roles.length > 0 && (
                          <div className="flex flex-wrap gap-1 mt-2">
                            {template.roles.map((role) => (
                              <span
                                key={role}
                                className="px-2 py-0.5 bg-gray-100 text-gray-700 rounded text-xs"
                              >
                                {role}
                              </span>
                            ))}
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1">
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setTemplateToEdit(template)}
                        title="Edit signature fields"
                        className="text-primary-600 hover:text-primary-700 hover:bg-primary-50"
                      >
                        <PencilLine className="h-4 w-4" />
                      </Button>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => handleSyncTemplate(template._id)}
                        isLoading={syncMutation.isPending}
                        title="Sync from DocuSeal"
                      >
                        <ArrowsClockwise className="h-4 w-4" />
                      </Button>
                      {template.previewUrl && (
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => window.open(template.previewUrl, '_blank')}
                          title="View in DocuSeal"
                        >
                          <ArrowSquareOut className="h-4 w-4" />
                        </Button>
                      )}
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => setTemplateToDelete(template)}
                        className="text-red-600 hover:text-red-700 hover:bg-red-50"
                        title="Delete template"
                      >
                        <Trash className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}

          {/* Info */}
          <div className="p-3 bg-gray-50 rounded-lg text-xs text-gray-600">
            <p>
              <strong>Tip:</strong> After creating a template, visit{' '}
              <a
                href="https://docuseal.com"
                target="_blank"
                rel="noopener noreferrer"
                className="text-primary-600 hover:underline"
              >
                DocuSeal
              </a>{' '}
              to configure signature fields, text fields, and other form elements.
              Then sync the template to update the roles and fields here.
            </p>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!templateToDelete}
        onClose={() => setTemplateToDelete(null)}
        onConfirm={handleDeleteTemplate}
        title="Delete Template"
        message={`Are you sure you want to delete "${templateToDelete?.name}"? This will also remove it from DocuSeal.`}
        confirmText="Delete"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />

      {/* Template Editor Modal */}
      {templateToEdit && (
        <TemplateEditorModal
          isOpen={!!templateToEdit}
          onClose={() => setTemplateToEdit(null)}
          template={templateToEdit}
          onSave={() => {
            // Template will be synced automatically by the editor
          }}
        />
      )}
    </>
  );
}
