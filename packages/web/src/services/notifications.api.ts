import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from './api';
import type { Notification, NotificationPreference, NotificationType, NotificationSetting } from '@standard/shared';

// Types
interface NotificationsResponse {
  notifications: Notification[];
  total: number;
  unreadCount: number;
}

interface NotificationQueryParams {
  read?: boolean;
  type?: NotificationType;
  limit?: number;
  offset?: number;
}

interface UpdatePreferencesInput {
  globalEmailEnabled?: boolean;
  globalInAppEnabled?: boolean;
  quietHoursEnabled?: boolean;
  quietHoursStart?: string;
  quietHoursEnd?: string;
  timezone?: string;
  dailyDigestEnabled?: boolean;
  dailyDigestTime?: string;
  weeklyReportEnabled?: boolean;
  weeklyReportDay?: number;
  settings?: NotificationSetting[];
}

// API functions
const notificationsApi = {
  // Notifications
  getNotifications: async (params?: NotificationQueryParams): Promise<NotificationsResponse> => {
    const response = await api.get('/notifications', { params });
    return response.data;
  },

  getUnreadCount: async (): Promise<{ count: number }> => {
    const response = await api.get('/notifications/unread-count');
    return response.data;
  },

  markAsRead: async (id: string): Promise<Notification> => {
    const response = await api.post(`/notifications/${id}/read`);
    return response.data;
  },

  markAllAsRead: async (): Promise<{ count: number }> => {
    const response = await api.post('/notifications/mark-all-read');
    return response.data;
  },

  deleteNotification: async (id: string): Promise<void> => {
    await api.delete(`/notifications/${id}`);
  },

  deleteAllRead: async (): Promise<{ count: number }> => {
    const response = await api.delete('/notifications/read/all');
    return response.data;
  },

  // Preferences
  getPreferences: async (): Promise<NotificationPreference> => {
    const response = await api.get('/notifications/preferences');
    return response.data;
  },

  updatePreferences: async (input: UpdatePreferencesInput): Promise<NotificationPreference> => {
    const response = await api.patch('/notifications/preferences', input);
    return response.data;
  },

  // Send test notification
  sendTestNotification: async (): Promise<{ success: boolean; emailSent: boolean; inAppCreated: boolean; message: string }> => {
    const response = await api.post('/notifications/test');
    return response.data;
  },
};

// React Query Hooks

export function useNotifications(params?: NotificationQueryParams) {
  return useQuery({
    queryKey: ['notifications', params],
    queryFn: () => notificationsApi.getNotifications(params),
    refetchInterval: 30000, // Refetch every 30 seconds
  });
}

export function useUnreadNotificationCount() {
  return useQuery({
    queryKey: ['unreadNotificationCount'],
    queryFn: notificationsApi.getUnreadCount,
    refetchInterval: 30000, // Refetch every 30 seconds
  });
}

export function useMarkNotificationAsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationsApi.markAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unreadNotificationCount'] });
    },
  });
}

export function useMarkAllNotificationsAsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationsApi.markAllAsRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unreadNotificationCount'] });
    },
  });
}

export function useDeleteNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationsApi.deleteNotification,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unreadNotificationCount'] });
    },
  });
}

export function useDeleteAllReadNotifications() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationsApi.deleteAllRead,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
    },
  });
}

export function useNotificationPreferences() {
  return useQuery({
    queryKey: ['notificationPreferences'],
    queryFn: notificationsApi.getPreferences,
  });
}

export function useUpdateNotificationPreferences() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationsApi.updatePreferences,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notificationPreferences'] });
    },
  });
}

export function useSendTestNotification() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: notificationsApi.sendTestNotification,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['unreadNotificationCount'] });
    },
  });
}

export { notificationsApi };
export type { NotificationsResponse, NotificationQueryParams, UpdatePreferencesInput };
