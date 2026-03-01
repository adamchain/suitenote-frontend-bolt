import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch } from './api';
import type { Asset, AssetStatus, PaginationParams, ResponseMeta } from '@standard/shared';

// Query keys
export const assetKeys = {
  all: ['assets'] as const,
  lists: () => [...assetKeys.all, 'list'] as const,
  list: (params: AssetListParams) => [...assetKeys.lists(), params] as const,
  details: () => [...assetKeys.all, 'detail'] as const,
  detail: (id: string) => [...assetKeys.details(), id] as const,
  types: () => [...assetKeys.all, 'types'] as const,
  stats: () => [...assetKeys.all, 'stats'] as const,
  forContact: (contactId: string) => [...assetKeys.all, 'contact', contactId] as const,
};

// Types
export interface AssetType {
  _id: string;
  organizationId: string;
  name: string;
  singularLabel: string;
  pluralLabel: string;
  description?: string;
  icon?: string;
  color?: string;
  attributes?: Array<{
    key: string;
    label: string;
    type: 'text' | 'number' | 'date' | 'select' | 'boolean';
    required?: boolean;
    options?: string[];
  }>;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface AssetListParams extends PaginationParams {
  search?: string;
  assetTypeId?: string;
  parentAssetId?: string;
  topLevelOnly?: boolean;
  status?: AssetStatus;
  assignedToContactId?: string;
  tags?: string;
  isSchedulable?: boolean;
  needsMaintenance?: boolean;
}

export interface AssetListResponse {
  assets: Asset[];
  meta: ResponseMeta;
}

export interface CreateAssetInput {
  assetTypeId: string;
  parentAssetId?: string;
  name: string;
  code?: string;
  description?: string;
  attributes?: Record<string, unknown>;
  status?: AssetStatus;
  locationId?: string;
  isSchedulable?: boolean;
  quantityOnHand?: number;
  reorderLevel?: number;
  purchaseDate?: string;
  purchasePrice?: number;
  currentValue?: number;
  tags?: string[];
}

export interface AssetValueHistoryEntry {
  date: string;
  value: number;
  reason?: string;
  notes?: string;
  recordedBy?: { _id: string; name: string; email: string };
}

export interface AddValueHistoryInput {
  value: number;
  reason?: string;
  notes?: string;
}

export interface UpdateAssetInput {
  name?: string;
  code?: string;
  description?: string;
  attributes?: Record<string, unknown>;
  locationId?: string;
  isSchedulable?: boolean;
  quantityOnHand?: number;
  reorderLevel?: number;
  purchaseDate?: string;
  purchasePrice?: number;
  currentValue?: number;
  nextMaintenanceDate?: string;
  tags?: string[];
}

export interface CreateAssetTypeInput {
  name: string;
  singularLabel: string;
  pluralLabel: string;
  description?: string;
  icon?: string;
  color?: string;
  attributes?: Array<{
    key: string;
    label: string;
    type: 'text' | 'number' | 'date' | 'select' | 'boolean';
    required?: boolean;
    options?: string[];
  }>;
}

export interface AssetStats {
  total: number;
  byStatus: Record<AssetStatus, number>;
  totalValue: number;
  needingMaintenance: number;
  lowInventory: number;
}

// ============ Asset Type Hooks ============

export function useAssetTypes(activeOnly = true) {
  return useQuery({
    queryKey: [...assetKeys.types(), { activeOnly }],
    queryFn: () => get<AssetType[]>(`/assets/types?activeOnly=${activeOnly}`),
  });
}

export function useAssetType(id: string) {
  return useQuery({
    queryKey: [...assetKeys.types(), id],
    queryFn: () => get<AssetType>(`/assets/types/${id}`),
    enabled: !!id,
  });
}

export function useCreateAssetType() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateAssetTypeInput) => post<AssetType>('/assets/types', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assetKeys.types() });
    },
  });
}

export function useUpdateAssetType() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & Partial<CreateAssetTypeInput>) =>
      patch<AssetType>(`/assets/types/${id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assetKeys.types() });
    },
  });
}

export function useDeleteAssetType() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/assets/types/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assetKeys.types() });
    },
  });
}

// ============ Asset Hooks ============

export function useAssets(params: AssetListParams = {}) {
  return useQuery({
    queryKey: assetKeys.list(params),
    queryFn: () => get<AssetListResponse>('/assets', params as Record<string, string>),
  });
}

export function useAsset(id: string, includeChildren = false) {
  return useQuery({
    queryKey: [...assetKeys.detail(id), { includeChildren }],
    queryFn: () => get<Asset & { childAssets?: Asset[] }>(`/assets/${id}?includeChildren=${includeChildren}`),
    enabled: !!id,
  });
}

export function useChildAssets(parentId: string) {
  return useQuery({
    queryKey: [...assetKeys.all, 'children', parentId],
    queryFn: () => get<Asset[]>(`/assets/${parentId}/children`),
    enabled: !!parentId,
  });
}

export function useAssetHierarchy(assetId: string) {
  return useQuery({
    queryKey: [...assetKeys.all, 'hierarchy', assetId],
    queryFn: () => get<Asset[]>(`/assets/${assetId}/hierarchy`),
    enabled: !!assetId,
  });
}

export function useCreateAsset() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateAssetInput) => post<Asset>('/assets', data),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() });
      queryClient.invalidateQueries({ queryKey: assetKeys.stats() });
      // If this was a sub-asset, invalidate the parent's children query
      if (variables.parentAssetId) {
        queryClient.invalidateQueries({ queryKey: [...assetKeys.all, 'children', variables.parentAssetId] });
      }
      // Invalidate all children queries to be safe
      queryClient.invalidateQueries({ queryKey: [...assetKeys.all, 'children'] });
    },
  });
}

export function useUpdateAsset() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & UpdateAssetInput) =>
      patch<Asset>(`/assets/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() });
      queryClient.setQueryData(assetKeys.detail(data._id), data);
      queryClient.invalidateQueries({ queryKey: assetKeys.stats() });
    },
  });
}

