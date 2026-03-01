import { useState, useMemo } from 'react';
import {
  useDocuments,
  useDocumentTypes,
  useDeleteDocument,
  useDocumentDownloadUrl,
  type DocumentListParams,
} from '../../services/documents.api';
import { Dropdown } from '../../components/ui/Dropdown';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { DocumentCard, DocumentIcon, UploadDocumentModal } from '../../components/documents';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderAction } from '../../components/page-sections';
import { FilterBar } from '../../components/ui/FilterBar';
import { ContentListPanel } from '../../components/ui/ContentListPanel';
import { formatFileSize, formatRelativeTime } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import type { Document, DocumentVisibility } from '@standard/shared';
import { CaretRight, CaretDown, Download, FolderSimple, Plus, Trash } from '@phosphor-icons/react';

type ViewMode = 'grid' | 'list';

const visibilityOptions: { value: DocumentVisibility | ''; label: string }[] = [
  { value: '', label: 'All Visibility' },
  { value: 'internal', label: 'Internal Only' },
  { value: 'portal_visible', label: 'Portal Visible' },
];

// Finder-style collapsible file list
interface FinderListProps {
  documents: Document[];
  typeMap: Record<string, string>;
  onDownload: (id: string) => void;
  onDelete: (doc: Document) => void;
}

function FinderList({ documents, typeMap, onDownload, onDelete }: FinderListProps) {
  // Group documents by type
  const groupedDocs = useMemo(() => {
    const groups: Record<string, { label: string; docs: Document[] }> = {};

    documents.forEach((doc) => {
      const typeId = doc.documentTypeId as string || 'uncategorized';
      const typeLabel = typeMap[typeId] || 'Uncategorized';

      if (!groups[typeId]) {
        groups[typeId] = { label: typeLabel, docs: [] };
      }
      groups[typeId].docs.push(doc);
    });

    // Sort groups alphabetically by label
    return Object.entries(groups).sort((a, b) => a[1].label.localeCompare(b[1].label));
  }, [documents, typeMap]);

  // All collapsed by default
  const [expandedGroups, setExpandedGroups] = useState<Set<string>>(new Set());

  const toggleGroup = (groupId: string) => {
    setExpandedGroups((prev) => {
      const next = new Set(prev);
      if (next.has(groupId)) {
        next.delete(groupId);
      } else {
        next.add(groupId);
      }
      return next;
    });
  };

  if (documents.length === 0) {
    return (
      <div className="text-center py-12 text-muted-foreground">
        No documents found. Upload your first document to get started.
      </div>
    );
  }

  return (
    <div className="overflow-hidden">
      {/* Header */}
      <div className="grid grid-cols-12 gap-4 px-4 py-2 bg-card border-b border-border text-xs font-medium text-muted-foreground uppercase tracking-wider">
        <div className="col-span-5">Name</div>
        <div className="col-span-2">Size</div>
        <div className="col-span-2">Visibility</div>
        <div className="col-span-2">Uploaded</div>
        <div className="col-span-1"></div>
      </div>

      {/* Groups */}
      {groupedDocs.map(([groupId, { label, docs }]) => {
        const isExpanded = expandedGroups.has(groupId);

        return (
          <div key={groupId}>
            {/* Folder row */}
            <button
              type="button"
              onClick={() => toggleGroup(groupId)}
              className="w-full grid grid-cols-12 gap-4 px-4 py-2.5 bg-background hover:bg-card border-b border-border transition-colors text-left"
            >
              <div className="col-span-5 flex items-center gap-2">
                {isExpanded ? (
                  <CaretDown className="h-4 w-4 text-muted-foreground" />
                ) : (
                  <CaretRight className="h-4 w-4 text-muted-foreground" />
                )}
                <FolderSimple className="h-5 w-5 text-blue-400" weight="fill" />
                <span className="font-medium text-foreground">{label}</span>
                <span className="text-xs text-muted-foreground">({docs.length})</span>
              </div>
              <div className="col-span-7"></div>
            </button>

            {/* Files in this group */}
            {isExpanded && docs.map((doc) => (
              <div
                key={doc._id}
                className="grid grid-cols-12 gap-4 px-4 py-2 pl-12 hover:bg-card border-b border-border transition-colors group"
              >
                <div className="col-span-5 flex items-center gap-3 min-w-0">
                  <DocumentIcon mimeType={doc.mimeType} className="h-5 w-5 flex-shrink-0" />
                  <div className="min-w-0">
                    <p className="font-medium text-foreground truncate">{doc.name}</p>
                    <p className="text-xs text-muted-foreground truncate">{doc.fileName}</p>
                  </div>
                </div>
                <div className="col-span-2 flex items-center">
                  <span className="text-sm text-muted-foreground">{formatFileSize(doc.sizeBytes)}</span>
                </div>
                <div className="col-span-2 flex items-center">
                  <span className="text-sm text-muted-foreground capitalize">
                    {doc.visibility === 'portal_visible' ? 'Portal' : 'Internal'}
                  </span>
                </div>
                <div className="col-span-2 flex items-center">
                  <span className="text-sm text-muted-foreground">{formatRelativeTime(doc.createdAt)}</span>
                </div>
                <div className="col-span-1 flex items-center justify-end opacity-0 group-hover:opacity-100 transition-opacity">
                  <Dropdown
                    items={[
                      {
                        label: 'Download',
                        icon: <Download className="h-4 w-4" />,
                        onClick: () => onDownload(doc._id),
                      },
                      {
                        label: 'Delete',
                        icon: <Trash className="h-4 w-4" />,
                        onClick: () => onDelete(doc),
                        variant: 'danger',
                      },
                    ]}
                  />
                </div>
              </div>
            ))}
          </div>
        );
      })}
    </div>
  );
}

