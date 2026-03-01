import { Router, Request, Response, NextFunction } from 'express';
import { z } from 'zod';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { config } from '../config';
import { WaitlistModel } from '../models/schemas/waitlist.schema';
import { SystemAlertModel } from '../models/schemas/systemAlert.schema';
import { UserModel } from '../models/schemas/user.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { RoleModel } from '../models/schemas/role.schema';
import { UsageCountersModel } from '../models/schemas/usageCounters.schema';
import { AuditLogModel } from '../models/schemas/auditLog.schema';
import { ModuleConfigModel } from '../models/schemas/moduleConfig.schema';
import { SessionModel } from '../models/schemas/session.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { FileModel } from '../models/schemas/file.schema';
import { TaskModel } from '../models/schemas/task.schema';
import { InvoiceModel } from '../models/schemas/invoice.schema';
import { EventModel } from '../models/schemas/event.schema';
import { MessageModel } from '../models/schemas/message.schema';
import { ContactNoteModel } from '../models/schemas/contactNote.schema';
import { validate } from '../middleware/validate';
import { sendSuccess, sendCreated } from '../utils/response';
import { AppError, ValidationError } from '../utils/errors';
import { emailService } from '../services/email.service';
import { DEFAULT_ROLES } from '@standard/shared';

const router = Router();

// Hard-coded admin credentials
const ADMIN_USERNAME = 'adminsuitenote';
const ADMIN_PASSWORD = 'Admin10..@';

// Admin JWT secret (separate from main app)
const ADMIN_JWT_SECRET = config.jwt.secret + '_admin';

// Admin auth middleware
function requireAdminAuth(req: Request, res: Response, next: NextFunction): void {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Admin authentication required' });
    return;
  }

  const token = authHeader.substring(7);
  try {
    const payload = jwt.verify(token, ADMIN_JWT_SECRET) as { isAdmin: boolean };
    if (!payload.isAdmin) {
      res.status(403).json({ error: 'Admin access denied' });
      return;
    }
    next();
  } catch (error) {
    res.status(401).json({ error: 'Invalid admin token' });
  }
}

// Admin login validation schema
const adminLoginSchema = z.object({
  username: z.string().min(1),
  password: z.string().min(1),
});

// Admin login
router.post(
  '/login',
  validate({ body: adminLoginSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { username, password } = req.body;

      if (username !== ADMIN_USERNAME || password !== ADMIN_PASSWORD) {
        throw new AppError('Invalid admin credentials', 401);
      }

      // Generate admin token (expires in 24 hours)
      const token = jwt.sign(
        { isAdmin: true },
        ADMIN_JWT_SECRET,
        { expiresIn: '24h' }
      );

      sendSuccess(res, { token });
    } catch (error) {
      next(error);
    }
  }
);

// Verify admin token
router.get(
  '/verify',
  requireAdminAuth,
  (_req: Request, res: Response) => {
    sendSuccess(res, { valid: true });
  }
);

// Get all waitlist entries
router.get(
  '/waitlist',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { status, page = 1, limit = 50 } = req.query;

      const filter: any = {};
      if (status && status !== 'all') {
        filter.status = status;
      }

      const [entries, total] = await Promise.all([
        WaitlistModel.find(filter)
          .sort({ createdAt: -1 })
          .skip((Number(page) - 1) * Number(limit))
          .limit(Number(limit))
          .exec(),
        WaitlistModel.countDocuments(filter),
      ]);

      sendSuccess(res, {
        entries,
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      });
    } catch (error) {
      next(error);
    }
  }
);

// Update waitlist entry status
const updateWaitlistSchema = z.object({
  status: z.enum(['pending', 'approved', 'converted']),
});

router.patch(
  '/waitlist/:id',
  requireAdminAuth,
  validate({ body: updateWaitlistSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { status } = req.body;

      const entry = await WaitlistModel.findById(id);
      if (!entry) {
        throw new AppError('Waitlist entry not found', 404);
      }

      entry.status = status;
      if (status === 'approved' && !entry.approvedAt) {
        entry.approvedAt = new Date();
      } else if (status === 'converted' && !entry.convertedAt) {
        entry.convertedAt = new Date();
      }

      await entry.save();
      sendSuccess(res, entry);
    } catch (error) {
      next(error);
    }
  }
);

// Delete waitlist entry
router.delete(
  '/waitlist/:id',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const entry = await WaitlistModel.findByIdAndDelete(id);
      if (!entry) {
        throw new AppError('Waitlist entry not found', 404);
      }
      sendSuccess(res, { message: 'Waitlist entry deleted' });
    } catch (error) {
      next(error);
    }
  }
);

