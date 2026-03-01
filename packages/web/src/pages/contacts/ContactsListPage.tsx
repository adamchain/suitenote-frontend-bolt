import { useState, useMemo, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useContacts, useDeleteContact, useContactLifecycleConfigs, useBulkCreateContacts, useImportContacts, useImportJobs, useImportJobStatus } from '../../services/contacts.api';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { FilterBar } from '../../components/ui/FilterBar';
import { EmptyState } from '../../components/ui/EmptyState';
import { ContactImportModal, BulkEmailModal, ContactDrawer, ContactGroupsModal } from '../../components/contacts';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderTabs, PageHeaderTab, PageHeaderAction } from '../../components/page-sections';
import { toast } from '../../stores/notificationStore';
import { useUIStore } from '../../stores/uiStore';
import type { Contact } from '@standard/shared';
import { Envelope, Eye, FolderOpen, PencilSimple, Plus, Trash, Upload, ArrowsClockwise, CheckCircle, XCircle, CaretLeft, CaretRight } from '@phosphor-icons/react';
import { cn } from '../../lib/utils';

// Status color mapping
const getStatusVariant = (status: string): 'default' | 'primary' | 'secondary' | 'success' | 'warning' | 'danger' | 'info' => {
  switch (status) {
    case 'lead':
      return 'info';
    case 'prospect':
      return 'primary';
    case 'active':
    case 'customer':
      return 'success';
    case 'onboarding':
      return 'warning';
    case 'inactive':
    case 'churned':
      return 'danger';
    default:
      return 'secondary';
  }
};

const PAGE_SIZE = 25;

