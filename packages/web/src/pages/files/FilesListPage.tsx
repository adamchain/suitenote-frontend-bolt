import { useState, useMemo, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  useFiles,
  useFileTypes,
  useDeleteFile,
  useUpdateFile,
  useUpdateFolder,
  useUploadFile,
  useFolders,
  useAllFolders,
  useAllFiles,
  useDeleteFolder,
  useFolderBreadcrumb,
  useDocuSealTemplates,
  type FileListParams,
} from '../../services/files.api';
import {
  useCreateSpreadsheet,
  useAllSpreadsheets,
  useMoveSpreadsheetToFolder,
  useDeleteSpreadsheet,
} from '../../services/spreadsheets.api';
import type { SpreadsheetListItem } from '@standard/shared';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { FilterBar } from '../../components/ui/FilterBar';
import { EmptyState } from '../../components/ui/EmptyState';
import { Dropdown } from '../../components/ui/Dropdown';
import { DocumentIcon } from '../../components/documents';
import { UploadFileModal } from '../../components/files/UploadFileModal';
import { CreateFolderModal } from '../../components/files/CreateFolderModal';
import { SendForSignatureModal } from '../../components/files/SendForSignatureModal';
import { EditFileModal, FileDrawer } from '../../components/files';
import { ModulePage } from '../../components/modules/_shared';
import { cn, formatFileSize, formatRelativeTime } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import type { File, FileVisibility, ESignatureStatus, Folder } from '@standard/shared';
import {
  CaretDown,
  CaretRight,
  CheckCircle,
  Clock,
  Download,
  FileText,
  Folder as FolderIcon,
  FolderOpen,
  FolderPlus,
  House,
  PaperPlaneTilt,
  Pencil,
  Plus,
  Signature,
  Table,
  Trash,
  Upload,
  WarningCircle,
} from '@phosphor-icons/react';
import type { ViewMode } from '../../components/ui/FilterBar';

// ============================================================================
// STATUS BADGES
// ============================================================================

