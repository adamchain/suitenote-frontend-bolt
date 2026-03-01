import { useState, useEffect } from 'react';
import { Modal, ModalFooter } from '../ui/Modal';
import { Input, Select, TextArea } from '../ui/Form';
import { Button } from '../ui/Button';
import { useCreateCustomModuleRecord, useUpdateCustomModuleRecord, useUsers } from '../../services/settings.api';
import { useContacts } from '../../services/contacts.api';
import { useAssets } from '../../services/assets.api';
import { toast } from '../../stores/notificationStore';
import type { CustomModule, CustomFieldDefinition } from '@standard/shared';

interface CreateRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  module: CustomModule;
  existingRecord?: {
    _id: string;
    data: Record<string, unknown>;
  };
}

export function CreateRecordModal({ isOpen, onClose, module, existingRecord }: CreateRecordModalProps) {
  const [formData, setFormData] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  const createMutation = useCreateCustomModuleRecord(module.name);
  const updateMutation = useUpdateCustomModuleRecord(module.name);
  const isEditing = !!existingRecord;

  // Fetch data for relation pickers
  const { data: usersData } = useUsers({});
  const { data: contactsData } = useContacts({});
  const { data: assetsData } = useAssets({});

  // Initialize form data
  useEffect(() => {
    if (existingRecord) {
      setFormData(existingRecord.data);
    } else {
      // Set default values from field definitions
      const defaults: Record<string, unknown> = {};
      (module.fields || []).forEach((field) => {
        if (field.type === 'boolean') {
          defaults[field.key] = false;
        } else if (field.type === 'number' || field.type === 'currency') {
          defaults[field.key] = '';
        } else {
          defaults[field.key] = '';
        }
      });
      setFormData(defaults);
    }
    setErrors({});
  }, [module, existingRecord, isOpen]);

  const handleChange = (key: string, value: unknown) => {
    setFormData((prev) => ({ ...prev, [key]: value }));
    // Clear error when field is edited
    if (errors[key]) {
      setErrors((prev) => {
        const newErrors = { ...prev };
        delete newErrors[key];
        return newErrors;
      });
    }
  };

  const validate = (): boolean => {
    const newErrors: Record<string, string> = {};

    (module.fields || []).forEach((field) => {
      if (field.required) {
        const value = formData[field.key];
        if (value === undefined || value === null || value === '') {
          newErrors[field.key] = `${field.label} is required`;
        }
      }
    });

    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!validate()) {
      return;
    }

    try {
      if (isEditing) {
        await updateMutation.mutateAsync({ id: existingRecord._id, data: formData });
        toast.success(`${module.singularLabel} updated successfully`);
      } else {
        await createMutation.mutateAsync(formData);
        toast.success(`${module.singularLabel} created successfully`);
      }
      onClose();
    } catch (error) {
      toast.error(isEditing ? `Failed to update ${module.singularLabel.toLowerCase()}` : `Failed to create ${module.singularLabel.toLowerCase()}`);
    }
  };

  const handleClose = () => {
    setFormData({});
    setErrors({});
    onClose();
  };

  const renderField = (field: CustomFieldDefinition) => {
    const value = formData[field.key];
    const error = errors[field.key];

    // Debug: log field type if it seems wrong
    if (!field.type) {
      console.error(`Field "${field.key}" (${field.label}) has no type defined. Defaulting to text.`);
    }

    const commonProps = {
      label: field.label,
      placeholder: field.placeholder,
      error,
      required: field.required,
    };

    // Normalize type - handle potential undefined
    const fieldType = field.type || 'text';

    switch (fieldType) {
      case 'text':
      case 'email':
      case 'phone':
      case 'url':
        return (
          <Input
            key={field.key}
            type={fieldType === 'email' ? 'email' : fieldType === 'url' ? 'url' : 'text'}
            value={(value as string) || ''}
            onChange={(e) => handleChange(field.key, e.target.value)}
            {...commonProps}
          />
        );

      case 'textarea':
        return (
          <TextArea
            key={field.key}
            value={(value as string) || ''}
            onChange={(e) => handleChange(field.key, e.target.value)}
            rows={3}
            {...commonProps}
          />
        );

      case 'number':
        return (
          <Input
            key={field.key}
            type="number"
            value={value !== undefined && value !== null ? String(value) : ''}
            onChange={(e) => handleChange(field.key, e.target.value ? Number(e.target.value) : '')}
            min={field.min}
            max={field.max}
            step={field.step || 1}
            {...commonProps}
          />
        );

      case 'currency':
        return (
          <div key={field.key}>
            {commonProps.label && (
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                {commonProps.label}
                {commonProps.required && <span className="text-red-500 ml-1">*</span>}
              </label>
            )}
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500">$</span>
              <input
                type="number"
                value={value !== undefined && value !== null ? String(value) : ''}
                onChange={(e) => handleChange(field.key, e.target.value ? Number(e.target.value) : '')}
                min={field.min}
                max={field.max}
                step={field.step || 0.01}
                placeholder={commonProps.placeholder}
                className="block w-full pl-7 pr-3 py-2 text-sm bg-white border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-primary-500"
              />
            </div>
            {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
          </div>
        );

      case 'date':
        return (
          <Input
            key={field.key}
            type="date"
            value={(value as string) || ''}
            onChange={(e) => handleChange(field.key, e.target.value)}
            {...commonProps}
          />
        );

      case 'datetime':
        return (
          <Input
            key={field.key}
            type="datetime-local"
            value={(value as string) || ''}
            onChange={(e) => handleChange(field.key, e.target.value)}
            {...commonProps}
          />
        );

      case 'boolean':
        return (
          <div key={field.key} className="flex items-center gap-2">
            <input
              type="checkbox"
              id={field.key}
              checked={!!value}
              onChange={(e) => handleChange(field.key, e.target.checked)}
              className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            <label htmlFor={field.key} className="text-sm text-gray-700">
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </label>
            {error && <span className="text-sm text-red-600">{error}</span>}
          </div>
        );

      case 'select':
        return (
          <Select
            key={field.key}
            value={(value as string) || ''}
            onChange={(e) => handleChange(field.key, e.target.value)}
            options={[
              { value: '', label: `Select ${field.label}...` },
              ...(field.options || []).map((opt) => ({
                value: opt.value,
                label: opt.label,
              })),
            ]}
            {...commonProps}
          />
        );

      case 'multiselect':
        const selectedValues = (value as string[]) || [];
        return (
          <div key={field.key}>
            <label className="block text-sm font-semibold text-gray-700 mb-1">
              {field.label}
              {field.required && <span className="text-red-500 ml-1">*</span>}
            </label>
            <div className="space-y-2 p-3 border border-gray-300 rounded-md max-h-40 overflow-y-auto">
              {(field.options || []).map((opt) => (
                <label key={opt.value} className="flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={selectedValues.includes(opt.value)}
                    onChange={(e) => {
                      if (e.target.checked) {
                        handleChange(field.key, [...selectedValues, opt.value]);
                      } else {
                        handleChange(field.key, selectedValues.filter((v) => v !== opt.value));
                      }
                    }}
                    className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
                  />
                  <span className="text-sm text-gray-700">{opt.label}</span>
                </label>
              ))}
            </div>
            {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
          </div>
        );

      case 'user':
        const users = usersData?.users || [];
        return (
          <Select
            key={field.key}
            value={(value as string) || ''}
            onChange={(e) => handleChange(field.key, e.target.value)}
            options={[
              { value: '', label: `Select ${field.label}...` },
              ...users.map((user) => ({
                value: user._id,
                label: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email,
              })),
            ]}
            {...commonProps}
          />
        );

      case 'contact':
        const contacts = contactsData?.contacts || [];
        return (
          <Select
            key={field.key}
            value={(value as string) || ''}
            onChange={(e) => handleChange(field.key, e.target.value)}
            options={[
              { value: '', label: `Select ${field.label}...` },
              ...contacts.map((contact) => ({
                value: contact._id,
                label: `${contact.attributes?.firstName || ''} ${contact.attributes?.lastName || ''}`.trim() || contact.attributes?.email || 'Unnamed Contact',
              })),
            ]}
            {...commonProps}
          />
        );

      case 'asset':
        const assets = assetsData?.assets || [];
        return (
          <Select
            key={field.key}
            value={(value as string) || ''}
            onChange={(e) => handleChange(field.key, e.target.value)}
            options={[
              { value: '', label: `Select ${field.label}...` },
              ...assets.map((asset) => ({
                value: asset._id,
                label: asset.code ? `${asset.name} (${asset.code})` : asset.name,
              })),
            ]}
            {...commonProps}
          />
        );

      case 'file':
        return (
          <div key={field.key}>
            {commonProps.label && (
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                {commonProps.label}
                {commonProps.required && <span className="text-red-500 ml-1">*</span>}
              </label>
            )}
            <input
              type="file"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  // Store file name for now - full upload integration can be added later
                  handleChange(field.key, file.name);
                }
              }}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
            />
            {value ? <p className="mt-1 text-sm text-gray-600">Selected: {value as string}</p> : null}
            {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
          </div>
        );

      case 'image':
        return (
          <div key={field.key}>
            {commonProps.label && (
              <label className="block text-sm font-semibold text-gray-700 mb-1">
                {commonProps.label}
                {commonProps.required && <span className="text-red-500 ml-1">*</span>}
              </label>
            )}
            <input
              type="file"
              accept="image/*"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) {
                  // Store file name for now - full upload integration can be added later
                  handleChange(field.key, file.name);
                }
              }}
              className="block w-full text-sm text-gray-500 file:mr-4 file:py-2 file:px-4 file:rounded-md file:border-0 file:text-sm file:font-semibold file:bg-primary-50 file:text-primary-700 hover:file:bg-primary-100"
            />
            {value ? <p className="mt-1 text-sm text-gray-600">Selected: {value as string}</p> : null}
            {error && <p className="mt-1 text-sm text-red-600">{error}</p>}
          </div>
        );

      default:
        // Log unexpected field types to help debugging
        if (fieldType && !['text', 'textarea', 'number', 'currency', 'email', 'phone', 'url', 'date', 'datetime', 'boolean', 'select', 'multiselect', 'user', 'contact', 'asset', 'file', 'image'].includes(fieldType)) {
          console.warn(`Unknown field type: "${fieldType}" for field "${field.key}". Falling back to text input.`);
        }
        return (
          <Input
            key={field.key}
            type="text"
            value={(value as string) || ''}
            onChange={(e) => handleChange(field.key, e.target.value)}
            {...commonProps}
          />
        );
    }
  };

  const fields = module.fields || [];
  const sortedFields = [...fields].sort((a, b) => a.sortOrder - b.sortOrder);

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isEditing ? `Edit ${module.singularLabel}` : `Add ${module.singularLabel}`}
      size="lg"
    >
      <form onSubmit={handleSubmit}>
        <div className="space-y-4 max-h-[60vh] overflow-y-auto pr-2">
          {sortedFields.length === 0 ? (
            <p className="text-sm text-gray-500 text-center py-4">
              No fields configured for this module. Go to Settings → Modules to add fields.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-4">
              {sortedFields.map((field) => {
                const widthClass =
                  field.width === 'half' ? 'md:col-span-1' :
                  field.width === 'third' ? 'md:col-span-1' : 'md:col-span-2';
                return (
                  <div key={field.key} className={widthClass}>
                    {renderField(field)}
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <ModalFooter>
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={createMutation.isPending || updateMutation.isPending}
            disabled={sortedFields.length === 0}
          >
            {isEditing ? 'Save Changes' : `Add ${module.singularLabel}`}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
