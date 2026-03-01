import { Router, Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';
import { authenticate } from '../middleware/auth';
import { sendSuccess } from '../utils/response';
import { TaskModel } from '../models/schemas/task.schema';
import { EventModel } from '../models/schemas/event.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { WorkflowInstanceModel } from '../models/schemas/workflowInstance.schema';
import { AuditLogModel } from '../models/schemas/auditLog.schema';
import { InvoiceModel } from '../models/schemas/invoice.schema';

const router = Router();

// All routes require authentication
router.use(authenticate);

// Get most active modules (based on audit log activity over last 30 days)
router.get('/most-active-modules', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = new mongoose.Types.ObjectId(req.auth!.organizationId);
    const days = parseInt(req.query.days as string) || 30;
    const limit = parseInt(req.query.limit as string) || 4;

    // Calculate date range
    const since = new Date();
    since.setDate(since.getDate() - days);

    // Aggregate audit logs by entity type
    const pipeline = [
      {
        $match: {
          organizationId: organizationId,
          createdAt: { $gte: since },
        },
      },
      {
        $group: {
          _id: {
            entityType: '$entityType',
            moduleName: '$metadata.moduleName', // For custom modules
          },
          count: { $sum: 1 },
          lastActivity: { $max: '$createdAt' },
        },
      },
      {
        $sort: { count: -1 as const },
      },
      {
        $limit: limit + 10, // Get extra to filter out unwanted types
      },
    ];

    const results = await AuditLogModel.aggregate(pipeline);

    // Map entity types to module info with routes
    const moduleMapping: Record<string, { name: string; pluralName: string; route: string; icon: string; color: string }> = {
      task: { name: 'Tasks', pluralName: 'Tasks', route: '/tasks', icon: 'CheckSquare', color: '#f97316' },
      lead: { name: 'CRM', pluralName: 'Leads', route: '/crm', icon: 'Users', color: '#3b82f6' },
      deal: { name: 'CRM', pluralName: 'Deals', route: '/crm', icon: 'Users', color: '#3b82f6' },
      // CRM sub-entities should map to CRM
      pipeline_stage: { name: 'CRM', pluralName: 'Stages', route: '/crm', icon: 'Users', color: '#3b82f6' },
      deal_value_option: { name: 'CRM', pluralName: 'Options', route: '/crm', icon: 'Users', color: '#3b82f6' },
      lead_stage: { name: 'CRM', pluralName: 'Stages', route: '/crm', icon: 'Users', color: '#3b82f6' },
      contact: { name: 'Contacts', pluralName: 'Contacts', route: '/contacts', icon: 'User', color: '#06b6d4' },
      contact_lifecycle_config: { name: 'Contacts', pluralName: 'Contacts', route: '/contacts', icon: 'User', color: '#06b6d4' },
      event: { name: 'Calendar', pluralName: 'Events', route: '/calendar', icon: 'Calendar', color: '#8b5cf6' },
      appointment: { name: 'Appointments', pluralName: 'Appointments', route: '/appointments', icon: 'Calendar', color: '#8b5cf6' },
      document: { name: 'Files', pluralName: 'Documents', route: '/files', icon: 'FileText', color: '#ec4899' },
      file: { name: 'Files', pluralName: 'Files', route: '/files', icon: 'FileText', color: '#ec4899' },
      invoice: { name: 'Invoices', pluralName: 'Invoices', route: '/invoices', icon: 'Receipt', color: '#22c55e' },
      payment: { name: 'Financials', pluralName: 'Payments', route: '/financials', icon: 'CurrencyDollar', color: '#22c55e' },
      workflow: { name: 'Workflows', pluralName: 'Workflows', route: '/workflows', icon: 'FlowArrow', color: '#eab308' },
      workflow_instance: { name: 'Workflows', pluralName: 'Workflows', route: '/workflows', icon: 'FlowArrow', color: '#eab308' },
      workflow_template: { name: 'Workflows', pluralName: 'Workflows', route: '/workflows', icon: 'FlowArrow', color: '#eab308' },
      email: { name: 'Emails', pluralName: 'Emails', route: '/emails', icon: 'Envelope', color: '#14b8a6' },
      broadcast: { name: 'Messages', pluralName: 'Messages', route: '/messages', icon: 'Envelope', color: '#14b8a6' },
      asset: { name: 'Assets', pluralName: 'Assets', route: '/assets', icon: 'Cube', color: '#0ea5e9' },
      inventory: { name: 'Inventory', pluralName: 'Inventory', route: '/inventory', icon: 'Cube', color: '#0ea5e9' },
      service: { name: 'Services', pluralName: 'Services', route: '/services', icon: 'Briefcase', color: '#f43f5e' },
      form: { name: 'Forms', pluralName: 'Forms', route: '/forms', icon: 'ClipboardText', color: '#a855f7' },
      custom_record: { name: 'Custom', pluralName: 'Records', route: '/custom', icon: 'Cube', color: '#a855f7' },
    };

    // Process results and deduplicate by route
    const seenRoutes = new Set<string>();
    const modules: Array<{
      id: string;
      name: string;
      pluralName: string;
      route: string;
      icon: string;
      color: string;
      activityCount: number;
      lastActivity: Date;
    }> = [];

    for (const result of results) {
      const entityType = result._id.entityType?.toLowerCase();
      const moduleName = result._id.moduleName;

      // Skip internal/system entity types
      if (!entityType || ['user', 'organization', 'role', 'module_config', 'label_config', 'audit_log'].includes(entityType)) {
        continue;
      }

      let moduleInfo = moduleMapping[entityType];

      // Handle custom modules
      if (entityType === 'custom_record' && moduleName) {
        moduleInfo = {
          name: moduleName,
          pluralName: moduleName,
          route: `/custom/${moduleName.toLowerCase()}`,
          icon: 'Cube',
          color: '#a855f7',
        };
      }

      if (!moduleInfo) {
        // Fallback for unknown entity types - format nicely (remove underscores, title case)
        const formattedName = entityType
          .split('_')
          .map(word => word.charAt(0).toUpperCase() + word.slice(1))
          .join(' ');
        moduleInfo = {
          name: formattedName,
          pluralName: formattedName,
          route: `/${entityType.replace(/_/g, '-')}`,
          icon: 'Cube',
          color: '#71717a',
        };
      }

      // Deduplicate by route (e.g., workflow and workflow_instance both go to /workflows)
      if (seenRoutes.has(moduleInfo.route)) {
        // Add count to existing module
        const existing = modules.find(m => m.route === moduleInfo.route);
        if (existing) {
          existing.activityCount += result.count;
          if (result.lastActivity > existing.lastActivity) {
            existing.lastActivity = result.lastActivity;
          }
        }
        continue;
      }

      seenRoutes.add(moduleInfo.route);
      modules.push({
        id: entityType + (moduleName ? `-${moduleName}` : ''),
        name: moduleInfo.name,
        pluralName: moduleInfo.pluralName,
        route: moduleInfo.route,
        icon: moduleInfo.icon,
        color: moduleInfo.color,
        activityCount: result.count,
        lastActivity: result.lastActivity,
      });

      if (modules.length >= limit) {
        break;
      }
    }

    // Sort by activity count (in case deduplication changed order)
    modules.sort((a, b) => b.activityCount - a.activityCount);

    sendSuccess(res, modules.slice(0, limit));
  } catch (error) {
    next(error);
  }
});

