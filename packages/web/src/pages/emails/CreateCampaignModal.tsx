import { useState } from 'react';
import { useForm, useFieldArray } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Form';
import { Card, CardContent } from '../../components/ui/Card';
import { EmailContent } from '../../components/ui/EmailContent';
import { useCreateCampaign, usePreviewAudience, type AudienceFilter, type CreateCampaignInput } from '../../services/campaigns.api';
import { useEmailTemplates, useGmailStatus } from '../../services/emails.api';
import { toast } from '../../stores/notificationStore';
import { cn } from '../../lib/utils';
import { CaretLeft, CaretRight, Eye, Megaphone, Plus, Trash, Users, Gear, Warning } from '@phosphor-icons/react';

interface CreateCampaignModalProps {
  isOpen: boolean;
  onClose: () => void;
}

const filterSchema = z.object({
  field: z.string().min(1, 'Field is required'),
  operator: z.enum(['equals', 'not_equals', 'contains', 'not_contains', 'in', 'not_in', 'exists', 'not_exists']),
  value: z.string().optional(),
});

const formSchema = z.object({
  name: z.string().min(1, 'Campaign name is required'),
  subject: z.string().min(1, 'Subject line is required'),
  body: z.string().min(1, 'Email content is required'),
  templateId: z.string().optional(),
  audienceFilters: z.array(filterSchema),
});

type FormData = z.infer<typeof formSchema>;

const FILTER_FIELDS = [
  { value: 'contactType', label: 'Contact Type' },
  { value: 'lifecycleStatus', label: 'Lifecycle Status' },
  { value: 'attributes.tags', label: 'Tags' },
  { value: 'attributes.company', label: 'Company' },
  { value: 'attributes.city', label: 'City' },
  { value: 'attributes.state', label: 'State' },
  { value: 'attributes.country', label: 'Country' },
];

const FILTER_OPERATORS = [
  { value: 'equals', label: 'Equals' },
  { value: 'not_equals', label: 'Does not equal' },
  { value: 'contains', label: 'Contains' },
  { value: 'not_contains', label: 'Does not contain' },
  { value: 'exists', label: 'Has value' },
  { value: 'not_exists', label: 'Is empty' },
];

