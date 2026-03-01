import { useState, useRef } from 'react';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Form';
import { Card, CardContent } from '../ui/Card';
import { Badge } from '../ui/Badge';
import type { CustomFieldDefinition, CustomFieldType, CustomFieldOption } from '@standard/shared';
import { CaretDown, CaretRight, DotsSixVertical, Plus, Trash } from '@phosphor-icons/react';

interface CustomFieldsEditorProps {
  fields: CustomFieldDefinition[];
  onChange: (fields: CustomFieldDefinition[]) => void;
}

const fieldTypeOptions: { value: CustomFieldType; label: string }[] = [
  { value: 'text', label: 'Text' },
  { value: 'textarea', label: 'Long Text' },
  { value: 'number', label: 'Number' },
  { value: 'currency', label: 'Currency' },
  { value: 'email', label: 'Email' },
  { value: 'phone', label: 'Phone' },
  { value: 'url', label: 'URL' },
  { value: 'date', label: 'Date' },
  { value: 'datetime', label: 'Date & Time' },
  { value: 'boolean', label: 'Yes/No' },
  { value: 'select', label: 'Dropdown' },
  { value: 'multiselect', label: 'Multi-Select' },
  { value: 'user', label: 'User Picker' },
  { value: 'contact', label: 'Contact Picker' },
  { value: 'asset', label: 'Asset Picker' },
  { value: 'file', label: 'File Upload' },
  { value: 'image', label: 'Image Upload' },
];

const fieldWidthOptions = [
  { value: 'full', label: 'Full Width' },
  { value: 'half', label: 'Half Width' },
  { value: 'third', label: 'Third Width' },
];

