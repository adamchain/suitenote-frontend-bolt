import { useState, useMemo } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  useCustomModules,
  useCustomModuleRecord,
  useCustomModuleRecordRelationships,
  useDeleteCustomModuleRecord,
  useDeleteCustomModuleRelationship,
  CustomModuleRelationship,
} from '../../services/settings.api';
import { useContact, useContacts } from '../../services/contacts.api';
import { Button } from '../../components/ui/Button';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { CreateRecordModal, LinkRecordModal } from '../../components/custom';
import { PageHeader, PageHeaderAction } from '../../components/page-sections';
import { ComposeEmailModal } from '../emails/ComposeEmailModal';
import { toast } from '../../stores/notificationStore';
import { formatRelativeTime, cn } from '../../lib/utils';
import {
  CaretRight,
  Clock,
  Envelope,
  Link as LinkIcon,
  Pencil,
  Plus,
  Stack,
  Trash,
  User,
  Buildings,
} from '@phosphor-icons/react';

export default function CustomRecordDetailPage() {
  const { moduleName, recordId } = useParams<{ moduleName: string; recordId: string }>();
  const navigate = useNavigate();
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [isLinkModalOpen, setIsLinkModalOpen] = useState(false);
  const [isComposeEmailOpen, setIsComposeEmailOpen] = useState(false);
  const [deleteConfirm, setDeleteConfirm] = useState(false);
  const [relationshipToDelete, setRelationshipToDelete] = useState<string | null>(null);

  const { data: customModulesData, isLoading: isLoadingModules } = useCustomModules();
  const { data: record, isLoading: isLoadingRecord } = useCustomModuleRecord(moduleName || '', recordId || '');
  const { data: relationships = [], isLoading: isLoadingRelationships } = useCustomModuleRecordRelationships(
    moduleName || '',
    recordId || ''
  );
  const deleteMutation = useDeleteCustomModuleRecord(moduleName || '');
  const deleteRelationshipMutation = useDeleteCustomModuleRelationship(moduleName || '');

  // Get all contacts to look up emails for linked contacts
  const { data: contactsData } = useContacts({ limit: 500 });
  const allContacts = contactsData?.contacts || [];

  const customModules = customModulesData?.modules || [];
  const currentModule = customModules.find((m) => m.name === moduleName);

  // Collect all email addresses from linked contacts
  const linkedEmails = useMemo(() => {
    const emails: string[] = [];

    relationships.forEach((rel) => {
      const isOutgoing = rel.fromEntityType === moduleName && rel.fromEntityId === recordId;
      const targetType = isOutgoing ? rel.toEntityType : rel.fromEntityType;
      const targetId = isOutgoing ? rel.toEntityId : rel.fromEntityId;

      if (targetType === 'contact') {
        const contact = allContacts.find(c => c._id === targetId);
        if (contact?.attributes?.email) {
          emails.push(contact.attributes.email);
        }
      }
    });

    return emails;
  }, [relationships, allContacts, moduleName, recordId]);

  // Get email from the record itself if it has an email field
  const getRecordEmail = (): string | undefined => {
    if (!record || !currentModule) return undefined;
    const data = record.data || {};
    const emailField = currentModule.fields?.find((f) => f.type === 'email' || f.key === 'email');
    if (emailField && data[emailField.key]) {
      return String(data[emailField.key]);
    }
    return data.email as string | undefined;
  };

  // Combine record email with linked contact emails
  const allEmails = useMemo(() => {
    const recordEmail = getRecordEmail();
    const emails = new Set<string>();

    if (recordEmail) {
      emails.add(recordEmail);
    }

    linkedEmails.forEach(email => emails.add(email));

    return Array.from(emails);
  }, [linkedEmails, record, currentModule]);

  if (isLoadingModules || isLoadingRecord) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-border border-t-gray-900"></div>
      </div>
    );
  }

  if (!currentModule || !record) {
    return (
      <div className="flex flex-col h-full bg-background">
        <PageHeader title="Record Not Found" />
        <div className="flex-1 flex items-center justify-center">
          <div className="text-center py-12">
            <Stack className="h-12 w-12 text-gray-300 mx-auto mb-4" />
            <h2 className="text-lg font-semibold text-foreground mb-2">Record not found</h2>
            <p className="text-sm text-muted-foreground">
              The record you're looking for doesn't exist.
            </p>
          </div>
        </div>
      </div>
    );
  }

  const isReadOnly = !currentModule.enabled;

  // Get display name for the record
  const getRecordDisplayName = (): string => {
    const data = record.data || {};
    const nameField = currentModule.fields?.find((f) => f.key === 'name' || f.key === 'title');
    if (nameField && data[nameField.key]) {
      return String(data[nameField.key]);
    }
    return (data.name as string) ||
           (data.title as string) ||
           `${currentModule.singularLabel} ${record._id.slice(-6)}`;
  };

  const handleDelete = async () => {
    try {
      await deleteMutation.mutateAsync(record._id);
      toast.success(`${currentModule.singularLabel} deleted`);
      navigate(`/module/${moduleName}`);
    } catch {
      toast.error('Failed to delete record');
    }
  };

  const handleDeleteRelationship = async (relationshipId: string) => {
    try {
      await deleteRelationshipMutation.mutateAsync(relationshipId);
      toast.success('Relationship removed');
      setRelationshipToDelete(null);
    } catch {
      toast.error('Failed to remove relationship');
    }
  };

  // Format field value for display
  const formatFieldValue = (field: typeof currentModule.fields[0], value: unknown): string => {
    if (value === null || value === undefined) return '-';

    if (field.type === 'boolean') {
      return value ? 'Yes' : 'No';
    } else if (field.type === 'date' || field.type === 'datetime') {
      return value ? new Date(value as string).toLocaleDateString() : '-';
    } else if (field.type === 'currency') {
      return value ? `$${Number(value).toFixed(2)}` : '-';
    } else if (field.type === 'select') {
      const opt = field.options?.find((o) => o.value === value);
      return opt?.label || String(value);
    } else if (field.type === 'multiselect' && Array.isArray(value)) {
      return value
        .map((v) => field.options?.find((o) => o.value === v)?.label || v)
        .join(', ');
    }
    return String(value);
  };

  // Component to display a linked record
  function LinkedRecordItem({ rel }: { rel: CustomModuleRelationship }) {
    const isOutgoing = rel.fromEntityType === moduleName && rel.fromEntityId === recordId;
    const targetType = isOutgoing ? rel.toEntityType : rel.fromEntityType;
    const targetId = isOutgoing ? rel.toEntityId : rel.fromEntityId;
    const isContact = targetType === 'contact';

    const { data: linkedContact } = useContact(isContact ? targetId : '');
    const { data: linkedRecord } = useCustomModuleRecord(
      !isContact ? targetType : '',
      !isContact ? targetId : ''
    );

    const targetModule = customModules.find((m) => m.name === targetType);

    let entityName = targetType;
    let entitySubtitle = '';
    let link = '#';

    if (isContact && linkedContact) {
      entityName = `${linkedContact.attributes.firstName || ''} ${linkedContact.attributes.lastName || ''}`.trim() || 'Contact';
      entitySubtitle = linkedContact.attributes.email || linkedContact.attributes.company || '';
      link = `/contacts/${targetId}`;
    } else if (!isContact && linkedRecord) {
      const data = linkedRecord.data || {};
      entityName = (data.name as string) || (data.title as string) || `Record ${targetId.slice(-6)}`;
      entitySubtitle = targetModule?.singularLabel || targetType;
      link = `/module/${targetType}/${targetId}`;
    } else if (targetModule) {
      entitySubtitle = targetModule.singularLabel;
    }

    const IconComponent = isContact ? User : Buildings;
    const iconColor = isContact ? '#0078d4' : (targetModule?.color || '#6b7280');

    return (
      <Link
        to={link}
        className="flex items-center gap-3 p-3 bg-card rounded-lg border border-border hover:border-primary/50 transition-all group"
      >
        <div
          className="h-9 w-9 rounded-lg flex items-center justify-center flex-shrink-0"
          style={{ backgroundColor: `${iconColor}20` }}
        >
          <IconComponent className="h-4 w-4" style={{ color: iconColor }} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-foreground truncate">{entityName}</p>
          <p className="text-xs text-muted-foreground truncate">{entitySubtitle}</p>
        </div>
        <CaretRight className="h-4 w-4 text-muted-foreground flex-shrink-0" />
        {!isReadOnly && (
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setRelationshipToDelete(rel._id);
            }}
            className="p-1.5 text-muted-foreground hover:text-red-400 opacity-0 group-hover:opacity-100 transition-all flex-shrink-0"
            title="Remove"
          >
            <Trash className="h-4 w-4" />
          </button>
        )}
      </Link>
    );
  }

  return (
    <div className="flex flex-col h-full bg-background">
      <PageHeader
        title={getRecordDisplayName()}
        backLink={{ to: `/module/${moduleName}`, label: currentModule.pluralLabel }}
        actions={
          !isReadOnly ? (
            <div className="flex items-center gap-2">
              <PageHeaderAction onClick={() => setIsEditModalOpen(true)} icon={Pencil} variant="outline">
                Edit
              </PageHeaderAction>
              <PageHeaderAction onClick={() => setDeleteConfirm(true)} icon={Trash} variant="outline">
                Delete
              </PageHeaderAction>
            </div>
          ) : undefined
        }
      />

      <div className="flex-1 min-h-0 overflow-y-auto">
        <div className="max-w-3xl mx-auto px-6 py-6 space-y-6">
          {/* Compact Details Section */}
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="px-4 py-3 border-b border-border">
              <h3 className="text-sm font-medium text-foreground">Details</h3>
            </div>
            <div className="divide-y divide-border">
              {currentModule.fields?.map((field) => {
                const value = record.data[field.key];
                const displayValue = formatFieldValue(field, value);

                return (
                  <div key={field.key} className="flex items-center justify-between px-4 py-2.5">
                    <span className="text-sm text-muted-foreground">{field.label}</span>
                    <span className="text-sm text-foreground font-medium truncate ml-4 max-w-[60%] text-right">
                      {displayValue}
                    </span>
                  </div>
                );
              })}
              <div className="flex items-center justify-between px-4 py-2.5">
                <span className="text-sm text-muted-foreground flex items-center gap-2">
                  <Clock className="h-3.5 w-3.5" />
                  Created
                </span>
                <span className="text-sm text-muted-foreground">
                  {formatRelativeTime(record.createdAt)}
                </span>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          {allEmails.length > 0 && (
            <div className="bg-card rounded-xl border border-border overflow-hidden">
              <div className="px-4 py-3 border-b border-border">
                <h3 className="text-sm font-medium text-foreground">Quick Actions</h3>
              </div>
              <div className="p-4">
                <Button
                  onClick={() => setIsComposeEmailOpen(true)}
                  className="w-full justify-start"
                  leftIcon={<Envelope className="h-4 w-4" />}
                >
                  Compose Email {allEmails.length > 1 && `(${allEmails.length})`}
                </Button>
              </div>
            </div>
          )}

          {/* Linked Records */}
          <div className="bg-card rounded-xl border border-border overflow-hidden">
            <div className="px-4 py-3 border-b border-border flex items-center justify-between">
              <h3 className="text-sm font-medium text-foreground flex items-center gap-2">
                <LinkIcon className="h-4 w-4 text-muted-foreground" />
                Linked Records
              </h3>
              {!isReadOnly && (
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => setIsLinkModalOpen(true)}
                  leftIcon={<Plus className="h-3.5 w-3.5" />}
                  className="h-7 text-xs"
                >
                  Link
                </Button>
              )}
            </div>
            <div className="p-4">
              {isLoadingRelationships ? (
                <div className="flex justify-center py-6">
                  <div className="animate-spin rounded-full h-5 w-5 border-2 border-border border-t-white" />
                </div>
              ) : relationships.length === 0 ? (
                <div className="text-center py-6">
                  <LinkIcon className="h-8 w-8 mx-auto mb-2 text-zinc-700" />
                  <p className="text-sm text-muted-foreground">No linked records</p>
                  <p className="text-xs text-muted-foreground mt-1">
                    Link contacts or other records
                  </p>
                </div>
              ) : (
                <div className="space-y-2">
                  {relationships.map((rel) => (
                    <LinkedRecordItem key={rel._id} rel={rel} />
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Edit Modal */}
      {currentModule && record && (
        <CreateRecordModal
          isOpen={isEditModalOpen}
          onClose={() => setIsEditModalOpen(false)}
          module={currentModule}
          existingRecord={{ _id: record._id, data: record.data }}
        />
      )}

      {/* Link Modal */}
      {isLinkModalOpen && (
        <LinkRecordModal
          isOpen={isLinkModalOpen}
          onClose={() => setIsLinkModalOpen(false)}
          sourceModuleName={moduleName || ''}
          sourceRecordId={recordId || ''}
          sourceRecordName={getRecordDisplayName()}
        />
      )}

      {/* Compose Email Modal */}
      {allEmails.length > 0 && (
        <ComposeEmailModal
          isOpen={isComposeEmailOpen}
          onClose={() => setIsComposeEmailOpen(false)}
          defaultRecipient={{
            type: 'external',
            email: allEmails.join(', '),
            name: getRecordDisplayName(),
          }}
        />
      )}

      {/* Delete Record Confirmation */}
      <ConfirmDialog
        isOpen={deleteConfirm}
        onClose={() => setDeleteConfirm(false)}
        onConfirm={handleDelete}
        title={`Delete ${currentModule.singularLabel}`}
        message={`Are you sure you want to delete "${getRecordDisplayName()}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />

      {/* Delete Relationship Confirmation */}
      <ConfirmDialog
        isOpen={!!relationshipToDelete}
        onClose={() => setRelationshipToDelete(null)}
        onConfirm={() => relationshipToDelete && handleDeleteRelationship(relationshipToDelete)}
        title="Remove Relationship"
        message="Are you sure you want to remove this relationship?"
        confirmText="Remove"
        variant="danger"
        isLoading={deleteRelationshipMutation.isPending}
      />
    </div>
  );
}
