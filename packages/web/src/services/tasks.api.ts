import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del } from './api';
import type { Task as BaseTask, TaskNote as BaseTaskNote, TaskStatus, TaskPriority, TaskTag, PaginationParams, ResponseMeta } from '@standard/shared';

// Extended Task type with populated references for frontend use
export interface Task extends BaseTask {
  assignedToUser?: {
    _id: string;
    firstName: string;
    lastName: string;
    email: string;
  };
  createdByUser?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
  workflowInstance?: {
    _id: string;
    templateName: string;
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
  event?: {
    _id: string;
    title: string;
    startTime: string;
  };
  document?: {
    _id: string;
    title: string;
    type: string;
  };
  invoice?: {
    _id: string;
    invoiceNumber: string;
    status: string;
  };
  asset?: {
    _id: string;
    name: string;
    type: string;
  };
}

// Extended TaskNote type with populated author
export interface TaskNote extends BaseTaskNote {
  author?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
}

// Query keys
export const taskKeys = {
  all: ['tasks'] as const,
  lists: () => [...taskKeys.all, 'list'] as const,
  list: (params: TaskListParams) => [...taskKeys.lists(), params] as const,
  details: () => [...taskKeys.all, 'detail'] as const,
  detail: (id: string) => [...taskKeys.details(), id] as const,
  notes: (id: string) => [...taskKeys.detail(id), 'notes'] as const,
  myTasks: (status?: TaskStatus) => [...taskKeys.all, 'my-tasks', status] as const,
  overdue: () => [...taskKeys.all, 'overdue'] as const,
  stats: () => [...taskKeys.all, 'stats'] as const,
};

// Types
export interface TaskListParams extends PaginationParams {
  search?: string;
  status?: TaskStatus;
  priority?: TaskPriority;
  assignedTo?: string;
  contactId?: string;
  leadId?: string;
  workflowInstanceId?: string;
  overdue?: boolean;
  dueBefore?: string;
  dueAfter?: string;
}

export interface TaskListResponse {
  tasks: Task[];
  meta: ResponseMeta;
}

export interface CreateTaskInput {
  title: string;
  description?: string;
  assignedTo: string;
  priority?: TaskPriority;
  tags?: TaskTag[];
  dueAt?: string;
  contactId?: string;
  leadId?: string;
  workflowInstanceId?: string;
  workflowStepId?: string;
  eventId?: string;
  documentId?: string;
  invoiceId?: string;
  metadata?: Record<string, unknown>;
}

export interface UpdateTaskInput {
  _id: string;
  title?: string;
  description?: string;
  assignedTo?: string;
  priority?: TaskPriority;
  tags?: TaskTag[];
  dueAt?: string;
}

export interface TaskStats {
  byStatus: Record<string, number>;
  byPriority: Record<string, number>;
  overdueCount: number;
  dueTodayCount: number;
}

// Hooks
export function useTasks(params: TaskListParams = {}) {
  return useQuery({
    queryKey: taskKeys.list(params),
    queryFn: () => get<TaskListResponse>('/tasks', params),
  });
}

export function useMyTasks(status?: TaskStatus) {
  return useQuery({
    queryKey: taskKeys.myTasks(status),
    queryFn: () => get<TaskListResponse>('/tasks/my', { status }),
  });
}

export function useOverdueTasks(assignedTo?: string) {
  return useQuery({
    queryKey: taskKeys.overdue(),
    queryFn: () => get<Task[]>('/tasks/overdue', { assignedTo }),
  });
}

export function useTask(id: string) {
  return useQuery({
    queryKey: taskKeys.detail(id),
    queryFn: () => get<Task>(`/tasks/${id}`),
    enabled: !!id,
  });
}

export function useTaskNotes(taskId: string) {
  return useQuery({
    queryKey: taskKeys.notes(taskId),
    queryFn: () => get<TaskNote[]>(`/tasks/${taskId}/notes`),
    enabled: !!taskId,
  });
}

export function useCreateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (data: CreateTaskInput) => post<Task>('/tasks', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: taskKeys.all });
    },
  });
}

export function useUpdateTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateTaskInput) => patch<Task>(`/tasks/${_id}`, data),
    onSuccess: (data) => {
      // Invalidate all task queries to trigger refetch with properly populated data
      queryClient.invalidateQueries({ queryKey: taskKeys.all });
      // Also invalidate the specific task detail to force refetch
      queryClient.invalidateQueries({ queryKey: taskKeys.detail(data._id) });
    },
  });
}

