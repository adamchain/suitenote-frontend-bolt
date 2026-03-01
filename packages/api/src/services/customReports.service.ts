import mongoose from 'mongoose';
import { startOfDay, endOfDay, startOfWeek, endOfWeek, startOfMonth, endOfMonth, startOfQuarter, endOfQuarter, startOfYear, endOfYear, subDays, subWeeks, subMonths, subQuarters, subYears } from 'date-fns';
import { LeadModel } from '../models/schemas/lead.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { InvoiceModel } from '../models/schemas/invoice.schema';
import { TaskModel } from '../models/schemas/task.schema';
import { EventModel } from '../models/schemas/event.schema';
import { DealModel } from '../models/schemas/deal.schema';
import { WorkflowInstanceModel } from '../models/schemas/workflowInstance.schema';
import {
  SavedReportModel,
  type ISavedReport,
  type ReportConfig,
  type ReportFilter,
  type ReportMetric,
  type ReportGroupBy,
  type ReportDataSource,
  type RelativeDateOption,
  type FilterOperator,
} from '../models/schemas/savedReport.schema';
import type { ObjectId } from '@standard/shared';

// Field metadata for each data source
export interface FieldMetadata {
  name: string;
  label: string;
  type: 'string' | 'number' | 'date' | 'boolean' | 'objectId';
  aggregatable: boolean; // Can be used in sum/avg
  filterable: boolean;
  groupable: boolean;
  options?: { value: string; label: string }[]; // For enum fields
}

// Report execution result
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

// Data source to Mongoose model mapping
const DATA_SOURCE_MODELS: Record<ReportDataSource, mongoose.Model<any>> = {
  leads: LeadModel,
  contacts: ContactModel,
  invoices: InvoiceModel,
  tasks: TaskModel,
  events: EventModel,
  deals: DealModel,
  workflows: WorkflowInstanceModel,
};