export function CustomFieldsEditor({ fields, onChange }: CustomFieldsEditorProps) {
  const [expandedIndex, setExpandedIndex] = useState<number | null>(null);
  // Track which fields have had their key manually edited
  const manuallyEditedKeys = useRef<Set<number>>(new Set());

  const generateKey = (label: string): string => {
    return label
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .substring(0, 50);
  };

  const addField = () => {
    const newField: CustomFieldDefinition = {
      key: `field_${Date.now()}`,
      label: '',
      type: 'text',
      required: false,
      sortOrder: fields.length,
      width: 'full',
    };
    onChange([...fields, newField]);
    setExpandedIndex(fields.length);
  };

  const updateField = (index: number, updates: Partial<CustomFieldDefinition>) => {
    const updated = [...fields];
    updated[index] = { ...updated[index], ...updates };

    // Only auto-generate key from label if:
    // 1. Label is being updated
    // 2. Key hasn't been manually edited by user
    // 3. Current key is still the auto-generated temp key
    if (updates.label !== undefined && !manuallyEditedKeys.current.has(index)) {
      const currentKey = fields[index].key;
      if (currentKey.startsWith('field_') || currentKey === generateKey(fields[index].label || '')) {
        updated[index].key = generateKey(updates.label);
      }
    }

    // If key is being directly updated, mark as manually edited
    if (updates.key !== undefined) {
      manuallyEditedKeys.current.add(index);
    }

    onChange(updated);
  };

  const removeField = (index: number) => {
    const updated = fields.filter((_, i) => i !== index);
    // Update sort orders
    updated.forEach((field, i) => {
      field.sortOrder = i;
    });
    // Update expanded index
    if (expandedIndex === index) {
      setExpandedIndex(null);
    } else if (expandedIndex !== null && expandedIndex > index) {
      setExpandedIndex(expandedIndex - 1);
    }
    // Update manually edited keys tracking
    const newManuallyEdited = new Set<number>();
    manuallyEditedKeys.current.forEach((oldIndex) => {
      if (oldIndex > index) {
        newManuallyEdited.add(oldIndex - 1);
      } else if (oldIndex < index) {
        newManuallyEdited.add(oldIndex);
      }
      // If oldIndex === index, we just don't add it (field was removed)
    });
    manuallyEditedKeys.current = newManuallyEdited;
    onChange(updated);
  };

  const moveField = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= fields.length) return;
    const updated = [...fields];
    const [removed] = updated.splice(fromIndex, 1);
    updated.splice(toIndex, 0, removed);
    // Update sort orders
    updated.forEach((field, i) => {
      field.sortOrder = i;
    });
    // Update expanded index to follow the moved field
    if (expandedIndex === fromIndex) {
      setExpandedIndex(toIndex);
    } else if (expandedIndex !== null) {
      // Adjust other expanded index if affected by the move
      if (fromIndex < expandedIndex && toIndex >= expandedIndex) {
        setExpandedIndex(expandedIndex - 1);
      } else if (fromIndex > expandedIndex && toIndex <= expandedIndex) {
        setExpandedIndex(expandedIndex + 1);
      }
    }
    // Also update the manually edited keys tracking
    const newManuallyEdited = new Set<number>();
    manuallyEditedKeys.current.forEach((oldIndex) => {
      if (oldIndex === fromIndex) {
        newManuallyEdited.add(toIndex);
      } else if (fromIndex < oldIndex && toIndex >= oldIndex) {
        newManuallyEdited.add(oldIndex - 1);
      } else if (fromIndex > oldIndex && toIndex <= oldIndex) {
        newManuallyEdited.add(oldIndex + 1);
      } else {
        newManuallyEdited.add(oldIndex);
      }
    });
    manuallyEditedKeys.current = newManuallyEdited;
    onChange(updated);
  };

  const addOption = (fieldIndex: number) => {
    const field = fields[fieldIndex];
    const options = field.options || [];
    const newOption: CustomFieldOption = {
      value: `option_${options.length + 1}`,
      label: '',
    };
    updateField(fieldIndex, { options: [...options, newOption] });
  };

  const updateOption = (fieldIndex: number, optionIndex: number, updates: Partial<CustomFieldOption>) => {
    const field = fields[fieldIndex];
    const options = [...(field.options || [])];
    options[optionIndex] = { ...options[optionIndex], ...updates };

    // Auto-generate value from label
    if (updates.label) {
      options[optionIndex].value = updates.label.toLowerCase().replace(/[^a-z0-9]+/g, '_');
    }

    updateField(fieldIndex, { options });
  };

  const removeOption = (fieldIndex: number, optionIndex: number) => {
    const field = fields[fieldIndex];
    const options = (field.options || []).filter((_, i) => i !== optionIndex);
    updateField(fieldIndex, { options });
  };

  const needsOptions = (type: CustomFieldType) => type === 'select' || type === 'multiselect';

  return (
    <div className="space-y-3">
      {fields.map((field, index) => (
        <Card key={index} className="border border-zinc-700 bg-zinc-900">
          <CardContent className="p-3">
            {/* Header */}
            <div
              className="flex items-center gap-2 cursor-pointer"
              onClick={() => setExpandedIndex(expandedIndex === index ? null : index)}
            >
              <button
                type="button"
                className="p-1 text-zinc-500 hover:text-zinc-300 cursor-grab"
                onClick={(e) => e.stopPropagation()}
              >
                <DotsSixVertical className="h-4 w-4" />
              </button>

              {expandedIndex === index ? (
                <CaretDown className="h-4 w-4 text-zinc-500" />
              ) : (
                <CaretRight className="h-4 w-4 text-zinc-500" />
              )}

              <div className="flex-1 min-w-0">
                <span className="font-semibold text-white">
                  {field.label || 'Untitled Field'}
                </span>
                <Badge variant="secondary" className="ml-2 text-xs">
                  {fieldTypeOptions.find((t) => t.value === field.type)?.label || field.type}
                </Badge>
                {field.required && (
                  <Badge variant="default" className="ml-1 text-xs">Required</Badge>
                )}
              </div>

              <div className="flex items-center gap-1">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    moveField(index, index - 1);
                  }}
                  disabled={index === 0}
                  className="h-7 w-7 p-0"
                >
                  ↑
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    moveField(index, index + 1);
                  }}
                  disabled={index === fields.length - 1}
                  className="h-7 w-7 p-0"
                >
                  ↓
                </Button>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={(e) => {
                    e.stopPropagation();
                    removeField(index);
                  }}
                  className="h-7 w-7 p-0 text-red-600 hover:text-red-700"
                >
                  <Trash className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {/* Expanded Content */}
            {expandedIndex === index && (
              <div className="mt-4 space-y-4 pt-4 border-t border-zinc-700">
                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Field Label"
                    placeholder="e.g., Move-in Date"
                    value={field.label}
                    onChange={(e) => updateField(index, { label: e.target.value })}
                    required
                  />
                  <Input
                    label="Field Key"
                    placeholder="e.g., move_in_date"
                    value={field.key}
                    onChange={(e) => updateField(index, { key: e.target.value })}
                    className="font-mono text-sm"
                  />
                </div>

                <div className="grid grid-cols-3 gap-4">
                  <Select
                    label="Field Type"
                    options={fieldTypeOptions}
                    value={field.type}
                    onChange={(e) => updateField(index, { type: e.target.value as CustomFieldType })}
                  />
                  <Select
                    label="Width"
                    options={fieldWidthOptions}
                    value={field.width || 'full'}
                    onChange={(e) => updateField(index, { width: e.target.value as 'full' | 'half' | 'third' })}
                  />
                  <div className="flex items-end">
                    <label className="flex items-center gap-2 pb-2">
                      <input
                        type="checkbox"
                        checked={field.required}
                        onChange={(e) => updateField(index, { required: e.target.checked })}
                        className="rounded border-zinc-600 bg-zinc-800 text-blue-500 focus:ring-blue-500"
                      />
                      <span className="text-sm text-zinc-300">Required</span>
                    </label>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Placeholder"
                    placeholder="Enter placeholder text..."
                    value={field.placeholder || ''}
                    onChange={(e) => updateField(index, { placeholder: e.target.value })}
                  />
                  <Input
                    label="Help Text"
                    placeholder="Additional instructions..."
                    value={field.helpText || ''}
                    onChange={(e) => updateField(index, { helpText: e.target.value })}
                  />
                </div>

                {/* Options for select/multiselect */}
                {needsOptions(field.type) && (
                  <div className="space-y-2">
                    <label className="block text-sm font-semibold text-zinc-300">Options</label>
                    {(field.options || []).map((option, optionIndex) => (
                      <div key={optionIndex} className="flex items-center gap-2">
                        <Input
                          placeholder="Option label"
                          value={option.label}
                          onChange={(e) => updateOption(index, optionIndex, { label: e.target.value })}
                          className="flex-1"
                        />
                        <input
                          type="color"
                          value={option.color || '#3b82f6'}
                          onChange={(e) => updateOption(index, optionIndex, { color: e.target.value })}
                          className="w-10 h-9 rounded border border-zinc-700 bg-zinc-800 cursor-pointer"
                          title="Option color"
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          onClick={() => removeOption(index, optionIndex)}
                          className="text-red-500 hover:text-red-400"
                        >
                          <Trash className="h-4 w-4" />
                        </Button>
                      </div>
                    ))}
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => addOption(index)}
                      leftIcon={<Plus className="h-4 w-4" />}
                    >
                      Add Option
                    </Button>
                  </div>
                )}

                {/* Number constraints */}
                {field.type === 'number' && (
                  <div className="grid grid-cols-3 gap-4">
                    <Input
                      type="number"
                      label="Minimum"
                      value={field.min ?? ''}
                      onChange={(e) => updateField(index, { min: e.target.value ? Number(e.target.value) : undefined })}
                    />
                    <Input
                      type="number"
                      label="Maximum"
                      value={field.max ?? ''}
                      onChange={(e) => updateField(index, { max: e.target.value ? Number(e.target.value) : undefined })}
                    />
                    <Input
                      type="number"
                      label="Step"
                      value={field.step ?? ''}
                      onChange={(e) => updateField(index, { step: e.target.value ? Number(e.target.value) : undefined })}
                    />
                  </div>
                )}

                {/* Text constraints */}
                {(field.type === 'text' || field.type === 'textarea') && (
                  <div className="grid grid-cols-2 gap-4">
                    <Input
                      type="number"
                      label="Min Length"
                      value={field.minLength ?? ''}
                      onChange={(e) => updateField(index, { minLength: e.target.value ? Number(e.target.value) : undefined })}
                    />
                    <Input
                      type="number"
                      label="Max Length"
                      value={field.maxLength ?? ''}
                      onChange={(e) => updateField(index, { maxLength: e.target.value ? Number(e.target.value) : undefined })}
                    />
                  </div>
                )}
              </div>
            )}
          </CardContent>
        </Card>
      ))}

      {fields.length === 0 && (
        <div className="text-center py-8 text-zinc-500 bg-zinc-900 rounded-lg border-2 border-dashed border-zinc-700">
          <p className="mb-2">No custom fields defined</p>
          <p className="text-sm">Add fields to capture additional information</p>
        </div>
      )}

      <Button
        type="button"
        variant="outline"
        onClick={addField}
        leftIcon={<Plus className="h-4 w-4" />}
        className="w-full"
      >
        Add Custom Field
      </Button>
    </div>
  );
}
