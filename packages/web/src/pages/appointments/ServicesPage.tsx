import { useState } from 'react';
import {
  useServices,
  useServiceCategories,
  useCreateService,
  useUpdateService,
  useDeleteService,
  useCreateServiceCategory,
  useUpdateServiceCategory,
  useDeleteServiceCategory,
  type Service,
  type ServiceCategory,
} from '../../services/appointments.api';
import { Button } from '../../components/ui/Button';
import { Badge } from '../../components/ui/Badge';
import { Dropdown } from '../../components/ui/Dropdown';
import { ConfirmDialog } from '../../components/ui/ConfirmDialog';
import { Modal } from '../../components/ui/Modal';
import { toast } from '../../stores/notificationStore';
import { ModulePage } from '../../components/modules/_shared';
import { PageHeaderTabs, PageHeaderTab, PageHeaderAction } from '../../components/page-sections';
import {
  Clock,
  CurrencyDollar,
  DotsThreeVertical,
  FolderOpen,
  Pencil,
  Plus,
  Trash,
} from '@phosphor-icons/react';

type ActiveTab = 'services' | 'categories';

const PRICE_TYPE_LABELS: Record<string, string> = {
  fixed: 'Fixed',
  starting_at: 'Starting at',
  varies: 'Varies',
  free: 'Free',
};

