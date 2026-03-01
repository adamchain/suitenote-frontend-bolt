import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, patch, del, put } from './api';
import type {
  Project as BaseProject,
  ProjectPhase,
  ProjectMilestone as BaseProjectMilestone,
  ProjectTask as BaseProjectTask,
  ProjectComment as BaseProjectComment,
  ProjectActivity,
  ProjectStatus,
  PaginationParams,
  ResponseMeta,
} from '@standard/shared';

// Extended Project type with populated references
export interface Project extends BaseProject {
  owner?: {
    _id: string;
    firstName: string;
    lastName: string;
    email?: string;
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
    };
  };
  company?: {
    _id: string;
    attributes: {
      name: string;
    };
  };
}

export interface ProjectMilestone extends BaseProjectMilestone {}

export interface ProjectTask extends BaseProjectTask {
  assignedToUser?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
}

export interface ProjectComment extends BaseProjectComment {
  author?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
}

export interface ProjectActivityWithActor extends ProjectActivity {
  actor?: {
    _id: string;
    firstName: string;
    lastName: string;
  };
}

// Query keys
export const projectKeys = {
  all: ['projects'] as const,
  lists: () => [...projectKeys.all, 'list'] as const,
  list: (params: ProjectListParams) => [...projectKeys.lists(), params] as const,
  details: () => [...projectKeys.all, 'detail'] as const,
  detail: (id: string) => [...projectKeys.details(), id] as const,
  tasks: (id: string, phaseId?: string) => [...projectKeys.detail(id), 'tasks', phaseId] as const,
  milestones: (id: string) => [...projectKeys.detail(id), 'milestones'] as const,
  comments: (id: string, taskId?: string) => [...projectKeys.detail(id), 'comments', taskId] as const,
  activity: (id: string) => [...projectKeys.detail(id), 'activity'] as const,
  kanban: (id: string) => [...projectKeys.detail(id), 'kanban'] as const,
  stats: () => [...projectKeys.all, 'stats'] as const,
  categories: () => [...projectKeys.all, 'categories'] as const,
};

// Types
export interface ProjectListParams extends PaginationParams {
  status?: ProjectStatus | ProjectStatus[];
  ownerId?: string;
  teamId?: string;
  contactId?: string;
  categoryId?: string;
  search?: string;
  isClientVisible?: boolean;
}

export interface ProjectListResponse {
  projects: Project[];
  meta: ResponseMeta;
}

export interface ProjectStats {
  planning: number;
  active: number;
  blocked: number;
  completed: number;
  archived: number;
  overdue: number;
}

export interface ProjectKanbanBoard {
  phases: Array<{
    id: string;
    name: string;
    tasks: ProjectTask[];
  }>;
  unassigned: ProjectTask[];
}

export interface CreateProjectInput {
  name: string;
  description?: string;
  ownerId: string;
  teamId?: string;
  contactId?: string;
  companyId?: string;
  startDate?: string;
  targetDate?: string;
  isClientVisible?: boolean;
  tags?: string[];
  categoryId?: string;
}

export interface UpdateProjectInput {
  _id: string;
  name?: string;
  description?: string;
  status?: ProjectStatus;
  ownerId?: string;
  teamId?: string | null;
  contactId?: string | null;
  companyId?: string | null;
  startDate?: string | null;
  targetDate?: string | null;
  isClientVisible?: boolean;
  tags?: string[];
  categoryId?: string | null;
}

