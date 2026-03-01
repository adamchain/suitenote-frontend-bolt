import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, put, del } from './api';
import type {
  Ticket as BaseTicket,
  TicketComment as BaseTicketComment,
  TicketChecklist,
  TicketActivity,
  TicketStatus,
  TicketPriority,
  TicketSource,
  PaginationParams,
  ResponseMeta,
} from '@standard/shared';

// Extended Ticket type with populated references
export interface Ticket extends BaseTicket {
  assignedToUser?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  createdByUser?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  team?: {
    _id: string;
    name: string;
    color?: string;
  };
  contact?: {
    _id: string;
    attributes: {
      firstName: string;
      lastName: string;
      email?: string;
      phone?: string;
    };
  };
  project?: {
    _id: string;
    name: string;
    status: string;
  };
}

export interface TicketComment extends BaseTicketComment {
  author?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
}

export interface TicketActivityWithActor extends TicketActivity {
  actor?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
}

// Query keys
export const ticketKeys = {
  all: ['tickets'] as const,
  lists: () => [...ticketKeys.all, 'list'] as const,
  list: (params: TicketListParams) => [...ticketKeys.lists(), params] as const,
  details: () => [...ticketKeys.all, 'detail'] as const,
  detail: (id: string) => [...ticketKeys.details(), id] as const,
  comments: (id: string) => [...ticketKeys.detail(id), 'comments'] as const,
  checklist: (id: string) => [...ticketKeys.detail(id), 'checklist'] as const,
  activity: (id: string) => [...ticketKeys.detail(id), 'activity'] as const,
  kanban: (params?: KanbanParams) => [...ticketKeys.all, 'kanban', params] as const,
  stats: () => [...ticketKeys.all, 'stats'] as const,
  categories: () => [...ticketKeys.all, 'categories'] as const,
};

// Types
export interface TicketListParams extends PaginationParams {
  status?: TicketStatus | TicketStatus[];
  priority?: TicketPriority;
  assignedTo?: string;
  teamId?: string;
  contactId?: string;
  projectId?: string;
  categoryId?: string;
  source?: TicketSource;
  search?: string;
  unassigned?: boolean;
  overdue?: boolean;
}

export interface KanbanParams {
  assignedTo?: string;
  teamId?: string;
}

export interface TicketListResponse {
  tickets: Ticket[];
  meta: ResponseMeta;
}

export interface TicketStats {
  open: number;
  inProgress: number;
  waiting: number;
  resolved: number;
  closed: number;
  unassigned: number;
  overdue: number;
}

export interface KanbanBoard {
  columns: Array<{
    id: TicketStatus;
    title: string;
    tickets: Ticket[];
  }>;
}

export interface CreateTicketInput {
  subject: string;
  description?: string;
  priority?: TicketPriority;
  source?: TicketSource;
  assignedTo?: string;
  teamId?: string;
  contactId?: string;
  requesterName?: string;
  requesterEmail?: string;
  requesterPhone?: string;
  slaDueAt?: string;
  projectId?: string;
  categoryId?: string;
  tags?: string[];
}

export interface UpdateTicketInput {
  _id: string;
  subject?: string;
  description?: string;
  status?: TicketStatus;
  priority?: TicketPriority;
  assignedTo?: string | null;
  teamId?: string | null;
  contactId?: string | null;
  slaDueAt?: string | null;
  projectId?: string | null;
  categoryId?: string | null;
  tags?: string[];
}

