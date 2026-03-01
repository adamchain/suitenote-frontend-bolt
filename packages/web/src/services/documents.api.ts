import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, put, del } from './api';
import api from './api';
import type { Document, DocumentTypeConfig, DocumentVisibility, PaginationParams, ResponseMeta } from '@standard/shared';

// Query keys
export const documentKeys = {
  all: ['documents'] as const,
  lists: () => [...documentKeys.all, 'list'] as const,
  list: (params: DocumentListParams) => [...documentKeys.lists(), params] as const,
  details: () => [...documentKeys.all, 'detail'] as const,
  detail: (id: string) => [...documentKeys.details(), id] as const,
  types: () => [...documentKeys.all, 'types'] as const,
};

// Types
export interface DocumentListParams extends PaginationParams {
  search?: string;
  documentTypeId?: string;
  contactId?: string;
  workflowInstanceId?: string;
  visibility?: DocumentVisibility;
}

export interface DocumentListResponse {
  documents: Document[];
  meta: ResponseMeta;
}

export interface UploadDocumentInput {
  file: File;
  documentTypeId: string;
  name?: string;
  description?: string;
  contactId?: string;
  workflowInstanceId?: string;
  visibility?: DocumentVisibility;
  tags?: string[];
}

export interface UpdateDocumentInput {
  _id: string;
  name?: string;
  description?: string;
  visibility?: DocumentVisibility;
  tags?: string[];
}

// Hooks
export function useDocuments(params: DocumentListParams = {}) {
  return useQuery({
    queryKey: documentKeys.list(params),
    queryFn: () => get<DocumentListResponse>('/documents', params),
  });
}

export function useDocument(id: string) {
  return useQuery({
    queryKey: documentKeys.detail(id),
    queryFn: () => get<Document>(`/documents/${id}`),
    enabled: !!id,
  });
}

export function useDocumentTypes() {
  return useQuery({
    queryKey: documentKeys.types(),
    queryFn: () => get<DocumentTypeConfig[]>('/documents/types'),
  });
}

export interface CreateDocumentTypeInput {
  name: string;
  label: string;
  description?: string;
  defaultVisibility?: 'internal' | 'portal_visible';
}

export function useCreateDocumentType() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateDocumentTypeInput) =>
      post<DocumentTypeConfig>('/documents/types', {
        ...data,
        defaultVisibility: data.defaultVisibility || 'internal',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: documentKeys.types() });
    },
  });
}

export function useUploadDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: UploadDocumentInput) => {
      const formData = new FormData();
      formData.append('file', data.file);
      formData.append('documentTypeId', data.documentTypeId);
      if (data.name) formData.append('name', data.name);
      if (data.description) formData.append('description', data.description);
      if (data.contactId) formData.append('contactId', data.contactId);
      if (data.workflowInstanceId) formData.append('workflowInstanceId', data.workflowInstanceId);
      if (data.visibility) formData.append('visibility', data.visibility);
      if (data.tags) formData.append('tags', JSON.stringify(data.tags));

      const response = await api.post<{ success: boolean; data: Document }>('/documents/upload', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });

      if (!response.data.success) {
        throw new Error('Upload failed');
      }

      return response.data.data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: documentKeys.lists() });
    },
  });
}

export function useUpdateDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateDocumentInput) => put<Document>(`/documents/${_id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: documentKeys.lists() });
      queryClient.setQueryData(documentKeys.detail(data._id), data);
    },
  });
}

export function useDeleteDocument() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/documents/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: documentKeys.lists() });
    },
  });
}

export function useDocumentDownloadUrl(id: string) {
  return useQuery({
    queryKey: [...documentKeys.detail(id), 'download-url'],
    queryFn: () => get<{ url: string }>(`/documents/${id}/download-url`),
    enabled: !!id,
  });
}
