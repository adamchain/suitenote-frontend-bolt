import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  useSpreadsheets,
  useCreateSpreadsheet,
  useDeleteSpreadsheet,
  useDuplicateSpreadsheet,
} from '../../services/spreadsheets.api';
import { Input } from '../../components/ui/Form';
import { Dropdown } from '../../components/ui/Dropdown';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Modal } from '../../components/ui/Modal';
import { Button } from '../../components/ui/Button';
import { Label } from '../../components/ui/label';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderAction } from '../../components/page-sections';
import { FilterBar } from '../../components/ui/FilterBar';
import { ContentListPanel } from '../../components/ui/ContentListPanel';
import { formatRelativeTime } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import type { SpreadsheetListItem, SpreadsheetVisibility, SpreadsheetQueryParams } from '@standard/shared';
import {
  Plus,
  Table,
  DotsThreeVertical,
  Trash,
  Copy,
  Eye,
  PencilSimple,
  Users,
  Lock,
  Globe,
} from '@phosphor-icons/react';

const visibilityOptions: { value: SpreadsheetVisibility | ''; label: string }[] = [
  { value: '', label: 'All Visibility' },
  { value: 'internal', label: 'Internal Only' },
  { value: 'portal_visible', label: 'Portal Visible' },
  { value: 'shared', label: 'Shared' },
];

function getVisibilityIcon(visibility: SpreadsheetVisibility) {
  switch (visibility) {
    case 'internal':
      return <Lock className="h-3.5 w-3.5" />;
    case 'portal_visible':
      return <Eye className="h-3.5 w-3.5" />;
    case 'shared':
      return <Globe className="h-3.5 w-3.5" />;
    default:
      return <Lock className="h-3.5 w-3.5" />;
  }
}

function getVisibilityLabel(visibility: SpreadsheetVisibility) {
  switch (visibility) {
    case 'internal':
      return 'Internal';
    case 'portal_visible':
      return 'Portal';
    case 'shared':
      return 'Shared';
    default:
      return 'Internal';
  }
}

interface CreateSpreadsheetModalProps {
  isOpen: boolean;
  onClose: () => void;
}