// Get dashboard metrics (compact format for top cards)
router.get('/metrics', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.auth!.organizationId;
    const userId = req.auth!.userId;
    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    // Get user's teams for privacy filtering
    const { TeamModel } = await import('../models/schemas/team.schema');
    const userTeams = await TeamModel.find({
      organizationId,
      memberIds: userId,
      isActive: true,
    }).select('_id');
    const userTeamIds = userTeams.map(t => t._id);

    // Privacy filter: user can see tasks where they are assignee, creator, task is not private, or task is in their team
    const taskPrivacyFilter = {
      organizationId,
      $or: [
        { isPrivate: { $ne: true } },
        { assignedTo: userId },
        { createdBy: userId },
        ...(userTeamIds.length > 0 ? [{ teamId: { $in: userTeamIds } }] : []),
      ],
    };

    // Get counts in parallel
    const [
      totalContacts,
      openTasks,
      overdueTasks,
      activeWorkflows,
      outstandingInvoices,
      paidThisMonth,
    ] = await Promise.all([
      ContactModel.countDocuments({ organizationId }),
      TaskModel.countDocuments({
        ...taskPrivacyFilter,
        status: { $in: ['pending', 'in_progress', 'blocked'] },
      }),
      TaskModel.countDocuments({
        ...taskPrivacyFilter,
        status: { $in: ['pending', 'in_progress', 'blocked'] },
        dueAt: { $lt: now },
      }),
      WorkflowInstanceModel.countDocuments({ organizationId, status: 'active' }),
      InvoiceModel.countDocuments({
        organizationId,
        status: { $in: ['sent', 'viewed', 'partial', 'overdue'] },
      }),
      InvoiceModel.countDocuments({
        organizationId,
        status: 'paid',
        paidAt: { $gte: startOfMonth },
      }),
    ]);

    sendSuccess(res, {
      contacts: totalContacts,
      openTasks,
      overdueTasks,
      activeWorkflows,
      outstandingInvoices,
      paidThisMonth,
    });
  } catch (error) {
    next(error);
  }
});

