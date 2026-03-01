/**
 * Universal Import Service
 * Handles import job creation, validation, and orchestration
 */

import mongoose from 'mongoose';
import {
  ImportJobModel,
  ImportJobDocument,
  ImportEntityType,
  SourcePlatform,
  FieldMappingConfig,
  ImportOptions,
  ValidationIssue,
  ImportError,
} from '../../models/schemas/importJob.schema';
import { parseFile, ParsedFile, previewFile } from './fileParser';
import { suggestFieldMappings, suggestionsToFieldMapping, DetectionSummary } from './fieldMapper';
import { getRequiredFields, getFieldDefinitions } from './fieldDefinitions';
import * as transforms from './transforms';

// Types
export interface CreateImportJobParams {
  organizationId: mongoose.Types.ObjectId | string;
  userId: mongoose.Types.ObjectId | string;
  entityType: ImportEntityType;
  data: Record<string, any>[];
  options?: ImportOptions;
  sourcePlatform?: SourcePlatform;
  fieldMapping?: Map<string, FieldMappingConfig>;
  originalFileName?: string;
  fileSize?: number;
  customModuleId?: mongoose.Types.ObjectId | string;
}

export interface ImportJobStatusResponse {
  id: string;
  type: ImportEntityType;
  status: string;
  totalRecords: number;
  processedRecords: number;
  successCount: number;
  failureCount: number;
  skippedCount: number;
  duplicateCount: number;
  progress: number;
  errors: ImportError[];
  validationResults?: {
    valid: number;
    invalid: number;
    warnings: number;
    issues: ValidationIssue[];
  };
  startedAt?: Date;
  completedAt?: Date;
  createdAt: Date;
}

export interface TransformPreviewResult {
  original: Record<string, any>;
  transformed: Record<string, any>;
  issues: ValidationIssue[];
}

export interface FileUploadResult {
  headers: string[];
  sampleRows: Record<string, any>[];
  totalRows: number;
  format: string;
  suggestions: DetectionSummary;
}

class ImportService {
  /**
   * Process a file upload and return preview with suggested mappings
   */
  async processFileUpload(
    buffer: Buffer,
    filename: string,
    entityType: ImportEntityType,
    sourcePlatform?: SourcePlatform
  ): Promise<FileUploadResult> {
    // Parse file and get preview
    const preview = await previewFile(buffer, filename, 5);

    // Get suggested field mappings
    const suggestions = suggestFieldMappings(
      preview.headers,
      entityType,
      sourcePlatform
    );

    return {
      headers: preview.headers,
      sampleRows: preview.sampleRows,
      totalRows: preview.totalRows,
      format: preview.format,
      suggestions,
    };
  }

  /**
   * Create a new import job
   */
  async createJob(params: CreateImportJobParams): Promise<ImportJobDocument> {
    const {
      organizationId,
      userId,
      entityType,
      data,
      options = {},
      sourcePlatform,
      fieldMapping,
      originalFileName,
      fileSize,
      customModuleId,
    } = params;

    // Validate data
    if (!data || data.length === 0) {
      throw new Error('No data provided for import');
    }

    // Create job
    const job = new ImportJobModel({
      organizationId: new mongoose.Types.ObjectId(String(organizationId)),
      createdBy: new mongoose.Types.ObjectId(String(userId)),
      type: entityType,
      customModuleId: customModuleId ? new mongoose.Types.ObjectId(String(customModuleId)) : undefined,
      sourcePlatform,
      status: 'pending',
      totalRecords: data.length,
      processedRecords: 0,
      successCount: 0,
      failureCount: 0,
      skippedCount: 0,
      duplicateCount: 0,
      fieldMapping,
      options: {
        skipDuplicates: options.skipDuplicates ?? true,
        updateExisting: options.updateExisting ?? false,
        duplicateMatchFields: options.duplicateMatchFields,
        defaultValues: options.defaultValues,
        validateOnly: options.validateOnly ?? false,
        contactType: options.contactType,
        dealStage: options.dealStage,
        taskStatus: options.taskStatus,
        leadStatus: options.leadStatus,
        assignToUser: options.assignToUser,
      },
      importErrors: [],
      data,
      originalFileName,
      fileSize,
    });

    await job.save();
    return job;
  }

