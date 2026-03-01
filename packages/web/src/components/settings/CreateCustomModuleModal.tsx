import { useState, useEffect, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { useQueryClient } from '@tanstack/react-query';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal, ModalFooter } from '../ui/Modal';
import { Input, Select, TextArea } from '../ui/Form';
import { Button } from '../ui/Button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../ui/Tabs';
import { CustomFieldsEditor } from './CustomFieldsEditor';
import { IconPicker, toLucideIconName } from '../ui/IconPicker';
import { useCreateCustomModule, useUpdateCustomModule, useModuleConfigs, useCustomModules, settingsKeys } from '../../services/settings.api';
import { post } from '../../services/api';
import { toast } from '../../stores/notificationStore';
import type { CustomModule, CustomFieldDefinition, CustomRelationshipConfig, CoreModuleId, ModulePreset } from '@standard/shared';
import { CalendarCheck, CaretDown, CaretUp, ChartBar, ChartLineUp, Calendar, ChatCircle, CheckSquare, CurrencyDollar, Envelope, FileText, FolderOpen, GitBranch, Globe, Package, PencilSimple, Plus, Sparkle, SquaresFour, Trash, Users, Wrench } from '@phosphor-icons/react';

const moduleSchema = z.object({
  name: z.string().min(1, 'Internal name is required').max(50).regex(/^[a-z][a-z0-9_]*$/, 'Must be lowercase with underscores'),
  singularLabel: z.string().min(1, 'Singular label is required').max(50),
  pluralLabel: z.string().min(1, 'Plural label is required').max(50),
  description: z.string().max(500).optional(),
  color: z.string().regex(/^#[0-9A-Fa-f]{6}$/).optional(),
  icon: z.string().optional(),
  sortOrder: z.number().optional(),
});

type ModuleFormData = z.infer<typeof moduleSchema>;

const coreModuleInfo: Record<CoreModuleId, { label: string; icon: React.ElementType }> = {
  dashboard: { label: 'Dashboard', icon: SquaresFour },
  emails: { label: 'Emails', icon: Envelope },
  crm: { label: 'CRM', icon: ChartLineUp },
  messages: { label: 'Messages', icon: ChatCircle },
  tools: { label: 'Tools', icon: Wrench },
  forms: { label: 'Forms', icon: FileText },
  financials: { label: 'Financials', icon: CurrencyDollar },
  contacts: { label: 'Contacts', icon: Users },
  assets: { label: 'Assets', icon: Package },
  tasks: { label: 'Tasks', icon: CheckSquare },
  calendar: { label: 'Calendar', icon: Calendar },
  documents: { label: 'Documents', icon: FolderOpen },
  invoices: { label: 'Invoices', icon: CurrencyDollar },
  workflows: { label: 'Workflows', icon: GitBranch },
  reports: { label: 'Reports', icon: ChartBar },
  portal: { label: 'Client Portal', icon: Globe },
  appointments: { label: 'Appointments', icon: CalendarCheck },
  signatures: { label: 'E-Signatures', icon: PencilSimple },
};

interface CreateCustomModuleModalProps {
  isOpen: boolean;
  onClose: () => void;
  module?: CustomModule;
  preset?: ModulePreset;
}

const colorOptions = [
  { value: '#3b82f6', label: 'Blue' },
  { value: '#8b5cf6', label: 'Violet' },
  { value: '#ec4899', label: 'Pink' },
  { value: '#ef4444', label: 'Red' },
  { value: '#f97316', label: 'Orange' },
  { value: '#eab308', label: 'Yellow' },
  { value: '#22c55e', label: 'Green' },
  { value: '#14b8a6', label: 'Teal' },
  { value: '#06b6d4', label: 'Cyan' },
  { value: '#6b7280', label: 'Gray' },
];

const coreRelationshipTargets = [
  { value: 'contacts', label: 'Contacts' },
  { value: 'assets', label: 'Assets' },
  { value: 'tasks', label: 'Tasks' },
  { value: 'invoices', label: 'Invoices' },
  { value: 'documents', label: 'Documents' },
];

const cardinalityOptions = [
  { value: 'one_to_one', label: 'One to One' },
  { value: 'one_to_many', label: 'One to Many' },
  { value: 'many_to_many', label: 'Many to Many' },
];

export function CreateCustomModuleModal({ isOpen, onClose, module, preset }: CreateCustomModuleModalProps) {
  const [activeTab, setActiveTab] = useState('basic');
  const [customFields, setCustomFields] = useState<CustomFieldDefinition[]>(module?.fields || []);
  const [relationships, setRelationships] = useState<CustomRelationshipConfig[]>(module?.allowedRelationships || []);
  const [selectedIcon, setSelectedIcon] = useState(
    module?.icon || preset?.icon ? toLucideIconName(module?.icon || preset?.icon || 'layers') : 'Layers'
  );
  const [selectedPosition, setSelectedPosition] = useState<string>('end');

  // AI state
  const [aiPrompt, setAiPrompt] = useState('');
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [showAiSection, setShowAiSection] = useState(true);
  const [aiClarifyingQuestion, setAiClarifyingQuestion] = useState<string | null>(null);
  const [aiClarifyingResponse, setAiClarifyingResponse] = useState('');

  const queryClient = useQueryClient();
  const createMutation = useCreateCustomModule();
  const updateMutation = useUpdateCustomModule();
  const { data: moduleConfigsData } = useModuleConfigs();
  const { data: customModulesData } = useCustomModules();
  const isEditing = !!module;
  const isFromPreset = !module && !!preset;

  // Combine core modules with custom modules for relationship targets
  const relationshipTargetOptions = useMemo(() => {
    const customModules = customModulesData?.modules || [];
    const customOptions = customModules
      .filter(m => m._id !== module?._id) // Exclude current module being edited
      .map(m => ({ value: m.name, label: m.pluralLabel }));

    return [...coreRelationshipTargets, ...customOptions];
  }, [customModulesData, module]);

  const positionOptions = useMemo(() => {
    const options: Array<{ value: string; label: string; sortOrder: number }> = [];
    const moduleConfigs = moduleConfigsData?.modules || [];
    const customModules = customModulesData?.modules || [];

    moduleConfigs
      .filter((m) => m.enabled)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .forEach((config) => {
        const info = coreModuleInfo[config.moduleId];
        options.push({
          value: `after_${config.moduleId}`,
          label: `After ${config.pluralLabel || info?.label}`,
          sortOrder: config.sortOrder,
        });
      });

    customModules
      .filter((m) => m.enabled && m._id !== module?._id)
      .sort((a, b) => a.sortOrder - b.sortOrder)
      .forEach((m) => {
        options.push({
          value: `after_custom_${m.name}`,
          label: `After ${m.pluralLabel}`,
          sortOrder: m.sortOrder,
        });
      });

    options.push({ value: 'end', label: 'At the end of sidebar', sortOrder: 999 });
    return options;
  }, [moduleConfigsData, customModulesData, module]);

  const {
    register,
    handleSubmit,
    reset,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ModuleFormData>({
    resolver: zodResolver(moduleSchema),
    defaultValues: {
      name: module?.name || '',
      singularLabel: module?.singularLabel || '',
      pluralLabel: module?.pluralLabel || '',
      description: module?.description || '',
      color: module?.color || '#3b82f6',
      icon: module?.icon || 'layers',
      sortOrder: module?.sortOrder,
    },
  });

  const selectedColor = watch('color');

  useEffect(() => {
    if (module) {
      reset({
        name: module.name,
        singularLabel: module.singularLabel,
        pluralLabel: module.pluralLabel,
        description: module.description || '',
        color: module.color || '#3b82f6',
        icon: module.icon || 'layers',
        sortOrder: module.sortOrder,
      });
      setCustomFields(module.fields || []);
      setRelationships(module.allowedRelationships || []);
      setSelectedIcon(module.icon ? toLucideIconName(module.icon) : 'Layers');
      setSelectedPosition('end');
    } else if (preset) {
      reset({
        name: preset.name,
        singularLabel: preset.singularLabel,
        pluralLabel: preset.pluralLabel,
        description: preset.description || '',
        color: preset.color || '#3b82f6',
        icon: preset.icon || 'layers',
        sortOrder: preset.sortOrder,
      });
      setCustomFields(preset.fields || []);
      setRelationships(preset.relationships || []);
      setSelectedIcon(preset.icon ? toLucideIconName(preset.icon) : 'Layers');
      setSelectedPosition('end');
    } else {
      reset({
        name: '',
        singularLabel: '',
        pluralLabel: '',
        description: '',
        color: '#3b82f6',
        icon: 'layers',
      });
      setCustomFields([]);
      setRelationships([]);
      setSelectedIcon('Layers');
      setSelectedPosition('end');
    }
    setAiPrompt('');
    setAiClarifyingQuestion(null);
    setAiClarifyingResponse('');
    setShowAiSection(true);
  }, [module, preset, reset]);

  const singularLabel = watch('singularLabel');
  useEffect(() => {
    if (!isEditing && !preset && singularLabel) {
      const generatedName = singularLabel.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
      setValue('name', generatedName);
    }
  }, [singularLabel, isEditing, preset, setValue]);

  useEffect(() => {
    if (!isEditing && singularLabel && !watch('pluralLabel')) {
      setValue('pluralLabel', singularLabel + 's');
    }
  }, [singularLabel, isEditing, setValue, watch]);

  const calculateSortOrder = (): number => {
    const moduleConfigs = moduleConfigsData?.modules || [];
    const customModules = customModulesData?.modules || [];

    if (selectedPosition === 'end') {
      const maxCore = Math.max(...moduleConfigs.map((m) => m.sortOrder), 0);
      const maxCustom = Math.max(...customModules.map((m) => m.sortOrder), 0);
      return Math.max(maxCore, maxCustom) + 1;
    }

    if (selectedPosition.startsWith('after_custom_')) {
      const moduleName = selectedPosition.replace('after_custom_', '');
      const targetModule = customModules.find((m) => m.name === moduleName);
      if (targetModule) return targetModule.sortOrder + 0.5;
    }

    if (selectedPosition.startsWith('after_')) {
      const moduleId = selectedPosition.replace('after_', '');
      const targetConfig = moduleConfigs.find((m) => m.moduleId === moduleId);
      if (targetConfig) return targetConfig.sortOrder + 0.5;
    }

    return 100;
  };

  // AI Module Generation
  const handleAiGenerate = async () => {
    if (!aiPrompt.trim()) {
      toast.error('Please describe the module you want to create');
      return;
    }

    setIsAiGenerating(true);
    setAiClarifyingQuestion(null);

    try {
      // Pass existing custom modules so AI knows what's available for relationships
      const existingModules = (customModulesData?.modules || []).map(m => ({
        name: m.name,
        singularLabel: m.singularLabel,
        pluralLabel: m.pluralLabel,
      }));

      const result = await post<{
        needsClarification?: boolean;
        question?: string;
        module?: {
          name?: string;
          singularLabel?: string;
          pluralLabel?: string;
          description?: string;
          color?: string;
          icon?: string;
          fields?: CustomFieldDefinition[];
          relationships?: CustomRelationshipConfig[];
        };
      }>('/ai/generate-module', {
        prompt: aiPrompt,
        clarifyingResponse: aiClarifyingResponse || undefined,
        existingModules,
      });

      if (result.needsClarification) {
        setAiClarifyingQuestion(result.question || 'Could you provide more details?');
        setAiClarifyingResponse('');
      } else if (result.module) {
        const m = result.module;
        if (m.name) setValue('name', m.name);
        if (m.singularLabel) setValue('singularLabel', m.singularLabel);
        if (m.pluralLabel) setValue('pluralLabel', m.pluralLabel);
        if (m.description) setValue('description', m.description);
        if (m.color) setValue('color', m.color);
        if (m.icon) setSelectedIcon(toLucideIconName(m.icon));

        // Transform AI fields - ensure options are in {value, label} format
        if (m.fields && m.fields.length > 0) {
          const transformedFields = m.fields.map(field => ({
            ...field,
            options: field.options?.map(opt =>
              typeof opt === 'string'
                ? { value: opt.toLowerCase().replace(/\s+/g, '_'), label: opt }
                : opt
            ),
          }));
          setCustomFields(transformedFields as CustomFieldDefinition[]);
        }

        if (m.relationships && m.relationships.length > 0) setRelationships(m.relationships);

        toast.success('Module configured! Review and adjust as needed.');
        setShowAiSection(false);
        setAiClarifyingQuestion(null);
      }
    } catch (error) {
      console.error('AI generation error:', error);
      toast.error('Failed to generate module. Please try again or configure manually.');
    } finally {
      setIsAiGenerating(false);
    }
  };

  const handleAiClarifyingSubmit = () => {
    if (aiClarifyingResponse.trim()) {
      handleAiGenerate();
    }
  };

  const onSubmit = async (data: ModuleFormData) => {
    try {
      const sortOrder = calculateSortOrder();

      if (isEditing) {
        await updateMutation.mutateAsync({
          id: module._id,
          ...data,
          icon: selectedIcon,
          sortOrder,
          fields: customFields,
          allowedRelationships: relationships,
        });
        toast.success('Module updated');
      } else {
        await createMutation.mutateAsync({
          ...data,
          icon: selectedIcon,
          sortOrder,
          fields: customFields,
          allowedRelationships: relationships,
        });

        // Wait for queries to refetch so sidebar updates immediately
        await Promise.all([
          queryClient.refetchQueries({ queryKey: settingsKeys.customModules() }),
          queryClient.refetchQueries({ queryKey: settingsKeys.enabledModules() }),
        ]);

        toast.success('Module created');
      }
      onClose();
    } catch {
      toast.error(isEditing ? 'Failed to update module' : 'Failed to create module');
    }
  };

  const handleClose = () => {
    reset();
    setCustomFields([]);
    setRelationships([]);
    setActiveTab('basic');
    setAiPrompt('');
    setAiClarifyingQuestion(null);
    setAiClarifyingResponse('');
    onClose();
  };

  const addRelationship = () => {
    setRelationships([
      ...relationships,
      { targetModuleId: 'contacts', relationshipType: '', label: '', cardinality: 'one_to_many' },
    ]);
  };

  const updateRelationship = (index: number, updates: Partial<CustomRelationshipConfig>) => {
    const updated = [...relationships];
    updated[index] = { ...updated[index], ...updates };
    setRelationships(updated);
  };

  const removeRelationship = (index: number) => {
    setRelationships(relationships.filter((_, i) => i !== index));
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title={isEditing ? `Edit ${module.pluralLabel}` : isFromPreset ? `Create: ${preset?.pluralLabel}` : 'Create Module'}
      size="xl"
    >
      <form onSubmit={handleSubmit(onSubmit)}>
        {/* AI Section */}
        {!isEditing && (
          <div className="mb-6 border border-primary/20 rounded-lg bg-primary/5 overflow-hidden dark:border-blue-500/30 dark:bg-blue-500/10">
            <button
              type="button"
              onClick={() => setShowAiSection(!showAiSection)}
              className="w-full flex items-center justify-between px-4 py-3 hover:bg-primary/5 dark:hover:bg-blue-500/10 transition-colors text-foreground"
            >
              <div className="flex items-center gap-2">
                <Sparkle className="h-5 w-5 text-primary" weight="fill" />
                <span className="text-sm font-medium">AI Module Builder</span>
                <span className="text-xs text-primary bg-primary/10 dark:bg-blue-500/20 px-2 py-0.5 rounded-full">
                  Describe what you need
                </span>
              </div>
              {showAiSection ? (
                <CaretUp className="h-4 w-4 text-primary" />
              ) : (
                <CaretDown className="h-4 w-4 text-primary" />
              )}
            </button>

            {showAiSection && (
              <div className="px-4 pb-4 space-y-3">
                {aiClarifyingQuestion ? (
                  <div className="space-y-3">
                    <div className="p-3 bg-muted/50 rounded-lg border border-border dark:bg-zinc-900 dark:border-zinc-700">
                      <p className="text-sm text-foreground dark:text-zinc-300">
                        <span className="font-medium text-primary">AI: </span>
                        {aiClarifyingQuestion}
                      </p>
                    </div>
                    <textarea
                      value={aiClarifyingResponse}
                      onChange={(e) => setAiClarifyingResponse(e.target.value)}
                      placeholder="Your answer..."
                      rows={2}
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary dark:bg-zinc-900 dark:border-zinc-700 dark:text-white dark:placeholder:text-zinc-500"
                    />
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleAiClarifyingSubmit}
                        isLoading={isAiGenerating}
                        disabled={!aiClarifyingResponse.trim()}
                      >
                        Continue
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setAiClarifyingQuestion(null);
                          setAiClarifyingResponse('');
                        }}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                ) : (
                  <>
                    <textarea
                      value={aiPrompt}
                      onChange={(e) => setAiPrompt(e.target.value)}
                      placeholder="Describe the module you want to create. For example: 'A module to track maintenance requests with fields for description, priority, status, due date, assigned technician, and related property.'"
                      rows={3}
                      className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary dark:bg-zinc-900 dark:border-zinc-700 dark:text-white dark:placeholder:text-zinc-500"
                    />
                    <div className="flex items-center justify-between">
                      <p className="text-xs text-muted-foreground">
                        AI will configure fields, relationships, and settings.
                      </p>
                      <Button
                        type="button"
                        size="sm"
                        onClick={handleAiGenerate}
                        isLoading={isAiGenerating}
                        disabled={!aiPrompt.trim()}
                        leftIcon={<Sparkle className="h-4 w-4" />}
                      >
                        Generate Module
                      </Button>
                    </div>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="basic">Basic Info</TabsTrigger>
            <TabsTrigger value="fields">Fields ({customFields.length})</TabsTrigger>
            <TabsTrigger value="relationships">Relationships ({relationships.length})</TabsTrigger>
          </TabsList>

          <TabsContent value="basic" className="space-y-4">
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Singular Label"
                placeholder="e.g., Horse, Property, Vehicle"
                error={errors.singularLabel?.message}
                required
                {...register('singularLabel')}
              />
              <Input
                label="Plural Label"
                placeholder="e.g., Horses, Properties, Vehicles"
                error={errors.pluralLabel?.message}
                required
                {...register('pluralLabel')}
              />
            </div>

            <Input
              label="Internal Name"
              placeholder="e.g., horse, property, vehicle"
              error={errors.name?.message}
              required
              disabled={isEditing}
              className="font-mono"
              {...register('name')}
            />
            <p className="text-xs text-muted-foreground -mt-2">
              Used in database and API. Lowercase with underscores only.
            </p>

            <TextArea
              label="Description"
              placeholder="Describe what this module is used for..."
              rows={2}
              error={errors.description?.message}
              {...register('description')}
            />

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Icon</label>
              <IconPicker
                value={selectedIcon}
                onChange={setSelectedIcon}
                color={selectedColor || '#3b82f6'}
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Color</label>
              <div className="flex flex-wrap gap-2">
                {colorOptions.map((color) => (
                  <button
                    key={color.value}
                    type="button"
                    className={`w-8 h-8 rounded-full border-2 transition-all ${
                      selectedColor === color.value
                        ? 'border-foreground dark:border-white scale-110 ring-2 ring-primary/30'
                        : 'border-border dark:border-transparent hover:scale-105'
                    }`}
                    style={{ backgroundColor: color.value }}
                    onClick={() => setValue('color', color.value)}
                    title={color.label}
                  />
                ))}
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-foreground mb-2">Sidebar Position</label>
              <select
                value={selectedPosition}
                onChange={(e) => setSelectedPosition(e.target.value)}
                className="w-full px-3 py-2 bg-background border border-border rounded-lg text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
              >
                {positionOptions.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
            </div>
          </TabsContent>

          <TabsContent value="fields">
            <p className="text-sm text-muted-foreground mb-4">
              Define the fields for each record in this module.
            </p>
            <CustomFieldsEditor
              fields={customFields}
              onChange={setCustomFields}
            />
          </TabsContent>

          <TabsContent value="relationships" className="space-y-4">
            <div className="text-sm text-muted-foreground mb-4 space-y-2">
              <p>
                Configure how this module relates to other modules. For example, if you have a "Vehicles" module, you can link it to Contacts so each vehicle has an owner.
              </p>
              <div className="bg-muted/50 rounded-lg p-3 border border-border text-xs space-y-1.5 text-foreground">
                <p><strong className="text-foreground">Related Module:</strong> Which module do you want to connect to? (e.g., link Vehicles to Contacts)</p>
                <p><strong className="text-foreground">Cardinality:</strong> How many records can be linked?</p>
                <ul className="ml-4 space-y-0.5 text-muted-foreground">
                  <li>• <em>One to One</em> — Each record links to exactly one other record (e.g., one employee has one parking spot)</li>
                  <li>• <em>One to Many</em> — One record links to many others (e.g., one company has many employees)</li>
                  <li>• <em>Many to Many</em> — Records can link to multiple others on both sides (e.g., students enrolled in multiple courses)</li>
                </ul>
                <p><strong className="text-foreground">Relationship Type:</strong> An internal name describing the connection (e.g., "works_at", "owns", "assigned_to")</p>
                <p><strong className="text-foreground">Display Label:</strong> What users see in the interface (e.g., "Employee", "Owner", "Assigned Contact")</p>
              </div>
            </div>

            {relationships.map((rel, index) => (
              <div key={index} className="p-4 border border-border rounded-lg bg-muted/30 dark:bg-zinc-900 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-medium text-foreground">Relationship {index + 1}</h4>
                  <button
                    type="button"
                    onClick={() => removeRelationship(index)}
                    className="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-destructive transition-colors"
                  >
                    <Trash className="h-4 w-4" />
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <Select
                    label="Related Module"
                    options={relationshipTargetOptions}
                    value={rel.targetModuleId}
                    onChange={(e) => updateRelationship(index, { targetModuleId: e.target.value })}
                  />
                  <Select
                    label="Cardinality"
                    options={cardinalityOptions}
                    value={rel.cardinality}
                    onChange={(e) => updateRelationship(index, { cardinality: e.target.value as 'one_to_one' | 'one_to_many' | 'many_to_many' })}
                  />
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <Input
                    label="Relationship Type"
                    placeholder="e.g., tenant_of, belongs_to"
                    value={rel.relationshipType}
                    onChange={(e) => updateRelationship(index, { relationshipType: e.target.value })}
                  />
                  <Input
                    label="Display Label"
                    placeholder="e.g., Tenant, Owner"
                    value={rel.label}
                    onChange={(e) => updateRelationship(index, { label: e.target.value })}
                  />
                </div>
              </div>
            ))}

            {relationships.length === 0 && (
              <div className="text-center py-8 text-muted-foreground bg-muted/30 rounded-lg border border-dashed border-border">
                <p className="mb-1">No relationships defined yet</p>
                <p className="text-sm">Click "Add Relationship" to link this module to Contacts, Assets, or other modules</p>
              </div>
            )}

            <Button
              type="button"
              variant="outline"
              onClick={addRelationship}
              className="w-full"
              leftIcon={<Plus className="h-4 w-4" />}
            >
              Add Relationship
            </Button>
          </TabsContent>
        </Tabs>

        <ModalFooter>
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            type="submit"
            isLoading={createMutation.isPending || updateMutation.isPending}
          >
            {isEditing ? 'Save Changes' : 'Create Module'}
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
