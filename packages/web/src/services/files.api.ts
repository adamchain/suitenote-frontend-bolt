import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, put, patch, del } from './api';
import api from './api';
import type {
  File,
  FileTypeConfig,
  FileVisibility,
  ESignatureStatus,
  PaginationParams,
  ResponseMeta,
  DocuSealTemplate,
  DocuSealSubmission,
  Folder,
} from '@standard/shared';

// Query keys
export const fileKeys = {
  all: ['files'] as const,
  lists: () => [...fileKeys.all, 'list'] as const,
  list: (params: FileListParams) => [...fileKeys.lists(), params] as const,
  details: () => [...fileKeys.all, 'detail'] as const,
  detail: (id: string) => [...fileKeys.details(), id] as const,
  types: () => [...fileKeys.all, 'types'] as const,
  pendingSignatures: () => [...fileKeys.all, 'pending-signatures'] as const,
  signatureStats: () => [...fileKeys.all, 'signature-stats'] as const,
  byTask: (taskId: string) => [...fileKeys.all, 'task', taskId] as const,
};

export const folderKeys = {
  all: ['folders'] as const,
  lists: () => [...folderKeys.all, 'list'] as const,
  list: (parentId?: string | null) => [...folderKeys.lists(), parentId] as const,
  details: () => [...folderKeys.all, 'detail'] as const,
  detail: (id: string) => [...folderKeys.details(), id] as const,
  breadcrumb: (id: string) => [...folderKeys.detail(id), 'breadcrumb'] as const,
};

export const docusealKeys = {
  all: ['docuseal'] as const,
  templates: () => [...docusealKeys.all, 'templates'] as const,
  template: (id: string) => [...docusealKeys.templates(), id] as const,
  submissions: () => [...docusealKeys.all, 'submissions'] as const,
  submission: (id: string) => [...docusealKeys.submissions(), id] as const,
};

// Types
export interface FileListParams extends PaginationParams {
  search?: string;
  fileTypeId?: string;
  folderId?: string | null; // null means root level (no folder)
  contactId?: string;
  workflowInstanceId?: string;
  taskId?: string;
  projectId?: string;
  visibility?: FileVisibility;
  eSignatureStatus?: ESignatureStatus;
}

export interface FileListResponse {
  files: File[];
  total: number;
  meta?: ResponseMeta;
}

export interface UploadFileInput {
  file: globalThis.File;
  fileTypeId: string;
  folderId?: string;
  name?: string;
  description?: string;
  contactId?: string;
  workflowInstanceId?: string;
  taskId?: string;
  projectId?: string;
  visibility?: FileVisibility;
  tags?: string[];
}

export interface UpdateFileInput {
  _id: string;
  name?: string;
  description?: string;
  folderId?: string | null; // null to move to root
  visibility?: FileVisibility;
  tags?: string[];
}

export interface UpdatePlainDocInput {
  _id: string;
  name?: string;
  content?: string;
}

// Folder types
export interface CreateFolderInput {
  name: string;
  parentId?: string;
  color?: string;
}

export interface UpdateFolderInput {
  _id: string;
  name?: string;
  parentId?: string | null; // null to move to root
  color?: string;
}

export interface SendForSignatureInput {
  fileId: string;
  templateId: string;
  submitters: Array<{
    email: string;
    name?: string;
    phone?: string;
    role: string;
    values?: Record<string, unknown>;
  }>;
  sendEmail?: boolean;
  order?: 'preserved' | 'random';
  expireDays?: number;
}

export interface CreateTemplateInput {
  file?: globalThis.File;
  pdfUrl?: string;
  name: string;
  description?: string;
}

export interface CreateSubmissionInput {
  templateId: string;
  fileId?: string;
  submitters: Array<{
    email: string;
    name?: string;
    phone?: string;
    role: string;
    values?: Record<string, unknown>;
  }>;
  sendEmail?: boolean;
  order?: 'preserved' | 'random';
  expireDays?: number;
}

// ============ File Hooks ============

export function useFiles(params: FileListParams = {}) {
  return useQuery({
    queryKey: fileKeys.list(params),
    queryFn: () => {
      // Convert null folderId to 'root' for API
      const apiParams = {
        ...params,
        folderId: params.folderId === null ? 'root' : params.folderId,
      };
      return get<FileListResponse>('/files', apiParams);
    },
  });
}

export function useFile(id: string) {
  return useQuery({
    queryKey: fileKeys.detail(id),
    queryFn: () => get<File>(`/files/${id}`),
    enabled: !!id,
  });
}

export function useFileTypes() {
  return useQuery({
    queryKey: fileKeys.types(),
    queryFn: () => get<FileTypeConfig[]>('/files/types'),
  });
}

