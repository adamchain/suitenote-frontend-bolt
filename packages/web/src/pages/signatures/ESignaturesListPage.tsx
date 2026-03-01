import { useState, useRef } from 'react';
import {
  useDocuSealTemplates,
  useDocuSealSubmissions,
  useCreateDocuSealTemplate,
  useDeleteDocuSealTemplate,
  useSyncDocuSealTemplate,
  useSyncDocuSealSubmission,
  useSubmissionDocuments,
} from '../../services/files.api';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Input } from '../../components/ui/Form';
import { Modal } from '../../components/ui/Modal';
import { SendTemplateModal } from '../../components/files/SendTemplateModal';
import { TemplateEditorModal } from '../../components/files/TemplateEditorModal';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderTabs, PageHeaderTab, PageHeaderAction } from '../../components/page-sections';
import { cn, formatRelativeTime } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import type { DocuSealTemplate, DocuSealSubmission } from '@standard/shared';
import {
  ArrowSquareOut,
  ArrowsClockwise,
  Certificate,
  CheckCircle,
  Clock,
  Cloud,
  Download,
  Eye,
  FilePdf,
  FileText,
  GithubLogo,
  Globe,
  Info,
  Lock,
  PaperPlaneTilt,
  PencilLine,
  Plus,
  Scales,
  SealCheck,
  Shield,
  ShieldCheck,
  Trash,
  Upload,
  User,
  Users,
  WarningCircle,
} from '@phosphor-icons/react';

type TabType = 'templates' | 'submissions';
type StatusFilter = 'all' | 'pending' | 'awaiting' | 'completed' | 'expired';

// ============================================================================
// DOCUSEAL INFO MODAL
// ============================================================================

