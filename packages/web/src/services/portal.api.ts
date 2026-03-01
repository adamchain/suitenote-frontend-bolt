import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import axios, { AxiosInstance, InternalAxiosRequestConfig, AxiosError } from 'axios';
import { usePortalAuthStore, PortalProfile } from '../stores/portalAuthStore';
import type { AuthTokens, ApiResponse } from '@standard/shared';

const API_BASE_URL = import.meta.env.VITE_API_URL || '/api/v1';

// Create a separate axios instance for portal API
const portalApi: AxiosInstance = axios.create({
  baseURL: API_BASE_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Request interceptor - add auth token
portalApi.interceptors.request.use(
  (config: InternalAxiosRequestConfig) => {
    const tokens = usePortalAuthStore.getState().tokens;
    if (tokens?.accessToken) {
      config.headers.Authorization = `Bearer ${tokens.accessToken}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor - handle token refresh
portalApi.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean };

    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const tokens = usePortalAuthStore.getState().tokens;
        if (!tokens?.refreshToken) {
          throw new Error('No refresh token');
        }

        const response = await axios.post<ApiResponse<AuthTokens>>(
          `${API_BASE_URL}/portal/auth/refresh`,
          { refreshToken: tokens.refreshToken }
        );

        if (response.data.success && response.data.data) {
          const newTokens = response.data.data;
          usePortalAuthStore.getState().setTokens(newTokens);
          originalRequest.headers.Authorization = `Bearer ${newTokens.accessToken}`;
          return portalApi(originalRequest);
        }
      } catch {
        usePortalAuthStore.getState().logout();
        window.location.href = '/portal/login';
        return Promise.reject(error);
      }
    }

    return Promise.reject(error);
  }
);

// Helper functions
async function portalGet<T>(url: string, params?: object): Promise<T> {
  const response = await portalApi.get<ApiResponse<T>>(url, { params });
  if (!response.data.success) {
    throw new Error(response.data.error?.message || 'Request failed');
  }
  return response.data.data!;
}

async function portalPost<T>(url: string, data?: unknown): Promise<T> {
  const response = await portalApi.post<ApiResponse<T>>(url, data);
  if (!response.data.success) {
    throw new Error(response.data.error?.message || 'Request failed');
  }
  return response.data.data!;
}

async function portalPatch<T>(url: string, data?: unknown): Promise<T> {
  const response = await portalApi.patch<ApiResponse<T>>(url, data);
  if (!response.data.success) {
    throw new Error(response.data.error?.message || 'Request failed');
  }
  return response.data.data!;
}

// Public (unauthenticated) get - for public routes that don't require portal auth
async function publicGet<T>(url: string, params?: object): Promise<T> {
  const response = await axios.get<ApiResponse<T>>(`${API_BASE_URL}${url}`, { params });
  if (!response.data.success) {
    throw new Error(response.data.error?.message || 'Request failed');
  }
  return response.data.data!;
}

// ============ Auth ============

// Portal info returned from lookup
export interface PortalInfo {
  organizationId: string;
  organizationName: string;
  portalName?: string;
  hasValidCode: boolean;
}

export interface PortalFeatures {
  documents: boolean;
  schedule: boolean;
  messages: boolean;
  invoices: boolean;
  assets: boolean;
  forms: boolean;
}

interface LoginResponse {
  user: PortalProfile['user'];
  contact: PortalProfile['contact'];
  organization: PortalProfile['organization'];
  tokens: AuthTokens;
  capabilities: string[];
  features: PortalFeatures;
}

// Lookup available portals for an email
export function useLookupPortals() {
  return useMutation({
    mutationFn: async (data: { email: string }) => {
      const response = await portalApi.post<ApiResponse<{ portals: PortalInfo[] }>>(
        '/portal/auth/lookup',
        data
      );
      if (!response.data.success) {
        throw new Error(response.data.error?.message || 'Failed to lookup portals');
      }
      return response.data.data!.portals;
    },
  });
}

// Lookup portal by slug (for slug-based URLs like /portal/suitenote-sales)
export function useLookupPortalBySlug() {
  return useMutation({
    mutationFn: async (slug: string) => {
      const response = await portalApi.get<ApiResponse<{ portal: PortalInfo | null }>>(
        `/portal/auth/lookup-slug/${slug}`
      );
      if (!response.data.success) {
        throw new Error(response.data.error?.message || 'Portal not found');
      }
      return response.data.data!.portal;
    },
  });
}

export function usePortalLogin() {
  const setAuth = usePortalAuthStore((s) => s.setAuth);

  return useMutation({
    mutationFn: async (credentials: { email: string; accessCode: string; organizationId?: string }) => {
      const response = await portalApi.post<ApiResponse<LoginResponse>>(
        '/portal/auth/login',
        credentials
      );
      if (!response.data.success) {
        throw new Error(response.data.error?.message || 'Login failed');
      }
      return response.data.data!;
    },
    onSuccess: (data) => {
      const profile: PortalProfile = {
        user: data.user,
        contact: data.contact,
        organization: data.organization,
      };
      setAuth(profile, data.tokens, data.capabilities as never[], data.features);
    },
  });
}

export function useRequestAccessCode() {
  return useMutation({
    mutationFn: async (data: { email: string; organizationId?: string }) => {
      const response = await portalApi.post<ApiResponse<{ success: boolean; message: string }>>(
        '/portal/auth/request-code',
        data
      );
      if (!response.data.success) {
        throw new Error(response.data.error?.message || 'Failed to request access code');
      }
      return response.data.data!;
    },
  });
}

export function usePortalLogout() {
  const logout = usePortalAuthStore((s) => s.logout);
  const tokens = usePortalAuthStore((s) => s.tokens);

  return useMutation({
    mutationFn: async () => {
      if (tokens?.refreshToken) {
        await portalApi.post('/portal/auth/logout', { refreshToken: tokens.refreshToken });
      }
    },
    onSettled: () => {
      logout();
    },
  });
}

// ============ Profile ============

export function usePortalProfile() {
  return useQuery({
    queryKey: ['portal', 'profile'],
    queryFn: () => portalGet<PortalProfile>('/portal/profile'),
  });
}

export function useUpdatePortalProfile() {
  const queryClient = useQueryClient();
  const setProfile = usePortalAuthStore((s) => s.setProfile);

  return useMutation({
    mutationFn: (data: { firstName?: string; lastName?: string; phone?: string }) =>
      portalPatch<PortalProfile>('/portal/profile', data),
    onSuccess: (data) => {
      setProfile(data);
      queryClient.invalidateQueries({ queryKey: ['portal', 'profile'] });
    },
  });
}


// ============ Documents ============

export interface PortalDocument {
  _id: string;
  name: string;
  description?: string;
  fileType: string;
  fileSize: number;
  category?: string;
  uploadedAt: string;
  uploadedBy?: {
    firstName?: string;
    lastName?: string;
  };
}

export function usePortalDocuments(params?: { category?: string; search?: string }) {
  return useQuery({
    queryKey: ['portal', 'documents', params],
    queryFn: () => portalGet<{ documents: PortalDocument[] }>('/portal/documents', params),
  });
}

export function usePortalDocument(id: string) {
  return useQuery({
    queryKey: ['portal', 'documents', id],
    queryFn: () => portalGet<{ document: PortalDocument }>(`/portal/documents/${id}`),
    enabled: !!id,
  });
}

export function usePortalDocumentDownload() {
  return useMutation({
    mutationFn: async (documentId: string) => {
      const result = await portalGet<{ downloadUrl: string }>(`/portal/documents/${documentId}/download`);
      // Open the download URL in a new tab
      window.open(result.downloadUrl, '_blank');
      return result;
    },
  });
}

// ============ Events/Schedule ============

export interface PortalEvent {
  _id: string;
  title: string;
  description?: string;
  startTime: string;
  endTime: string;
  location?: string;
  status: 'scheduled' | 'confirmed' | 'cancelled' | 'completed';
  eventType?: string;
  assignedTo?: {
    firstName?: string;
    lastName?: string;
  };
}

export function usePortalUpcomingEvents() {
  return useQuery({
    queryKey: ['portal', 'events', 'upcoming'],
    queryFn: () => portalGet<{ events: PortalEvent[] }>('/portal/events/upcoming'),
  });
}

export function usePortalPastEvents(params?: { limit?: number }) {
  return useQuery({
    queryKey: ['portal', 'events', 'past', params],
    queryFn: () => portalGet<{ events: PortalEvent[] }>('/portal/events/past', params),
  });
}

export function usePortalEvent(id: string) {
  return useQuery({
    queryKey: ['portal', 'events', id],
    queryFn: () => portalGet<{ event: PortalEvent }>(`/portal/events/${id}`),
    enabled: !!id,
  });
}

export function useConfirmEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => portalPost<{ event: PortalEvent }>(`/portal/events/${id}/confirm`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portal', 'events'] });
    },
  });
}

export function useCancelEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason?: string }) =>
      portalPost<{ event: PortalEvent }>(`/portal/events/${id}/cancel`, { reason }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portal', 'events'] });
    },
  });
}

// ============ Messages ============

export interface PortalMessage {
  _id: string;
  subject: string;
  body: string;
  sentAt: string;
  isRead: boolean;
  sender?: {
    firstName?: string;
    lastName?: string;
  };
  attachments?: Array<{
    name: string;
    url: string;
  }>;
}

export function usePortalMessages(params?: { isRead?: boolean; limit?: number }) {
  return useQuery({
    queryKey: ['portal', 'messages', params],
    queryFn: () => portalGet<{ messages: PortalMessage[] }>('/portal/messages', params),
  });
}

export function usePortalMessage(id: string) {
  return useQuery({
    queryKey: ['portal', 'messages', id],
    queryFn: () => portalGet<{ message: PortalMessage }>(`/portal/messages/${id}`),
    enabled: !!id,
  });
}

export function useMarkMessageRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => portalPost<{ message: PortalMessage }>(`/portal/messages/${id}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portal', 'messages'] });
    },
  });
}

// ============ Invoices ============

export interface PortalInvoice {
  _id: string;
  invoiceNumber: string;
  status: 'draft' | 'sent' | 'viewed' | 'partial' | 'paid' | 'overdue' | 'cancelled';
  issueDate: string;
  dueDate: string;
  subtotal: number;
  tax: number;
  total: number;
  amountPaid: number;
  amountDue: number;
  currency: string;
  lineItems: Array<{
    description: string;
    quantity: number;
    unitPrice: number;
    total: number;
  }>;
}

export interface PortalPayment {
  _id: string;
  amount: number;
  paymentDate: string;
  paymentMethod: string;
  status: 'pending' | 'completed' | 'failed' | 'refunded';
  transactionId?: string;
}

export function usePortalInvoices(params?: { status?: string }) {
  return useQuery({
    queryKey: ['portal', 'invoices', params],
    queryFn: () => portalGet<{ invoices: PortalInvoice[] }>('/portal/invoices', params),
  });
}

export function usePortalInvoice(id: string, options?: { enabled?: boolean }) {
  return useQuery({
    queryKey: ['portal', 'invoices', id],
    queryFn: () => portalGet<{ invoice: PortalInvoice }>(`/portal/invoices/${id}`),
    enabled: options?.enabled ?? !!id,
  });
}

// Public invoice fetch (no auth required) - for external invoices or checking invoice access
export function usePublicInvoice(id: string) {
  return useQuery({
    queryKey: ['portal', 'invoices', id, 'public'],
    queryFn: () => publicGet<{
      invoice?: PortalInvoice;
      requiresAuth: boolean;
      isExternal: boolean;
      organizationId?: string;
      contactId?: string;
    }>(`/portal/invoices/${id}/public`),
    enabled: !!id,
    retry: false,
  });
}

export function usePortalInvoicePayments(invoiceId: string) {
  return useQuery({
    queryKey: ['portal', 'invoices', invoiceId, 'payments'],
    queryFn: () => portalGet<{ payments: PortalPayment[] }>(`/portal/invoices/${invoiceId}/payments`),
    enabled: !!invoiceId,
  });
}

export function usePayInvoice() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({
      invoiceId,
      amount,
      paymentMethod,
      paymentToken,
    }: {
      invoiceId: string;
      amount: number;
      paymentMethod: string;
      paymentToken?: string;
    }) =>
      portalPost<{ payment: PortalPayment; invoice: PortalInvoice }>(`/portal/invoices/${invoiceId}/pay`, {
        amount,
        paymentMethod,
        paymentToken,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portal', 'invoices'] });
    },
  });
}