export default function ContactsListPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [contactTypeFilter, setContactTypeFilter] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [deleteContactId, setDeleteContactId] = useState<string | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showBulkEmailModal, setShowBulkEmailModal] = useState(false);
  const [showGroupsModal, setShowGroupsModal] = useState(false);
  const [activeImportJobId, setActiveImportJobId] = useState<string | null>(null);
  // Phase Two: Drawer state for viewing contacts without navigation
  const [selectedContactId, setSelectedContactId] = useState<string | null>(null);

  const { data: lifecycleConfigs } = useContactLifecycleConfigs();
  const { data, isLoading, refetch } = useContacts({
    search: search || undefined,
    contactType: contactTypeFilter || undefined,
    status: statusFilter || undefined,
    page,
    limit: PAGE_SIZE,
  });
  const deleteContactMutation = useDeleteContact();
  const bulkCreateMutation = useBulkCreateContacts();
  const importContactsMutation = useImportContacts();

  // Fetch active import jobs
  const { data: importJobs } = useImportJobs();
  const activeJobs = importJobs?.filter(job => job.status === 'pending' || job.status === 'processing') || [];

  // Track specific job status if we have one active
  const { data: activeJobStatus } = useImportJobStatus(activeImportJobId || activeJobs[0]?.id || null);

  // Sync import job status to global store for sidebar badge
  const setActiveImportJob = useUIStore(state => state.setActiveImportJob);
  useEffect(() => {
    if (activeJobStatus) {
      setActiveImportJob({
        id: activeJobStatus.id,
        status: activeJobStatus.status,
        progress: activeJobStatus.progress,
        totalRecords: activeJobStatus.totalRecords,
        processedRecords: activeJobStatus.processedRecords,
      });
    } else if (activeJobs.length === 0) {
      setActiveImportJob(null);
    }
  }, [activeJobStatus, activeJobs.length, setActiveImportJob]);

  // Refetch contacts when import completes
  const prevStatusRef = useRef<string | undefined>(undefined);
  useEffect(() => {
    if (activeJobStatus?.status === 'completed' && prevStatusRef.current !== 'completed') {
      refetch();
    }
    prevStatusRef.current = activeJobStatus?.status;
  }, [activeJobStatus?.status, refetch]);

  const contacts = data?.contacts || [];
  const meta = data?.meta;
  const total = meta?.total ?? 0;
  const totalPages = meta?.limit ? Math.ceil(total / meta.limit) : 1;
  const hasPagination = totalPages > 1;

  // Reset to first page when filters change
  useEffect(() => {
    setPage(1);
  }, [search, contactTypeFilter, statusFilter]);

  // Get unique contact types for tabs
  const contactTypes = useMemo(() => {
    if (!lifecycleConfigs) return [];
    return [...new Set(lifecycleConfigs.map((c) => c.contactType))];
  }, [lifecycleConfigs]);

  const availableStatuses = useMemo(() => {
    if (!lifecycleConfigs || !contactTypeFilter) return [];
    const config = lifecycleConfigs.find((c) => c.contactType === contactTypeFilter);
    return config?.states || [];
  }, [lifecycleConfigs, contactTypeFilter]);

  const handleDelete = async () => {
    if (!deleteContactId) return;
    try {
      await deleteContactMutation.mutateAsync(deleteContactId);
      toast.success('Contact deleted successfully');
      setDeleteContactId(null);
    } catch {
      toast.error('Failed to delete contact');
    }
  };

  const handleImport = async (contactsToImport: Array<{
    contactType: string;
    status?: string;
    attributes: {
      firstName: string;
      lastName: string;
      email?: string;
      phone?: string;
      company?: string;
      address?: {
        street1: string;
        street2?: string;
        city: string;
        state: string;
        postalCode: string;
        country: string;
      };
    };
  }>) => {
    try {
      // Use background import for large datasets (>500), synchronous bulk for small ones
      if (contactsToImport.length > 500) {
        // Transform to import format
        const contactType = contactsToImport[0]?.contactType || 'contact';
        const contacts = contactsToImport.map(c => ({
          firstName: c.attributes.firstName,
          lastName: c.attributes.lastName,
          email: c.attributes.email,
          phone: c.attributes.phone,
          contactType: c.contactType,
          attributes: c.attributes,
        }));

        const result = await importContactsMutation.mutateAsync({
          contacts,
          options: { contactType }
        });
        setActiveImportJobId(result.id);
        toast.success(`Import started: ${result.totalRecords} contacts will be processed in the background.`);
        setShowImportModal(false);
      } else {
        const result = await bulkCreateMutation.mutateAsync(contactsToImport);
        toast.success(`Successfully imported ${result.created} contacts`);
        setShowImportModal(false);
      }
    } catch {
      toast.error('Failed to import contacts');
      throw new Error('Failed to import contacts');
    }
  };

  const typeTabs = [
    { id: '', label: 'All' },
    ...contactTypes.map((t) => ({ id: t, label: t.charAt(0).toUpperCase() + t.slice(1) })),
  ];

  return (
    <ModulePage
      title="Contacts"
      subtitle={`${total} contacts`}
      tabs={
        <PageHeaderTabs>
          {typeTabs.map((tab) => (
            <PageHeaderTab key={tab.id} active={contactTypeFilter === tab.id} onClick={() => { setContactTypeFilter(tab.id); setStatusFilter(''); setPage(1); }}>
              {tab.label}
            </PageHeaderTab>
          ))}
        </PageHeaderTabs>
      }
      overflowHidden
      toolbar={
        <FilterBar>
          <FilterBar.Search value={search} onChange={setSearch} placeholder="Search contacts..." />
          {contactTypeFilter && availableStatuses.length > 0 && (
            <FilterBar.Select
              value={statusFilter}
              onChange={setStatusFilter}
              options={[{ value: '', label: 'All Statuses' }, ...availableStatuses.map((s) => ({ value: s.name, label: s.label }))]}
            />
          )}
          <FilterBar.Spacer />
          <span className="text-[12px] text-muted-foreground whitespace-nowrap">
            {total > 0 ? `${(page - 1) * PAGE_SIZE + 1}-${Math.min(page * PAGE_SIZE, total)} of ${total}` : '0 contacts'}
          </span>
          {hasPagination && (
            <div className="flex items-center gap-1">
              <button
                onClick={() => setPage(p => Math.max(1, p - 1))}
                disabled={page === 1}
                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Previous page"
              >
                <CaretLeft className="h-4 w-4" />
              </button>
              <button
                onClick={() => setPage(p => Math.min(totalPages, p + 1))}
                disabled={page === totalPages}
                className="p-1 rounded text-muted-foreground hover:text-foreground hover:bg-muted disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Next page"
              >
                <CaretRight className="h-4 w-4" />
              </button>
            </div>
          )}
        </FilterBar>
      }
      actions={
        <>
          {(contactTypeFilter || statusFilter) && (
            <PageHeaderAction variant="outline" onClick={() => setShowBulkEmailModal(true)} icon={Envelope}>
              Send Email
            </PageHeaderAction>
          )}
          <PageHeaderAction variant="outline" onClick={() => setShowGroupsModal(true)} icon={FolderOpen}>Groups</PageHeaderAction>
          <PageHeaderAction variant="outline" onClick={() => setShowImportModal(true)} icon={Upload}>Import</PageHeaderAction>
          <PageHeaderAction onClick={() => navigate('/contacts/new')} icon={Plus}>Add Contact</PageHeaderAction>
        </>
      }
    >
      <div className="h-full flex flex-col overflow-hidden bg-transparent">

        {/* Import Progress Banner (compact) */}
        {(activeJobStatus || activeJobs.length > 0) && (() => {
          const job = activeJobStatus || activeJobs[0];
          if (!job) return null;

          const isProcessing = job.status === 'pending' || job.status === 'processing';
          const isCompleted = job.status === 'completed';
          const isFailed = job.status === 'failed';

          return (
            <div className={`mx-2 mt-2 p-2 rounded border ${
              isProcessing ? 'bg-blue-950/50 border-blue-800' :
              isCompleted ? 'bg-green-950/50 border-green-800' :
              'bg-red-950/50 border-red-800'
            }`}>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {isProcessing && <ArrowsClockwise className="h-4 w-4 text-blue-400 animate-spin" />}
                  {isCompleted && <CheckCircle className="h-4 w-4 text-green-400" />}
                  {isFailed && <XCircle className="h-4 w-4 text-red-400" />}
                  <div>
                    <p className="text-xs font-medium text-foreground">
                      {isProcessing && 'Importing contacts...'}
                      {isCompleted && 'Import complete!'}
                      {isFailed && 'Import failed'}
                    </p>
                    <p className="text-[10px] text-muted-foreground">
                      {job.processedRecords} of {job.totalRecords} processed
                      {job.successCount > 0 && ` • ${job.successCount} successful`}
                      {job.failureCount > 0 && ` • ${job.failureCount} failed`}
                    </p>
                  </div>
                </div>
                {isProcessing && (
                  <div className="flex items-center gap-2">
                    <div className="w-24 h-1.5 bg-muted rounded-full overflow-hidden">
                      <div
                        className="h-full bg-blue-500 transition-all duration-300"
                        style={{ width: `${job.progress || 0}%` }}
                      />
                    </div>
                    <span className="text-[10px] text-muted-foreground w-8">{job.progress || 0}%</span>
                  </div>
                )}
                {(isCompleted || isFailed) && (
                  <button
                    onClick={() => setActiveImportJobId(null)}
                    className="text-[10px] text-muted-foreground hover:text-foreground transition-colors"
                  >
                    Dismiss
                  </button>
                )}
              </div>
              {isFailed && job.errors && job.errors.length > 0 && (
                <div className="mt-2 pt-2 border-t border-red-800/50">
                  <p className="text-[10px] text-red-400 mb-0.5">Errors (showing first 5):</p>
                  <ul className="text-[10px] text-muted-foreground space-y-px">
                    {job.errors.slice(0, 5).map((err, i) => (
                      <li key={i}>Row {err.row}: {err.message}</li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          );
        })()}

        {/* Contact List - Gmail-like compact rows */}
        <div className="flex-1 overflow-y-auto">
          {isLoading ? (
            <div className="flex items-center justify-center h-48">
              <div className="animate-spin rounded-full h-6 w-6 border-2 border-border border-t-primary" />
            </div>
          ) : contacts.length === 0 ? (
            <EmptyState
              icon="users"
              title="No contacts found"
              description="Add your first contact to get started"
              action={{ label: 'Add Contact', onClick: () => navigate('/contacts/new') }}
              className="h-48 py-6"
            />
          ) : (
            <div>
              {contacts.map((contact: Contact) => (
                <div
                  key={contact._id}
                  onClick={() => setSelectedContactId(contact._id)}
                  className={cn(
                    'list-row list-row--interactive cursor-pointer transition-colors group',
                    selectedContactId === contact._id && 'bg-primary/5'
                  )}
                >
                  <div className="w-48 flex-shrink-0 truncate text-[13px] font-semibold text-foreground pr-3">
                    {contact.attributes.firstName} {contact.attributes.lastName}
                  </div>

                  <div className="w-32 flex-shrink-0 truncate text-[13px] text-muted-foreground pr-3 hidden lg:block">
                    {contact.attributes.company || '-'}
                  </div>

                  <div className="flex-1 min-w-0 flex items-center gap-2 pr-3 overflow-hidden">
                    <span className="truncate text-[13px] text-muted-foreground">
                      {contact.attributes.email || '-'}
                    </span>
                    {contact.attributes.phone && (
                      <>
                        <span className="text-muted-foreground/50 text-sm hidden md:inline">•</span>
                        <span className="truncate text-[13px] text-muted-foreground hidden md:inline">
                          {contact.attributes.phone}
                        </span>
                      </>
                    )}
                  </div>

                  <div className="w-20 flex-shrink-0 text-[12px] text-muted-foreground capitalize hidden sm:block truncate">
                    {contact.contactType}
                  </div>

                  {/* Status */}
                  <div className="w-24 flex-shrink-0 flex items-center">
                    <Badge variant={getStatusVariant(contact.status)} className="capitalize text-[10px] leading-tight">
                      {contact.status}
                    </Badge>
                  </div>

                  {/* Actions */}
                  <div className="w-20 flex-shrink-0 flex items-center justify-end gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedContactId(contact._id);
                      }}
                      className="p-1 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                      title="View"
                    >
                      <Eye className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate(`/contacts/${contact._id}/edit`);
                      }}
                      className="p-1 hover:bg-muted rounded text-muted-foreground hover:text-foreground"
                      title="Edit"
                    >
                      <PencilSimple className="h-3.5 w-3.5" />
                    </button>
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        setDeleteContactId(contact._id);
                      }}
                      className="p-1 hover:bg-muted rounded text-muted-foreground hover:text-red-500"
                      title="Delete"
                    >
                      <Trash className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

        {/* Delete Confirmation */}
        <ConfirmDialog
          isOpen={!!deleteContactId}
          onClose={() => setDeleteContactId(null)}
          onConfirm={handleDelete}
          title="Delete Contact"
          message="Are you sure you want to delete this contact? This action cannot be undone."
          confirmText="Delete"
          variant="danger"
          isLoading={deleteContactMutation.isPending}
        />

        {/* Import Modal */}
        <ContactImportModal
          isOpen={showImportModal}
          onClose={() => setShowImportModal(false)}
          onImport={handleImport}
        />

        {/* Bulk Email Modal */}
        <BulkEmailModal
          isOpen={showBulkEmailModal}
          onClose={() => setShowBulkEmailModal(false)}
          contactType={contactTypeFilter}
          status={statusFilter}
        />

        {/* Phase Two: Contact Drawer - view/edit without navigation */}
        <ContactDrawer
          contactId={selectedContactId}
          open={!!selectedContactId}
          onClose={() => setSelectedContactId(null)}
          onDelete={() => refetch()}
        />

        {/* Contact Groups Modal */}
        <ContactGroupsModal
          isOpen={showGroupsModal}
          onClose={() => setShowGroupsModal(false)}
        />
    </ModulePage>
  );
}