  /**
   * Validate import data without processing
   */
  async validateImport(jobId: string): Promise<{
    valid: number;
    invalid: number;
    warnings: number;
    issues: ValidationIssue[];
  }> {
    const job = await ImportJobModel.findById(jobId);
    if (!job) {
      throw new Error('Import job not found');
    }

    // Update status to validating
    job.status = 'validating';
    await job.save();

    const issues: ValidationIssue[] = [];
    let valid = 0;
    let invalid = 0;
    let warnings = 0;

    const requiredFields = getRequiredFields(job.type);
    const fieldDefs = getFieldDefinitions(job.type);

    // Get field mapping
    const mapping = job.fieldMapping || new Map();

    // Validate each row
    for (let i = 0; i < job.data.length; i++) {
      const row = job.data[i];
      const rowNum = i + 1; // 1-indexed for user display
      let rowValid = true;
      let rowHasWarnings = false;

      // Transform row using mapping
      const transformedRow = this.transformRow(row, mapping, job.sourcePlatform);

      // Check required fields
      for (const reqField of requiredFields) {
        const value = transformedRow[reqField];
        if (value === undefined || value === null || String(value).trim() === '') {
          // For contacts, need at least name, email, or phone
          if (job.type === 'contacts' || job.type === 'leads') {
            const hasIdentifier =
              transformedRow.firstName ||
              transformedRow.lastName ||
              transformedRow.fullName ||
              transformedRow.email ||
              transformedRow.phone;
            if (!hasIdentifier) {
              issues.push({
                row: rowNum,
                field: reqField,
                issue: 'Missing required contact identifier (name, email, or phone)',
                severity: 'error',
              });
              rowValid = false;
            }
          } else {
            issues.push({
              row: rowNum,
              field: reqField,
              issue: `Missing required field: ${reqField}`,
              severity: 'error',
            });
            rowValid = false;
          }
        }
      }

      // Validate email format
      if (transformedRow.email && !transforms.isValidEmail(transformedRow.email)) {
        issues.push({
          row: rowNum,
          field: 'email',
          issue: 'Invalid email format',
          severity: 'warning',
          value: transformedRow.email,
        });
        rowHasWarnings = true;
      }

      // Validate date fields
      for (const [fieldName, fieldDef] of Object.entries(fieldDefs)) {
        if (fieldDef.type === 'date' && transformedRow[fieldName]) {
          const parsed = transforms.parseDate(transformedRow[fieldName]);
          if (!parsed) {
            issues.push({
              row: rowNum,
              field: fieldName,
              issue: 'Could not parse date',
              severity: 'warning',
              value: transformedRow[fieldName],
            });
            rowHasWarnings = true;
          }
        }
      }

      if (rowValid) {
        valid++;
        if (rowHasWarnings) warnings++;
      } else {
        invalid++;
      }

      // Limit issues to prevent massive results
      if (issues.length >= 500) {
        issues.push({
          row: 0,
          issue: `Validation stopped after 500 issues. ${job.data.length - i - 1} rows not validated.`,
          severity: 'warning',
        });
        break;
      }
    }

    // Update job with validation results
    job.validationResults = { valid, invalid, warnings, issues };
    job.status = 'pending'; // Back to pending after validation
    await job.save();

    return { valid, invalid, warnings, issues };
  }

  /**
   * Get job status
   */
  async getJobStatus(jobId: string): Promise<ImportJobStatusResponse> {
    const job = await ImportJobModel.findById(jobId);
    if (!job) {
      throw new Error('Import job not found');
    }

    return {
      id: job._id.toString(),
      type: job.type,
      status: job.status,
      totalRecords: job.totalRecords,
      processedRecords: job.processedRecords,
      successCount: job.successCount,
      failureCount: job.failureCount,
      skippedCount: job.skippedCount,
      duplicateCount: job.duplicateCount,
      progress: job.totalRecords > 0
        ? Math.round((job.processedRecords / job.totalRecords) * 100)
        : 0,
      errors: job.importErrors.slice(0, 100), // Limit returned errors
      validationResults: job.validationResults,
      startedAt: job.startedAt,
      completedAt: job.completedAt,
      createdAt: job.createdAt,
    };
  }

