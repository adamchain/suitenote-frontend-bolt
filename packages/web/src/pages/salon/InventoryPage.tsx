import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { type ColumnDef } from '@tanstack/react-table';
import {
  useInventoryItems,
  useInventoryStats,
  useInventoryValue,
  useLowStockItems,
  useCreateInventoryItem,
  useAdjustStock,
  type InventoryItem,
  type InventoryCategory,
  type InventoryItemListParams,
  type CreateInventoryItemInput,
  type InventoryTransactionType,
} from '../../services/salon.api';
import { Button } from '../../components/ui/Button';
import { DataTable } from '../../components/ui/DataTable';
import { Card, CardContent } from '../../components/ui/Card';
import { Modal } from '../../components/ui/Modal';
import { SearchInput } from '../../components/ui/SearchInput';
import { Select, Input, TextArea } from '../../components/ui/Form';
import { Badge } from '../../components/ui/Badge';
import { Dropdown } from '../../components/ui/Dropdown';
import { formatCurrency } from '../../lib/utils';
import { toast } from '../../stores/notificationStore';
import { CurrencyDollar, MinusCircle, Package, Plus, PlusCircle, TrendUp, Warning } from '@phosphor-icons/react';

const CATEGORY_LABELS: Record<InventoryCategory, string> = {
  retail: 'Retail',
  professional: 'Professional',
  supplies: 'Supplies',
  equipment: 'Equipment',
  other: 'Other',
};

const categoryOptions = [
  { value: '', label: 'All Categories' },
  { value: 'retail', label: 'Retail' },
  { value: 'professional', label: 'Professional' },
  { value: 'supplies', label: 'Supplies' },
  { value: 'equipment', label: 'Equipment' },
  { value: 'other', label: 'Other' },
];