export default function ServicesPage() {
  const [activeTab, setActiveTab] = useState<ActiveTab>('services');
  const [isServiceModalOpen, setIsServiceModalOpen] = useState(false);
  const [isCategoryModalOpen, setIsCategoryModalOpen] = useState(false);
  const [editingService, setEditingService] = useState<Service | null>(null);
  const [editingCategory, setEditingCategory] = useState<ServiceCategory | null>(null);
  const [deleteService, setDeleteService] = useState<Service | null>(null);
  const [deleteCategory, setDeleteCategory] = useState<ServiceCategory | null>(null);

  const { data: services = [], isLoading: loadingServices } = useServices();
  const { data: categories = [], isLoading: loadingCategories } = useServiceCategories();

  const createServiceMutation = useCreateService();
  const updateServiceMutation = useUpdateService();
  const deleteServiceMutation = useDeleteService();
  const createCategoryMutation = useCreateServiceCategory();
  const updateCategoryMutation = useUpdateServiceCategory();
  const deleteCategoryMutation = useDeleteServiceCategory();

  // Service form state
  const [serviceForm, setServiceForm] = useState({
    name: '',
    description: '',
    categoryId: '',
    priceType: 'fixed' as Service['priceType'],
    price: 0,
    duration: 60,
    bufferBefore: 0,
    bufferAfter: 0,
    allowOnlineBooking: true,
  });

  // Category form state
  const [categoryForm, setCategoryForm] = useState({
    name: '',
    description: '',
    color: '#3b82f6',
  });

  const handleOpenServiceModal = (service?: Service) => {
    if (service) {
      setEditingService(service);
      setServiceForm({
        name: service.name,
        description: service.description || '',
        categoryId: service.categoryId || '',
        priceType: service.priceType,
        price: service.price,
        duration: service.duration,
        bufferBefore: service.bufferBefore,
        bufferAfter: service.bufferAfter,
        allowOnlineBooking: service.allowOnlineBooking,
      });
    } else {
      setEditingService(null);
      setServiceForm({
        name: '',
        description: '',
        categoryId: '',
        priceType: 'fixed',
        price: 0,
        duration: 60,
        bufferBefore: 0,
        bufferAfter: 0,
        allowOnlineBooking: true,
      });
    }
    setIsServiceModalOpen(true);
  };

  const handleOpenCategoryModal = (category?: ServiceCategory) => {
    if (category) {
      setEditingCategory(category);
      setCategoryForm({
        name: category.name,
        description: category.description || '',
        color: category.color || '#3b82f6',
      });
    } else {
      setEditingCategory(null);
      setCategoryForm({
        name: '',
        description: '',
        color: '#3b82f6',
      });
    }
    setIsCategoryModalOpen(true);
  };

  const handleSaveService = async () => {
    try {
      // Clean up form data - remove empty categoryId and ensure integers
      const payload = {
        name: serviceForm.name,
        description: serviceForm.description || undefined,
        categoryId: serviceForm.categoryId || undefined,
        priceType: serviceForm.priceType,
        price: Math.round(serviceForm.price),
        duration: Math.round(serviceForm.duration),
        bufferBefore: Math.round(serviceForm.bufferBefore),
        bufferAfter: Math.round(serviceForm.bufferAfter),
        allowOnlineBooking: serviceForm.allowOnlineBooking,
      };

      if (editingService) {
        await updateServiceMutation.mutateAsync({ id: editingService._id, ...payload });
        toast.success('Service updated');
      } else {
        await createServiceMutation.mutateAsync(payload);
        toast.success('Service created');
      }
      setIsServiceModalOpen(false);
    } catch {
      toast.error('Failed to save service');
    }
  };

  const handleSaveCategory = async () => {
    try {
      if (editingCategory) {
        await updateCategoryMutation.mutateAsync({ id: editingCategory._id, ...categoryForm });
        toast.success('Category updated');
      } else {
        await createCategoryMutation.mutateAsync(categoryForm);
        toast.success('Category created');
      }
      setIsCategoryModalOpen(false);
    } catch {
      toast.error('Failed to save category');
    }
  };

  const handleDeleteService = async () => {
    if (!deleteService) return;
    try {
      await deleteServiceMutation.mutateAsync(deleteService._id);
      toast.success('Service deleted');
      setDeleteService(null);
    } catch {
      toast.error('Failed to delete service');
    }
  };

  const handleDeleteCategory = async () => {
    if (!deleteCategory) return;
    try {
      await deleteCategoryMutation.mutateAsync(deleteCategory._id);
      toast.success('Category deleted');
      setDeleteCategory(null);
    } catch {
      toast.error('Failed to delete category');
    }
  };

  const getCategoryName = (categoryId?: string) => {
    if (!categoryId) return 'Uncategorized';
    const category = categories.find((c) => c._id === categoryId);
    return category?.name || 'Unknown';
  };

  const isLoading = loadingServices || loadingCategories;

  return (
    <>
      <ModulePage
        title="Services"
        backLink={{ to: '/appointments', label: 'Appointments' }}
        actions={
          <PageHeaderAction onClick={() => (activeTab === 'services' ? handleOpenServiceModal() : handleOpenCategoryModal())} icon={Plus}>
            {activeTab === 'services' ? 'New Service' : 'New Category'}
          </PageHeaderAction>
        }
        tabs={
          <PageHeaderTabs>
            <PageHeaderTab active={activeTab === 'services'} onClick={() => setActiveTab('services')}>Services</PageHeaderTab>
            <PageHeaderTab active={activeTab === 'categories'} onClick={() => setActiveTab('categories')}>Categories</PageHeaderTab>
          </PageHeaderTabs>
        }
      >
        <div className="flex-1 overflow-auto p-6">
          {isLoading ? (
            <div className="flex items-center justify-center h-64">
              <div className="h-6 w-6 animate-spin rounded-full border-2 border-primary/50 border-t-white" />
            </div>
          ) : activeTab === 'services' ? (
            services.length === 0 ? (
              <div className="text-center py-12">
                <CurrencyDollar className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
                <h3 className="text-lg font-medium text-foreground mb-2">No services yet</h3>
                <p className="text-muted-foreground mb-4">Create services that clients can book</p>
                <Button onClick={() => handleOpenServiceModal()} leftIcon={<Plus className="h-4 w-4" />}>
                  Create Service
                </Button>
              </div>
            ) : (
              <div className="space-y-3">
                {services.map((service) => (
                  <div
                    key={service._id}
                    className="bg-card border border-border rounded-lg p-4 hover:border-primary/50 transition-colors"
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 mb-1">
                          <span className="font-medium text-foreground">{service.name}</span>
                          <Badge variant={service.status === 'active' ? 'success' : 'secondary'}>
                            {service.status}
                          </Badge>
                          {service.allowOnlineBooking && (
                            <Badge variant="info" className="text-xs">Online</Badge>
                          )}
                        </div>
                        {service.description && (
                          <p className="text-sm text-muted-foreground mb-2">{service.description}</p>
                        )}
                        <div className="flex items-center gap-4 text-sm text-muted-foreground">
                          <span className="flex items-center gap-1">
                            <CurrencyDollar className="h-3.5 w-3.5" />
                            {service.priceType === 'free'
                              ? 'Free'
                              : `${PRICE_TYPE_LABELS[service.priceType]} $${service.price}`}
                          </span>
                          <span className="flex items-center gap-1">
                            <Clock className="h-3.5 w-3.5" />
                            {service.duration} min
                          </span>
                          <span className="flex items-center gap-1">
                            <FolderOpen className="h-3.5 w-3.5" />
                            {getCategoryName(service.categoryId)}
                          </span>
                        </div>
                      </div>
                      <Dropdown
                        trigger={
                          <button className="p-2 text-muted-foreground hover:text-foreground hover:bg-accent rounded-lg transition-colors">
                            <DotsThreeVertical className="h-4 w-4" />
                          </button>
                        }
                        items={[
                          {
                            label: 'Edit',
                            icon: <Pencil className="h-4 w-4" />,
                            onClick: () => handleOpenServiceModal(service),
                          },
                          {
                            label: 'Delete',
                            icon: <Trash className="h-4 w-4" />,
                            onClick: () => setDeleteService(service),
                            variant: 'danger',
                          },
                        ]}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )
          ) : categories.length === 0 ? (
            <div className="text-center py-12">
              <FolderOpen className="h-12 w-12 text-muted-foreground mx-auto mb-4" />
              <h3 className="text-lg font-medium text-foreground mb-2">No categories yet</h3>
              <p className="text-muted-foreground mb-4">Organize your services into categories</p>
              <Button onClick={() => handleOpenCategoryModal()} leftIcon={<Plus className="h-4 w-4" />}>
                Create Category
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {categories.map((category) => (
                <div
                  key={category._id}
                  className="bg-card border border-border rounded-lg p-4 hover:border-primary/50 transition-colors"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3">
                      <div
                        className="w-10 h-10 rounded-lg flex items-center justify-center"
                        style={{ backgroundColor: `${category.color}20` }}
                      >
                        <FolderOpen className="h-5 w-5" style={{ color: category.color }} />
                      </div>
                      <div>
                        <h3 className="font-medium text-foreground">{category.name}</h3>
                        {category.description && (
                          <p className="text-sm text-muted-foreground">{category.description}</p>
                        )}
                      </div>
                    </div>
                    <Dropdown
                      trigger={
                        <button className="p-1.5 text-muted-foreground hover:text-foreground hover:bg-accent rounded transition-colors">
                          <DotsThreeVertical className="h-4 w-4" />
                        </button>
                      }
                      items={[
                        {
                          label: 'Edit',
                          icon: <Pencil className="h-4 w-4" />,
                          onClick: () => handleOpenCategoryModal(category),
                        },
                        {
                          label: 'Delete',
                          icon: <Trash className="h-4 w-4" />,
                          onClick: () => setDeleteCategory(category),
                          variant: 'danger',
                        },
                      ]}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </ModulePage>

      {/* Service Modal */}
      <Modal
        isOpen={isServiceModalOpen}
        onClose={() => setIsServiceModalOpen(false)}
        title={editingService ? 'Edit Service' : 'Create Service'}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Name</label>
            <input
              type="text"
              value={serviceForm.name}
              onChange={(e) => setServiceForm({ ...serviceForm, name: e.target.value })}
              className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
              placeholder="e.g., Haircut, Consultation"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Description</label>
            <textarea
              value={serviceForm.description}
              onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
              className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary resize-none"
              rows={2}
              placeholder="Optional description"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Category</label>
            <select
              value={serviceForm.categoryId}
              onChange={(e) => setServiceForm({ ...serviceForm, categoryId: e.target.value })}
              className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
            >
              <option value="">No Category</option>
              {categories.map((cat) => (
                <option key={cat._id} value={cat._id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Price Type</label>
              <select
                value={serviceForm.priceType}
                onChange={(e) => setServiceForm({ ...serviceForm, priceType: e.target.value as Service['priceType'] })}
                className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
              >
                <option value="fixed">Fixed Price</option>
                <option value="starting_at">Starting At</option>
                <option value="varies">Varies</option>
                <option value="free">Free</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Price ($)</label>
              <input
                type="number"
                value={serviceForm.price}
                onChange={(e) => setServiceForm({ ...serviceForm, price: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                disabled={serviceForm.priceType === 'free'}
                min={0}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-4">
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Duration (min)</label>
              <input
                type="number"
                value={serviceForm.duration}
                onChange={(e) => setServiceForm({ ...serviceForm, duration: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                min={5}
                step={5}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Buffer Before</label>
              <input
                type="number"
                value={serviceForm.bufferBefore}
                onChange={(e) => setServiceForm({ ...serviceForm, bufferBefore: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                min={0}
                step={5}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-foreground mb-1">Buffer After</label>
              <input
                type="number"
                value={serviceForm.bufferAfter}
                onChange={(e) => setServiceForm({ ...serviceForm, bufferAfter: Number(e.target.value) })}
                className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
                min={0}
                step={5}
              />
            </div>
          </div>

          <label className="flex items-center gap-2 cursor-pointer">
            <input
              type="checkbox"
              checked={serviceForm.allowOnlineBooking}
              onChange={(e) => setServiceForm({ ...serviceForm, allowOnlineBooking: e.target.checked })}
              className="w-4 h-4 rounded border-border bg-card text-primary focus:ring-primary"
            />
            <span className="text-sm text-foreground">Allow online booking</span>
          </label>

          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setIsServiceModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveService}
              disabled={!serviceForm.name || createServiceMutation.isPending || updateServiceMutation.isPending}
            >
              {editingService ? 'Save Changes' : 'Create Service'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Category Modal */}
      <Modal
        isOpen={isCategoryModalOpen}
        onClose={() => setIsCategoryModalOpen(false)}
        title={editingCategory ? 'Edit Category' : 'Create Category'}
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Name</label>
            <input
              type="text"
              value={categoryForm.name}
              onChange={(e) => setCategoryForm({ ...categoryForm, name: e.target.value })}
              className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary"
              placeholder="e.g., Hair Services, Spa Treatments"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Description</label>
            <textarea
              value={categoryForm.description}
              onChange={(e) => setCategoryForm({ ...categoryForm, description: e.target.value })}
              className="w-full px-3 py-2 bg-card border border-border rounded-lg text-foreground focus:outline-none focus:border-primary resize-none"
              rows={2}
              placeholder="Optional description"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-foreground mb-1">Color</label>
            <input
              type="color"
              value={categoryForm.color}
              onChange={(e) => setCategoryForm({ ...categoryForm, color: e.target.value })}
              className="w-12 h-10 rounded cursor-pointer"
            />
          </div>

          <div className="flex justify-end gap-3 pt-4">
            <Button variant="outline" onClick={() => setIsCategoryModalOpen(false)}>
              Cancel
            </Button>
            <Button
              onClick={handleSaveCategory}
              disabled={!categoryForm.name || createCategoryMutation.isPending || updateCategoryMutation.isPending}
            >
              {editingCategory ? 'Save Changes' : 'Create Category'}
            </Button>
          </div>
        </div>
      </Modal>

      {/* Delete Confirmations */}
      <ConfirmDialog
        isOpen={!!deleteService}
        onClose={() => setDeleteService(null)}
        onConfirm={handleDeleteService}
        title="Delete Service"
        message={`Delete "${deleteService?.name}"? This cannot be undone.`}
        confirmText="Delete"
        variant="danger"
        isLoading={deleteServiceMutation.isPending}
      />

      <ConfirmDialog
        isOpen={!!deleteCategory}
        onClose={() => setDeleteCategory(null)}
        onConfirm={handleDeleteCategory}
        title="Delete Category"
        message={`Delete "${deleteCategory?.name}"? Services in this category will become uncategorized.`}
        confirmText="Delete"
        variant="danger"
        isLoading={deleteCategoryMutation.isPending}
      />
    </>
  );
}