function SignatureStatusBadge({ status }: { status: ESignatureStatus }) {
  const config = {
    none: { label: 'No Signature', className: 'bg-muted text-foreground', icon: null },
    pending: { label: 'Pending', className: 'bg-yellow-100 text-yellow-700', icon: Clock },
    awaiting: { label: 'Awaiting', className: 'bg-primary-100 text-primary-600', icon: PaperPlaneTilt },
    completed: { label: 'Signed', className: 'bg-green-100 text-green-700', icon: CheckCircle },
    declined: { label: 'Declined', className: 'bg-red-100 text-red-700', icon: WarningCircle },
    expired: { label: 'Expired', className: 'bg-muted text-muted-foreground', icon: WarningCircle },
  };

  const { label, className, icon: Icon } = config[status] || config.none;

  return (
    <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium ${className}`}>
      {Icon && <Icon className="h-3 w-3" />}
      {label}
    </span>
  );
}

// ============================================================================
// FILES TAB CONTENT
// ============================================================================

// Tree node types for list view
interface TreeNode {
  type: 'folder' | 'file' | 'spreadsheet';
  id: string;
  name: string;
  depth: number;
  folder?: Folder;
  file?: File;
  spreadsheet?: SpreadsheetListItem;
  childCount?: number;
  totalSize?: number;
}

function FilesTabContent({
  onUpload,
  onSendForSignature,
  onEditFile,
  onSelectFile,
  currentFolderId,
  onFolderChange,
  viewMode,
  searchTerm,
  typeFilter,
  visibilityFilter,
  expandedFolders,
  setExpandedFolders,
}: {
  onUpload: () => void;
  onSendForSignature: (file: File) => void;
  onEditFile: (file: File) => void;
  onSelectFile: (file: File) => void;
  currentFolderId: string | null;
  onFolderChange: (folderId: string | null) => void;
  viewMode: ViewMode;
  searchTerm: string;
  typeFilter: string;
  visibilityFilter: FileVisibility | '';
  expandedFolders: Set<string>;
  setExpandedFolders: React.Dispatch<React.SetStateAction<Set<string>>>;
}) {
  const navigate = useNavigate();
  const [fileToDelete, setFileToDelete] = useState<File | null>(null);
  const [folderToDelete, setFolderToDelete] = useState<Folder | null>(null);
  const [spreadsheetToDelete, setSpreadsheetToDelete] = useState<SpreadsheetListItem | null>(null);

  const params: FileListParams = {
    search: searchTerm || undefined,
    fileTypeId: typeFilter || undefined,
    visibility: visibilityFilter || undefined,
    folderId: searchTerm ? undefined : currentFolderId, // Show all files when searching
  };

  const { data: filesData, isLoading } = useFiles(params);
  const { data: folders = [] } = useFolders(searchTerm ? undefined : currentFolderId);
  const { data: breadcrumb = [] } = useFolderBreadcrumb(currentFolderId || '');

  // Fetch spreadsheets for this folder
  const { data: allSpreadsheetsData } = useAllSpreadsheets();
  const allSpreadsheets = allSpreadsheetsData?.spreadsheets || [];
  // Filter spreadsheets by current folder (for grid view)
  const spreadsheets = allSpreadsheets.filter((s) => {
    const fId = (s as any).folderId;
    if (searchTerm) return true; // Show all when searching
    return fId === currentFolderId || (fId === null && currentFolderId === null) || (fId === undefined && currentFolderId === null);
  });
  const deleteSpreadsheetMutation = useDeleteSpreadsheet();
  const moveSpreadsheetMutation = useMoveSpreadsheetToFolder();

  // For list view - fetch all folders and files
  const { data: allFolders = [] } = useAllFolders();
  const { data: allFilesData } = useAllFiles();
  const allFiles = allFilesData?.files || [];

  // Build tree structure for list view - respects expanded/collapsed state
  const treeNodes = useMemo(() => {
    if (viewMode !== 'list') return [];

    const nodes: TreeNode[] = [];

    // Create a map of folder children
    const folderChildren = new Map<string | null, Folder[]>();
    const filesByFolder = new Map<string | null, File[]>();
    const spreadsheetsByFolder = new Map<string | null, SpreadsheetListItem[]>();

    // Group folders by parent
    allFolders.forEach(folder => {
      const parentId = (folder as any).parentId || null;
      if (!folderChildren.has(parentId)) {
        folderChildren.set(parentId, []);
      }
      folderChildren.get(parentId)!.push(folder);
    });

    // Group files by folder
    allFiles.forEach(file => {
      const folderId = (file as any).folderId || null;
      if (!filesByFolder.has(folderId)) {
        filesByFolder.set(folderId, []);
      }
      filesByFolder.get(folderId)!.push(file);
    });

    // Group spreadsheets by folder
    allSpreadsheets.forEach(spreadsheet => {
      const folderId = (spreadsheet as any).folderId || null;
      if (!spreadsheetsByFolder.has(folderId)) {
        spreadsheetsByFolder.set(folderId, []);
      }
      spreadsheetsByFolder.get(folderId)!.push(spreadsheet);
    });

    // Calculate folder sizes recursively
    const calculateFolderSize = (folderId: string | null): number => {
      let size = 0;
      const files = filesByFolder.get(folderId) || [];
      files.forEach(file => size += file.sizeBytes);

      const subfolders = folderChildren.get(folderId) || [];
      subfolders.forEach(subfolder => {
        size += calculateFolderSize(subfolder._id);
      });
      return size;
    };

    // Recursive function to add nodes - respects expanded state
    const addNodes = (parentId: string | null, depth: number) => {
      // Add subfolders
      const subfolders = folderChildren.get(parentId) || [];
      subfolders.sort((a, b) => a.name.localeCompare(b.name));

      for (const folder of subfolders) {
        const childFolders = folderChildren.get(folder._id) || [];
        const childFiles = filesByFolder.get(folder._id) || [];
        const childSpreadsheets = spreadsheetsByFolder.get(folder._id) || [];
        const totalSize = calculateFolderSize(folder._id);
        const hasChildren = childFolders.length + childFiles.length + childSpreadsheets.length > 0;
        const isExpanded = expandedFolders.has(folder._id);

        nodes.push({
          type: 'folder',
          id: folder._id,
          name: folder.name,
          depth,
          folder,
          childCount: childFolders.length + childFiles.length + childSpreadsheets.length,
          totalSize,
        });

        // Only show children if folder is expanded
        if (isExpanded && hasChildren) {
          addNodes(folder._id, depth + 1);
        }
      }

      // Add files at this level (files at root or in expanded folders)
      const files = filesByFolder.get(parentId) || [];
      files.sort((a, b) => a.name.localeCompare(b.name));

      for (const file of files) {
        nodes.push({
          type: 'file',
          id: file._id,
          name: file.name,
          depth,
          file,
        });
      }

      // Add spreadsheets at this level
      const folderSpreadsheets = spreadsheetsByFolder.get(parentId) || [];
      folderSpreadsheets.sort((a, b) => a.name.localeCompare(b.name));

      for (const spreadsheet of folderSpreadsheets) {
        nodes.push({
          type: 'spreadsheet',
          id: spreadsheet._id,
          name: spreadsheet.name,
          depth,
          spreadsheet,
        });
      }
    };

    // Start from root (root level is always shown)
    addNodes(null, 0);

    return nodes;
  }, [viewMode, allFolders, allFiles, allSpreadsheets, expandedFolders]);

  const toggleFolder = (folderId: string) => {
    setExpandedFolders(prev => {
      const next = new Set(prev);
      if (next.has(folderId)) {
        next.delete(folderId);
      } else {
        next.add(folderId);
      }
      return next;
    });
  };

  // Expand all root folders by default when switching to list view
  useEffect(() => {
    if (viewMode === 'list' && allFolders.length > 0 && expandedFolders.size === 0) {
      const rootFolders = allFolders.filter(f => !(f as any).parentId);
      if (rootFolders.length > 0) {
        setExpandedFolders(new Set(rootFolders.map(f => f._id)));
      }
    }
  }, [viewMode, allFolders]);
  const { data: fileTypes = [] } = useFileTypes();
  const deleteMutation = useDeleteFile();
  const deleteFolderMutation = useDeleteFolder();
  const updateFileMutation = useUpdateFile();
  const updateFolderMutation = useUpdateFolder();
  const uploadFileMutation = useUploadFile();
  const [dragOverFolderId, setDragOverFolderId] = useState<string | null>(null);
  const [dragOverRoot, setDragOverRoot] = useState(false);
  const [draggingItem, setDraggingItem] = useState<{ type: 'file' | 'folder' | 'spreadsheet'; id: string } | null>(null);
  const [externalDragOver, setExternalDragOver] = useState<string | null>(null); // folderId or 'root'

  const typeMap = useMemo(() => {
    return fileTypes.reduce((acc, type) => {
      acc[type._id] = type.label;
      return acc;
    }, {} as Record<string, string>);
  }, [fileTypes]);

  const handleDelete = async () => {
    if (!fileToDelete) return;
    try {
      await deleteMutation.mutateAsync(fileToDelete._id);
      toast.success('File deleted');
      setFileToDelete(null);
    } catch {
      toast.error('Failed to delete file');
    }
  };

  const handleDeleteFolder = async () => {
    if (!folderToDelete) return;
    try {
      await deleteFolderMutation.mutateAsync({ id: folderToDelete._id, moveFilesToRoot: true });
      toast.success('Folder deleted');
      setFolderToDelete(null);
    } catch {
      toast.error('Failed to delete folder');
    }
  };

  const handleDeleteSpreadsheet = async () => {
    if (!spreadsheetToDelete) return;
    try {
      await deleteSpreadsheetMutation.mutateAsync(spreadsheetToDelete._id);
      toast.success('Spreadsheet deleted');
      setSpreadsheetToDelete(null);
    } catch {
      toast.error('Failed to delete spreadsheet');
    }
  };

  // Drag and drop handlers
  const handleDragStart = (e: React.DragEvent, item: { type: 'file' | 'folder' | 'spreadsheet'; id: string; name: string }) => {
    e.dataTransfer.setData('application/json', JSON.stringify(item));
    e.dataTransfer.effectAllowed = 'move';
    setDraggingItem({ type: item.type, id: item.id });
  };

  const handleDragEnd = () => {
    setDraggingItem(null);
    setDragOverFolderId(null);
    setDragOverRoot(false);
  };

  const handleDragOver = (e: React.DragEvent, folderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    // Don't allow dropping a folder onto itself
    if (draggingItem?.type === 'folder' && draggingItem.id === folderId) {
      e.dataTransfer.dropEffect = 'none';
      return;
    }
    e.dataTransfer.dropEffect = 'move';
    setDragOverFolderId(folderId);
    setDragOverRoot(false);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    // Only clear if we're actually leaving the element (not entering a child)
    const relatedTarget = e.relatedTarget as HTMLElement;
    if (!relatedTarget || !e.currentTarget.contains(relatedTarget)) {
      setDragOverFolderId(null);
    }
  };

  const handleDropOnFolder = async (e: React.DragEvent, targetFolderId: string) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverFolderId(null);
    setDraggingItem(null);

    const jsonData = e.dataTransfer.getData('application/json');
    if (!jsonData) return;

    try {
      const { type, id, name } = JSON.parse(jsonData);
      if (!id) return;

      // Don't allow dropping a folder onto itself
      if (type === 'folder' && id === targetFolderId) {
        return;
      }

      if (type === 'file') {
        await updateFileMutation.mutateAsync({ _id: id, folderId: targetFolderId });
        toast.success(`Moved "${name}" to folder`);
      } else if (type === 'folder') {
        await updateFolderMutation.mutateAsync({ _id: id, parentId: targetFolderId });
        toast.success(`Moved folder "${name}"`);
      } else if (type === 'spreadsheet') {
        await moveSpreadsheetMutation.mutateAsync({ id, folderId: targetFolderId });
        toast.success(`Moved spreadsheet "${name}" to folder`);
      }
    } catch {
      toast.error('Failed to move item');
    }
  };

  const handleDropOnBreadcrumb = async (e: React.DragEvent, targetFolderId: string | null) => {
    e.preventDefault();
    e.stopPropagation();
    setDragOverRoot(false);
    setDragOverFolderId(null);
    setDraggingItem(null);

    const jsonData = e.dataTransfer.getData('application/json');
    if (!jsonData) return;

    try {
      const { type, id, name } = JSON.parse(jsonData);
      if (!id) return;

      if (type === 'file') {
        await updateFileMutation.mutateAsync({ _id: id, folderId: targetFolderId });
        toast.success(targetFolderId ? `Moved "${name}" to folder` : `Moved "${name}" to root`);
      } else if (type === 'folder') {
        // Don't move folder to itself
        if (id === targetFolderId) return;
        await updateFolderMutation.mutateAsync({ _id: id, parentId: targetFolderId });
        toast.success(targetFolderId ? `Moved folder "${name}"` : `Moved folder "${name}" to root`);
      } else if (type === 'spreadsheet') {
        await moveSpreadsheetMutation.mutateAsync({ id, folderId: targetFolderId });
        toast.success(targetFolderId ? `Moved spreadsheet "${name}" to folder` : `Moved spreadsheet "${name}" to root`);
      }
    } catch {
      toast.error('Failed to move item');
    }
  };

  const handleRootDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    setDragOverRoot(true);
    setDragOverFolderId(null);
  };

  const handleRootDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOverRoot(false);
  };

  // Handle external file drop on folder
  const handleExternalDragOver = (e: React.DragEvent, targetId: string | null) => {
    // Only handle if it's an external file drag
    if (e.dataTransfer.types.includes('Files')) {
      e.preventDefault();
      e.stopPropagation();
      e.dataTransfer.dropEffect = 'copy';
      setExternalDragOver(targetId ?? 'root');
    }
  };

  const handleExternalDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    // Only clear if we're actually leaving (not entering a child)
    const relatedTarget = e.relatedTarget as HTMLElement;
    if (!relatedTarget || !e.currentTarget.contains(relatedTarget)) {
      setExternalDragOver(null);
    }
  };

  const handleExternalFileDrop = async (e: React.DragEvent, targetFolderId: string | null) => {
    e.preventDefault();
    e.stopPropagation();
    setExternalDragOver(null);

    const files = Array.from(e.dataTransfer.files);
    if (files.length === 0) return;

    // Get default file type (first one available)
    const defaultTypeId = fileTypes[0]?._id;
    if (!defaultTypeId) {
      toast.error('Please configure file types first');
      return;
    }

    toast.info(`Uploading ${files.length} file${files.length > 1 ? 's' : ''}...`);

    let successCount = 0;
    let errorCount = 0;

    for (const file of files) {
      try {
        await uploadFileMutation.mutateAsync({
          file,
          fileTypeId: defaultTypeId,
          folderId: targetFolderId || undefined,
          name: file.name.replace(/\.[^/.]+$/, ''), // Remove extension for display name
        });
        successCount++;
      } catch {
        errorCount++;
      }
    }

    if (successCount > 0) {
      toast.success(`Uploaded ${successCount} file${successCount > 1 ? 's' : ''}`);
    }
    if (errorCount > 0) {
      toast.error(`Failed to upload ${errorCount} file${errorCount > 1 ? 's' : ''}`);
    }
  };

  const columns: ColumnDef<File>[] = [
    {
      accessorKey: 'name',
      header: 'Name',
      cell: ({ row }) => (
        <div className="flex items-center gap-3">
          <DocumentIcon mimeType={row.original.mimeType} className="h-5 w-5" />
          <div>
            <p className="font-medium text-foreground">{row.original.name}</p>
            <p className="text-xs text-muted-foreground">{row.original.fileName}</p>
          </div>
        </div>
      ),
    },
    {
      accessorKey: 'fileTypeId',
      header: 'Type',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">
          {typeMap[(row.original as any).fileTypeId as string] || 'Unknown'}
        </span>
      ),
    },
    {
      accessorKey: 'sizeBytes',
      header: 'Size',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{formatFileSize(row.original.sizeBytes)}</span>
      ),
    },
    {
      accessorKey: 'visibility',
      header: 'Visibility',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground capitalize">
          {row.original.visibility === 'portal_visible' ? 'Portal Visible' : 'Internal'}
        </span>
      ),
    },
    {
      accessorKey: 'createdAt',
      header: 'Uploaded',
      cell: ({ row }) => (
        <span className="text-sm text-muted-foreground">{formatRelativeTime(row.original.createdAt)}</span>
      ),
    },
    {
      id: 'actions',
      cell: ({ row }) => (
        <Dropdown
          items={[
            ...(row.original.mimeType === 'application/pdf' && row.original.eSignatureStatus === 'none'
              ? [
                  {
                    label: 'Send for Signature',
                    icon: <Signature className="h-4 w-4" />,
                    onClick: () => onSendForSignature(row.original),
                  },
                ]
              : []),
            {
              label: 'Download',
              icon: <Download className="h-4 w-4" />,
              onClick: () => toast.info('Download feature coming soon'),
            },
            {
              label: 'Delete',
              icon: <Trash className="h-4 w-4" />,
              onClick: () => setFileToDelete(row.original),
              variant: 'danger',
            },
          ]}
        />
      ),
    },
  ];

  return (
    <div className="space-y-3">
      {/* Breadcrumb Navigation */}
      {!searchTerm && currentFolderId && (
        <div className="flex items-center gap-1 text-xs">
          <button
            onClick={() => onFolderChange(null)}
            onDragOver={handleRootDragOver}
            onDragLeave={handleRootDragLeave}
            onDrop={(e) => handleDropOnBreadcrumb(e, null)}
            className={cn(
              'flex items-center gap-1 px-1.5 py-0.5 rounded transition-all',
              'text-muted-foreground hover:bg-accent hover:text-foreground',
              dragOverRoot && 'bg-primary/20 ring-2 ring-primary text-foreground scale-105'
            )}
          >
            <House className="h-3.5 w-3.5" />
            <span>Files</span>
          </button>
          {breadcrumb.map((folder) => (
            <div key={folder._id} className="flex items-center gap-1">
              <CaretRight className="h-3 w-3 text-muted-foreground" />
              <button
                onClick={() => onFolderChange(folder._id)}
                onDragOver={(e) => handleDragOver(e, folder._id)}
                onDragLeave={handleDragLeave}
                onDrop={(e) => handleDropOnBreadcrumb(e, folder._id)}
                className={cn(
                  'px-1.5 py-0.5 rounded transition-all',
                  currentFolderId === folder._id ? 'text-foreground font-medium' : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                  dragOverFolderId === folder._id && 'bg-primary/20 ring-2 ring-primary text-foreground scale-105'
                )}
              >
                {folder.name}
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Files View */}
      {isLoading ? (
        <div className="flex items-center justify-center h-48">
          <div className="animate-spin rounded-full h-6 w-6 border-2 border-border border-t-primary" />
        </div>
      ) : viewMode === 'grid' ? (
        folders.length === 0 && filesData?.files.length === 0 && spreadsheets.length === 0 ? (
          <EmptyState
            icon="file"
            title={currentFolderId ? "This folder is empty" : "No files yet"}
            description={currentFolderId ? "Upload files or create subfolders" : "Upload your first file to get started"}
            action={{ label: 'Upload File', onClick: onUpload }}
            className="py-12"
          />
        ) : (
          <div
            className={cn(
              "grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-3 transition-all",
              externalDragOver === 'current' && "bg-primary/5 ring-2 ring-primary ring-dashed rounded-lg p-2"
            )}
            onDragOver={(e) => {
              // Only capture if dragging over empty space (not a folder)
              if (e.dataTransfer.types.includes('Files') && !externalDragOver) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                setExternalDragOver('current');
              }
            }}
            onDragLeave={(e) => {
              if (externalDragOver === 'current') {
                const relatedTarget = e.relatedTarget as HTMLElement;
                if (!relatedTarget || !e.currentTarget.contains(relatedTarget)) {
                  setExternalDragOver(null);
                }
              }
            }}
            onDrop={(e) => {
              if (externalDragOver === 'current' && e.dataTransfer.files.length > 0) {
                handleExternalFileDrop(e, currentFolderId);
              }
            }}
          >
            {/* Drop overlay for current folder */}
            {externalDragOver === 'current' && (
              <div className="col-span-full flex items-center justify-center py-6 border-2 border-dashed border-primary rounded-lg bg-primary/5">
                <div className="text-center">
                  <FolderOpen className="h-6 w-6 text-primary mx-auto mb-1" />
                  <p className="text-xs text-primary font-medium">Drop files here</p>
                </div>
              </div>
            )}
            {/* Folders */}
            {!searchTerm && folders.map((folder) => {
              const isInternalDropTarget = dragOverFolderId === folder._id && !(draggingItem?.type === 'folder' && draggingItem.id === folder._id);
              const isExternalDropTarget = externalDragOver === folder._id;
              const isDragging = draggingItem?.type === 'folder' && draggingItem.id === folder._id;

              return (
              <div
                key={folder._id}
                draggable
                onDragStart={(e) => handleDragStart(e, { type: 'folder', id: folder._id, name: folder.name })}
                onDragEnd={handleDragEnd}
                onClick={() => onFolderChange(folder._id)}
                onDragOver={(e) => {
                  handleDragOver(e, folder._id);
                  handleExternalDragOver(e, folder._id);
                }}
                onDragLeave={(e) => {
                  handleDragLeave(e);
                  handleExternalDragLeave(e);
                }}
                onDrop={(e) => {
                  if (e.dataTransfer.types.includes('Files') && e.dataTransfer.files.length > 0) {
                    handleExternalFileDrop(e, folder._id);
                  } else {
                    handleDropOnFolder(e, folder._id);
                  }
                }}
                className={cn(
                  "group relative bg-card border border-border rounded-xl overflow-hidden cursor-pointer transition-all",
                  "hover:border-primary/50 hover:shadow-md",
                  (isInternalDropTarget || isExternalDropTarget) && "border-primary ring-2 ring-primary scale-105",
                  isDragging && "opacity-50"
                )}
              >
                {/* Folder preview area */}
                <div className="relative h-28 bg-muted/30 flex items-center justify-center">
                  <div
                    className="w-full h-full flex items-center justify-center"
                    style={{ backgroundColor: folder.color ? `${folder.color}10` : 'rgba(59, 130, 246, 0.1)' }}
                  >
                    <FolderIcon
                      className="h-12 w-12"
                      style={{ color: folder.color || '#3b82f6' }}
                      weight="fill"
                    />
                  </div>
                </div>
                {/* Folder info */}
                <div className="p-3">
                  <div className="flex items-start gap-2">
                    <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center">
                      <FolderIcon
                        className="w-5 h-5"
                        style={{ color: folder.color || '#3b82f6' }}
                        weight="fill"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-foreground truncate">{folder.name}</p>
                      <p className="text-xs text-muted-foreground">Folder</p>
                    </div>
                  </div>
                </div>
              </div>
              );
            })}

            {/* Files - Google Drive style cards */}
            {filesData?.files.map((file) => {
              const isDoc = file.mimeType === 'text/html' || file.mimeType === 'application/x-plain-doc';
              const isPdf = file.mimeType === 'application/pdf';
              const isImage = file.mimeType?.startsWith('image/');

              return (
                <div
                  key={file._id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, { type: 'file', id: file._id, name: file.name })}
                  onDragEnd={handleDragEnd}
                  onClick={() => onSelectFile(file)}
                  className={cn(
                    "group relative bg-card border border-border rounded-xl overflow-hidden cursor-pointer transition-all",
                    "hover:border-primary/50 hover:shadow-md",
                    draggingItem?.type === 'file' && draggingItem.id === file._id && "opacity-50"
                  )}
                >
                  {/* File preview area - Google Drive style */}
                  <div className="relative h-28 bg-muted/30 flex items-center justify-center">
                    {isImage ? (
                      <div className="w-full h-full bg-gradient-to-br from-purple-500/20 to-pink-500/20 flex items-center justify-center">
                        <DocumentIcon mimeType={file.mimeType} className="h-12 w-12 text-purple-500" />
                      </div>
                    ) : isDoc ? (
                      <div className="w-full h-full bg-gradient-to-br from-blue-500/20 to-blue-600/20 flex items-center justify-center">
                        <svg className="w-12 h-12 text-blue-500" viewBox="0 0 24 24" fill="currentColor">
                          <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20M8,12H16V14H8V12M8,16H13V18H8V16" />
                        </svg>
                      </div>
                    ) : isPdf ? (
                      <div className="w-full h-full bg-gradient-to-br from-red-500/20 to-red-600/20 flex items-center justify-center">
                        <DocumentIcon mimeType={file.mimeType} className="h-12 w-12 text-red-500" />
                      </div>
                    ) : (
                      <div className="w-full h-full bg-gradient-to-br from-gray-500/10 to-gray-600/10 flex items-center justify-center">
                        <DocumentIcon mimeType={file.mimeType} className="h-12 w-12 text-muted-foreground" />
                      </div>
                    )}

                    {/* Hover actions overlay */}
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (isDoc) {
                            // Open doc editor
                            const fileToEdit = filesData?.files.find(f => f._id === file._id);
                            if (fileToEdit) {
                              onEditFile(fileToEdit);
                            }
                          } else {
                            onSelectFile(file);
                          }
                        }}
                        className="p-2 bg-white/20 rounded-full hover:bg-white/30 transition-colors"
                        title={isDoc ? "Edit document" : "View file"}
                      >
                        {isDoc ? (
                          <Pencil className="h-4 w-4 text-white" />
                        ) : (
                          <FileText className="h-4 w-4 text-white" />
                        )}
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          const encodedPath = encodeURIComponent(file.storagePath);
                          const url = `https://firebasestorage.googleapis.com/v0/b/suitenote-5fcb8.firebasestorage.app/o/${encodedPath}?alt=media`;
                          window.open(url, '_blank');
                        }}
                        className="p-2 bg-white/20 rounded-full hover:bg-white/30 transition-colors"
                        title="Download"
                      >
                        <Download className="h-4 w-4 text-white" />
                      </button>
                    </div>
                  </div>

                  {/* File info - Google Drive style */}
                  <div className="p-3">
                    <div className="flex items-start gap-2">
                      <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center">
                        {isDoc ? (
                          <svg className="w-5 h-5 text-blue-500" viewBox="0 0 24 24" fill="currentColor">
                            <path d="M14,2H6A2,2 0 0,0 4,4V20A2,2 0 0,0 6,22H18A2,2 0 0,0 20,20V8L14,2M18,20H6V4H13V9H18V20" />
                          </svg>
                        ) : (
                          <DocumentIcon mimeType={file.mimeType} className="h-5 w-5 text-muted-foreground" />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                        <p className="text-xs text-muted-foreground">
                          {formatFileSize(file.sizeBytes)} · {formatRelativeTime(file.createdAt)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}

            {/* Spreadsheets - Google Sheets style cards */}
            {spreadsheets.map((spreadsheet) => {
              return (
                <div
                  key={spreadsheet._id}
                  draggable
                  onDragStart={(e) => handleDragStart(e, { type: 'spreadsheet', id: spreadsheet._id, name: spreadsheet.name })}
                  onDragEnd={handleDragEnd}
                  onClick={() => navigate(`/spreadsheets/${spreadsheet._id}`)}
                  className={cn(
                    "group relative bg-card border border-border rounded-xl overflow-hidden cursor-pointer transition-all",
                    "hover:border-primary/50 hover:shadow-md",
                    draggingItem?.type === 'spreadsheet' && draggingItem.id === spreadsheet._id && "opacity-50"
                  )}
                >
                  {/* Spreadsheet preview area */}
                  <div className="relative h-28 bg-gradient-to-br from-green-500/20 to-green-600/20 flex items-center justify-center">
                    <Table className="h-12 w-12 text-green-500" weight="duotone" />

                    {/* Hover actions overlay */}
                    <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          navigate(`/spreadsheets/${spreadsheet._id}`);
                        }}
                        className="p-2 bg-white/20 rounded-full hover:bg-white/30 transition-colors"
                        title="Open spreadsheet"
                      >
                        <Pencil className="h-4 w-4 text-white" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setSpreadsheetToDelete(spreadsheet);
                        }}
                        className="p-2 bg-white/20 rounded-full hover:bg-red-500/50 transition-colors"
                        title="Delete"
                      >
                        <Trash className="h-4 w-4 text-white" />
                      </button>
                    </div>
                  </div>

                  {/* Spreadsheet info */}
                  <div className="p-3">
                    <div className="flex items-start gap-2">
                      <div className="flex-shrink-0 w-6 h-6 flex items-center justify-center">
                        <Table className="w-5 h-5 text-green-500" />
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium text-foreground truncate">{spreadsheet.name}</p>
                        <p className="text-xs text-muted-foreground">
                          Spreadsheet · {formatRelativeTime(spreadsheet.updatedAt)}
                        </p>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )
      ) : (
        /* List View - Tree Directory Style (minimalist, no card wrapper) */
        treeNodes.length === 0 ? (
          <div
            className={cn(
              "transition-all rounded-lg",
              externalDragOver === 'current' && "ring-2 ring-primary ring-dashed bg-primary/5"
            )}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes('Files')) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                setExternalDragOver('current');
              }
            }}
            onDragLeave={(e) => {
              const relatedTarget = e.relatedTarget as HTMLElement;
              if (!relatedTarget || !e.currentTarget.contains(relatedTarget)) {
                setExternalDragOver(null);
              }
            }}
            onDrop={(e) => {
              if (e.dataTransfer.types.includes('Files') && e.dataTransfer.files.length > 0) {
                handleExternalFileDrop(e, currentFolderId);
              }
            }}
          >
            {externalDragOver === 'current' ? (
              <div className="flex flex-col items-center justify-center py-12">
                <FolderOpen className="h-8 w-8 text-primary mb-2" />
                <p className="text-sm text-primary font-medium">Drop files here</p>
              </div>
            ) : (
              <EmptyState
                icon="file"
                title="No files yet"
                description="Upload your first file to get started"
                action={{ label: 'Upload File', onClick: onUpload }}
                className="py-12"
              />
            )}
          </div>
        ) : (
          <div
            className={cn(
              "transition-all",
              externalDragOver === 'current' && "ring-2 ring-primary ring-dashed rounded-lg"
            )}
            onDragOver={(e) => {
              if (e.dataTransfer.types.includes('Files')) {
                e.preventDefault();
                e.dataTransfer.dropEffect = 'copy';
                if (!externalDragOver || externalDragOver === 'current') {
                  setExternalDragOver('current');
                }
              }
            }}
            onDragLeave={(e) => {
              if (externalDragOver === 'current') {
                const relatedTarget = e.relatedTarget as HTMLElement;
                if (!relatedTarget || !e.currentTarget.contains(relatedTarget)) {
                  setExternalDragOver(null);
                }
              }
            }}
            onDrop={(e) => {
              if (e.dataTransfer.types.includes('Files') && e.dataTransfer.files.length > 0) {
                if (externalDragOver === 'current' || !externalDragOver) {
                  handleExternalFileDrop(e, currentFolderId);
                }
              }
            }}
          >
            {/* Drop overlay for current folder in list view */}
            {externalDragOver === 'current' && (
              <div className="list-row border-primary bg-primary/5">
                <div className="flex items-center justify-center gap-2 w-full">
                  <FolderOpen className="h-4 w-4 text-primary" />
                  <p className="text-xs text-primary font-medium">Drop files here</p>
                </div>
              </div>
            )}
            {/* Header Row — shared list-row style */}
            <div className="list-row list-row--grid grid-cols-12 gap-3 text-[11px] font-medium text-muted-foreground uppercase tracking-wide">
              <div className="col-span-6">Name</div>
              <div className="col-span-2">Type</div>
              <div className="col-span-2">Size</div>
              <div className="col-span-2">Modified</div>
            </div>

            {/* Tree Nodes */}
            {treeNodes.map((node) => {
              const indentPx = node.depth * 24;

              if (node.type === 'folder' && node.folder) {
                const folder = node.folder;
                const hasChildren = (node.childCount || 0) > 0;
                const isExpanded = expandedFolders.has(folder._id);
                const isDragging = draggingItem?.type === 'folder' && draggingItem.id === folder._id;
                const isInternalDropTarget = dragOverFolderId === folder._id && !isDragging;
                const isExternalDropTarget = externalDragOver === folder._id;
                const isDropTarget = isInternalDropTarget || isExternalDropTarget;

                return (
                  <div
                    key={`folder-${folder._id}`}
                    draggable
                    onDragStart={(e) => handleDragStart(e, { type: 'folder', id: folder._id, name: folder.name })}
                    onDragEnd={handleDragEnd}
                    onDragOver={(e) => {
                      handleDragOver(e, folder._id);
                      handleExternalDragOver(e, folder._id);
                    }}
                    onDragLeave={(e) => {
                      handleDragLeave(e);
                      handleExternalDragLeave(e);
                    }}
                    onDrop={(e) => {
                      if (e.dataTransfer.types.includes('Files') && e.dataTransfer.files.length > 0) {
                        handleExternalFileDrop(e, folder._id);
                      } else {
                        handleDropOnFolder(e, folder._id);
                      }
                    }}
                    className={cn(
                      "list-row list-row--grid list-row--interactive grid-cols-12 gap-4 cursor-pointer group transition-all",
                      isDropTarget && "bg-primary/10 border-primary ring-1 ring-primary",
                      isDragging && "opacity-50"
                    )}
                  >
                    <div className="col-span-6 flex items-center gap-1 min-w-0" style={{ paddingLeft: `${indentPx}px` }}>
                      {/* Expand/Collapse Toggle */}
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          if (hasChildren) {
                            toggleFolder(folder._id);
                          }
                        }}
                        className={cn(
                          "w-5 h-5 flex items-center justify-center rounded hover:bg-accent transition-colors flex-shrink-0",
                          !hasChildren && "invisible"
                        )}
                      >
                        {isExpanded ? (
                          <CaretDown className="h-3.5 w-3.5 text-muted-foreground" />
                        ) : (
                          <CaretRight className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                      </button>

                      {/* Folder Icon */}
                      <div
                        onClick={() => onFolderChange(folder._id)}
                        className="h-7 w-7 rounded flex items-center justify-center flex-shrink-0"
                        style={{ backgroundColor: folder.color ? `${folder.color}20` : 'rgba(59, 130, 246, 0.1)' }}
                      >
                        {isExpanded ? (
                          <FolderOpen
                            className="h-4 w-4"
                            style={{ color: folder.color || '#3b82f6' }}
                            weight="fill"
                          />
                        ) : (
                          <FolderIcon
                            className="h-4 w-4"
                            style={{ color: folder.color || '#3b82f6' }}
                            weight="fill"
                          />
                        )}
                      </div>

                      <span
                        onClick={() => onFolderChange(folder._id)}
                        className="text-sm font-medium text-foreground truncate"
                      >
                        {folder.name}
                      </span>
                      {hasChildren && (
                        <span className="text-xs text-muted-foreground flex-shrink-0">
                          ({node.childCount} item{node.childCount !== 1 ? 's' : ''})
                        </span>
                      )}
                    </div>
                    <div className="col-span-2 flex items-center">
                      <span className="text-sm text-muted-foreground">Folder</span>
                    </div>
                    <div className="col-span-2 flex items-center">
                      <span className="text-sm text-muted-foreground">
                        {node.totalSize ? formatFileSize(node.totalSize) : '—'}
                      </span>
                    </div>
                    <div className="col-span-2 flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">
                        {folder.updatedAt ? formatRelativeTime(folder.updatedAt) : formatRelativeTime(folder.createdAt)}
                      </span>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          setFolderToDelete(folder);
                        }}
                        className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded transition-colors opacity-0 group-hover:opacity-100"
                        title="Delete folder"
                      >
                        <Trash className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              }

              if (node.type === 'file' && node.file) {
                const file = node.file;
                const isDragging = draggingItem?.type === 'file' && draggingItem.id === file._id;

                return (
                  <div
                    key={`file-${file._id}`}
                    draggable
                    onDragStart={(e) => handleDragStart(e, { type: 'file', id: file._id, name: file.name })}
                    onDragEnd={handleDragEnd}
                    onClick={() => onSelectFile(file)}
                    className={cn(
                      "list-row list-row--grid list-row--interactive grid-cols-12 gap-4 cursor-pointer group transition-all",
                      isDragging && "opacity-50"
                    )}
                  >
                    <div className="col-span-6 flex items-center gap-2 min-w-0" style={{ paddingLeft: `${indentPx + 28}px` }}>
                      {/* File Icon */}
                      <DocumentIcon mimeType={file.mimeType} className="h-5 w-5 text-muted-foreground flex-shrink-0" />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground truncate">{file.name}</p>
                      </div>
                      {file.eSignatureStatus !== 'none' && (
                        <SignatureStatusBadge status={file.eSignatureStatus} />
                      )}
                    </div>
                    <div className="col-span-2 flex items-center">
                      <span className="text-sm text-muted-foreground">
                        {typeMap[(file as any).fileTypeId as string] || file.mimeType?.split('/')[1] || 'File'}
                      </span>
                    </div>
                    <div className="col-span-2 flex items-center">
                      <span className="text-sm text-muted-foreground">{formatFileSize(file.sizeBytes)}</span>
                    </div>
                    <div className="col-span-2 flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">{formatRelativeTime(file.createdAt)}</span>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            onEditFile(file);
                          }}
                          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded transition-colors"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        {file.mimeType === 'application/pdf' && file.eSignatureStatus === 'none' && (
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              onSendForSignature(file);
                            }}
                            className="p-1.5 text-primary hover:bg-primary/10 rounded transition-colors"
                            title="Send for signature"
                          >
                            <Signature className="h-4 w-4" />
                          </button>
                        )}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            const encodedPath = encodeURIComponent(file.storagePath);
                            const url = `https://firebasestorage.googleapis.com/v0/b/suitenote-5fcb8.firebasestorage.app/o/${encodedPath}?alt=media`;
                            window.open(url, '_blank');
                          }}
                          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded transition-colors"
                          title="Download"
                        >
                          <Download className="h-4 w-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setFileToDelete(file);
                          }}
                          className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded transition-colors"
                          title="Delete"
                        >
                          <Trash className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              // Spreadsheet node
              if (node.type === 'spreadsheet' && node.spreadsheet) {
                const spreadsheet = node.spreadsheet;
                const isDragging = draggingItem?.type === 'spreadsheet' && draggingItem.id === spreadsheet._id;

                return (
                  <div
                    key={`spreadsheet-${spreadsheet._id}`}
                    draggable
                    onDragStart={(e) => handleDragStart(e, { type: 'spreadsheet', id: spreadsheet._id, name: spreadsheet.name })}
                    onDragEnd={handleDragEnd}
                    onClick={() => navigate(`/spreadsheets/${spreadsheet._id}`)}
                    className={cn(
                      "list-row list-row--grid list-row--interactive grid-cols-12 gap-4 cursor-pointer group transition-all",
                      isDragging && "opacity-50"
                    )}
                  >
                    <div className="col-span-6 flex items-center gap-2 min-w-0" style={{ paddingLeft: `${indentPx + 28}px` }}>
                      {/* Spreadsheet Icon */}
                      <div className="h-7 w-7 bg-green-500/10 rounded flex items-center justify-center flex-shrink-0">
                        <Table className="h-4 w-4 text-green-500" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-foreground truncate">{spreadsheet.name}</p>
                      </div>
                    </div>
                    <div className="col-span-2 flex items-center">
                      <span className="text-sm text-muted-foreground">Spreadsheet</span>
                    </div>
                    <div className="col-span-2 flex items-center">
                      <span className="text-sm text-muted-foreground">—</span>
                    </div>
                    <div className="col-span-2 flex items-center justify-between">
                      <span className="text-sm text-muted-foreground">{formatRelativeTime(spreadsheet.updatedAt)}</span>
                      <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            navigate(`/spreadsheets/${spreadsheet._id}`);
                          }}
                          className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded transition-colors"
                          title="Edit"
                        >
                          <Pencil className="h-4 w-4" />
                        </button>
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            setSpreadsheetToDelete(spreadsheet);
                          }}
                          className="p-1.5 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded transition-colors"
                          title="Delete"
                        >
                          <Trash className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              }

              return null;
            })}
          </div>
        )
      )}

      {/* Delete File Confirmation */}
      <ConfirmDialog
        isOpen={!!fileToDelete}
        onClose={() => setFileToDelete(null)}
        onConfirm={handleDelete}
        title="Delete File"
        message={`Are you sure you want to delete "${fileToDelete?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        isLoading={deleteMutation.isPending}
      />

      {/* Delete Folder Confirmation */}
      <ConfirmDialog
        isOpen={!!folderToDelete}
        onClose={() => setFolderToDelete(null)}
        onConfirm={handleDeleteFolder}
        title="Delete Folder"
        message={`Are you sure you want to delete "${folderToDelete?.name}"? Files inside will be moved to the root folder.`}
        confirmText="Delete"
        variant="danger"
        isLoading={deleteFolderMutation.isPending}
      />

      {/* Delete Spreadsheet Confirmation */}
      <ConfirmDialog
        isOpen={!!spreadsheetToDelete}
        onClose={() => setSpreadsheetToDelete(null)}
        onConfirm={handleDeleteSpreadsheet}
        title="Delete Spreadsheet"
        message={`Are you sure you want to delete "${spreadsheetToDelete?.name}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        isLoading={deleteSpreadsheetMutation.isPending}
      />

    </div>
  );
}