export function useStartTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (taskId: string) => post<Task>(`/tasks/${taskId}/start`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: taskKeys.all });
      queryClient.setQueryData(taskKeys.detail(data._id), data);
    },
  });
}

export function useCompleteTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (taskId: string) => post<Task>(`/tasks/${taskId}/complete`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: taskKeys.all });
      queryClient.setQueryData(taskKeys.detail(data._id), data);
    },
  });
}

export function useReopenTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (taskId: string) => post<Task>(`/tasks/${taskId}/reopen`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: taskKeys.all });
      queryClient.setQueryData(taskKeys.detail(data._id), data);
    },
  });
}

export function useBlockTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, reason }: { taskId: string; reason: string }) =>
      post<Task>(`/tasks/${taskId}/block`, { reason }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: taskKeys.all });
      queryClient.setQueryData(taskKeys.detail(data._id), data);
    },
  });
}

export function useUnblockTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (taskId: string) => post<Task>(`/tasks/${taskId}/unblock`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: taskKeys.all });
      queryClient.setQueryData(taskKeys.detail(data._id), data);
    },
  });
}

export function useReassignTask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, assignedTo }: { taskId: string; assignedTo: string }) =>
      post<Task>(`/tasks/${taskId}/reassign`, { assignedTo }),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: taskKeys.all });
      queryClient.setQueryData(taskKeys.detail(data._id), data);
    },
  });
}

export function useAddTaskNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, content }: { taskId: string; content: string }) =>
      post<TaskNote>(`/tasks/${taskId}/notes`, { content }),
    onSuccess: (_, { taskId }) => {
      queryClient.invalidateQueries({ queryKey: taskKeys.notes(taskId) });
    },
  });
}

export interface UpdateTaskNoteInput {
  taskId: string;
  noteId: string;
  content?: string;
  isStarred?: boolean;
  isCompleted?: boolean;
}

export function useUpdateTaskNote() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, noteId, ...data }: UpdateTaskNoteInput) =>
      patch<TaskNote>(`/tasks/${taskId}/notes/${noteId}`, data),
    onSuccess: (_, { taskId }) => {
      queryClient.invalidateQueries({ queryKey: taskKeys.notes(taskId) });
    },
  });
}

// ============ Subtasks ============

export function useAddSubtask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, title }: { taskId: string; title: string }) =>
      post<Task>(`/tasks/${taskId}/subtasks`, { title }),
    onSuccess: (data) => {
      queryClient.setQueryData(taskKeys.detail(data._id), data);
      queryClient.invalidateQueries({ queryKey: taskKeys.lists() });
    },
  });
}

export function useToggleSubtask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, subtaskId }: { taskId: string; subtaskId: string }) =>
      patch<Task>(`/tasks/${taskId}/subtasks/${subtaskId}/toggle`, {}),
    onSuccess: (data) => {
      queryClient.setQueryData(taskKeys.detail(data._id), data);
      queryClient.invalidateQueries({ queryKey: taskKeys.lists() });
    },
  });
}

export function useUpdateSubtask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, subtaskId, ...data }: { taskId: string; subtaskId: string; title?: string; completed?: boolean }) =>
      patch<Task>(`/tasks/${taskId}/subtasks/${subtaskId}`, data),
    onSuccess: (data) => {
      queryClient.setQueryData(taskKeys.detail(data._id), data);
      queryClient.invalidateQueries({ queryKey: taskKeys.lists() });
    },
  });
}

export function useDeleteSubtask() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, subtaskId }: { taskId: string; subtaskId: string }) =>
      del<Task>(`/tasks/${taskId}/subtasks/${subtaskId}`),
    onSuccess: (data) => {
      queryClient.setQueryData(taskKeys.detail(data._id), data);
      queryClient.invalidateQueries({ queryKey: taskKeys.lists() });
    },
  });
}

export function useReorderSubtasks() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: ({ taskId, subtaskIds }: { taskId: string; subtaskIds: string[] }) =>
      patch<Task>(`/tasks/${taskId}/subtasks/reorder`, { subtaskIds }),
    onSuccess: (data) => {
      queryClient.setQueryData(taskKeys.detail(data._id), data);
    },
  });
}
