import { useState } from 'react';
import { useForm, Controller } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Input, Select, TextArea, Checkbox } from '../ui/Form';
import { Button } from '../ui/Button';
import { useCreateContactLifecycleConfig, useContactLifecycleConfigs } from '../../services/contacts.api';
import { useModuleConfig } from '../../services/settings.api';
import { toast } from '../../stores/notificationStore';
import type { Contact, CustomFieldDefinition } from '@standard/shared';
import { Plus } from '@phosphor-icons/react';

const contactSchema = z.object({
  contactType: z.string().min(1, 'Contact type is required'),
  status: z.string().optional(),
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email').optional().or(z.literal('')),
  phone: z.string().optional(),
  company: z.string().optional(),
  street1: z.string().optional(),
  street2: z.string().optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  postalCode: z.string().optional(),
  country: z.string().optional(),
});

type ContactFormData = z.infer<typeof contactSchema> & {
  customFields?: Record<string, unknown>;
};

interface ContactFormProps {
  contact?: Contact;
  onSubmit: (data: ContactFormData) => void;
  onCancel: () => void;
  isLoading?: boolean;
}

function renderCustomField(
  field: CustomFieldDefinition,
  register: ReturnType<typeof useForm<ContactFormData>>['register'],
  control: ReturnType<typeof useForm<ContactFormData>>['control'],
  errors: ReturnType<typeof useForm<ContactFormData>>['formState']['errors'],
  defaultValue?: unknown
) {
  const fieldName = `customFields.${field.key}` as const;
  const error = (errors.customFields as Record<string, { message?: string }> | undefined)?.[field.key]?.message;

  switch (field.type) {
    case 'text':
    case 'email':
    case 'phone':
    case 'url':
      return (
        <Input
          key={field.key}
          label={field.label}
          type={field.type === 'email' ? 'email' : field.type === 'phone' ? 'tel' : field.type === 'url' ? 'url' : 'text'}
          placeholder={field.placeholder}
          required={field.required}
          error={error}
          defaultValue={defaultValue as string}
          {...register(fieldName)}
        />
      );
    case 'textarea':
      return (
        <TextArea
          key={field.key}
          label={field.label}
          placeholder={field.placeholder}
          required={field.required}
          error={error}
          defaultValue={defaultValue as string}
          {...register(fieldName)}
        />
      );
    case 'number':
    case 'currency':
      return (
        <Input
          key={field.key}
          label={field.label}
          type="number"
          placeholder={field.placeholder}
          required={field.required}
          min={field.min}
          max={field.max}
          step={field.step || (field.type === 'currency' ? 0.01 : 1)}
          error={error}
          defaultValue={defaultValue as number}
          {...register(fieldName, { valueAsNumber: true })}
        />
      );
    case 'date':
      return (
        <Input
          key={field.key}
          label={field.label}
          type="date"
          placeholder={field.placeholder}
          required={field.required}
          error={error}
          defaultValue={defaultValue as string}
          {...register(fieldName)}
        />
      );
    case 'datetime':
      return (
        <Input
          key={field.key}
          label={field.label}
          type="datetime-local"
          placeholder={field.placeholder}
          required={field.required}
          error={error}
          defaultValue={defaultValue as string}
          {...register(fieldName)}
        />
      );
    case 'boolean':
      return (
        <Controller
          key={field.key}
          name={fieldName}
          control={control}
          defaultValue={defaultValue as boolean ?? false}
          render={({ field: controllerField }) => (
            <Checkbox
              label={field.label}
              checked={controllerField.value as boolean}
              onChange={(e) => controllerField.onChange(e.target.checked)}
            />
          )}
        />
      );
    case 'select':
      return (
        <Select
          key={field.key}
          label={field.label}
          placeholder={field.placeholder || `Select ${field.label.toLowerCase()}...`}
          options={field.options?.map((opt) => ({ value: opt.value, label: opt.label })) || []}
          required={field.required}
          error={error}
          defaultValue={defaultValue as string}
          {...register(fieldName)}
        />
      );
    case 'multiselect':
      return (
        <Controller
          key={field.key}
          name={fieldName}
          control={control}
          defaultValue={defaultValue as string[] ?? []}
          render={({ field: controllerField }) => (
            <div>
              <label className="block text-sm font-medium text-foreground mb-1.5">
                {field.label} {field.required && <span className="text-destructive">*</span>}
              </label>
              <div className="space-y-2 border border-border rounded-lg p-3 bg-muted/30">
                {field.options?.map((opt) => (
                  <label key={opt.value} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={(controllerField.value as string[] || []).includes(opt.value)}
                      onChange={(e) => {
                        const current = controllerField.value as string[] || [];
                        if (e.target.checked) {
                          controllerField.onChange([...current, opt.value]);
                        } else {
                          controllerField.onChange(current.filter((v: string) => v !== opt.value));
                        }
                      }}
                      className="rounded border-border text-primary focus:ring-primary"
                    />
                    <span className="text-sm text-foreground">{opt.label}</span>
                  </label>
                ))}
              </div>
              {error && <p className="mt-1.5 text-sm text-destructive">{error}</p>}
            </div>
          )}
        />
      );
    default:
      return null;
  }
}

