import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, put, patch, del } from './api';
import { useAuthStore } from '../stores/authStore';
import type { Event, EventTypeConfig, EventStatus, AvailabilityRule, Resource, ResponseMeta } from '@standard/shared';

// Query keys
export const schedulingKeys = {
  all: ['scheduling'] as const,
  events: () => [...schedulingKeys.all, 'events'] as const,
  eventList: (params: EventListParams) => [...schedulingKeys.events(), 'list', params] as const,
  event: (id: string) => [...schedulingKeys.events(), id] as const,
  eventTypes: () => [...schedulingKeys.all, 'event-types'] as const,
  availability: () => [...schedulingKeys.all, 'availability'] as const,
  resources: () => [...schedulingKeys.all, 'resources'] as const,
};

// Types
export interface EventListParams {
  search?: string;
  startDate?: string;
  endDate?: string;
  eventTypeId?: string;
  locationId?: string;
  status?: EventStatus;
  contactId?: string;
  userId?: string; // Filter by user (as participant or creator)
  limit?: number;
}

export interface EventListResponse {
  events: Event[];
  meta: ResponseMeta;
}

export interface CreateEventInput {
  eventTypeId?: string;
  title: string;
  description?: string;
  locationId?: string;
  resourceId?: string;
  location?: string;
  conferenceLink?: string;
  conferenceType?: 'google_meet' | 'zoom' | 'teams' | 'other';
  startAt: string;
  endAt: string;
  isAllDay?: boolean;
  portalVisible?: boolean;
  participants?: Array<{
    type: 'internal' | 'contact' | 'external';
    userId?: string;
    contactId?: string;
    externalEmail?: string;
    externalName?: string;
  }>;
  reminders?: Array<{
    channel: 'email' | 'sms' | 'in_app';
    minutesBefore: number;
  }>;
}

export interface UpdateEventInput extends Partial<CreateEventInput> {
  _id: string;
}

// Event Hooks
export function useEvents(params: EventListParams = {}) {
  const hasCapability = useAuthStore((state) => state.hasCapability);
  const canViewSchedule = hasCapability('view_schedule');

  return useQuery({
    queryKey: schedulingKeys.eventList(params),
    queryFn: () => get<EventListResponse>('/scheduling/events', params),
    enabled: canViewSchedule,
    staleTime: 30000, // 30 seconds - prevent excessive refetches
    gcTime: 5 * 60 * 1000, // 5 minutes cache
    refetchOnWindowFocus: false, // Prevent refetch flicker on tab switch
  });
}

export function useEvent(id: string) {
  return useQuery({
    queryKey: schedulingKeys.event(id),
    queryFn: () => get<Event>(`/scheduling/events/${id}`),
    enabled: !!id,
  });
}

export function useCreateEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateEventInput) => post<Event>('/scheduling/events', data),
    onSuccess: () => {
      // Invalidate all event queries (including list queries with any params)
      queryClient.invalidateQueries({ queryKey: schedulingKeys.all });
    },
  });
}

export function useUpdateEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateEventInput) => patch<Event>(`/scheduling/events/${_id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: schedulingKeys.all });
      queryClient.setQueryData(schedulingKeys.event(data._id), data);
    },
  });
}

export function useUpdateEventStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ eventId, status, notes }: { eventId: string; status: EventStatus; notes?: string }) =>
      patch<Event>(`/scheduling/events/${eventId}/status`, { status, notes }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: schedulingKeys.events() });
      queryClient.setQueryData(schedulingKeys.event(data._id), data);
    },
  });
}

export function useCancelEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ eventId, reason }: { eventId: string; reason?: string }) =>
      post<Event>(`/scheduling/events/${eventId}/cancel`, { reason }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: schedulingKeys.events() });
      queryClient.setQueryData(schedulingKeys.event(data._id), data);
    },
  });
}

export function useDeleteEvent() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/scheduling/events/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: schedulingKeys.events() });
    },
  });
}

// Event Types Hooks
export function useEventTypes() {
  return useQuery({
    queryKey: schedulingKeys.eventTypes(),
    queryFn: () => get<EventTypeConfig[]>('/scheduling/event-types'),
  });
}

export interface CreateEventTypeInput {
  name: string;
  label: string;
  defaultDuration: number;
  allowedParticipantTypes: Array<'internal' | 'contact' | 'external'>;
  requiresResource: boolean;
  color?: string;
}

export function useCreateEventType() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateEventTypeInput) => post<EventTypeConfig>('/scheduling/event-types', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: schedulingKeys.eventTypes() });
    },
  });
}

// Availability Hooks
export function useAvailability(params: { userId?: string; resourceId?: string; date?: string }) {
  return useQuery({
    queryKey: [...schedulingKeys.availability(), params],
    queryFn: () => get<{ availableSlots: Array<{ start: string; end: string }> }>('/scheduling/availability', params),
    enabled: !!params.date,
  });
}

export function useAvailabilityRules() {
  return useQuery({
    queryKey: schedulingKeys.availability(),
    queryFn: () => get<AvailabilityRule[]>('/scheduling/availability-rules'),
  });
}

// Resources Hooks
export function useResources(params?: { locationId?: string; type?: string }) {
  return useQuery({
    queryKey: [...schedulingKeys.resources(), params],
    queryFn: () => get<Resource[]>('/scheduling/resources', params),
  });
}
