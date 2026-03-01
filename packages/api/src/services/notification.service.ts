import { NotificationModel, NotificationDocument } from '../models/schemas/notification.schema';
import {
  NotificationPreferenceModel,
  NotificationPreferenceDocument,
  NotificationType,
  DEFAULT_NOTIFICATION_SETTINGS,
} from '../models/schemas/notificationPreference.schema';
import { UserModel } from '../models/schemas/user.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { BrandingConfigModel } from '../models/schemas/brandingConfig.schema';
import { emailService } from './email.service';
import { emailTemplate } from '../utils/emailTemplate';
import { NotFoundError } from '../utils/errors';

// ============ Interfaces ============

interface SendNotificationInput {
  organizationId: string;
  userId: string;
  type: NotificationType;
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  link?: string;
  triggeredBy?: string;
  metadata?: Record<string, unknown>;
  // If true, skip preference check and always send
  forceEmail?: boolean;
  forceInApp?: boolean;
}

interface NotificationQuery {
  organizationId: string;
  userId: string;
  read?: boolean;
  type?: NotificationType;
  limit?: number;
  offset?: number;
}

interface BulkNotificationInput {
  organizationId: string;
  userIds: string[];
  type: NotificationType;
  title: string;
  message: string;
  entityType?: string;
  entityId?: string;
  link?: string;
  triggeredBy?: string;
  metadata?: Record<string, unknown>;
}

interface DirectEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
}

// Email template data
interface EmailTemplateData {
  organizationName: string;
  primaryColor: string;
  logoUrl?: string;
  recipientName?: string;
  title: string;
  message: string;
  link?: string;
  linkText?: string;
}

// Chat notification types that should be rate-limited
const CHAT_NOTIFICATION_TYPES: NotificationType[] = [
  'chat_message_received',
  'chat_mention',
  'chat_direct_message',
];

// Minimum time between chat email notifications per user (5 minutes)
const CHAT_EMAIL_THROTTLE_MS = 5 * 60 * 1000;

class NotificationService {
  // Track last chat email sent per user to prevent spam
  private chatEmailThrottle = new Map<string, number>();
  // ============ Preferences ============

  async getOrCreatePreferences(
    organizationId: string,
    userId: string
  ): Promise<NotificationPreferenceDocument> {
    let prefs = await NotificationPreferenceModel.findOne({ organizationId, userId });

    if (!prefs) {
      // Get user's timezone from organization
      const org = await OrganizationModel.findById(organizationId);
      const timezone = org?.settings?.timezone || 'America/New_York';

      prefs = await NotificationPreferenceModel.create({
        organizationId,
        userId,
        globalEmailEnabled: true,
        globalInAppEnabled: true,
        quietHoursEnabled: false,
        timezone,
        dailyDigestEnabled: false,
        dailyDigestTime: '08:00',
        weeklyReportEnabled: true,
        weeklyReportDay: 1,
        settings: DEFAULT_NOTIFICATION_SETTINGS,
      });
    }

    return prefs;
  }

  async getPreferences(
    organizationId: string,
    userId: string
  ): Promise<NotificationPreferenceDocument | null> {
    return NotificationPreferenceModel.findOne({ organizationId, userId });
  }

