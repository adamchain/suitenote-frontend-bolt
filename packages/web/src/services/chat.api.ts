import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del } from './api';
import api from './api';
import type { ApiResponse } from '@standard/shared';

// Types
export interface ChatChannel {
  _id: string;
  id: string;
  name: string;
  description?: string;
  type: 'public' | 'private' | 'direct';
  members: Array<{
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  }>;
  createdBy: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  isArchived: boolean;
  lastMessageAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ChatMessage {
  _id: string;
  id: string;
  channelId: string;
  senderId: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  content: string;
  attachments?: Array<{
    name: string;
    url: string;
    type: string;
    size: number;
  }>;
  replyToId?: ChatMessage;
  reactions?: Array<{
    emoji: string;
    users: string[];
  }>;
  isEdited: boolean;
  editedAt?: string;
  isDeleted: boolean;
  createdAt: string;
  updatedAt: string;
}

// Channels API
export function useChannels(type?: 'public' | 'private' | 'direct') {
  return useQuery({
    queryKey: ['chat-channels', type],
    queryFn: async () => {
      const params = type ? `?type=${type}` : '';
      const response = await get<ChatChannel[]>(`/chat/channels${params}`);
      return response;
    },
  });
}

export function useChannel(channelId: string | undefined) {
  return useQuery({
    queryKey: ['chat-channel', channelId],
    queryFn: async () => {
      if (!channelId) throw new Error('Channel ID is required');
      const response = await get<ChatChannel>(`/chat/channels/${channelId}`);
      return response ?? null;
    },
    enabled: !!channelId,
  });
}

export function useCreateChannel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: {
      name: string;
      description?: string;
      type: 'public' | 'private';
      members?: string[];
    }) => {
      const response = await post<ChatChannel>('/chat/channels', data);
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat-channels'] });
    },
  });
}

export function useCreateDirectChannel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (userId: string) => {
      const response = await post<ChatChannel>('/chat/channels/direct', { userId });
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat-channels'] });
    },
  });
}

export function useArchiveChannel() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (channelId: string) => {
      const response = await post<ChatChannel>(`/chat/channels/${channelId}/archive`, {});
      return response;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat-channels'] });
    },
  });
}

export function useAddChannelMember() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({ channelId, userId }: { channelId: string; userId: string }) => {
      const response = await post<ChatChannel>(`/chat/channels/${channelId}/members`, { userId });
      return response;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['chat-channels'] });
      queryClient.invalidateQueries({ queryKey: ['chat-channel', variables.channelId] });
    },
  });
}

// Messages API
export function useMessages(channelId: string | undefined, options?: { limit?: number }) {
  return useQuery({
    queryKey: ['chat-messages', channelId],
    queryFn: async () => {
      if (!channelId) throw new Error('Channel ID is required');
      const params = options?.limit ? `?limit=${options.limit}` : '';
      const response = await get<ChatMessage[]>(`/chat/channels/${channelId}/messages${params}`);
      return response ?? [];
    },
    enabled: !!channelId,
    refetchInterval: 5000, // Poll every 5 seconds for new messages
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      channelId,
      content,
      replyToId,
      attachments,
    }: {
      channelId: string;
      content: string;
      replyToId?: string;
      attachments?: Array<{ name: string; url: string; type: string; size: number }>;
    }) => {
      const response = await post<ChatMessage>(`/chat/channels/${channelId}/messages`, {
        content,
        replyToId,
        attachments,
      });
      return response;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['chat-messages', variables.channelId] });
      queryClient.invalidateQueries({ queryKey: ['chat-channels'] });
    },
  });
}

export function useEditMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      messageId,
      content,
    }: {
      messageId: string;
      content: string;
      channelId: string;
    }) => {
      const response = await patch<ChatMessage>(`/chat/messages/${messageId}`, { content });
      return response;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['chat-messages', variables.channelId] });
    },
  });
}

export function useDeleteMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      messageId,
    }: {
      messageId: string;
      channelId: string;
    }) => {
      await del(`/chat/messages/${messageId}`);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['chat-messages', variables.channelId] });
    },
  });
}

export function useAddReaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      messageId,
      emoji,
    }: {
      messageId: string;
      emoji: string;
      channelId: string;
    }) => {
      const response = await post<ChatMessage>(`/chat/messages/${messageId}/reactions`, { emoji });
      return response;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['chat-messages', variables.channelId] });
    },
  });
}

export function useRemoveReaction() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async ({
      messageId,
      emoji,
    }: {
      messageId: string;
      emoji: string;
      channelId: string;
    }) => {
      await del(`/chat/messages/${messageId}/reactions/${encodeURIComponent(emoji)}`);
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['chat-messages', variables.channelId] });
    },
  });
}

// Unread message counts
export interface UnreadCounts {
  total: number;
  channels: Record<string, number>;
  latestSenders: Record<string, { odId: string; firstName: string; lastName: string }>;
  channelNames: Record<string, string>;
}

export function useUnreadCounts() {
  return useQuery({
    queryKey: ['chat-unread-counts'],
    queryFn: async () => {
      try {
        const response = await get<UnreadCounts>('/chat/unread');
        return response;
      } catch {
        // If endpoint doesn't exist, return empty counts
        return { total: 0, channels: {}, latestSenders: {}, channelNames: {} };
      }
    },
    refetchInterval: 10000, // Poll every 10 seconds
    staleTime: 5000,
  });
}

export function useMarkChannelRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (channelId: string) => {
      await post(`/chat/channels/${channelId}/read`, {});
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['chat-unread-counts'] });
    },
  });
}

// Upload chat attachment
export interface UploadedAttachment {
  name: string;
  url: string;
  type: string;
  size: number;
}

export async function uploadChatAttachment(file: File): Promise<UploadedAttachment> {
  const formData = new FormData();
  formData.append('file', file);

  const response = await api.post<ApiResponse<UploadedAttachment>>('/chat/attachments', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });

  if (!response.data.success || !response.data.data) {
    throw new Error(response.data.error?.message || 'Failed to upload attachment');
  }

  return response.data.data;
}
