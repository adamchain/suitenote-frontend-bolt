import mongoose, { Schema, Document, Model, Types } from 'mongoose';

// Report data sources - what entity types can be reported on
export type ReportDataSource =
  | 'leads'
  | 'contacts'
  | 'invoices'
  | 'tasks'
  | 'events'
  | 'deals'
  | 'workflows';

// Aggregation types for metrics
export type AggregationType =
  | 'count'
  | 'sum'
  | 'avg'
  | 'min'
  | 'max'
  | 'count_distinct';

// Filter operators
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
  | 'relative_date'; // e.g., "last 30 days", "this month"

// Relative date options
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

// Chart types for visualization
export type ChartType =
  | 'number'      // Single big number
  | 'bar'
  | 'line'
  | 'pie'
  | 'donut'
  | 'area'
  | 'table';

// Time grouping for timeline charts
export type TimeGrouping = 'day' | 'week' | 'month' | 'quarter' | 'year';

// Filter condition
export interface ReportFilter {
  field: string;
  operator: FilterOperator;
  value?: any; // Can be string, number, array, or null
  relativeDateOption?: RelativeDateOption;
}

// Metric configuration
export interface ReportMetric {
  field: string;
  aggregation: AggregationType;
  label?: string; // Display label
}

// Group by configuration
export interface ReportGroupBy {
  field: string;
  timeGrouping?: TimeGrouping; // Only for date fields
  limit?: number; // Top N results
}

// Sort configuration
export interface ReportSort {
  field: string;
  direction: 'asc' | 'desc';
}

// Complete report configuration
export interface ReportConfig {
  dataSource: ReportDataSource;
  metrics: ReportMetric[];
  filters: ReportFilter[];
  groupBy?: ReportGroupBy[];
  sortBy?: ReportSort[];
  chartType: ChartType;
  dateField?: string; // Which field to use for date-based reports
  limit?: number;
}

// Saved report document interface
export interface ISavedReport extends Document {
  organizationId: Types.ObjectId;
  createdBy: Types.ObjectId;
  name: string;
  description?: string;
  config: ReportConfig;
  isShared: boolean; // Visible to all org users
  isPinned: boolean; // Show on dashboard
  lastRunAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

const ReportFilterSchema = new Schema<ReportFilter>(
  {
    field: { type: String, required: true },
    operator: {
      type: String,
      required: true,
      enum: [
        'equals', 'not_equals', 'contains', 'not_contains',
        'starts_with', 'ends_with', 'greater_than', 'less_than',
        'greater_than_or_equal', 'less_than_or_equal', 'in', 'not_in',
        'is_null', 'is_not_null', 'between', 'relative_date'
      ],
    },
    value: { type: Schema.Types.Mixed },
    relativeDateOption: {
      type: String,
      enum: [
        'today', 'yesterday', 'this_week', 'last_week',
        'this_month', 'last_month', 'this_quarter', 'last_quarter',
        'this_year', 'last_year', 'last_7_days', 'last_30_days',
        'last_90_days', 'last_365_days'
      ],
    },
  },
  { _id: false }
);

const ReportMetricSchema = new Schema<ReportMetric>(
  {
    field: { type: String, required: true },
    aggregation: {
      type: String,
      required: true,
      enum: ['count', 'sum', 'avg', 'min', 'max', 'count_distinct'],
    },
    label: { type: String },
  },
  { _id: false }
);

const ReportGroupBySchema = new Schema<ReportGroupBy>(
  {
    field: { type: String, required: true },
    timeGrouping: {
      type: String,
      enum: ['day', 'week', 'month', 'quarter', 'year'],
    },
    limit: { type: Number },
  },
  { _id: false }
);

const ReportSortSchema = new Schema<ReportSort>(
  {
    field: { type: String, required: true },
    direction: { type: String, enum: ['asc', 'desc'], default: 'desc' },
  },
  { _id: false }
);

const ReportConfigSchema = new Schema<ReportConfig>(
  {
    dataSource: {
      type: String,
      required: true,
      enum: ['leads', 'contacts', 'invoices', 'tasks', 'events', 'deals', 'workflows'],
    },
    metrics: { type: [ReportMetricSchema], required: true },
    filters: { type: [ReportFilterSchema], default: [] },
    groupBy: { type: [ReportGroupBySchema] },
    sortBy: { type: [ReportSortSchema] },
    chartType: {
      type: String,
      required: true,
      enum: ['number', 'bar', 'line', 'pie', 'donut', 'area', 'table'],
    },
    dateField: { type: String },
    limit: { type: Number },
  },
  { _id: false }
);

const SavedReportSchema = new Schema<ISavedReport>(
  {
    organizationId: { type: Schema.Types.ObjectId, ref: 'Organization', required: true, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    name: { type: String, required: true },
    description: { type: String },
    config: { type: ReportConfigSchema, required: true },
    isShared: { type: Boolean, default: false },
    isPinned: { type: Boolean, default: false },
    lastRunAt: { type: Date },
  },
  {
    timestamps: true,
  }
);

// Indexes
SavedReportSchema.index({ organizationId: 1, createdBy: 1 });
SavedReportSchema.index({ organizationId: 1, isShared: 1 });
SavedReportSchema.index({ organizationId: 1, isPinned: 1 });

export const SavedReportModel: Model<ISavedReport> = mongoose.model<ISavedReport>(
  'SavedReport',
  SavedReportSchema
);
