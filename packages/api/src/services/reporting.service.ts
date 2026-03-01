import { ContactModel } from '../models/schemas/contact.schema';
import { LeadModel } from '../models/schemas/lead.schema';
import { WorkflowInstanceModel } from '../models/schemas/workflowInstance.schema';
import { TaskModel } from '../models/schemas/task.schema';
import { EventModel } from '../models/schemas/event.schema';
import { InvoiceModel } from '../models/schemas/invoice.schema';
import { PaymentModel } from '../models/schemas/payment.schema';
import { AssetModel } from '../models/schemas/asset.schema';
import { MessageModel } from '../models/schemas/message.schema';
import type { ObjectId } from '@standard/shared';

// ============ Interfaces ============

interface DateRange {
  startDate: Date;
  endDate: Date;
}

interface ReportFilters {
  organizationId: string;
  dateRange?: DateRange;
  locationId?: string;
  userId?: string;
  contactType?: string;
}

// ============ Pipeline & Sales Reports ============

interface PipelineReport {
  totalLeads: number;
  leadsByStage: Array<{ stage: string; count: number; value: number }>;
  leadsBySource: Array<{ source: string; count: number }>;
  conversionRate: number;
  avgTimeToConversion: number; // In days
  newLeadsThisPeriod: number;
  convertedThisPeriod: number;
  lostThisPeriod: number;
}

interface SalesFunnelReport {
  periods: Array<{
    period: string;
    newLeads: number;
    qualified: number;
    converted: number;
    lost: number;
    conversionRate: number;
  }>;
}

// ============ Workflow Reports ============

interface WorkflowHealthReport {
  totalActive: number;
  byStatus: Record<string, number>;
  byTemplate: Array<{ templateId: string; templateName: string; count: number; avgCompletionDays: number }>;
  overdueSteps: number;
  blockedInstances: number;
  avgCompletionTime: number; // In days
  completedThisPeriod: number;
}

// ============ Task Reports ============

interface TaskPerformanceReport {
  totalTasks: number;
  byStatus: Record<string, number>;
  byPriority: Record<string, number>;
  overdueCount: number;
  dueTodayCount: number;
  completedThisPeriod: number;
  avgCompletionTime: number; // In hours
  byAssignee: Array<{ userId: string; userName: string; total: number; completed: number; overdue: number }>;
}

// ============ Scheduling Reports ============

interface SchedulingReport {
  totalEvents: number;
  byStatus: Record<string, number>;
  byType: Array<{ typeId: string; typeName: string; count: number }>;
  utilizationRate: number; // Percentage of available slots used
  noShowRate: number;
  cancelledCount: number;
  upcomingCount: number;
}

// ============ Financial Reports ============

interface FinancialSummaryReport {
  totalRevenue: number;
  totalOutstanding: number;
  totalOverdue: number;
  invoicesByStatus: Record<string, number>;
  revenueByMonth: Array<{ year: number; month: number; revenue: number }>;
  avgInvoiceValue: number;
  avgPaymentTime: number; // Days from invoice to payment
  topContactsByRevenue: Array<{ contactId: string; contactName: string; totalPaid: number }>;
}

// ============ Contact Reports ============

interface ContactReport {
  totalContacts: number;
  byType: Record<string, number>;
  byStatus: Record<string, number>;
  newThisPeriod: number;
  churnedThisPeriod: number;
  growthRate: number;
}

// ============ Dashboard Summary ============

interface DashboardSummary {
  // Key metrics
  activeContacts: number;
  activeLeads: number;
  activeWorkflows: number;
  openTasks: number;
  upcomingEvents: number;
  pendingInvoices: number;
  overdueInvoices: number;
  revenueThisMonth: number;
  // Quick stats
  tasksCompletedToday: number;
  eventsToday: number;
  newContactsThisWeek: number;
  newLeadsThisWeek: number;
}

class ReportingService {
  // ============ Pipeline & Sales ============