  /**
   * List import jobs for an organization
   */
  async listJobs(
    organizationId: string,
    options: {
      status?: string;
      type?: ImportEntityType;
      limit?: number;
      offset?: number;
    } = {}
  ): Promise<{ jobs: ImportJobStatusResponse[]; total: number }> {
    const { status, type, limit = 20, offset = 0 } = options;

    const query: Record<string, any> = {
      organizationId: new mongoose.Types.ObjectId(organizationId),
    };

    if (status) {
      query.status = status;
    }
    if (type) {
      query.type = type;
    }

    const [jobs, total] = await Promise.all([
      ImportJobModel.find(query)
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(limit)
        .lean(),
      ImportJobModel.countDocuments(query),
    ]);

    return {
      jobs: jobs.map(job => ({
        id: job._id.toString(),
        type: job.type,
        status: job.status,
        totalRecords: job.totalRecords,
        processedRecords: job.processedRecords,
        successCount: job.successCount,
        failureCount: job.failureCount,
        skippedCount: job.skippedCount,
        duplicateCount: job.duplicateCount,
        progress: job.totalRecords > 0
          ? Math.round((job.processedRecords / job.totalRecords) * 100)
          : 0,
        errors: job.importErrors?.slice(0, 10) || [],
        validationResults: job.validationResults,
        startedAt: job.startedAt,
        completedAt: job.completedAt,
        createdAt: job.createdAt,
      })),
      total,
    };
  }

  /**
   * Cancel a running import job
   */
  async cancelJob(jobId: string): Promise<void> {
    const job = await ImportJobModel.findById(jobId);
    if (!job) {
      throw new Error('Import job not found');
    }

    if (job.status === 'completed' || job.status === 'failed') {
      throw new Error('Cannot cancel a finished job');
    }

    job.status = 'cancelled';
    job.completedAt = new Date();
    await job.save();
  }

  /**
   * Preview transformed data
   */
  previewTransformedData(
    data: Record<string, any>[],
    mapping: Map<string, FieldMappingConfig>,
    sourcePlatform?: SourcePlatform,
    limit: number = 5
  ): TransformPreviewResult[] {
    const results: TransformPreviewResult[] = [];

    for (let i = 0; i < Math.min(data.length, limit); i++) {
      const row = data[i];
      const issues: ValidationIssue[] = [];

      const transformed = this.transformRow(row, mapping, sourcePlatform);

      results.push({
        original: row,
        transformed,
        issues,
      });
    }

    return results;
  }

  /**
   * Transform a single row using field mapping
   */
  transformRow(
    row: Record<string, any>,
    mapping: Map<string, FieldMappingConfig>,
    sourcePlatform?: SourcePlatform
  ): Record<string, any> {
    const result: Record<string, any> = {};

    for (const [sourceField, config] of mapping.entries()) {
      const value = row[sourceField];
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
        case 'split':
          // Handle fullName -> firstName/lastName
          if (config.targetField === 'fullName') {
            const names = transforms.parseFullName(value);
            result.firstName = names.firstName;
            result.lastName = names.lastName;
            continue; // Don't set fullName, we set firstName/lastName instead
          }
          break;
        default:
          transformedValue = transforms.cleanString(String(value));
      }

      result[config.targetField] = transformedValue;
    }

    // Handle fullName if present and firstName/lastName not set
    if (result.fullName && !result.firstName && !result.lastName) {
      const names = transforms.parseFullName(result.fullName);
      result.firstName = names.firstName;
      result.lastName = names.lastName;
      delete result.fullName;
    }

    return result;
  }

  /**
   * Get suggested mappings for headers
   */
  getSuggestedMappings(
    headers: string[],
    entityType: ImportEntityType,
    sourcePlatform?: SourcePlatform
  ): DetectionSummary {
    return suggestFieldMappings(headers, entityType, sourcePlatform);
  }
}

// Export singleton instance
export const importService = new ImportService();
