import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, put, patch, del } from './api';
import type { Contact, ContactNote, ContactLifecycleConfig, PaginationParams, ResponseMeta } from '@standard/shared';

// Query keys
export const contactKeys = {
  all: ['contacts'] as const,
  lists: () => [...contactKeys.all, 'list'] as const,
  list: (params: ContactListParams) => [...contactKeys.lists(), params] as const,
  details: () => [...contactKeys.all, 'detail'] as const,
  detail: (id: string) => [...contactKeys.details(), id] as const,
  notes: (id: string) => [...contactKeys.detail(id), 'notes'] as const,
  lifecycle: () => [...contactKeys.all, 'lifecycle'] as const,
};

// Types
export interface ContactListParams extends PaginationParams {
  search?: string;
  contactType?: string;
  status?: string;
}

export interface ContactListResponse {
  contacts: Contact[];
  meta: ResponseMeta;
}

export interface CreateContactInput {
  contactType: string;
  status?: string;
  attributes: {
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    company?: string;
    address?: {
      street1: string;
      street2?: string;
      city: string;
      state: string;
      postalCode: string;
      country: string;
    };
    customFields?: Record<string, unknown>;
  };
}

export interface UpdateContactInput extends Partial<CreateContactInput> {
  _id: string;
}

// Hooks
export function useContacts(params: ContactListParams = {}) {
  return useQuery({
    queryKey: contactKeys.list(params),
    queryFn: () => get<ContactListResponse>('/contacts', params),
  });
}

export function useContact(id: string) {
  return useQuery({
    queryKey: contactKeys.detail(id),
    queryFn: () => get<Contact>(`/contacts/${id}`),
    enabled: !!id,
  });
}

export function useContactNotes(contactId: string) {
  return useQuery({
    queryKey: contactKeys.notes(contactId),
    queryFn: () => get<ContactNote[]>(`/contacts/${contactId}/notes`),
    enabled: !!contactId,
  });
}

export function useContactLifecycleConfigs() {
  return useQuery({
    queryKey: contactKeys.lifecycle(),
    queryFn: () => get<ContactLifecycleConfig[]>('/contacts/lifecycle-configs'),
  });
}

export interface CreateContactLifecycleConfigInput {
  contactType: string;
  states: Array<{
    name: string;
    label: string;
    order: number;
    isInitial: boolean;
    isFinal: boolean;
    allowedTransitions: string[];
  }>;
}

export function useCreateContactLifecycleConfig() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateContactLifecycleConfigInput) =>
      put<ContactLifecycleConfig>(`/contacts/lifecycle-configs/${data.contactType}`, { states: data.states }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactKeys.lifecycle() });
    },
  });
}

export function useCreateContact() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateContactInput) => post<Contact>('/contacts', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() });
    },
  });
}