function DocuSealInfoModal({ isOpen, onClose }: { isOpen: boolean; onClose: () => void }) {
  return (
    <Modal isOpen={isOpen} onClose={onClose} title="About Our E-Signature System" size="lg">
      <div className="space-y-6">
        {/* Hero Section */}
        <div className="text-center pb-4 border-b border-border">
          <img src="/docuseal-logo.png" alt="DocuSeal" className="h-12 w-12 mx-auto mb-4" />
          <h3 className="text-lg font-semibold text-foreground mb-2">Powered by DocuSeal</h3>
          <p className="text-sm text-muted-foreground max-w-md mx-auto">
            The #1 open source document signing solution trusted by 140,000+ businesses and individuals worldwide.
          </p>
        </div>

        {/* Social Proof */}
        <div className="bg-gradient-to-r from-primary/5 to-primary/10 rounded-xl p-4 border border-primary/20">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-2xl font-bold text-foreground">140,000+</p>
              <p className="text-sm text-muted-foreground">Businesses & individuals trust DocuSeal</p>
            </div>
            <div className="flex items-center gap-2 text-muted-foreground">
              <GithubLogo className="h-5 w-5" weight="fill" />
              <span className="text-sm font-medium">11k+ stars</span>
            </div>
          </div>
        </div>

        {/* Trust Indicators */}
        <div className="grid grid-cols-2 gap-4">
          <div className="bg-card rounded-xl p-4 border border-border">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 bg-green-500/10 rounded-lg flex items-center justify-center">
                <ShieldCheck className="h-5 w-5 text-green-500" weight="fill" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Legally Binding</p>
                <p className="text-xs text-muted-foreground">eSign compliant</p>
              </div>
            </div>
          </div>

          <div className="bg-card rounded-xl p-4 border border-border">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 bg-blue-500/10 rounded-lg flex items-center justify-center">
                <Globe className="h-5 w-5 text-blue-500" weight="fill" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">GDPR Compliant</p>
                <p className="text-xs text-muted-foreground">EU cloud available</p>
              </div>
            </div>
          </div>

          <div className="bg-card rounded-xl p-4 border border-border">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 bg-purple-500/10 rounded-lg flex items-center justify-center">
                <Certificate className="h-5 w-5 text-purple-500" weight="fill" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">QES Support</p>
                <p className="text-xs text-muted-foreground">Qualified Electronic Signature</p>
              </div>
            </div>
          </div>

          <div className="bg-card rounded-xl p-4 border border-border">
            <div className="flex items-center gap-3 mb-2">
              <div className="h-10 w-10 bg-amber-500/10 rounded-lg flex items-center justify-center">
                <Lock className="h-5 w-5 text-amber-500" weight="fill" />
              </div>
              <div>
                <p className="text-sm font-medium text-foreground">Enterprise Security</p>
                <p className="text-xs text-muted-foreground">Bank-level encryption</p>
              </div>
            </div>
          </div>
        </div>

        {/* Features List */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium text-foreground">Key Features</h4>
          <div className="grid grid-cols-1 gap-2">
            {[
              { icon: FileText, text: 'Supports PDF, DOCX, XLSX, and image formats' },
              { icon: Users, text: 'Multi-signer workflows with role-based signing' },
              { icon: Shield, text: 'Complete audit trail for every document' },
              { icon: Scales, text: 'Knowledge-based authentication available' },
              { icon: Cloud, text: 'Secure cloud storage with automatic backups' },
            ].map((feature, index) => (
              <div key={index} className="flex items-center gap-3 py-2">
                <feature.icon className="h-4 w-4 text-primary flex-shrink-0" />
                <span className="text-sm text-foreground">{feature.text}</span>
              </div>
            ))}
          </div>
        </div>

        {/* CTA */}
        <div className="flex items-center justify-between pt-4 border-t border-border">
          <p className="text-xs text-muted-foreground">
            Learn more about DocuSeal's security and compliance
          </p>
          <Button
            size="sm"
            variant="outline"
            onClick={() => window.open('https://www.docuseal.com', '_blank')}
            rightIcon={<ArrowSquareOut className="h-4 w-4" />}
          >
            Visit DocuSeal
          </Button>
        </div>
      </div>
    </Modal>
  );
}

// ============================================================================
// STATUS BADGES
// ============================================================================

function SubmissionStatusBadge({ status }: { status: string }) {
  const config = {
    pending: { label: 'Pending', className: 'bg-yellow-500/10 text-yellow-500 border-yellow-500/20', icon: Clock },
    awaiting: { label: 'Awaiting', className: 'bg-primary/10 text-primary border-primary/20', icon: PaperPlaneTilt },
    completed: { label: 'Completed', className: 'bg-green-500/10 text-green-500 border-green-500/20', icon: CheckCircle },
    expired: { label: 'Expired', className: 'bg-zinc-500/10 text-muted-foreground border-zinc-500/20', icon: WarningCircle },
  };

  const conf = config[status as keyof typeof config] || config.pending;
  const Icon = conf.icon;

  return (
    <span className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${conf.className}`}>
      <Icon className="h-3.5 w-3.5" weight="fill" />
      {conf.label}
    </span>
  );
}

// ============================================================================
// VIEW DOCUMENTS MODAL
// ============================================================================

function ViewDocumentsModal({ submission, onClose }: { submission: DocuSealSubmission; onClose: () => void }) {
  const { data, isLoading, refetch } = useSubmissionDocuments(submission._id);

  return (
    <Modal isOpen={true} onClose={onClose} title="Signed Documents" size="md">
      <div className="space-y-4">
        {/* Submission Info */}
        <div className="p-4 bg-gradient-to-r from-green-500/5 to-green-500/10 rounded-xl border border-green-500/20">
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 bg-green-500/20 rounded-lg flex items-center justify-center">
              <CheckCircle className="h-5 w-5 text-green-500" weight="fill" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">{submission.templateName}</p>
              <p className="text-xs text-muted-foreground">
                Completed {submission.completedAt ? formatRelativeTime(submission.completedAt) : 'N/A'}
              </p>
            </div>
          </div>
        </div>

        {/* Signers */}
        <div>
          <h4 className="text-sm font-medium text-foreground mb-3">Signers</h4>
          <div className="space-y-2">
            {submission.submitters.map((submitter, index) => (
              <div key={index} className="flex items-center justify-between p-3 bg-card rounded-lg border border-border">
                <div className="flex items-center gap-3">
                  <div className="h-8 w-8 bg-primary/10 rounded-full flex items-center justify-center">
                    <User className="h-4 w-4 text-primary" />
                  </div>
                  <div>
                    <span className="text-sm text-foreground">{submitter.name || submitter.email}</span>
                    <span className="text-xs text-muted-foreground ml-2">({submitter.role})</span>
                  </div>
                </div>
                {submitter.status === 'completed' && (
                  <div className="flex items-center gap-1.5 text-green-500">
                    <CheckCircle className="h-4 w-4" weight="fill" />
                    <span className="text-xs font-medium">Signed</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Documents */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <h4 className="text-sm font-medium text-foreground">Documents</h4>
            <Button size="sm" variant="ghost" onClick={() => refetch()} isLoading={isLoading}>
              <ArrowsClockwise className="h-4 w-4" />
            </Button>
          </div>

          {isLoading ? (
            <div className="flex items-center justify-center py-8">
              <div className="animate-spin rounded-full h-6 w-6 border-2 border-border border-t-primary" />
            </div>
          ) : data?.documentUrls && data.documentUrls.length > 0 ? (
            <div className="space-y-2">
              {data.documentUrls.map((url, index) => (
                <div
                  key={index}
                  className="flex items-center justify-between p-3 bg-card rounded-lg border border-border hover:border-primary/50 transition-colors"
                >
                  <div className="flex items-center gap-3">
                    <div className="h-10 w-10 bg-red-500/10 rounded-lg flex items-center justify-center">
                      <FilePdf className="h-5 w-5 text-red-500" weight="fill" />
                    </div>
                    <span className="text-sm text-foreground">
                      Signed Document {data.documentUrls.length > 1 ? index + 1 : ''}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <a
                      href={url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-2 px-3 py-1.5 bg-primary text-primary-foreground text-sm font-medium rounded-lg hover:bg-primary/90 transition-colors"
                    >
                      <Eye className="h-4 w-4" />
                      View
                    </a>
                    <a
                      href={url}
                      download
                      className="inline-flex items-center gap-2 px-3 py-1.5 bg-muted text-foreground text-sm font-medium rounded-lg hover:bg-accent transition-colors"
                    >
                      <Download className="h-4 w-4" />
                      Download
                    </a>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-muted-foreground">
              <FileText className="h-8 w-8 mx-auto mb-2 opacity-50" />
              <p className="text-sm">No documents available yet. Try refreshing.</p>
            </div>
          )}
        </div>

        {/* Audit Log */}
        {submission.auditLogUrl && (
          <div className="pt-4 border-t border-border">
            <a
              href={submission.auditLogUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 text-sm text-primary hover:underline"
            >
              <Shield className="h-4 w-4" />
              View Audit Log
              <ArrowSquareOut className="h-3 w-3" />
            </a>
          </div>
        )}
      </div>
    </Modal>
  );
}

// ============================================================================
// TEMPLATES TAB CONTENT
// ============================================================================

function TemplatesTabContent({ onShowInfo }: { onShowInfo: () => void }) {
  const [isCreating, setIsCreating] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');
  const [selectedFile, setSelectedFile] = useState<globalThis.File | null>(null);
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
      await createMutation.mutateAsync({ file: selectedFile, name: newTemplateName });
      toast.success('Template created successfully');
      setIsCreating(false);
      setNewTemplateName('');
      setSelectedFile(null);
      if (fileInputRef.current) fileInputRef.current.value = '';
    } catch {
      toast.error('Failed to create template');
    }
  };

  const handleSyncTemplate = async (templateId: string) => {
    try {
      await syncMutation.mutateAsync(templateId);
      toast.success('Template synced');
    } catch {
      toast.error('Failed to sync template');
    }
  };

  const handleDeleteTemplate = async () => {
    if (!templateToDelete) return;
    try {
      await deleteMutation.mutateAsync(templateToDelete._id);
      toast.success('Template deleted');
      setTemplateToDelete(null);
    } catch {
      toast.error('Failed to delete template');
    }
  };

  return (
    <div className="space-y-6">
      {/* Info Banner */}
      <div className="bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 rounded-xl p-4 border border-primary/20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <div className="h-12 w-12 bg-primary/20 rounded-xl flex items-center justify-center">
              <SealCheck className="h-6 w-6 text-primary" weight="fill" />
            </div>
            <div>
              <p className="text-sm font-medium text-foreground">Secure E-Signatures powered by DocuSeal</p>
              <p className="text-xs text-muted-foreground">Legally binding, GDPR compliant, trusted by 140,000+ users</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={onShowInfo} leftIcon={<Info className="h-4 w-4" />}>
            Learn More
          </Button>
        </div>
      </div>

      {/* Toolbar */}
      <div className="flex items-center justify-between">
        <p className="text-sm text-muted-foreground">
          Create reusable templates for documents that need signatures.
        </p>
        {!isCreating && (
          <Button size="sm" onClick={() => setIsCreating(true)} leftIcon={<Plus className="h-4 w-4" />}>
            New Template
          </Button>
        )}
      </div>

      {/* Create New Template Form */}
      {isCreating && (
        <div className="bg-card rounded-xl border border-border p-5 space-y-4">
          <div className="flex items-center gap-3 pb-4 border-b border-border">
            <div className="h-10 w-10 bg-primary/10 rounded-lg flex items-center justify-center">
              <FilePdf className="h-5 w-5 text-primary" />
            </div>
            <div>
              <h3 className="text-sm font-semibold text-foreground">Create New Template</h3>
              <p className="text-xs text-muted-foreground">Upload a PDF to configure signature fields</p>
            </div>
          </div>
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
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              leftIcon={<Upload className="h-4 w-4" />}
            >
              Select PDF
            </Button>
            {selectedFile && (
              <div className="flex items-center gap-2 px-3 py-1.5 bg-muted rounded-lg">
                <FilePdf className="h-4 w-4 text-red-500" />
                <span className="text-sm text-foreground">{selectedFile.name}</span>
              </div>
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
              variant="outline"
              onClick={() => {
                setIsCreating(false);
                setNewTemplateName('');
                setSelectedFile(null);
                if (fileInputRef.current) fileInputRef.current.value = '';
              }}
            >
              Cancel
            </Button>
          </div>
        </div>
      )}

      {/* Templates Grid */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-primary" />
        </div>
      ) : templates.length === 0 ? (
        <div className="bg-card rounded-xl border border-border">
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <div className="h-16 w-16 bg-primary/10 rounded-2xl flex items-center justify-center mb-4">
              <FilePdf className="h-8 w-8 text-primary" />
            </div>
            <p className="text-base font-medium text-foreground mb-1">No templates yet</p>
            <p className="text-sm text-muted-foreground mb-6 max-w-sm text-center">
              Create a template to start sending documents for legally binding e-signatures
            </p>
            <Button size="sm" onClick={() => setIsCreating(true)} leftIcon={<Plus className="h-4 w-4" />}>
              New Template
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {templates.map((template) => (
            <div
              key={template._id}
              className="bg-card rounded-xl border border-border hover:border-primary/50 transition-all group overflow-hidden"
            >
              {/* Card Header */}
              <div className="p-4 pb-3">
                <div className="flex items-start justify-between mb-3">
                  <div className="h-12 w-12 bg-gradient-to-br from-red-500/20 to-red-500/10 rounded-xl flex items-center justify-center">
                    <FilePdf className="h-6 w-6 text-red-500" weight="fill" />
                  </div>
                  <div className="flex items-center gap-0.5">
                    <button
                      onClick={() => setTemplateToEdit(template)}
                      className="p-2 text-muted-foreground hover:text-primary hover:bg-primary/10 rounded-lg transition-colors"
                      title="Edit signature fields"
                    >
                      <PencilLine className="h-4 w-4" />
                    </button>
                    <button
                      onClick={() => handleSyncTemplate(template._id)}
                      className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors"
                      title="Sync from DocuSeal"
                      disabled={syncMutation.isPending}
                    >
                      <ArrowsClockwise className={cn('h-4 w-4', syncMutation.isPending && 'animate-spin')} />
                    </button>
                    {template.previewUrl && (
                      <button
                        onClick={() => window.open(template.previewUrl, '_blank')}
                        className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors"
                        title="View in DocuSeal"
                      >
                        <ArrowSquareOut className="h-4 w-4" />
                      </button>
                    )}
                    <button
                      onClick={() => setTemplateToDelete(template)}
                      className="p-2 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                      title="Delete template"
                    >
                      <Trash className="h-4 w-4" />
                    </button>
                  </div>
                </div>

                <h4 className="text-sm font-semibold text-foreground truncate mb-1">{template.name}</h4>
                {template.description && (
                  <p className="text-xs text-muted-foreground line-clamp-2 mb-3">{template.description}</p>
                )}

                {/* Stats */}
                <div className="flex items-center gap-3 text-xs text-muted-foreground">
                  <span className="flex items-center gap-1.5 px-2 py-1 bg-muted rounded-md">
                    <Users className="h-3.5 w-3.5" />
                    {template.roles?.length || 0} role{template.roles?.length !== 1 ? 's' : ''}
                  </span>
                  <span className="flex items-center gap-1.5 px-2 py-1 bg-muted rounded-md">
                    <FileText className="h-3.5 w-3.5" />
                    {template.fields?.length || 0} field{template.fields?.length !== 1 ? 's' : ''}
                  </span>
                </div>
              </div>

              {/* Roles */}
              {template.roles && template.roles.length > 0 && (
                <div className="px-4 pb-3">
                  <div className="flex flex-wrap gap-1.5">
                    {template.roles.map((role) => (
                      <span
                        key={role}
                        className="inline-flex items-center gap-1 px-2 py-0.5 bg-primary/10 text-primary rounded-md text-xs"
                      >
                        <User className="h-3 w-3" />
                        {role}
                      </span>
                    ))}
                  </div>
                </div>
              )}

              {/* Card Footer */}
              <div className="px-4 py-3 bg-background border-t border-border flex items-center justify-between">
                <span className="text-xs text-muted-foreground">
                  Created {formatRelativeTime(template.createdAt)}
                </span>
                <Button
                  size="sm"
                  onClick={() => setTemplateToSend(template)}
                  leftIcon={<PaperPlaneTilt className="h-4 w-4" />}
                >
                  Send
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}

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
          onSave={() => {}}
        />
      )}

      {/* Send Template Modal */}
      {templateToSend && (
        <SendTemplateModal
          isOpen={!!templateToSend}
          onClose={() => setTemplateToSend(null)}
          template={templateToSend}
        />
      )}
    </div>
  );
}

// ============================================================================
// SUBMISSIONS TAB CONTENT
// ============================================================================

function SubmissionsTabContent({ onShowInfo }: { onShowInfo: () => void }) {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [selectedSubmission, setSelectedSubmission] = useState<DocuSealSubmission | null>(null);

  const { data: submissions = [], isLoading, refetch } = useDocuSealSubmissions(
    statusFilter !== 'all' ? { status: statusFilter } : undefined
  );
  const syncMutation = useSyncDocuSealSubmission();

  const handleSync = async (submissionId: string) => {
    try {
      await syncMutation.mutateAsync(submissionId);
      toast.success('Submission synced');
      refetch();
    } catch {
      toast.error('Failed to sync submission');
    }
  };

  const filterButtons: { value: StatusFilter; label: string; icon: typeof Clock }[] = [
    { value: 'all', label: 'All', icon: FileText },
    { value: 'awaiting', label: 'Awaiting', icon: PaperPlaneTilt },
    { value: 'completed', label: 'Completed', icon: CheckCircle },
    { value: 'expired', label: 'Expired', icon: WarningCircle },
  ];

  return (
    <div className="space-y-6">
      {/* Info Banner */}
      <div className="bg-gradient-to-r from-primary/5 via-primary/10 to-primary/5 rounded-xl p-4 border border-primary/20">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-4">
            <img src="/docuseal-logo.png" alt="DocuSeal" className="h-10 w-10" />
            <div>
              <p className="text-sm font-medium text-foreground">Complete audit trail for every signature</p>
              <p className="text-xs text-muted-foreground">Track status, view signed documents, and access audit logs</p>
            </div>
          </div>
          <Button size="sm" variant="outline" onClick={onShowInfo} leftIcon={<Info className="h-4 w-4" />}>
            Learn More
          </Button>
        </div>
      </div>

      {/* Filters */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 p-1 bg-card rounded-xl border border-border">
          {filterButtons.map((filter) => {
            const Icon = filter.icon;
            return (
              <button
                key={filter.value}
                onClick={() => setStatusFilter(filter.value)}
                className={cn(
                  'flex items-center gap-2 px-4 py-2 text-sm font-medium rounded-lg transition-all',
                  statusFilter === filter.value
                    ? 'bg-primary text-primary-foreground shadow-sm'
                    : 'text-muted-foreground hover:text-foreground hover:bg-accent'
                )}
              >
                <Icon className="h-4 w-4" />
                {filter.label}
              </button>
            );
          })}
        </div>
        <Button
          size="sm"
          variant="outline"
          onClick={() => refetch()}
          isLoading={isLoading}
          leftIcon={<ArrowsClockwise className="h-4 w-4" />}
        >
          Refresh
        </Button>
      </div>

      {/* Submissions List */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-8 w-8 border-2 border-border border-t-primary" />
        </div>
      ) : submissions.length === 0 ? (
        <div className="bg-card rounded-xl border border-border">
          <div className="flex flex-col items-center justify-center py-16 text-muted-foreground">
            <div className="h-16 w-16 bg-primary/10 rounded-2xl flex items-center justify-center mb-4">
              <PaperPlaneTilt className="h-8 w-8 text-primary" />
            </div>
            <p className="text-base font-medium text-foreground mb-1">No submissions found</p>
            <p className="text-sm text-muted-foreground max-w-sm text-center">
              {statusFilter !== 'all'
                ? `No ${statusFilter} submissions. Try a different filter.`
                : 'Send a template for signature to see submissions here.'}
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-3">
          {submissions.map((submission) => (
            <div
              key={submission._id}
              className="bg-card rounded-xl border border-border hover:border-primary/50 transition-all overflow-hidden"
            >
              <div className="p-4">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    {/* Header */}
                    <div className="flex items-center gap-3 mb-3">
                      <div className={cn(
                        "h-10 w-10 rounded-xl flex items-center justify-center",
                        submission.status === 'completed'
                          ? "bg-zinc-500/10"
                          : submission.status === 'awaiting'
                          ? "bg-primary/10"
                          : submission.status === 'expired'
                          ? "bg-zinc-500/10"
                          : "bg-yellow-500/10"
                      )}>
                        {submission.status === 'completed' ? (
                          <CheckCircle className="h-5 w-5 text-muted-foreground" weight="fill" />
                        ) : submission.status === 'awaiting' ? (
                          <PaperPlaneTilt className="h-5 w-5 text-primary" weight="fill" />
                        ) : submission.status === 'expired' ? (
                          <WarningCircle className="h-5 w-5 text-muted-foreground" weight="fill" />
                        ) : (
                          <Clock className="h-5 w-5 text-yellow-500" weight="fill" />
                        )}
                      </div>
                      <div>
                        <h4 className="text-sm font-medium text-foreground">{submission.templateName}</h4>
                        <div className="flex items-center gap-2 mt-0.5">
                          <SubmissionStatusBadge status={submission.status} />
                        </div>
                      </div>
                    </div>

                    {/* Signers */}
                    <div className="flex flex-wrap items-center gap-2 mb-3">
                      {submission.submitters.map((submitter, index) => (
                        <div
                          key={index}
                          className={cn(
                            "flex items-center gap-2 px-3 py-1.5 rounded-lg text-sm",
                            submitter.status === 'completed'
                              ? "bg-zinc-500/10 text-foreground"
                              : "bg-muted text-foreground"
                          )}
                        >
                          <User className="h-3.5 w-3.5" />
                          <span>{submitter.name || submitter.email}</span>
                          {submitter.status === 'completed' && (
                            <CheckCircle className="h-3.5 w-3.5 text-muted-foreground" weight="fill" />
                          )}
                        </div>
                      ))}
                    </div>

                    {/* Timestamps */}
                    <div className="flex items-center gap-4 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1.5">
                        <Clock className="h-3.5 w-3.5" />
                        Sent {formatRelativeTime(submission.createdAt)}
                      </span>
                      {submission.completedAt && (
                        <span className="flex items-center gap-1.5 text-muted-foreground">
                          <CheckCircle className="h-3.5 w-3.5" />
                          Completed {formatRelativeTime(submission.completedAt)}
                        </span>
                      )}
                      {submission.expireAt && submission.status !== 'completed' && (
                        <span className="flex items-center gap-1.5">
                          <WarningCircle className="h-3.5 w-3.5" />
                          Expires {formatRelativeTime(submission.expireAt)}
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 ml-4">
                    {submission.status === 'completed' && (
                      <Button
                        size="sm"
                        onClick={() => setSelectedSubmission(submission)}
                        leftIcon={<Eye className="h-4 w-4" />}
                      >
                        View Documents
                      </Button>
                    )}
                    <Button
                      size="sm"
                      variant="ghost"
                      onClick={() => handleSync(submission._id)}
                      isLoading={syncMutation.isPending}
                      title="Sync status"
                    >
                      <ArrowsClockwise className="h-4 w-4" />
                    </Button>
                  </div>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* View Documents Modal */}
      {selectedSubmission && (
        <ViewDocumentsModal
          submission={selectedSubmission}
          onClose={() => setSelectedSubmission(null)}
        />
      )}
    </div>
  );
}

// ============================================================================
// MAIN PAGE COMPONENT
// ============================================================================

export default function ESignaturesListPage() {
  const [activeTab, setActiveTab] = useState<TabType>('submissions');
  const [showInfoModal, setShowInfoModal] = useState(false);

  const tabs = [
    { id: 'submissions' as TabType, label: 'Submissions' },
    { id: 'templates' as TabType, label: 'Templates' },
  ];

  return (
    <ModulePage
      title="E-Signatures"
      tabs={
        <PageHeaderTabs>
          {tabs.map((tab) => (
            <PageHeaderTab
              key={tab.id}
              active={activeTab === tab.id}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </PageHeaderTab>
          ))}
        </PageHeaderTabs>
      }
      actions={
        <PageHeaderAction onClick={() => setShowInfoModal(true)} icon={Info} variant="outline">
          About
        </PageHeaderAction>
      }
      contentClassName="p-6"
    >
      {activeTab === 'templates' && <TemplatesTabContent onShowInfo={() => setShowInfoModal(true)} />}
      {activeTab === 'submissions' && <SubmissionsTabContent onShowInfo={() => setShowInfoModal(true)} />}

      <DocuSealInfoModal isOpen={showInfoModal} onClose={() => setShowInfoModal(false)} />
    </ModulePage>
  );
}