// Field definitions for each data source
const DATA_SOURCE_FIELDS: Record<ReportDataSource, FieldMetadata[]> = {
  leads: [
    { name: '_id', label: 'ID', type: 'objectId', aggregatable: false, filterable: true, groupable: false },
    { name: 'createdAt', label: 'Created Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'updatedAt', label: 'Updated Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'status', label: 'Status', type: 'string', aggregatable: false, filterable: true, groupable: true, options: [
      { value: 'active', label: 'Active' },
      { value: 'converted', label: 'Converted' },
      { value: 'lost', label: 'Lost' },
    ]},
    { name: 'source', label: 'Source', type: 'string', aggregatable: false, filterable: true, groupable: true },
    { name: 'stageId', label: 'Stage', type: 'objectId', aggregatable: false, filterable: true, groupable: true },
    { name: 'dealValue', label: 'Deal Value', type: 'number', aggregatable: true, filterable: true, groupable: false },
    { name: 'projectedUsers', label: 'Projected Users', type: 'number', aggregatable: true, filterable: true, groupable: false },
    { name: 'qualificationScore', label: 'Qualification Score', type: 'number', aggregatable: true, filterable: true, groupable: false },
    { name: 'assignedTo', label: 'Assigned To', type: 'objectId', aggregatable: false, filterable: true, groupable: true },
    { name: 'convertedAt', label: 'Converted Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'lostAt', label: 'Lost Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'attributes.firstName', label: 'First Name', type: 'string', aggregatable: false, filterable: true, groupable: false },
    { name: 'attributes.lastName', label: 'Last Name', type: 'string', aggregatable: false, filterable: true, groupable: false },
    { name: 'attributes.email', label: 'Email', type: 'string', aggregatable: false, filterable: true, groupable: false },
    { name: 'attributes.company', label: 'Company', type: 'string', aggregatable: false, filterable: true, groupable: true },
    // Calculated time fields
    { name: 'daysSinceCreated', label: 'Days Since Created', type: 'number', aggregatable: true, filterable: true, groupable: false },
    { name: 'timeToConversion', label: 'Days to Conversion', type: 'number', aggregatable: true, filterable: true, groupable: false },
    { name: 'timeInCurrentStage', label: 'Days in Current Stage', type: 'number', aggregatable: true, filterable: true, groupable: false },
  ],
  contacts: [
    { name: '_id', label: 'ID', type: 'objectId', aggregatable: false, filterable: true, groupable: false },
    { name: 'createdAt', label: 'Created Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'updatedAt', label: 'Updated Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'contactType', label: 'Contact Type', type: 'string', aggregatable: false, filterable: true, groupable: true },
    { name: 'status', label: 'Status', type: 'string', aggregatable: false, filterable: true, groupable: true },
    { name: 'lifecycleStatus', label: 'Lifecycle Status', type: 'string', aggregatable: false, filterable: true, groupable: true },
    { name: 'attributes.firstName', label: 'First Name', type: 'string', aggregatable: false, filterable: true, groupable: false },
    { name: 'attributes.lastName', label: 'Last Name', type: 'string', aggregatable: false, filterable: true, groupable: false },
    { name: 'attributes.email', label: 'Email', type: 'string', aggregatable: false, filterable: true, groupable: false },
    { name: 'attributes.company', label: 'Company', type: 'string', aggregatable: false, filterable: true, groupable: true },
  ],
  invoices: [
    { name: '_id', label: 'ID', type: 'objectId', aggregatable: false, filterable: true, groupable: false },
    { name: 'createdAt', label: 'Created Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'issueDate', label: 'Issue Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'dueDate', label: 'Due Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'paidAt', label: 'Paid Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'status', label: 'Status', type: 'string', aggregatable: false, filterable: true, groupable: true, options: [
      { value: 'draft', label: 'Draft' },
      { value: 'sent', label: 'Sent' },
      { value: 'viewed', label: 'Viewed' },
      { value: 'partial', label: 'Partial' },
      { value: 'paid', label: 'Paid' },
      { value: 'overdue', label: 'Overdue' },
      { value: 'cancelled', label: 'Cancelled' },
    ]},
    { name: 'contactId', label: 'Contact', type: 'objectId', aggregatable: false, filterable: true, groupable: true },
    { name: 'subtotal', label: 'Subtotal', type: 'number', aggregatable: true, filterable: true, groupable: false },
    { name: 'taxTotal', label: 'Tax', type: 'number', aggregatable: true, filterable: true, groupable: false },
    { name: 'total', label: 'Total', type: 'number', aggregatable: true, filterable: true, groupable: false },
    { name: 'amountPaid', label: 'Amount Paid', type: 'number', aggregatable: true, filterable: true, groupable: false },
    { name: 'amountDue', label: 'Amount Due', type: 'number', aggregatable: true, filterable: true, groupable: false },
    // Calculated time fields
    { name: 'daysToPayment', label: 'Days to Payment', type: 'number', aggregatable: true, filterable: true, groupable: false },
    { name: 'daysOverdue', label: 'Days Overdue', type: 'number', aggregatable: true, filterable: true, groupable: false },
  ],
  tasks: [
    { name: '_id', label: 'ID', type: 'objectId', aggregatable: false, filterable: true, groupable: false },
    { name: 'createdAt', label: 'Created Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'dueDate', label: 'Due Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'completedAt', label: 'Completed Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'status', label: 'Status', type: 'string', aggregatable: false, filterable: true, groupable: true, options: [
      { value: 'pending', label: 'Pending' },
      { value: 'in_progress', label: 'In Progress' },
      { value: 'completed', label: 'Completed' },
      { value: 'blocked', label: 'Blocked' },
    ]},
    { name: 'priority', label: 'Priority', type: 'string', aggregatable: false, filterable: true, groupable: true, options: [
      { value: 'low', label: 'Low' },
      { value: 'medium', label: 'Medium' },
      { value: 'high', label: 'High' },
      { value: 'urgent', label: 'Urgent' },
    ]},
    { name: 'assignedTo', label: 'Assigned To', type: 'objectId', aggregatable: false, filterable: true, groupable: true },
    { name: 'title', label: 'Title', type: 'string', aggregatable: false, filterable: true, groupable: false },
    // Calculated time fields
    { name: 'timeToComplete', label: 'Days to Complete', type: 'number', aggregatable: true, filterable: true, groupable: false },
    { name: 'daysOverdue', label: 'Days Overdue', type: 'number', aggregatable: true, filterable: true, groupable: false },
  ],
  events: [
    { name: '_id', label: 'ID', type: 'objectId', aggregatable: false, filterable: true, groupable: false },
    { name: 'createdAt', label: 'Created Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'startTime', label: 'Start Time', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'endTime', label: 'End Time', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'status', label: 'Status', type: 'string', aggregatable: false, filterable: true, groupable: true, options: [
      { value: 'scheduled', label: 'Scheduled' },
      { value: 'confirmed', label: 'Confirmed' },
      { value: 'completed', label: 'Completed' },
      { value: 'cancelled', label: 'Cancelled' },
      { value: 'no_show', label: 'No Show' },
    ]},
    { name: 'eventTypeId', label: 'Event Type', type: 'objectId', aggregatable: false, filterable: true, groupable: true },
    { name: 'contactId', label: 'Contact', type: 'objectId', aggregatable: false, filterable: true, groupable: true },
    { name: 'hostUserId', label: 'Host', type: 'objectId', aggregatable: false, filterable: true, groupable: true },
    { name: 'title', label: 'Title', type: 'string', aggregatable: false, filterable: true, groupable: false },
  ],
  deals: [
    { name: '_id', label: 'ID', type: 'objectId', aggregatable: false, filterable: true, groupable: false },
    { name: 'createdAt', label: 'Created Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'updatedAt', label: 'Updated Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'status', label: 'Status', type: 'string', aggregatable: false, filterable: true, groupable: true },
    { name: 'dealType', label: 'Deal Type', type: 'string', aggregatable: false, filterable: true, groupable: true },
    { name: 'contactId', label: 'Contact', type: 'objectId', aggregatable: false, filterable: true, groupable: true },
    { name: 'requestedAmount', label: 'Requested Amount', type: 'number', aggregatable: true, filterable: true, groupable: false },
    // Calculated time fields
    { name: 'timeToClose', label: 'Days to Close', type: 'number', aggregatable: true, filterable: true, groupable: false },
    { name: 'daysInPipeline', label: 'Days in Pipeline', type: 'number', aggregatable: true, filterable: true, groupable: false },
  ],
  workflows: [
    { name: '_id', label: 'ID', type: 'objectId', aggregatable: false, filterable: true, groupable: false },
    { name: 'createdAt', label: 'Created Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'completedAt', label: 'Completed Date', type: 'date', aggregatable: false, filterable: true, groupable: true },
    { name: 'status', label: 'Status', type: 'string', aggregatable: false, filterable: true, groupable: true, options: [
      { value: 'active', label: 'Active' },
      { value: 'completed', label: 'Completed' },
      { value: 'cancelled', label: 'Cancelled' },
      { value: 'paused', label: 'Paused' },
    ]},
    { name: 'templateId', label: 'Template', type: 'objectId', aggregatable: false, filterable: true, groupable: true },
    { name: 'contactId', label: 'Contact', type: 'objectId', aggregatable: false, filterable: true, groupable: true },
  ],
};

