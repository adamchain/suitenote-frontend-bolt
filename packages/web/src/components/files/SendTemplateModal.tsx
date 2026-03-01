import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Form';
import { useCreateDocuSealSubmission } from '../../services/files.api';
import { toast } from '../../stores/notificationStore';
import type { DocuSealTemplate } from '@standard/shared';
import { Briefcase, CalendarBlank, Envelope, FilePdf, ListNumbers, PaperPlaneTilt, Plus, Trash, User } from '@phosphor-icons/react';

interface SendTemplateModalProps {
  isOpen: boolean;
  onClose: () => void;
  template: DocuSealTemplate;
}

const signerSchema = z.object({
  email: z.string().email('Valid email required'),
  name: z.string().optional(),
  phone: z.string().optional(),
  role: z.string().min(1, 'Role is required'),
});

const formSchema = z.object({
  sendEmail: z.boolean(),
  order: z.enum(['preserved', 'random']),
  expireDays: z.number().min(1).max(365).optional(),
  signers: z.array(signerSchema).min(1, 'At least one signer is required'),
});

type FormData = z.infer<typeof formSchema>;

export function SendTemplateModal({
  isOpen,
  onClose,
  template,
}: SendTemplateModalProps) {
  const createSubmissionMutation = useCreateDocuSealSubmission();

  // Initialize signers based on template roles
  const initialSigners = template.roles && template.roles.length > 0
    ? template.roles.map((role) => ({ email: '', name: '', phone: '', role }))
    : [{ email: '', name: '', phone: '', role: 'Signer' }];

  const {
    register,
    handleSubmit,
    control,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      sendEmail: true,
      order: 'preserved',
      expireDays: 30,
      signers: initialSigners,
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'signers',
  });

  const hasTemplateRoles = template.roles && template.roles.length > 0;

  const onSubmit = async (data: FormData) => {
    try {
      await createSubmissionMutation.mutateAsync({
        templateId: template._id,
        submitters: data.signers,
        sendEmail: data.sendEmail,
        order: data.order,
        expireDays: data.expireDays,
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
        {/* Template Info */}
        <div className="bg-card rounded-xl border border-border p-4">
          <div className="flex items-center gap-4">
            <div className="p-3 bg-primary/10 rounded-xl">
              <FilePdf className="h-6 w-6 text-primary" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="font-medium text-foreground truncate">{template.name}</p>
              {template.description && (
                <p className="text-sm text-muted-foreground truncate">{template.description}</p>
              )}
              <div className="flex items-center gap-3 mt-2">
                <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-muted rounded-md text-xs text-muted-foreground">
                  <User className="h-3 w-3" />
                  {template.roles?.length || 0} signer{template.roles?.length !== 1 ? 's' : ''}
                </span>
                <span className="inline-flex items-center gap-1.5 px-2 py-1 bg-muted rounded-md text-xs text-muted-foreground">
                  <FilePdf className="h-3 w-3" />
                  {template.fields?.length || 0} field{template.fields?.length !== 1 ? 's' : ''}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Signers */}
        <div>
          <div className="flex items-center justify-between mb-3">
            <label className="text-sm font-medium text-foreground">Signers</label>
            {!hasTemplateRoles && (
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
                  {hasTemplateRoles ? (
                    <span className="inline-flex items-center gap-2 px-2.5 py-1 bg-primary/10 text-primary rounded-lg text-sm font-medium">
                      <User className="h-3.5 w-3.5" />
                      {field.role}
                    </span>
                  ) : (
                    <span className="text-sm font-medium text-foreground">
                      Signer {index + 1}
                    </span>
                  )}
                  {!hasTemplateRoles && fields.length > 1 && (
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
                  {!hasTemplateRoles && (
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
                { value: '7', label: '7 days' },
                { value: '14', label: '14 days' },
                { value: '30', label: '30 days' },
                { value: '60', label: '60 days' },
                { value: '90', label: '90 days' },
              ]}
              defaultValue="30"
              onChange={(e) => setValue('expireDays', parseInt(e.target.value))}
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
            isLoading={isSubmitting || createSubmissionMutation.isPending}
            leftIcon={<PaperPlaneTilt className="h-4 w-4" />}
          >
            Send for Signature
          </Button>
        </div>
      </form>
    </Modal>
  );
}