  async getPipelineReport(filters: ReportFilters): Promise<PipelineReport> {
    const { organizationId, dateRange, locationId } = filters;
    const matchFilter: any = { organizationId };
    if (locationId) matchFilter.locationId = locationId;

    let periodFilter: any = {};
    if (dateRange) {
      periodFilter = { createdAt: { $gte: dateRange.startDate, $lte: dateRange.endDate } };
    }

    const [
      totalLeads,
      stageAgg,
      sourceAgg,
      conversions,
      newLeads,
      converted,
      lost,
      avgConversionTime,
    ] = await Promise.all([
      LeadModel.countDocuments({ ...matchFilter, status: { $ne: 'converted' } }),
      // By stage
      LeadModel.aggregate([
        { $match: { ...matchFilter, status: { $nin: ['converted', 'lost'] } } },
        {
          $group: {
            _id: '$currentStageId',
            count: { $sum: 1 },
            value: { $sum: '$estimatedValue' },
          },
        },
        {
          $lookup: {
            from: 'pipelinestages',
            localField: '_id',
            foreignField: '_id',
            as: 'stage',
          },
        },
        { $unwind: { path: '$stage', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            stage: { $ifNull: ['$stage.name', 'Unknown'] },
            count: 1,
            value: 1,
          },
        },
      ]),
      // By source
      LeadModel.aggregate([
        { $match: matchFilter },
        { $group: { _id: '$source', count: { $sum: 1 } } },
        { $project: { source: { $ifNull: ['$_id', 'Unknown'] }, count: 1 } },
      ]),
      // Conversion rate
      Promise.all([
        LeadModel.countDocuments({ ...matchFilter, status: 'converted' }),
        LeadModel.countDocuments(matchFilter),
      ]),
      // New leads this period
      LeadModel.countDocuments({ ...matchFilter, ...periodFilter }),
      // Converted this period
      LeadModel.countDocuments({
        ...matchFilter,
        status: 'converted',
        convertedAt: dateRange
          ? { $gte: dateRange.startDate, $lte: dateRange.endDate }
          : { $exists: true },
      }),
      // Lost this period
      LeadModel.countDocuments({
        ...matchFilter,
        status: 'lost',
        lostAt: dateRange
          ? { $gte: dateRange.startDate, $lte: dateRange.endDate }
          : { $exists: true },
      }),
      // Avg conversion time
      LeadModel.aggregate([
        { $match: { ...matchFilter, status: 'converted', convertedAt: { $exists: true } } },
        {
          $project: {
            conversionDays: {
              $divide: [{ $subtract: ['$convertedAt', '$createdAt'] }, 1000 * 60 * 60 * 24],
            },
          },
        },
        { $group: { _id: null, avg: { $avg: '$conversionDays' } } },
      ]),
    ]);

    const [convertedCount, totalCount] = conversions;
    const conversionRate = totalCount > 0 ? (convertedCount / totalCount) * 100 : 0;

    return {
      totalLeads,
      leadsByStage: stageAgg.map((s) => ({ stage: s.stage, count: s.count, value: s.value || 0 })),
      leadsBySource: sourceAgg.map((s) => ({ source: s.source, count: s.count })),
      conversionRate: Math.round(conversionRate * 100) / 100,
      avgTimeToConversion: avgConversionTime[0]?.avg || 0,
      newLeadsThisPeriod: newLeads,
      convertedThisPeriod: converted,
      lostThisPeriod: lost,
    };
  }

  // ============ Workflow Health ============

