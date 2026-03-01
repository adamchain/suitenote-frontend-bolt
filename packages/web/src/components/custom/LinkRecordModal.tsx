import { useState, useMemo } from 'react';
import { Modal, ModalFooter } from '../ui/Modal';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Form';
import { useCustomModules, useCustomModuleRecords, useCreateCustomModuleRelationship } from '../../services/settings.api';
import { useContacts } from '../../services/contacts.api';
import { toast } from '../../stores/notificationStore';
import { MagnifyingGlass, Users, Stack } from '@phosphor-icons/react';
import type { CustomModule } from '@standard/shared';

interface LinkRecordModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** The module name of the source record (e.g., "drivers") */
  sourceModuleName: string;
  /** The ID of the source record */
  sourceRecordId: string;
  /** Display name of the source record for UI */
  sourceRecordName: string;
}

export function LinkRecordModal({
  isOpen,
  onClose,
  sourceModuleName,
  sourceRecordId,
  sourceRecordName,
}: LinkRecordModalProps) {
  const [selectedModuleType, setSelectedModuleType] = useState<string>('');
  const [selectedRecordId, setSelectedRecordId] = useState<string>('');
  const [relationshipLabel, setRelationshipLabel] = useState<string>('');
  const [searchQuery, setSearchQuery] = useState('');

  const { data: customModulesData } = useCustomModules();
  const { data: contactsData } = useContacts({ limit: 100 });
  const createRelationshipMutation = useCreateCustomModuleRelationship(sourceModuleName, sourceRecordId);

  // Get all custom modules except the current one
  const customModules = customModulesData?.modules || [];
  const otherModules = customModules.filter((m) => m.name !== sourceModuleName && m.enabled);

  // Get records for the selected module
  const { data: targetModuleRecords } = useCustomModuleRecords(
    selectedModuleType !== 'contact' ? selectedModuleType : '',
    { limit: 100 }
  );

  // Build module options (Contacts + custom modules)
  const moduleOptions = useMemo(() => {
    const options = [
      { value: 'contact', label: 'Contacts' },
      ...otherModules.map((m) => ({ value: m.name, label: m.pluralLabel })),
    ];
    return options;
  }, [otherModules]);

  // Get records based on selected module type
  const availableRecords = useMemo(() => {
    if (selectedModuleType === 'contact') {
      const contacts = contactsData?.contacts || [];
      return contacts
        .filter((c) => {
          const name = [c.attributes?.firstName, c.attributes?.lastName].filter(Boolean).join(' ') || c.attributes?.email || '';
          return name.toLowerCase().includes(searchQuery.toLowerCase());
        })
        .map((c) => ({
          id: c._id,
          name: [c.attributes?.firstName, c.attributes?.lastName].filter(Boolean).join(' ') || c.attributes?.email || 'Unnamed Contact',
        }));
    } else if (selectedModuleType && targetModuleRecords?.records) {
      const targetModule = customModules.find((m) => m.name === selectedModuleType);
      return targetModuleRecords.records
        .filter((r) => {
          const name = getRecordName(r.data, targetModule);
          return name.toLowerCase().includes(searchQuery.toLowerCase());
        })
        .map((r) => ({
          id: r._id,
          name: getRecordName(r.data, targetModule),
        }));
    }
    return [];
  }, [selectedModuleType, contactsData, targetModuleRecords, customModules, searchQuery]);

  // Helper to get record name from data
  const getRecordName = (data: Record<string, unknown>, module?: CustomModule): string => {
    if (!module) return 'Unknown';
    const nameField = module.fields?.find((f) => f.key === 'name' || f.key === 'title');
    if (nameField && data[nameField.key]) {
      return String(data[nameField.key]);
    }
    // Try common field names
    if (data.name) return String(data.name);
    if (data.title) return String(data.title);
    return 'Unnamed Record';
  };

  const handleSubmit = async () => {
    if (!selectedModuleType || !selectedRecordId) {
      toast.error('Please select a module and a record to link');
      return;
    }

    try {
      await createRelationshipMutation.mutateAsync({
        toEntityType: selectedModuleType,
        toEntityId: selectedRecordId,
        relationshipType: relationshipLabel || 'linked_to',
      });
      toast.success('Records linked successfully');
      handleClose();
    } catch (error) {
      toast.error('Failed to link records');
    }
  };

  const handleClose = () => {
    setSelectedModuleType('');
    setSelectedRecordId('');
    setRelationshipLabel('');
    setSearchQuery('');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="Link Record"
    >
      <div className="space-y-4">
        <div className="bg-zinc-900 rounded-lg p-3 border border-zinc-800">
          <p className="text-sm text-zinc-400">
            Link <span className="text-white font-medium">"{sourceRecordName}"</span> to another record
          </p>
        </div>

        <Select
          label="Select Module"
          value={selectedModuleType}
          onChange={(e) => {
            setSelectedModuleType(e.target.value);
            setSelectedRecordId('');
            setSearchQuery('');
          }}
          options={[
            { value: '', label: 'Choose a module...' },
            ...moduleOptions,
          ]}
        />

        {selectedModuleType && (
          <>
            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">
                Search Records
              </label>
              <div className="relative">
                <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                <Input
                  type="text"
                  placeholder="Search..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-9"
                />
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-zinc-300 mb-1.5">
                Select Record
              </label>
              <div className="max-h-48 overflow-y-auto space-y-1 bg-zinc-900 rounded-lg border border-zinc-800 p-2">
                {availableRecords.length === 0 ? (
                  <p className="text-sm text-zinc-500 text-center py-4">
                    {searchQuery ? 'No records match your search' : 'No records available'}
                  </p>
                ) : (
                  availableRecords.map((record) => (
                    <button
                      key={record.id}
                      type="button"
                      onClick={() => setSelectedRecordId(record.id)}
                      className={`w-full text-left px-3 py-2 rounded-lg text-sm transition-colors flex items-center gap-2 ${
                        selectedRecordId === record.id
                          ? 'bg-white/10 text-white'
                          : 'text-zinc-300 hover:bg-zinc-800'
                      }`}
                    >
                      {selectedModuleType === 'contact' ? (
                        <Users className="h-4 w-4 text-blue-400" />
                      ) : (
                        <Stack className="h-4 w-4 text-violet-400" />
                      )}
                      {record.name}
                    </button>
                  ))
                )}
              </div>
            </div>

            <Input
              label="Relationship Label (optional)"
              placeholder="e.g., drives, owns, assigned_to"
              value={relationshipLabel}
              onChange={(e) => setRelationshipLabel(e.target.value)}
              hint="Describes how these records are related"
            />
          </>
        )}
      </div>

      <ModalFooter>
        <Button type="button" variant="outline" onClick={handleClose}>
          Cancel
        </Button>
        <Button
          onClick={handleSubmit}
          disabled={!selectedModuleType || !selectedRecordId}
          isLoading={createRelationshipMutation.isPending}
        >
          Link Records
        </Button>
      </ModalFooter>
    </Modal>
  );
}