export function useDeleteAsset() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/assets/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() });
      queryClient.invalidateQueries({ queryKey: assetKeys.stats() });
    },
  });
}

// ============ Asset Status Hooks ============

export function useChangeAssetStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: AssetStatus }) =>
      post<Asset>(`/assets/${id}/status`, { status }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() });
      queryClient.setQueryData(assetKeys.detail(data._id), data);
      queryClient.invalidateQueries({ queryKey: assetKeys.stats() });
    },
  });
}

export function useAssignAsset() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, contactId, notes }: { id: string; contactId: string; notes?: string }) =>
      post<Asset>(`/assets/${id}/assign`, { contactId, notes }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() });
      queryClient.setQueryData(assetKeys.detail(data._id), data);
    },
  });
}

export function useUnassignAsset() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => post<Asset>(`/assets/${id}/unassign`, {}),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() });
      queryClient.setQueryData(assetKeys.detail(data._id), data);
    },
  });
}

export function useRetireAsset() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      post<Asset>(`/assets/${id}/retire`, { reason }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() });
      queryClient.setQueryData(assetKeys.detail(data._id), data);
      queryClient.invalidateQueries({ queryKey: assetKeys.stats() });
    },
  });
}

// ============ Maintenance Hooks ============

export function useStartMaintenance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, notes }: { id: string; notes?: string }) =>
      post<Asset>(`/assets/${id}/maintenance/start`, { notes }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() });
      queryClient.setQueryData(assetKeys.detail(data._id), data);
      queryClient.invalidateQueries({ queryKey: assetKeys.stats() });
    },
  });
}

export function useCompleteMaintenance() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, nextMaintenanceDate }: { id: string; nextMaintenanceDate?: string }) =>
      post<Asset>(`/assets/${id}/maintenance/complete`, { nextMaintenanceDate }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() });
      queryClient.setQueryData(assetKeys.detail(data._id), data);
      queryClient.invalidateQueries({ queryKey: assetKeys.stats() });
    },
  });
}

// ============ Inventory Hooks ============

export function useAdjustQuantity() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, adjustment, reason }: { id: string; adjustment: number; reason?: string }) =>
      post<Asset>(`/assets/${id}/quantity/adjust`, { adjustment, reason }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() });
      queryClient.setQueryData(assetKeys.detail(data._id), data);
    },
  });
}

// ============ Stats Hooks ============

export function useAssetStats() {
  return useQuery({
    queryKey: assetKeys.stats(),
    queryFn: () => get<AssetStats>('/assets/stats/overview'),
  });
}

export function useAssetsForContact(contactId: string) {
  return useQuery({
    queryKey: assetKeys.forContact(contactId),
    queryFn: () => get<Asset[]>(`/assets/for-contact/${contactId}`),
    enabled: !!contactId,
  });
}

export function useAssetsNeedingMaintenance() {
  return useQuery({
    queryKey: [...assetKeys.all, 'needing-maintenance'],
    queryFn: () => get<Asset[]>('/assets/needing-maintenance'),
  });
}

export function useLowInventoryAssets() {
  return useQuery({
    queryKey: [...assetKeys.all, 'low-inventory'],
    queryFn: () => get<Asset[]>('/assets/low-inventory'),
  });
}

// ============ Value History Hooks ============

export function useAssetValueHistory(assetId: string) {
  return useQuery({
    queryKey: [...assetKeys.all, 'value-history', assetId],
    queryFn: () => get<AssetValueHistoryEntry[]>(`/assets/${assetId}/value-history`),
    enabled: !!assetId,
  });
}

export function useAddValueHistory() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & AddValueHistoryInput) =>
      post<Asset>(`/assets/${id}/value`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: assetKeys.lists() });
      queryClient.setQueryData(assetKeys.detail(data._id), data);
      queryClient.invalidateQueries({ queryKey: [...assetKeys.all, 'value-history', data._id] });
      queryClient.invalidateQueries({ queryKey: assetKeys.stats() });
    },
  });
}