  async getWorkflowHealthReport(filters: ReportFilters): Promise<WorkflowHealthReport> {
    const { organizationId, dateRange } = filters;
    const matchFilter: any = { organizationId };

    const now = new Date();

    const [totalActive, statusCounts, templateStats, overdueSteps, completedPeriod, avgCompletion] =
      await Promise.all([
        WorkflowInstanceModel.countDocuments({ ...matchFilter, status: 'active' }),
        // By status
        WorkflowInstanceModel.aggregate([
          { $match: matchFilter },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        // By template with avg completion
        WorkflowInstanceModel.aggregate([
          { $match: { ...matchFilter, status: 'completed' } },
          {
            $group: {
              _id: '$templateId',
              count: { $sum: 1 },
              avgDays: {
                $avg: {
                  $divide: [{ $subtract: ['$completedAt', '$createdAt'] }, 1000 * 60 * 60 * 24],
                },
              },
            },
          },
          {
            $lookup: {
              from: 'workflowtemplates',
              localField: '_id',
              foreignField: '_id',
              as: 'template',
            },
          },
          { $unwind: { path: '$template', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              templateId: '$_id',
              templateName: { $ifNull: ['$template.name', 'Unknown'] },
              count: 1,
              avgCompletionDays: { $round: ['$avgDays', 1] },
            },
          },
        ]),
        // Overdue steps
        WorkflowInstanceModel.aggregate([
          { $match: { ...matchFilter, status: 'active' } },
          { $unwind: '$steps' },
          {
            $match: {
              'steps.status': 'pending',
              'steps.dueDate': { $lt: now },
            },
          },
          { $count: 'count' },
        ]),
        // Completed this period
        WorkflowInstanceModel.countDocuments({
          ...matchFilter,
          status: 'completed',
          completedAt: dateRange
            ? { $gte: dateRange.startDate, $lte: dateRange.endDate }
            : { $exists: true },
        }),
        // Avg completion time overall
        WorkflowInstanceModel.aggregate([
          { $match: { ...matchFilter, status: 'completed' } },
          {
            $project: {
              days: { $divide: [{ $subtract: ['$completedAt', '$createdAt'] }, 1000 * 60 * 60 * 24] },
            },
          },
          { $group: { _id: null, avg: { $avg: '$days' } } },
        ]),
      ]);

    const byStatus: Record<string, number> = {};
    statusCounts.forEach((s: { _id: string; count: number }) => {
      byStatus[s._id] = s.count;
    });

    return {
      totalActive,
      byStatus,
      byTemplate: templateStats,
      overdueSteps: overdueSteps[0]?.count || 0,
      blockedInstances: byStatus['paused'] || 0,
      avgCompletionTime: avgCompletion[0]?.avg || 0,
      completedThisPeriod: completedPeriod,
    };
  }

  // ============ Task Performance ============

  async getTaskPerformanceReport(filters: ReportFilters): Promise<TaskPerformanceReport> {
    const { organizationId, dateRange, userId } = filters;
    const matchFilter: any = { organizationId };
    if (userId) matchFilter.assignedTo = userId;

    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart);
    todayEnd.setDate(todayEnd.getDate() + 1);

    const [totalTasks, statusCounts, priorityCounts, overdue, dueToday, completedPeriod, avgTime, byAssignee] =
      await Promise.all([
        TaskModel.countDocuments(matchFilter),
        TaskModel.aggregate([
          { $match: matchFilter },
          { $group: { _id: '$status', count: { $sum: 1 } } },
        ]),
        TaskModel.aggregate([
          { $match: matchFilter },
          { $group: { _id: '$priority', count: { $sum: 1 } } },
        ]),
        TaskModel.countDocuments({
          ...matchFilter,
          status: { $in: ['pending', 'in_progress'] },
          dueDate: { $lt: now },
        }),
        TaskModel.countDocuments({
          ...matchFilter,
          status: { $in: ['pending', 'in_progress'] },
          dueDate: { $gte: todayStart, $lt: todayEnd },
        }),
        TaskModel.countDocuments({
          ...matchFilter,
          status: 'completed',
          completedAt: dateRange
            ? { $gte: dateRange.startDate, $lte: dateRange.endDate }
            : { $exists: true },
        }),
        TaskModel.aggregate([
          { $match: { ...matchFilter, status: 'completed', completedAt: { $exists: true } } },
          {
            $project: {
              hours: { $divide: [{ $subtract: ['$completedAt', '$createdAt'] }, 1000 * 60 * 60] },
            },
          },
          { $group: { _id: null, avg: { $avg: '$hours' } } },
        ]),
        TaskModel.aggregate([
          { $match: matchFilter },
          {
            $group: {
              _id: '$assignedTo',
              total: { $sum: 1 },
              completed: { $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] } },
              overdue: {
                $sum: {
                  $cond: [
                    {
                      $and: [
                        { $in: ['$status', ['pending', 'in_progress']] },
                        { $lt: ['$dueDate', now] },
                      ],
                    },
                    1,
                    0,
                  ],
                },
              },
            },
          },
          {
            $lookup: {
              from: 'users',
              localField: '_id',
              foreignField: '_id',
              as: 'user',
            },
          },
          { $unwind: { path: '$user', preserveNullAndEmptyArrays: true } },
          {
            $project: {
              userId: '$_id',
              userName: {
                $concat: [
                  { $ifNull: ['$user.firstName', ''] },
                  ' ',
                  { $ifNull: ['$user.lastName', ''] },
                ],
              },
              total: 1,
              completed: 1,
              overdue: 1,
            },
          },
        ]),
      ]);

    const byStatus: Record<string, number> = {};
    statusCounts.forEach((s: { _id: string; count: number }) => {
      byStatus[s._id] = s.count;
    });