export default function InventoryPage() {
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<InventoryCategory | ''>('');
  const [showLowStock, setShowLowStock] = useState(false);
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [adjustingItem, setAdjustingItem] = useState<InventoryItem | null>(null);
  const [adjustmentType, setAdjustmentType] = useState<InventoryTransactionType>('adjustment');
  const [adjustmentQty, setAdjustmentQty] = useState(0);
  const [adjustmentNotes, setAdjustmentNotes] = useState('');

  const params: InventoryItemListParams = {
    search: searchTerm || undefined,
    category: categoryFilter || undefined,
    lowStock: showLowStock || undefined,
    isActive: true,
  };

  const { data: itemsData, isLoading } = useInventoryItems(params);
  const { data: stats } = useInventoryStats();
  const { data: valueReport } = useInventoryValue();
  useLowStockItems(); // For cache warming
  const createMutation = useCreateInventoryItem();
  const adjustMutation = useAdjustStock();

  const items = itemsData?.items || [];

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<CreateInventoryItemInput>({
    defaultValues: {
      category: 'retail',
      costPrice: 0,
      retailPrice: 0,
      quantityOnHand: 0,
      reorderLevel: 5,
      reorderQuantity: 10,
    },
  });

  const onSubmit = async (data: CreateInventoryItemInput) => {
    try {
      await createMutation.mutateAsync(data);
      toast.success('Item created successfully');
      setIsCreateModalOpen(false);
      reset();
    } catch (error) {
      toast.error('Failed to create item');
    }
  };

  const handleAdjustStock = async () => {
    if (!adjustingItem) return;
    try {
      const quantity = adjustmentType === 'sale' || adjustmentType === 'usage'
        ? -Math.abs(adjustmentQty)
        : Math.abs(adjustmentQty);

      await adjustMutation.mutateAsync({
        id: adjustingItem._id,
        transactionType: adjustmentType,
        quantity,
        notes: adjustmentNotes,
      });
      toast.success('Stock adjusted successfully');
      setAdjustingItem(null);
      setAdjustmentQty(0);
      setAdjustmentNotes('');
    } catch (error) {
      toast.error('Failed to adjust stock');
    }
  };

  const columns: ColumnDef<InventoryItem>[] = [
    {
      accessorKey: 'name',
      header: 'Product',
      cell: ({ row }) => (
        <div>
          <div className="font-semibold text-gray-900">{row.original.name}</div>
          {row.original.sku && (
            <div className="text-sm text-gray-500">SKU: {row.original.sku}</div>
          )}
        </div>
      ),
    },
    {
      accessorKey: 'category',
      header: 'Category',
      cell: ({ row }) => (
        <Badge variant="default">{CATEGORY_LABELS[row.original.category]}</Badge>
      ),
    },
    {
      accessorKey: 'quantityOnHand',
      header: 'In Stock',
      cell: ({ row }) => {
        const available = row.original.quantityOnHand - row.original.quantityReserved;
        const isLow = available <= row.original.reorderLevel;
        return (
          <div className="flex items-center gap-2">
            <span className={isLow ? 'text-red-600 font-semibold' : 'text-gray-900'}>
              {available}
            </span>
            {isLow && <Warning className="h-4 w-4 text-red-500" />}
          </div>
        );
      },
    },
    {
      accessorKey: 'costPrice',
      header: 'Cost',
      cell: ({ row }) => formatCurrency(row.original.costPrice),
    },
    {
      accessorKey: 'retailPrice',
      header: 'Retail',
      cell: ({ row }) => formatCurrency(row.original.retailPrice),
    },
    {
      accessorKey: 'value',
      header: 'Value',
      cell: ({ row }) => (
        <span className="font-semibold">
          {formatCurrency(row.original.quantityOnHand * row.original.costPrice)}
        </span>
      ),
    },
    {
      id: 'actions',
      cell: ({ row }) => {
        const item = row.original;
        return (
          <Dropdown
            items={[
              {
                label: 'Add Stock',
                icon: <PlusCircle className="h-4 w-4" />,
                onClick: () => {
                  setAdjustingItem(item);
                  setAdjustmentType('purchase');
                },
              },
              {
                label: 'Remove Stock',
                icon: <MinusCircle className="h-4 w-4" />,
                onClick: () => {
                  setAdjustingItem(item);
                  setAdjustmentType('usage');
                },
              },
              {
                label: 'Adjust Inventory',
                icon: <Package className="h-4 w-4" />,
                onClick: () => {
                  setAdjustingItem(item);
                  setAdjustmentType('adjustment');
                },
              },
            ]}
          />
        );
      },
    },
  ];

  return (
    <div>
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold text-gray-900">Inventory</h1>
          <p className="mt-1 text-sm text-gray-500">Manage salon products and supplies</p>
        </div>
        <Button onClick={() => setIsCreateModalOpen(true)} leftIcon={<Plus className="h-4 w-4" />}>
          Add Product
        </Button>
      </div>

      {/* Summary Cards */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-primary-100 rounded-lg">
                <Package className="h-5 w-5 text-primary-500" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Products</p>
                <p className="text-2xl font-bold text-gray-900">{stats?.activeItems || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-green-100 rounded-lg">
                <CurrencyDollar className="h-5 w-5 text-green-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Total Cost Value</p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrency(valueReport?.totalCostValue || 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-purple-100 rounded-lg">
                <TrendUp className="h-5 w-5 text-purple-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Retail Value</p>
                <p className="text-2xl font-bold text-gray-900">
                  {formatCurrency(valueReport?.totalRetailValue || 0)}
                </p>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-4">
            <div className="flex items-center gap-3">
              <div className="p-2 bg-red-100 rounded-lg">
                <Warning className="h-5 w-5 text-red-600" />
              </div>
              <div>
                <p className="text-sm text-gray-500">Low Stock Items</p>
                <p className="text-2xl font-bold text-gray-900">{stats?.lowStockCount || 0}</p>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-lg shadow-sm border border-gray-300 p-4 mb-6">
        <div className="flex flex-wrap items-center gap-4">
          <SearchInput
            placeholder="Search products..."
            value={searchTerm}
            onChange={setSearchTerm}
            className="w-64"
          />
          <Select
            options={categoryOptions}
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value as InventoryCategory | '')}
            className="w-40"
          />
          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={showLowStock}
              onChange={(e) => setShowLowStock(e.target.checked)}
              className="rounded border-gray-300 text-primary-600 focus:ring-primary-500"
            />
            <span className="text-sm text-gray-700">Low stock only</span>
          </label>
        </div>
      </div>

      {/* Table */}
      <DataTable
        data={items}
        columns={columns}
        isLoading={isLoading}
        emptyMessage="No inventory items found"
      />

      {/* Create Product Modal */}
      <Modal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
        title="Add Product"
        size="lg"
      >
        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          <div className="grid grid-cols-2 gap-4">
            <div className="col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-1">Product Name *</label>
              <Input {...register('name', { required: 'Name is required' })} />
              {errors.name && <p className="text-sm text-red-500 mt-1">{errors.name.message}</p>}
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">SKU</label>
              <Input {...register('sku')} placeholder="Optional" />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Category *</label>
              <select
                {...register('category', { required: true })}
                className="w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
              >
                <option value="retail">Retail</option>
                <option value="professional">Professional</option>
                <option value="supplies">Supplies</option>
                <option value="equipment">Equipment</option>
                <option value="other">Other</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Cost Price *</label>
              <Input
                type="number"
                step="0.01"
                {...register('costPrice', { required: true, valueAsNumber: true })}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Retail Price *</label>
              <Input
                type="number"
                step="0.01"
                {...register('retailPrice', { required: true, valueAsNumber: true })}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Initial Quantity</label>
              <Input
                type="number"
                {...register('quantityOnHand', { valueAsNumber: true })}
              />
            </div>

            <div>
              <label className="block text-sm font-semibold text-gray-700 mb-1">Reorder Level</label>
              <Input
                type="number"
                {...register('reorderLevel', { valueAsNumber: true })}
              />
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-1">Brand</label>
              <Input {...register('brand')} />
            </div>

            <div className="col-span-2">
              <label className="block text-sm font-semibold text-gray-700 mb-1">Description</label>
              <TextArea {...register('description')} rows={2} />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button type="button" variant="outline" onClick={() => setIsCreateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" isLoading={createMutation.isPending}>
              Add Product
            </Button>
          </div>
        </form>
      </Modal>

      {/* Adjust Stock Modal */}
      <Modal
        isOpen={!!adjustingItem}
        onClose={() => setAdjustingItem(null)}
        title={`Adjust Stock: ${adjustingItem?.name}`}
      >
        <div className="space-y-4">
          <div>
            <p className="text-sm text-gray-600">
              Current stock: <span className="font-semibold">{adjustingItem?.quantityOnHand}</span>
            </p>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Adjustment Type</label>
            <select
              value={adjustmentType}
              onChange={(e) => setAdjustmentType(e.target.value as InventoryTransactionType)}
              className="w-full rounded-md border-gray-300 shadow-sm focus:border-primary-500 focus:ring-primary-500"
            >
              <option value="purchase">Purchase (Add)</option>
              <option value="return">Return (Add)</option>
              <option value="sale">Sale (Remove)</option>
              <option value="usage">Usage (Remove)</option>
              <option value="damaged">Damaged (Remove)</option>
              <option value="expired">Expired (Remove)</option>
              <option value="adjustment">Manual Adjustment</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Quantity</label>
            <Input
              type="number"
              value={adjustmentQty}
              onChange={(e) => setAdjustmentQty(parseInt(e.target.value) || 0)}
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-gray-700 mb-1">Notes</label>
            <TextArea
              value={adjustmentNotes}
              onChange={(e) => setAdjustmentNotes(e.target.value)}
              rows={2}
            />
          </div>

          <div className="flex justify-end gap-2 pt-4">
            <Button variant="outline" onClick={() => setAdjustingItem(null)}>
              Cancel
            </Button>
            <Button onClick={handleAdjustStock} isLoading={adjustMutation.isPending}>
              Apply Adjustment
            </Button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