// Get all organizations (for admin to see existing orgs)
router.get(
  '/organizations',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page = 1, limit = 50 } = req.query;

      const [organizations, total] = await Promise.all([
        OrganizationModel.find()
          .sort({ createdAt: -1 })
          .skip((Number(page) - 1) * Number(limit))
          .limit(Number(limit))
          .exec(),
        OrganizationModel.countDocuments(),
      ]);

      sendSuccess(res, {
        organizations,
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      });
    } catch (error) {
      next(error);
    }
  }
);

// Sidebar config schema for user creation
const sidebarCustomSectionSchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1),
  items: z.array(z.string()).default([]),
});

const sidebarConfigSchema = z.object({
  moduleVisibility: z.record(z.string(), z.boolean()).optional(),
  navOrder: z.record(z.string(), z.array(z.string())).optional(),
  customSections: z.array(sidebarCustomSectionSchema).optional(),
  collapsedSections: z.record(z.string(), z.boolean()).optional(),
});

// Create user manually (with new organization)
const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(8),
  firstName: z.string().min(1),
  lastName: z.string().min(1),
  phone: z.string().optional().transform(val => val === '' ? undefined : val),
  organizationName: z.string().min(1),
  // Optional: link to waitlist entry
  waitlistId: z.string().optional().transform(val => val === '' ? undefined : val),
  // Optional: pre-configure sidebar tabs
  sidebarConfig: sidebarConfigSchema.optional(),
});

router.post(
  '/users',
  requireAdminAuth,
  validate({ body: createUserSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { email, password, firstName, lastName, phone, organizationName, waitlistId, sidebarConfig } = req.body;
      console.log('[Admin] Creating user:', { email, firstName, lastName, phone, organizationName, waitlistId, hasSidebarConfig: !!sidebarConfig });

      // Check if user with this email already exists
      const existingUser = await UserModel.findOne({ email: email.toLowerCase() });
      if (existingUser) {
        throw new ValidationError('User with this email already exists');
      }

      // Create organization
      const organization = await OrganizationModel.create({
        legalName: organizationName,
        displayName: organizationName,
        slug: organizationName.toLowerCase().replace(/[^a-z0-9]/g, '-'),
        industry: 'other',
        status: 'active',
      });

      // Create default admin role for the organization
      const adminRole = await RoleModel.create({
        organizationId: organization._id,
        name: 'Owner / Admin',
        description: 'Full administrative access',
        isDefault: true,
        isPortalRole: false,
        capabilities: DEFAULT_ROLES.OWNER_ADMIN.capabilities,
      });

      // Create usage counters for the organization
      const now = new Date();
      const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);
      await UsageCountersModel.create({
        organizationId: organization._id,
        activeUsers: 1,
        contactCount: 0,
        emailsSentThisMonth: 0,
        smsSentThisMonth: 0,
        storageUsedBytes: 0,
        workflowTemplateCount: 0,
        monthResetDate: nextMonth,
      });

      // Create user with optional sidebar config
      const user = await UserModel.create({
        organizationId: organization._id,
        email: email.toLowerCase(),
        passwordHash: password, // Will be hashed by pre-save hook
        firstName,
        lastName,
        phone: phone ? phone.replace(/[\s\-\(\)]/g, '') : undefined,
        roleId: adminRole._id,
        status: 'active',
        // Pre-configure sidebar if provided
        sidebarConfig: sidebarConfig ? {
          moduleVisibility: sidebarConfig.moduleVisibility ? new Map(Object.entries(sidebarConfig.moduleVisibility)) : new Map(),
          navOrder: sidebarConfig.navOrder ? new Map(Object.entries(sidebarConfig.navOrder)) : new Map(),
          customSections: sidebarConfig.customSections || [],
          collapsedSections: sidebarConfig.collapsedSections ? new Map(Object.entries(sidebarConfig.collapsedSections)) : new Map(),
        } : undefined,
      });

      // If waitlistId provided, mark as converted
      if (waitlistId) {
        await WaitlistModel.findByIdAndUpdate(waitlistId, {
          status: 'converted',
          convertedAt: new Date(),
        });
      }

      // Send welcome email
      try {
        const loginUrl = 'https://www.suitenote.com/login';
        await emailService.sendEmail({
          to: email.toLowerCase(),
          subject: `Welcome to Suitenote - Your account is ready`,
          htmlBody: `
            <div style="font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif; max-width: 600px; margin: 0 auto; padding: 40px 20px;">
              <h1 style="color: #000; font-size: 24px; margin-bottom: 20px;">Welcome to Suitenote, ${firstName}!</h1>
              <p style="color: #333; font-size: 16px; line-height: 1.6;">Your account has been created for <strong>${organizationName}</strong>.</p>
              ${phone ? `
                <p style="color: #333; font-size: 16px; line-height: 1.6;">You can sign in using your phone number and we'll send you a verification code via SMS.</p>
                <p style="color: #666; font-size: 14px;">Phone: ${phone}</p>
              ` : `
                <p style="color: #333; font-size: 16px; line-height: 1.6;">You can sign in using your email and password.</p>
              `}
              <div style="margin: 30px 0;">
                <a href="${loginUrl}" style="display: inline-block; background: #000; color: #fff; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600;">Sign In to Suitenote</a>
              </div>
              <p style="color: #999; font-size: 14px;">If you have any questions, just reply to this email.</p>
            </div>
          `,
        });
      } catch (emailError) {
        console.error('Failed to send welcome email:', emailError);
        // Don't fail the request if email fails
      }

      sendCreated(res, {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
        },
        organization: {
          id: organization._id,
          name: organization.displayName,
        },
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get all users (for admin to manage)
router.get(
  '/users',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page = 1, limit = 50, search } = req.query;

      const filter: any = {};
      if (search) {
        const searchRegex = new RegExp(String(search), 'i');
        filter.$or = [
          { email: searchRegex },
          { firstName: searchRegex },
          { lastName: searchRegex },
          { phone: searchRegex },
        ];
      }

      const [users, total] = await Promise.all([
        UserModel.find(filter)
          .populate('organizationId', 'displayName legalName')
          .sort({ createdAt: -1 })
          .skip((Number(page) - 1) * Number(limit))
          .limit(Number(limit))
          .exec(),
        UserModel.countDocuments(filter),
      ]);

      sendSuccess(res, {
        users: users.map(u => ({
          id: u._id,
          email: u.email,
          firstName: u.firstName,
          lastName: u.lastName,
          phone: u.phone || null,
          status: u.status,
          organization: (u.organizationId as any)?.displayName || (u.organizationId as any)?.legalName || 'Unknown',
          organizationId: (u.organizationId as any)?._id || u.organizationId,
          createdAt: u.createdAt,
          lastLoginAt: u.lastLoginAt,
        })),
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      });
    } catch (error) {
      next(error);
    }
  }
);

