import { useState, useMemo, useEffect } from 'react';
import {
  useCalculatorTemplates,
  useCalculatorPresets,
  useCreateCalculatorTemplate,
  useDeleteCalculatorTemplate,
  evaluateFormula,
  formatCalculatorValue,
  type CalculatorPreset,
  type CalculatorTemplate,
} from '../services/calculator.api';
import { useContacts } from '../services/contacts.api';
import { toast } from '../stores/notificationStore';
import { ArrowsClockwise, Calculator, CaretDown, CaretRight, Copy, FloppyDisk, Trash, Users, X } from '@phosphor-icons/react';
import { ModulePage } from '../components/modules/_shared';
import { Card } from '../components/ui/Card';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Form';
import { Modal } from '../components/ui/Modal';

export default function CalculatorPage() {
  const { data: templates, isLoading: templatesLoading } = useCalculatorTemplates();
  const { data: presets } = useCalculatorPresets();
  const { data: contactsData } = useContacts({ limit: 100 });
  const createTemplate = useCreateCalculatorTemplate();
  const deleteTemplate = useDeleteCalculatorTemplate();

  const [selectedTemplate, setSelectedTemplate] = useState<CalculatorTemplate | CalculatorPreset | null>(null);
  const [values, setValues] = useState<Record<string, number>>({});
  const [showPresets, setShowPresets] = useState(true);
  const [showSaved, setShowSaved] = useState(true);
  const [showContactPicker, setShowContactPicker] = useState(false);
  const [selectedContact, setSelectedContact] = useState<string | null>(null);
  const [saveName, setSaveName] = useState('');
  const [showSaveDialog, setShowSaveDialog] = useState(false);

  // Group presets by category
  const presetsByCategory = useMemo(() => {
    if (!presets) return {};
    return presets.reduce((acc, preset) => {
      const cat = preset.category || 'Other';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(preset);
      return acc;
    }, {} as Record<string, CalculatorPreset[]>);
  }, [presets]);

  // Group templates by category
  const templatesByCategory = useMemo(() => {
    if (!templates) return {};
    return templates.reduce((acc, template) => {
      const cat = template.category || 'My Calculators';
      if (!acc[cat]) acc[cat] = [];
      acc[cat].push(template);
      return acc;
    }, {} as Record<string, CalculatorTemplate[]>);
  }, [templates]);

  // Initialize values when template changes
  useEffect(() => {
    if (selectedTemplate) {
      const initial: Record<string, number> = {};
      selectedTemplate.fields.forEach((field) => {
        if (field.type !== 'formula') {
          initial[field.key] = field.defaultValue ?? 0;
        }
      });
      setValues(initial);
    }
  }, [selectedTemplate]);

  // Calculate all formula values
  const calculatedValues = useMemo(() => {
    if (!selectedTemplate) return {};

    const result: Record<string, number> = { ...values };

    // Multiple passes to handle dependent formulas
    for (let pass = 0; pass < 3; pass++) {
      selectedTemplate.fields.forEach((field) => {
        if (field.type === 'formula' && field.formula) {
          result[field.key] = evaluateFormula(field.formula, result);
        }
      });
    }

    return result;
  }, [selectedTemplate, values]);

  const handleValueChange = (key: string, value: string) => {
    const num = parseFloat(value) || 0;
    setValues((prev) => ({ ...prev, [key]: num }));
  };

  const handleSelectTemplate = (template: CalculatorTemplate | CalculatorPreset) => {
    setSelectedTemplate(template);
    setSelectedContact(null);
  };

  const handleSaveTemplate = async () => {
    if (!selectedTemplate || !saveName.trim()) return;

    try {
      await createTemplate.mutateAsync({
        name: saveName,
        description: selectedTemplate.description,
        category: 'My Calculators',
        fields: selectedTemplate.fields,
        isShared: true,
      });
      toast.success('Calculator saved');
      setShowSaveDialog(false);
      setSaveName('');
    } catch {
      toast.error('Failed to save calculator');
    }
  };

  const handleDeleteTemplate = async (id: string) => {
    if (!confirm('Delete this calculator?')) return;
    try {
      await deleteTemplate.mutateAsync(id);
      if (selectedTemplate && '_id' in selectedTemplate && selectedTemplate._id === id) {
        setSelectedTemplate(null);
      }
      toast.success('Calculator deleted');
    } catch {
      toast.error('Failed to delete calculator');
    }
  };

  const handleReset = () => {
    if (selectedTemplate) {
      const initial: Record<string, number> = {};
      selectedTemplate.fields.forEach((field) => {
        if (field.type !== 'formula') {
          initial[field.key] = field.defaultValue ?? 0;
        }
      });
      setValues(initial);
    }
  };

  const handleCopyResults = () => {
    if (!selectedTemplate) return;
    const text = selectedTemplate.fields
      .map((f) => `${f.label}: ${formatCalculatorValue(calculatedValues[f.key] ?? 0, f.format, f.decimals)}`)
      .join('\n');
    navigator.clipboard.writeText(text);
    toast.success('Results copied to clipboard');
  };

  const contacts = contactsData?.contacts || [];

  return (
    <ModulePage title="Calculator">
      <div className="flex-1 min-h-0 overflow-y-auto p-8 flex gap-6">
        {/* Sidebar - Template Selection */}
        <Card className="w-72 flex-shrink-0 overflow-hidden flex flex-col p-0">
          <div className="p-4 border-b border-border">
            <h2 className="font-semibold text-foreground flex items-center gap-2">
              <Calculator className="h-5 w-5 text-muted-foreground" />
              Calculators
            </h2>
          </div>

          <div className="flex-1 overflow-y-auto p-3 space-y-4">
            {/* Preset Templates */}
            <div>
              <button
                onClick={() => setShowPresets(!showPresets)}
                className="flex items-center gap-2 w-full text-left text-sm font-medium text-muted-foreground hover:text-foreground mb-2"
              >
                {showPresets ? <CaretDown className="h-4 w-4" /> : <CaretRight className="h-4 w-4" />}
                Templates
              </button>
              {showPresets && (
                <div className="space-y-3">
                  {Object.entries(presetsByCategory).map(([category, categoryPresets]) => (
                    <div key={category}>
                      <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-2 mb-1">
                        {category}
                      </p>
                      <div className="space-y-0.5">
                        {categoryPresets.map((preset) => (
                          <button
                            key={preset.id}
                            onClick={() => handleSelectTemplate(preset)}
                            className={`w-full text-left px-3 py-2 rounded-md text-sm transition-colors ${
                              selectedTemplate && 'id' in selectedTemplate && selectedTemplate.id === preset.id
                                ? 'bg-muted text-foreground'
                                : 'text-muted-foreground hover:bg-muted'
                            }`}
                          >
                            {preset.name}
                          </button>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Saved Templates */}
            <div>
              <button
                onClick={() => setShowSaved(!showSaved)}
                className="flex items-center gap-2 w-full text-left text-sm font-medium text-muted-foreground hover:text-foreground mb-2"
              >
                {showSaved ? <CaretDown className="h-4 w-4" /> : <CaretRight className="h-4 w-4" />}
                My Calculators
              </button>
              {showSaved && (
                <div className="space-y-0.5">
                  {templatesLoading ? (
                    <p className="text-sm text-muted-foreground px-2">Loading...</p>
                  ) : templates && templates.length > 0 ? (
                    Object.entries(templatesByCategory).map(([category, categoryTemplates]) => (
                      <div key={category}>
                        {category !== 'My Calculators' && (
                          <p className="text-xs font-medium text-muted-foreground uppercase tracking-wider px-2 mb-1 mt-2">
                            {category}
                          </p>
                        )}
                        {categoryTemplates.map((template) => (
                          <div
                            key={template._id}
                            className={`group flex items-center justify-between px-3 py-2 rounded-md text-sm transition-colors ${
                              selectedTemplate && '_id' in selectedTemplate && selectedTemplate._id === template._id
                                ? 'bg-muted text-foreground'
                                : 'text-muted-foreground hover:bg-muted'
                            }`}
                          >
                            <button
                              onClick={() => handleSelectTemplate(template)}
                              className="flex-1 text-left"
                            >
                              {template.name}
                            </button>
                            <Button
                              variant="ghost"
                              size="sm"
                              className="opacity-0 group-hover:opacity-100 p-1 text-destructive hover:text-destructive hover:bg-destructive/10"
                              onClick={() => handleDeleteTemplate(template._id)}
                            >
                              <Trash className="h-3.5 w-3.5" />
                            </Button>
                          </div>
                        ))}
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground px-2">No saved calculators yet</p>
                  )}
                </div>
              )}
            </div>
          </div>
        </Card>

        {/* Main Calculator Area */}
        <div className="flex-1 min-w-0 flex flex-col min-h-0">
          {selectedTemplate ? (
            <Card className="h-full flex flex-col p-0 overflow-hidden">
              {/* Header */}
              <div className="p-4 border-b border-border flex items-center justify-between flex-shrink-0">
                <div>
                  <h1 className="text-lg font-semibold text-foreground">{selectedTemplate.name}</h1>
                  {selectedTemplate.description && (
                    <p className="text-sm text-muted-foreground mt-0.5">{selectedTemplate.description}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant={showContactPicker ? 'secondary' : 'outline'}
                    size="sm"
                    onClick={() => setShowContactPicker(!showContactPicker)}
                    leftIcon={<Users className="h-4 w-4" />}
                  >
                    {selectedContact ? 'Change Contact' : 'Link Contact'}
                  </Button>
                  <Button variant="outline" size="icon" onClick={handleReset} title="Reset values">
                    <ArrowsClockwise className="h-4 w-4" />
                  </Button>
                  <Button variant="outline" size="icon" onClick={handleCopyResults} title="Copy results">
                    <Copy className="h-4 w-4" />
                  </Button>
                  <Button
                    size="sm"
                    onClick={() => {
                      setSaveName(selectedTemplate.name);
                      setShowSaveDialog(true);
                    }}
                    leftIcon={<FloppyDisk className="h-4 w-4" />}
                  >
                    Save
                  </Button>
                </div>
              </div>

              {/* Contact Picker */}
              {showContactPicker && (
                <div className="p-4 border-b border-border bg-muted/50">
                  <div className="flex items-center justify-between mb-2">
                    <p className="text-sm font-medium text-foreground">Select a contact to pull in data</p>
                    <Button variant="ghost" size="icon" onClick={() => setShowContactPicker(false)}>
                      <X className="h-4 w-4 text-muted-foreground" />
                    </Button>
                  </div>
                  <div className="flex flex-wrap gap-2 max-h-32 overflow-y-auto">
                    {contacts.map((contact) => {
                      const name = [contact.attributes?.firstName, contact.attributes?.lastName]
                        .filter(Boolean)
                        .join(' ') || contact.attributes?.email || 'Contact';
                      return (
                        <Button
                          key={contact._id}
                          variant={selectedContact === contact._id ? 'primary' : 'outline'}
                          size="sm"
                          className="rounded-full"
                          onClick={() => {
                            setSelectedContact(contact._id);
                            setShowContactPicker(false);
                          }}
                        >
                          {name}
                        </Button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Calculator Fields */}
              <div className="flex-1 overflow-y-auto p-6">
                <div className="max-w-lg mx-auto space-y-4">
                  {selectedTemplate.fields.map((field) => {
                    const isFormula = field.type === 'formula';
                    const value = calculatedValues[field.key] ?? 0;

                    return (
                      <div key={field.key} className="space-y-1">
                        <label className="block text-sm font-medium text-foreground">
                          {field.label}
                          {isFormula && (
                            <span className="ml-2 text-xs font-normal text-muted-foreground">(calculated)</span>
                          )}
                        </label>
                        {isFormula ? (
                          <div className="px-4 py-3 bg-muted rounded-lg border border-border">
                            <span className="text-xl font-semibold text-foreground">
                              {formatCalculatorValue(value, field.format, field.decimals)}
                            </span>
                          </div>
                        ) : (
                          <div className="relative">
                            {field.type === 'currency' && (
                              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground">$</span>
                            )}
                            <input
                              type="number"
                              value={values[field.key] ?? field.defaultValue ?? ''}
                              onChange={(e) => handleValueChange(field.key, e.target.value)}
                              className={`w-full px-4 py-2.5 rounded-lg border border-input bg-background text-foreground text-lg focus:outline-none focus:ring-2 focus:ring-ring ${
                                field.type === 'currency' ? 'pl-7' : ''
                              }`}
                              step={field.type === 'percentage' ? '0.1' : '1'}
                            />
                            {field.type === 'percentage' && (
                              <span className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">%</span>
                            )}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </Card>
          ) : (
            <Card className="h-full flex items-center justify-center p-12">
              <div className="text-center">
                <Calculator className="mx-auto h-12 w-12 text-muted-foreground" />
                <h2 className="mt-4 text-lg font-medium text-foreground">Select a Calculator</h2>
                <p className="mt-2 text-sm text-muted-foreground max-w-sm">
                  Choose from preset templates or create your own custom financial calculator.
                </p>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* Save Dialog */}
      <Modal isOpen={showSaveDialog} onClose={() => setShowSaveDialog(false)} title="Save Calculator">
        <div className="p-6">
          <Input
            label="Calculator name"
            value={saveName}
            onChange={(e) => setSaveName(e.target.value)}
            placeholder="Calculator name"
            className="mb-6"
          />
          <div className="flex justify-end gap-3">
            <Button variant="outline" onClick={() => setShowSaveDialog(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveTemplate}
              disabled={!saveName.trim() || createTemplate.isPending}
              isLoading={createTemplate.isPending}
            >
              Save
            </Button>
          </div>
        </div>
      </Modal>
    </ModulePage>
  );
}
