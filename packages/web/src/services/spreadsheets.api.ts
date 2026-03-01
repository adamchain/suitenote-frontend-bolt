import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del } from './api';
import type {
  Spreadsheet,
  SpreadsheetListItem,
  CreateSpreadsheetInput,
  UpdateSpreadsheetInput,
  ShareSpreadsheetInput,
  SpreadsheetQueryParams,
} from '@standard/shared';

// Query keys
export const spreadsheetKeys = {
  all: ['spreadsheets'] as const,
  lists: () => [...spreadsheetKeys.all, 'list'] as const,
  list: (params: SpreadsheetQueryParams) => [...spreadsheetKeys.lists(), params] as const,
  details: () => [...spreadsheetKeys.all, 'detail'] as const,
  detail: (id: string) => [...spreadsheetKeys.details(), id] as const,
  versions: (id: string) => [...spreadsheetKeys.detail(id), 'versions'] as const,
  version: (id: string, versionNumber: number) => [...spreadsheetKeys.versions(id), versionNumber] as const,
};

// Response types
export interface SpreadsheetListResponse {
  spreadsheets: SpreadsheetListItem[];
  total: number;
  page: number;
  limit: number;
}

// ============ List Spreadsheets ============
export function useSpreadsheets(params: SpreadsheetQueryParams = {}) {
  return useQuery({
    queryKey: spreadsheetKeys.list(params),
    queryFn: () => get<SpreadsheetListResponse>('/spreadsheets', params),
  });
}

// ============ Get Single Spreadsheet ============
export function useSpreadsheet(id: string) {
  return useQuery({
    queryKey: spreadsheetKeys.detail(id),
    queryFn: () => get<Spreadsheet>(`/spreadsheets/${id}`),
    enabled: !!id,
  });
}

// ============ Create Spreadsheet ============
export function useCreateSpreadsheet() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateSpreadsheetInput) => post<Spreadsheet>('/spreadsheets', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: spreadsheetKeys.lists() });
    },
  });
}

// ============ Update Spreadsheet ============
export function useUpdateSpreadsheet() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: UpdateSpreadsheetInput & { id: string }) =>
      patch<Spreadsheet>(`/spreadsheets/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: spreadsheetKeys.lists() });
      queryClient.setQueryData(spreadsheetKeys.detail(data._id), data);
    },
  });
}

// ============ Delete Spreadsheet ============
export function useDeleteSpreadsheet() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/spreadsheets/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: spreadsheetKeys.lists() });
    },
  });
}

// ============ Share Spreadsheet ============
export function useShareSpreadsheet() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: ShareSpreadsheetInput & { id: string }) =>
      post<Spreadsheet>(`/spreadsheets/${id}/share`, data),
    onSuccess: (data) => {
      queryClient.setQueryData(spreadsheetKeys.detail(data._id), data);
    },
  });
}

// ============ Unshare Spreadsheet ============
export function useUnshareSpreadsheet() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, userId }: { id: string; userId: string }) =>
      del<Spreadsheet>(`/spreadsheets/${id}/share/${userId}`),
    onSuccess: (data) => {
      queryClient.setQueryData(spreadsheetKeys.detail(data._id), data);
    },
  });
}

// ============ Get Version ============
export function useSpreadsheetVersion(id: string, versionNumber: number) {
  return useQuery({
    queryKey: spreadsheetKeys.version(id, versionNumber),
    queryFn: () => get<{ data: Record<string, unknown> }>(`/spreadsheets/${id}/versions/${versionNumber}`),
    enabled: !!id && versionNumber > 0,
  });
}

// ============ Restore Version ============
export function useRestoreSpreadsheetVersion() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, versionNumber }: { id: string; versionNumber: number }) =>
      post<Spreadsheet>(`/spreadsheets/${id}/versions/${versionNumber}/restore`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: spreadsheetKeys.detail(data._id) });
    },
  });
}

// ============ Duplicate Spreadsheet ============
export function useDuplicateSpreadsheet() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, name }: { id: string; name: string }) =>
      post<Spreadsheet>(`/spreadsheets/${id}/duplicate`, { name }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: spreadsheetKeys.lists() });
    },
  });
}

// ============ Move Spreadsheet to Folder ============
export function useMoveSpreadsheetToFolder() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, folderId }: { id: string; folderId: string | null }) =>
      patch<Spreadsheet>(`/spreadsheets/${id}`, { folderId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: spreadsheetKeys.lists() });
    },
  });
}

// ============ Get All Spreadsheets (for file tree) ============
export function useAllSpreadsheets() {
  return useQuery({
    queryKey: [...spreadsheetKeys.all, 'all'],
    queryFn: () => get<SpreadsheetListResponse>('/spreadsheets', { limit: 500 }),
  });
}