// ============================================================================
// MAIN PAGE COMPONENT
// ============================================================================

export default function FilesListPage() {
  const navigate = useNavigate();
  const [isUploadModalOpen, setIsUploadModalOpen] = useState(false);
  const [isCreateFolderModalOpen, setIsCreateFolderModalOpen] = useState(false);
  const [isSendSignatureModalOpen, setIsSendSignatureModalOpen] = useState(false);
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [selectedFileForSignature, setSelectedFileForSignature] = useState<File | null>(null);
  const [selectedFileForEdit, setSelectedFileForEdit] = useState<File | null>(null);
  const [currentFolderId, setCurrentFolderId] = useState<string | null>(null);
  // Phase Two: Drawer state for viewing files without navigation
  const [selectedFile, setSelectedFile] = useState<File | null>(null);

  // Lifted filter state for header toolbar
  const [viewMode, setViewMode] = useState<ViewMode>('list');
  const [searchTerm, setSearchTerm] = useState('');
  const [typeFilter, setTypeFilter] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<FileVisibility | ''>('');
  const [expandedFolders, setExpandedFolders] = useState<Set<string>>(new Set());

  const { data: templates = [] } = useDocuSealTemplates();
  const { data: fileTypesData } = useFileTypes();
  const { data: allFoldersData } = useAllFolders();
  const { data: allFilesData } = useAllFiles();
  const allFolders = allFoldersData || [];
  const allFiles = allFilesData?.files || [];
  const createSpreadsheetMutation = useCreateSpreadsheet();

  // Create a new spreadsheet and navigate to it
  const handleCreateSpreadsheet = async () => {
    try {
      const spreadsheet = await createSpreadsheetMutation.mutateAsync({
        name: 'Untitled Spreadsheet',
        folderId: currentFolderId || undefined,
      });
      navigate(`/spreadsheets/${spreadsheet._id}`);
    } catch (error) {
      toast.error('Failed to create spreadsheet');
    }
  };

  const typeOptions = [
    { value: '', label: 'All Types' },
    ...(fileTypesData || []).map((ft) => ({ value: ft._id, label: ft.name })),
  ];

  const visibilityOptions = [
    { value: '', label: 'All Visibility' },
    { value: 'internal', label: 'Internal' },
    { value: 'portal_visible', label: 'Portal Visible' },
  ];

  const handleSendForSignature = (file: File) => {
    if (file.mimeType !== 'application/pdf') {
      toast.error('Only PDF files can be sent for e-signature');
      return;
    }
    setSelectedFileForSignature(file);
    setIsSendSignatureModalOpen(true);
  };

  const handleEditFile = (file: File) => {
    // If it's a plain doc (text/html), navigate to full page editor
    if (file.mimeType === 'text/html' || file.mimeType === 'application/x-plain-doc') {
      navigate(`/docs/${file._id}`);
    } else {
      // Otherwise use the basic file editor for metadata
      setSelectedFileForEdit(file);
      setIsEditModalOpen(true);
    }
  };

  // Handle file selection - docs navigate to full page editor, others open in drawer
  const handleSelectFile = (file: File) => {
    if (file.mimeType === 'text/html' || file.mimeType === 'application/x-plain-doc') {
      // Docs navigate to full page editor (like spreadsheets)
      navigate(`/docs/${file._id}`);
    } else {
      // Other files open in drawer preview
      setSelectedFile(file);
    }
  };

  // Calculate file stats
  const totalFiles = allFiles.length;
  const totalFolders = allFolders.length;
  const totalSize = allFiles.reduce((sum, f) => sum + (f.size || 0), 0);

  return (
    <ModulePage
      title="Files"
      subtitle={`${totalFiles} files · ${totalFolders} folders · ${formatFileSize(totalSize)}`}
      overflowHidden
      toolbarLeft={
        <>
          <FilterBar.ViewToggle
            value={viewMode}
            onChange={setViewMode}
            options={['grid', 'list']}
          />
          {viewMode === 'list' && allFolders.length > 0 && (
            <>
              <button
                onClick={() => setExpandedFolders(new Set(allFolders.map((f) => f._id)))}
                className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground hover:bg-accent rounded transition-colors flex items-center gap-1"
                title="Expand all"
              >
                <CaretDown className="h-3 w-3" />
              </button>
              <button
                onClick={() => setExpandedFolders(new Set())}
                className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground hover:bg-accent rounded transition-colors flex items-center gap-1"
                title="Collapse all"
              >
                <CaretRight className="h-3 w-3" />
              </button>
            </>
          )}
        </>
      }
      toolbar={
        <FilterBar>
          <FilterBar.Search
            value={searchTerm}
            onChange={setSearchTerm}
            placeholder="Search files..."
          />
          <FilterBar.Select
            value={typeFilter}
            onChange={setTypeFilter}
            options={typeOptions}
          />
          <FilterBar.Select
            value={visibilityFilter}
            onChange={(v) => setVisibilityFilter(v as FileVisibility | '')}
            options={visibilityOptions}
          />
        </FilterBar>
      }
      actions={
        <Dropdown
          align="right"
          trigger={
            <button
              type="button"
              className="inline-flex items-center justify-center gap-1.5 h-7 px-2.5 text-xs font-semibold rounded-xl transition-all bg-[#0285ff] text-white hover:bg-[#0169cc] dark:bg-[#0285ff] dark:text-white dark:hover:bg-[#0169cc] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <Plus className="h-3.5 w-3.5" />
              Add
              <CaretDown className="h-3.5 w-3.5" />
            </button>
          }
          items={[
            {
              label: 'New Folder',
              icon: <FolderPlus className="h-4 w-4" />,
              onClick: () => setIsCreateFolderModalOpen(true),
            },
            {
              label: 'New Document',
              icon: <FileText className="h-4 w-4" />,
              onClick: () => navigate(currentFolderId ? `/docs/new?folderId=${currentFolderId}` : '/docs/new'),
            },
            {
              label: 'New Spreadsheet',
              icon: <Table className="h-4 w-4" />,
              onClick: handleCreateSpreadsheet,
            },
            {
              label: 'Upload File',
              icon: <Upload className="h-4 w-4" />,
              onClick: () => setIsUploadModalOpen(true),
            },
          ]}
        />
      }
    >
      <div className="h-full min-h-0 flex flex-col">
        <FilesTabContent
          onUpload={() => setIsUploadModalOpen(true)}
          onSendForSignature={handleSendForSignature}
          onEditFile={handleEditFile}
          onSelectFile={handleSelectFile}
          currentFolderId={currentFolderId}
          onFolderChange={setCurrentFolderId}
          viewMode={viewMode}
          searchTerm={searchTerm}
          typeFilter={typeFilter}
          visibilityFilter={visibilityFilter}
          expandedFolders={expandedFolders}
          setExpandedFolders={setExpandedFolders}
        />
      </div>

      {/* Upload Modal */}
      <UploadFileModal
        isOpen={isUploadModalOpen}
        onClose={() => setIsUploadModalOpen(false)}
        folderId={currentFolderId || undefined}
      />

      {/* Create Folder Modal */}
      <CreateFolderModal
        isOpen={isCreateFolderModalOpen}
        onClose={() => setIsCreateFolderModalOpen(false)}
        parentId={currentFolderId || undefined}
      />

      {/* Send for Signature Modal */}
      {selectedFileForSignature && (
        <SendForSignatureModal
          isOpen={isSendSignatureModalOpen}
          onClose={() => {
            setIsSendSignatureModalOpen(false);
            setSelectedFileForSignature(null);
          }}
          file={selectedFileForSignature}
          templates={templates}
        />
      )}

      {/* Edit File Modal (for metadata) */}
      <EditFileModal
        isOpen={isEditModalOpen}
        onClose={() => {
          setIsEditModalOpen(false);
          setSelectedFileForEdit(null);
        }}
        file={selectedFileForEdit}
      />

      {/* Phase Two: File Drawer - view/actions without navigation */}
      <FileDrawer
        file={selectedFile ? {
          _id: selectedFile._id,
          name: selectedFile.name,
          fileName: selectedFile.fileName,
          mimeType: selectedFile.mimeType,
          sizeBytes: selectedFile.sizeBytes,
          createdAt: selectedFile.createdAt instanceof Date ? selectedFile.createdAt.toISOString() : selectedFile.createdAt,
          updatedAt: selectedFile.updatedAt instanceof Date ? selectedFile.updatedAt.toISOString() : selectedFile.updatedAt,
          storagePath: selectedFile.storagePath,
          visibility: selectedFile.visibility,
        } : null}
        open={!!selectedFile}
        onClose={() => setSelectedFile(null)}
        onDownload={async () => {
          if (selectedFile) {
            // For docs (text/html), export as PDF using print dialog
            if (selectedFile.mimeType === 'text/html' || selectedFile.mimeType === 'application/x-plain-doc') {
              try {
                // Fetch the HTML content
                const encodedPath = encodeURIComponent(selectedFile.storagePath);
                const url = `https://firebasestorage.googleapis.com/v0/b/suitenote-5fcb8.firebasestorage.app/o/${encodedPath}?alt=media`;
                const response = await fetch(url);
                const htmlContent = await response.text();

                // Open a new window with the content styled for printing
                const printWindow = window.open('', '_blank');
                if (printWindow) {
                  printWindow.document.write(`
                    <!DOCTYPE html>
                    <html>
                    <head>
                      <title>${selectedFile.name}</title>
                      <style>
                        @page {
                          margin: 0.75in;
                          size: letter;
                        }
                        body {
                          font-family: Arial, sans-serif;
                          font-size: 16px;
                          line-height: 1.625;
                          color: #202124;
                          margin: 0;
                          padding: 0;
                        }
                        h1 {
                          font-size: 1.875rem;
                          font-weight: 700;
                          margin-top: 1.5rem;
                          margin-bottom: 1rem;
                        }
                        h2 {
                          font-size: 1.5rem;
                          font-weight: 600;
                          margin-top: 1.25rem;
                          margin-bottom: 0.75rem;
                        }
                        h3 {
                          font-size: 1.25rem;
                          font-weight: 500;
                          margin-top: 1rem;
                          margin-bottom: 0.5rem;
                        }
                        p { margin: 0.5rem 0; }
                        ul {
                          list-style-type: disc;
                          padding-left: 2rem;
                          margin: 0.5rem 0;
                        }
                        ol {
                          list-style-type: decimal;
                          padding-left: 2rem;
                          margin: 0.5rem 0;
                        }
                        li { margin: 0.25rem 0; }
                        blockquote {
                          border-left: 4px solid #d1d5db;
                          padding-left: 1rem;
                          font-style: italic;
                          color: #4b5563;
                          margin: 1rem 0;
                        }
                        a { color: #2563eb; text-decoration: underline; }
                        img { max-width: 100%; height: auto; margin: 1rem 0; }
                        b, strong { font-weight: 700; }
                        i, em { font-style: italic; }
                        u { text-decoration: underline; }
                        s, strike { text-decoration: line-through; }
                      </style>
                    </head>
                    <body>
                      ${htmlContent}
                      <script>
                        window.onload = function() {
                          window.print();
                        };
                      </script>
                    </body>
                    </html>
                  `);
                  printWindow.document.close();
                }
              } catch {
                toast.error('Failed to export document');
              }
            } else {
              // For other files, download directly
              const encodedPath = encodeURIComponent(selectedFile.storagePath);
              const url = `https://firebasestorage.googleapis.com/v0/b/suitenote-5fcb8.firebasestorage.app/o/${encodedPath}?alt=media`;
              window.open(url, '_blank');
            }
          }
        }}
        onEdit={() => {
          if (selectedFile) {
            handleEditFile(selectedFile);
            setSelectedFile(null);
          }
        }}
      />
    </ModulePage>
  );
}