// Get current user's tasks
router.get('/my-tasks', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.auth!.organizationId;
    const userId = req.auth!.userId;

    const tasks = await TaskModel.find({
      organizationId,
      assignedTo: userId,
      status: { $nin: ['completed', 'cancelled'] },
    })
      .sort({ dueDate: 1, priority: -1 })
      .limit(10)
      .lean();

    sendSuccess(res, tasks);
  } catch (error) {
    next(error);
  }
});

// Get upcoming events
router.get('/upcoming-events', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.auth!.organizationId;
    const days = parseInt(req.query.days as string) || 7;

    const startDate = new Date();
    const endDate = new Date();
    endDate.setDate(endDate.getDate() + days);

    const events = await EventModel.find({
      organizationId,
      startTime: { $gte: startDate, $lte: endDate },
      status: { $ne: 'cancelled' },
    })
      .sort({ startTime: 1 })
      .limit(10)
      .lean();

    sendSuccess(res, events);
  } catch (error) {
    next(error);
  }
});

// Map audit action + entityType to user-friendly notification message
function formatActivityDescription(log: { action: string; entityType: string; metadata?: Record<string, unknown>; count?: number }): string {
  const { action, entityType, metadata = {}, count } = log;
  const name = (metadata.name || metadata.title) as string || '';
  const leadName = (metadata.leadName as string) || '';
  const newStageName = (metadata.newStageName as string) || '';
  const moduleName = (metadata.moduleName as string) || '';

  // Handle aggregated items (bulk operations)
  if (count && count > 1) {
    switch (action) {
      case 'contact.create':
        return `Added ${count.toLocaleString()} contacts`;
      case 'contact.update':
        return `Updated ${count.toLocaleString()} contacts`;
      case 'task.create':
        return `Created ${count.toLocaleString()} tasks`;
      case 'task.complete':
        return `Completed ${count.toLocaleString()} tasks`;
      case 'document.create':
        return `Uploaded ${count.toLocaleString()} documents`;
      case 'invoice.create':
        return `Created ${count.toLocaleString()} invoices`;
      case 'custom_record.create':
        return moduleName
          ? `Added ${count.toLocaleString()} items to ${moduleName}`
          : `Added ${count.toLocaleString()} custom records`;
      case 'custom_record.update':
        return moduleName
          ? `Updated ${count.toLocaleString()} items in ${moduleName}`
          : `Updated ${count.toLocaleString()} custom records`;
      case 'asset.create':
        return `Added ${count.toLocaleString()} assets`;
      case 'inventory.create':
        return `Added ${count.toLocaleString()} inventory items`;
      default:
        return `${count.toLocaleString()} ${entityType}s ${action.split('.')[1] || action}`;
    }
  }

  // Single item descriptions
  switch (action) {
    // Lead actions
    case 'lead.stage_change':
      return leadName && newStageName
        ? `${leadName} moved to ${newStageName}`
        : newStageName
          ? `Lead moved to ${newStageName}`
          : 'Lead moved to new stage';
    case 'lead.lost':
      return leadName ? `${leadName} marked as lost` : 'Lead marked as lost';
    case 'lead.convert':
      return leadName ? `${leadName} converted to contact` : 'Lead converted to contact';

    // Task actions
    case 'task.complete':
      return name ? `Completed "${name}"` : 'Task completed';
    case 'task.create':
      return name ? `Created task "${name}"` : 'Task created';
    case 'task.update':
      return name ? `Updated "${name}"` : 'Task updated';

    // Invoice/Payment actions
    case 'payment.record':
      return name ? `Payment received for "${name}"` : 'Payment received';
    case 'invoice.send':
      return name ? `Sent invoice "${name}"` : 'Invoice sent';
    case 'invoice.create':
      return name ? `Created invoice "${name}"` : 'Invoice created';

    // Document actions
    case 'document.create':
      return name ? `Uploaded "${name}"` : 'Document uploaded';
    case 'document.update':
      return name ? `Updated "${name}"` : 'Document updated';
    case 'document.new_version':
      return name ? `New version of "${name}"` : 'New document version';

    // Contact actions
    case 'contact.create':
      return name ? `Added ${name}` : 'Contact added';
    case 'contact.update':
      return name ? `Updated ${name}` : 'Contact updated';
    case 'contact_lifecycle.update':
      return name ? `${name} status changed` : 'Contact status changed';

    // Event actions
    case 'event.confirm':
      return name ? `Confirmed "${name}"` : 'Event confirmed';
    case 'event.complete':
      return name ? `Completed "${name}"` : 'Event completed';
    case 'event.cancel':
      return name ? `Cancelled "${name}"` : 'Event cancelled';

    // Workflow actions
    case 'workflow_instance.start':
      return name ? `Started workflow "${name}"` : 'Workflow started';
    case 'workflow_step.complete':
      return 'Workflow step completed';

    // Form actions
    case 'form.submit':
      return name ? `Form "${name}" submitted` : 'Form submitted';

    // Custom module actions
    case 'custom_module.create':
      return name ? `Created module "${name}"` : 'New module created';
    case 'custom_module.update':
      return name ? `Updated module "${name}"` : 'Module updated';
    case 'custom_module.delete':
      return name ? `Deleted module "${name}"` : 'Module deleted';

    // Custom record actions
    case 'custom_record.create':
      return moduleName
        ? `New item added to ${moduleName}`
        : name
          ? `Added "${name}"`
          : 'New record added';
    case 'custom_record.update':
      return moduleName
        ? `Item updated in ${moduleName}`
        : name
          ? `Updated "${name}"`
          : 'Record updated';
    case 'custom_record.delete':
      return moduleName
        ? `Item deleted from ${moduleName}`
        : 'Record deleted';

    // Asset actions
    case 'asset.create':
      return name ? `Added asset "${name}"` : 'Asset added';
    case 'asset.update':
      return name ? `Updated asset "${name}"` : 'Asset updated';
    case 'asset.delete':
      return name ? `Deleted asset "${name}"` : 'Asset deleted';

    // Inventory actions
    case 'inventory.create':
      return name ? `Added inventory item "${name}"` : 'Inventory item added';
    case 'inventory.update':
      return name ? `Updated inventory "${name}"` : 'Inventory updated';
    case 'inventory.delete':
      return name ? `Deleted inventory "${name}"` : 'Inventory deleted';

    // Appointment actions
    case 'appointment.create':
      return name ? `Scheduled appointment "${name}"` : 'Appointment scheduled';
    case 'appointment.confirm':
      return name ? `Confirmed appointment "${name}"` : 'Appointment confirmed';
    case 'appointment.cancel':
      return name ? `Cancelled appointment "${name}"` : 'Appointment cancelled';
    case 'appointment.complete':
      return name ? `Completed appointment "${name}"` : 'Appointment completed';

    // Service actions
    case 'service.create':
      return name ? `Created service "${name}"` : 'Service created';
    case 'service.update':
      return name ? `Updated service "${name}"` : 'Service updated';

    // Email/Communication actions
    case 'email.send':
      return name ? `Sent email "${name}"` : 'Email sent';
    case 'broadcast.send':
      return name ? `Sent broadcast "${name}"` : 'Broadcast sent';

    default:
      return `${entityType} ${action.replace(/_/g, ' ')}`;
  }
}

