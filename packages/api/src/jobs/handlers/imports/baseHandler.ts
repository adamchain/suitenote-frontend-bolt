/**
 * Base Import Handler
 * Abstract class for entity-specific import handlers
 */

import mongoose from 'mongoose';
import {
  ImportJobDocument,
  FieldMappingConfig,
  ImportError,
  SourcePlatform,
} from '../../../models/schemas/importJob.schema';
import * as transforms from '../../../services/import/transforms';

export interface ImportContext {
  organizationId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  job: ImportJobDocument;
  sourcePlatform?: SourcePlatform;
}

export interface ValidationResult {
  valid: boolean;
  errors: string[];
  warnings: string[];
}

export interface TransformedRecord {
  [key: string]: any;
}

export abstract class BaseImportHandler {
  abstract entityType: string;
  abstract requiredFields: string[];
  abstract optionalFields: string[];

  /**
   * Validate a single record
   */
  validate(record: TransformedRecord, context: ImportContext): ValidationResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    // Check required fields
    for (const field of this.requiredFields) {
      const value = record[field];
      if (value === undefined || value === null || String(value).trim() === '') {
        errors.push(`Missing required field: ${field}`);
      }
    }

    // Validate email if present
    if (record.email && !transforms.isValidEmail(record.email)) {
      warnings.push('Invalid email format');
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
    };
  }

  /**
   * Transform a raw record using field mapping
   */
  transform(
    record: Record<string, any>,
    mapping: Map<string, FieldMappingConfig>,
    context: ImportContext
  ): TransformedRecord {
    const result: TransformedRecord = {};

    for (const [sourceField, config] of mapping.entries()) {
      const value = record[sourceField];
      if (value === undefined || value === null) continue;

      let transformedValue: any = value;

      // Apply transformation
      switch (config.transform) {
        case 'date':
          transformedValue = transforms.parseDate(value);
          break;
        case 'currency':
          transformedValue = transforms.parseCurrency(value);
          break;
        case 'phone':
          transformedValue = transforms.normalizePhone(value);
          break;
        case 'email':
          transformedValue = transforms.normalizeEmail(value);
          break;
        case 'boolean':
          transformedValue = transforms.parseBoolean(value);
          break;
        default:
          transformedValue = transforms.cleanString(String(value));
      }

      result[config.targetField] = transformedValue;
    }

    // Handle fullName -> firstName/lastName
    if (result.fullName && !result.firstName && !result.lastName) {
      const names = transforms.parseFullName(result.fullName);
      result.firstName = names.firstName;
      result.lastName = names.lastName;
      delete result.fullName;
    }

    // Apply default values
    if (context.job.options.defaultValues) {
      for (const [key, value] of Object.entries(context.job.options.defaultValues)) {
        if (result[key] === undefined || result[key] === null || result[key] === '') {
          result[key] = value;
        }
      }
    }

    return result;
  }

  /**
   * Find duplicate record (to be implemented by subclass)
   */
  abstract findDuplicate(
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any | null>;

  /**
   * Create a new record (to be implemented by subclass)
   */
  abstract create(
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any>;

  /**
   * Update an existing record (to be implemented by subclass)
   */
  abstract update(
    existing: any,
    record: TransformedRecord,
    context: ImportContext
  ): Promise<any>;

  /**
   * Process a single record
   */
  async processRecord(
    rawRecord: Record<string, any>,
    rowIndex: number,
    context: ImportContext
  ): Promise<{
    success: boolean;
    skipped: boolean;
    duplicate: boolean;
    error?: ImportError;
    created?: any;
    updated?: any;
  }> {
    try {
      // Transform record
      const transformed = this.transform(
        rawRecord,
        context.job.fieldMapping || new Map(),
        context
      );

      // Validate
      const validation = this.validate(transformed, context);
      if (!validation.valid) {
        return {
          success: false,
          skipped: false,
          duplicate: false,
          error: {
            row: rowIndex + 1,
            message: validation.errors.join('; '),
          },
        };
      }

      // Check for duplicates
      const existing = await this.findDuplicate(transformed, context);
      if (existing) {
        if (context.job.options.skipDuplicates) {
          return {
            success: true,
            skipped: true,
            duplicate: true,
          };
        }

        if (context.job.options.updateExisting) {
          const updated = await this.update(existing, transformed, context);
          return {
            success: true,
            skipped: false,
            duplicate: true,
            updated,
          };
        }
      }

      // Create new record
      const created = await this.create(transformed, context);
      return {
        success: true,
        skipped: false,
        duplicate: false,
        created,
      };
    } catch (error) {
      return {
        success: false,
        skipped: false,
        duplicate: false,
        error: {
          row: rowIndex + 1,
          message: error instanceof Error ? error.message : 'Unknown error',
        },
      };
    }
  }
}
