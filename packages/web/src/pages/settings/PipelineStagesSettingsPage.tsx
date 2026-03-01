import { useState } from 'react';
import {
  usePipelineStages,
  useCreateStage,
  useUpdateStage,
  useDeleteStage,
  useSeedPresetStages,
  type PipelineStage,
} from '../../services/sales.api';
import { Button } from '../../components/ui/Button';
import { Card, CardHeader, CardTitle, CardContent } from '../../components/ui/Card';
import { Modal, ModalFooter } from '../../components/ui/Modal';
import { Input } from '../../components/ui/Form';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { toast } from '../../stores/notificationStore';
import { ArrowRight, Pencil, Plus, Sparkle, Target, Trash } from '@phosphor-icons/react';

export default function PipelineStagesSettingsPage() {
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [editingStage, setEditingStage] = useState<PipelineStage | null>(null);
  const [stageToDelete, setStageToDelete] = useState<PipelineStage | null>(null);
  const [newName, setNewName] = useState('');
  const [newOrder, setNewOrder] = useState(0);

  const { data: stages = [], isLoading } = usePipelineStages();
  const createStage = useCreateStage();
  const updateStage = useUpdateStage();
  const deleteStage = useDeleteStage();
  const seedStages = useSeedPresetStages();

  const sortedStages = [...stages].sort((a, b) => a.order - b.order);

  const openAdd = () => {
    setNewName('');
    setNewOrder(stages.length);
    setIsAddOpen(true);
  };

  const openEdit = (stage: PipelineStage) => {
    setEditingStage(stage);
    setNewName(stage.name);
    setNewOrder(stage.order);
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) return;
    try {
      await createStage.mutateAsync({ name: newName.trim(), order: newOrder });
      toast.success('Stage added');
      setIsAddOpen(false);
    } catch {
      toast.error('Failed to add stage');
    }
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStage || !newName.trim()) return;
    try {
      await updateStage.mutateAsync({
        id: editingStage._id,
        name: newName.trim(),
        order: newOrder,
      });
      toast.success('Stage updated');
      setEditingStage(null);
    } catch {
      toast.error('Failed to update stage');
    }
  };

  const handleDelete = async () => {
    if (!stageToDelete) return;
    try {
      await deleteStage.mutateAsync(stageToDelete._id);
      toast.success('Stage removed');
      setStageToDelete(null);
    } catch {
      toast.error('Failed to delete stage');
    }
  };

  const handleSeedPresets = async () => {
    try {
      const result = await seedStages.mutateAsync();
      if (result.created.length > 0) {
        toast.success(`Added ${result.created.length} stages: ${result.created.join(', ')}`);
      } else {
        toast.info('All preset stages already exist');
      }
    } catch {
      toast.error('Failed to add preset stages');
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-primary" />
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-foreground">Sales Pipeline</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Define the stages leads move through from first contact to closed deal
          </p>
        </div>
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={handleSeedPresets}
            isLoading={seedStages.isPending}
            leftIcon={<Sparkle className="h-4 w-4" />}
          >
            Add Presets
          </Button>
          <Button onClick={openAdd} leftIcon={<Plus className="h-4 w-4" />}>
            Add Stage
          </Button>
        </div>
      </div>

      {sortedStages.length === 0 ? (
        <Card>
          <CardContent className="py-12 text-center">
            <Target className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
            <h3 className="text-lg font-semibold text-foreground mb-2">No pipeline stages yet</h3>
            <p className="text-sm text-muted-foreground mb-4 max-w-md mx-auto">
              Add stages to track leads (e.g. New, Qualified, Proposal, Won). You’ll need at least one stage before adding leads from CRM.
            </p>
            <Button onClick={openAdd} leftIcon={<Plus className="h-4 w-4" />}>
              Add Your First Stage
            </Button>
          </CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {sortedStages.map((stage, index) => (
            <Card key={stage._id}>
              <CardHeader className="flex flex-row items-center justify-between pb-2">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-primary/10 flex items-center justify-center">
                    <Target className="h-5 w-5 text-primary" />
                  </div>
                  <div>
                    <CardTitle className="text-lg">{stage.name}</CardTitle>
                    <p className="text-sm text-muted-foreground">
                      Order: {stage.order}
                      {!stage.isActive && (
                        <span className="ml-2 text-amber-600">(inactive)</span>
                      )}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => openEdit(stage)}
                    leftIcon={<Pencil className="h-4 w-4" />}
                  >
                    PencilSimple
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setStageToDelete(stage)}
                    className="text-red-600 hover:bg-red-50 hover:border-red-200"
                    leftIcon={<Trash className="h-4 w-4" />}
                  >
                    Delete
                  </Button>
                </div>
              </CardHeader>
            </Card>
          ))}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
              Pipeline flow
            </span>
            {sortedStages.map((s, i) => (
              <div key={s._id} className="flex items-center gap-2">
                <span className="px-2 py-1 bg-muted rounded text-sm font-medium">
                  {s.name}
                </span>
                {i < sortedStages.length - 1 && (
                  <ArrowRight className="h-4 w-4 text-muted-foreground" />
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add Stage Modal */}
      <Modal
        isOpen={isAddOpen}
        onClose={() => setIsAddOpen(false)}
        title="Add Pipeline Stage"
        size="sm"
      >
        <form onSubmit={handleAdd} className="space-y-4">
          <Input
            label="Stage name"
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. New, Qualified, Proposal"
            required
          />
          <Input
            label="Order"
            type="number"
            min={0}
            value={String(newOrder)}
            onChange={(e) => setNewOrder(parseInt(e.target.value, 10) || 0)}
          />
          <ModalFooter>
            <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createStage.isPending}>
              Add Stage
            </Button>
          </ModalFooter>
        </form>
      </Modal>

      {/* PencilSimple Stage Modal */}
      <Modal
        isOpen={!!editingStage}
        onClose={() => setEditingStage(null)}
        title="Edit Pipeline Stage"
        size="sm"
      >
        {editingStage && (
          <form
            onSubmit={handleUpdate}
            className="space-y-4"
          >
            <Input
              label="Stage name"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="e.g. Qualified"
              required
            />
            <Input
              label="Order"
              type="number"
              min={0}
              value={String(newOrder)}
              onChange={(e) => setNewOrder(parseInt(e.target.value, 10) || 0)}
            />
            <ModalFooter>
              <Button type="button" variant="outline" onClick={() => setEditingStage(null)}>
                Cancel
              </Button>
              <Button type="submit" isLoading={updateStage.isPending}>
                FloppyDisk
              </Button>
            </ModalFooter>
          </form>
        )}
      </Modal>

      <ConfirmDialog
        isOpen={!!stageToDelete}
        onClose={() => setStageToDelete(null)}
        onConfirm={handleDelete}
        title="Delete pipeline stage"
        message={
          stageToDelete
            ? `Are you sure you want to delete "${stageToDelete.name}"? Leads in this stage may need to be moved first.`
            : ''
        }
        confirmText="Delete"
        variant="danger"
        isLoading={deleteStage.isPending}
      />
    </div>
  );
}
