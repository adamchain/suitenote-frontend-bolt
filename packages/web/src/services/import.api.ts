/**
 * Import API hooks
 */

import { useMutation, useQuery } from '@tanstack/react-query';
import api from './api';

// Types
export type ImportEntityType =
  | 'contacts'
  | 'leads'
  | 'deals'
  | 'tasks'
  | 'services'
  | 'assets';

export type SourcePlatform =
  | 'salesforce'
  | 'monday'
  | 'hubspot'
  | 'zoho'
  | 'pipedrive'
  | 'asana'
  | 'notion'
  | 'quickbooks'
  | 'csv'
  | 'excel'
  | 'other';

export interface FieldMappingConfig {
  sourceField: string;
  targetField: string;
  transform?: 'none' | 'date' | 'currency' | 'phone' | 'split' | 'merge' | 'lookup' | 'boolean' | 'email';
  transformConfig?: Record<string, any>;
}

export interface MappingSuggestion {
  sourceField: string;
  targetField: string;
  confidence: 'high' | 'medium' | 'low';
  reason: string;
  transform?: FieldMappingConfig['transform'];
}

export interface DetectionSummary {
  totalColumns: number;
  mappedColumns: number;
  unmappedColumns: number;
  suggestions: MappingSuggestion[];
  unmappedHeaders: string[];
  requiredFieldsMissing: string[];
  warnings: string[];
}

export interface FileUploadResult {
  filename: string;
  fileSize: number;
  headers: string[];
  sampleRows: Record<string, any>[];
  totalRows: number;
  format: string;
  suggestions: DetectionSummary;
}