export function useTaskFiles(taskId: string) {
  return useQuery({
    queryKey: fileKeys.byTask(taskId),
    queryFn: () => get<FileListResponse>('/files', { taskId }),
    enabled: !!taskId,
  });
}

export function useFilesPendingSignature() {
  return useQuery({
    queryKey: fileKeys.pendingSignatures(),
    queryFn: () => get<File[]>('/files/pending-signature'),
  });
}

export function useSignatureStats() {
  return useQuery({
    queryKey: fileKeys.signatureStats(),
    queryFn: () =>
      get<{ pending: number; awaiting: number; completed: number; expired: number }>(
        '/files/stats/signatures'
      ),
  });
}

export interface CreateFileTypeInput {
  name: string;
  label: string;
  description?: string;
  defaultVisibility?: 'internal' | 'portal_visible';
  allowESignature?: boolean;
  defaultTemplateId?: string;
}

export function useCreateFileType() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateFileTypeInput) =>
      post<FileTypeConfig>('/files/types', {
        ...data,
        defaultVisibility: data.defaultVisibility || 'internal',
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fileKeys.types() });
    },
  });
}

// ============ Plain Doc (simplified Google Doc) ============

export interface CreatePlainDocInput {
  name: string;
  content: string;
  folderId?: string;
  visibility?: FileVisibility;
}

export function useCreatePlainDoc() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreatePlainDocInput) => post<File>('/files/plain-doc', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fileKeys.lists() });
      queryClient.invalidateQueries({ queryKey: fileKeys.all });
    },
  });
}

export function useUpdatePlainDoc() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdatePlainDocInput) => patch<File>(`/files/plain-doc/${_id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: fileKeys.all });
      queryClient.setQueryData(fileKeys.detail(data._id), data);
    },
  });
}

export function usePlainDocContent(fileId: string) {
  return useQuery({
    queryKey: [...fileKeys.detail(fileId), 'content'],
    queryFn: () => get<{ content: string }>(`/files/plain-doc/${fileId}/content`),
    enabled: !!fileId,
  });
}

export function useUploadFile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: UploadFileInput) => {
      const formData = new FormData();
      formData.append('file', data.file);
      formData.append('fileTypeId', data.fileTypeId);
      if (data.folderId) formData.append('folderId', data.folderId);
      if (data.name) formData.append('name', data.name);
      if (data.description) formData.append('description', data.description);
      if (data.contactId) formData.append('contactId', data.contactId);
      if (data.workflowInstanceId) formData.append('workflowInstanceId', data.workflowInstanceId);
      if (data.taskId) formData.append('taskId', data.taskId);
      if (data.visibility) formData.append('visibility', data.visibility);
      if (data.tags) formData.append('tags', JSON.stringify(data.tags));

      const response = await api.post<{ success: boolean; data: File }>('/files/upload', formData, {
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
      queryClient.invalidateQueries({ queryKey: fileKeys.lists() });
      queryClient.invalidateQueries({ queryKey: fileKeys.all }); // Also invalidate task files
    },
  });
}

export function useUpdateFile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateFileInput) => patch<File>(`/files/${_id}`, data),
    onSuccess: (data) => {
      // Invalidate all file queries to ensure UI updates immediately
      queryClient.invalidateQueries({ queryKey: fileKeys.all });
      queryClient.setQueryData(fileKeys.detail(data._id), data);
    },
  });
}

export function useDeleteFile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/files/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: fileKeys.lists() });
    },
  });
}

// ============ E-Signature Hooks ============

export function useSendForSignature() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: SendForSignatureInput) =>
      post<DocuSealSubmission>(`/files/${data.fileId}/send-for-signature`, {
        templateId: data.templateId,
        submitters: data.submitters,
        sendEmail: data.sendEmail,
        order: data.order,
        expireDays: data.expireDays,
      }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: fileKeys.detail(variables.fileId) });
      queryClient.invalidateQueries({ queryKey: fileKeys.lists() });
      queryClient.invalidateQueries({ queryKey: fileKeys.pendingSignatures() });
      queryClient.invalidateQueries({ queryKey: docusealKeys.submissions() });
    },
  });
}

export function useCreateTemplateFromFile() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ fileId, name, description }: { fileId: string; name: string; description?: string }) =>
      post<DocuSealTemplate>(`/files/${fileId}/create-template`, { name, description }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: docusealKeys.templates() });
    },
  });
}

export function useSignatureStatus(fileId: string) {
  return useQuery({
    queryKey: [...fileKeys.detail(fileId), 'signature-status'],
    queryFn: () =>
      get<{
        status: ESignatureStatus;
        signers: File['signers'];
        submissions?: DocuSealSubmission[];
      }>(`/files/${fileId}/signature-status`),
    enabled: !!fileId,
    refetchInterval: (query) => {
      // Poll more frequently while waiting for signatures
      const status = query.state.data?.status;
      if (status === 'pending' || status === 'awaiting') {
        return 30000; // 30 seconds
      }
      return false;
    },
  });
}

export function useSyncSignature() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (fileId: string) => post<DocuSealSubmission>(`/files/${fileId}/sync-signature`, {}),
    onSuccess: (_, fileId) => {
      queryClient.invalidateQueries({ queryKey: fileKeys.detail(fileId) });
      queryClient.invalidateQueries({ queryKey: fileKeys.pendingSignatures() });
    },
  });
}

export function useSignUrl(fileId: string, email: string) {
  return useQuery({
    queryKey: [...fileKeys.detail(fileId), 'sign-url', email],
    queryFn: () => get<{ embedUrl: string }>(`/files/${fileId}/sign-url`, { email }),
    enabled: !!fileId && !!email,
  });
}

// ============ DocuSeal Template Hooks ============

export function useDocuSealTemplates() {
  return useQuery({
    queryKey: docusealKeys.templates(),
    queryFn: () => get<DocuSealTemplate[]>('/docuseal/templates'),
  });
}

export function useDocuSealTemplate(id: string) {
  return useQuery({
    queryKey: docusealKeys.template(id),
    queryFn: () => get<DocuSealTemplate>(`/docuseal/templates/${id}`),
    enabled: !!id,
  });
}

export function useCreateDocuSealTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateTemplateInput) => {
      if (data.file) {
        const formData = new FormData();
        formData.append('file', data.file);
        formData.append('name', data.name);
        if (data.description) formData.append('description', data.description);

        const response = await api.post<{ success: boolean; data: DocuSealTemplate }>(
          '/docuseal/templates',
          formData,
          {
            headers: {
              'Content-Type': 'multipart/form-data',
            },
          }
        );

        if (!response.data.success) {
          throw new Error('Template creation failed');
        }

        return response.data.data;
      } else if (data.pdfUrl) {
        return post<DocuSealTemplate>('/docuseal/templates/from-url', {
          name: data.name,
          description: data.description,
          pdfUrl: data.pdfUrl,
        });
      } else {
        throw new Error('Either file or pdfUrl is required');
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: docusealKeys.templates() });
    },
  });
}

export function useSyncDocuSealTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (templateId: string) => post<DocuSealTemplate>(`/docuseal/templates/${templateId}/sync`, {}),
    onSuccess: (_, templateId) => {
      queryClient.invalidateQueries({ queryKey: docusealKeys.template(templateId) });
      queryClient.invalidateQueries({ queryKey: docusealKeys.templates() });
    },
  });
}

export function useDeleteDocuSealTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (templateId: string) => del<void>(`/docuseal/templates/${templateId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: docusealKeys.templates() });
    },
  });
}

