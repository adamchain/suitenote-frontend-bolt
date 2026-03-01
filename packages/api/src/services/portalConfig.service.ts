import { PortalConfigModel, PortalConfigDocument, PortalFeatures, PortalBranding, PortalNotifications } from '../models/schemas/portalConfig.schema';
import { ExternalUserModel, ExternalUserDocument } from '../models/schemas/externalUser.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { RoleModel } from '../models/schemas/role.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { BrandingConfigModel } from '../models/schemas/brandingConfig.schema';
import { NotFoundError, ValidationError, ConflictError } from '../utils/errors';
import { auditService } from './audit.service';
import { notificationService } from './notification.service';
import { emailTemplate } from '../utils/emailTemplate';
import { smsService } from './sms.service';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

// ============ Interfaces ============

interface UpdatePortalConfigInput {
  enabled?: boolean;
  subdomain?: string;
  customDomain?: string;
  features?: Partial<PortalFeatures>;
  branding?: Partial<PortalBranding>;
  notifications?: Partial<PortalNotifications>;
  requirePasswordChange?: boolean;
  sessionTimeoutMinutes?: number;
  allowSelfRegistration?: boolean;
  autoCreateOnContactCreate?: boolean;
  defaultPortalRoleId?: string;
}

interface CreatePortalUserInput {
  organizationId: string;
  contactId?: string;
  email: string;
  firstName?: string;
  lastName?: string;
  portalRoleId?: string;
  portalName?: string; // Custom name for this portal access
  sendWelcomeEmail?: boolean;
}

interface PortalInviteResult {
  user: ExternalUserDocument;
  accessCode: string;
  welcomeEmailSent: boolean;
}

// Generate a 4-digit access code
function generateAccessCode(): string {
  return Math.floor(1000 + Math.random() * 9000).toString();
}

// Access code validity duration (24 hours)
const ACCESS_CODE_VALIDITY_HOURS = 24;

class PortalConfigService {
  // ============ Configuration ============

  async getOrCreateConfig(organizationId: string): Promise<PortalConfigDocument> {
    let config = await PortalConfigModel.findOne({ organizationId });

    if (!config) {
      // Get default portal role for the organization
      const defaultRole = await RoleModel.findOne({
        organizationId,
        isPortalRole: true,
        isSystem: true,
      });

      config = await PortalConfigModel.create({
        organizationId,
        enabled: false,
        features: {
          documents: true,
          schedule: true,
          messages: true,
          invoices: true,
          assets: false,
          forms: false,
        },
        branding: {
          logoPosition: 'center',
          showPoweredBy: true,
        },
        notifications: {
          sendWelcomeEmail: true,
          sendPasswordResetEmail: true,
          notifyOnNewDocument: true,
          notifyOnNewInvoice: true,
          notifyOnEventReminder: true,
          notifyOnMessage: true,
        },
        requirePasswordChange: false,
        sessionTimeoutMinutes: 480,
        allowSelfRegistration: false,
        autoCreateOnContactCreate: false,
        defaultPortalRoleId: defaultRole?._id.toString(),
      });
    }

    return config;
  }

  async getConfig(organizationId: string): Promise<PortalConfigDocument | null> {
    return PortalConfigModel.findOne({ organizationId });
  }

