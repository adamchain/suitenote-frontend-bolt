/**
 * Asset Import Handler
 */

import { AssetModel } from '../../../models/schemas/asset.schema';
import { AssetTypeModel } from '../../../models/schemas/assetType.schema';
import { ContactModel } from '../../../models/schemas/contact.schema';
import { BaseImportHandler, ImportContext, TransformedRecord, ValidationResult } from './baseHandler';
import * as transforms from '../../../services/import/transforms';

export class AssetImportHandler extends BaseImportHandler {
  entityType = 'assets';
  requiredFields = ['name'];
  optionalFields = [
    'type', 'status', 'serialNumber', 'model', 'manufacturer',
    'purchaseDate', 'purchasePrice', 'location', 'contactEmail', 'notes'
  ];

  // Valid asset statuses
  private validStatuses = ['available', 'in_use', 'maintenance', 'reserved', 'retired'];

  /**
   * Validate asset record
   */
  validate(record: TransformedRecord, context: ImportContext): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Name is required
    if (!record.name || String(record.name).trim() === '') {
      errors.push('Asset name is required');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Find duplicate asset by name or serial number
   */
  async findDuplicate(
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any | null> {
    const { organizationId } = context;

    const orConditions: any[] = [
      { name: { $regex: new RegExp(`^${record.name}$`, 'i') } },
    ];

    if (record.serialNumber) {
      orConditions.push({ serialNumber: record.serialNumber });
    }

    return AssetModel.findOne({
      organizationId,
      $or: orConditions,
    });
  }

  /**
   * Create a new asset
   */
  async create(
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any> {
    const { organizationId, userId } = context;

    // Look up or create asset type if provided
    let assetTypeId = null;
    if (record.type) {
      let assetType = await AssetTypeModel.findOne({
        organizationId,
        name: { $regex: new RegExp(`^${record.type}$`, 'i') },
      });

      if (!assetType) {
        // Create the asset type
        assetType = await AssetTypeModel.create({
          organizationId,
          name: record.type,
          description: '',
          attributes: [],
        });
      }

      assetTypeId = assetType._id;
    }

    // Look up contact if email provided
    let contactId = null;
    if (record.contactEmail) {
      const contact = await ContactModel.findOne({
        organizationId,
        'attributes.email': transforms.normalizeEmail(record.contactEmail),
      });
      if (contact) {
        contactId = contact._id;
      }
    }

    // Map status
    let status = 'available';
    if (record.status) {
      const normalizedStatus = record.status.toLowerCase().trim();
      if (this.validStatuses.includes(normalizedStatus)) {
        status = normalizedStatus;
      }
    }

    // Build asset data
    const assetData: Record<string, any> = {
      organizationId,
      name: record.name,
      status,
      serialNumber: record.serialNumber || null,
      model: record.model || null,
      manufacturer: record.manufacturer || null,
      purchaseDate: record.purchaseDate ? transforms.parseDate(record.purchaseDate) : null,
      purchasePrice: record.purchasePrice ? transforms.parseCurrency(record.purchasePrice) : null,
      location: record.location || null,
      notes: record.notes || null,
      createdBy: userId,
    };

    if (assetTypeId) {
      assetData.assetTypeId = assetTypeId;
    }

    if (contactId) {
      assetData.contactId = contactId;
    }

    // Create asset
    const asset = await AssetModel.create(assetData);

    return asset;
  }

  /**
   * Update an existing asset
   */
  async update(
    existing: any,
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any> {
    const updates: Record<string, any> = {};

    if (record.status) {
      const normalizedStatus = record.status.toLowerCase().trim();
      if (this.validStatuses.includes(normalizedStatus)) {
        updates.status = normalizedStatus;
      }
    }
    if (record.serialNumber) {
      updates.serialNumber = record.serialNumber;
    }
    if (record.model) {
      updates.model = record.model;
    }
    if (record.manufacturer) {
      updates.manufacturer = record.manufacturer;
    }
    if (record.purchaseDate) {
      updates.purchaseDate = transforms.parseDate(record.purchaseDate);
    }
    if (record.purchasePrice) {
      updates.purchasePrice = transforms.parseCurrency(record.purchasePrice);
    }
    if (record.location) {
      updates.location = record.location;
    }
    if (record.notes) {
      updates.notes = record.notes;
    }

    if (Object.keys(updates).length > 0) {
      await AssetModel.updateOne({ _id: existing._id }, { $set: updates });
    }

    return existing;
  }
}

// Export singleton instance
export const assetImportHandler = new AssetImportHandler();