export function CreateCampaignModal({ isOpen, onClose }: CreateCampaignModalProps) {
  const [step, setStep] = useState<'details' | 'audience' | 'preview'>('details');

  const { data: gmailStatus } = useGmailStatus();
  const createCampaign = useCreateCampaign();
  const previewAudience = usePreviewAudience();
  const { data: templates } = useEmailTemplates('email', true);

  const {
    register,
    handleSubmit,
    control,
    watch,
    setValue,
    reset,
    formState: { errors },
  } = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: '',
      subject: '',
      body: '',
      audienceFilters: [],
    },
  });

  const { fields, append, remove } = useFieldArray({
    control,
    name: 'audienceFilters',
  });

  const audienceFilters = watch('audienceFilters');

  // Apply template
  const handleTemplateSelect = (templateId: string) => {
    if (templateId && templates) {
      const template = templates.find((t) => t._id === templateId);
      if (template) {
        setValue('subject', template.subject || '');
        setValue('body', template.body);
        setValue('templateId', templateId);
      }
    }
  };

  // Preview audience
  const handlePreviewAudience = async () => {
    const filters = audienceFilters
      .filter((f) => f.field && f.operator)
      .map((f) => ({
        field: f.field,
        operator: f.operator as AudienceFilter['operator'],
        value: f.value,
      }));

    await previewAudience.mutateAsync({ filters, limit: 10 });
  };

  const onSubmit = async (data: FormData) => {
    try {
      const filters = data.audienceFilters
        .filter((f) => f.field && f.operator)
        .map((f) => ({
          field: f.field,
          operator: f.operator as AudienceFilter['operator'],
          value: f.value,
        }));

      const input: CreateCampaignInput = {
        name: data.name,
        subject: data.subject,
        body: data.body,
        channel: 'email',
        audienceFilters: filters,
      };

      if (data.templateId) {
        input.templateId = data.templateId;
      }

      await createCampaign.mutateAsync(input);
      toast.success('Campaign created successfully');
      reset();
      setStep('details');
      onClose();
    } catch (error: any) {
      toast.error(error.message || 'Failed to create campaign');
    }
  };

  const handleClose = () => {
    reset();
    setStep('details');
    onClose();
  };

  const canProceed = () => {
    if (step === 'details') {
      return watch('name') && watch('subject') && watch('body');
    }
    return true;
  };

  // Show Gmail connection requirement
  if (!gmailStatus?.connected) {
    return (
      <Modal isOpen={isOpen} onClose={handleClose} title="Create Email Campaign" size="md">
        <div className="text-center py-8">
          <div className="w-16 h-16 mx-auto rounded-xl flex items-center justify-center mb-4">
            <img src="/gmail-icon.png" alt="Gmail" className="h-12 w-12 rounded-lg" />
          </div>
          <h3 className="text-lg font-semibold text-foreground mb-2">Gmail Required for Campaigns</h3>
          <p className="text-sm text-muted-foreground mb-6">
            Connect your Gmail account to create and send email campaigns to your contacts.
          </p>
          <div className="flex justify-center gap-3">
            <Button variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            <Button
              onClick={() => window.location.href = '/emails?tab=settings'}
              leftIcon={<Gear className="h-4 w-4" />}
              className="bg-white text-black hover:bg-white/90"
            >
              Connect Gmail
            </Button>
          </div>
        </div>
      </Modal>
    );
  }

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Create Email Campaign" size="xl">
      <form onSubmit={handleSubmit(onSubmit)}>
        {/* Gmail info banner */}
        <div className="mb-6 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-lg flex items-center gap-3">
          <img src="/gmail-icon.png" alt="Gmail" className="h-5 w-5 rounded" />
          <div className="text-sm">
            <span className="text-emerald-400">Campaign emails will be sent from: </span>
            <span className="text-foreground font-medium">{gmailStatus.email}</span>
          </div>
        </div>

        {/* Progress Steps */}
        <div className="flex items-center justify-center gap-4 mb-6 pb-6 border-b border-border">
          {['details', 'audience', 'preview'].map((s, idx) => (
            <div key={s} className="flex items-center">
              <div
                className={cn(
                  'w-8 h-8 rounded-full flex items-center justify-center text-sm font-medium',
                  step === s
                    ? 'bg-blue-600 text-foreground'
                    : idx < ['details', 'audience', 'preview'].indexOf(step)
                    ? 'bg-green-600 text-foreground'
                    : 'bg-muted text-muted-foreground'
                )}
              >
                {idx + 1}
              </div>
              <span className={cn('ml-2 text-sm', step === s ? 'font-medium text-foreground' : 'text-muted-foreground')}>
                {s === 'details' ? 'Details' : s === 'audience' ? 'Audience' : 'Preview'}
              </span>
              {idx < 2 && <CaretRight className="h-4 w-4 text-muted-foreground mx-2" />}
            </div>
          ))}
        </div>

        {/* Step 1: Details */}
        {step === 'details' && (
          <div className="space-y-4">
            <Input
              label="Campaign Name"
              {...register('name')}
              placeholder="e.g., Monthly Newsletter - January"
              error={errors.name?.message}
            />

            {templates && templates.length > 0 && (
              <div>
                <label className="block text-sm font-medium text-foreground mb-1">
                  Use Template (optional)
                </label>
                <select
                  onChange={(e) => handleTemplateSelect(e.target.value)}
                  className="w-full px-3 py-2 border border-border rounded-lg text-sm text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                >
                  <option value="">Start from scratch</option>
                  {templates.map((template) => (
                    <option key={template._id} value={template._id}>
                      {template.name}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <Input
              label="Subject Line"
              {...register('subject')}
              placeholder="Enter the email subject"
              error={errors.subject?.message}
            />

            <div>
              <label className="block text-sm font-medium text-foreground mb-1">
                Email Content
              </label>
              <textarea
                {...register('body')}
                rows={10}
                placeholder="Write your email content here... Supports HTML."
                className={cn(
                  'w-full px-3 py-2 border rounded-lg text-sm text-foreground bg-background focus:outline-none focus:ring-2 focus:ring-blue-500/50 resize-none font-mono placeholder:text-muted-foreground',
                  errors.body ? 'border-red-500/50' : 'border-border'
                )}
              />
              {errors.body && (
                <p className="mt-1 text-sm text-red-400">{errors.body.message}</p>
              )}
              <p className="mt-1 text-xs text-muted-foreground">
                Use {'{{firstName}}'}, {'{{lastName}}'}, {'{{email}}'} for personalization
              </p>
            </div>
          </div>
        )}

        {/* Step 2: Audience */}
        {step === 'audience' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-medium text-foreground">Target Audience</h3>
                <p className="text-sm text-muted-foreground">
                  Define filters to select which contacts receive this campaign
                </p>
              </div>
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => append({ field: '', operator: 'equals', value: '' })}
                leftIcon={<Plus className="h-4 w-4" />}
              >
                Add Filter
              </Button>
            </div>

            {fields.length === 0 ? (
              <Card>
                <CardContent className="p-6 text-center">
                  <Users className="h-10 w-10 mx-auto text-muted-foreground mb-3" />
                  <p className="text-muted-foreground mb-3">
                    No filters added. All contacts with email addresses will receive this campaign.
                  </p>
                  <Button
                    type="button"
                    variant="secondary"
                    size="sm"
                    onClick={() => append({ field: '', operator: 'equals', value: '' })}
                    leftIcon={<Plus className="h-4 w-4" />}
                  >
                    Add Filter
                  </Button>
                </CardContent>
              </Card>
            ) : (
              <div className="space-y-3">
                {fields.map((field, index) => (
                  <div key={field.id} className="flex items-start gap-3 p-3 bg-background rounded-lg border border-border">
                    <select
                      {...register(`audienceFilters.${index}.field`)}
                      className="flex-1 px-3 py-2 border border-border rounded-lg text-sm text-foreground bg-card focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    >
                      <option value="">Select field...</option>
                      {FILTER_FIELDS.map((f) => (
                        <option key={f.value} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>

                    <select
                      {...register(`audienceFilters.${index}.operator`)}
                      className="w-40 px-3 py-2 border border-border rounded-lg text-sm text-foreground bg-card focus:outline-none focus:ring-2 focus:ring-blue-500/50"
                    >
                      {FILTER_OPERATORS.map((op) => (
                        <option key={op.value} value={op.value}>
                          {op.label}
                        </option>
                      ))}
                    </select>

                    {!['exists', 'not_exists'].includes(watch(`audienceFilters.${index}.operator`)) && (
                      <input
                        {...register(`audienceFilters.${index}.value`)}
                        placeholder="Value"
                        className="flex-1 px-3 py-2 border border-border rounded-lg text-sm text-foreground bg-card focus:outline-none focus:ring-2 focus:ring-blue-500/50 placeholder:text-muted-foreground"
                      />
                    )}

                    <button
                      type="button"
                      onClick={() => remove(index)}
                      className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg"
                    >
                      <Trash className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            {/* Audience Preview */}
            <div className="pt-4 border-t border-border">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium text-foreground">Audience Preview</h4>
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={handlePreviewAudience}
                  isLoading={previewAudience.isPending}
                  leftIcon={<Eye className="h-4 w-4" />}
                >
                  Preview
                </Button>
              </div>

              {previewAudience.data && (
                <Card>
                  <CardContent className="p-4">
                    <p className="text-lg font-semibold text-foreground mb-3">
                      {previewAudience.data.count} contacts match your filters
                    </p>
                    {previewAudience.data.sample.length > 0 && (
                      <div className="space-y-2">
                        <p className="text-sm text-muted-foreground">Sample recipients:</p>
                        {previewAudience.data.sample.map((contact) => (
                          <div
                            key={contact._id}
                            className="flex items-center gap-3 p-2 bg-background rounded border border-border"
                          >
                            <div className="w-8 h-8 rounded-full bg-blue-500/20 flex items-center justify-center text-blue-400 text-xs font-medium">
                              {(contact.firstName?.[0] || contact.email?.[0] || '?').toUpperCase()}
                            </div>
                            <div>
                              <p className="text-sm font-medium text-foreground">
                                {contact.firstName} {contact.lastName}
                              </p>
                              <p className="text-xs text-muted-foreground">{contact.email}</p>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </CardContent>
                </Card>
              )}
            </div>
          </div>
        )}

        {/* Step 3: Preview */}
        {step === 'preview' && (
          <div className="space-y-4">
            <div className="bg-background rounded-lg p-4 border border-border">
              <h3 className="font-medium text-foreground mb-2">Campaign Summary</h3>
              <dl className="grid grid-cols-2 gap-4 text-sm">
                <div>
                  <dt className="text-muted-foreground">Name</dt>
                  <dd className="font-medium text-foreground">{watch('name')}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Subject</dt>
                  <dd className="font-medium text-foreground">{watch('subject')}</dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Filters</dt>
                  <dd className="font-medium text-foreground">
                    {audienceFilters.filter((f) => f.field).length || 'All contacts'}
                  </dd>
                </div>
                <div>
                  <dt className="text-muted-foreground">Estimated Recipients</dt>
                  <dd className="font-medium text-foreground">
                    {previewAudience.data?.count || '—'}
                  </dd>
                </div>
              </dl>
            </div>

            {/* Gmail sending notice */}
            <div className="p-3 bg-amber-500/10 border border-amber-500/20 rounded-lg flex items-start gap-3">
              <Warning className="h-5 w-5 text-amber-400 flex-shrink-0 mt-0.5" />
              <div className="text-sm">
                <p className="text-amber-200 font-medium">Gmail Sending Limits</p>
                <p className="text-amber-300/70 mt-1">
                  Gmail allows up to 500 emails per day. Large campaigns may be sent over multiple days.
                </p>
              </div>
            </div>

            <div>
              <h4 className="font-medium text-foreground mb-2">Email Preview</h4>
              <div className="border border-border rounded-lg overflow-hidden">
                <div className="bg-background px-4 py-2 border-b border-border">
                  <p className="text-sm text-muted-foreground">
                    <strong className="text-foreground">Subject:</strong> {watch('subject')}
                  </p>
                </div>
                <div className="p-4 bg-card">
                  <EmailContent
                    html={watch('body')}
                    variant="outbound"
                    className="text-foreground"
                  />
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Actions */}
        <div className="flex justify-between gap-3 pt-6 mt-6 border-t border-border">
          <div>
            {step !== 'details' && (
              <Button
                type="button"
                variant="outline"
                onClick={() => setStep(step === 'preview' ? 'audience' : 'details')}
                leftIcon={<CaretLeft className="h-4 w-4" />}
              >
                Back
              </Button>
            )}
          </div>
          <div className="flex gap-3">
            <Button type="button" variant="outline" onClick={handleClose}>
              Cancel
            </Button>
            {step !== 'preview' ? (
              <Button
                type="button"
                onClick={() => {
                  if (step === 'details') {
                    setStep('audience');
                  } else {
                    handlePreviewAudience();
                    setStep('preview');
                  }
                }}
                disabled={!canProceed()}
                className="bg-white text-black hover:bg-white/90"
              >
                Continue
              </Button>
            ) : (
              <Button
                type="submit"
                isLoading={createCampaign.isPending}
                leftIcon={<Megaphone className="h-4 w-4" />}
                className="bg-white text-black hover:bg-white/90"
              >
                Create Campaign
              </Button>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}
