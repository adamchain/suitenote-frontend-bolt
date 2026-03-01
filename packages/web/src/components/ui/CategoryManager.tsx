import { useState, ReactNode } from 'react';
import { cn } from '../../lib/utils';
import { Button } from './Button';
import { Input } from './Form';
import { Modal } from './Modal';
import { Plus, Pencil, Trash, Check, X } from '@phosphor-icons/react';

/**
 * CategoryManager - Reusable category/tag management component.
 * Used in ProjectSettingsModal, TicketSettingsModal, ContactGroupsModal.
 *
 * Handles: Add, Edit, Delete, Toggle Active state for categorized items.
 */

export interface CategoryItem {
  _id: string;
  name: string;
  color: string;
  isActive?: boolean;
  count?: number;
}

export interface CategoryManagerProps {
  /** List of categories to manage */
  items: CategoryItem[];
  /** Add new category */
  onAdd: (data: { name: string; color: string }) => void | Promise<void>;
  /** Update existing category */
  onUpdate: (id: string, data: Partial<{ name: string; color: string; isActive: boolean }>) => void | Promise<void>;
  /** Delete category */
  onDelete: (id: string) => void | Promise<void>;
  /** Entity name for labels (e.g., "Category", "Tag", "Group") */
  entityName?: string;
  /** Is loading state */
  isLoading?: boolean;
  /** Show item counts */
  showCounts?: boolean;
  /** Available colors for picker */
  colors?: string[];
  /** Additional class names */
  className?: string;
}

const DEFAULT_COLORS = [
  '#3b82f6', // blue
  '#10b981', // green
  '#f59e0b', // amber
  '#ef4444', // red
  '#8b5cf6', // purple
  '#ec4899', // pink
  '#06b6d4', // cyan
  '#6366f1', // indigo
  '#84cc16', // lime
  '#f97316', // orange
];

export function CategoryManager({
  items,
  onAdd,
  onUpdate,
  onDelete,
  entityName = 'Category',
  showCounts,
  colors = DEFAULT_COLORS,
  className,
}: CategoryManagerProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [isAdding, setIsAdding] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(colors[0]);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState('');
  const [deleteId, setDeleteId] = useState<string | null>(null);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    await onAdd({ name: newName.trim(), color: newColor });
    setNewName('');
    setNewColor(colors[0]);
    setIsAdding(false);
  };

  const handleStartEdit = (item: CategoryItem) => {
    setEditingId(item._id);
    setEditName(item.name);
    setEditColor(item.color);
  };

  const handleSaveEdit = async () => {
    if (!editingId || !editName.trim()) return;
    await onUpdate(editingId, { name: editName.trim(), color: editColor });
    setEditingId(null);
  };

  const handleCancelEdit = () => {
    setEditingId(null);
    setEditName('');
    setEditColor('');
  };

  const handleToggleActive = async (item: CategoryItem) => {
    await onUpdate(item._id, { isActive: !item.isActive });
  };

  const handleDelete = async () => {
    if (!deleteId) return;
    await onDelete(deleteId);
    setDeleteId(null);
  };

  return (
    <div className={cn('space-y-4', className)}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-medium text-foreground">
          {entityName}s ({items.length})
        </h3>
        {!isAdding && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => setIsAdding(true)}
            leftIcon={<Plus className="h-4 w-4" />}
          >
            Add {entityName}
          </Button>
        )}
      </div>

      {/* Add form */}
      {isAdding && (
        <div className="p-4 border border-border rounded-lg bg-card space-y-3">
          <Input
            placeholder={`${entityName} name`}
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            autoFocus
          />
          <ColorPicker
            colors={colors}
            selected={newColor}
            onChange={setNewColor}
          />
          <div className="flex justify-end gap-2">
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                setIsAdding(false);
                setNewName('');
              }}
            >
              Cancel
            </Button>
            <Button
              size="sm"
              onClick={handleAdd}
              disabled={!newName.trim()}
            >
              Add
            </Button>
          </div>
        </div>
      )}

      {/* Items list */}
      <div className="space-y-2">
        {items.length === 0 && !isAdding && (
          <p className="text-sm text-muted-foreground text-center py-8">
            No {entityName.toLowerCase()}s yet
          </p>
        )}

        {items.map((item) => (
          <div
            key={item._id}
            className={cn(
              'flex items-center gap-3 p-3 border border-border rounded-lg bg-card',
              editingId === item._id && 'ring-1 ring-primary'
            )}
          >
            {editingId === item._id ? (
              // Edit mode
              <>
                <div
                  className="w-4 h-4 rounded-full flex-shrink-0"
                  style={{ backgroundColor: editColor }}
                />
                <Input
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  className="flex-1 h-8"
                  autoFocus
                />
                <ColorPicker
                  colors={colors}
                  selected={editColor}
                  onChange={setEditColor}
                  compact
                />
                <button
                  onClick={handleSaveEdit}
                  className="p-1.5 text-green-500 hover:bg-green-500/10 rounded transition-colors"
                >
                  <Check className="h-4 w-4" />
                </button>
                <button
                  onClick={handleCancelEdit}
                  className="p-1.5 text-muted-foreground hover:bg-muted rounded transition-colors"
                >
                  <X className="h-4 w-4" />
                </button>
              </>
            ) : (
              // View mode
              <>
                <div
                  className="w-4 h-4 rounded-full flex-shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="flex-1 text-sm text-foreground truncate">
                  {item.name}
                </span>
                {showCounts && item.count !== undefined && (
                  <span className="text-xs text-muted-foreground px-2 py-0.5 bg-muted rounded-full">
                    {item.count}
                  </span>
                )}
                {item.isActive !== undefined && (
                  <button
                    onClick={() => handleToggleActive(item)}
                    className={cn(
                      'text-xs px-2 py-0.5 rounded-full transition-colors',
                      item.isActive
                        ? 'bg-green-500/20 text-green-600 dark:text-green-400'
                        : 'bg-muted text-muted-foreground'
                    )}
                  >
                    {item.isActive ? 'Active' : 'Inactive'}
                  </button>
                )}
                <button
                  onClick={() => handleStartEdit(item)}
                  className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-muted rounded transition-colors"
                >
                  <Pencil className="h-4 w-4" />
                </button>
                <button
                  onClick={() => setDeleteId(item._id)}
                  className="p-1.5 text-muted-foreground hover:text-red-500 hover:bg-red-500/10 rounded transition-colors"
                >
                  <Trash className="h-4 w-4" />
                </button>
              </>
            )}
          </div>
        ))}
      </div>

      {/* Delete confirmation */}
      <Modal
        isOpen={!!deleteId}
        onClose={() => setDeleteId(null)}
        title={`Delete ${entityName}`}
        size="sm"
      >
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Are you sure you want to delete this {entityName.toLowerCase()}? This action cannot be undone.
          </p>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setDeleteId(null)}>
              Cancel
            </Button>
            <Button variant="destructive" onClick={handleDelete}>
              Delete
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}