  async updatePreferences(
    organizationId: string,
    userId: string,
    updates: Partial<{
      globalEmailEnabled: boolean;
      globalInAppEnabled: boolean;
      quietHoursEnabled: boolean;
      quietHoursStart: string;
      quietHoursEnd: string;
      timezone: string;
      dailyDigestEnabled: boolean;
      dailyDigestTime: string;
      weeklyReportEnabled: boolean;
      weeklyReportDay: number;
      settings: Array<{
        type: NotificationType;
        enabled: boolean;
        channels: { email: boolean; inApp: boolean };
      }>;
    }>
  ): Promise<NotificationPreferenceDocument> {
    const prefs = await this.getOrCreatePreferences(organizationId, userId);

    // Update simple fields
    if (updates.globalEmailEnabled !== undefined) prefs.globalEmailEnabled = updates.globalEmailEnabled;
    if (updates.globalInAppEnabled !== undefined) prefs.globalInAppEnabled = updates.globalInAppEnabled;
    if (updates.quietHoursEnabled !== undefined) prefs.quietHoursEnabled = updates.quietHoursEnabled;
    if (updates.quietHoursStart !== undefined) prefs.quietHoursStart = updates.quietHoursStart;
    if (updates.quietHoursEnd !== undefined) prefs.quietHoursEnd = updates.quietHoursEnd;
    if (updates.timezone !== undefined) prefs.timezone = updates.timezone;
    if (updates.dailyDigestEnabled !== undefined) prefs.dailyDigestEnabled = updates.dailyDigestEnabled;
    if (updates.dailyDigestTime !== undefined) prefs.dailyDigestTime = updates.dailyDigestTime;
    if (updates.weeklyReportEnabled !== undefined) prefs.weeklyReportEnabled = updates.weeklyReportEnabled;
    if (updates.weeklyReportDay !== undefined) prefs.weeklyReportDay = updates.weeklyReportDay;

    // Update notification settings
    if (updates.settings) {
      for (const update of updates.settings) {
        const existingSetting = prefs.settings.find((s) => s.type === update.type);
        if (existingSetting) {
          existingSetting.enabled = update.enabled;
          existingSetting.channels = update.channels;
        } else {
          prefs.settings.push(update);
        }
      }
    }

    await prefs.save();
    return prefs;
  }

  // ============ Sending Notifications ============

  async send(input: SendNotificationInput): Promise<{
    notification?: NotificationDocument;
    emailSent: boolean;
    inAppCreated: boolean;
  }> {
    const {
      organizationId,
      userId,
      type,
      title,
      message,
      entityType,
      entityId,
      link,
      triggeredBy,
      metadata,
      forceEmail,
      forceInApp,
    } = input;

    // Get user preferences
    const prefs = await this.getOrCreatePreferences(organizationId, userId);
    const setting = prefs.settings.find((s) => s.type === type);

    let shouldSendEmail = forceEmail || false;
    let shouldCreateInApp = forceInApp || false;

    if (setting?.enabled) {
      // Check quiet hours
      const inQuietHours = this.isInQuietHours(prefs);

      if (!inQuietHours) {
        shouldSendEmail = shouldSendEmail || (prefs.globalEmailEnabled && setting.channels.email);
        shouldCreateInApp = shouldCreateInApp || (prefs.globalInAppEnabled && setting.channels.inApp);
      } else {
        // During quiet hours, queue in-app but skip email
        shouldCreateInApp = shouldCreateInApp || (prefs.globalInAppEnabled && setting.channels.inApp);
      }
    }

    let notification: NotificationDocument | undefined;
    let emailSent = false;

    // Create in-app notification
    if (shouldCreateInApp) {
      notification = await NotificationModel.create({
        organizationId,
        userId,
        type,
        title,
        message,
        entityType,
        entityId,
        link,
        read: false,
        emailSent: false,
        triggeredBy,
        metadata,
      });
    }

    // Send email notification
    if (shouldSendEmail) {
      // Apply rate limiting for chat notifications to prevent email spam
      if (CHAT_NOTIFICATION_TYPES.includes(type)) {
        const throttleKey = `${organizationId}:${userId}`;
        const lastSent = this.chatEmailThrottle.get(throttleKey);
        const now = Date.now();

        if (lastSent && (now - lastSent) < CHAT_EMAIL_THROTTLE_MS) {
          // Skip email - too soon since last chat email
          shouldSendEmail = false;
        } else {
          // Update throttle timestamp
          this.chatEmailThrottle.set(throttleKey, now);

          // Clean up old entries periodically (every 100 entries)
          if (this.chatEmailThrottle.size > 100) {
            this.cleanupThrottleMap();
          }
        }
      }
    }

    if (shouldSendEmail) {
      try {
        const user = await UserModel.findById(userId);
        if (user?.email) {
          await this.sendEmailNotification(organizationId, user.email, user.firstName, {
            type,
            title,
            message,
            link,
          });
          emailSent = true;

          // Update notification record
          if (notification) {
            notification.emailSent = true;
            notification.emailSentAt = new Date();
            await notification.save();
          }
        }
      } catch (err) {
        console.error('[NotificationService] Failed to send email notification:', err);
      }
    }

    return { notification, emailSent, inAppCreated: !!notification };
  }