class CustomReportsService {
  // Get available fields for a data source
  getFieldsForDataSource(dataSource: ReportDataSource): FieldMetadata[] {
    return DATA_SOURCE_FIELDS[dataSource] || [];
  }

  // Get all available data sources with their field metadata
  getAllDataSources(): { source: ReportDataSource; label: string; fields: FieldMetadata[] }[] {
    return [
      { source: 'leads', label: 'Leads', fields: DATA_SOURCE_FIELDS.leads },
      { source: 'contacts', label: 'Contacts', fields: DATA_SOURCE_FIELDS.contacts },
      { source: 'invoices', label: 'Invoices', fields: DATA_SOURCE_FIELDS.invoices },
      { source: 'tasks', label: 'Tasks', fields: DATA_SOURCE_FIELDS.tasks },
      { source: 'events', label: 'Events', fields: DATA_SOURCE_FIELDS.events },
      { source: 'deals', label: 'Deals', fields: DATA_SOURCE_FIELDS.deals },
      { source: 'workflows', label: 'Workflows', fields: DATA_SOURCE_FIELDS.workflows },
    ];
  }

  // Convert relative date option to actual date range
  private getRelativeDateRange(option: RelativeDateOption): { start: Date; end: Date } {
    const now = new Date();

    switch (option) {
      case 'today':
        return { start: startOfDay(now), end: endOfDay(now) };
      case 'yesterday':
        const yesterday = subDays(now, 1);
        return { start: startOfDay(yesterday), end: endOfDay(yesterday) };
      case 'this_week':
        return { start: startOfWeek(now), end: endOfWeek(now) };
      case 'last_week':
        const lastWeek = subWeeks(now, 1);
        return { start: startOfWeek(lastWeek), end: endOfWeek(lastWeek) };
      case 'this_month':
        return { start: startOfMonth(now), end: endOfMonth(now) };
      case 'last_month':
        const lastMonth = subMonths(now, 1);
        return { start: startOfMonth(lastMonth), end: endOfMonth(lastMonth) };
      case 'this_quarter':
        return { start: startOfQuarter(now), end: endOfQuarter(now) };
      case 'last_quarter':
        const lastQuarter = subQuarters(now, 1);
        return { start: startOfQuarter(lastQuarter), end: endOfQuarter(lastQuarter) };
      case 'this_year':
        return { start: startOfYear(now), end: endOfYear(now) };
      case 'last_year':
        const lastYear = subYears(now, 1);
        return { start: startOfYear(lastYear), end: endOfYear(lastYear) };
      case 'last_7_days':
        return { start: startOfDay(subDays(now, 7)), end: endOfDay(now) };
      case 'last_30_days':
        return { start: startOfDay(subDays(now, 30)), end: endOfDay(now) };
      case 'last_90_days':
        return { start: startOfDay(subDays(now, 90)), end: endOfDay(now) };
      case 'last_365_days':
        return { start: startOfDay(subDays(now, 365)), end: endOfDay(now) };
      default:
        return { start: startOfDay(subDays(now, 30)), end: endOfDay(now) };
    }
  }

