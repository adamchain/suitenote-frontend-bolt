import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, put, patch, del } from './api';
import type { PaginationParams, MessageChannel, MessageStatus } from '@standard/shared';

// Query keys
export const emailKeys = {
  all: ['emails'] as const,
  messages: () => [...emailKeys.all, 'messages'] as const,
  messageList: (params: MessageListParams) => [...emailKeys.messages(), params] as const,
  message: (id: string) => [...emailKeys.messages(), id] as const,
  templates: () => [...emailKeys.all, 'templates'] as const,
  templateList: (channel?: MessageChannel) => [...emailKeys.templates(), channel] as const,
  template: (id: string) => [...emailKeys.templates(), id] as const,
  stats: () => [...emailKeys.all, 'stats'] as const,
  usage: () => [...emailKeys.stats(), 'usage'] as const,
};

// Types
export interface Message {
  _id: string;
  organizationId: string;
  channel: MessageChannel;
  recipientType: 'contact' | 'user' | 'external';
  contactId?: {
    _id: string;
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
    };
  };
  userId?: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  externalEmail?: string;
  externalPhone?: string;
  templateId?: {
    _id: string;
    name: string;
  };
  subject?: string;
  body: string;
  status: MessageStatus;
  sentAt?: string;
  deliveredAt?: string;
  readAt?: string;
  failedAt?: string;
  failureReason?: string;
  externalId?: string;
  sentBy?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  isAutomated: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MessageTemplate {
  _id: string;
  organizationId: string;
  name: string;
  channel: MessageChannel;
  subject?: string;
  body: string;
  variables: string[];
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface MessageListParams extends PaginationParams {
  channel?: MessageChannel;
  status?: MessageStatus;
  contactId?: string;
  isAutomated?: boolean;
}

export interface MessageListResponse {
  messages: Message[];
  total: number;
}

export interface SendMessageInput {
  channel: MessageChannel;
  recipientType: 'contact' | 'user' | 'external';
  contactId?: string;
  userId?: string;
  externalEmail?: string;
  externalPhone?: string;
  templateId?: string;
  subject?: string;
  body?: string;
  templateVariables?: Record<string, string>;
  replyTo?: string;
  metadata?: Record<string, unknown>;
}

export interface CreateTemplateInput {
  name: string;
  channel: MessageChannel;
  subject?: string;
  body: string;
  variables?: string[];
}

export interface UpdateTemplateInput extends Partial<CreateTemplateInput> {
  id: string;
  isActive?: boolean;
}

export interface UsageStats {
  emails: number;
  sms: number;
  emailLimit: number;
  smsLimit: number;
  emailPercentUsed: number;
  smsPercentUsed: number;
}

// ============ Messages ============

export function useMessages(params: MessageListParams = {}) {
  return useQuery({
    queryKey: emailKeys.messageList(params),
    queryFn: () => get<MessageListResponse>('/communication/messages', params),
  });
}

export function useMessage(id: string) {
  return useQuery({
    queryKey: emailKeys.message(id),
    queryFn: () => get<Message>(`/communication/messages/${id}`),
    enabled: !!id,
  });
}

export function useSendMessage() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: SendMessageInput) =>
      post<Message>('/communication/messages', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: emailKeys.messages() });
      queryClient.invalidateQueries({ queryKey: emailKeys.usage() });
    },
  });
}

// ============ Templates ============

export function useEmailTemplates(channel?: MessageChannel, activeOnly?: boolean) {
  return useQuery({
    queryKey: emailKeys.templateList(channel),
    queryFn: () => get<MessageTemplate[]>('/communication/templates', { channel, activeOnly }),
  });
}

export function useEmailTemplate(id: string) {
  return useQuery({
    queryKey: emailKeys.template(id),
    queryFn: () => get<MessageTemplate>(`/communication/templates/${id}`),
    enabled: !!id,
  });
}

export function useCreateTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateTemplateInput) =>
      post<MessageTemplate>('/communication/templates', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: emailKeys.templates() });
    },
  });
}

