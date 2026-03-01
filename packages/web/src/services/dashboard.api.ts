import { useQuery } from '@tanstack/react-query';
import { get } from './api';
import type { Task, Event } from '@standard/shared';

// Query keys
export const dashboardKeys = {
  all: ['dashboard'] as const,
  metrics: () => [...dashboardKeys.all, 'metrics'] as const,
  myTasks: () => [...dashboardKeys.all, 'my-tasks'] as const,
  upcomingEvents: () => [...dashboardKeys.all, 'upcoming-events'] as const,
  recentActivity: () => [...dashboardKeys.all, 'recent-activity'] as const,
  activity: (params: ActivityParams) => [...dashboardKeys.all, 'activity', params] as const,
  mostActiveModules: () => [...dashboardKeys.all, 'most-active-modules'] as const,
};

// Types
export interface DashboardMetrics {
  contacts: number;
  openTasks: number;
  overdueTasks: number;
  activeWorkflows: number;
  outstandingInvoices: number;
  paidThisMonth: number;
}

export interface ActivityItem {
  id: string;
  action: string;
  entityType: string;
  entityId: string;
  description: string;
  user?: { id: string; name: string; email?: string } | null;
  metadata?: Record<string, unknown>;
  timestamp: string;
}

export interface ActivityParams {
  page?: number;
  limit?: number;
  hours?: number;
  entityType?: string;
  action?: string;
  sortOrder?: 'asc' | 'desc';
}

export interface ActivityResponse {
  items: ActivityItem[];
  meta: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
    hours: number;
    entityTypes: string[];
  };
}

// Hooks
export function useDashboardMetrics() {
  return useQuery({
    queryKey: dashboardKeys.metrics(),
    queryFn: () => get<DashboardMetrics>('/dashboard/metrics'),
  });
}

export function useMyDashboardTasks() {
  return useQuery({
    queryKey: dashboardKeys.myTasks(),
    queryFn: () => get<Task[]>('/dashboard/my-tasks'),
  });
}

export function useUpcomingEvents(days = 7) {
  return useQuery({
    queryKey: [...dashboardKeys.upcomingEvents(), days],
    queryFn: () => get<Event[]>('/dashboard/upcoming-events', { days }),
  });
}

export function useRecentActivity(limit = 10) {
  return useQuery({
    queryKey: [...dashboardKeys.recentActivity(), limit],
    queryFn: () => get<ActivityItem[]>('/dashboard/recent-activity', { limit }),
  });
}

export function useActivity(params: ActivityParams = {}) {
  return useQuery({
    queryKey: dashboardKeys.activity(params),
    queryFn: () => get<ActivityResponse>('/dashboard/activity', params),
  });
}

// Most active modules
export interface MostActiveModule {
  id: string;
  name: string;
  pluralName: string;
  route: string;
  icon: string;
  color: string;
  activityCount: number;
  lastActivity: string;
}

export function useMostActiveModules(limit = 4, days = 30) {
  return useQuery({
    queryKey: [...dashboardKeys.mostActiveModules(), limit, days],
    queryFn: () => get<MostActiveModule[]>('/dashboard/most-active-modules', { limit, days }),
  });
}

// Entity-specific activity history
export interface EntityActivityItem {
  _id: string;
  action: string;
  entityType: string;
  entityId: string;
  actorId: string;
  actorType: string;
  metadata?: Record<string, unknown>;
  createdAt: string;
  actor?: {
    _id: string;
    firstName: string;
    lastName: string;
    email?: string;
  };
}

export function useEntityActivity(entityType: string, entityId: string) {
  return useQuery({
    queryKey: ['entity-activity', entityType, entityId],
    queryFn: () => get<EntityActivityItem[]>(`/audit-logs/entity/${entityType}/${entityId}`),
    enabled: !!entityType && !!entityId,
  });
}
