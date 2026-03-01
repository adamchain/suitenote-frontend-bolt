import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del } from './api';
import type { PaginationParams, ResponseMeta } from '@standard/shared';

// Query keys
export const dealKeys = {
  all: ['deals'] as const,
  lists: () => [...dealKeys.all, 'list'] as const,
  list: (params: DealListParams) => [...dealKeys.lists(), params] as const,
  details: () => [...dealKeys.all, 'detail'] as const,
  detail: (id: string) => [...dealKeys.details(), id] as const,
  stats: () => [...dealKeys.all, 'stats'] as const,
};

// Types
export const DEAL_STAGES = [
  'lead',
  'qualified',
  'proposal',
  'credit_review',
  'underwriting',
  'documentation',
  'funding',
  'closed_won',
  'closed_lost',
] as const;

export type DealStage = typeof DEAL_STAGES[number];

export const DEFAULT_DEAL_TYPES = ['lease', 'loan', 'purchase', 'refinance', 'subscription', 'service'] as const;
export type DealType = string;

export interface Deal {
  _id: string;
  organizationId: string;
  dealNumber: string;
  name: string;
  stage: DealStage;
  contactId?: string;
  contact?: {
    _id: string;
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
      company?: string;
    };
  };
  dealType: string;
  requestedAmount: number;
  approvedAmount?: number;
  term?: number;
  rate?: number;
  paymentFrequency?: 'monthly' | 'quarterly' | 'annual';
  estimatedPayment?: number;
  source?: string;
  sourceDetails?: string;
  assignedTo?: string;
  assignedToUser?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  probability?: number;
  expectedCloseDate?: string;
  actualCloseDate?: string;
  lostReason?: string;
  lostAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface DealListParams extends PaginationParams {
  stage?: DealStage;
  contactId?: string;
  assignedTo?: string;
  search?: string;
  includeWon?: boolean;
  includeLost?: boolean;
}

export interface DealListResponse {
  deals: Deal[];
  meta: ResponseMeta;
}

export interface CreateDealInput {
  name: string;
  dealType: string;
  requestedAmount: number;
  contactId?: string;
  source?: string;
  sourceDetails?: string;
  assignedTo?: string;
  expectedCloseDate?: string;
  probability?: number;
}

export interface UpdateDealInput {
  _id: string;
  name?: string;
  stage?: DealStage;
  dealType?: string;
  contactId?: string;
  requestedAmount?: number;
  approvedAmount?: number;
  term?: number;
  rate?: number;
  paymentFrequency?: 'monthly' | 'quarterly' | 'annual';
  estimatedPayment?: number;
  source?: string;
  sourceDetails?: string;
  assignedTo?: string;
  probability?: number;
  expectedCloseDate?: string;
}

export interface DealStats {
  total: number;
  byStage: Record<string, number>;
  totalValue: number;
  wonValue: number;
}

// ============ Hooks ============

export function useDeals(params: DealListParams = {}) {
  return useQuery({
    queryKey: dealKeys.list(params),
    queryFn: () => get<DealListResponse>('/deals', params),
  });
}

export function useDeal(id: string) {
  return useQuery({
    queryKey: dealKeys.detail(id),
    queryFn: () => get<Deal>(`/deals/${id}`),
    enabled: !!id,
  });
}

export function useDealStats() {
  return useQuery({
    queryKey: dealKeys.stats(),
    queryFn: () => get<DealStats>('/deals/stats'),
  });
}

export function useCreateDeal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateDealInput) => post<Deal>('/deals', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: dealKeys.all });
    },
  });
}

export function useUpdateDeal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateDealInput) =>
      patch<Deal>(`/deals/${_id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.all });
      queryClient.setQueryData(dealKeys.detail(data._id), data);
    },
  });
}

export function useMoveDealToStage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, stage }: { id: string; stage: DealStage }) =>
      patch<Deal>(`/deals/${id}/stage`, { stage }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.all });
      queryClient.setQueryData(dealKeys.detail(data._id), data);
    },
  });
}

export function useMarkDealWon() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => post<Deal>(`/deals/${id}/won`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.all });
      queryClient.setQueryData(dealKeys.detail(data._id), data);
    },
  });
}

export function useMarkDealLost() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      post<Deal>(`/deals/${id}/lost`, { reason }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: dealKeys.all });
      queryClient.setQueryData(dealKeys.detail(data._id), data);
    },
  });
}

export function useDeleteDeal() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/deals/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: dealKeys.all });
    },
  });
}
