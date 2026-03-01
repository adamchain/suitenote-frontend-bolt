import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del } from './api';
import type { Meeting as BaseMeeting, MeetingStatus, MeetingType, MeetingAttendee, MeetingAgendaItem, MeetingActionItem, PaginationParams, ResponseMeta } from '@standard/shared';

// Extended Meeting type with populated references for frontend use
export interface Meeting extends BaseMeeting {
  host?: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  contact?: {
    _id: string;
    attributes: {
      firstName: string;
      lastName: string;
      email?: string;
    };
  };
  lead?: {
    _id: string;
    attributes: {
      firstName: string;
      lastName: string;
      email?: string;
    };
  };
}

// Re-export types for convenience
export type { MeetingAgendaItem, MeetingActionItem };

// Query keys
export const meetingKeys = {
  all: ['meetings'] as const,
  lists: () => [...meetingKeys.all, 'list'] as const,
  list: (params: MeetingListParams) => [...meetingKeys.lists(), params] as const,
  details: () => [...meetingKeys.all, 'detail'] as const,
  detail: (id: string) => [...meetingKeys.details(), id] as const,
  myMeetings: (status?: MeetingStatus) => [...meetingKeys.all, 'my-meetings', status] as const,
  upcoming: () => [...meetingKeys.all, 'upcoming'] as const,
  today: () => [...meetingKeys.all, 'today'] as const,
  stats: () => [...meetingKeys.all, 'stats'] as const,
};

// Types
export interface MeetingListParams extends PaginationParams {
  search?: string;
  status?: MeetingStatus;
  type?: MeetingType;
  hostId?: string;
  contactId?: string;
  leadId?: string;
  startAfter?: string;
  startBefore?: string;
}

export interface MeetingListResponse {
  meetings: Meeting[];
  meta: ResponseMeta;
}

export interface CreateMeetingInput {
  title: string;
  description?: string;
  startTime?: string; // Optional for impromptu meetings
  endTime?: string; // Optional for impromptu meetings
  location?: string;
  meetingLink?: string;
  type?: MeetingType;
  hostId?: string;
  attendees?: MeetingAttendee[];
  contactId?: string;
  leadId?: string;
  taskId?: string;
  agenda?: MeetingAgendaItem[];
  actionItems?: MeetingActionItem[];
  notes?: string;
  summary?: string;
  reminder?: number;
  templateId?: string;
  metadata?: Record<string, unknown>;
}

export interface UpdateMeetingInput {
  _id: string;
  title?: string;
  description?: string;
  startTime?: string;
  endTime?: string;
  location?: string;
  meetingLink?: string;
  type?: MeetingType;
  attendees?: MeetingAttendee[];
  agenda?: MeetingAgendaItem[];
  actionItems?: MeetingActionItem[];
  notes?: string;
  summary?: string;
  reminder?: number;
}

// Hooks
export function useMeetings(params: MeetingListParams = {}) {
  return useQuery({
    queryKey: meetingKeys.list(params),
    queryFn: () => get<MeetingListResponse>('/meetings', params),
  });
}

export function useMyMeetings(status?: MeetingStatus) {
  return useQuery({
    queryKey: meetingKeys.myMeetings(status),
    queryFn: () => get<MeetingListResponse>('/meetings/my', { status }),
  });
}

export function useUpcomingMeetings(limit = 10) {
  return useQuery({
    queryKey: meetingKeys.upcoming(),
    queryFn: () => get<Meeting[]>('/meetings/upcoming', { limit }),
  });
}

export function useTodaysMeetings() {
  return useQuery({
    queryKey: meetingKeys.today(),
    queryFn: () => get<Meeting[]>('/meetings/today'),
  });
}

export function useMeeting(id: string) {
  return useQuery({
    queryKey: meetingKeys.detail(id),
    queryFn: () => get<Meeting>(`/meetings/${id}`),
    enabled: !!id,
  });
}