// DocuSeal settings
export interface DocuSealSettings {
  adminEmail: string | null;
  useUserEmail: boolean;
  isConfigured: boolean;
}

export function useDocuSealSettings() {
  return useQuery({
    queryKey: [...docusealKeys.all, 'settings'],
    queryFn: () => get<DocuSealSettings>('/docuseal/settings'),
  });
}

export function useUpdateDocuSealSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { adminEmail?: string | null; useUserEmail?: boolean }) =>
      put<DocuSealSettings>('/docuseal/settings', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [...docusealKeys.all, 'settings'] });
    },
  });
}

// Get builder token for editing existing template
export function useTemplateBuilderToken(templateId: string, useUserEmail?: boolean) {
  const params = useUserEmail !== undefined ? { useUserEmail: String(useUserEmail) } : {};
  return useQuery({
    queryKey: [...docusealKeys.template(templateId), 'builder-token', useUserEmail],
    queryFn: () => get<{ token: string; templateId: number }>(`/docuseal/templates/${templateId}/builder-token`, params),
    enabled: !!templateId,
    staleTime: 1000 * 60 * 30, // Token valid for 30 min (but expires in 1 hour)
  });
}

// Generate builder token for new template from PDF URL
export function useGenerateBuilderToken() {
  return useMutation({
    mutationFn: (data: { templateName: string; pdfUrl: string; externalId?: string }) =>
      post<{ token: string }>('/docuseal/builder-token', data),
  });
}

// ============ DocuSeal Submission Hooks ============

export function useDocuSealSubmissions(params?: {
  status?: string;
  templateId?: string;
  fileId?: string;
  limit?: number;
}) {
  return useQuery({
    queryKey: [...docusealKeys.submissions(), params],
    queryFn: () => get<DocuSealSubmission[]>('/docuseal/submissions', params),
  });
}

