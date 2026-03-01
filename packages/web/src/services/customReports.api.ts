import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { get, post, put, del } from './api';

// ============ Types ============

export type ReportDataSource =
  | 'leads'
  | 'contacts'
  | 'invoices'
  | 'tasks'
  | 'events'
  | 'deals'
  | 'workflows';

export type AggregationType =
  | 'count'
  | 'sum'
  | 'avg'
  | 'min'
  | 'max'
  | 'count_distinct';

export type FilterOperator =
  | 'equals'
  | 'not_equals'
  | 'contains'
  | 'not_contains'
  | 'starts_with'
  | 'ends_with'
  | 'greater_than'
  | 'less_than'
  | 'greater_than_or_equal'
  | 'less_than_or_equal'
  | 'in'
  | 'not_in'
  | 'is_null'
  | 'is_not_null'
  | 'between'
  | 'relative_date';

export type RelativeDateOption =
  | 'today'
  | 'yesterday'
  | 'this_week'
  | 'last_week'
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'last_quarter'
  | 'this_year'
  | 'last_year'
  | 'last_7_days'
  | 'last_30_days'
  | 'last_90_days'
  | 'last_365_days';

export type ChartType =
  | 'number'
  | 'bar'
  | 'line'
  | 'pie'
  | 'donut'
  | 'area'
  | 'table';

export type TimeGrouping = 'day' | 'week' | 'month' | 'quarter' | 'year';

export interface ReportFilter {
  field: string;
  operator: FilterOperator;
  value?: any;
  relativeDateOption?: RelativeDateOption;
}

export interface ReportMetric {
  field: string;
  aggregation: AggregationType;
  label?: string;
}

export interface ReportGroupBy {
  field: string;
  timeGrouping?: TimeGrouping;
  limit?: number;
}

export interface ReportSort {
  field: string;
  direction: 'asc' | 'desc';
}

export interface ReportConfig {
  dataSource: ReportDataSource;
  metrics: ReportMetric[];
  filters: ReportFilter[];
  groupBy?: ReportGroupBy[];
  sortBy?: ReportSort[];
  chartType: ChartType;
  dateField?: string;
  limit?: number;
}

export interface FieldMetadata {
  name: string;
  label: string;
  type: 'string' | 'number' | 'date' | 'boolean' | 'objectId';
  aggregatable: boolean;
  filterable: boolean;
  groupable: boolean;
  options?: { value: string; label: string }[];
}

export interface DataSourceInfo {
  source: ReportDataSource;
  label: string;
  fields: FieldMetadata[];
}

export interface SavedReport {
  _id: string;
  organizationId: string;
  createdBy: string;
  name: string;
  description?: string;
  config: ReportConfig;
  isShared: boolean;
  isPinned: boolean;
  lastRunAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ReportResult {
  data: any[];
  summary?: {
    total?: number;
    [key: string]: any;
  };
  meta: {
    executionTimeMs: number;
    rowCount: number;
    config: ReportConfig;
  };
}

// ============ Query Keys ============

export const customReportKeys = {
  all: ['custom-reports'] as const,
  dataSources: () => [...customReportKeys.all, 'data-sources'] as const,
  fields: (dataSource: string) => [...customReportKeys.all, 'fields', dataSource] as const,
  list: (params?: { includeShared?: boolean; pinnedOnly?: boolean }) =>
    [...customReportKeys.all, 'list', params] as const,
  detail: (id: string) => [...customReportKeys.all, 'detail', id] as const,
  result: (id: string) => [...customReportKeys.all, 'result', id] as const,
};

// ============ Hooks ============

// Get all data sources with their fields
export function useDataSources() {
  return useQuery({
    queryKey: customReportKeys.dataSources(),
    queryFn: () => get<DataSourceInfo[]>('/custom-reports/data-sources'),
    staleTime: 1000 * 60 * 60, // 1 hour - this data rarely changes
  });
}

// Get fields for a specific data source
export function useDataSourceFields(dataSource: ReportDataSource | null) {
  return useQuery({
    queryKey: customReportKeys.fields(dataSource || ''),
    queryFn: () => get<FieldMetadata[]>(`/custom-reports/data-sources/${dataSource}/fields`),
    enabled: !!dataSource,
    staleTime: 1000 * 60 * 60,
  });
}

// Get saved reports
export function useSavedReports(params?: { includeShared?: boolean; pinnedOnly?: boolean }) {
  return useQuery({
    queryKey: customReportKeys.list(params),
    queryFn: () => {
      const searchParams = new URLSearchParams();
      if (params?.includeShared) searchParams.set('includeShared', 'true');
      if (params?.pinnedOnly) searchParams.set('pinnedOnly', 'true');
      const query = searchParams.toString();
      return get<SavedReport[]>(`/custom-reports${query ? `?${query}` : ''}`);
    },
  });
}

// Get a single saved report
export function useSavedReport(id: string | null) {
  return useQuery({
    queryKey: customReportKeys.detail(id || ''),
    queryFn: () => get<SavedReport>(`/custom-reports/${id}`),
    enabled: !!id,
  });
}

// Execute a report configuration (without saving)
export function useExecuteReport() {
  return useMutation({
    mutationFn: (config: ReportConfig) =>
      post<ReportResult>('/custom-reports/execute', config),
  });
}

// Run a saved report
export function useRunSavedReport() {
  return useMutation({
    mutationFn: (id: string) =>
      post<ReportResult>(`/custom-reports/${id}/run`, {}),
  });
}

// Create a saved report
export function useCreateSavedReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (data: {
      name: string;
      description?: string;
      config: ReportConfig;
      isShared?: boolean;
      isPinned?: boolean;
    }) => post<SavedReport>('/custom-reports', data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customReportKeys.all });
    },
  });
}