export function useUpdateTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: UpdateTemplateInput) =>
      patch<MessageTemplate>(`/communication/templates/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: emailKeys.templates() });
      queryClient.setQueryData(emailKeys.template(data._id), data);
    },
  });
}

export function useDeleteTemplate() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/communication/templates/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: emailKeys.templates() });
    },
  });
}

// ============ Stats ============

export function useEmailUsage() {
  return useQuery({
    queryKey: emailKeys.usage(),
    queryFn: () => get<UsageStats>('/communication/stats/usage'),
  });
}

export function useEmailStats() {
  return useQuery({
    queryKey: emailKeys.stats(),
    queryFn: async () => {
      const [byChannel, byStatus] = await Promise.all([
        get<Record<string, number>>('/communication/stats/by-channel'),
        get<Record<string, number>>('/communication/stats/by-status'),
      ]);
      return { byChannel, byStatus };
    },
  });
}

// ============ Inbound Emails (Inbox/Replies) ============

export const inboxKeys = {
  all: ['inbox'] as const,
  list: (params?: InboxListParams) => [...inboxKeys.all, 'list', params] as const,
  detail: (id: string) => [...inboxKeys.all, 'detail', id] as const,
  thread: (messageId: string) => [...inboxKeys.all, 'thread', messageId] as const,
  unreadCount: () => [...inboxKeys.all, 'unread-count'] as const,
};

export interface InboundEmail {
  _id: string;
  organizationId: string;
  messageId: string;
  from: string;
  fromName?: string;
  to: string;
  cc?: string;
  subject: string;
  textBody?: string;
  htmlBody?: string;
  strippedTextReply?: string;
  originalMessageId?: {
    _id: string;
    subject: string;
    sentBy?: string;
    createdAt: string;
  };
  contactId?: {
    _id: string;
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
    };
  };
  attachments?: {
    name: string;
    contentType: string;
    contentLength: number;
  }[];
  status: 'received' | 'processed' | 'failed';
  createdAt: string;
  updatedAt: string;
}

export interface InboxListParams extends PaginationParams {
  contactId?: string;
  status?: string;
}

export interface InboxListResponse {
  emails: InboundEmail[];
  total: number;
}

export interface ConversationThread {
  original: Message | null;
  replies: InboundEmail[];
}

export function useInbox(params: InboxListParams = {}) {
  return useQuery({
    queryKey: inboxKeys.list(params),
    queryFn: () => get<InboxListResponse>('/inbound-emails', params),
  });
}

export function useInboundEmail(id: string) {
  return useQuery({
    queryKey: inboxKeys.detail(id),
    queryFn: () => get<InboundEmail>(`/inbound-emails/${id}`),
    enabled: !!id,
  });
}

export function useConversationThread(messageId: string) {
  return useQuery({
    queryKey: inboxKeys.thread(messageId),
    queryFn: () => get<ConversationThread>(`/inbound-emails/thread/${messageId}`),
    enabled: !!messageId,
  });
}

export function useUnreadInboxCount() {
  return useQuery({
    queryKey: inboxKeys.unreadCount(),
    queryFn: () => get<{ count: number }>('/inbound-emails/stats/unread-count'),
    refetchInterval: 60000, // Refresh every minute
  });
}

export function useMarkEmailAsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (emailId: string) => post(`/inbound-emails/${emailId}/read`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxKeys.unreadCount() });
      queryClient.invalidateQueries({ queryKey: inboxKeys.all });
    },
  });
}

export function useMarkAllEmailsAsRead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => post<{ count: number }>('/inbound-emails/mark-all-read'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: inboxKeys.unreadCount() });
      queryClient.invalidateQueries({ queryKey: inboxKeys.all });
    },
  });
}

// ============ Gmail Integration ============

export const gmailKeys = {
  all: ['gmail'] as const,
  status: () => [...gmailKeys.all, 'status'] as const,
  threads: (params?: { page?: number; limit?: number; contactId?: string }) => [...gmailKeys.all, 'threads', params] as const,
  thread: (threadId: string) => [...gmailKeys.all, 'thread', threadId] as const,
};

export interface GmailConnectionStatus {
  connected: boolean;
  email?: string;
  connectedAt?: string;
  lastSyncAt?: string;
  emailSignature?: string;
}

export function useGmailStatus() {
  return useQuery({
    queryKey: gmailKeys.status(),
    queryFn: () => get<GmailConnectionStatus>('/email/google/status'),
  });
}

export function useConnectGmail() {
  return useMutation({
    mutationFn: async (redirectUrl?: string) => {
      const params = redirectUrl ? `?redirect=${encodeURIComponent(redirectUrl)}` : '';
      const response = await get<{ authUrl: string }>(`/email/google/connect${params}`);
      return response;
    },
  });
}

export function useDisconnectGmail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: () => del<{ message: string }>('/email/google/disconnect'),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gmailKeys.status() });
    },
  });
}

export function useUpdateEmailSignature() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (emailSignature: string) =>
      put<{ emailSignature: string }>('/email/google/signature', { emailSignature }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gmailKeys.status() });
    },
  });
}

// Gmail Inbox
export interface GmailInboxEmail {
  _id: string;
  messageId: string;
  from: string;
  fromName?: string;
  to: string;
  subject: string;
  textBody?: string;
  htmlBody?: string;
  contactId?: {
    _id: string;
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
    };
  };
  status: string;
  createdAt: string;
  metadata?: {
    gmailId?: string;
    threadId?: string;
    receivedAt?: string;
  };
}

export interface GmailInboxResponse {
  emails: GmailInboxEmail[];
  total: number;
}

export interface GmailSyncResult {
  synced: number;
  newContacts: number;
  errors: string[];
}

export function useGmailInbox(params: { page?: number; limit?: number; contactId?: string } = {}) {
  return useQuery({
    queryKey: [...gmailKeys.all, 'inbox', params],
    queryFn: () => get<GmailInboxResponse>('/email/google/inbox', params),
  });
}

export function useSyncGmail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (options?: { maxResults?: number; query?: string }) =>
      post<GmailSyncResult>('/email/google/sync', options || {}),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gmailKeys.all });
    },
  });
}

export function useSendGmail() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: { to: string; subject: string; body: string; cc?: string; threadId?: string; contactId?: string }) =>
      post<{ messageId: string; threadId: string }>('/email/google/send', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: gmailKeys.all });
    },
  });
}

// Gmail Threads
export interface GmailThread {
  threadId: string;
  subject: string;
  snippet: string;
  messageCount: number;
  lastMessageAt: string;
  hasUnread?: boolean;
  pinned?: boolean;
  pinnedAt?: string | null;
  lastMessage: GmailInboxEmail & {
    contact: {
      _id: string;
      attributes: {
        firstName?: string;
        lastName?: string;
        email?: string;
      };
    } | null;
  };
  contact: {
    _id: string;
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
    };
  } | null;
  participants: string[];
  pinned?: boolean;
  pinnedAt?: string;
}

export interface GmailThreadsResponse {
  threads: GmailThread[];
  total: number;
}

export interface GmailThreadMessage {
  _id: string;
  messageId: string;
  threadId: string;
  from: string;
  fromName?: string;
  to: string;
  subject: string;
  textBody?: string;
  htmlBody?: string;
  direction: 'inbound' | 'outbound';
  status: string;
  createdAt: string;
  receivedAt?: string; // Actual email timestamp
  contactId?: {
    _id: string;
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
    };
  };
  metadata?: {
    gmailId?: string;
    replyToEmail?: string;
    contactMatchedBy?: string;
  };
}

export interface GmailThreadMessagesResponse {
  messages: GmailThreadMessage[];
  contact: {
    _id: string;
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
    };
  } | null;
}

export function useGmailThreads(params: { page?: number; limit?: number; contactId?: string } = {}) {
  return useQuery({
    queryKey: gmailKeys.threads(params),
    queryFn: () => get<GmailThreadsResponse>('/email/google/threads', params),
  });
}

export function useGmailThread(threadId: string) {
  return useQuery({
    queryKey: gmailKeys.thread(threadId),
    queryFn: () => get<GmailThreadMessagesResponse>(`/email/google/threads/${threadId}`),
    enabled: !!threadId,
  });
}

export function usePinThread() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ threadId, pinned }: { threadId: string; pinned: boolean }) =>
      post<{ pinned: boolean; pinnedAt: string | null }>(`/email/google/threads/${threadId}/pin`, { pinned }),
    onMutate: async ({ threadId, pinned }) => {
      // Cancel any outgoing refetches to avoid overwriting optimistic update
      await queryClient.cancelQueries({ queryKey: gmailKeys.all });

      // Snapshot all thread queries for rollback
      const previousQueries = queryClient.getQueriesData<GmailThreadsResponse>({
        queryKey: ['gmail', 'threads'],
      });

      // Optimistically update all cached thread queries
      queryClient.setQueriesData<GmailThreadsResponse>(
        { queryKey: ['gmail', 'threads'] },
        (old) => {
          if (!old) return old;
          const pinnedAt = pinned ? new Date().toISOString() : null;
          const updatedThreads = old.threads.map((thread) =>
            thread.threadId === threadId
              ? { ...thread, pinned, pinnedAt }
              : thread
          );
          // Re-sort: pinned first (most recently pinned first), then unpinned by lastMessageAt
          updatedThreads.sort((a, b) => {
            if (a.pinned && !b.pinned) return -1;
            if (!a.pinned && b.pinned) return 1;
            if (a.pinned && b.pinned) {
              return new Date(b.pinnedAt || 0).getTime() - new Date(a.pinnedAt || 0).getTime();
            }
            return new Date(b.lastMessageAt).getTime() - new Date(a.lastMessageAt).getTime();
          });
          return { ...old, threads: updatedThreads };
        }
      );

      return { previousQueries };
    },
    onError: (_err, _variables, context) => {
      // Rollback to previous state on error
      if (context?.previousQueries) {
        context.previousQueries.forEach(([queryKey, data]) => {
          queryClient.setQueryData(queryKey, data);
        });
      }
    },
    onSettled: () => {
      // Refetch to ensure consistency with server state
      queryClient.invalidateQueries({ queryKey: ['gmail', 'threads'] });
    },
  });
}

// Gmail Sent Emails
export interface GmailSentEmail {
  _id: string;
  messageId: string;
  threadId?: string;
  from: string;
  fromName?: string;
  to: string;
  cc?: string;
  subject: string;
  textBody?: string;
  htmlBody?: string;
  contactId?: {
    _id: string;
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
    };
  };
  direction: 'outbound';
  status: string;
  createdAt: string;
  receivedAt?: string; // Actual send timestamp
  metadata?: {
    gmailId?: string;
    sentAt?: string;
  };
}

export interface GmailSentResponse {
  emails: GmailSentEmail[];
  total: number;
}

export function useGmailSent(params: { page?: number; limit?: number; contactId?: string } = {}) {
  return useQuery({
    queryKey: [...gmailKeys.all, 'sent', params],
    queryFn: () => get<GmailSentResponse>('/email/google/sent', params),
  });
}