export function ContactForm({ contact, onSubmit, onCancel, isLoading }: ContactFormProps) {
  const [showNewTypeInput, setShowNewTypeInput] = useState(false);
  const [newTypeName, setNewTypeName] = useState('');
  const { data: lifecycleConfigs = [] } = useContactLifecycleConfigs();
  const { data: moduleConfig } = useModuleConfig('contacts');
  const createLifecycleConfigMutation = useCreateContactLifecycleConfig();

  // Get custom fields from module config
  const customFields = moduleConfig?.customFields || [];

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    control,
    formState: { errors },
  } = useForm<ContactFormData>({
    resolver: zodResolver(contactSchema),
    defaultValues: {
      contactType: contact?.contactType || '',
      status: contact?.status || '',
      firstName: contact?.attributes.firstName || '',
      lastName: contact?.attributes.lastName || '',
      email: contact?.attributes.email || '',
      phone: contact?.attributes.phone || '',
      company: contact?.attributes.company || '',
      street1: contact?.attributes.address?.street1 || '',
      street2: contact?.attributes.address?.street2 || '',
      city: contact?.attributes.address?.city || '',
      state: contact?.attributes.address?.state || '',
      postalCode: contact?.attributes.address?.postalCode || '',
      country: contact?.attributes.address?.country || 'USA',
      customFields: contact?.attributes.customFields || {},
    },
  });

  const selectedContactType = watch('contactType');

  // Get available statuses for selected contact type
  const selectedLifecycleConfig = lifecycleConfigs.find((c) => c.contactType === selectedContactType);
  const availableStatuses = selectedLifecycleConfig?.states || [];

  // Get unique contact types from lifecycle configs
  const contactTypes = [...new Set(lifecycleConfigs.map((c) => c.contactType))];

  const handleCreateContactType = async () => {
    if (!newTypeName.trim()) return;

    const typeName = newTypeName.trim().toLowerCase().replace(/\s+/g, '_');

    try {
      await createLifecycleConfigMutation.mutateAsync({
        contactType: typeName,
        states: [
          { name: 'new', label: 'New', order: 1, isInitial: true, isFinal: false, allowedTransitions: ['active'] },
          { name: 'active', label: 'Active', order: 2, isInitial: false, isFinal: false, allowedTransitions: ['inactive'] },
          { name: 'inactive', label: 'Inactive', order: 3, isInitial: false, isFinal: true, allowedTransitions: ['active'] },
        ],
      });
      setValue('contactType', typeName);
      setShowNewTypeInput(false);
      setNewTypeName('');
      toast.success(`Contact type "${typeName}" created`);
    } catch (error) {
      toast.error('Failed to create contact type');
    }
  };

  return (
    <form onSubmit={handleSubmit(onSubmit)} className="space-y-6">
      {/* Contact Type & Status */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div>
          <label className="block text-sm font-medium text-foreground mb-1.5">
            Contact Type <span className="text-destructive">*</span>
          </label>
          {!showNewTypeInput ? (
            <div className="flex gap-2">
              <Select
                placeholder="Select type..."
                options={contactTypes.map((type) => ({
                  value: type,
                  label: type.charAt(0).toUpperCase() + type.slice(1).replace(/_/g, ' '),
                }))}
                error={errors.contactType?.message}
                className="flex-1"
                {...register('contactType')}
              />
              <Button
                type="button"
                variant="outline"
                onClick={() => setShowNewTypeInput(true)}
                className="px-3"
                title="Create new contact type"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              <div className="flex gap-2">
                <Input
                  placeholder="e.g., Customer, Lead, Vendor..."
                  value={newTypeName}
                  onChange={(e) => setNewTypeName(e.target.value)}
                  className="flex-1"
                  autoFocus
                />
                <Button
                  type="button"
                  size="sm"
                  onClick={handleCreateContactType}
                  isLoading={createLifecycleConfigMutation.isPending}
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
                Creates with default states: New → Active → Inactive
              </p>
            </div>
          )}
        </div>

        {availableStatuses.length > 0 && (
          <Select
            label="Status"
            placeholder="Select status..."
            options={availableStatuses.map((s) => ({
              value: s.name,
              label: s.label,
            }))}
            error={errors.status?.message}
            {...register('status')}
          />
        )}
      </div>

      {/* Name */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          label="First Name"
          placeholder="John"
          error={errors.firstName?.message}
          required
          {...register('firstName')}
        />
        <Input
          label="Last Name"
          placeholder="Doe"
          error={errors.lastName?.message}
          required
          {...register('lastName')}
        />
      </div>

      {/* Contact Info */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Input
          label="Email"
          type="email"
          placeholder="john@example.com"
          error={errors.email?.message}
          {...register('email')}
        />
        <Input
          label="Phone"
          type="tel"
          placeholder="(555) 123-4567"
          error={errors.phone?.message}
          {...register('phone')}
        />
      </div>

      {/* Company */}
      <Input
        label="Company"
        placeholder="Acme Inc."
        error={errors.company?.message}
        {...register('company')}
      />

      {/* Address */}
      <div className="border-t border-border pt-6">
        <h3 className="text-sm font-semibold text-foreground mb-4">Address</h3>
        <div className="space-y-4">
          <Input
            label="Street Address"
            placeholder="123 Main St"
            error={errors.street1?.message}
            {...register('street1')}
          />
          <Input
            label="Street Address 2"
            placeholder="Suite 100"
            error={errors.street2?.message}
            {...register('street2')}
          />
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <Input
              label="City"
              placeholder="New York"
              error={errors.city?.message}
              {...register('city')}
            />
            <Input
              label="State"
              placeholder="NY"
              error={errors.state?.message}
              {...register('state')}
            />
            <Input
              label="Postal Code"
              placeholder="10001"
              error={errors.postalCode?.message}
              {...register('postalCode')}
            />
            <Input
              label="Country"
              placeholder="USA"
              error={errors.country?.message}
              {...register('country')}
            />
          </div>
        </div>
      </div>

      {/* Custom Fields */}
      {customFields.length > 0 && (
        <div className="border-t border-border pt-6">
          <h3 className="text-sm font-semibold text-foreground mb-4">Additional Information</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {customFields
              .sort((a, b) => (a.sortOrder || 0) - (b.sortOrder || 0))
              .map((field) => (
                <div
                  key={field.key}
                  className={
                    field.width === 'full' ? 'md:col-span-2' :
                    field.width === 'third' ? 'md:col-span-1' :
                    ''
                  }
                >
                  {renderCustomField(
                    field,
                    register,
                    control,
                    errors,
                    contact?.attributes.customFields?.[field.key]
                  )}
                </div>
              ))}
          </div>
        </div>
      )}

      {/* Actions */}
      <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
        <Button type="button" variant="outline" onClick={onCancel} disabled={isLoading}>
          Cancel
        </Button>
        <Button type="submit" isLoading={isLoading}>
          {contact ? 'Save Changes' : 'Create Contact'}
        </Button>
      </div>
    </form>
  );
}