// Create Stripe checkout session (uses portal auth)
export async function createPortalCheckoutSession(invoiceId: string): Promise<{ url?: string; sessionId?: string }> {
  const response = await portalApi.post<{ url?: string; sessionId?: string } | ApiResponse<{ url?: string; sessionId?: string }>>(
    `/stripe/checkout/${invoiceId}`
  );
  // Handle both wrapped and unwrapped response formats
  const data = response.data as any;
  if (data.success !== undefined) {
    // Wrapped format: { success: true, data: {...} }
    if (!data.success) {
      throw new Error(data.error?.message || 'Failed to create checkout session');
    }
    return data.data;
  }
  // Unwrapped format: { url, sessionId } directly
  return data;
}

// Create Authorize.Net hosted payment page (uses portal auth)
export async function createAuthorizeNetHostedPayment(invoiceId: string): Promise<{ token?: string; formUrl?: string }> {
  const response = await portalApi.post<{ token?: string; formUrl?: string } | ApiResponse<{ token?: string; formUrl?: string }>>(
    `/authorizenet/hosted-payment/${invoiceId}`
  );
  const data = response.data as any;
  if (data.success !== undefined) {
    if (!data.success) {
      throw new Error(data.error?.message || 'Failed to create payment page');
    }
    return data.data;
  }
  return data;
}