  async updateConfig(
    organizationId: string,
    input: UpdatePortalConfigInput,
    actorId: string
  ): Promise<PortalConfigDocument> {
    // Validate subdomain if provided
    if (input.subdomain) {
      const existingSubdomain = await PortalConfigModel.findOne({
        subdomain: input.subdomain.toLowerCase(),
        organizationId: { $ne: organizationId },
      });
      if (existingSubdomain) {
        throw new ConflictError('Subdomain already in use');
      }
      // Validate subdomain format
      if (!/^[a-z0-9][a-z0-9-]*[a-z0-9]$|^[a-z0-9]$/.test(input.subdomain.toLowerCase())) {
        throw new ValidationError('Invalid subdomain format. Use only lowercase letters, numbers, and hyphens.');
      }
    }

    // Validate custom domain if provided
    if (input.customDomain) {
      const existingDomain = await PortalConfigModel.findOne({
        customDomain: input.customDomain.toLowerCase(),
        organizationId: { $ne: organizationId },
      });
      if (existingDomain) {
        throw new ConflictError('Custom domain already in use');
      }
    }

    // Ensure config exists
    const config = await this.getOrCreateConfig(organizationId);

    // Build update object with nested properties
    const updateSet: Record<string, unknown> = {};

    if (input.enabled !== undefined) updateSet.enabled = input.enabled;
    if (input.subdomain !== undefined) updateSet.subdomain = input.subdomain?.toLowerCase() || null;
    if (input.customDomain !== undefined) updateSet.customDomain = input.customDomain?.toLowerCase() || null;
    if (input.requirePasswordChange !== undefined) updateSet.requirePasswordChange = input.requirePasswordChange;
    if (input.sessionTimeoutMinutes !== undefined) updateSet.sessionTimeoutMinutes = input.sessionTimeoutMinutes;
    if (input.allowSelfRegistration !== undefined) updateSet.allowSelfRegistration = input.allowSelfRegistration;
    if (input.autoCreateOnContactCreate !== undefined) updateSet.autoCreateOnContactCreate = input.autoCreateOnContactCreate;
    if (input.defaultPortalRoleId !== undefined) updateSet.defaultPortalRoleId = input.defaultPortalRoleId || null;

    // Handle nested features
    if (input.features) {
      Object.entries(input.features).forEach(([key, value]) => {
        if (value !== undefined) {
          updateSet[`features.${key}`] = value;
        }
      });
    }

    // Handle nested branding
    if (input.branding) {
      Object.entries(input.branding).forEach(([key, value]) => {
        if (value !== undefined) {
          updateSet[`branding.${key}`] = value;
        }
      });
    }

    // Handle nested notifications
    if (input.notifications) {
      Object.entries(input.notifications).forEach(([key, value]) => {
        if (value !== undefined) {
          updateSet[`notifications.${key}`] = value;
        }
      });
    }

    const updatedConfig = await PortalConfigModel.findByIdAndUpdate(
      config._id,
      { $set: updateSet },
      { new: true }
    );

    if (!updatedConfig) {
      throw new NotFoundError('Portal configuration');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'portal_config.update',
      entityType: 'portal_config',
      entityId: config._id.toString(),
      metadata: { changes: input },
    });