// Update a saved report
export function useUpdateSavedReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      ...data
    }: {
      id: string;
      name?: string;
      description?: string;
      config?: ReportConfig;
      isShared?: boolean;
      isPinned?: boolean;
    }) => put<SavedReport>(`/custom-reports/${id}`, data),
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: customReportKeys.all });
      queryClient.invalidateQueries({ queryKey: customReportKeys.detail(variables.id) });
    },
  });
}

// Delete a saved report
export function useDeleteSavedReport() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => del(`/custom-reports/${id}`),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: customReportKeys.all });
    },
  });
}

// ============ Helper Functions ============

// Labels for display
export const DATA_SOURCE_LABELS: Record<ReportDataSource, string> = {
  leads: 'Leads',
  contacts: 'Contacts',
  invoices: 'Invoices',
  tasks: 'Tasks',
  events: 'Events',
  deals: 'Deals',
  workflows: 'Workflows',
};

export const AGGREGATION_LABELS: Record<AggregationType, string> = {
  count: 'Count',
  sum: 'Sum',
  avg: 'Average',
  min: 'Minimum',
  max: 'Maximum',
  count_distinct: 'Count (Unique)',
};

export const FILTER_OPERATOR_LABELS: Record<FilterOperator, string> = {
  equals: 'Equals',
  not_equals: 'Does not equal',
  contains: 'Contains',
  not_contains: 'Does not contain',
  starts_with: 'Starts with',
  ends_with: 'Ends with',
  greater_than: 'Greater than',
  less_than: 'Less than',
  greater_than_or_equal: 'Greater than or equal',
  less_than_or_equal: 'Less than or equal',
  in: 'Is one of',
  not_in: 'Is not one of',
  is_null: 'Is empty',
  is_not_null: 'Is not empty',
  between: 'Between',
  relative_date: 'Relative date',
};

export const RELATIVE_DATE_LABELS: Record<RelativeDateOption, string> = {
  today: 'Today',
  yesterday: 'Yesterday',
  this_week: 'This week',
  last_week: 'Last week',
  this_month: 'This month',
  last_month: 'Last month',
  this_quarter: 'This quarter',
  last_quarter: 'Last quarter',
  this_year: 'This year',
  last_year: 'Last year',
  last_7_days: 'Last 7 days',
  last_30_days: 'Last 30 days',
  last_90_days: 'Last 90 days',
  last_365_days: 'Last 365 days',
};

export const CHART_TYPE_LABELS: Record<ChartType, string> = {
  number: 'Single Number',
  bar: 'Bar Chart',
  line: 'Line Chart',
  pie: 'Pie Chart',
  donut: 'Donut Chart',
  area: 'Area Chart',
  table: 'Table',
};

export const TIME_GROUPING_LABELS: Record<TimeGrouping, string> = {
  day: 'Day',
  week: 'Week',
  month: 'Month',
  quarter: 'Quarter',
  year: 'Year',
};

// Get operators available for a field type
export function getOperatorsForFieldType(type: FieldMetadata['type']): FilterOperator[] {
  const common: FilterOperator[] = ['equals', 'not_equals', 'is_null', 'is_not_null', 'in', 'not_in'];

  switch (type) {
    case 'string':
      return [...common, 'contains', 'not_contains', 'starts_with', 'ends_with'];
    case 'number':
      return [...common, 'greater_than', 'less_than', 'greater_than_or_equal', 'less_than_or_equal', 'between'];
    case 'date':
      return [...common, 'greater_than', 'less_than', 'greater_than_or_equal', 'less_than_or_equal', 'between', 'relative_date'];
    case 'boolean':
      return ['equals', 'not_equals', 'is_null', 'is_not_null'];
    case 'objectId':
      return common;
    default:
      return common;
  }
}

// Get aggregations available for a field type
export function getAggregationsForFieldType(
  type: FieldMetadata['type'],
  aggregatable: boolean
): AggregationType[] {
  const common: AggregationType[] = ['count', 'count_distinct'];

  if (!aggregatable) {
    return common;
  }

  switch (type) {
    case 'number':
      return [...common, 'sum', 'avg', 'min', 'max'];
    default:
      return common;
  }
}

// Create a default report config
export function createDefaultReportConfig(dataSource: ReportDataSource): ReportConfig {
  return {
    dataSource,
    metrics: [{ field: '_id', aggregation: 'count', label: 'Total' }],
    filters: [],
    groupBy: [],
    chartType: 'number',
  };
}