export function useDocuSealSubmission(id: string) {
  return useQuery({
    queryKey: docusealKeys.submission(id),
    queryFn: () => get<DocuSealSubmission>(`/docuseal/submissions/${id}`),
    enabled: !!id,
  });
}

export function useCreateDocuSealSubmission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateSubmissionInput) => post<DocuSealSubmission>('/docuseal/submissions', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: docusealKeys.submissions() });
      queryClient.invalidateQueries({ queryKey: fileKeys.pendingSignatures() });
    },
  });
}

export function useSyncDocuSealSubmission() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (submissionId: string) =>
      post<DocuSealSubmission>(`/docuseal/submissions/${submissionId}/sync`, {}),
    onSuccess: (data, submissionId) => {
      queryClient.invalidateQueries({ queryKey: docusealKeys.submission(submissionId) });
      queryClient.invalidateQueries({ queryKey: docusealKeys.submissions() });
      if (data.fileId) {
        queryClient.invalidateQueries({ queryKey: fileKeys.detail(data.fileId.toString()) });
      }
    },
  });
}

export function useSubmissionEmbedUrl(submissionId: string, email: string) {
  return useQuery({
    queryKey: [...docusealKeys.submission(submissionId), 'embed-url', email],
    queryFn: () => get<{ embedUrl: string }>(`/docuseal/submissions/${submissionId}/embed-url`, { email }),
    enabled: !!submissionId && !!email,
  });
}

export function useSubmissionDocuments(submissionId: string) {
  return useQuery({
    queryKey: [...docusealKeys.submission(submissionId), 'documents'],
    queryFn: () => get<{ documentUrls: string[] }>(`/docuseal/submissions/${submissionId}/documents`),
    enabled: !!submissionId,
  });
}

// ============ Folder Hooks ============

export function useFolders(parentId?: string | null) {
  return useQuery({
    queryKey: folderKeys.list(parentId),
    queryFn: () => {
      const params: Record<string, string> = {};
      if (parentId === null) {
        params.parentId = 'root';
      } else if (parentId) {
        params.parentId = parentId;
      }
      return get<Folder[]>('/files/folders', params);
    },
  });
}

// Fetch ALL folders (for tree view)
export function useAllFolders() {
  return useQuery({
    queryKey: [...folderKeys.all, 'all'],
    queryFn: () => get<Folder[]>('/files/folders', { all: 'true' }),
  });
}

// Fetch ALL files (for tree view)
export function useAllFiles() {
  return useQuery({
    queryKey: [...fileKeys.all, 'all'],
    queryFn: () => get<FileListResponse>('/files', { all: 'true' }),
  });
}

export function useFolder(id: string) {
  return useQuery({
    queryKey: folderKeys.detail(id),
    queryFn: () => get<Folder>(`/files/folders/${id}`),
    enabled: !!id,
  });
}

export function useFolderBreadcrumb(id: string) {
  return useQuery({
    queryKey: folderKeys.breadcrumb(id),
    queryFn: () => get<Folder[]>(`/files/folders/${id}/breadcrumb`),
    enabled: !!id,
  });
}

export function useCreateFolder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateFolderInput) => post<Folder>('/files/folders', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: folderKeys.lists() });
    },
  });
}

export function useUpdateFolder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateFolderInput) => put<Folder>(`/files/folders/${_id}`, data),
    onSuccess: (data) => {
      // Invalidate all folder queries to ensure UI updates immediately
      queryClient.invalidateQueries({ queryKey: folderKeys.all });
      queryClient.setQueryData(folderKeys.detail(data._id), data);
    },
  });
}

export function useDeleteFolder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, moveFilesToRoot = true }: { id: string; moveFilesToRoot?: boolean }) =>
      del<void>(`/files/folders/${id}`, { moveFilesToRoot }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: folderKeys.lists() });
      queryClient.invalidateQueries({ queryKey: fileKeys.lists() });
    },
  });
}

// Backward compatibility - export with document names as well
export const documentKeys = fileKeys;
export const useDocuments = useFiles;
export const useDocument = useFile;
export const useDocumentTypes = useFileTypes;
export const useCreateDocumentType = useCreateFileType;
export const useUploadDocument = useUploadFile;
export const useUpdateDocument = useUpdateFile;
export const useDeleteDocument = useDeleteFile;
export type DocumentListParams = FileListParams;
export type UploadDocumentInput = UploadFileInput;
export type UpdateDocumentInput = UpdateFileInput;

// Stub for download URL (deprecated, kept for compatibility)
export function useDocumentDownloadUrl(id: string) {
  return useQuery({
    queryKey: [...fileKeys.detail(id), 'download-url'],
    queryFn: () => get<{ url: string }>(`/files/${id}/download-url`),
    enabled: !!id,
  });
}