  async sendBulk(input: BulkNotificationInput): Promise<{
    sent: number;
    failed: number;
  }> {
    let sent = 0;
    let failed = 0;

    for (const userId of input.userIds) {
      try {
        await this.send({
          organizationId: input.organizationId,
          userId,
          type: input.type,
          title: input.title,
          message: input.message,
          entityType: input.entityType,
          entityId: input.entityId,
          link: input.link,
          triggeredBy: input.triggeredBy,
          metadata: input.metadata,
        });
        sent++;
      } catch (err) {
        console.error(`[NotificationService] Failed to send notification to user ${userId}:`, err);
        failed++;
      }
    }

    return { sent, failed };
  }

  // Send email directly without notification record (for portal emails, etc.)
  async sendEmailDirect(input: DirectEmailInput): Promise<{ messageId?: string }> {
    return emailService.sendEmail({
      to: input.to,
      subject: input.subject,
      htmlBody: input.html,
      textBody: input.text,
    });
  }

  // ============ Querying Notifications ============

  async getNotifications(query: NotificationQuery): Promise<{
    notifications: NotificationDocument[];
    total: number;
    unreadCount: number;
  }> {
    const { organizationId, userId, read, type, limit = 50, offset = 0 } = query;

    const filter: Record<string, unknown> = { organizationId, userId };
    if (read !== undefined) filter.read = read;
    if (type) filter.type = type;

    const [notifications, total, unreadCount] = await Promise.all([
      NotificationModel.find(filter)
        .sort({ createdAt: -1 })
        .skip(offset)
        .limit(limit)
        .populate('triggeredBy', 'firstName lastName')
        .exec(),
      NotificationModel.countDocuments(filter),
      NotificationModel.countDocuments({ organizationId, userId, read: false }),
    ]);

    return { notifications, total, unreadCount };
  }

  async getUnreadCount(organizationId: string, userId: string): Promise<number> {
    return NotificationModel.countDocuments({ organizationId, userId, read: false });
  }

  async markAsRead(
    notificationId: string,
    organizationId: string,
    userId: string
  ): Promise<NotificationDocument> {
    const notification = await NotificationModel.findOneAndUpdate(
      { _id: notificationId, organizationId, userId },
      { $set: { read: true, readAt: new Date() } },
      { new: true }
    );

    if (!notification) {
      throw new NotFoundError('Notification');
    }

    return notification;
  }

  async markAllAsRead(organizationId: string, userId: string): Promise<number> {
    const result = await NotificationModel.updateMany(
      { organizationId, userId, read: false },
      { $set: { read: true, readAt: new Date() } }
    );
    return result.modifiedCount;
  }

  async deleteNotification(
    notificationId: string,
    organizationId: string,
    userId: string
  ): Promise<void> {
    const result = await NotificationModel.deleteOne({
      _id: notificationId,
      organizationId,
      userId,
    });

    if (result.deletedCount === 0) {
      throw new NotFoundError('Notification');
    }
  }

  async deleteAllRead(organizationId: string, userId: string): Promise<number> {
    const result = await NotificationModel.deleteMany({
      organizationId,
      userId,
      read: true,
    });
    return result.deletedCount;
  }

  // ============ Helper Methods ============

