import { ServiceCategoryModel, IServiceCategory } from '../models/schemas/serviceCategory.schema';
import { ServiceModel, IService } from '../models/schemas/service.schema';
import { NotFoundError, ConflictError } from '../utils/errors';
import { auditService } from './audit.service';
import type { Types } from 'mongoose';

// ============ Interfaces ============

interface CreateCategoryInput {
  organizationId: string;
  name: string;
  description?: string;
  imageUrl?: string;
  color?: string;
  sortOrder?: number;
}

interface UpdateCategoryInput {
  name?: string;
  description?: string;
  imageUrl?: string;
  color?: string;
  sortOrder?: number;
  status?: 'active' | 'inactive';
}

interface CreateServiceInput {
  organizationId: string;
  name: string;
  description?: string;
  categoryId?: string;
  priceType?: 'fixed' | 'starting_at' | 'varies' | 'free';
  price: number;
  priceMax?: number;
  duration: number;
  bufferBefore?: number;
  bufferAfter?: number;
  allowOnlineBooking?: boolean;
  requiresDeposit?: boolean;
  depositAmount?: number;
  depositType?: 'fixed' | 'percentage';
  inventoryConsumption?: Array<{
    inventoryItemId: string;
    quantityPerService: number;
    unit: string;
  }>;
  imageUrl?: string;
  color?: string;
  isPopular?: boolean;
  minAdvanceBooking?: number;
  maxAdvanceBooking?: number;
  sortOrder?: number;
}

interface UpdateServiceInput {
  name?: string;
  description?: string;
  categoryId?: string;
  priceType?: 'fixed' | 'starting_at' | 'varies' | 'free';
  price?: number;
  priceMax?: number;
  duration?: number;
  bufferBefore?: number;
  bufferAfter?: number;
  allowOnlineBooking?: boolean;
  requiresDeposit?: boolean;
  depositAmount?: number;
  depositType?: 'fixed' | 'percentage';
  inventoryConsumption?: Array<{
    inventoryItemId: string;
    quantityPerService: number;
    unit: string;
  }>;
  imageUrl?: string;
  color?: string;
  isPopular?: boolean;
  minAdvanceBooking?: number;
  maxAdvanceBooking?: number;
  sortOrder?: number;
  status?: 'active' | 'inactive';
}

interface ServiceQuery {
  organizationId: string;
  categoryId?: string;
  status?: 'active' | 'inactive';
  allowOnlineBooking?: boolean;
  page?: number;
  limit?: number;
}

class ServiceCatalogService {
  // ============ Categories ============

