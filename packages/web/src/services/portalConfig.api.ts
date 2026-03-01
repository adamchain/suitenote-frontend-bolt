import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from './api';
import type { PortalConfig, PortalFeatures, PortalBranding, PortalNotifications } from '@standard/shared';

// Types
interface PortalUser {
  id: string;
  email: string;
  status: 'active' | 'inactive' | 'pending';
  contactId: string;
  portalRoleId: string;
  lastLoginAt?: string;
  createdAt: string;
  contact?: {
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
    };
  };
  portalRole?: {
    name: string;
  };
}

interface PortalUsersResponse {
  users: PortalUser[];
  total: number;
}

interface CreatePortalUserInput {
  contactId?: string;
  email: string;
  firstName?: string;
  lastName?: string;
  portalRoleId?: string;
  sendWelcomeEmail?: boolean;
}

interface CreatePortalUserResponse {
  user: PortalUser;
  accessCode: string;
  welcomeEmailSent: boolean;
}

interface PortalStats {
  totalUsers: number;
  activeUsers: number;
  pendingUsers: number;
  loginsTodayCount: number;
}

interface UpdatePortalConfigInput {
  enabled?: boolean;
  subdomain?: string;
  customDomain?: string;
  features?: Partial<PortalFeatures>;
  branding?: Partial<PortalBranding>;
  notifications?: Partial<PortalNotifications>;
  requirePasswordChange?: boolean;
  sessionTimeoutMinutes?: number;
  allowSelfRegistration?: boolean;
  autoCreateOnContactCreate?: boolean;
  defaultPortalRoleId?: string;
}

// API functions
const portalConfigApi = {
  // Configuration
  getConfig: async (): Promise<PortalConfig> => {
    const response = await api.get('/portal-config/config');
    return response.data;
  },

  updateConfig: async (input: UpdatePortalConfigInput): Promise<PortalConfig> => {
    const response = await api.patch('/portal-config/config', input);
    return response.data;
  },

  // Portal Users
  getUsers: async (params?: { status?: string; page?: number; limit?: number }): Promise<PortalUsersResponse> => {
    const response = await api.get('/portal-config/users', { params });
    return response.data;
  },

  getUser: async (id: string): Promise<PortalUser> => {
    const response = await api.get(`/portal-config/users/${id}`);
    return response.data;
  },

  getUserByContact: async (contactId: string): Promise<PortalUser | null> => {
    const response = await api.get(`/portal-config/users/contact/${contactId}`);
    return response.data;
  },

  createUser: async (input: CreatePortalUserInput): Promise<CreatePortalUserResponse> => {
    const response = await api.post('/portal-config/users', input);
    return response.data;
  },

  updateUserStatus: async (id: string, status: 'active' | 'inactive'): Promise<PortalUser> => {
    const response = await api.patch(`/portal-config/users/${id}/status`, { status });
    return response.data;
  },

  resendAccessCode: async (id: string): Promise<{ accessCode: string; emailSent: boolean }> => {
    const response = await api.post(`/portal-config/users/${id}/resend-code`);
    return response.data;
  },

  deleteUser: async (id: string): Promise<void> => {
    await api.delete(`/portal-config/users/${id}`);
  },

  // Statistics
  getStats: async (): Promise<PortalStats> => {
    const response = await api.get('/portal-config/stats');
    return response.data;
  },
};

// React Query Hooks

export function usePortalConfig() {
  return useQuery({
    queryKey: ['portalConfig'],
    queryFn: portalConfigApi.getConfig,
  });
}

export function useUpdatePortalConfig() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: portalConfigApi.updateConfig,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portalConfig'] });
    },
  });
}

export function usePortalUsers(params?: { status?: string; page?: number; limit?: number }) {
  return useQuery({
    queryKey: ['portalUsers', params],
    queryFn: () => portalConfigApi.getUsers(params),
  });
}

export function usePortalUser(id: string) {
  return useQuery({
    queryKey: ['portalUser', id],
    queryFn: () => portalConfigApi.getUser(id),
    enabled: !!id,
  });
}

export function usePortalUserByContact(contactId: string) {
  return useQuery({
    queryKey: ['portalUserByContact', contactId],
    queryFn: () => portalConfigApi.getUserByContact(contactId),
    enabled: !!contactId,
  });
}

export function useCreatePortalUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: portalConfigApi.createUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portalUsers'] });
      queryClient.invalidateQueries({ queryKey: ['portalStats'] });
    },
  });
}

export function useUpdatePortalUserStatus() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, status }: { id: string; status: 'active' | 'inactive' }) =>
      portalConfigApi.updateUserStatus(id, status),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portalUsers'] });
      queryClient.invalidateQueries({ queryKey: ['portalStats'] });
    },
  });
}

export function useResendAccessCode() {
  return useMutation({
    mutationFn: portalConfigApi.resendAccessCode,
  });
}

export function useDeletePortalUser() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: portalConfigApi.deleteUser,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['portalUsers'] });
      queryClient.invalidateQueries({ queryKey: ['portalStats'] });
    },
  });
}

export function usePortalStats() {
  return useQuery({
    queryKey: ['portalStats'],
    queryFn: portalConfigApi.getStats,
  });
}

export { portalConfigApi };
export type { PortalUser, PortalUsersResponse, CreatePortalUserInput, CreatePortalUserResponse, PortalStats, UpdatePortalConfigInput };