  // Build MongoDB filter from report filter
  private buildMongoFilter(filter: ReportFilter): any {
    const { field, operator, value, relativeDateOption } = filter;

    // Handle relative date filters
    if (operator === 'relative_date' && relativeDateOption) {
      const { start, end } = this.getRelativeDateRange(relativeDateOption);
      return { [field]: { $gte: start, $lte: end } };
    }

    switch (operator) {
      case 'equals':
        return { [field]: value };
      case 'not_equals':
        return { [field]: { $ne: value } };
      case 'contains':
        return { [field]: { $regex: value, $options: 'i' } };
      case 'not_contains':
        return { [field]: { $not: { $regex: value, $options: 'i' } } };
      case 'starts_with':
        return { [field]: { $regex: `^${value}`, $options: 'i' } };
      case 'ends_with':
        return { [field]: { $regex: `${value}$`, $options: 'i' } };
      case 'greater_than':
        return { [field]: { $gt: value } };
      case 'less_than':
        return { [field]: { $lt: value } };
      case 'greater_than_or_equal':
        return { [field]: { $gte: value } };
      case 'less_than_or_equal':
        return { [field]: { $lte: value } };
      case 'in':
        return { [field]: { $in: Array.isArray(value) ? value : [value] } };
      case 'not_in':
        return { [field]: { $nin: Array.isArray(value) ? value : [value] } };
      case 'is_null':
        return { $or: [{ [field]: null }, { [field]: { $exists: false } }] };
      case 'is_not_null':
        return { [field]: { $exists: true, $ne: null } };
      case 'between':
        if (Array.isArray(value) && value.length === 2) {
          return { [field]: { $gte: value[0], $lte: value[1] } };
        }
        return {};
      default:
        return {};
    }
  }

