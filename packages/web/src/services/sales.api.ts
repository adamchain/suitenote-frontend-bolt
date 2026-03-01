import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del } from './api';
import type { PaginationParams, ResponseMeta } from '@standard/shared';

// Query keys
export const salesKeys = {
  all: ['sales'] as const,
  stages: () => [...salesKeys.all, 'stages'] as const,
  leads: () => [...salesKeys.all, 'leads'] as const,
  leadsList: (params: LeadListParams) => [...salesKeys.leads(), 'list', params] as const,
  lead: (id: string) => [...salesKeys.leads(), id] as const,
  leadNotes: (leadId: string) => [...salesKeys.leads(), leadId, 'notes'] as const,
  stats: () => [...salesKeys.all, 'stats'] as const,
  leadsByStage: () => [...salesKeys.stats(), 'leads-by-stage'] as const,
  leadsBySource: () => [...salesKeys.stats(), 'leads-by-source'] as const,
  conversions: (params?: ConversionStatsParams) => [...salesKeys.stats(), 'conversions', params] as const,
  forms: () => [...salesKeys.all, 'forms'] as const,
  form: (id: string) => [...salesKeys.forms(), id] as const,
  submissions: () => [...salesKeys.all, 'submissions'] as const,
  submissionsList: (params: SubmissionListParams) => [...salesKeys.submissions(), 'list', params] as const,
};

// Types
export interface PipelineStage {
  _id: string;
  organizationId: string;
  name: string;
  order: number;
  isActive: boolean;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export type DealValueBillingType = 'monthly' | 'annual' | 'one_time' | 'custom';

export interface DealValueOption {
  _id: string;
  organizationId: string;
  name: string;
  value: number;
  billingType: DealValueBillingType;
  isActive: boolean;
  order: number;
  description?: string;
  createdAt: string;
  updatedAt: string;
}

export interface Lead {
  _id: string;
  organizationId: string;
  stageId: string;
  source?: string;
  sourceDetails?: string;
  attributes: {
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    company?: string;
    [key: string]: unknown;
  };
  assignedTo?: string;
  qualificationScore?: number;
  dealValueOptionId?: string;
  dealValue?: number;
  projectedUsers?: number;
  convertedToContactId?: string;
  convertedAt?: string;
  lostReason?: string;
  lostAt?: string;
  createdAt: string;
  updatedAt: string;
  // Counts for display badges
  notesCount?: number;
  tasksCount?: number;
}

export interface LeadListParams extends PaginationParams {
  stageId?: string;
  assignedTo?: string;
  source?: string;
  search?: string;
  includeConverted?: boolean;
  includeLost?: boolean;
}

export interface LeadListResponse {
  leads: Lead[];
  meta: ResponseMeta;
}

export interface CreateLeadInput {
  stageId: string;
  source?: string;
  sourceDetails?: string;
  attributes: {
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    company?: string;
    [key: string]: unknown;
  };
  assignedTo?: string;
  dealValueOptionId?: string;
  dealValue?: number;
  dealValueFrequency?: 'monthly' | 'annual' | 'one_time';
  isCustomDealValue?: boolean;
}

export interface UpdateLeadInput {
  stageId?: string;
  attributes?: Record<string, unknown>;
  assignedTo?: string;
  qualificationScore?: number;
  dealValue?: number;
  dealValueFrequency?: 'monthly' | 'annual' | 'one_time';
  isCustomDealValue?: boolean;
  projectedUsers?: number;
}

export interface IntakeForm {
  _id: string;
  organizationId: string;
  name: string;
  description?: string;
  fields: Array<{
    key: string;
    label: string;
    type: string;
    required: boolean;
    options?: Array<{ value: string; label: string }>;
  }>;
  isActive: boolean;
  defaultStageId?: string;
  defaultAssignedTo?: string;
  notifyUsers?: string[];
  successMessage?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IntakeSubmission {
  _id: string;
  organizationId: string;
  formId: string;
  data: Record<string, unknown>;
  status: 'pending' | 'processed' | 'rejected';
  processedAt?: string;
  processedBy?: string;
  leadId?: string;
  rejectedReason?: string;
  createdAt: string;
}

export interface SubmissionListParams extends PaginationParams {
  formId?: string;
  status?: 'pending' | 'processed' | 'rejected';
}

export interface SubmissionListResponse {
  submissions: IntakeSubmission[];
  meta: ResponseMeta;
}

export interface ConversionStatsParams {
  startDate?: string;
  endDate?: string;
}

export interface ConversionStats {
  total: number;
  converted: number;
  lost: number;
  active: number;
  conversionRate: number;
  averageTimeToConversion?: number;
}

// ============ Pipeline Stages ============

export function usePipelineStages() {
  return useQuery({
    queryKey: salesKeys.stages(),
    queryFn: () => get<PipelineStage[]>('/sales/stages'),
  });
}

export function useCreateStage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { name: string; order: number }) =>
      post<PipelineStage>('/sales/stages', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salesKeys.stages() });
    },
  });
}