export function useCreateMeeting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateMeetingInput) => post<Meeting>('/meetings', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: meetingKeys.all });
    },
  });
}

export function useUpdateMeeting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateMeetingInput) => patch<Meeting>(`/meetings/${_id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: meetingKeys.all });
      queryClient.invalidateQueries({ queryKey: meetingKeys.detail(data._id) });
    },
  });
}

export function useStartMeeting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (meetingId: string) => post<Meeting>(`/meetings/${meetingId}/start`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: meetingKeys.all });
      queryClient.setQueryData(meetingKeys.detail(data._id), data);
    },
  });
}

export function useCompleteMeeting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (meetingId: string) => post<Meeting>(`/meetings/${meetingId}/complete`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: meetingKeys.all });
      queryClient.setQueryData(meetingKeys.detail(data._id), data);
    },
  });
}

export function useCancelMeeting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (meetingId: string) => post<Meeting>(`/meetings/${meetingId}/cancel`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: meetingKeys.all });
      queryClient.setQueryData(meetingKeys.detail(data._id), data);
    },
  });
}

export function useMarkNoShow() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (meetingId: string) => post<Meeting>(`/meetings/${meetingId}/no-show`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: meetingKeys.all });
      queryClient.setQueryData(meetingKeys.detail(data._id), data);
    },
  });
}

export function useDeleteMeeting() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (meetingId: string) => del(`/meetings/${meetingId}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: meetingKeys.all });
    },
  });
}

export function useMeetingStats() {
  return useQuery({
    queryKey: meetingKeys.stats(),
    queryFn: () => get<Record<string, number>>('/meetings/stats/by-status'),
  });
}

export function useGenerateMeetingSummary() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (meetingId: string) => post<{ summary: string; meeting: Meeting }>(`/meetings/${meetingId}/generate-summary`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: meetingKeys.all });
      queryClient.setQueryData(meetingKeys.detail(data.meeting._id), data.meeting);
    },
  });
}

// Generate instant Google Meet link
export function useGenerateGoogleMeetLink() {
  return useMutation({
    mutationFn: async () => {
      // Generate a unique meeting code similar to Google Meet format
      const characters = 'abcdefghijklmnopqrstuvwxyz';
      const generateSegment = (length: number) =>
        Array.from({ length }, () => characters.charAt(Math.floor(Math.random() * characters.length))).join('');

      // Format: xxx-xxxx-xxx (like Google Meet)
      const meetCode = `${generateSegment(3)}-${generateSegment(4)}-${generateSegment(3)}`;

      // In a real implementation, this would call Google Calendar API to create a real Meet link
      // For now, we generate a placeholder link that follows Google Meet URL format
      return { meetingLink: `https://meet.google.com/${meetCode}` };
    },
  });
}

// Create meeting and add to calendar (if scheduled)
export interface CreateMeetingWithCalendarInput extends CreateMeetingInput {
  addToCalendar?: boolean;
}

export function useCreateMeetingWithCalendar() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: CreateMeetingWithCalendarInput) => {
      const { addToCalendar, ...meetingData } = data;

      // Create the meeting first
      const meeting = await post<Meeting>('/meetings', meetingData);

      // If the meeting has a scheduled time and addToCalendar is true, create a calendar event
      if (addToCalendar && meetingData.startTime && meetingData.endTime) {
        try {
          await post('/events', {
            title: meetingData.title,
            description: meetingData.description || `Meeting: ${meetingData.title}`,
            startDate: meetingData.startTime,
            endDate: meetingData.endTime,
            allDay: false,
            location: meetingData.location,
            meetingLink: meetingData.meetingLink,
            // Link to meeting
            meetingId: meeting._id,
          });
        } catch (error) {
          console.error('Failed to add meeting to calendar:', error);
          // Don't fail the whole operation if calendar fails
        }
      }

      return meeting;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: meetingKeys.all });
      // Also invalidate calendar events
      queryClient.invalidateQueries({ queryKey: ['events'] });
    },
  });
}