    return updatedConfig;
  }

  // ============ Portal User Management ============

  async createPortalUser(
    input: CreatePortalUserInput,
    actorId: string
  ): Promise<PortalInviteResult> {
    const { organizationId, email, firstName, lastName, portalRoleId, portalName, sendWelcomeEmail = true } = input;
    let { contactId } = input;

    // Check if email is already in use in this organization
    const existingEmail = await ExternalUserModel.findOne({
      organizationId,
      email: email.toLowerCase(),
    });
    if (existingEmail) {
      throw new ConflictError('Email already in use by another portal user in this organization');
    }

    // If contactId provided, verify contact exists
    let contact;
    if (contactId) {
      contact = await ContactModel.findOne({ _id: contactId, organizationId });
      if (!contact) {
        throw new NotFoundError('Contact');
      }

      // Check if portal user already exists for this contact
      const existingUser = await ExternalUserModel.findOne({
        organizationId,
        contactId,
      });
      if (existingUser) {
        throw new ConflictError('Portal user already exists for this contact in this organization');
      }
    } else {
      // No contactId - check if contact exists with this email, or create new one
      contact = await ContactModel.findOne({
        organizationId,
        'attributes.email': email.toLowerCase(),
      });

      if (contact) {
        // Contact exists - check if portal user already exists
        const existingUser = await ExternalUserModel.findOne({
          organizationId,
          contactId: contact._id,
        });
        if (existingUser) {
          throw new ConflictError('Portal user already exists for this contact');
        }
        contactId = contact._id.toString();
      } else {
        // Create new contact
        if (!firstName) {
          throw new ValidationError('First name is required when creating a new contact');
        }

        contact = await ContactModel.create({
          organizationId,
          contactType: 'Client',
          status: 'new',
          attributes: {
            email: email.toLowerCase(),
            firstName,
            lastName: lastName || '',
          },
        });
        contactId = contact._id.toString();

        await auditService.log({
          organizationId,
          actorId,
          actorType: 'user',
          action: 'contact.create',
          entityType: 'contact',
          entityId: contactId,
          metadata: { email, createdViaPortalInvite: true },
        });
      }
    }

    // Get portal config
    const config = await this.getOrCreateConfig(organizationId);

    // Determine role to use
    let roleId = portalRoleId;
    if (!roleId && config.defaultPortalRoleId) {
      roleId = config.defaultPortalRoleId;
    }
    if (!roleId) {
      // Find or create default portal role
      let defaultRole = await RoleModel.findOne({
        organizationId,
        isPortalRole: true,
        isSystem: true,
      });
      if (!defaultRole) {
        defaultRole = await RoleModel.create({
          organizationId,
          name: 'Portal User',
          description: 'Default role for portal users',
          capabilities: ['view_documents', 'view_schedule', 'view_messages', 'view_financials', 'pay_invoice'],
          isSystem: true,
          isPortalRole: true,
        });
      } else if (!defaultRole.capabilities.includes('pay_invoice')) {
        // Ensure existing default role has pay_invoice capability
        defaultRole.capabilities.push('pay_invoice');
        await defaultRole.save();
      }
      roleId = defaultRole._id.toString();
    }

    // Generate 4-digit access code
    const accessCode = generateAccessCode();
    const accessCodeExpiresAt = new Date(Date.now() + ACCESS_CODE_VALIDITY_HOURS * 60 * 60 * 1000);

    // Get organization name for portal name default
    const org = await OrganizationModel.findById(organizationId).select('displayName legalName');
    const defaultPortalName = org?.displayName || org?.legalName || 'Portal';

    // Create portal user
    const user = await ExternalUserModel.create({
      organizationId,
      email: email.toLowerCase(),
      accessCodeHash: accessCode, // Will be hashed by pre-save hook
      accessCodeExpiresAt,
      accessCodeSentAt: new Date(),
      contactId,
      portalRoleId: roleId,
      portalName: portalName || defaultPortalName,
      status: 'active',
    });

    // Send welcome email if enabled
    let welcomeEmailSent = false;
    if (sendWelcomeEmail && config.notifications.sendWelcomeEmail) {
      try {
        await this.sendWelcomeEmail(organizationId, user, accessCode);
        welcomeEmailSent = true;
      } catch (err) {
        console.error('[PortalConfigService] Failed to send welcome email:', err);
      }
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'portal_user.create',
      entityType: 'external_user',
      entityId: user._id.toString(),
      metadata: { contactId, email, welcomeEmailSent },
    });

    return { user, accessCode, welcomeEmailSent };
  }

  async getPortalUsers(
    organizationId: string,
    options: { status?: string; page?: number; limit?: number } = {}
  ): Promise<{ users: ExternalUserDocument[]; total: number }> {
    const { status, page = 1, limit = 20 } = options;

    const filter: Record<string, unknown> = { organizationId };
    if (status) filter.status = status;

    const [users, total] = await Promise.all([
      ExternalUserModel.find(filter)
        .populate('contactId', 'attributes.firstName attributes.lastName attributes.email')
        .populate('portalRoleId', 'name')
        .sort({ createdAt: -1 })
        .skip((page - 1) * limit)
        .limit(limit)
        .exec(),
      ExternalUserModel.countDocuments(filter),
    ]);

    return { users, total };
  }

  async getPortalUserById(
    userId: string,
    organizationId: string
  ): Promise<ExternalUserDocument> {
    const user = await ExternalUserModel.findOne({ _id: userId, organizationId })
      .populate('contactId', 'attributes.firstName attributes.lastName attributes.email attributes.phone')
      .populate('portalRoleId', 'name capabilities');

    if (!user) {
      throw new NotFoundError('Portal user');
    }

    return user;
  }

  async getPortalUserByContactId(
    contactId: string,
    organizationId: string
  ): Promise<ExternalUserDocument | null> {
    const user = await ExternalUserModel.findOne({ contactId, organizationId })
      .populate('portalRoleId', 'name capabilities');

    return user;
  }

  async updatePortalUserStatus(
    userId: string,
    organizationId: string,
    status: 'active' | 'inactive',
    actorId: string
  ): Promise<ExternalUserDocument> {
    const user = await ExternalUserModel.findOneAndUpdate(
      { _id: userId, organizationId },
      { $set: { status } },
      { new: true }
    );

    if (!user) {
      throw new NotFoundError('Portal user');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: `portal_user.${status === 'active' ? 'activate' : 'deactivate'}`,
      entityType: 'external_user',
      entityId: userId,
      metadata: { newStatus: status },
    });

    return user;
  }

  async resendAccessCode(
    userId: string,
    organizationId: string,
    actorId: string
  ): Promise<{ accessCode: string; emailSent: boolean }> {
    const user = await ExternalUserModel.findOne({ _id: userId, organizationId })
      .select('+accessCodeHash');

    if (!user) {
      throw new NotFoundError('Portal user');
    }

    // Generate new 4-digit access code
    const accessCode = generateAccessCode();
    const accessCodeExpiresAt = new Date(Date.now() + ACCESS_CODE_VALIDITY_HOURS * 60 * 60 * 1000);

    // Update via direct assignment so pre-save hook hashes it
    user.accessCodeHash = accessCode;
    user.accessCodeExpiresAt = accessCodeExpiresAt;
    user.accessCodeSentAt = new Date();
    await user.save();

    // Send access code email - always send for login
    let emailSent = false;
    try {
      await this.sendAccessCodeEmail(organizationId, user, accessCode);
      emailSent = true;
    } catch (err) {
      console.error('[PortalConfigService] Failed to send access code email:', err);
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'portal_user.access_code_resend',
      entityType: 'external_user',
      entityId: userId,
      metadata: { emailSent },
    });

    return { accessCode, emailSent };
  }

  async deletePortalUser(
    userId: string,
    organizationId: string,
    actorId: string
  ): Promise<void> {
    const result = await ExternalUserModel.deleteOne({ _id: userId, organizationId });

    if (result.deletedCount === 0) {
      throw new NotFoundError('Portal user');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'portal_user.delete',
      entityType: 'external_user',
      entityId: userId,
      metadata: {},
    });
  }

  // ============ Email Helpers ============

  private async sendWelcomeEmail(
    organizationId: string,
    user: ExternalUserDocument,
    accessCode: string
  ): Promise<void> {
    const config = await this.getConfig(organizationId);
    const org = await OrganizationModel.findById(organizationId);

    if (!org) return;

    let branding;
    if (org.brandingConfigId) {
      branding = await BrandingConfigModel.findById(org.brandingConfigId);
    }

    const contact = await ContactModel.findById(user.contactId);
    const firstName = contact?.attributes?.firstName || 'there';

    const portalUrl = this.getPortalUrl(config, organizationId);

    const subject = config?.notifications.welcomeEmailSubject
      || `Welcome to the ${org.displayName} Portal`;

    // Check if custom body is set
    if (config?.notifications.welcomeEmailBody) {
      const body = config.notifications.welcomeEmailBody
        .replace('{{accessCode}}', accessCode)
        .replace('{{portalUrl}}', portalUrl)
        .replace('{{firstName}}', firstName);

      await notificationService.sendEmailDirect({
        to: user.email,
        subject,
        html: body,
      });
      return;
    }

    // Use default styled template
    const content = `
      ${emailTemplate.greeting(firstName)}
      ${emailTemplate.paragraph('Your client portal account has been created. You can use this portal to:')}
      ${emailTemplate.paragraph(`
        <ul style="margin: 0; padding-left: 20px;">
          <li>View and download documents</li>
          <li>See your upcoming appointments</li>
          <li>View and pay invoices</li>
          <li>Send and receive messages</li>
        </ul>
      `)}
      ${emailTemplate.paragraph('<strong>Your login credentials:</strong>')}
      ${emailTemplate.paragraph(`Email: ${user.email}`)}
      ${emailTemplate.infoBox(`<span style="font-size: 24px; font-weight: bold; letter-spacing: 8px;">${accessCode}</span>`, 'info')}
      ${emailTemplate.paragraph(`<em>This access code expires in ${ACCESS_CODE_VALIDITY_HOURS} hours.</em>`)}
    `;

    const html = emailTemplate.wrap({
      content,
      title: `Welcome to ${org.displayName}!`,
      ctaButton: {
        text: 'Access Portal',
        url: portalUrl,
      },
      organizationName: org.displayName,
      primaryColor: branding?.primaryColor,
    });

    await notificationService.sendEmailDirect({
      to: user.email,
      subject,
      html,
    });
  }

  private async sendAccessCodeEmail(
    organizationId: string,
    user: ExternalUserDocument,
    accessCode: string
  ): Promise<void> {
    const org = await OrganizationModel.findById(organizationId);
    if (!org) return;

    const config = await this.getConfig(organizationId);
    const portalUrl = this.getPortalUrl(config, organizationId);

    const contact = await ContactModel.findById(user.contactId);
    const firstName = contact?.attributes?.firstName || 'there';

    let branding;
    if (org.brandingConfigId) {
      branding = await BrandingConfigModel.findById(org.brandingConfigId);
    }

    const subject = `Your Access Code - ${org.displayName} Portal`;

    const content = `
      ${emailTemplate.greeting(firstName)}
      ${emailTemplate.paragraph(`Here is your new access code for the ${org.displayName} portal:`)}
      ${emailTemplate.infoBox(`<span style="font-size: 32px; font-weight: bold; letter-spacing: 8px;">${accessCode}</span>`, 'info')}
      ${emailTemplate.paragraph(`<em>This access code expires in ${ACCESS_CODE_VALIDITY_HOURS} hours.</em>`)}
      ${emailTemplate.paragraph('If you did not request this access code, please ignore this email.')}
    `;

    const html = emailTemplate.wrap({
      content,
      title: 'New Access Code',
      ctaButton: {
        text: 'Access Portal',
        url: portalUrl,
      },
      organizationName: org.displayName,
      primaryColor: branding?.primaryColor,
    });

    await notificationService.sendEmailDirect({
      to: user.email,
      subject,
      html,
    });
  }

  private getPortalUrl(config: PortalConfigDocument | null, organizationId: string): string {
    if (config?.customDomain) {
      return `https://${config.customDomain}`;
    }
    if (config?.subdomain) {
      return `https://${config.subdomain}.portal.standard.com`;
    }
    // Default to organization ID based URL
    return `${process.env.PORTAL_APP_URL || 'http://localhost:3002'}?org=${organizationId}`;
  }

  // ============ Statistics ============

  async getPortalStats(organizationId: string): Promise<{
    totalUsers: number;
    activeUsers: number;
    pendingUsers: number;
    loginsTodayCount: number;
  }> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const [totalUsers, activeUsers, pendingUsers, loginsTodayCount] = await Promise.all([
      ExternalUserModel.countDocuments({ organizationId }),
      ExternalUserModel.countDocuments({ organizationId, status: 'active' }),
      ExternalUserModel.countDocuments({ organizationId, status: 'pending' }),
      ExternalUserModel.countDocuments({
        organizationId,
        lastLoginAt: { $gte: today },
      }),
    ]);

    return { totalUsers, activeUsers, pendingUsers, loginsTodayCount };
  }
}

export const portalConfigService = new PortalConfigService();
