import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, del } from './api';
import type { TrashItemWithUser, TrashQueryParams, PaginationParams, ResponseMeta, TrashEntityType } from '@standard/shared';

// Query keys
export const trashKeys = {
  all: ['trash'] as const,
  lists: () => [...trashKeys.all, 'list'] as const,
  list: (params: TrashListParams) => [...trashKeys.lists(), params] as const,
  count: () => [...trashKeys.all, 'count'] as const,
  countByType: () => [...trashKeys.all, 'countByType'] as const,
  detail: (id: string) => [...trashKeys.all, 'detail', id] as const,
};

// Types
export interface TrashListParams extends PaginationParams {
  search?: string;
  entityType?: TrashEntityType;
}

export interface TrashListResponse {
  data: TrashItemWithUser[];
  meta: ResponseMeta;
}

export interface TrashCountResponse {
  count: number;
}

export type TrashCountByTypeResponse = Record<string, number>;

// Hooks

/**
 * Fetch paginated list of items in trash
 */
export function useTrashItems(params: TrashListParams = {}) {
  return useQuery({
    queryKey: trashKeys.list(params),
    queryFn: () => get<TrashListResponse>('/trash', params),
  });
}

/**
 * Fetch a single trash item by ID
 */
export function useTrashItem(id: string) {
  return useQuery({
    queryKey: trashKeys.detail(id),
    queryFn: () => get<TrashItemWithUser>(`/trash/${id}`),
    enabled: !!id,
  });
}

/**
 * Fetch total count of items in trash
 */
export function useTrashCount() {
  return useQuery({
    queryKey: trashKeys.count(),
    queryFn: () => get<TrashCountResponse>('/trash/count'),
  });
}

/**
 * Fetch count of trash items by entity type
 */
export function useTrashCountByType() {
  return useQuery({
    queryKey: trashKeys.countByType(),
    queryFn: () => get<TrashCountByTypeResponse>('/trash/count-by-type'),
  });
}

/**
 * Restore an item from trash
 */
export function useRestoreFromTrash() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => post<{ entityType: string; entityId: string }>(`/trash/${id}/restore`),
    onSuccess: (data) => {
      // Invalidate trash queries
      queryClient.invalidateQueries({ queryKey: trashKeys.all });

      // Invalidate the entity type's queries to refresh lists
      const entityType = data.entityType;
      if (entityType === 'contact') {
        queryClient.invalidateQueries({ queryKey: ['contacts'] });
      } else if (entityType === 'task') {
        queryClient.invalidateQueries({ queryKey: ['tasks'] });
      } else if (entityType === 'file' || entityType === 'document') {
        queryClient.invalidateQueries({ queryKey: ['files'] });
      }
    },
  });
}

/**
 * Permanently delete an item from trash
 */
export function usePermanentDelete() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/trash/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: trashKeys.all });
    },
  });
}

/**
 * Empty all items from trash
 */
export function useEmptyTrash() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => del<{ deletedCount: number }>('/trash'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: trashKeys.all });
    },
  });
}
