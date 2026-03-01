import { useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Card, CardHeader, CardTitle, CardContent } from '../ui/Card';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { Select, Input } from '../ui/Form';
import {
  useContactRelationships,
  useCreateContactRelationship,
  useDeleteContactRelationship,
  Relationship,
  useContact
} from '../../services/contacts.api';
import {
  useCustomModules,
  useCustomModuleRecords,
  useCustomModuleRecord,
  CustomModuleRecord
} from '../../services/settings.api';
import { useContacts } from '../../services/contacts.api';
import { toast } from '../../stores/notificationStore';
import {
  Link as LinkIcon,
  Plus,
  Trash,
  Buildings,
  User,
  CaretRight,
  MagnifyingGlass,
} from '@phosphor-icons/react';
import { cn } from '../../lib/utils';

interface RelationshipSectionProps {
  contactId: string;
  /** Compact mode for use in drawers */
  compact?: boolean;
}

// Core entity types that can be linked
const CORE_ENTITY_TYPES = [
  { value: 'contact', label: 'Contact', icon: User },
];

export function RelationshipSection({ contactId, compact = false }: RelationshipSectionProps) {
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedEntityType, setSelectedEntityType] = useState('');
  const [selectedEntityId, setSelectedEntityId] = useState('');
  const [relationshipLabel, setRelationshipLabel] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);

  // Fetch relationships
  const { data: relationships = [], isLoading } = useContactRelationships(contactId);
  const { data: customModulesData } = useCustomModules();

  // Mutations
  const createRelationshipMutation = useCreateContactRelationship();
  const deleteRelationshipMutation = useDeleteContactRelationship();

  // Build entity type options from core types + custom modules
  const entityTypeOptions = useMemo(() => {
    const customModuleOptions = (customModulesData?.modules || [])
      .filter(m => m.enabled)
      .map(m => ({
        value: m.name,
        label: m.singularLabel,
        icon: Buildings,
        isCustomModule: true,
      }));

    return [...CORE_ENTITY_TYPES, ...customModuleOptions];
  }, [customModulesData]);

  // Get the selected entity type info
  const selectedTypeInfo = entityTypeOptions.find(t => t.value === selectedEntityType);
  const isCustomModule = selectedTypeInfo && 'isCustomModule' in selectedTypeInfo && selectedTypeInfo.isCustomModule;

  // Fetch records based on selected entity type
  const { data: contactsData } = useContacts({
    search: searchQuery,
    limit: 20
  });
  const { data: customRecordsData } = useCustomModuleRecords(
    isCustomModule ? selectedEntityType : '',
    { search: searchQuery, limit: 20 }
  );

  // Get available records to link
  const availableRecords = useMemo(() => {
    if (selectedEntityType === 'contact') {
      return (contactsData?.contacts || [])
        .filter(c => c._id !== contactId) // Exclude current contact
        .map(c => ({
          id: c._id,
          name: `${c.attributes.firstName} ${c.attributes.lastName}`,
          subtitle: c.attributes.email || c.attributes.company,
        }));
    } else if (isCustomModule) {
      return (customRecordsData?.records || []).map((r: CustomModuleRecord) => ({
        id: r._id,
        name: getRecordDisplayName(r),
        subtitle: getRecordSubtitle(r),
      }));
    }
    return [];
  }, [selectedEntityType, contactsData, customRecordsData, contactId, isCustomModule]);

  // Helper to get display name from a custom record
  function getRecordDisplayName(record: CustomModuleRecord): string {
    const data = record.data || {};
    return (data.name as string) ||
           (data.title as string) ||
           (data.vehicle_name as string) ||
           (data.company_name as string) ||
           (data.brand_name as string) ||
           `Record ${record._id.slice(-6)}`;
  }

  function getRecordSubtitle(record: CustomModuleRecord): string | undefined {
    const data = record.data || {};
    return (data.email as string) ||
           (data.phone as string) ||
           (data.make as string) ||
           (data.description as string);
  }

  // Get display info for a relationship
  function getRelationshipDisplay(rel: Relationship) {
    const isOutgoing = rel.fromEntityType === 'contact' && rel.fromEntityId === contactId;
    const targetType = isOutgoing ? rel.toEntityType : rel.fromEntityType;
    const targetId = isOutgoing ? rel.toEntityId : rel.fromEntityId;

    // Find type info
    const typeInfo = entityTypeOptions.find(t => t.value === targetType);

    return {
      targetType,
      targetId,
      typeLabel: typeInfo?.label || targetType,
      relationshipType: rel.relationshipType,
      isOutgoing,
    };
  }

  const handleCreateRelationship = async () => {
    if (!selectedEntityId || !selectedEntityType) {
      toast.error('Please select an entity to link');
      return;
    }

    const label = relationshipLabel.trim() || `linked_to_${selectedEntityType}`;

    try {
      await createRelationshipMutation.mutateAsync({
        contactId,
        toEntityType: selectedEntityType,
        toEntityId: selectedEntityId,
        relationshipType: label.toLowerCase().replace(/\s+/g, '_'),
      });
      toast.success('Relationship created');
      setShowAddModal(false);
      resetForm();
    } catch (error: any) {
      toast.error(error?.response?.data?.error?.message || 'Failed to create relationship');
    }
  };

  const handleDeleteRelationship = async (relationshipId: string) => {
    try {
      await deleteRelationshipMutation.mutateAsync({ relationshipId, contactId });
      toast.success('Relationship removed');
      setDeleteConfirm(null);
    } catch {
      toast.error('Failed to remove relationship');
    }
  };

  const resetForm = () => {
    setSelectedEntityType('');
    setSelectedEntityId('');
    setRelationshipLabel('');
    setSearchQuery('');
  };

  // Get link URL for an entity
  function getEntityLink(entityType: string, entityId: string): string {
    if (entityType === 'contact') {
      return `/contacts/${entityId}`;
    }
    // Custom module
    return `/module/${entityType}/${entityId}`;
  }

  // Component to display a single relationship with fetched entity data
  function RelationshipItem({ rel }: { rel: Relationship }) {
    const display = getRelationshipDisplay(rel);
    const isContact = display.targetType === 'contact';

    // Fetch the target entity
    const { data: linkedContact } = useContact(isContact ? display.targetId : '');
    const { data: linkedRecord } = useCustomModuleRecord(
      !isContact ? display.targetType : '',
      !isContact ? display.targetId : ''
    );

    // Get display name
    let entityName = display.typeLabel;
    let entitySubtitle = '';

    if (isContact && linkedContact) {
      entityName = `${linkedContact.attributes.firstName} ${linkedContact.attributes.lastName}`;
      entitySubtitle = linkedContact.attributes.company || linkedContact.attributes.email || '';
    } else if (!isContact && linkedRecord) {
      entityName = getRecordDisplayName(linkedRecord);
      entitySubtitle = getRecordSubtitle(linkedRecord) || '';
    }

    const IconComponent = isContact ? User : Buildings;

    return (
      <div className="flex items-center justify-between p-2 bg-gray-800 rounded-lg group">
        <Link
          to={getEntityLink(display.targetType, display.targetId)}
          className="flex items-center gap-2 flex-1 min-w-0 hover:text-primary-400 transition-colors"
        >
          <div className="h-8 w-8 rounded-full bg-gray-700 flex items-center justify-center flex-shrink-0">
            <IconComponent className="h-4 w-4 text-gray-400" />
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm text-white truncate">{entityName}</p>
            <p className="text-xs text-gray-400 truncate">
              {entitySubtitle || display.relationshipType.replace(/_/g, ' ')}
            </p>
          </div>
          <CaretRight className="h-4 w-4 text-gray-500" />
        </Link>
        <button
          onClick={() => setDeleteConfirm(rel._id)}
          className="p-1 text-gray-500 hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all ml-2"
          title="Remove relationship"
        >
          <Trash className="h-4 w-4" />
        </button>
      </div>
    );
  }

  // Compact version for drawers
  if (compact) {
    return (
      <>
        <div>
          {isLoading ? (
            <div className="flex justify-center py-2">
              <div className="animate-spin rounded-full h-4 w-4 border-2 border-gray-700 border-t-primary-500" />
            </div>
          ) : relationships.length === 0 ? (
            <div className="text-center py-2 text-muted-foreground">
              <p className="text-sm">No relationships yet.</p>
              <Button
                size="sm"
                variant="outline"
                className="mt-2"
                onClick={() => setShowAddModal(true)}
              >
                <Plus className="h-3 w-3 mr-1" />
                Link Record
              </Button>
            </div>
          ) : (
            <div className="space-y-2">
              {relationships.slice(0, 3).map((rel) => (
                <RelationshipItem key={rel._id} rel={rel} />
              ))}
              {relationships.length > 3 && (
                <p className="text-xs text-muted-foreground text-center pt-1">
                  +{relationships.length - 3} more
                </p>
              )}
              <Button
                size="sm"
                variant="ghost"
                className="w-full mt-1"
                onClick={() => setShowAddModal(true)}
              >
                <Plus className="h-3 w-3 mr-1" />
                Add Link
              </Button>
            </div>
          )}
        </div>

        {/* Add Relationship Modal */}
        <Modal
          isOpen={showAddModal}
          onClose={() => {
            setShowAddModal(false);
            resetForm();
          }}
          title="Link to Record"
          size="md"
        >
          <div className="space-y-4">
            <Select
              label="Record Type"
              placeholder="Select type..."
              value={selectedEntityType}
              onChange={(e) => {
                setSelectedEntityType(e.target.value);
                setSelectedEntityId('');
                setSearchQuery('');
              }}
              options={entityTypeOptions.map(t => ({ value: t.value, label: t.label }))}
            />

            {selectedEntityType && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Search {selectedTypeInfo?.label || 'Records'}
                  </label>
                  <div className="relative">
                    <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                    <Input
                      placeholder={`Search ${selectedTypeInfo?.label?.toLowerCase() || 'records'}...`}
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      className="pl-9"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1">
                    Select Record
                  </label>
                  <div className="max-h-48 overflow-y-auto border border-gray-700 rounded-lg">
                    {availableRecords.length === 0 ? (
                      <div className="p-4 text-center text-gray-400 text-sm">
                        No records found
                      </div>
                    ) : (
                      availableRecords.map((record) => (
                        <button
                          key={record.id}
                          onClick={() => setSelectedEntityId(record.id)}
                          className={cn(
                            'w-full px-3 py-2 text-left flex items-center gap-3 hover:bg-gray-700 transition-colors',
                            selectedEntityId === record.id && 'bg-primary-900/30'
                          )}
                        >
                          <div className="h-8 w-8 rounded-full bg-gray-700 flex items-center justify-center flex-shrink-0">
                            <Buildings className="h-4 w-4 text-gray-400" />
                          </div>
                          <div className="min-w-0">
                            <p className="text-sm text-white truncate">{record.name}</p>
                            {record.subtitle && (
                              <p className="text-xs text-gray-400 truncate">{record.subtitle}</p>
                            )}
                          </div>
                          {selectedEntityId === record.id && (
                            <div className="ml-auto h-4 w-4 rounded-full bg-primary-500 flex items-center justify-center">
                              <svg className="h-2.5 w-2.5 text-white" fill="currentColor" viewBox="0 0 12 12">
                                <path d="M3.707 5.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4a1 1 0 00-1.414-1.414L5 6.586 3.707 5.293z" />
                              </svg>
                            </div>
                          )}
                        </button>
                      ))
                    )}
                  </div>
                </div>

                <div>
                  <Input
                    label="Relationship Label (optional)"
                    placeholder={`e.g., works_at, owns, manages`}
                    value={relationshipLabel}
                    onChange={(e) => setRelationshipLabel(e.target.value)}
                  />
                </div>
              </>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="outline"
                onClick={() => {
                  setShowAddModal(false);
                  resetForm();
                }}
              >
                Cancel
              </Button>
              <Button
                onClick={handleCreateRelationship}
                isLoading={createRelationshipMutation.isPending}
                disabled={!selectedEntityType || !selectedEntityId}
              >
                Link Record
              </Button>
            </div>
          </div>
        </Modal>

        {/* Delete Confirmation Modal */}
        <Modal
          isOpen={!!deleteConfirm}
          onClose={() => setDeleteConfirm(null)}
          title="Remove Relationship"
          size="sm"
        >
          <div className="space-y-4">
            <p className="text-gray-300">
              Are you sure you want to remove this relationship?
            </p>
            <div className="flex justify-end gap-2">
              <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
                Cancel
              </Button>
              <Button
                variant="danger"
                onClick={() => deleteConfirm && handleDeleteRelationship(deleteConfirm)}
                isLoading={deleteRelationshipMutation.isPending}
              >
                Remove
              </Button>
            </div>
          </div>
        </Modal>
      </>
    );
  }

  return (
    <>
      <Card>
        <CardHeader className="flex flex-row items-center justify-between">
          <CardTitle className="flex items-center gap-2 text-base">
            <LinkIcon className="h-4 w-4" />
            Relationships
          </CardTitle>
          <Button
            size="sm"
            variant="outline"
            onClick={() => setShowAddModal(true)}
            leftIcon={<Plus className="h-3 w-3" />}
          >
            Link
          </Button>
        </CardHeader>
        <CardContent>
          {isLoading ? (
            <div className="flex justify-center py-4">
              <div className="animate-spin rounded-full h-5 w-5 border-2 border-gray-700 border-t-primary-500" />
            </div>
          ) : relationships.length === 0 ? (
            <div className="text-center py-4 text-gray-400">
              <LinkIcon className="h-8 w-8 mx-auto mb-2 text-gray-600" />
              <p className="text-sm">No relationships yet.</p>
              <p className="text-xs mt-1">Link this contact to companies, brands, or other records.</p>
            </div>
          ) : (
            <div className="space-y-2">
              {relationships.map((rel) => (
                <RelationshipItem key={rel._id} rel={rel} />
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* Add Relationship Modal */}
      <Modal
        isOpen={showAddModal}
        onClose={() => {
          setShowAddModal(false);
          resetForm();
        }}
        title="Link to Record"
        size="md"
      >
        <div className="space-y-4">
          <Select
            label="Record Type"
            placeholder="Select type..."
            value={selectedEntityType}
            onChange={(e) => {
              setSelectedEntityType(e.target.value);
              setSelectedEntityId('');
              setSearchQuery('');
            }}
            options={entityTypeOptions.map(t => ({ value: t.value, label: t.label }))}
          />

          {selectedEntityType && (
            <>
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Search {selectedTypeInfo?.label || 'Records'}
                </label>
                <div className="relative">
                  <MagnifyingGlass className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-gray-500" />
                  <Input
                    placeholder={`Search ${selectedTypeInfo?.label?.toLowerCase() || 'records'}...`}
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    className="pl-9"
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-1">
                  Select Record
                </label>
                <div className="max-h-48 overflow-y-auto border border-gray-700 rounded-lg">
                  {availableRecords.length === 0 ? (
                    <div className="p-4 text-center text-gray-400 text-sm">
                      No records found
                    </div>
                  ) : (
                    availableRecords.map((record) => (
                      <button
                        key={record.id}
                        onClick={() => setSelectedEntityId(record.id)}
                        className={cn(
                          'w-full px-3 py-2 text-left flex items-center gap-3 hover:bg-gray-700 transition-colors',
                          selectedEntityId === record.id && 'bg-primary-900/30'
                        )}
                      >
                        <div className="h-8 w-8 rounded-full bg-gray-700 flex items-center justify-center flex-shrink-0">
                          <Buildings className="h-4 w-4 text-gray-400" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm text-white truncate">{record.name}</p>
                          {record.subtitle && (
                            <p className="text-xs text-gray-400 truncate">{record.subtitle}</p>
                          )}
                        </div>
                        {selectedEntityId === record.id && (
                          <div className="ml-auto h-4 w-4 rounded-full bg-primary-500 flex items-center justify-center">
                            <svg className="h-2.5 w-2.5 text-white" fill="currentColor" viewBox="0 0 12 12">
                              <path d="M3.707 5.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4a1 1 0 00-1.414-1.414L5 6.586 3.707 5.293z" />
                            </svg>
                          </div>
                        )}
                      </button>
                    ))
                  )}
                </div>
              </div>

              <div>
                <Input
                  label="Relationship Label (optional)"
                  placeholder={`e.g., works_at, owns, manages`}
                  value={relationshipLabel}
                  onChange={(e) => setRelationshipLabel(e.target.value)}
                />
                <p className="text-xs text-gray-500 mt-1">
                  Describes how this contact relates to the selected record
                </p>
              </div>
            </>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="outline"
              onClick={() => {
                setShowAddModal(false);
                resetForm();
              }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleCreateRelationship}
              isLoading={createRelationshipMutation.isPending}
              disabled={!selectedEntityType || !selectedEntityId}
            >
              Link Record
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmation Modal */}
      <Modal
        isOpen={!!deleteConfirm}
        onClose={() => setDeleteConfirm(null)}
        title="Remove Relationship"
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-gray-300">
            Are you sure you want to remove this relationship? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteConfirm(null)}>
              Cancel
            </Button>
            <Button
              variant="danger"
              onClick={() => deleteConfirm && handleDeleteRelationship(deleteConfirm)}
              isLoading={deleteRelationshipMutation.isPending}
            >
              Remove
            </Button>
          </div>
        </div>
      </Modal>
    </>
  );
}
