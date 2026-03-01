import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, put, patch, del } from './api';
import type { WorkflowTemplate, WorkflowInstance, WorkflowInstanceStatus, PaginationParams, ResponseMeta } from '@standard/shared';

// Query keys
export const workflowKeys = {
  all: ['workflows'] as const,
  templates: () => [...workflowKeys.all, 'templates'] as const,
  templateList: (params: WorkflowTemplateListParams) => [...workflowKeys.templates(), 'list', params] as const,
  template: (id: string) => [...workflowKeys.templates(), id] as const,
  instances: () => [...workflowKeys.all, 'instances'] as const,
  instanceList: (params: WorkflowInstanceListParams) => [...workflowKeys.instances(), 'list', params] as const,
  instance: (id: string) => [...workflowKeys.instances(), id] as const,
};

// Types
export interface WorkflowTemplateListParams extends PaginationParams {
  search?: string;
  isActive?: boolean;
}

export interface WorkflowTemplateListResponse {
  templates: WorkflowTemplate[];
  meta: ResponseMeta;
}

export interface WorkflowInstanceListParams extends PaginationParams {
  templateId?: string;
  status?: WorkflowInstanceStatus | WorkflowInstanceStatus[];
  subjectType?: string;
  subjectId?: string;
}

export interface WorkflowInstanceListResponse {
  instances: WorkflowInstance[];
  meta: ResponseMeta;
}

export interface CreateWorkflowTemplateInput {
  name: string;
  description?: string;
  trigger: {
    type: string;
    config: Record<string, unknown>;
  };
  allowedSubjectTypes: string[];
  steps: Array<{
    id: string;
    name: string;
    type: string;
    config: Record<string, unknown>;
    order: number;
  }>;
}

export interface UpdateWorkflowTemplateInput extends Partial<CreateWorkflowTemplateInput> {
  _id: string;
}

// Template Hooks
export function useWorkflowTemplates(params: WorkflowTemplateListParams = {}) {
  return useQuery({
    queryKey: workflowKeys.templateList(params),
    queryFn: () => get<WorkflowTemplateListResponse>('/workflows/templates', params),
  });
}

export function useWorkflowTemplate(id: string) {
  return useQuery({
    queryKey: workflowKeys.template(id),
    queryFn: () => get<WorkflowTemplate>(`/workflows/templates/${id}`),
    enabled: !!id,
  });
}

export function useCreateWorkflowTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateWorkflowTemplateInput) => post<WorkflowTemplate>('/workflows/templates', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.templates() });
    },
  });
}

export function useUpdateWorkflowTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateWorkflowTemplateInput) => patch<WorkflowTemplate>(`/workflows/templates/${_id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.templates() });
      queryClient.setQueryData(workflowKeys.template(data._id), data);
    },
  });
}

export function useActivateWorkflowTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => patch<WorkflowTemplate>(`/workflows/templates/${id}/activate`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.templates() });
      queryClient.setQueryData(workflowKeys.template(data._id), data);
    },
  });
}

export function useArchiveWorkflowTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => patch<WorkflowTemplate>(`/workflows/templates/${id}/archive`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.templates() });
      queryClient.setQueryData(workflowKeys.template(data._id), data);
    },
  });
}

export function useDuplicateWorkflowTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => post<WorkflowTemplate>(`/workflows/templates/${id}/duplicate`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.templates() });
    },
  });
}

export function useDeleteWorkflowTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/workflows/templates/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.templates() });
    },
  });
}

// Instance Hooks
export function useWorkflowInstances(params: WorkflowInstanceListParams = {}) {
  return useQuery({
    queryKey: workflowKeys.instanceList(params),
    queryFn: () => get<WorkflowInstanceListResponse>('/workflows/instances', params),
  });
}

export function useWorkflowInstance(id: string) {
  return useQuery({
    queryKey: workflowKeys.instance(id),
    queryFn: () => get<WorkflowInstance>(`/workflows/instances/${id}`),
    enabled: !!id,
  });
}

export function useStartWorkflow() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ templateId, subjectType, subjectId }: { templateId: string; subjectType: string; subjectId: string }) =>
      post<WorkflowInstance>('/workflows/instances', { templateId, subjectType, subjectId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.instances() });
    },
  });
}

export function useCompleteWorkflowStep() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ instanceId, stepId, result }: { instanceId: string; stepId: string; result?: Record<string, unknown> }) =>
      post<WorkflowInstance>(`/workflows/instances/${instanceId}/steps/${stepId}/complete`, { result }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.instances() });
      queryClient.setQueryData(workflowKeys.instance(data._id), data);
    },
  });
}

export function useCancelWorkflow() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ instanceId, reason }: { instanceId: string; reason?: string }) =>
      post<WorkflowInstance>(`/workflows/instances/${instanceId}/cancel`, { reason }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: workflowKeys.instances() });
      queryClient.setQueryData(workflowKeys.instance(data._id), data);
    },
  });
}