export interface ImportJobStatus {
  id: string;
  type: ImportEntityType;
  status: 'pending' | 'validating' | 'processing' | 'completed' | 'failed' | 'cancelled';
  totalRecords: number;
  processedRecords: number;
  successCount: number;
  failureCount: number;
  skippedCount: number;
  duplicateCount: number;
  progress: number;
  errors: Array<{ row: number; message: string; field?: string; value?: any }>;
  validationResults?: {
    valid: number;
    invalid: number;
    warnings: number;
    issues: Array<{
      row: number;
      field?: string;
      issue: string;
      severity: 'error' | 'warning' | 'info';
      value?: any;
    }>;
  };
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

export interface ImportOptions {
  skipDuplicates?: boolean;
  updateExisting?: boolean;
  duplicateMatchFields?: string[];
  defaultValues?: Record<string, any>;
  validateOnly?: boolean;
  contactType?: string;
  dealStage?: string;
  taskStatus?: string;
  leadStatus?: string;
  assignToUser?: string;
}

export interface CreateImportJobInput {
  entityType: ImportEntityType;
  data: Record<string, any>[];
  mapping?: Record<string, FieldMappingConfig>;
  options?: ImportOptions;
  sourcePlatform?: SourcePlatform;
  originalFileName?: string;
  fileSize?: number;
}

export interface Platform {
  id: SourcePlatform;
  name: string;
  icon: string;
}

export interface EntityTypeInfo {
  id: ImportEntityType;
  name: string;
  icon: string;
}

export interface FieldDefinition {
  label: string;
  required?: boolean;
  type?: string;
  aliases: string[];
  description?: string;
}

// API functions
async function getPlatforms(): Promise<{ platforms: Platform[] }> {
  const response = await api.get('/import/platforms');
  return response.data;
}

async function getEntityTypes(): Promise<{ entityTypes: EntityTypeInfo[] }> {
  const response = await api.get('/import/entity-types');
  return response.data;
}

async function getFieldDefinitions(
  entityType: ImportEntityType
): Promise<{ fields: Record<string, FieldDefinition>; requiredFields: string[] }> {
  const response = await api.get(`/import/fields/${entityType}`);
  return response.data;
}

async function uploadFile(
  file: File,
  entityType: ImportEntityType,
  sourcePlatform?: SourcePlatform
): Promise<FileUploadResult> {
  const formData = new FormData();
  formData.append('file', file);
  formData.append('entityType', entityType);
  if (sourcePlatform) {
    formData.append('sourcePlatform', sourcePlatform);
  }

  const response = await api.post('/import/upload', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
  return response.data;
}

async function suggestMapping(
  headers: string[],
  entityType: ImportEntityType,
  sourcePlatform?: SourcePlatform
): Promise<DetectionSummary> {
  const response = await api.post('/import/suggest-mapping', {
    headers,
    entityType,
    sourcePlatform,
  });
  return response.data;
}

async function previewTransform(
  data: Record<string, any>[],
  mapping: Record<string, FieldMappingConfig>,
  sourcePlatform?: SourcePlatform,
  limit?: number
): Promise<{
  preview: Array<{
    original: Record<string, any>;
    transformed: Record<string, any>;
    issues: Array<{ row: number; issue: string; severity: string }>;
  }>;
}> {
  const response = await api.post('/import/preview-transform', {
    data,
    mapping,
    sourcePlatform,
    limit,
  });
  return response.data;
}

async function createImportJob(input: CreateImportJobInput): Promise<{
  id: string;
  status: string;
  totalRecords: number;
  message: string;
}> {
  const response = await api.post('/import', input);
  return response.data;
}

async function validateImport(jobId: string): Promise<{
  valid: number;
  invalid: number;
  warnings: number;
  issues: Array<{
    row: number;
    field?: string;
    issue: string;
    severity: 'error' | 'warning' | 'info';
    value?: any;
  }>;
}> {
  const response = await api.post(`/import/validate/${jobId}`);
  return response.data;
}

async function getImportJobStatus(jobId: string): Promise<ImportJobStatus> {
  const response = await api.get(`/import/${jobId}`);
  return response.data;
}

async function listImportJobs(params?: {
  status?: string;
  type?: ImportEntityType;
  limit?: number;
  offset?: number;
}): Promise<{ jobs: ImportJobStatus[]; total: number }> {
  const response = await api.get('/import', { params });
  return response.data;
}

async function cancelImportJob(jobId: string): Promise<{ message: string }> {
  const response = await api.delete(`/import/${jobId}`);
  return response.data;
}

// Hooks
export function usePlatforms() {
  return useQuery({
    queryKey: ['import', 'platforms'],
    queryFn: getPlatforms,
    staleTime: Infinity,
  });
}

export function useEntityTypes() {
  return useQuery({
    queryKey: ['import', 'entity-types'],
    queryFn: getEntityTypes,
    staleTime: Infinity,
  });
}

export function useFieldDefinitions(entityType: ImportEntityType) {
  return useQuery({
    queryKey: ['import', 'fields', entityType],
    queryFn: () => getFieldDefinitions(entityType),
    staleTime: Infinity,
    enabled: !!entityType,
  });
}

export function useUploadFile() {
  return useMutation({
    mutationFn: ({
      file,
      entityType,
      sourcePlatform,
    }: {
      file: File;
      entityType: ImportEntityType;
      sourcePlatform?: SourcePlatform;
    }) => uploadFile(file, entityType, sourcePlatform),
  });
}

export function useSuggestMapping() {
  return useMutation({
    mutationFn: ({
      headers,
      entityType,
      sourcePlatform,
    }: {
      headers: string[];
      entityType: ImportEntityType;
      sourcePlatform?: SourcePlatform;
    }) => suggestMapping(headers, entityType, sourcePlatform),
  });
}

export function usePreviewTransform() {
  return useMutation({
    mutationFn: ({
      data,
      mapping,
      sourcePlatform,
      limit,
    }: {
      data: Record<string, any>[];
      mapping: Record<string, FieldMappingConfig>;
      sourcePlatform?: SourcePlatform;
      limit?: number;
    }) => previewTransform(data, mapping, sourcePlatform, limit),
  });
}

export function useCreateImportJob() {
  return useMutation({
    mutationFn: createImportJob,
  });
}

export function useValidateImport() {
  return useMutation({
    mutationFn: validateImport,
  });
}

export function useImportJobStatus(jobId: string | null) {
  return useQuery({
    queryKey: ['import', 'job', jobId],
    queryFn: () => getImportJobStatus(jobId!),
    enabled: !!jobId,
    refetchInterval: (query) => {
      const data = query.state.data;
      // Poll while pending or processing
      if (data?.status === 'pending' || data?.status === 'processing' || data?.status === 'validating') {
        return 2000;
      }
      return false;
    },
  });
}

export function useImportJobs(params?: {
  status?: string;
  type?: ImportEntityType;
  limit?: number;
  offset?: number;
}) {
  return useQuery({
    queryKey: ['import', 'jobs', params],
    queryFn: () => listImportJobs(params),
  });
}

export function useCancelImportJob() {
  return useMutation({
    mutationFn: cancelImportJob,
  });
}