export function useUpdateContact() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateContactInput) => patch<Contact>(`/contacts/${_id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() });
      queryClient.setQueryData(contactKeys.detail(data._id), data);
    },
  });
}

export function useDeleteContact() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/contacts/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() });
    },
  });
}

export function useTransitionContactStatus() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ contactId, newStatus }: { contactId: string; newStatus: string }) =>
      patch<Contact>(`/contacts/${contactId}/status`, { status: newStatus }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() });
      queryClient.setQueryData(contactKeys.detail(data._id), data);
    },
  });
}

export function useAddContactNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ contactId, content, isInternal = true }: { contactId: string; content: string; isInternal?: boolean }) =>
      post<ContactNote>(`/contacts/${contactId}/notes`, { content, isInternal }),
    onSuccess: (_, { contactId }) => {
      queryClient.invalidateQueries({ queryKey: contactKeys.notes(contactId) });
    },
  });
}

export interface BulkCreateContactInput {
  contactType: string;
  status?: string;
  attributes: {
    firstName: string;
    lastName: string;
    email?: string;
    phone?: string;
    company?: string;
    address?: {
      street1: string;
      street2?: string;
      city: string;
      state: string;
      postalCode: string;
      country: string;
    };
  };
}

export function useBulkCreateContacts() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (contacts: BulkCreateContactInput[]) => post<{ created: number; failed: number }>('/contacts/bulk', { contacts }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() });
    },
  });
}

// Background import types and hooks for large datasets
export interface ImportContactInput {
  firstName?: string;
  lastName?: string;
  email?: string;
  phone?: string;
  contactType?: string;
  attributes?: {
    firstName?: string;
    lastName?: string;
    email?: string;
    phone?: string;
    company?: string;
    address?: {
      street1?: string;
      street2?: string;
      city?: string;
      state?: string;
      postalCode?: string;
      country?: string;
    };
    customFields?: Record<string, unknown>;
  };
}

export interface ImportJobOptions {
  contactType?: string;
  skipDuplicates?: boolean;
  updateExisting?: boolean;
}

export interface ImportJobResponse {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  totalRecords: number;
  message: string;
}

export interface ImportJobStatus {
  id: string;
  status: 'pending' | 'processing' | 'completed' | 'failed';
  totalRecords: number;
  processedRecords: number;
  successCount: number;
  failureCount: number;
  errors: Array<{ row: number; message: string }>;
  progress: number;
  startedAt?: string;
  completedAt?: string;
  createdAt: string;
}

// Create a background import job (for large datasets, no size limit)
export function useImportContacts() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ contacts, options }: { contacts: ImportContactInput[]; options?: ImportJobOptions }) =>
      post<ImportJobResponse>('/contacts/import', { contacts, options }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactKeys.lists() });
    },
  });
}

// Get import job status
export function useImportJobStatus(jobId: string | null) {
  return useQuery({
    queryKey: ['importJob', jobId],
    queryFn: () => get<ImportJobStatus>(`/contacts/import/${jobId}`),
    enabled: !!jobId,
    refetchInterval: (query) => {
      // Poll every 2 seconds while processing
      const data = query.state.data;
      if (data && (data.status === 'pending' || data.status === 'processing')) {
        return 2000;
      }
      return false;
    },
  });
}

// List import jobs
export function useImportJobs(status?: string) {
  return useQuery({
    queryKey: ['importJobs', status],
    queryFn: () => get<ImportJobStatus[]>('/contacts/imports', status ? { status } : {}),
  });
}

// ==========================================
// RELATIONSHIP HOOKS
// ==========================================

export interface Relationship {
  _id: string;
  organizationId: string;
  fromEntityType: string;
  fromEntityId: string;
  toEntityType: string;
  toEntityId: string;
  relationshipType: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  updatedAt: string;
}

export interface CreateRelationshipInput {
  toEntityType: string;
  toEntityId: string;
  relationshipType: string;
  metadata?: Record<string, unknown>;
}

// Get relationships for a contact
export function useContactRelationships(contactId: string) {
  return useQuery({
    queryKey: [...contactKeys.detail(contactId), 'relationships'],
    queryFn: () => get<Relationship[]>(`/contacts/${contactId}/relationships`),
    enabled: !!contactId,
  });
}

// Create relationship
export function useCreateContactRelationship() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ contactId, ...data }: CreateRelationshipInput & { contactId: string }) =>
      post<Relationship>(`/contacts/${contactId}/relationships`, data),
    onSuccess: (_, { contactId }) => {
      queryClient.invalidateQueries({ queryKey: [...contactKeys.detail(contactId), 'relationships'] });
    },
  });
}

// Delete relationship
export function useDeleteContactRelationship() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ relationshipId }: { relationshipId: string; contactId: string }) =>
      del<void>(`/contacts/relationships/${relationshipId}`),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: [...contactKeys.detail(variables.contactId), 'relationships'] });
    },
  });
}

// ==========================================
// CONTACT GROUPS HOOKS
// ==========================================

export interface ContactGroup {
  _id: string;
  organizationId: string;
  name: string;
  description?: string;
  color?: string;
  contactIds: string[];
  contactCount: number;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface CreateContactGroupInput {
  name: string;
  description?: string;
  color?: string;
  contactIds?: string[];
}

export interface UpdateContactGroupInput {
  _id: string;
  name?: string;
  description?: string;
  color?: string;
}

export const contactGroupKeys = {
  all: ['contactGroups'] as const,
  lists: () => [...contactGroupKeys.all, 'list'] as const,
  detail: (id: string) => [...contactGroupKeys.all, 'detail', id] as const,
  members: (id: string) => [...contactGroupKeys.detail(id), 'members'] as const,
};

// Get all contact groups
export function useContactGroups() {
  return useQuery({
    queryKey: contactGroupKeys.lists(),
    queryFn: () => get<ContactGroup[]>('/contacts/groups'),
  });
}

// Get single contact group
export function useContactGroup(id: string) {
  return useQuery({
    queryKey: contactGroupKeys.detail(id),
    queryFn: () => get<ContactGroup>(`/contacts/groups/${id}`),
    enabled: !!id,
  });
}

// Get contacts in a group
export function useContactGroupMembers(groupId: string, params: ContactListParams = {}) {
  return useQuery({
    queryKey: [...contactGroupKeys.members(groupId), params],
    queryFn: () => get<ContactListResponse>(`/contacts/groups/${groupId}/members`, params),
    enabled: !!groupId,
  });
}

// Create contact group
export function useCreateContactGroup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateContactGroupInput) =>
      post<ContactGroup>('/contacts/groups', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.lists() });
    },
  });
}

// Update contact group
export function useUpdateContactGroup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateContactGroupInput) =>
      patch<ContactGroup>(`/contacts/groups/${_id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.lists() });
      queryClient.setQueryData(contactGroupKeys.detail(data._id), data);
    },
  });
}

// Delete contact group
export function useDeleteContactGroup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (id: string) => del<void>(`/contacts/groups/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.lists() });
    },
  });
}

// Add contacts to group
export function useAddContactsToGroup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ groupId, contactIds }: { groupId: string; contactIds: string[] }) =>
      post<ContactGroup>(`/contacts/groups/${groupId}/members`, { contactIds }),
    onSuccess: (_, { groupId }) => {
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.lists() });
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.detail(groupId) });
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.members(groupId) });
    },
  });
}

// Remove contacts from group
export function useRemoveContactsFromGroup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ groupId, contactIds }: { groupId: string; contactIds: string[] }) =>
      del<void>(`/contacts/groups/${groupId}/members`, { contactIds }),
    onSuccess: (_, { groupId }) => {
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.lists() });
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.detail(groupId) });
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.members(groupId) });
    },
  });
}

// Import contacts directly to a group
export function useImportContactsToGroup() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ groupId, contacts, options }: {
      groupId: string;
      contacts: ImportContactInput[];
      options?: ImportJobOptions;
    }) =>
      post<ImportJobResponse>(`/contacts/groups/${groupId}/import`, { contacts, options }),
    onSuccess: (_, { groupId }) => {
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.lists() });
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.detail(groupId) });
      queryClient.invalidateQueries({ queryKey: contactGroupKeys.members(groupId) });
    },
  });
}