  async createCategory(input: CreateCategoryInput, actorId: string): Promise<IServiceCategory> {
    // Check for duplicate name
    const existing = await ServiceCategoryModel.findOne({
      organizationId: input.organizationId,
      name: input.name,
    });

    if (existing) {
      throw new ConflictError(`Category "${input.name}" already exists`);
    }

    // Get next sort order if not provided
    if (input.sortOrder === undefined) {
      const maxSort = await ServiceCategoryModel.findOne({ organizationId: input.organizationId })
        .sort({ sortOrder: -1 })
        .select('sortOrder');
      input.sortOrder = (maxSort?.sortOrder ?? -1) + 1;
    }

    const category = await ServiceCategoryModel.create(input);

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'service_category.create',
      entityType: 'service_category',
      entityId: category._id.toString(),
      metadata: { name: input.name },
    });

    return category;
  }

  async getCategories(
    organizationId: string,
    activeOnly: boolean = false
  ): Promise<IServiceCategory[]> {
    const filter: Record<string, unknown> = { organizationId };
    if (activeOnly) filter.status = 'active';

    return ServiceCategoryModel.find(filter).sort({ sortOrder: 1, name: 1 }).exec();
  }

  async getCategoryById(id: string, organizationId: string): Promise<IServiceCategory> {
    const category = await ServiceCategoryModel.findOne({ _id: id, organizationId });
    if (!category) throw new NotFoundError('Service category');
    return category;
  }

  async updateCategory(
    id: string,
    organizationId: string,
    input: UpdateCategoryInput,
    actorId: string
  ): Promise<IServiceCategory> {
    // Check for duplicate name if updating name
    if (input.name) {
      const existing = await ServiceCategoryModel.findOne({
        organizationId,
        name: input.name,
        _id: { $ne: id },
      });
      if (existing) {
        throw new ConflictError(`Category "${input.name}" already exists`);
      }
    }

    const category = await ServiceCategoryModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );

    if (!category) throw new NotFoundError('Service category');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'service_category.update',
      entityType: 'service_category',
      entityId: id,
      metadata: { changes: input },
    });

    return category;
  }

  async deleteCategory(id: string, organizationId: string, actorId: string): Promise<void> {
    // Check if any services use this category
    const servicesCount = await ServiceModel.countDocuments({
      organizationId,
      categoryId: id,
    });

    if (servicesCount > 0) {
      throw new ConflictError(
        `Cannot delete category: ${servicesCount} service(s) are using this category`
      );
    }

    const result = await ServiceCategoryModel.deleteOne({ _id: id, organizationId });
    if (result.deletedCount === 0) throw new NotFoundError('Service category');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'service_category.delete',
      entityType: 'service_category',
      entityId: id,
      metadata: {},
    });
  }

  // ============ Services ============

  async createService(input: CreateServiceInput, actorId: string): Promise<IService> {
    // Validate category exists if provided
    if (input.categoryId) {
      const category = await ServiceCategoryModel.findOne({
        _id: input.categoryId,
        organizationId: input.organizationId,
      });
      if (!category) throw new NotFoundError('Service category');
    }

    // Get next sort order if not provided
    if (input.sortOrder === undefined) {
      const maxSort = await ServiceModel.findOne({ organizationId: input.organizationId })
        .sort({ sortOrder: -1 })
        .select('sortOrder');
      input.sortOrder = (maxSort?.sortOrder ?? -1) + 1;
    }

    const service = await ServiceModel.create(input);

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'service.create',
      entityType: 'service',
      entityId: service._id.toString(),
      metadata: { name: input.name, price: input.price, duration: input.duration },
    });

    return service;
  }

  async getServices(query: ServiceQuery): Promise<{ services: IService[]; total: number }> {
    const { organizationId, categoryId, status, allowOnlineBooking, page = 1, limit = 50 } = query;

    const filter: Record<string, unknown> = { organizationId };
    if (categoryId) filter.categoryId = categoryId;
    if (status) filter.status = status;
    if (allowOnlineBooking !== undefined) filter.allowOnlineBooking = allowOnlineBooking;

    const [services, total] = await Promise.all([
      ServiceModel.find(filter)
        .sort({ sortOrder: 1, name: 1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('categoryId', 'name color')
        .exec(),
      ServiceModel.countDocuments(filter),
    ]);

    return { services, total };
  }

  async getServiceById(id: string, organizationId: string): Promise<IService> {
    const service = await ServiceModel.findOne({ _id: id, organizationId }).populate(
      'categoryId',
      'name color'
    );
    if (!service) throw new NotFoundError('Service');
    return service;
  }

  async getServicesByIds(ids: string[], organizationId: string): Promise<IService[]> {
    return ServiceModel.find({
      _id: { $in: ids },
      organizationId,
    }).exec();
  }

  async updateService(
    id: string,
    organizationId: string,
    input: UpdateServiceInput,
    actorId: string
  ): Promise<IService> {
    // Validate category exists if updating
    if (input.categoryId) {
      const category = await ServiceCategoryModel.findOne({
        _id: input.categoryId,
        organizationId,
      });
      if (!category) throw new NotFoundError('Service category');
    }

    const service = await ServiceModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: input },
      { new: true }
    );

    if (!service) throw new NotFoundError('Service');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'service.update',
      entityType: 'service',
      entityId: id,
      metadata: { changes: input },
    });

    return service;
  }

  async deleteService(id: string, organizationId: string, actorId: string): Promise<void> {
    // Soft delete by setting status to inactive
    const service = await ServiceModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: { status: 'inactive' } },
      { new: true }
    );

    if (!service) throw new NotFoundError('Service');

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'service.delete',
      entityType: 'service',
      entityId: id,
      metadata: {},
    });
  }

  // ============ Helpers ============

  async calculateTotalDuration(serviceIds: string[], organizationId: string): Promise<number> {
    const services = await ServiceModel.find({
      _id: { $in: serviceIds },
      organizationId,
    }).select('duration bufferBefore bufferAfter');

    let total = 0;
    for (const service of services) {
      total += service.bufferBefore + service.duration + service.bufferAfter;
    }
    return total;
  }

  async calculateTotalPrice(serviceIds: string[], organizationId: string): Promise<number> {
    const services = await ServiceModel.find({
      _id: { $in: serviceIds },
      organizationId,
    }).select('price');

    return services.reduce((sum, service) => sum + service.price, 0);
  }

  async getPublicServices(organizationId: string): Promise<IService[]> {
    return ServiceModel.find({
      organizationId,
      status: 'active',
      allowOnlineBooking: true,
    })
      .sort({ sortOrder: 1, name: 1 })
      .populate('categoryId', 'name color')
      .exec();
  }

  async getPublicCategories(organizationId: string): Promise<IServiceCategory[]> {
    // Get categories that have at least one active, bookable service
    const categoriesWithServices = await ServiceModel.distinct('categoryId', {
      organizationId,
      status: 'active',
      allowOnlineBooking: true,
      categoryId: { $ne: null },
    });

    return ServiceCategoryModel.find({
      _id: { $in: categoriesWithServices },
      organizationId,
      status: 'active',
    })
      .sort({ sortOrder: 1, name: 1 })
      .exec();
  }
}

export const serviceCatalogService = new ServiceCatalogService();