// Get available payment gateways for an organization
export async function getPaymentGateways(organizationId: string): Promise<{
  preferredGateway: 'stripe' | 'authorize_net';
  stripe: { connected: boolean; publishableKey?: string };
  authorizeNet: { connected: boolean; apiLoginId?: string; clientKey?: string; isSandbox?: boolean };
}> {
  const [stripeRes, authNetRes, orgRes] = await Promise.all([
    portalApi.get(`/stripe/config/${organizationId}`).catch(() => ({ data: { connected: false } })),
    portalApi.get(`/authorizenet/config/${organizationId}`).catch(() => ({ data: { connected: false } })),
    portalApi.get(`/organizations/${organizationId}/public`).catch(() => ({ data: null })),
  ]);

  // Handle wrapped response format { success: true, data: {...} }
  const stripeData = stripeRes.data?.data || stripeRes.data;
  const authNetData = authNetRes.data?.data || authNetRes.data;
  const orgData = orgRes.data?.data || orgRes.data;

  // Get preferred gateway from organization settings, default to stripe
  const preferredGateway = orgData?.settings?.preferredPaymentGateway || 'stripe';

  return {
    preferredGateway,
    stripe: {
      connected: stripeData?.connected || false,
      publishableKey: stripeData?.publishableKey,
    },
    authorizeNet: {
      connected: authNetData?.connected || false,
      apiLoginId: authNetData?.apiLoginId,
      clientKey: authNetData?.clientKey,
      isSandbox: authNetData?.isSandbox,
    },
  };
}