// Update user (phone number, etc.)
const updateUserSchema = z.object({
  phone: z.string().optional().transform(val => val === '' ? undefined : val),
  firstName: z.string().min(1).optional(),
  lastName: z.string().min(1).optional(),
  status: z.enum(['active', 'inactive', 'suspended']).optional(),
});

router.patch(
  '/users/:id',
  requireAdminAuth,
  validate({ body: updateUserSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const updates = req.body;

      const user = await UserModel.findById(id);
      if (!user) {
        throw new AppError('User not found', 404);
      }

      // Normalize phone number if provided
      if (updates.phone) {
        updates.phone = updates.phone.replace(/\D/g, '');
        // Store as 10 digits (without leading 1 for US)
        if (updates.phone.startsWith('1') && updates.phone.length === 11) {
          updates.phone = updates.phone.slice(1);
        }
      }

      Object.assign(user, updates);
      await user.save();

      sendSuccess(res, {
        id: user._id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        phone: user.phone || null,
        status: user.status,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get dashboard stats
router.get(
  '/stats',
  requireAdminAuth,
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const [
        totalWaitlist,
        pendingWaitlist,
        approvedWaitlist,
        convertedWaitlist,
        totalOrganizations,
        totalUsers,
      ] = await Promise.all([
        WaitlistModel.countDocuments(),
        WaitlistModel.countDocuments({ status: 'pending' }),
        WaitlistModel.countDocuments({ status: 'approved' }),
        WaitlistModel.countDocuments({ status: 'converted' }),
        OrganizationModel.countDocuments(),
        UserModel.countDocuments(),
      ]);

      sendSuccess(res, {
        waitlist: {
          total: totalWaitlist,
          pending: pendingWaitlist,
          approved: approvedWaitlist,
          converted: convertedWaitlist,
        },
        organizations: totalOrganizations,
        users: totalUsers,
      });
    } catch (error) {
      next(error);
    }
  }
);

// Get user activity logs (for admin to view user activity across all orgs)
router.get(
  '/users/:id/activity',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { page = 1, limit = 50 } = req.query;

      // First verify the user exists
      const user = await UserModel.findById(id).populate('organizationId', 'displayName legalName');
      if (!user) {
        throw new AppError('User not found', 404);
      }

      const organizationId = (user.organizationId as any)?._id || user.organizationId;

      // Get audit logs, sessions, modules, and data counts in parallel
      const [
        auditLogs,
        totalAuditLogs,
        moduleConfigs,
        recentSessions,
        contactsCreated,
        filesUploaded,
        tasksCreated,
        invoicesCreated,
        eventsCreated,
        messagesSent,
        notesCreated,
      ] = await Promise.all([
        AuditLogModel.find({ actorId: id })
          .sort({ createdAt: -1 })
          .skip((Number(page) - 1) * Number(limit))
          .limit(Number(limit))
          .exec(),
        AuditLogModel.countDocuments({ actorId: id }),
        ModuleConfigModel.find({ organizationId, enabled: true }).exec(),
        SessionModel.find({ userId: id }).sort({ createdAt: -1 }).limit(10).exec(),
        // Count data created by this user
        ContactModel.countDocuments({ organizationId, createdBy: id }),
        FileModel.countDocuments({ organizationId, uploadedBy: id }),
        TaskModel.countDocuments({ organizationId, createdBy: id }),
        InvoiceModel.countDocuments({ organizationId, createdBy: id }),
        EventModel.countDocuments({ organizationId, createdBy: id }),
        MessageModel.countDocuments({ organizationId, userId: id }),
        ContactNoteModel.countDocuments({ organizationId, authorId: id }),
      ]);

      // Get recent items created by this user (last 20 across all types)
      const [recentContacts, recentFiles, recentTasks, recentNotes] = await Promise.all([
        ContactModel.find({ organizationId, createdBy: id })
          .select('attributes.firstName attributes.lastName attributes.email createdAt')
          .sort({ createdAt: -1 })
          .limit(5)
          .exec(),
        FileModel.find({ organizationId, uploadedBy: id })
          .select('filename contentType createdAt')
          .sort({ createdAt: -1 })
          .limit(5)
          .exec(),
        TaskModel.find({ organizationId, createdBy: id })
          .select('title status createdAt')
          .sort({ createdAt: -1 })
          .limit(5)
          .exec(),
        ContactNoteModel.find({ organizationId, authorId: id })
          .select('content createdAt')
          .sort({ createdAt: -1 })
          .limit(5)
          .exec(),
      ]);

      // Format the audit logs
      const formattedLogs = auditLogs.map(log => ({
        id: log._id,
        action: log.action,
        entityType: log.entityType,
        entityId: log.entityId,
        metadata: log.metadata,
        ipAddress: log.ipAddress,
        createdAt: log.createdAt,
      }));

      // Format enabled modules
      const enabledModules = moduleConfigs.map(mc => ({
        moduleId: mc.moduleId,
        singularLabel: mc.singularLabel,
        pluralLabel: mc.pluralLabel,
      }));

      // Format session history
      const sessionHistory = recentSessions.map(s => ({
        id: s._id,
        ipAddress: s.ipAddress,
        userAgent: s.userAgent,
        createdAt: s.createdAt,
        expiresAt: s.expiresAt,
      }));

      // Format recent items
      const recentItems = [
        ...recentContacts.map(c => ({
          type: 'contact' as const,
          id: c._id,
          label: `${c.attributes?.firstName || ''} ${c.attributes?.lastName || ''}`.trim() || c.attributes?.email || 'Contact',
          createdAt: c.createdAt,
        })),
        ...recentFiles.map(f => ({
          type: 'file' as const,
          id: f._id,
          label: f.fileName,
          createdAt: f.createdAt,
        })),
        ...recentTasks.map(t => ({
          type: 'task' as const,
          id: t._id,
          label: t.title,
          status: t.status,
          createdAt: t.createdAt,
        })),
        ...recentNotes.map(n => ({
          type: 'note' as const,
          id: n._id,
          label: n.content?.substring(0, 50) + (n.content?.length > 50 ? '...' : ''),
          createdAt: n.createdAt,
        })),
      ].sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()).slice(0, 10);

      sendSuccess(res, {
        user: {
          id: user._id,
          email: user.email,
          firstName: user.firstName,
          lastName: user.lastName,
          status: user.status,
          organization: (user.organizationId as any)?.displayName || (user.organizationId as any)?.legalName || 'Unknown',
          organizationId,
          createdAt: user.createdAt,
          lastLoginAt: user.lastLoginAt,
        },
        // Data created by this user
        dataCounts: {
          contacts: contactsCreated,
          files: filesUploaded,
          tasks: tasksCreated,
          invoices: invoicesCreated,
          events: eventsCreated,
          messages: messagesSent,
          notes: notesCreated,
        },
        recentItems,
        activityLogs: formattedLogs,
        totalActivityLogs: totalAuditLogs,
        enabledModules,
        sessionHistory,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(totalAuditLogs / Number(limit)),
      });
    } catch (error) {
      next(error);
    }
  }
);

