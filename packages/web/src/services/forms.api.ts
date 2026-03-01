import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del } from './api';
import type { ResponseMeta } from '@standard/shared';

// Types
export type FormFieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'email'
  | 'phone'
  | 'date'
  | 'datetime'
  | 'select'
  | 'multiselect'
  | 'checkbox'
  | 'radio'
  | 'file'
  | 'signature';

export type FormCategory = 'intake' | 'checklist' | 'survey' | 'consent' | 'custom';

export interface FormFieldOption {
  value: string;
  label: string;
}

export interface FormFieldValidation {
  minLength?: number;
  maxLength?: number;
  min?: number;
  max?: number;
  pattern?: string;
  allowedMimeTypes?: string[];
  maxFileSizeBytes?: number;
}

export interface FormFieldConditional {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'exists';
  value?: unknown;
}

export interface FormField {
  key: string;
  label: string;
  type: FormFieldType;
  required: boolean;
  placeholder?: string;
  helpText?: string;
  defaultValue?: unknown;
  options?: FormFieldOption[];
  validation?: FormFieldValidation;
  conditionalOn?: FormFieldConditional;
  sortOrder: number;
}

export interface FormNotificationSettings {
  enabled: boolean;
  notifyOnSubmission: boolean;
  recipientEmails: string[];
  notifyFormOwner: boolean;
  notifyOrgAdmins: boolean;
  includeSubmissionData: boolean;
  customSubject?: string;
  customMessage?: string;
}

export interface FormSchema {
  _id: string;
  organizationId: string;
  name: string;
  description?: string;
  category: FormCategory;
  fields: FormField[];
  allowMultipleSubmissions: boolean;
  requiresAuthentication: boolean;
  submitButtonText: string;
  successMessage: string;
  redirectUrl?: string;
  mapToContactFields?: Record<string, string>;
  createContactOnSubmit: boolean;
  triggerWorkflowTemplateId?: string;
  notificationSettings?: FormNotificationSettings;
  createdBy?: string;
  version: number;
  publishedVersion?: number;
  isPublished: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface FormSubmission {
  _id: string;
  organizationId: string;
  formSchemaId: string;
  formSchemaName?: string;
  data: Record<string, unknown>;
  submittedBy?: string;
  submitterType: 'user' | 'external_user' | 'anonymous';
  contactId?: string;
  contact?: {
    _id: string;
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
    };
  };
  ipAddress?: string;
  userAgent?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  status: 'submitted' | 'processing' | 'completed' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export interface FormStats {
  totalForms: number;
  publishedForms: number;
  totalSubmissions: number;
  submissionsToday: number;
  submissionsThisWeek: number;
  submissionsThisMonth: number;
}

export interface FormSubmissionStats {
  totalSubmissions: number;
  byStatus: Record<string, number>;
  recentCount: number; // submissions in last 7 days
}

// Query keys
export const formsKeys = {
  all: ['forms'] as const,
  schemas: () => [...formsKeys.all, 'schemas'] as const,
  schemaList: (params?: FormSchemaListParams) => [...formsKeys.schemas(), 'list', params] as const,
  schema: (id: string) => [...formsKeys.schemas(), id] as const,
  schemaStats: (id: string) => [...formsKeys.schemas(), id, 'stats'] as const,
  submissions: () => [...formsKeys.all, 'submissions'] as const,
  submissionList: (params?: FormSubmissionListParams) => [...formsKeys.submissions(), 'list', params] as const,
  submission: (id: string) => [...formsKeys.submissions(), id] as const,
  contactSubmissions: (contactId: string) => [...formsKeys.submissions(), 'contact', contactId] as const,
  stats: () => [...formsKeys.all, 'stats'] as const,
};

// API params
export interface FormSchemaListParams {
  category?: FormCategory;
  publishedOnly?: boolean;
  includeSubmissionCounts?: boolean;
}

export interface FormSchemaWithSubmissionCount extends FormSchema {
  submissionCount: number;
}

export interface FormSubmissionListParams {
  formSchemaId?: string;
  contactId?: string;
  status?: string;
  page?: number;
  limit?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface CreateFormSchemaInput {
  name: string;
  description?: string;
  category: FormCategory;
  fields: Omit<FormField, 'sortOrder'>[];
  allowMultipleSubmissions?: boolean;
  requiresAuthentication?: boolean;
  submitButtonText?: string;
  successMessage?: string;
  redirectUrl?: string;
  mapToContactFields?: Record<string, string>;
  createContactOnSubmit?: boolean;
  triggerWorkflowTemplateId?: string;
  notificationSettings?: Partial<FormNotificationSettings>;
}

export interface UpdateFormSchemaInput extends Partial<CreateFormSchemaInput> {}

export interface SubmissionListResponse {
  submissions: FormSubmission[];
  meta: ResponseMeta;
}

// Hooks - Form Schemas
export function useFormSchemas(params: FormSchemaListParams = {}) {
  const queryParams: Record<string, string> = {};
  if (params.category) queryParams.category = params.category;
  if (params.publishedOnly) queryParams.publishedOnly = 'true';
  if (params.includeSubmissionCounts) queryParams.includeSubmissionCounts = 'true';

  return useQuery({
    queryKey: formsKeys.schemaList(params),
    queryFn: () => get<FormSchema[]>('/forms/schemas', queryParams),
  });
}

export function useFormSchemasWithCounts(params: Omit<FormSchemaListParams, 'includeSubmissionCounts'> = {}) {
  const queryParams: Record<string, string> = { includeSubmissionCounts: 'true' };
  if (params.category) queryParams.category = params.category;
  if (params.publishedOnly) queryParams.publishedOnly = 'true';

  return useQuery({
    queryKey: formsKeys.schemaList({ ...params, includeSubmissionCounts: true }),
    queryFn: () => get<FormSchemaWithSubmissionCount[]>('/forms/schemas', queryParams),
  });
}

export function useFormSchema(id: string) {
  // Don't fetch if id is empty, "new", or "undefined"
  const isValidId = !!id && id !== 'new' && id !== 'undefined';
  return useQuery({
    queryKey: formsKeys.schema(id),
    queryFn: () => get<FormSchema>(`/forms/schemas/${id}`),
    enabled: isValidId,
  });
}

export function useFormSchemaStats(id: string) {
  // Don't fetch if id is empty, "new", or "undefined"
  const isValidId = !!id && id !== 'new' && id !== 'undefined';
  return useQuery({
    queryKey: formsKeys.schemaStats(id),
    queryFn: () => get<FormSubmissionStats>(`/forms/schemas/${id}/stats`),
    enabled: isValidId,
  });
}

export function useCreateFormSchema() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateFormSchemaInput) => {
      // Add sortOrder to fields
      const fields = data.fields.map((f, index) => ({
        ...f,
        sortOrder: index,
      }));
      return post<FormSchema>('/forms/schemas', { ...data, fields });
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: formsKeys.schemas() });
    },
  });
}