// Category types
export interface ProjectCategory {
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

export interface CreateProjectCategoryInput {
  name: string;
  description?: string;
  color?: string;
  icon?: string;
}

export interface UpdateProjectCategoryInput {
  _id: string;
  name?: string;
  description?: string;
  color?: string;
  icon?: string;
  sortOrder?: number;
  isActive?: boolean;
}

export interface CreatePhaseInput {
  projectId: string;
  name: string;
  description?: string;
  order?: number;
  startDate?: string;
  dueDate?: string;
}

export interface UpdatePhaseInput {
  projectId: string;
  phaseId: string;
  name?: string;
  description?: string;
  status?: 'pending' | 'in_progress' | 'completed';
  order?: number;
  startDate?: string | null;
  dueDate?: string | null;
}

export interface CreateTaskInput {
  projectId: string;
  title: string;
  description?: string;
  phaseId?: string;
  assignedTo?: string;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  dueAt?: string;
  ticketId?: string;
}

export interface UpdateTaskInput {
  projectId: string;
  taskId: string;
  title?: string;
  description?: string;
  status?: 'pending' | 'in_progress' | 'completed' | 'blocked';
  assignedTo?: string | null;
  priority?: 'low' | 'normal' | 'high' | 'urgent';
  dueAt?: string | null;
  phaseId?: string | null;
  order?: number;
  checklist?: Array<{ id: string; text: string; isCompleted: boolean }>;
}

export interface AddCommentInput {
  projectId: string;
  taskId?: string;
  content: string;
  isInternal?: boolean;
  attachments?: Array<{
    fileId: string;
    fileName: string;
    fileSize: number;
    mimeType: string;
  }>;
}

export interface CreateMilestoneInput {
  projectId: string;
  name: string;
  description?: string;
  dueDate?: string;
}

// Hooks

// List projects
export function useProjects(params: ProjectListParams = {}) {
  const apiParams = {
    ...params,
    status: Array.isArray(params.status) ? params.status.join(',') : params.status,
  };

  return useQuery({
    queryKey: projectKeys.list(params),
    queryFn: () => get<ProjectListResponse>('/projects', apiParams),
  });
}

// Get single project
export function useProject(id: string) {
  return useQuery({
    queryKey: projectKeys.detail(id),
    queryFn: () => get<Project>(`/projects/${id}`),
    enabled: !!id,
  });
}

// Get stats
export function useProjectStats() {
  return useQuery({
    queryKey: projectKeys.stats(),
    queryFn: () => get<ProjectStats>('/projects/stats'),
  });
}

// Create project
export function useCreateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateProjectInput) => post<Project>('/projects', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}

// Update project
export function useUpdateProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateProjectInput) => patch<Project>(`/projects/${_id}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: projectKeys.all });
      queryClient.setQueryData(projectKeys.detail(data._id), data);
    },
  });
}

// Delete project
export function useDeleteProject() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => del<void>(`/projects/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}

// ============ Phases ============

export function useAddPhase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, ...data }: CreatePhaseInput) =>
      post<Project>(`/projects/${projectId}/phases`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: projectKeys.detail(data._id) });
    },
  });
}

export function useUpdatePhase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, phaseId, ...data }: UpdatePhaseInput) =>
      patch<Project>(`/projects/${projectId}/phases/${phaseId}`, data),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: projectKeys.detail(data._id) });
    },
  });
}

export function useDeletePhase() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, phaseId }: { projectId: string; phaseId: string }) =>
      del<Project>(`/projects/${projectId}/phases/${phaseId}`),
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: projectKeys.detail(data._id) });
    },
  });
}

// ============ Milestones ============

export function useProjectMilestones(projectId: string) {
  return useQuery({
    queryKey: projectKeys.milestones(projectId),
    queryFn: () => get<ProjectMilestone[]>(`/projects/${projectId}/milestones`),
    enabled: !!projectId,
  });
}

export function useAddMilestone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, ...data }: CreateMilestoneInput) =>
      post<ProjectMilestone>(`/projects/${projectId}/milestones`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: projectKeys.milestones(variables.projectId) });
    },
  });
}

export function useCompleteMilestone() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, milestoneId }: { projectId: string; milestoneId: string }) =>
      post<ProjectMilestone>(`/projects/${projectId}/milestones/${milestoneId}/complete`),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: projectKeys.milestones(variables.projectId) });
      queryClient.invalidateQueries({ queryKey: projectKeys.activity(variables.projectId) });
    },
  });
}

// ============ Tasks ============

export function useProjectTasks(projectId: string, phaseId?: string) {
  return useQuery({
    queryKey: projectKeys.tasks(projectId, phaseId),
    queryFn: () => get<ProjectTask[]>(`/projects/${projectId}/tasks`, phaseId ? { phaseId } : {}),
    enabled: !!projectId,
  });
}

