import { useState, useRef } from 'react';
import { Button } from '../ui/Button';
import { Input } from '../ui/Form';
import { ConfirmDialog } from '../ui/ConfirmDialog';
import { TemplateEditorModal } from './TemplateEditorModal';
import { SendTemplateModal } from './SendTemplateModal';
import {
  useDocuSealTemplates,
  useCreateDocuSealTemplate,
  useDeleteDocuSealTemplate,
  useSyncDocuSealTemplate,
} from '../../services/files.api';
import { toast } from '../../stores/notificationStore';
import { formatRelativeTime } from '../../lib/utils';
import type { DocuSealTemplate } from '@standard/shared';
import { ArrowSquareOut, ArrowsClockwise, PencilLine, FilePdf, FileText, PaperPlaneTilt, Plus, Trash, Upload, Users, X } from '@phosphor-icons/react';

interface TemplatesSectionProps {
  onClose: () => void;
}

export function TemplatesSection({ onClose }: TemplatesSectionProps) {
  const [isCreating, setIsCreating] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [templateToDelete, setTemplateToDelete] = useState<DocuSealTemplate | null>(null);
  const [templateToEdit, setTemplateToEdit] = useState<DocuSealTemplate | null>(null);
  const [templateToSend, setTemplateToSend] = useState<DocuSealTemplate | null>(null);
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
      <div className="space-y-6">
        {/* Header */}
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-lg font-semibold text-foreground">E-Signature Templates</h2>
            <p className="text-sm text-muted-foreground mt-1">
              Manage your e-signature templates. Upload PDFs and configure signature fields.
            </p>
          </div>
          <div className="flex items-center gap-2">
            {!isCreating && (
              <Button
                size="sm"
                onClick={() => setIsCreating(true)}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                New Template
              </Button>
            )}
            <Button size="sm" variant="secondary" onClick={onClose}>
              <X className="h-4 w-4" />
            </Button>
          </div>
        </div>

        {/* Create New Template */}
        {isCreating && (
          <div className="p-4 bg-blue-50 border border-blue-200 rounded-lg space-y-4">
            <h3 className="text-sm font-medium text-blue-800">Create New Template</h3>
            <p className="text-xs text-primary-500">
              Upload a PDF document. After creation, you can configure signature fields.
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
                  <span className="text-sm text-foreground/80">{selectedFile.name}</span>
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

        {/* Templates SquaresFour */}
        {isLoading ? (
          <div className="flex items-center justify-center py-12">
            <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary-600"></div>
          </div>
        ) : templates.length === 0 ? (
          <div className="text-center py-12 bg-muted/50 rounded-lg">
            <FilePdf className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <p className="text-foreground/80 mb-2">No templates yet</p>
            <p className="text-sm text-muted-foreground">
              Create a template to start sending documents for e-signature.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {templates.map((template) => (
              <div
                key={template._id}
                className="p-4 bg-white border border-border rounded-lg hover:border-primary-300 hover:shadow-md transition-all group"
              >
                {/* Card Header */}
                <div className="flex items-start justify-between mb-3">
                  <div className="p-2 bg-primary-50 rounded-lg">
                    <FilePdf className="h-6 w-6 text-primary-600" />
                  </div>
                  <div className="flex items-center gap-1">
                    {/* PaperPlaneTilt button - always visible */}
                    <button
                      onClick={() => setTemplateToSend(template)}
                      className="p-1.5 bg-primary-600 text-foreground hover:bg-primary-700 rounded-md transition-colors"
                      title="Send for signature"
                    >
                      <PaperPlaneTilt className="h-4 w-4" />
                    </button>
                    {/* Other actions - visible on hover */}
                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={() => setTemplateToEdit(template)}
                        className="p-1.5 text-primary-600 hover:bg-primary-50 rounded-md transition-colors"
                        title="Edit signature fields"
                      >
                        <PencilLine className="h-4 w-4" />
                      </button>
                      <button
                        onClick={() => handleSyncTemplate(template._id)}
                        className="p-1.5 text-muted-foreground hover:bg-muted rounded-md transition-colors"
                        title="Sync from DocuSeal"
                        disabled={syncMutation.isPending}
                      >
                        <ArrowsClockwise className={`h-4 w-4 ${syncMutation.isPending ? 'animate-spin' : ''}`} />
                      </button>
                      {template.previewUrl && (
                        <button
                          onClick={() => window.open(template.previewUrl, '_blank')}
                          className="p-1.5 text-muted-foreground hover:bg-muted rounded-md transition-colors"
                          title="View in DocuSeal"
                        >
                          <ArrowSquareOut className="h-4 w-4" />
                        </button>
                      )}
                      <button
                        onClick={() => setTemplateToDelete(template)}
                        className="p-1.5 text-red-600 hover:bg-red-50 rounded-md transition-colors"
                        title="Delete template"
                      >
                        <Trash className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                </div>

                {/* Card Content */}
                <h4 className="font-medium text-foreground mb-1 truncate" title={template.name}>
                  {template.name}
                </h4>
                {template.description && (
                  <p className="text-sm text-muted-foreground mb-3 line-clamp-2">{template.description}</p>
                )}

                {/* Stats */}
                <div className="flex items-center gap-4 text-xs text-muted-foreground mb-3">
                  <span className="flex items-center gap-1">
                    <Users className="h-3 w-3" />
                    {template.roles?.length || 0} role{template.roles?.length !== 1 ? 's' : ''}
                  </span>
                  <span className="flex items-center gap-1">
                    <FileText className="h-3 w-3" />
                    {template.fields?.length || 0} field{template.fields?.length !== 1 ? 's' : ''}
                  </span>
                </div>

                {/* Roles */}
                {template.roles && template.roles.length > 0 && (
                  <div className="flex flex-wrap gap-1 mb-3">
                    {template.roles.map((role) => (
                      <span
                        key={role}
                        className="px-2 py-0.5 bg-muted text-foreground rounded text-xs"
                      >
                        {role}
                      </span>
                    ))}
                  </div>
                )}

                {/* Footer */}
                <div className="pt-3 border-t border-border text-xs text-muted-foreground">
                  Created {formatRelativeTime(template.createdAt)}
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Info Tip */}
        <div className="p-3 bg-muted/50 rounded-lg text-xs text-foreground/80">
          <p>
            <strong>Tip:</strong> Click the edit button on any template to configure signature fields,
            text fields, and other form elements directly in the editor.
          </p>
        </div>
      </div>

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

      {/* PaperPlaneTilt Template Modal */}
      {templateToSend && (
        <SendTemplateModal
          isOpen={!!templateToSend}
          onClose={() => setTemplateToSend(null)}
          template={templateToSend}
        />
      )}
    </>
  );
}