  private isInQuietHours(prefs: NotificationPreferenceDocument): boolean {
    if (!prefs.quietHoursEnabled || !prefs.quietHoursStart || !prefs.quietHoursEnd) {
      return false;
    }

    try {
      const now = new Date();
      const tz = prefs.timezone || 'UTC';

      // Get current time in user's timezone
      const userTime = new Intl.DateTimeFormat('en-US', {
        timeZone: tz,
        hour: '2-digit',
        minute: '2-digit',
        hour12: false,
      }).format(now);

      const currentMinutes = this.timeToMinutes(userTime);
      const startMinutes = this.timeToMinutes(prefs.quietHoursStart);
      const endMinutes = this.timeToMinutes(prefs.quietHoursEnd);

      // Handle overnight quiet hours (e.g., 22:00 to 07:00)
      if (startMinutes > endMinutes) {
        return currentMinutes >= startMinutes || currentMinutes < endMinutes;
      }

      return currentMinutes >= startMinutes && currentMinutes < endMinutes;
    } catch {
      return false;
    }
  }

  private timeToMinutes(time: string): number {
    const [hours, minutes] = time.split(':').map(Number);
    return hours * 60 + minutes;
  }

  private cleanupThrottleMap(): void {
    const now = Date.now();
    const expiredKeys: string[] = [];

    for (const [key, timestamp] of this.chatEmailThrottle.entries()) {
      if (now - timestamp > CHAT_EMAIL_THROTTLE_MS * 2) {
        expiredKeys.push(key);
      }
    }

    for (const key of expiredKeys) {
      this.chatEmailThrottle.delete(key);
    }
  }

  private async sendEmailNotification(
    organizationId: string,
    toEmail: string,
    recipientName: string,
    notification: {
      type: NotificationType;
      title: string;
      message: string;
      link?: string;
    }
  ): Promise<void> {
    const org = await OrganizationModel.findById(organizationId);
    if (!org) return;

    let branding;
    if (org.brandingConfigId) {
      branding = await BrandingConfigModel.findById(org.brandingConfigId);
    }

    const templateData: EmailTemplateData = {
      organizationName: org.displayName,
      primaryColor: branding?.primaryColor || '#0078d4',
      logoUrl: branding?.logoUrl,
      recipientName,
      title: notification.title,
      message: notification.message,
      link: notification.link,
      linkText: this.getLinkText(notification.type),
    };

    const html = this.renderEmailTemplate(templateData);

    await emailService.sendEmail({
      to: toEmail,
      subject: `${notification.title} - ${org.displayName}`,
      htmlBody: html,
    });
  }

  private getLinkText(type: NotificationType): string {
    const linkTexts: Partial<Record<NotificationType, string>> = {
      task_assigned: 'View Task',
      task_due_soon: 'View Task',
      task_overdue: 'View Task',
      event_reminder: 'View Event',
      document_signed: 'View Document',
      signature_requested: 'Sign Document',
      invoice_paid: 'View Invoice',
      invoice_overdue: 'View Invoice',
      workflow_step_ready: 'Continue Workflow',
      new_lead: 'View Lead',
      portal_message_received: 'View Message',
      chat_message_received: 'View Message',
      chat_mention: 'View Message',
      chat_direct_message: 'View Message',
    };
    return linkTexts[type] || 'View Details';
  }

  private renderEmailTemplate(data: EmailTemplateData): string {
    const content = `
      ${data.recipientName ? emailTemplate.greeting(data.recipientName) : ''}
      ${emailTemplate.paragraph(data.message)}
    `;

    return emailTemplate.wrap({
      content,
      title: data.title,
      ctaButton: data.link ? {
        text: data.linkText || 'View Details',
        url: data.link,
      } : undefined,
      organizationName: data.organizationName,
      primaryColor: data.primaryColor,
      footerText: `This email was sent by ${data.organizationName}. You can manage your notification preferences in your account settings.`,
    });
  }
}

export const notificationService = new NotificationService();
