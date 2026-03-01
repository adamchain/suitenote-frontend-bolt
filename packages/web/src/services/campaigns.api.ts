import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del } from './api';
import { useAuthStore } from '../stores/authStore';
import type { PaginationParams, ResponseMeta } from '@standard/shared';

// Query keys
export const campaignKeys = {
  all: ['campaigns'] as const,
  lists: () => [...campaignKeys.all, 'list'] as const,
  list: (params: CampaignListParams) => [...campaignKeys.lists(), params] as const,
  details: () => [...campaignKeys.all, 'detail'] as const,
  detail: (id: string) => [...campaignKeys.details(), id] as const,
  stats: (id: string) => [...campaignKeys.detail(id), 'stats'] as const,
  recipients: (id: string, params?: RecipientListParams) => [...campaignKeys.detail(id), 'recipients', params] as const,
  audiencePreview: () => [...campaignKeys.all, 'audience-preview'] as const,
};

// Types
export type CampaignStatus = 'draft' | 'scheduled' | 'sending' | 'sent' | 'paused' | 'cancelled';

export interface AudienceFilter {
  field: string;
  operator: 'equals' | 'not_equals' | 'contains' | 'not_contains' | 'in' | 'not_in' | 'exists' | 'not_exists' | 'greater_than' | 'less_than';
  value?: unknown;
}

export interface Campaign {
  _id: string;
  organizationId: string;
  name: string;
  subject: string;
  channel: 'email';
  templateId?: string;
  body?: string;
  audienceFilters: AudienceFilter[];
  audienceCount?: number;
  status: CampaignStatus;
  scheduledFor?: string;
  sentAt?: string;
  statistics: {
    sent: number;
    delivered: number;
    opened: number;
    clicked: number;
    failed: number;
    bounced: number;
  };
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CampaignListParams extends PaginationParams {
  status?: CampaignStatus;
}

export interface CampaignListResponse {
  campaigns: Campaign[];
  meta: ResponseMeta;
}

export interface CreateCampaignInput {
  name: string;
  subject: string;
  channel?: 'email';
  templateId?: string;
  body?: string;
  audienceFilters: AudienceFilter[];
}

export interface UpdateCampaignInput extends Partial<CreateCampaignInput> {
  id: string;
}

export interface CampaignStats {
  sent: number;
  delivered: number;
  opened: number;
  clicked: number;
  failed: number;
  bounced: number;
  openRate: number;
  clickRate: number;
  deliveryRate: number;
}

export interface CampaignRecipient {
  _id: string;
  campaignId: string;
  contactId: string;
  email: string;
  firstName?: string;
  lastName?: string;
  status: 'pending' | 'sent' | 'delivered' | 'opened' | 'clicked' | 'failed' | 'bounced' | 'unsubscribed';
  sentAt?: string;
  deliveredAt?: string;
  openedAt?: string;
  clickedAt?: string;
  openCount: number;
  clickCount: number;
  clickedLinks: string[];
}

export interface RecipientListParams extends PaginationParams {
  status?: string;
}

export interface RecipientListResponse {
  recipients: CampaignRecipient[];
  meta: ResponseMeta;
}

export interface AudiencePreview {
  count: number;
  sample: Array<{
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  }>;
}

// ============ Campaigns ============

export function useCampaigns(params: CampaignListParams = {}) {
  const hasCapability = useAuthStore((state) => state.hasCapability);
  const canManageCampaigns = hasCapability('manage_campaigns');

  return useQuery({
    queryKey: campaignKeys.list(params),
    queryFn: () => get<CampaignListResponse>('/broadcast/campaigns', params),
    enabled: canManageCampaigns,
  });
}

export function useCampaign(id: string) {
  return useQuery({
    queryKey: campaignKeys.detail(id),
    queryFn: () => get<Campaign>(`/broadcast/campaigns/${id}`),
    enabled: !!id,
  });
}

export function useCreateCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateCampaignInput) =>
      post<Campaign>('/broadcast/campaigns', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.lists() });
    },
  });
}

export function useUpdateCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: UpdateCampaignInput) =>
      patch<Campaign>(`/broadcast/campaigns/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.lists() });
      queryClient.setQueryData(campaignKeys.detail(data._id), data);
    },
  });
}

export function useDeleteCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/broadcast/campaigns/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.lists() });
    },
  });
}

// ============ Campaign Actions ============

export function useScheduleCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, scheduledFor }: { id: string; scheduledFor: Date }) =>
      post<Campaign>(`/broadcast/campaigns/${id}/schedule`, { scheduledFor: scheduledFor.toISOString() }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.lists() });
      queryClient.setQueryData(campaignKeys.detail(data._id), data);
    },
  });
}

export function useSendCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      post<Campaign>(`/broadcast/campaigns/${id}/send`, {}),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.lists() });
      queryClient.setQueryData(campaignKeys.detail(data._id), data);
    },
  });
}

export function useCancelCampaign() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) =>
      post<Campaign>(`/broadcast/campaigns/${id}/cancel`, {}),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: campaignKeys.lists() });
      queryClient.setQueryData(campaignKeys.detail(data._id), data);
    },
  });
}

// ============ Stats & Recipients ============

export function useCampaignStats(id: string) {
  return useQuery({
    queryKey: campaignKeys.stats(id),
    queryFn: () => get<CampaignStats>(`/broadcast/campaigns/${id}/stats`),
    enabled: !!id,
  });
}

export function useCampaignRecipients(id: string, params: RecipientListParams = {}) {
  return useQuery({
    queryKey: campaignKeys.recipients(id, params),
    queryFn: () => get<RecipientListResponse>(`/broadcast/campaigns/${id}/recipients`, params),
    enabled: !!id,
  });
}

// ============ Audience Preview ============

export function usePreviewAudience() {
  return useMutation({
    mutationFn: ({ filters, limit }: { filters: AudienceFilter[]; limit?: number }) =>
      post<AudiencePreview>('/broadcast/audience/preview', { filters, limit }),
  });
}