export function useProjectKanban(projectId: string) {
  return useQuery({
    queryKey: projectKeys.kanban(projectId),
    queryFn: () => get<ProjectKanbanBoard>(`/projects/${projectId}/kanban`),
    enabled: !!projectId,
  });
}

export function useCreateProjectTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, ...data }: CreateTaskInput) =>
      post<ProjectTask>(`/projects/${projectId}/tasks`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: projectKeys.tasks(variables.projectId) });
      queryClient.invalidateQueries({ queryKey: projectKeys.kanban(variables.projectId) });
      queryClient.invalidateQueries({ queryKey: projectKeys.detail(variables.projectId) });
      queryClient.invalidateQueries({ queryKey: projectKeys.activity(variables.projectId) });
    },
  });
}

export function useUpdateProjectTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, taskId, ...data }: UpdateTaskInput) =>
      patch<ProjectTask>(`/projects/${projectId}/tasks/${taskId}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: projectKeys.tasks(variables.projectId) });
      queryClient.invalidateQueries({ queryKey: projectKeys.kanban(variables.projectId) });
      queryClient.invalidateQueries({ queryKey: projectKeys.detail(variables.projectId) });
      queryClient.invalidateQueries({ queryKey: projectKeys.activity(variables.projectId) });
    },
  });
}

export function useDeleteProjectTask() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, taskId }: { projectId: string; taskId: string }) =>
      del<void>(`/projects/${projectId}/tasks/${taskId}`),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: projectKeys.tasks(variables.projectId) });
      queryClient.invalidateQueries({ queryKey: projectKeys.kanban(variables.projectId) });
      queryClient.invalidateQueries({ queryKey: projectKeys.detail(variables.projectId) });
    },
  });
}

export function useReorderProjectTasks() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      projectId,
      taskOrders,
    }: {
      projectId: string;
      taskOrders: Array<{ taskId: string; order: number; phaseId?: string }>;
    }) => put<{ success: boolean }>(`/projects/${projectId}/tasks/reorder`, { taskOrders }),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: projectKeys.tasks(variables.projectId) });
      queryClient.invalidateQueries({ queryKey: projectKeys.kanban(variables.projectId) });
    },
  });
}

// ============ Comments ============

export function useProjectComments(projectId: string, taskId?: string, includeInternal = true) {
  return useQuery({
    queryKey: projectKeys.comments(projectId, taskId),
    queryFn: () =>
      get<ProjectComment[]>(`/projects/${projectId}/comments`, { taskId, includeInternal }),
    enabled: !!projectId,
  });
}

export function useAddProjectComment() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ projectId, ...data }: AddCommentInput) =>
      post<ProjectComment>(`/projects/${projectId}/comments`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: projectKeys.comments(variables.projectId, variables.taskId) });
      queryClient.invalidateQueries({ queryKey: projectKeys.activity(variables.projectId) });
    },
  });
}

// ============ Activity ============

export function useProjectActivity(projectId: string) {
  return useQuery({
    queryKey: projectKeys.activity(projectId),
    queryFn: () => get<ProjectActivityWithActor[]>(`/projects/${projectId}/activity`),
    enabled: !!projectId,
  });
}

// ============ Categories ============

export function useProjectCategories() {
  return useQuery({
    queryKey: projectKeys.categories(),
    queryFn: () => get<ProjectCategory[]>('/projects/categories'),
  });
}

export function useCreateProjectCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: CreateProjectCategoryInput) => post<ProjectCategory>('/projects/categories', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: projectKeys.categories() });
    },
  });
}

export function useUpdateProjectCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ _id, ...data }: UpdateProjectCategoryInput) =>
      patch<ProjectCategory>(`/projects/categories/${_id}`, data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: projectKeys.categories() });
    },
  });
}

export function useDeleteProjectCategory() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => del<void>(`/projects/categories/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: projectKeys.categories() });
      queryClient.invalidateQueries({ queryKey: projectKeys.all });
    },
  });
}

export function useReorderProjectCategories() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (categoryIds: string[]) =>
      post<void>('/projects/categories/reorder', { categoryIds }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: projectKeys.categories() });
    },
  });
}
