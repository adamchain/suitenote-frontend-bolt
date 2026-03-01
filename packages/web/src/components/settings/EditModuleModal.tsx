import { useState, useEffect } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Modal, ModalFooter } from '../ui/Modal';
import { Input } from '../ui/Form';
import { Button } from '../ui/Button';
import { Tabs, TabsList, TabsTrigger, TabsContent } from '../ui/Tabs';
import { CustomFieldsEditor } from './CustomFieldsEditor';
import { useUpdateModuleConfig } from '../../services/settings.api';
import { toast } from '../../stores/notificationStore';
import type { ModuleConfig, CustomFieldDefinition } from '@standard/shared';

const moduleSchema = z.object({
  singularLabel: z.string().min(1, 'Singular label is required').max(50),
  pluralLabel: z.string().min(1, 'Plural label is required').max(50),
});

type ModuleFormData = z.infer<typeof moduleSchema>;

interface EditModuleModalProps {
  isOpen: boolean;
  onClose: () => void;
  module: ModuleConfig;
}

export function EditModuleModal({ isOpen, onClose, module }: EditModuleModalProps) {
  const [activeTab, setActiveTab] = useState('labels');
  const [customFields, setCustomFields] = useState<CustomFieldDefinition[]>(module.customFields || []);

  const updateMutation = useUpdateModuleConfig();

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isDirty },
  } = useForm<ModuleFormData>({
    resolver: zodResolver(moduleSchema),
    defaultValues: {
      singularLabel: module.singularLabel,
      pluralLabel: module.pluralLabel,
    },
  });

  useEffect(() => {
    reset({
      singularLabel: module.singularLabel,
      pluralLabel: module.pluralLabel,
    });
    setCustomFields(module.customFields || []);
  }, [module, reset]);

  const onSubmit = async (data: ModuleFormData) => {
    try {
      await updateMutation.mutateAsync({
        moduleId: module.moduleId,
        singularLabel: data.singularLabel,
        pluralLabel: data.pluralLabel,
        customFields,
      });
      toast.success('Module updated successfully');
      onClose();
    } catch (error) {
      toast.error('Failed to update module');
    }
  };

  const handleClose = () => {
    reset();
    setCustomFields(module.customFields || []);
    onClose();
  };

  const hasChanges = isDirty || JSON.stringify(customFields) !== JSON.stringify(module.customFields || []);

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title={`Edit ${module.pluralLabel}`} size="lg">
      <form onSubmit={handleSubmit(onSubmit)}>
        <Tabs value={activeTab} onValueChange={setActiveTab}>
          <TabsList className="mb-4">
            <TabsTrigger value="labels">Labels</TabsTrigger>
            <TabsTrigger value="fields">Custom Fields</TabsTrigger>
          </TabsList>

          <TabsContent value="labels" className="space-y-4">
            <p className="text-sm text-gray-600 mb-4">
              Customize how this module appears throughout the application.
            </p>
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Singular Label"
                placeholder="e.g., Tenant, Patient, Client"
                error={errors.singularLabel?.message}
                required
                {...register('singularLabel')}
              />
              <Input
                label="Plural Label"
                placeholder="e.g., Tenants, Patients, Clients"
                error={errors.pluralLabel?.message}
                required
                {...register('pluralLabel')}
              />
            </div>
            <p className="text-xs text-gray-500">
              These labels will be used in navigation, buttons, and throughout the interface.
            </p>
          </TabsContent>

          <TabsContent value="fields">
            <p className="text-sm text-gray-600 mb-4">
              Add custom fields to capture additional information for each {module.singularLabel.toLowerCase()}.
            </p>
            <CustomFieldsEditor
              fields={customFields}
              onChange={setCustomFields}
            />
          </TabsContent>
        </Tabs>

        <ModalFooter>
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" isLoading={updateMutation.isPending} disabled={!hasChanges}>
            Save Changes
          </Button>
        </ModalFooter>
      </form>
    </Modal>
  );
}