// ============ Assets ============

export interface PortalAsset {
  _id: string;
  name: string;
  code?: string;
  description?: string;
  category?: string;
  status: string;
  assignedAt?: string;
}

export function usePortalAssets() {
  return useQuery({
    queryKey: ['portal', 'assets'],
    queryFn: () => portalGet<{ assets: PortalAsset[] }>('/portal/assets'),
  });
}

// ============ Dashboard Summary ============

export interface PortalDashboardSummary {
  upcomingEvents: number;
  unreadMessages: number;
  pendingInvoices: number;
  totalDue: number;
  recentDocuments: number;
}

export function usePortalDashboardSummary() {
  return useQuery({
    queryKey: ['portal', 'dashboard', 'summary'],
    queryFn: async () => {
      // Fetch multiple endpoints in parallel
      const [events, messages, invoices] = await Promise.all([
        portalGet<{ events: PortalEvent[] }>('/portal/events/upcoming').catch(() => ({ events: [] })),
        portalGet<{ messages: PortalMessage[] }>('/portal/messages', { isRead: false }).catch(() => ({ messages: [] })),
        portalGet<{ invoices: PortalInvoice[] }>('/portal/invoices', { status: 'sent,overdue' }).catch(() => ({ invoices: [] })),
      ]);

      const pendingInvoices = invoices.invoices.filter((i) => ['sent', 'overdue', 'partial'].includes(i.status));
      const totalDue = pendingInvoices.reduce((sum, i) => sum + i.amountDue, 0);

      return {
        upcomingEvents: events.events.length,
        unreadMessages: messages.messages.length,
        pendingInvoices: pendingInvoices.length,
        totalDue,
        recentDocuments: 0,
      };
    },
  });
}

export default portalApi;