// Category types
export interface TicketCategory {
  _id: string;
  name: string;
  description?: string;
  color: string;
  icon?: string;
  sortOrder: number;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateCategoryInput {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
}

export interface UpdateCategoryInput {
  _id: string;
  name?: string;
  description?: string;
  color?: string;
  icon?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface AddCommentInput {
  ticketId: string;
  content: string;
  isInternal?: boolean;
  attachments?: Array<{
    fileId: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
  }>;
}

export interface ChecklistItem {
  id: string;
  text: string;
  isCompleted: boolean;
  order: number;
}

// Hooks

// List tickets
export function useTickets(params: TicketListParams = {}) {
  // Convert status array to comma-separated string for API
  const apiParams = {
    ...params,
    status: Array.isArray(params.status) ? params.status.join(',') : params.status,
  };

  return useQuery({
    queryKey: ticketKeys.list(params),
    queryFn: () => get<TicketListResponse>('/tickets', apiParams),
  });
}

// Get single ticket
export function useTicket(id: string) {
  return useQuery({
    queryKey: ticketKeys.detail(id),
    queryFn: () => get<Ticket>(`/tickets/${id}`),
    enabled: !!id,
  });
}

// Get kanban board
export function useTicketKanban(params?: KanbanParams) {
  return useQuery({
    queryKey: ticketKeys.kanban(params),
    queryFn: () => get<KanbanBoard>('/tickets/kanban', params),
  });
}

// Get stats
export function useTicketStats() {
  return useQuery({
    queryKey: ticketKeys.stats(),
    queryFn: () => get<TicketStats>('/tickets/stats'),
  });
}

// Create ticket
export function useCreateTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateTicketInput) => post<Ticket>('/tickets', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
    },
  });
}

// Update ticket
export function useUpdateTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateTicketInput) => patch<Ticket>(`/tickets/${_id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
      queryClient.setQueryData(ticketKeys.detail(data._id), data);
    },
  });
}

// Delete ticket
export function useDeleteTicket() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => del<void>(`/tickets/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
    },
  });
}

// ============ Comments ============

export function useTicketComments(ticketId: string, includeInternal = true) {
  return useQuery({
    queryKey: ticketKeys.comments(ticketId),
    queryFn: () => get<TicketComment[]>(`/tickets/${ticketId}/comments`, { includeInternal }),
    enabled: !!ticketId,
  });
}

export function useAddTicketComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ticketId, ...data }: AddCommentInput) =>
      post<TicketComment>(`/tickets/${ticketId}/comments`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.comments(variables.ticketId) });
      queryClient.invalidateQueries({ queryKey: ticketKeys.activity(variables.ticketId) });
    },
  });
}

export function useDeleteTicketComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ticketId, commentId }: { ticketId: string; commentId: string }) =>
      del<void>(`/tickets/${ticketId}/comments/${commentId}`),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.comments(variables.ticketId) });
    },
  });
}

// ============ Checklist ============

export function useTicketChecklist(ticketId: string) {
  return useQuery({
    queryKey: ticketKeys.checklist(ticketId),
    queryFn: () => get<TicketChecklist>(`/tickets/${ticketId}/checklist`),
    enabled: !!ticketId,
  });
}

export function useUpdateTicketChecklist() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ ticketId, items }: { ticketId: string; items: ChecklistItem[] }) =>
      put<TicketChecklist>(`/tickets/${ticketId}/checklist`, { items }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.checklist(variables.ticketId) });
      queryClient.invalidateQueries({ queryKey: ticketKeys.activity(variables.ticketId) });
    },
  });
}

// ============ Activity ============

export function useTicketActivity(ticketId: string) {
  return useQuery({
    queryKey: ticketKeys.activity(ticketId),
    queryFn: () => get<TicketActivityWithActor[]>(`/tickets/${ticketId}/activity`),
    enabled: !!ticketId,
  });
}

// ============ Categories ============

export function useTicketCategories() {
  return useQuery({
    queryKey: ticketKeys.categories(),
    queryFn: () => get<TicketCategory[]>('/tickets/categories'),
  });
}

export function useCreateTicketCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateCategoryInput) => post<TicketCategory>('/tickets/categories', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.categories() });
    },
  });
}

export function useUpdateTicketCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateCategoryInput) =>
      patch<TicketCategory>(`/tickets/categories/${_id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.categories() });
    },
  });
}

export function useDeleteTicketCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => del<void>(`/tickets/categories/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.categories() });
      queryClient.invalidateQueries({ queryKey: ticketKeys.all });
    },
  });
}

export function useReorderTicketCategories() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (categoryIds: string[]) =>
      post<void>('/tickets/categories/reorder', { categoryIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ticketKeys.categories() });
    },
  });
}