// ============ System Alerts ============

// Get all system alerts
router.get(
  '/alerts',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { page = 1, limit = 50 } = req.query;

      const [alerts, total] = await Promise.all([
        SystemAlertModel.find()
          .sort({ createdAt: -1 })
          .skip((Number(page) - 1) * Number(limit))
          .limit(Number(limit))
          .exec(),
        SystemAlertModel.countDocuments(),
      ]);

      sendSuccess(res, {
        alerts,
        total,
        page: Number(page),
        limit: Number(limit),
        totalPages: Math.ceil(total / Number(limit)),
      });
    } catch (error) {
      next(error);
    }
  }
);

// Create system alert
const createAlertSchema = z.object({
  title: z.string().min(1).max(100),
  message: z.string().min(1).max(500),
  type: z.enum(['info', 'warning', 'error', 'maintenance']),
  isActive: z.boolean().default(true),
  startAt: z.string().datetime().optional(),
  endAt: z.string().datetime().optional(),
  dismissible: z.boolean().default(true),
  showOnPortal: z.boolean().default(false),
});

router.post(
  '/alerts',
  requireAdminAuth,
  validate({ body: createAlertSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const alert = await SystemAlertModel.create({
        ...req.body,
        startAt: req.body.startAt ? new Date(req.body.startAt) : undefined,
        endAt: req.body.endAt ? new Date(req.body.endAt) : undefined,
        createdBy: 'admin',
      });

      sendCreated(res, alert);
    } catch (error) {
      next(error);
    }
  }
);