export function useUpdateStage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: { id: string; name?: string; order?: number; isActive?: boolean }) =>
      patch<PipelineStage>(`/sales/stages/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salesKeys.stages() });
    },
  });
}

export function useDeleteStage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/sales/stages/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salesKeys.stages() });
    },
  });
}

export function useSeedPresetStages() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => post<{ created: string[]; skipped: string[] }>('/sales/stages/seed', {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salesKeys.stages() });
    },
  });
}

// ============ Leads ============

export function useLeads(params: LeadListParams = {}) {
  return useQuery({
    queryKey: salesKeys.leadsList(params),
    queryFn: () => get<LeadListResponse>('/sales/leads', params),
  });
}

export function useLead(id: string) {
  return useQuery({
    queryKey: salesKeys.lead(id),
    queryFn: () => get<Lead>(`/sales/leads/${id}`),
    enabled: !!id,
  });
}

export function useCreateLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateLeadInput) => post<Lead>('/sales/leads', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salesKeys.leads() });
      queryClient.invalidateQueries({ queryKey: salesKeys.stats() });
    },
  });
}

export function useUpdateLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: UpdateLeadInput & { id: string }) =>
      patch<Lead>(`/sales/leads/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salesKeys.leads() });
      queryClient.setQueryData(salesKeys.lead(data._id), data);
    },
  });
}

export function useMoveLeadToStage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, stageId }: { id: string; stageId: string }) =>
      patch<Lead>(`/sales/leads/${id}/stage`, { stageId }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salesKeys.leads() });
      queryClient.invalidateQueries({ queryKey: salesKeys.stats() });
      queryClient.setQueryData(salesKeys.lead(data._id), data);
    },
  });
}

export interface ConvertLeadInput {
  id: string;
  contactType: string;
  createDeal?: {
    name: string;
    dealType: string;
    requestedAmount: number;
  };
}

export function useConvertLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, contactType, createDeal }: ConvertLeadInput) =>
      post<{ lead: Lead; contactId: string; dealId?: string }>(`/sales/leads/${id}/convert`, { contactType, createDeal }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salesKeys.leads() });
      queryClient.invalidateQueries({ queryKey: salesKeys.stats() });
      // Also invalidate deals if a deal was created
      queryClient.invalidateQueries({ queryKey: ['deals'] });
    },
  });
}

export function useMarkLeadLost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      post<Lead>(`/sales/leads/${id}/lost`, { reason }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salesKeys.leads() });
      queryClient.invalidateQueries({ queryKey: salesKeys.stats() });
      queryClient.setQueryData(salesKeys.lead(data._id), data);
    },
  });
}

export function useDeleteLead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/sales/leads/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salesKeys.leads() });
      queryClient.invalidateQueries({ queryKey: salesKeys.stats() });
    },
  });
}

// ============ Stats ============

export function useLeadsByStage() {
  return useQuery({
    queryKey: salesKeys.leadsByStage(),
    queryFn: () => get<Record<string, number>>('/sales/stats/leads-by-stage'),
  });
}

export function useLeadsBySource() {
  return useQuery({
    queryKey: salesKeys.leadsBySource(),
    queryFn: () => get<Record<string, number>>('/sales/stats/leads-by-source'),
  });
}

export interface PipelineValueStats {
  totalValue: number;
  valueByStage: Record<string, number>;
  countByStage: Record<string, number>;
  averageDealValue: number;
  leadsWithValue: number;
  leadsWithoutValue: number;
}

export function usePipelineValueStats() {
  return useQuery({
    queryKey: [...salesKeys.stats(), 'pipeline-value'],
    queryFn: () => get<PipelineValueStats>('/sales/stats/pipeline-value'),
  });
}

export function useConversionStats(params?: ConversionStatsParams) {
  return useQuery({
    queryKey: salesKeys.conversions(params),
    queryFn: () => get<ConversionStats>('/sales/stats/conversions', params),
  });
}

// ============ Intake Forms ============

export function useIntakeForms(activeOnly?: boolean) {
  return useQuery({
    queryKey: [...salesKeys.forms(), { activeOnly }],
    queryFn: () => get<IntakeForm[]>('/sales/forms', activeOnly ? { activeOnly } : undefined),
  });
}