// Aggregate similar activities within a time window (5 minutes)
function aggregateActivities(activities: any[]): any[] {
  const AGGREGATE_WINDOW_MS = 5 * 60 * 1000; // 5 minutes
  const aggregated: any[] = [];
  const seen = new Map<string, any>();

  for (const activity of activities) {
    // Create a key for grouping: action + actorId + time window
    const actorId = activity.actorId?._id?.toString() || 'system';
    const timeWindow = Math.floor(new Date(activity.createdAt).getTime() / AGGREGATE_WINDOW_MS);
    const key = `${activity.action}-${actorId}-${timeWindow}`;

    if (seen.has(key)) {
      // Increment count for existing group
      const existing = seen.get(key);
      existing.count = (existing.count || 1) + 1;
    } else {
      // Create new group
      const item = { ...activity, count: 1 };
      seen.set(key, item);
      aggregated.push(item);
    }
  }

  return aggregated;
}

// Get recent activity (notifications/updates)
router.get('/recent-activity', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.auth!.organizationId;
    const limit = parseInt(req.query.limit as string) || 15;

    // Fetch more to allow for aggregation
    const activities = await AuditLogModel.find({ organizationId })
      .sort({ createdAt: -1 })
      .limit(500)
      .populate('actorId', 'firstName lastName email')
      .lean();

    const notableActions = new Set([
      // Task activities
      'task.complete', 'task.create', 'task.update',
      // Invoice/Payment activities
      'payment.record', 'invoice.send', 'invoice.create',
      // Document/File activities
      'document.create', 'document.update', 'document.new_version', 'file.create', 'file.update',
      // Lead/CRM activities
      'lead.create', 'lead.update', 'lead.stage_change', 'lead.convert', 'lead.lost',
      'deal.create', 'deal.update', 'deal.stage_change', 'deal.won', 'deal.lost',
      'pipeline_stage.create', 'pipeline_stage.update',
      'deal_value_option.create', 'deal_value_option.update',
      // Contact activities
      'contact.create', 'contact.update', 'contact_lifecycle.update',
      // Calendar/Event activities
      'event.create', 'event.confirm', 'event.complete',
      // Workflow activities
      'workflow.create', 'workflow_step.complete', 'workflow_instance.create',
      // Form activities
      'form.submit', 'form.create',
      // Custom module activities
      'custom_module.create', 'custom_module.update', 'custom_module.delete',
      'custom_record.create', 'custom_record.update', 'custom_record.delete',
      // Asset activities
      'asset.create', 'asset.update', 'asset.delete',
      // Inventory activities
      'inventory.create', 'inventory.update', 'inventory.delete',
      // Appointment activities
      'appointment.create', 'appointment.confirm', 'appointment.cancel', 'appointment.complete',
      // Service catalog activities
      'service.create', 'service.update',
      // Email/Communication activities
      'email.send', 'broadcast.send',
    ]);

    // Filter to notable actions first
    const notable = activities.filter((log: any) => notableActions.has(log.action));

    // Aggregate similar activities
    const aggregated = aggregateActivities(notable);

    // Format and limit
    const items = aggregated.slice(0, limit).map((log: any) => ({
      id: log._id,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      description: formatActivityDescription({
        action: log.action,
        entityType: log.entityType,
        metadata: log.metadata,
        count: log.count,
      }),
      user: log.actorId && typeof log.actorId === 'object' ? {
        id: log.actorId._id,
        name: `${log.actorId.firstName || ''} ${log.actorId.lastName || ''}`.trim(),
        email: log.actorId.email,
      } : null,
      metadata: log.metadata,
      timestamp: log.createdAt,
      count: log.count,
    }));

    // Prepend overdue tasks as notifications (limit 3)
    const overdueTasks = await TaskModel.find({
      organizationId,
      status: { $in: ['pending', 'in_progress', 'blocked'] },
      dueAt: { $lt: new Date() },
      assignedTo: req.auth!.userId,
    })
      .sort({ dueAt: 1 })
      .limit(3)
      .select('_id title dueAt')
      .lean();

    const overdueItems = overdueTasks.map((t: any) => ({
      id: `overdue-${t._id}`,
      action: 'task.overdue',
      entityType: 'task',
      entityId: t._id,
      description: `"${t.title}" is overdue`,
      user: null,
      metadata: { title: t.title, dueAt: t.dueAt },
      timestamp: t.dueAt,
    }));

    const combined = [...overdueItems, ...items];
    sendSuccess(res, combined);
  } catch (error) {
    next(error);
  }
});