// Update system alert
const updateAlertSchema = z.object({
  title: z.string().min(1).max(100).optional(),
  message: z.string().min(1).max(500).optional(),
  type: z.enum(['info', 'warning', 'error', 'maintenance']).optional(),
  isActive: z.boolean().optional(),
  startAt: z.string().datetime().nullable().optional(),
  endAt: z.string().datetime().nullable().optional(),
  dismissible: z.boolean().optional(),
  showOnPortal: z.boolean().optional(),
});

router.patch(
  '/alerts/:id',
  requireAdminAuth,
  validate({ body: updateAlertSchema }),
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const updates = { ...req.body };

      // Handle date conversions
      if (updates.startAt !== undefined) {
        updates.startAt = updates.startAt ? new Date(updates.startAt) : null;
      }
      if (updates.endAt !== undefined) {
        updates.endAt = updates.endAt ? new Date(updates.endAt) : null;
      }

      const alert = await SystemAlertModel.findByIdAndUpdate(
        id,
        updates,
        { new: true }
      );

      if (!alert) {
        throw new AppError('Alert not found', 404);
      }

      sendSuccess(res, alert);
    } catch (error) {
      next(error);
    }
  }
);

// Delete system alert
router.delete(
  '/alerts/:id',
  requireAdminAuth,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const alert = await SystemAlertModel.findByIdAndDelete(id);

      if (!alert) {
        throw new AppError('Alert not found', 404);
      }

      sendSuccess(res, { message: 'Alert deleted' });
    } catch (error) {
      next(error);
    }
  }
);

// Get active alerts (public endpoint - no auth required)
router.get(
  '/alerts/active',
  async (_req: Request, res: Response, next: NextFunction) => {
    try {
      const now = new Date();

      const alerts = await SystemAlertModel.find({
        isActive: true,
        $or: [
          { startAt: { $exists: false } },
          { startAt: null },
          { startAt: { $lte: now } },
        ],
      }).sort({ type: 1, createdAt: -1 }); // error first, then warning, info, maintenance

      // Filter out alerts that have ended
      const activeAlerts = alerts.filter(alert => {
        if (!alert.endAt) return true;
        return new Date(alert.endAt) > now;
      });

      sendSuccess(res, { alerts: activeAlerts });
    } catch (error) {
      next(error);
    }
  }
);

export default router;