  // Build aggregation expression for a metric
  private buildAggregationExpression(metric: ReportMetric): any {
    const { field, aggregation } = metric;

    switch (aggregation) {
      case 'count':
        return { $sum: 1 };
      case 'count_distinct':
        return { $addToSet: `$${field}` };
      case 'sum':
        return { $sum: `$${field}` };
      case 'avg':
        return { $avg: `$${field}` };
      case 'min':
        return { $min: `$${field}` };
      case 'max':
        return { $max: `$${field}` };
      default:
        return { $sum: 1 };
    }
  }

  // Get computed fields for a data source (calculated at query time)
  private getComputedFieldsForDataSource(dataSource: ReportDataSource): Record<string, any> {
    const now = new Date();
    const msPerDay = 1000 * 60 * 60 * 24;

    switch (dataSource) {
      case 'leads':
        return {
          // Days since lead was created
          daysSinceCreated: {
            $divide: [
              { $subtract: [now, '$createdAt'] },
              msPerDay
            ]
          },
          // Days from creation to conversion (for converted leads)
          timeToConversion: {
            $cond: {
              if: { $and: [{ $ne: ['$convertedAt', null] }, { $ne: ['$createdAt', null] }] },
              then: { $divide: [{ $subtract: ['$convertedAt', '$createdAt'] }, msPerDay] },
              else: null
            }
          },
          // Days in current stage (based on last stage change or creation)
          timeInCurrentStage: {
            $divide: [
              { $subtract: [now, { $ifNull: ['$stageChangedAt', '$createdAt'] }] },
              msPerDay
            ]
          }
        };

      case 'tasks':
        return {
          // Days from creation to completion
          timeToComplete: {
            $cond: {
              if: { $and: [{ $ne: ['$completedAt', null] }, { $ne: ['$createdAt', null] }] },
              then: { $divide: [{ $subtract: ['$completedAt', '$createdAt'] }, msPerDay] },
              else: null
            }
          },
          // Days past due date (for overdue tasks)
          daysOverdue: {
            $cond: {
              if: {
                $and: [
                  { $ne: ['$dueDate', null] },
                  { $lt: ['$dueDate', now] },
                  { $ne: ['$status', 'completed'] }
                ]
              },
              then: { $divide: [{ $subtract: [now, '$dueDate'] }, msPerDay] },
              else: 0
            }
          }
        };

      case 'invoices':
        return {
          // Days from issue to payment
          daysToPayment: {
            $cond: {
              if: { $and: [{ $ne: ['$paidAt', null] }, { $ne: ['$issueDate', null] }] },
              then: { $divide: [{ $subtract: ['$paidAt', '$issueDate'] }, msPerDay] },
              else: null
            }
          },
          // Days past due date
          daysOverdue: {
            $cond: {
              if: {
                $and: [
                  { $ne: ['$dueDate', null] },
                  { $lt: ['$dueDate', now] },
                  { $ne: ['$status', 'paid'] },
                  { $ne: ['$status', 'cancelled'] }
                ]
              },
              then: { $divide: [{ $subtract: [now, '$dueDate'] }, msPerDay] },
              else: 0
            }
          }
        };

      case 'deals':
        return {
          // Days from creation to close
          timeToClose: {
            $cond: {
              if: { $and: [{ $ne: ['$closedAt', null] }, { $ne: ['$createdAt', null] }] },
              then: { $divide: [{ $subtract: ['$closedAt', '$createdAt'] }, msPerDay] },
              else: null
            }
          },
          // Days in pipeline
          daysInPipeline: {
            $divide: [
              { $subtract: [now, '$createdAt'] },
              msPerDay
            ]
          }
        };

      default:
        return {};
    }
  }

  // Build group key for time grouping
  private buildTimeGroupKey(field: string, timeGrouping: string): any {
    switch (timeGrouping) {
      case 'day':
        return {
          year: { $year: `$${field}` },
          month: { $month: `$${field}` },
          day: { $dayOfMonth: `$${field}` },
        };
      case 'week':
        return {
          year: { $year: `$${field}` },
          week: { $week: `$${field}` },
        };
      case 'month':
        return {
          year: { $year: `$${field}` },
          month: { $month: `$${field}` },
        };
      case 'quarter':
        return {
          year: { $year: `$${field}` },
          quarter: { $ceil: { $divide: [{ $month: `$${field}` }, 3] } },
        };
      case 'year':
        return { year: { $year: `$${field}` } };
      default:
        return `$${field}`;
    }
  }

