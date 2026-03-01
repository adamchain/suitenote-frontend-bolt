import { useQuery } from '@tanstack/react-query';
import { get } from './api';

// Query keys
export const reportKeys = {
  all: ['reports'] as const,
  dashboard: () => [...reportKeys.all, 'dashboard'] as const,
  contacts: (params: ReportParams) => [...reportKeys.all, 'contacts', params] as const,
  tasks: (params: ReportParams) => [...reportKeys.all, 'tasks', params] as const,
  workflows: (params: ReportParams) => [...reportKeys.all, 'workflows', params] as const,
  financial: (params: ReportParams) => [...reportKeys.all, 'financial', params] as const,
};

// Types
export interface ReportParams {
  startDate?: string;
  endDate?: string;
  groupBy?: 'day' | 'week' | 'month';
}

export interface ContactReport {
  summary: {
    total: number;
    byType: Record<string, number>;
    byStatus: Record<string, number>;
  };
  timeline: Array<{
    date: string;
    count: number;
    newContacts: number;
  }>;
  conversionRate: number;
}

export interface TaskReport {
  summary: {
    total: number;
    byStatus: Record<string, number>;
    byPriority: Record<string, number>;
  };
  completionRate: number;
  averageCompletionTime: number; // in hours
  overdueCount: number;
  timeline: Array<{
    date: string;
    created: number;
    completed: number;
  }>;
  byAssignee: Array<{
    userId: string;
    userName: string;
    assigned: number;
    completed: number;
  }>;
}

export interface WorkflowReport {
  summary: {
    total: number;
    active: number;
    completed: number;
    cancelled: number;
  };
  byTemplate: Array<{
    templateId: string;
    templateName: string;
    instanceCount: number;
    completionRate: number;
    averageDuration: number; // in days
  }>;
  timeline: Array<{
    date: string;
    started: number;
    completed: number;
  }>;
}

export interface FinancialReport {
  summary: {
    totalRevenue: number;
    totalOutstanding: number;
    totalOverdue: number;
    averageInvoiceValue: number;
  };
  byStatus: Record<string, { count: number; amount: number }>;
  timeline: Array<{
    date: string;
    invoiced: number;
    paid: number;
  }>;
  topContacts: Array<{
    contactId: string;
    contactName: string;
    totalInvoiced: number;
    totalPaid: number;
  }>;
}

// Hooks
export function useContactReport(params: ReportParams = {}) {
  return useQuery({
    queryKey: reportKeys.contacts(params),
    queryFn: () => get<ContactReport>('/reports/contacts', params),
  });
}

export function useTaskReport(params: ReportParams = {}) {
  return useQuery({
    queryKey: reportKeys.tasks(params),
    queryFn: () => get<TaskReport>('/reports/tasks', params),
  });
}

export function useWorkflowReport(params: ReportParams = {}) {
  return useQuery({
    queryKey: reportKeys.workflows(params),
    queryFn: () => get<WorkflowReport>('/reports/workflows', params),
  });
}

export function useFinancialReport(params: ReportParams = {}) {
  return useQuery({
    queryKey: reportKeys.financial(params),
    queryFn: () => get<FinancialReport>('/reports/financial', params),
  });
}