function CreateSpreadsheetModal({ isOpen, onClose }: CreateSpreadsheetModalProps) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const createMutation = useCreateSpreadsheet();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    try {
      const spreadsheet = await createMutation.mutateAsync({
        name: name.trim(),
        description: description.trim() || undefined,
      });
      toast.success('Spreadsheet created');
      onClose();
      setName('');
      setDescription('');
      navigate(`/spreadsheets/${spreadsheet._id}`);
    } catch (error) {
      toast.error('Failed to create spreadsheet');
    }
  };

  const handleClose = () => {
    setName('');
    setDescription('');
    onClose();
  };

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Create Spreadsheet">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="name">Name</Label>
          <Input
            id="name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter spreadsheet name"
            autoFocus
          />
        </div>
        <div>
          <Label htmlFor="description">Description (optional)</Label>
          <Input
            id="description"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Enter description"
          />
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!name.trim() || createMutation.isPending}>
            {createMutation.isPending ? 'Creating...' : 'Create'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

interface DuplicateModalProps {
  isOpen: boolean;
  onClose: () => void;
  spreadsheet: SpreadsheetListItem | null;
}

function DuplicateModal({ isOpen, onClose, spreadsheet }: DuplicateModalProps) {
  const navigate = useNavigate();
  const [name, setName] = useState('');
  const duplicateMutation = useDuplicateSpreadsheet();

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!spreadsheet || !name.trim()) return;

    try {
      const newSpreadsheet = await duplicateMutation.mutateAsync({
        id: spreadsheet._id,
        name: name.trim(),
      });
      toast.success('Spreadsheet duplicated');
      onClose();
      setName('');
      navigate(`/spreadsheets/${newSpreadsheet._id}`);
    } catch (error) {
      toast.error('Failed to duplicate spreadsheet');
    }
  };

  const handleClose = () => {
    setName('');
    onClose();
  };

  // Reset name when opening with a new spreadsheet
  useState(() => {
    if (spreadsheet) {
      setName(`${spreadsheet.name} (Copy)`);
    }
  });

  return (
    <Modal isOpen={isOpen} onClose={handleClose} title="Duplicate Spreadsheet">
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="duplicate-name">New Name</Label>
          <Input
            id="duplicate-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Enter new name"
            autoFocus
          />
        </div>
        <div className="flex justify-end gap-2 pt-4">
          <Button type="button" variant="outline" onClick={handleClose}>
            Cancel
          </Button>
          <Button type="submit" disabled={!name.trim() || duplicateMutation.isPending}>
            {duplicateMutation.isPending ? 'Duplicating...' : 'Duplicate'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export default function SpreadsheetsListPage() {
  const navigate = useNavigate();
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [visibilityFilter, setVisibilityFilter] = useState<SpreadsheetVisibility | ''>('');
  const [spreadsheetToDelete, setSpreadsheetToDelete] = useState<SpreadsheetListItem | null>(null);
  const [spreadsheetToDuplicate, setSpreadsheetToDuplicate] = useState<SpreadsheetListItem | null>(null);

  const params: SpreadsheetQueryParams = {
    search: searchTerm || undefined,
    visibility: visibilityFilter || undefined,
  };

  const { data: spreadsheetsData, isLoading } = useSpreadsheets(params);
  const deleteMutation = useDeleteSpreadsheet();

  const handleDelete = async () => {
    if (!spreadsheetToDelete) return;

    try {
      await deleteMutation.mutateAsync(spreadsheetToDelete._id);
      toast.success('Spreadsheet deleted');
      setSpreadsheetToDelete(null);
    } catch (error) {
      toast.error('Failed to delete spreadsheet');
    }
  };

  return (
    <ModulePage
      title="Spreadsheets"
      toolbar={
        <FilterBar>
          <FilterBar.Search value={searchTerm} onChange={setSearchTerm} placeholder="Search spreadsheets..." />
          <FilterBar.Select
            value={visibilityFilter}
            onChange={(v) => setVisibilityFilter(v as SpreadsheetVisibility | '')}
            options={visibilityOptions}
          />
        </FilterBar>
      }
      actions={<PageHeaderAction onClick={() => setIsCreateModalOpen(true)} icon={Plus}>New Spreadsheet</PageHeaderAction>}
    >
      {isLoading ? (
        <div className="flex items-center justify-center h-64">
          <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary-600" />
        </div>
      ) : (
        <ContentListPanel className="mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 p-4">
            {spreadsheetsData?.spreadsheets.map((spreadsheet) => (
              <div
                key={spreadsheet._id}
                className="group relative bg-card border border-border rounded-lg p-4 hover:border-primary/50 transition-colors"
              >
                <Link to={`/spreadsheets/${spreadsheet._id}`} className="block">
                  {/* Icon & Name */}
                  <div className="flex items-start gap-3 mb-3">
                    <div className="p-2 bg-green-500/10 rounded-lg">
                      <Table className="h-6 w-6 text-green-500" weight="duotone" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <h3 className="font-medium text-foreground truncate">{spreadsheet.name}</h3>
                      {spreadsheet.description && (
                        <p className="text-sm text-muted-foreground truncate mt-0.5">
                          {spreadsheet.description}
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Meta info */}
                  <div className="flex items-center justify-between text-xs text-muted-foreground">
                    <div className="flex items-center gap-1">
                      {getVisibilityIcon(spreadsheet.visibility)}
                      <span>{getVisibilityLabel(spreadsheet.visibility)}</span>
                    </div>
                    <span>{formatRelativeTime(spreadsheet.updatedAt)}</span>
                  </div>

                  {/* Owner */}
                  <div className="mt-2 flex items-center gap-1.5 text-xs text-muted-foreground">
                    <Users className="h-3.5 w-3.5" />
                    <span>
                      {spreadsheet.owner.firstName} {spreadsheet.owner.lastName}
                    </span>
                  </div>

                  {/* Tags */}
                  {spreadsheet.tags.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1">
                      {spreadsheet.tags.slice(0, 3).map((tag) => (
                        <span
                          key={tag}
                          className="px-1.5 py-0.5 bg-muted rounded text-xs text-muted-foreground"
                        >
                          {tag}
                        </span>
                      ))}
                      {spreadsheet.tags.length > 3 && (
                        <span className="px-1.5 py-0.5 text-xs text-muted-foreground">
                          +{spreadsheet.tags.length - 3}
                        </span>
                      )}
                    </div>
                  )}
                </Link>

                {/* Actions dropdown */}
                <div className="absolute top-3 right-3 opacity-0 group-hover:opacity-100 transition-opacity">
                  <Dropdown
                    trigger={
                      <button
                        type="button"
                        className="p-1 rounded hover:bg-muted transition-colors"
                        onClick={(e) => e.preventDefault()}
                      >
                        <DotsThreeVertical className="h-5 w-5 text-muted-foreground" />
                      </button>
                    }
                    items={[
                      {
                        label: 'Edit',
                        icon: <PencilSimple className="h-4 w-4" />,
                        onClick: () => navigate(`/spreadsheets/${spreadsheet._id}`),
                      },
                      {
                        label: 'Duplicate',
                        icon: <Copy className="h-4 w-4" />,
                        onClick: () => setSpreadsheetToDuplicate(spreadsheet),
                      },
                      {
                        label: 'Delete',
                        icon: <Trash className="h-4 w-4" />,
                        onClick: () => setSpreadsheetToDelete(spreadsheet),
                        variant: 'danger',
                      },
                    ]}
                  />
                </div>
              </div>
            ))}

            {spreadsheetsData?.spreadsheets.length === 0 && (
              <div className="col-span-full text-center py-12">
                <Table className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <p className="text-muted-foreground mb-4">
                  No spreadsheets found. Create your first spreadsheet to get started.
                </p>
                <Button onClick={() => setIsCreateModalOpen(true)}>
                  <Plus className="h-4 w-4 mr-2" />
                  New Spreadsheet
                </Button>
              </div>
            )}
          </div>
        </ContentListPanel>
      )}

      {/* Create Modal */}
        <CreateSpreadsheetModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
        />

        {/* Duplicate Modal */}
        <DuplicateModal
          isOpen={!!spreadsheetToDuplicate}
          onClose={() => setSpreadsheetToDuplicate(null)}
          spreadsheet={spreadsheetToDuplicate}
        />

        {/* Delete Confirmation */}
        <ConfirmDialog
          isOpen={!!spreadsheetToDelete}
          onClose={() => setSpreadsheetToDelete(null)}
          onConfirm={handleDelete}
          title="Delete Spreadsheet"
          message={`Are you sure you want to delete "${spreadsheetToDelete?.name}"? This action cannot be undone.`}
          confirmText="Delete"
          variant="danger"
          isLoading={deleteMutation.isPending}
        />
    </ModulePage>
  );
}