/**
 * ColorPicker - Simple color selection
 */
interface ColorPickerProps {
  colors: string[];
  selected: string;
  onChange: (color: string) => void;
  compact?: boolean;
}

function ColorPicker({ colors, selected, onChange, compact }: ColorPickerProps) {
  return (
    <div className={cn('flex gap-1.5 flex-wrap', compact && 'gap-1')}>
      {colors.map((color) => (
        <button
          key={color}
          onClick={() => onChange(color)}
          className={cn(
            'rounded-full transition-all',
            compact ? 'w-5 h-5' : 'w-6 h-6',
            selected === color
              ? 'ring-2 ring-offset-2 ring-offset-background ring-primary'
              : 'hover:scale-110'
          )}
          style={{ backgroundColor: color }}
        />
      ))}
    </div>
  );
}

/**
 * SettingsModal - Modal wrapper with sidebar tabs for settings pages
 */
export interface SettingsTab {
  id: string;
  label: string;
  icon: ReactNode;
  content: ReactNode;
}

export interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  tabs: SettingsTab[];
  defaultTab?: string;
}

export function SettingsModal({
  isOpen,
  onClose,
  title,
  tabs,
  defaultTab,
}: SettingsModalProps) {
  const [activeTab, setActiveTab] = useState(defaultTab || tabs[0]?.id);

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={title} size="lg">
      <div className="flex min-h-[400px] -m-6">
        {/* Sidebar */}
        <div className="w-48 border-r border-border bg-muted/30 p-3 space-y-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                'w-full flex items-center gap-2 px-3 py-2 rounded-lg text-sm transition-colors',
                activeTab === tab.id
                  ? 'bg-primary/10 text-foreground font-medium'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted'
              )}
            >
              {tab.icon}
              {tab.label}
            </button>
          ))}
        </div>

        {/* Content */}
        <div className="flex-1 p-6 overflow-y-auto">
          {tabs.find((t) => t.id === activeTab)?.content}
        </div>
      </div>
    </Modal>
  );
}