export function useIntakeForm(id: string) {
  return useQuery({
    queryKey: salesKeys.form(id),
    queryFn: () => get<IntakeForm>(`/sales/forms/${id}`),
    enabled: !!id,
  });
}

export function useCreateIntakeForm() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: Omit<IntakeForm, '_id' | 'organizationId' | 'createdAt' | 'updatedAt'>) =>
      post<IntakeForm>('/sales/forms', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salesKeys.forms() });
    },
  });
}

export function useUpdateIntakeForm() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Partial<IntakeForm>) =>
      patch<IntakeForm>(`/sales/forms/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: salesKeys.forms() });
      queryClient.setQueryData(salesKeys.form(data._id), data);
    },
  });
}

export function useDeleteIntakeForm() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/sales/forms/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salesKeys.forms() });
    },
  });
}

// ============ Intake Submissions ============

export function useIntakeSubmissions(params: SubmissionListParams = {}) {
  return useQuery({
    queryKey: salesKeys.submissionsList(params),
    queryFn: () => get<SubmissionListResponse>('/sales/submissions', params),
  });
}

export function useProcessSubmission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, stageId, assignedTo }: { id: string; stageId: string; assignedTo?: string }) =>
      post<IntakeSubmission>(`/sales/submissions/${id}/process`, { stageId, assignedTo }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salesKeys.submissions() });
      queryClient.invalidateQueries({ queryKey: salesKeys.leads() });
    },
  });
}

export function useRejectSubmission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      post<IntakeSubmission>(`/sales/submissions/${id}/reject`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: salesKeys.submissions() });
    },
  });
}

// ============ Lead Notes ============

export interface LeadNote {
  _id: string;
  organizationId: string;
  leadId: string;
  authorId: string;
  content: string;
  isStarred?: boolean;
  isCompleted?: boolean;
  author?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  createdAt: string;
  updatedAt: string;
}

export function useLeadNotes(leadId: string) {
  return useQuery({
    queryKey: salesKeys.leadNotes(leadId),
    queryFn: () => get<LeadNote[]>(`/sales/leads/${leadId}/notes`),
    enabled: !!leadId,
  });
}

export function useAddLeadNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ leadId, content }: { leadId: string; content: string }) =>
      post<LeadNote>(`/sales/leads/${leadId}/notes`, { content }),
    onSuccess: (_, { leadId }) => {
      queryClient.invalidateQueries({ queryKey: salesKeys.leadNotes(leadId) });
    },
  });
}

export function useUpdateLeadNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      leadId,
      noteId,
      ...updates
    }: {
      leadId: string;
      noteId: string;
      content?: string;
      isStarred?: boolean;
      isCompleted?: boolean;
    }) => patch<LeadNote>(`/sales/leads/${leadId}/notes/${noteId}`, updates),
    onSuccess: (_, { leadId }) => {
      queryClient.invalidateQueries({ queryKey: salesKeys.leadNotes(leadId) });
    },
  });
}

export function useDeleteLeadNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ leadId, noteId }: { leadId: string; noteId: string }) =>
      del<void>(`/sales/leads/${leadId}/notes/${noteId}`),
    onSuccess: (_, { leadId }) => {
      queryClient.invalidateQueries({ queryKey: salesKeys.leadNotes(leadId) });
    },
  });
}

// ============ Deal Value Options ============

export interface CreateDealValueOptionInput {
  name: string;
  value: number;
  billingType: DealValueBillingType;
  description?: string;
  order?: number;
}

export interface UpdateDealValueOptionInput {
  name?: string;
  value?: number;
  billingType?: DealValueBillingType;
  description?: string;
  isActive?: boolean;
  order?: number;
}

export function useDealValueOptions(activeOnly = true) {
  return useQuery({
    queryKey: [...salesKeys.all, 'value-options', { activeOnly }],
    queryFn: () => get<DealValueOption[]>('/sales/value-options', { activeOnly }),
  });
}

export function useDealValueOption(id: string) {
  return useQuery({
    queryKey: [...salesKeys.all, 'value-options', id],
    queryFn: () => get<DealValueOption>(`/sales/value-options/${id}`),
    enabled: !!id,
  });
}

export function useCreateDealValueOption() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateDealValueOptionInput) =>
      post<DealValueOption>('/sales/value-options', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...salesKeys.all, 'value-options'] });
    },
  });
}

export function useUpdateDealValueOption() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: UpdateDealValueOptionInput & { id: string }) =>
      patch<DealValueOption>(`/sales/value-options/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: [...salesKeys.all, 'value-options'] });
      queryClient.setQueryData([...salesKeys.all, 'value-options', data._id], data);
    },
  });
}

export function useDeleteDealValueOption() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/sales/value-options/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...salesKeys.all, 'value-options'] });
    },
  });
}