export function useUpdateFormSchema() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: UpdateFormSchemaInput & { id: string }) => {
      // Add sortOrder to fields if provided
      const fields = data.fields?.map((f, index) => ({
        ...f,
        sortOrder: index,
      }));
      return patch<FormSchema>(`/forms/schemas/${id}`, { ...data, fields });
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: formsKeys.schemas() });
      queryClient.setQueryData(formsKeys.schema(data._id), data);
    },
  });
}

export function usePublishFormSchema() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => post<FormSchema>(`/forms/schemas/${id}/publish`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: formsKeys.schemas() });
      queryClient.setQueryData(formsKeys.schema(data._id), data);
    },
  });
}

export function useUnpublishFormSchema() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => post<FormSchema>(`/forms/schemas/${id}/unpublish`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: formsKeys.schemas() });
      queryClient.setQueryData(formsKeys.schema(data._id), data);
    },
  });
}

export function useDeleteFormSchema() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/forms/schemas/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: formsKeys.schemas() });
    },
  });
}

// Hooks - Form Submissions
export function useFormSubmissions(params: FormSubmissionListParams = {}) {
  // Don't fetch if formSchemaId is invalid
  const isValidId = !!params.formSchemaId && params.formSchemaId !== 'new' && params.formSchemaId !== 'undefined';
  return useQuery({
    queryKey: formsKeys.submissionList(params),
    queryFn: () => get<SubmissionListResponse>('/forms/submissions', params as Record<string, string>),
    enabled: isValidId,
  });
}

export function useFormSubmission(id: string) {
  return useQuery({
    queryKey: formsKeys.submission(id),
    queryFn: () => get<FormSubmission>(`/forms/submissions/${id}`),
    enabled: !!id,
  });
}

export function useContactFormSubmissions(contactId: string) {
  return useQuery({
    queryKey: formsKeys.contactSubmissions(contactId),
    queryFn: () => get<FormSubmission[]>(`/forms/contacts/${contactId}/submissions`),
    enabled: !!contactId,
  });
}

// Hooks - Stats
export function useFormStats() {
  return useQuery({
    queryKey: formsKeys.stats(),
    queryFn: () => get<FormStats>('/forms/stats'),
  });
}