    const byPriority: Record<string, number> = {};
    priorityCounts.forEach((p: { _id: string; count: number }) => {
      byPriority[p._id] = p.count;
    });

    return {
      totalTasks,
      byStatus,
      byPriority,
      overdueCount: overdue,
      dueTodayCount: dueToday,
      completedThisPeriod: completedPeriod,
      avgCompletionTime: avgTime[0]?.avg || 0,
      byAssignee,
    };
  }

  // ============ Scheduling ============

  async getSchedulingReport(filters: ReportFilters): Promise<SchedulingReport> {
    const { organizationId, dateRange, locationId } = filters;
    const matchFilter: any = { organizationId };
    if (locationId) matchFilter.locationId = locationId;

    const now = new Date();

    const [totalEvents, statusCounts, typeCounts, noShows, cancelled, upcoming] = await Promise.all([
      EventModel.countDocuments({
        ...matchFilter,
        ...(dateRange && { startTime: { $gte: dateRange.startDate, $lte: dateRange.endDate } }),
      }),
      EventModel.aggregate([
        {
          $match: {
            ...matchFilter,
            ...(dateRange && { startTime: { $gte: dateRange.startDate, $lte: dateRange.endDate } }),
          },
        },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      EventModel.aggregate([
        {
          $match: {
            ...matchFilter,
            ...(dateRange && { startTime: { $gte: dateRange.startDate, $lte: dateRange.endDate } }),
          },
        },
        { $group: { _id: '$eventTypeId', count: { $sum: 1 } } },
        {
          $lookup: {
            from: 'eventtypes',
            localField: '_id',
            foreignField: '_id',
            as: 'type',
          },
        },
        { $unwind: { path: '$type', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            typeId: '$_id',
            typeName: { $ifNull: ['$type.name', 'Unknown'] },
            count: 1,
          },
        },
      ]),
      EventModel.countDocuments({
        ...matchFilter,
        status: 'no_show',
        ...(dateRange && { startTime: { $gte: dateRange.startDate, $lte: dateRange.endDate } }),
      }),
      EventModel.countDocuments({
        ...matchFilter,
        status: 'cancelled',
        ...(dateRange && { startTime: { $gte: dateRange.startDate, $lte: dateRange.endDate } }),
      }),
      EventModel.countDocuments({
        ...matchFilter,
        status: { $in: ['scheduled', 'confirmed'] },
        startTime: { $gte: now },
      }),
    ]);

    const byStatus: Record<string, number> = {};
    statusCounts.forEach((s: { _id: string; count: number }) => {
      byStatus[s._id] = s.count;
    });

    const completedCount = byStatus['completed'] || 0;
    const noShowRate = totalEvents > 0 ? (noShows / totalEvents) * 100 : 0;

    return {
      totalEvents,
      byStatus,
      byType: typeCounts,
      utilizationRate: 0, // Would need availability data to calculate
      noShowRate: Math.round(noShowRate * 100) / 100,
      cancelledCount: cancelled,
      upcomingCount: upcoming,
    };
  }

  // ============ Financial Summary ============

  async getFinancialSummaryReport(filters: ReportFilters): Promise<FinancialSummaryReport> {
    const { organizationId, dateRange } = filters;
    const matchFilter: any = { organizationId };

    const now = new Date();
    const startOfYear = new Date(now.getFullYear(), 0, 1);

    const [
      totalRevenue,
      outstanding,
      overdue,
      invoicesByStatus,
      revenueByMonth,
      avgValue,
      avgPaymentTime,
      topContacts,
    ] = await Promise.all([
      // Total revenue (all successful payments)
      PaymentModel.aggregate([
        { $match: { ...matchFilter, status: 'succeeded' } },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      // Outstanding
      InvoiceModel.aggregate([
        { $match: { ...matchFilter, status: { $in: ['sent', 'viewed', 'partial'] } } },
        { $group: { _id: null, total: { $sum: '$amountDue' } } },
      ]),
      // Overdue
      InvoiceModel.aggregate([
        {
          $match: {
            ...matchFilter,
            dueDate: { $lt: now },
            status: { $in: ['sent', 'viewed', 'partial', 'overdue'] },
          },
        },
        { $group: { _id: null, total: { $sum: '$amountDue' } } },
      ]),
      // Invoices by status
      InvoiceModel.aggregate([
        { $match: matchFilter },
        { $group: { _id: '$status', count: { $sum: 1 } } },
      ]),
      // Revenue by month (last 12 months)
      PaymentModel.aggregate([
        {
          $match: {
            ...matchFilter,
            status: 'succeeded',
            processedAt: { $gte: startOfYear },
          },
        },
        {
          $group: {
            _id: { year: { $year: '$processedAt' }, month: { $month: '$processedAt' } },
            revenue: { $sum: '$amount' },
          },
        },
        {
          $project: {
            _id: 0,
            year: '$_id.year',
            month: '$_id.month',
            revenue: 1,
          },
        },
        { $sort: { year: 1, month: 1 } },
      ]),
      // Avg invoice value
      InvoiceModel.aggregate([
        { $match: matchFilter },
        { $group: { _id: null, avg: { $avg: '$total' } } },
      ]),
      // Avg payment time
      InvoiceModel.aggregate([
        { $match: { ...matchFilter, status: 'paid', paidAt: { $exists: true } } },
        {
          $project: {
            days: { $divide: [{ $subtract: ['$paidAt', '$issueDate'] }, 1000 * 60 * 60 * 24] },
          },
        },
        { $group: { _id: null, avg: { $avg: '$days' } } },
      ]),
      // Top contacts by revenue
      PaymentModel.aggregate([
        { $match: { ...matchFilter, status: 'succeeded' } },
        { $group: { _id: '$contactId', totalPaid: { $sum: '$amount' } } },
        { $sort: { totalPaid: -1 } },
        { $limit: 10 },
        {
          $lookup: {
            from: 'contacts',
            localField: '_id',
            foreignField: '_id',
            as: 'contact',
          },
        },
        { $unwind: { path: '$contact', preserveNullAndEmptyArrays: true } },
        {
          $project: {
            contactId: '$_id',
            contactName: {
              $concat: [
                { $ifNull: ['$contact.attributes.firstName', ''] },
                ' ',
                { $ifNull: ['$contact.attributes.lastName', ''] },
              ],
            },
            totalPaid: 1,
          },
        },
      ]),
    ]);

    const byStatus: Record<string, number> = {};
    invoicesByStatus.forEach((s: { _id: string; count: number }) => {
      byStatus[s._id] = s.count;
    });

    return {
      totalRevenue: totalRevenue[0]?.total || 0,
      totalOutstanding: outstanding[0]?.total || 0,
      totalOverdue: overdue[0]?.total || 0,
      invoicesByStatus: byStatus,
      revenueByMonth,
      avgInvoiceValue: avgValue[0]?.avg || 0,
      avgPaymentTime: avgPaymentTime[0]?.avg || 0,
      topContactsByRevenue: topContacts,
    };
  }

  // ============ Contact Report ============

  async getContactReport(filters: ReportFilters): Promise<ContactReport> {
    const { organizationId, dateRange } = filters;
    const matchFilter: any = { organizationId };

    const [totalContacts, byType, byStatus, newPeriod] = await Promise.all([
      ContactModel.countDocuments(matchFilter),
      ContactModel.aggregate([
        { $match: matchFilter },
        { $group: { _id: '$contactType', count: { $sum: 1 } } },
      ]),
      ContactModel.aggregate([
        { $match: matchFilter },
        { $group: { _id: '$lifecycleStatus', count: { $sum: 1 } } },
      ]),
      ContactModel.countDocuments({
        ...matchFilter,
        ...(dateRange && { createdAt: { $gte: dateRange.startDate, $lte: dateRange.endDate } }),
      }),
    ]);

    const typeMap: Record<string, number> = {};
    byType.forEach((t: { _id: string; count: number }) => {
      typeMap[t._id] = t.count;
    });

    const statusMap: Record<string, number> = {};
    byStatus.forEach((s: { _id: string; count: number }) => {
      statusMap[s._id] = s.count;
    });

    return {
      totalContacts,
      byType: typeMap,
      byStatus: statusMap,
      newThisPeriod: newPeriod,
      churnedThisPeriod: 0, // Would need churn tracking
      growthRate: 0, // Would need historical data
    };
  }

  // ============ Dashboard Summary ============

  async getDashboardSummary(organizationId: string): Promise<DashboardSummary> {
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const todayEnd = new Date(todayStart);
    todayEnd.setDate(todayEnd.getDate() + 1);
    const weekAgo = new Date(now);
    weekAgo.setDate(weekAgo.getDate() - 7);
    const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      activeContacts,
      activeLeads,
      activeWorkflows,
      openTasks,
      upcomingEvents,
      pendingInvoices,
      overdueInvoices,
      revenueThisMonth,
      tasksCompletedToday,
      eventsToday,
      newContactsThisWeek,
      newLeadsThisWeek,
    ] = await Promise.all([
      ContactModel.countDocuments({
        organizationId,
        lifecycleStatus: { $nin: ['archived', 'inactive'] },
      }),
      LeadModel.countDocuments({
        organizationId,
        status: { $nin: ['converted', 'lost'] },
      }),
      WorkflowInstanceModel.countDocuments({ organizationId, status: 'active' }),
      TaskModel.countDocuments({
        organizationId,
        status: { $in: ['pending', 'in_progress'] },
      }),
      EventModel.countDocuments({
        organizationId,
        status: { $in: ['scheduled', 'confirmed'] },
        startTime: { $gte: now },
      }),
      InvoiceModel.countDocuments({
        organizationId,
        status: { $in: ['sent', 'viewed', 'partial'] },
      }),
      InvoiceModel.countDocuments({
        organizationId,
        status: { $in: ['sent', 'viewed', 'partial', 'overdue'] },
        dueDate: { $lt: now },
      }),
      PaymentModel.aggregate([
        {
          $match: {
            organizationId,
            status: 'succeeded',
            processedAt: { $gte: monthStart },
          },
        },
        { $group: { _id: null, total: { $sum: '$amount' } } },
      ]),
      TaskModel.countDocuments({
        organizationId,
        status: 'completed',
        completedAt: { $gte: todayStart, $lt: todayEnd },
      }),
      EventModel.countDocuments({
        organizationId,
        startTime: { $gte: todayStart, $lt: todayEnd },
      }),
      ContactModel.countDocuments({
        organizationId,
        createdAt: { $gte: weekAgo },
      }),
      LeadModel.countDocuments({
        organizationId,
        createdAt: { $gte: weekAgo },
      }),
    ]);

    return {
      activeContacts,
      activeLeads,
      activeWorkflows,
      openTasks,
      upcomingEvents,
      pendingInvoices,
      overdueInvoices,
      revenueThisMonth: revenueThisMonth[0]?.total || 0,
      tasksCompletedToday,
      eventsToday,
      newContactsThisWeek,
      newLeadsThisWeek,
    };
  }

  // ============ CSV Export ============

  async exportContactsCsv(organizationId: string): Promise<string> {
    const contacts = await ContactModel.find({ organizationId }).lean();

    const headers = [
      'ID',
      'Type',
      'First Name',
      'Last Name',
      'Email',
      'Phone',
      'Company',
      'Status',
      'Created At',
    ];
    const rows = contacts.map((c) => [
      c._id.toString(),
      c.contactType,
      c.attributes?.firstName || '',
      c.attributes?.lastName || '',
      c.attributes?.email || '',
      c.attributes?.phone || '',
      c.attributes?.company || '',
      c.status || '',
      c.createdAt?.toISOString() || '',
    ]);

    return [headers.join(','), ...rows.map((r) => r.map((v) => `"${v}"`).join(','))].join('\n');
  }

  async exportInvoicesCsv(organizationId: string): Promise<string> {
    const invoices = await InvoiceModel.find({ organizationId })
      .populate('contactId', 'attributes.firstName attributes.lastName')
      .lean();

    const headers = [
      'Invoice Number',
      'Contact',
      'Status',
      'Issue Date',
      'Due Date',
      'Subtotal',
      'Tax',
      'Total',
      'Paid',
      'Due',
    ];
    const rows = invoices.map((inv) => {
      const contact = inv.contactId as any;
      return [
        inv.invoiceNumber,
        contact ? `${contact.attributes?.firstName || ''} ${contact.attributes?.lastName || ''}`.trim() : '',
        inv.status,
        inv.issueDate?.toISOString().split('T')[0] || '',
        inv.dueDate?.toISOString().split('T')[0] || '',
        (inv.subtotal / 100).toFixed(2),
        (inv.taxTotal / 100).toFixed(2),
        (inv.total / 100).toFixed(2),
        (inv.amountPaid / 100).toFixed(2),
        (inv.amountDue / 100).toFixed(2),
      ];
    });

    return [headers.join(','), ...rows.map((r) => r.map((v) => `"${v}"`).join(','))].join('\n');
  }
}

export const reportingService = new ReportingService();