  // Execute a report configuration
  async executeReport(
    organizationId: string,
    config: ReportConfig
  ): Promise<ReportResult> {
    const startTime = Date.now();
    const model = DATA_SOURCE_MODELS[config.dataSource];

    if (!model) {
      throw new Error(`Invalid data source: ${config.dataSource}`);
    }

    // Build match stage - organizationId must be ObjectId for proper matching
    const matchConditions: any = { organizationId: new mongoose.Types.ObjectId(organizationId) };
    for (const filter of config.filters) {
      const filterCondition = this.buildMongoFilter(filter);
      Object.assign(matchConditions, filterCondition);
    }

    // Build aggregation pipeline
    const pipeline: any[] = [{ $match: matchConditions }];

    // Add computed fields stage for time-based calculations
    const computedFields = this.getComputedFieldsForDataSource(config.dataSource);
    if (Object.keys(computedFields).length > 0) {
      pipeline.push({ $addFields: computedFields });
    }

    // If we have group by, build aggregation
    if (config.groupBy && config.groupBy.length > 0) {
      const groupKey: any = {};
      for (const group of config.groupBy) {
        if (group.timeGrouping) {
          groupKey[group.field] = this.buildTimeGroupKey(group.field, group.timeGrouping);
        } else {
          groupKey[group.field] = `$${group.field}`;
        }
      }

      const groupStage: any = { _id: groupKey };

      // Add metric aggregations
      for (const metric of config.metrics) {
        const key = metric.label || `${metric.aggregation}_${metric.field.replace(/\./g, '_')}`;
        groupStage[key] = this.buildAggregationExpression(metric);
      }

      pipeline.push({ $group: groupStage });

      // Handle count_distinct - convert set to size
      const projectStage: any = { _id: 1 };
      for (const metric of config.metrics) {
        const key = metric.label || `${metric.aggregation}_${metric.field.replace(/\./g, '_')}`;
        if (metric.aggregation === 'count_distinct') {
          projectStage[key] = { $size: `$${key}` };
        } else {
          projectStage[key] = 1;
        }
      }
      pipeline.push({ $project: projectStage });

      // Add sort if specified
      if (config.sortBy && config.sortBy.length > 0) {
        const sortStage: any = {};
        for (const sort of config.sortBy) {
          sortStage[sort.field] = sort.direction === 'asc' ? 1 : -1;
        }
        pipeline.push({ $sort: sortStage });
      } else {
        // Default sort by first metric descending
        const firstMetric = config.metrics[0];
        const key = firstMetric.label || `${firstMetric.aggregation}_${firstMetric.field.replace(/\./g, '_')}`;
        pipeline.push({ $sort: { [key]: -1 } });
      }

      // Apply limit
      if (config.limit) {
        pipeline.push({ $limit: config.limit });
      } else if (config.groupBy[0]?.limit) {
        pipeline.push({ $limit: config.groupBy[0].limit });
      }
    } else {
      // No group by - just aggregate all matching documents
      const groupStage: any = { _id: null };

      for (const metric of config.metrics) {
        const key = metric.label || `${metric.aggregation}_${metric.field.replace(/\./g, '_')}`;
        groupStage[key] = this.buildAggregationExpression(metric);
      }

      pipeline.push({ $group: groupStage });

      // Handle count_distinct
      const projectStage: any = { _id: 0 };
      for (const metric of config.metrics) {
        const key = metric.label || `${metric.aggregation}_${metric.field.replace(/\./g, '_')}`;
        if (metric.aggregation === 'count_distinct') {
          projectStage[key] = { $size: `$${key}` };
        } else {
          projectStage[key] = 1;
        }
      }
      pipeline.push({ $project: projectStage });
    }

    // Execute aggregation
    const results = await model.aggregate(pipeline);

    // Format results based on chart type
    let formattedData = results;

    if (config.groupBy && config.groupBy.length > 0) {
      // Flatten _id into result object and format dates
      formattedData = results.map((row: any) => {
        const formatted: any = { ...row };
        if (row._id) {
          for (const [key, value] of Object.entries(row._id)) {
            if (typeof value === 'object' && value !== null) {
              // Time grouping - reconstruct date string
              const v = value as any;
              if (v.year && v.month && v.day) {
                formatted[key] = `${v.year}-${String(v.month).padStart(2, '0')}-${String(v.day).padStart(2, '0')}`;
              } else if (v.year && v.month) {
                formatted[key] = `${v.year}-${String(v.month).padStart(2, '0')}`;
              } else if (v.year && v.week) {
                formatted[key] = `${v.year}-W${String(v.week).padStart(2, '0')}`;
              } else if (v.year && v.quarter) {
                formatted[key] = `${v.year}-Q${v.quarter}`;
              } else if (v.year) {
                formatted[key] = String(v.year);
              }
            } else {
              formatted[key] = value;
            }
          }
          delete formatted._id;
        }
        return formatted;
      });
    }

    const executionTime = Date.now() - startTime;

    return {
      data: formattedData,
      summary: formattedData.length === 1 && !config.groupBy?.length ? formattedData[0] : undefined,
      meta: {
        executionTimeMs: executionTime,
        rowCount: formattedData.length,
        config,
      },
    };
  }

