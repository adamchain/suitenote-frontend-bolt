import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del } from './api';

// Query keys
export const googleCalendarKeys = {
  all: ['googleCalendar'] as const,
  status: () => [...googleCalendarKeys.all, 'status'] as const,
};

// Types
export interface GoogleCalendarConnectionStatus {
  connected: boolean;
  email?: string;
  calendarId?: string;
  lastSyncAt?: string;
  syncEnabled?: boolean;
  webhookExpiration?: string;
}

export interface GoogleCalendarSyncResult {
  created: number;
  updated: number;
  deleted: number;
  pushed: number;
  errors: string[];
  pushErrors: string[];
}

// ============ Connection Status ============

export function useGoogleCalendarStatus() {
  return useQuery({
    queryKey: googleCalendarKeys.status(),
    queryFn: () => get<GoogleCalendarConnectionStatus>('/calendar/google/status'),
  });
}

// ============ Connect/Disconnect ============

export function useConnectGoogleCalendar() {
  return useMutation({
    mutationFn: async (redirectUrl?: string) => {
      const params = redirectUrl ? `?redirect=${encodeURIComponent(redirectUrl)}` : '';
      const response = await get<{ authUrl: string }>(`/calendar/google/connect${params}`);
      return response;
    },
  });
}

export function useDisconnectGoogleCalendar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => del<{ message: string }>('/calendar/google/disconnect'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: googleCalendarKeys.status() });
    },
  });
}

// ============ Sync ============

export function useSyncGoogleCalendar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (options?: { fullSync?: boolean; timeMin?: string; timeMax?: string }) =>
      post<GoogleCalendarSyncResult>('/calendar/google/sync', options || {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: googleCalendarKeys.status() });
      // Also invalidate events to refresh the calendar view
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

export function usePushEventToGoogleCalendar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (eventId: string) =>
      post<{ googleEventId: string }>(`/calendar/google/push/${eventId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
}

// ============ Settings ============

export function useUpdateGoogleCalendarSettings() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (settings: { syncEnabled?: boolean; calendarId?: string }) =>
      patch<{ message: string }>('/calendar/google/settings', settings),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: googleCalendarKeys.status() });
    },
  });
}

// ============ Webhook ============

export function useSetupGoogleCalendarWebhook() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () =>
      post<{ channelId: string; expiration: string }>('/calendar/google/webhook/setup'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: googleCalendarKeys.status() });
    },
  });
}

// ============ Generate Meet Link ============

export function useGenerateGoogleMeetLink() {
  return useMutation({
    mutationFn: () => post<{ meetLink: string }>('/calendar/google/meet-link'),
  });
}