// Get comprehensive activity feed (for Activity page)
router.get('/activity', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const organizationId = req.auth!.organizationId;
    const limit = parseInt(req.query.limit as string) || 50;
    const hours = parseInt(req.query.hours as string) || 72;
    const entityType = req.query.entityType as string;
    const sortOrder = (req.query.sortOrder as string) === 'asc' ? 1 : -1;

    // Calculate time window
    const since = new Date();
    since.setHours(since.getHours() - hours);

    // Build filter
    const filter: Record<string, unknown> = {
      organizationId,
      createdAt: { $gte: since },
    };

    if (entityType) {
      filter.entityType = entityType;
    }

    // Fetch activities (get more than needed for aggregation)
    const activities = await AuditLogModel.find(filter)
      .sort({ createdAt: sortOrder })
      .limit(1000)
      .populate('actorId', 'firstName lastName email')
      .lean();

    // Aggregate similar activities
    const aggregated = aggregateActivities(activities);

    // Apply limit after aggregation
    const limitedItems = aggregated.slice(0, limit);

    // Format activity items
    const items = limitedItems.map((log: any) => ({
      id: log._id,
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      description: formatActivityDescription({
        action: log.action,
        entityType: log.entityType,
        metadata: log.metadata,
        count: log.count,
      }),
      user: log.actorId && typeof log.actorId === 'object' ? {
        id: log.actorId._id,
        name: `${log.actorId.firstName || ''} ${log.actorId.lastName || ''}`.trim(),
        email: log.actorId.email,
      } : null,
      metadata: log.metadata,
      timestamp: log.createdAt,
      count: log.count,
    }));

    // Get distinct entity types for filters
    const entityTypes = await AuditLogModel.distinct('entityType', { organizationId, createdAt: { $gte: since } });

    sendSuccess(res, {
      items,
      meta: {
        total: aggregated.length,
        hours,
        entityTypes,
      },
    });
  } catch (error) {
    next(error);
  }
});

export default router;