  // CRUD for saved reports
  async createReport(
    organizationId: string,
    userId: string,
    data: {
      name: string;
      description?: string;
      config: ReportConfig;
      isShared?: boolean;
      isPinned?: boolean;
    }
  ): Promise<ISavedReport> {
    const report = await SavedReportModel.create({
      organizationId,
      createdBy: userId,
      name: data.name,
      description: data.description,
      config: data.config,
      isShared: data.isShared || false,
      isPinned: data.isPinned || false,
    });
    return report;
  }

  async getReports(
    organizationId: string,
    userId: string,
    options: { includeShared?: boolean; pinnedOnly?: boolean } = {}
  ): Promise<ISavedReport[]> {
    const query: any = { organizationId };

    if (options.pinnedOnly) {
      query.isPinned = true;
      query.$or = [{ createdBy: userId }, { isShared: true }];
    } else if (options.includeShared) {
      query.$or = [{ createdBy: userId }, { isShared: true }];
    } else {
      query.createdBy = userId;
    }

    return SavedReportModel.find(query).sort({ updatedAt: -1 });
  }

  async getReportById(
    organizationId: string,
    reportId: string,
    userId: string
  ): Promise<ISavedReport | null> {
    const report = await SavedReportModel.findOne({
      _id: reportId,
      organizationId,
      $or: [{ createdBy: userId }, { isShared: true }],
    });
    return report;
  }

  async updateReport(
    organizationId: string,
    reportId: string,
    userId: string,
    data: Partial<{
      name: string;
      description: string;
      config: ReportConfig;
      isShared: boolean;
      isPinned: boolean;
    }>
  ): Promise<ISavedReport | null> {
    // Only allow updating own reports
    const report = await SavedReportModel.findOneAndUpdate(
      { _id: reportId, organizationId, createdBy: userId },
      { $set: data },
      { new: true }
    );
    return report;
  }

  async deleteReport(
    organizationId: string,
    reportId: string,
    userId: string
  ): Promise<boolean> {
    // Only allow deleting own reports
    const result = await SavedReportModel.deleteOne({
      _id: reportId,
      organizationId,
      createdBy: userId,
    });
    return result.deletedCount > 0;
  }

  async runSavedReport(
    organizationId: string,
    reportId: string,
    userId: string
  ): Promise<ReportResult> {
    const report = await this.getReportById(organizationId, reportId, userId);
    if (!report) {
      throw new Error('Report not found');
    }

    // Update lastRunAt
    await SavedReportModel.updateOne(
      { _id: reportId },
      { $set: { lastRunAt: new Date() } }
    );

    return this.executeReport(organizationId, report.config);
  }
}

export const customReportsService = new CustomReportsService();
