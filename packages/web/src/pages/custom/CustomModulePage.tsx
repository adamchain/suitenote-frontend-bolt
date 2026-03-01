import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useCustomModules, useCustomModuleRecords, useDeleteCustomModuleRecord, useUsers } from '../../services/settings.api';
import { useContacts } from '../../services/contacts.api';
import { useAssets } from '../../services/assets.api';
import { DataTable } from '../../components/ui/DataTable';
import { Dropdown } from '../../components/ui/Dropdown';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { CreateRecordModal, LinkRecordModal } from '../../components/custom';
import { CreateCustomModuleModal } from '../../components/settings';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderAction } from '../../components/page-sections';
import { toast } from '../../stores/notificationStore';
import { formatRelativeTime } from '../../lib/utils';
import type { ColumnDef } from '@tanstack/react-table';
import { GearSix, Link as LinkIcon, Pencil, Plus, Stack, Trash } from '@phosphor-icons/react';

interface RecordRow {
  _id: string;
  data: Record<string, unknown>;
  createdBy: { firstName: string; lastName: string } | string;
  createdAt: string;
}

export default function CustomModulePage() {
  const { moduleName } = useParams<{ moduleName: string }>();
  const navigate = useNavigate();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [isEditModuleModalOpen, setIsEditModuleModalOpen] = useState(false);
  const [editingRecord, setEditingRecord] = useState<RecordRow | null>(null);
  const [recordToDelete, setRecordToDelete] = useState<RecordRow | null>(null);
  const [linkingRecord, setLinkingRecord] = useState<RecordRow | null>(null);

  const { data: customModulesData, isLoading: isLoadingModules } = useCustomModules();
  const { data: recordsData, isLoading: isLoadingRecords } = useCustomModuleRecords(moduleName || '');
  const deleteMutation = useDeleteCustomModuleRecord(moduleName || '');

  // Fetch lookup data for reference fields
  const { data: usersData } = useUsers({});
  const { data: contactsData } = useContacts({});
  const { data: assetsData } = useAssets({});

  const customModules = customModulesData?.modules || [];
  const currentModule = customModules.find((m) => m.name === moduleName);
  const records = recordsData?.records || [];
  const users = usersData?.users || [];
  const contacts = contactsData?.contacts || [];
  const assets = assetsData?.assets || [];

  // Helper functions to look up names for reference fields
  const getUserName = (userId: string): string => {
    const user = users.find((u) => u._id === userId);
    if (user) {
      return `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email;
    }
    return userId;
  };

  const getContactName = (contactId: string): string => {
    const contact = contacts.find((c) => c._id === contactId);
    if (contact) {
      return `${contact.attributes?.firstName || ''} ${contact.attributes?.lastName || ''}`.trim() || contact.attributes?.email || 'Unnamed Contact';
    }
    return contactId;
  };

  const getAssetName = (assetId: string): string => {
    const asset = assets.find((a) => a._id === assetId);
    if (asset) {
      return asset.code ? `${asset.name} (${asset.code})` : asset.name;
    }
    return assetId;
  };

  const handleDelete = async () => {
    if (!recordToDelete) return;
    try {
      await deleteMutation.mutateAsync(recordToDelete._id);
      toast.success(`${currentModule?.singularLabel || 'Record'} deleted`);
      setRecordToDelete(null);
    } catch (error) {
      toast.error('Failed to delete record');
    }
  };

  if (isLoadingModules) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-10 w-10 border-2 border-border border-t-gray-900"></div>
      </div>
    );
  }

  if (!currentModule) {
    return (
      <ModulePage title="Module">
        <div className="flex flex-1 items-center justify-center py-12">
          <div className="text-center">
            <Stack className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h2 className="text-lg font-semibold text-foreground mb-2">Module not found</h2>
            <p className="text-sm text-muted-foreground">
              The module &quot;{moduleName}&quot; does not exist.
            </p>
          </div>
        </div>
      </ModulePage>
    );
  }

  const isReadOnly = !currentModule.enabled;

  // Build columns dynamically from module fields
  const columns: ColumnDef<RecordRow>[] = [];

  // Add columns for each field (limit to first 4 for table view)
  const displayFields = (currentModule.fields || [])
    .sort((a, b) => a.sortOrder - b.sortOrder)
    .slice(0, 4);

  displayFields.forEach((field) => {
    columns.push({
      accessorKey: `data.${field.key}`,
      header: field.label,
      cell: ({ row }) => {
        const value = row.original.data[field.key];
        if (value === null || value === undefined) return '-';
        if (field.type === 'boolean') return value ? 'Yes' : 'No';
        if (field.type === 'date' || field.type === 'datetime') {
          return value ? new Date(value as string).toLocaleDateString() : '-';
        }
        if (field.type === 'currency') {
          return value ? `$${Number(value).toFixed(2)}` : '-';
        }
        if (field.type === 'select' || field.type === 'multiselect') {
          const opt = field.options?.find((o) => o.value === value);
          if (opt) return opt.label;
          if (Array.isArray(value)) {
            return value
              .map((v) => field.options?.find((o) => o.value === v)?.label || v)
              .join(', ');
          }
        }
        // Handle reference field types
        if (field.type === 'user' && value) {
          return getUserName(value as string);
        }
        if (field.type === 'contact' && value) {
          return getContactName(value as string);
        }
        if (field.type === 'asset' && value) {
          return getAssetName(value as string);
        }
        return String(value);
      },
    });
  });

  // Add created date column
  columns.push({
    accessorKey: 'createdAt',
    header: 'Created',
    cell: ({ row }) => formatRelativeTime(row.original.createdAt),
  });

  // Add actions column only when module is enabled (not read-only)
  if (!isReadOnly) {
    columns.push({
      id: 'actions',
      cell: ({ row }) => {
        const record = row.original;
        return (
          <Dropdown
            items={[
              {
                label: 'Link',
                icon: <LinkIcon className="h-4 w-4" />,
                onClick: () => setLinkingRecord(record),
              },
              {
                label: 'Edit',
                icon: <Pencil className="h-4 w-4" />,
                onClick: () => setEditingRecord(record),
              },
              {
                label: 'Delete',
                icon: <Trash className="h-4 w-4" />,
                onClick: () => setRecordToDelete(record),
                variant: 'danger',
              },
            ]}
          />
        );
      },
    });
  }

  // Get a display name for records (use first text field or ID)
  const getRecordDisplayName = (record: RecordRow | null): string => {
    if (!record) return '';
    const nameField = (currentModule.fields || []).find(
      (f) => f.key === 'name' || f.key === 'title' || f.type === 'text'
    );
    if (nameField && record.data[nameField.key]) {
      return String(record.data[nameField.key]);
    }
    return record._id.slice(-6);
  };

  return (
    <ModulePage
      title={currentModule.pluralLabel}
      actions={
        <>
          <PageHeaderAction onClick={() => setIsEditModuleModalOpen(true)} icon={GearSix} variant="outline">
            Edit Module
          </PageHeaderAction>
          {!isReadOnly && (
            <PageHeaderAction onClick={() => setIsCreateModalOpen(true)} icon={Plus}>
              Add {currentModule.singularLabel}
            </PageHeaderAction>
          )}
        </>
      }
      contentClassName="px-6"
    >
        {isReadOnly && (
          <div className="mb-4 rounded-2xl border border-amber-700/30 bg-amber-900/20 px-4 py-3 text-sm text-amber-200">
            This module is disabled. Data is preserved but you cannot create or edit records. Re-enable it in Gear → Modules to restore full access.
          </div>
        )}

      {currentModule.description && (
        <p className="mb-6 text-sm text-muted-foreground">{currentModule.description}</p>
      )}

      {records.length > 0 ? (
        <div className="overflow-x-auto rounded-lg border border-border bg-card">
          <DataTable
              data={records}
              columns={columns}
              isLoading={isLoadingRecords}
              emptyMessage={`No ${currentModule.pluralLabel.toLowerCase()} found`}
            onRowClick={(row) => navigate(`/module/${moduleName}/${row._id}`)}
          />
        </div>
      ) : (
        <div className="bg-card rounded-2xl shadow-sm border border-border py-12 text-center">
            <div
              className="w-16 h-16 rounded-2xl mx-auto mb-4 flex items-center justify-center"
              style={{ backgroundColor: `${currentModule.color}20` }}
            >
              <Stack className="h-8 w-8" style={{ color: currentModule.color }} />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-2">
              No {currentModule.pluralLabel.toLowerCase()} yet
            </h3>
            <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">
              Get started by adding your first {currentModule.singularLabel.toLowerCase()}.
            </p>

            {!isReadOnly && currentModule.fields && currentModule.fields.length > 0 ? (
              <div className="flex justify-center">
                <PageHeaderAction onClick={() => setIsCreateModalOpen(true)} icon={Plus}>
                  Add {currentModule.singularLabel}
                </PageHeaderAction>
              </div>
            ) : isReadOnly ? null : (
              <div className="mt-4 mx-auto max-w-md p-4 bg-amber-900/20 border border-amber-700/30 rounded-2xl text-sm text-amber-200">
                No fields configured for this module. Go to Gear → Modules to add fields first.
              </div>
            )}
          </div>
      )}

      {/* Create/Edit Modal */}
      {currentModule && (
        <CreateRecordModal
          isOpen={isCreateModalOpen || !!editingRecord}
          onClose={() => {
            setIsCreateModalOpen(false);
            setEditingRecord(null);
          }}
          module={currentModule}
          existingRecord={editingRecord ? { _id: editingRecord._id, data: editingRecord.data } : undefined}
        />
      )}

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!recordToDelete}
        onClose={() => setRecordToDelete(null)}
        onConfirm={handleDelete}
        title={`Delete ${currentModule.singularLabel}`}
        message={`Are you sure you want to delete "${getRecordDisplayName(recordToDelete!)}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />

      {/* Edit Module Modal */}
      {currentModule && (
        <CreateCustomModuleModal
          isOpen={isEditModuleModalOpen}
          onClose={() => setIsEditModuleModalOpen(false)}
          module={currentModule}
        />
      )}

      {/* Link Record Modal */}
      {linkingRecord && currentModule && (
        <LinkRecordModal
          isOpen={!!linkingRecord}
          onClose={() => setLinkingRecord(null)}
          sourceModuleName={currentModule.name}
          sourceRecordId={linkingRecord._id}
          sourceRecordName={getRecordDisplayName(linkingRecord)}
        />
      )}
    </ModulePage>
  );
}