export default function DocumentsListPage() {
  const [viewMode, setViewMode] = useState<ViewMode>('grid');
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<DocumentVisibility | ''>('');
  const [documentToDelete, setDocumentToDelete] = useState<Document | null>(null);
  const [documentToDownload, setDocumentToDownload] = useState<string | null>(null);

  const params: DocumentListParams = {
    search: searchTerm || undefined,
    documentTypeId: typeFilter || undefined,
    visibility: visibilityFilter || undefined,
  };

  const { data: documentsData, isLoading } = useDocuments(params);
  const { data: documentTypes = [] } = useDocumentTypes();
  const deleteMutation = useDeleteDocument();
  const { data: downloadData } = useDocumentDownloadUrl(documentToDownload || '');

  // Build type lookup map
  const typeMap = useMemo(() => {
    return documentTypes.reduce((acc, type) => {
      acc[type._id] = type.label;
      return acc;
    }, {} as Record<string, string>);
  }, [documentTypes]);

  const typeOptions = [
    { value: '', label: 'All Types' },
    ...documentTypes.map((type) => ({ value: type._id, label: type.label })),
  ];

  const handleDelete = async () => {
    if (!documentToDelete) return;

    try {
      await deleteMutation.mutateAsync(documentToDelete._id);
      toast.success('Document deleted');
      setDocumentToDelete(null);
    } catch (error) {
      toast.error('Failed to delete document');
    }
  };

  const handleDownload = (documentId: string) => {
    setDocumentToDownload(documentId);
  };

  // Trigger download when URL is ready
  useMemo(() => {
    if (downloadData?.url) {
      window.open(downloadData.url, '_blank');
      setDocumentToDownload(null);
    }
  }, [downloadData]);

  return (
    <ModulePage
      title="Documents"
      toolbarLeft={<FilterBar.ViewToggle value={viewMode} onChange={setViewMode} options={['grid', 'list']} />}
      toolbar={
        <FilterBar>
          <FilterBar.Search
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search documents..."
          />
          <FilterBar.Select
            value={typeFilter}
            onChange={setTypeFilter}
            options={typeOptions}
          />
          <FilterBar.Select
            value={visibilityFilter}
            onChange={(v) => setVisibilityFilter(v as DocumentVisibility | '')}
            options={visibilityOptions}
          />
        </FilterBar>
      }
      actions={<PageHeaderAction onClick={() => setIsUploadModalOpen(true)} icon={Plus}>Upload Document</PageHeaderAction>}
    >
      {/* Documents View */}
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
        </div>
      ) : viewMode === 'grid' ? (
        <ContentListPanel className="mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 p-4">
            {documentsData?.documents.map((doc) => (
              <DocumentCard
                key={doc._id}
                document={doc}
                documentTypeName={typeMap[doc.documentTypeId as string]}
                onDownload={() => handleDownload(doc._id)}
                onDelete={() => setDocumentToDelete(doc)}
              />
            ))}
            {documentsData?.documents.length === 0 && (
              <div className="col-span-full text-center py-12 text-muted-foreground">
                No documents found. Upload your first document to get started.
              </div>
            )}
          </div>
        </ContentListPanel>
      ) : (
        <ContentListPanel className="mt-4">
          <FinderList
            documents={documentsData?.documents || []}
            typeMap={typeMap}
            onDownload={handleDownload}
            onDelete={setDocumentToDelete}
          />
        </ContentListPanel>
      )}

      {/* Upload Modal */}
      <UploadDocumentModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
      />

      {/* Delete Confirmation */}
      <ConfirmDialog
        isOpen={!!documentToDelete}
        onClose={() => setDocumentToDelete(null)}
        onConfirm={handleDelete}
        title="Delete Document"
        message={`Are you sure you want to delete "${documentToDelete?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />
    </ModulePage>
  );
}
