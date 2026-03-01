import { useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Form';
import { useSendForSignature, useCreateTemplateFromFile } from '../../services/files.api';
import { toast } from '../../stores/notificationStore';
import type { File, DocuSealTemplate } from '@standard/shared';
import { Briefcase, CalendarBlank, Envelope, FilePdf, ListNumbers, PaperPlaneTilt, Plus, Trash, User } from '@phosphor-icons/react';

interface SendForSignatureModalProps {
  isOpen: boolean;
  onClose: () => void;
  file: File;
  templates: DocuSealTemplate[];
}

const signerSchema = z.object({
  email: z.string().email('Valid email required'),
  name: z.string().optional(),
  phone: z.string().optional(),
  role: z.string().min(1, 'Role is required'),
});

const formSchema = z.object({
  templateId: z.string().min(1, 'Please select a template'),
  sendEmail: z.boolean(),
  order: z.enum(['preserved', 'random']),
  expireDays: z.number().min(1).max(365).nullable().optional(),
  signers: z.array(signerSchema).min(1, 'At least one signer is required'),
});

type FormData = z.infer<typeof formSchema>;

export function SendForSignatureModal({
  isOpen,
  onClose,
  file,
  templates,
}: SendForSignatureModalProps) {
  const [isCreatingTemplate, setIsCreatingTemplate] = useState(false);
  const [newTemplateName, setNewTemplateName] = useState('');

  const sendMutation = useSendForSignature();
  const createTemplateMutation = useCreateTemplateFromFile();

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      templateId: '',
      sendEmail: true,
      order: 'preserved',
      expireDays: null,
      signers: [{ email: '', name: '', phone: '', role: 'First Party' }],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'signers',
  });

  const selectedTemplateId = watch('templateId');
  const selectedTemplate = templates.find((t) => t._id === selectedTemplateId);

  // Update signers when template changes to match template roles
  const handleTemplateChange = (templateId: string) => {
    setValue('templateId', templateId);
    const template = templates.find((t) => t._id === templateId);
    if (template?.roles && template.roles.length > 0) {
      // Reset signers to match template roles
      const newSigners = template.roles.map((role) => ({
        email: '',
        name: '',
        phone: '',
        role,
      }));
      setValue('signers', newSigners);
    }
  };

  const handleCreateTemplate = async () => {
    if (!newTemplateName.trim()) {
      toast.error('Please enter a template name');
      return;
    }

    try {
      const template = await createTemplateMutation.mutateAsync({
        fileId: file._id,
        name: newTemplateName,
      });
      toast.success('Template created successfully');
      setValue('templateId', template._id);
      setIsCreatingTemplate(false);
      setNewTemplateName('');
    } catch (error) {
      toast.error('Failed to create template');
    }
  };

  const onSubmit = async (data: FormData) => {
    try {
      await sendMutation.mutateAsync({
        fileId: file._id,
        templateId: data.templateId,
        submitters: data.signers,
        sendEmail: data.sendEmail,
        order: data.order,
        expireDays: data.expireDays || undefined,
      });
      toast.success('Document sent for signature');
      onClose();
    } catch (error) {
      toast.error('Failed to send for signature');
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Send for E-Signature" size="lg">
      <form onSubmit={handleSubmit(onSubmit)} className="space-y-5">
        {/* File Info */}
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary/10 rounded-xl">
              <FilePdf className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-foreground truncate">{file.name}</p>
              <p className="text-sm text-muted-foreground truncate">{file.fileName}</p>
            </div>
          </div>
        </div>

        {/* Template Selection */}
        <div>
          <label className="text-sm font-medium text-foreground mb-2 block">
            Signature Template
          </label>
          {templates.length > 0 ? (
            <div className="space-y-3">
              <Select
                options={[
                  { value: '', label: 'Select a template...' },
                  ...templates.map((t) => ({ value: t._id, label: t.name })),
                ]}
                value={selectedTemplateId}
                onChange={(e) => handleTemplateChange(e.target.value)}
                error={errors.templateId?.message}
              />
              <button
                type="button"
                onClick={() => setIsCreatingTemplate(true)}
                className="text-sm text-primary hover:text-primary/80 flex items-center gap-1 transition-colors"
              >
                <Plus className="h-4 w-4" />
                Create new template from this file
              </button>
            </div>
          ) : (
            <div className="text-center py-8 bg-card rounded-xl border border-border">
              <div className="w-12 h-12 mx-auto mb-3 bg-muted rounded-full flex items-center justify-center">
                <FilePdf className="h-6 w-6 text-muted-foreground" />
              </div>
              <p className="text-muted-foreground mb-3">No templates available</p>
              <Button
                type="button"
                size="sm"
                onClick={() => setIsCreatingTemplate(true)}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Create Template
              </Button>
            </div>
          )}

          {/* Create Template Inline */}
          {isCreatingTemplate && (
            <div className="mt-4 p-4 bg-primary/5 rounded-xl border border-primary/20">
              <h4 className="text-sm font-medium text-foreground mb-2">
                Create Template from this PDF
              </h4>
              <p className="text-xs text-muted-foreground mb-3">
                After creation, you'll need to configure signature fields in DocuSeal.
              </p>
              <div className="flex gap-2">
                <Input
                  placeholder="Template name"
                  value={newTemplateName}
                  onChange={(e) => setNewTemplateName(e.target.value)}
                  className="flex-1"
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCreateTemplate}
                  isLoading={createTemplateMutation.isPending}
                >
                  Create
                </Button>
                <Button
                  type="button"
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setIsCreatingTemplate(false);
                    setNewTemplateName('');
                  }}
                >
                  Cancel
                </Button>
              </div>
            </div>
          )}
        </div>

        {/* Signers */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="text-sm font-medium text-foreground">Signers</label>
            {!selectedTemplate?.roles && (
              <button
                type="button"
                onClick={() => append({ email: '', name: '', phone: '', role: 'Signer' })}
                className="text-sm text-primary hover:text-primary/80 flex items-center gap-1 transition-colors"
              >
                <Plus className="h-4 w-4" />
                Add Signer
              </button>
            )}
          </div>

          <div className="space-y-3">
            {fields.map((field, index) => (
              <div key={field.id} className="p-4 bg-card rounded-xl border border-border space-y-3">
                <div className="flex items-center justify-between">
                  {selectedTemplate?.roles ? (
                    <span className="inline-flex items-center gap-2 px-2.5 py-1 bg-primary/10 text-primary rounded-lg text-sm font-medium">
                      <User className="h-3.5 w-3.5" />
                      {field.role}
                    </span>
                  ) : (
                    <span className="text-sm font-medium text-foreground">
                      Signer {index + 1}
                    </span>
                  )}
                  {!selectedTemplate?.roles && fields.length > 1 && (
                    <button
                      type="button"
                      onClick={() => remove(index)}
                      className="p-1.5 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 rounded-lg transition-colors"
                    >
                      <Trash className="h-4 w-4" />
                    </button>
                  )}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="relative">
                    <Envelope className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      {...register(`signers.${index}.email`)}
                      placeholder="Email address *"
                      className="pl-10"
                      error={errors.signers?.[index]?.email?.message}
                    />
                  </div>
                  <div className="relative">
                    <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                    <Input
                      {...register(`signers.${index}.name`)}
                      placeholder="Name (optional)"
                      className="pl-10"
                    />
                  </div>
                  {!selectedTemplate?.roles && (
                    <div className="relative sm:col-span-2">
                      <Briefcase className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                      <Input
                        {...register(`signers.${index}.role`)}
                        placeholder="Role (e.g., First Party)"
                        className="pl-10"
                        error={errors.signers?.[index]?.role?.message}
                      />
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
          {errors.signers?.message && (
            <p className="mt-2 text-sm text-red-500">{errors.signers.message}</p>
          )}
        </div>

        {/* Options */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-foreground mb-2">
              <ListNumbers className="h-4 w-4 text-muted-foreground" />
              Signing Order
            </label>
            <Select
              {...register('order')}
              options={[
                { value: 'preserved', label: 'Sequential (in order)' },
                { value: 'random', label: 'Parallel (any order)' },
              ]}
            />
          </div>
          <div>
            <label className="flex items-center gap-2 text-sm font-medium text-foreground mb-2">
              <CalendarBlank className="h-4 w-4 text-muted-foreground" />
              Expires In
            </label>
            <Select
              options={[
                { value: '', label: 'Never expires' },
                { value: '7', label: '7 days' },
                { value: '14', label: '14 days' },
                { value: '30', label: '30 days' },
                { value: '60', label: '60 days' },
                { value: '90', label: '90 days' },
              ]}
              defaultValue=""
              onChange={(e) => setValue('expireDays', e.target.value ? parseInt(e.target.value) : null)}
            />
          </div>
        </div>

        {/* Email notification toggle */}
        <label className="flex items-center gap-3 p-3 bg-card rounded-xl border border-border cursor-pointer hover:border-primary/50 transition-colors">
          <input
            type="checkbox"
            id="sendEmail"
            {...register('sendEmail')}
            className="h-4 w-4 text-primary focus:ring-primary/50 bg-muted border-border rounded"
          />
          <div className="flex items-center gap-2">
            <Envelope className="h-4 w-4 text-muted-foreground" />
            <span className="text-sm text-foreground">Send email notifications to signers</span>
          </div>
        </label>

        {/* Actions */}
        <div className="flex justify-end gap-3 pt-4 border-t border-border">
          <Button type="button" variant="secondary" onClick={onClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={isSubmitting || sendMutation.isPending}
            disabled={!selectedTemplateId}
            leftIcon={<PaperPlaneTilt className="h-4 w-4" />}
          >
            Send for Signature
          </Button>
        </div>
      </form>
    </Modal>
  );
}
