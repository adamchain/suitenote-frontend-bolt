import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del } from './api';

// Query keys
export const emailListKeys = {
  all: ['email-lists'] as const,
  lists: () => [...emailListKeys.all, 'list'] as const,
  details: () => [...emailListKeys.all, 'detail'] as const,
  detail: (id: string) => [...emailListKeys.details(), id] as const,
  emails: (id: string) => [...emailListKeys.detail(id), 'emails'] as const,
  preview: (id: string) => [...emailListKeys.detail(id), 'preview'] as const,
};

// Types
export interface EmailListMember {
  type: 'contact' | 'external';
  contactId?: string;
  email?: string;
  name?: string;
  addedAt: string;
  contact?: {
    _id: string;
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
    };
  };
}

export interface EmailListDynamicFilters {
  contactType?: string;
  status?: string;
  tags?: string[];
}

export interface EmailList {
  _id: string;
  organizationId: string;
  name: string;
  description?: string;
  color?: string;
  members: EmailListMember[];
  memberCount: number;
  isDynamic: boolean;
  dynamicFilters?: EmailListDynamicFilters;
  createdBy: string;
  lastUsedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateEmailListInput {
  name: string;
  description?: string;
  color?: string;
  members?: Array<{
    type: 'contact' | 'external';
    contactId?: string;
    email?: string;
    name?: string;
  }>;
  isDynamic?: boolean;
  dynamicFilters?: EmailListDynamicFilters;
}

export interface UpdateEmailListInput {
  name?: string;
  description?: string;
  color?: string;
  isDynamic?: boolean;
  dynamicFilters?: EmailListDynamicFilters;
}

export interface AddMembersInput {
  members: Array<{
    type: 'contact' | 'external';
    contactId?: string;
    email?: string;
    name?: string;
  }>;
}

export interface RemoveMembersInput {
  contactIds?: string[];
  emails?: string[];
}

export interface EmailListPreview {
  count: number;
  contacts: Array<{
    _id: string;
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
    };
    contactType?: string;
    status?: string;
  }>;
}

export interface EmailListEmails {
  emails: Array<{
    email: string;
    name?: string;
    contactId?: string;
  }>;
  count: number;
}

// ============ Email Lists ============

export function useEmailLists() {
  return useQuery({
    queryKey: emailListKeys.lists(),
    queryFn: () => get<EmailList[]>('/email-lists'),
  });
}

export function useEmailList(id: string) {
  return useQuery({
    queryKey: emailListKeys.detail(id),
    queryFn: () => get<EmailList>(`/email-lists/${id}`),
    enabled: !!id,
  });
}

export function useCreateEmailList() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateEmailListInput) =>
      post<EmailList>('/email-lists', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: emailListKeys.lists() });
    },
  });
}

export function useUpdateEmailList() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: UpdateEmailListInput & { id: string }) =>
      patch<EmailList>(`/email-lists/${id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: emailListKeys.lists() });
      queryClient.setQueryData(emailListKeys.detail(data._id), data);
    },
  });
}

export function useDeleteEmailList() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/email-lists/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: emailListKeys.lists() });
    },
  });
}

// ============ Member Management ============

export function useAddEmailListMembers() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, members }: { id: string } & AddMembersInput) =>
      post<EmailList>(`/email-lists/${id}/members`, { members }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: emailListKeys.lists() });
      queryClient.setQueryData(emailListKeys.detail(data._id), data);
    },
  });
}

export function useRemoveEmailListMembers() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ id, ...data }: { id: string } & RemoveMembersInput) =>
      del<EmailList>(`/email-lists/${id}/members`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: emailListKeys.lists() });
      queryClient.setQueryData(emailListKeys.detail(data._id), data);
    },
  });
}

// ============ Preview & Emails ============

export function useEmailListPreview(id: string) {
  return useQuery({
    queryKey: emailListKeys.preview(id),
    queryFn: () => post<EmailListPreview>(`/email-lists/${id}/preview`, {}),
    enabled: !!id,
  });
}

export function useEmailListEmails(id: string) {
  return useQuery({
    queryKey: emailListKeys.emails(id),
    queryFn: () => get<EmailListEmails>(`/email-lists/${id}/emails`),
    enabled: !!id,
  });
}
