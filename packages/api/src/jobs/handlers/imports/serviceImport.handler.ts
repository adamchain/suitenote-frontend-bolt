/**
 * Service Import Handler
 */

import { ServiceModel } from '../../../models/schemas/service.schema';
import { ServiceCategoryModel } from '../../../models/schemas/serviceCategory.schema';
import { BaseImportHandler, ImportContext, TransformedRecord, ValidationResult } from './baseHandler';
import * as transforms from '../../../services/import/transforms';

export class ServiceImportHandler extends BaseImportHandler {
  entityType = 'services';
  requiredFields = ['name'];
  optionalFields = [
    'description', 'price', 'duration', 'category', 'sku', 'taxable', 'active'
  ];

  /**
   * Validate service record
   */
  validate(record: TransformedRecord, context: ImportContext): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Name is required
    if (!record.name || String(record.name).trim() === '') {
      errors.push('Service name is required');
    }

    // Validate price if present
    if (record.price !== undefined && record.price !== null) {
      const price = transforms.parseCurrency(record.price);
      if (price < 0) {
        warnings.push('Price should not be negative');
      }
    }

    // Validate duration if present
    if (record.duration !== undefined && record.duration !== null) {
      const duration = transforms.parseNumber(record.duration);
      if (duration !== null && duration < 0) {
        warnings.push('Duration should not be negative');
      }
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Find duplicate service by name or SKU
   */
  async findDuplicate(
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any | null> {
    const { organizationId } = context;

    const orConditions: any[] = [
      { name: { $regex: new RegExp(`^${record.name}$`, 'i') } },
    ];

    if (record.sku) {
      orConditions.push({ sku: record.sku });
    }

    return ServiceModel.findOne({
      organizationId,
      $or: orConditions,
    });
  }

  /**
   * Create a new service
   */
  async create(
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any> {
    const { organizationId } = context;

    // Look up or create category if provided
    let categoryId = null;
    if (record.category) {
      let category = await ServiceCategoryModel.findOne({
        organizationId,
        name: { $regex: new RegExp(`^${record.category}$`, 'i') },
      });

      if (!category) {
        // Create the category
        category = await ServiceCategoryModel.create({
          organizationId,
          name: record.category,
          description: '',
        });
      }

      categoryId = category._id;
    }

    // Build service data
    const serviceData: Record<string, any> = {
      organizationId,
      name: record.name,
      description: record.description || '',
      price: record.price ? transforms.parseCurrency(record.price) : 0,
      priceType: 'fixed',
      duration: record.duration ? transforms.parseNumber(record.duration) : 60,
      sku: record.sku || null,
      taxable: record.taxable !== undefined ? transforms.parseBoolean(record.taxable) : true,
      active: record.active !== undefined ? transforms.parseBoolean(record.active) : true,
    };

    if (categoryId) {
      serviceData.categoryId = categoryId;
    }

    // Create service
    const service = await ServiceModel.create(serviceData);

    return service;
  }

  /**
   * Update an existing service
   */
  async update(
    existing: any,
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any> {
    const updates: Record<string, any> = {};

    if (record.description) {
      updates.description = record.description;
    }
    if (record.price !== undefined) {
      updates.price = transforms.parseCurrency(record.price);
    }
    if (record.duration !== undefined) {
      updates.duration = transforms.parseNumber(record.duration);
    }
    if (record.sku) {
      updates.sku = record.sku;
    }
    if (record.taxable !== undefined) {
      updates.taxable = transforms.parseBoolean(record.taxable);
    }
    if (record.active !== undefined) {
      updates.active = transforms.parseBoolean(record.active);
    }

    if (Object.keys(updates).length > 0) {
      await ServiceModel.updateOne({ _id: existing._id }, { $set: updates });
    }

    return existing;
  }
}

// Export singleton instance
export const serviceImportHandler = new ServiceImportHandler();
