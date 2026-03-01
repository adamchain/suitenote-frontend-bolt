import { ExternalUserModel, ExternalUserDocument } from '../models/schemas/externalUser.schema';
import { ContactModel, ContactDocument } from '../models/schemas/contact.schema';
import { DocumentModel, DocumentDocument } from '../models/schemas/document.schema';
import { EventModel, EventDocument } from '../models/schemas/event.schema';
import { MessageModel, MessageDocument } from '../models/schemas/message.schema';
import { InvoiceModel, InvoiceDocument } from '../models/schemas/invoice.schema';
import { PaymentModel, PaymentDocument } from '../models/schemas/payment.schema';
import { AssetModel, AssetDocument } from '../models/schemas/asset.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { BrandingConfigModel } from '../models/schemas/brandingConfig.schema';
import { PortalConfigModel, PortalFeatures } from '../models/schemas/portalConfig.schema';
import { RoleModel } from '../models/schemas/role.schema';
import { NotFoundError, ValidationError, UnauthorizedError, ForbiddenError } from '../utils/errors';
import { auditService } from './audit.service';
import { storageService } from './storage.service';
import { emailTemplate } from '../utils/emailTemplate';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { config } from '../config';
import type { PaymentMethod, Capability } from '@standard/shared';

// ============ Interfaces ============

interface PortalProfile {
  user: {
    _id: string;
    email: string;
    contactId: string;
    organizationId: string;
    status: string;
  };
  contact: {
    _id: string;
    attributes: {
      firstName?: string;
      lastName?: string;
      email?: string;
      phone?: string;
      company?: string;
    };
  };
  organization: {
    _id: string;
    name: string;
    branding?: {
      logoUrl?: string;
      primaryColor?: string;
    };
  };
  features: PortalFeatures;
  capabilities: Capability[];
}

interface PortalLoginResult {
  user: ExternalUserDocument;
  accessToken: string;
  refreshToken: string;
  profile: PortalProfile;
}

interface PortalDocumentQuery {
  organizationId: string;
  contactId: string;
  documentTypeId?: string;
  limit?: number;
}

interface PortalPaymentInput {
  organizationId: string;
  invoiceId: string;
  contactId: string;
  amount: number;
  method: PaymentMethod;
  stripePaymentIntentId?: string;
  stripeChargeId?: string;
  cardBrand?: string;
  cardLast4?: string;
}

interface PortalInfo {
  organizationId: string;
  organizationName: string;
  portalName?: string;
  hasValidCode: boolean;
}

// Portal notification types
type PortalNotificationType = 'new_document' | 'new_invoice' | 'event_reminder' | 'new_message';

class PortalService {
  // ============ Portal Notifications ============

  // Send notification to portal user if enabled
  async sendPortalNotification(
    organizationId: string,
    contactId: string,
    type: PortalNotificationType,
    data: {
      subject: string;
      body: string;
      entityType?: string;
      entityId?: string;
    }
  ): Promise<void> {
    // Get portal config to check if this notification type is enabled
    const portalConfig = await PortalConfigModel.findOne({ organizationId });
    if (!portalConfig?.enabled) return;

    // Check notification settings
    const notificationEnabled = {
      new_document: portalConfig.notifications?.notifyOnNewDocument,
      new_invoice: portalConfig.notifications?.notifyOnNewInvoice,
      event_reminder: portalConfig.notifications?.notifyOnEventReminder,
      new_message: portalConfig.notifications?.notifyOnMessage,
    }[type];

    if (!notificationEnabled) return;

    // Get portal user for this contact
    const portalUser = await ExternalUserModel.findOne({
      organizationId,
      contactId,
      status: 'active',
    });

    if (!portalUser) return;

    // Get org for branding
    const org = await OrganizationModel.findById(organizationId);
    if (!org) return;

    // Fetch branding config by organizationId
    const branding = await BrandingConfigModel.findOne({ organizationId });

    // Get portal URL
    const portalUrl = this.getPortalUrl(portalConfig);

    // Import notification service and send email
    const { notificationService } = await import('./notification.service');

    const emailBody = emailTemplate.wrap({
      content: data.body,
      ctaButton: {
        text: 'View in Portal',
        url: portalUrl,
      },
      organizationName: org.displayName,
      primaryColor: branding?.primaryColor,
      footerText: `You're receiving this email because you have a portal account with ${org.displayName}.`,
    });

    await notificationService.sendEmailDirect({
      to: portalUser.email,
      subject: data.subject,
      html: emailBody,
    });

    await auditService.log({
      organizationId,
      actorId: portalUser._id.toString(),
      actorType: 'system',
      action: `portal.notification.${type}`,
      entityType: data.entityType || 'notification',
      entityId: data.entityId || portalUser._id.toString(),
      metadata: { contactId, type },
    });
  }

  // Get portal URL from config
  private getPortalUrl(portalConfig: any): string {
    if (portalConfig?.customDomain) {
      return `https://${portalConfig.customDomain}`;
    }
    if (portalConfig?.subdomain) {
      return `https://${portalConfig.subdomain}.portal.standard.com`;
    }
    return process.env.PORTAL_APP_URL || 'http://localhost:3000/portal';
  }

  // Notify portal user of new document
  async notifyNewDocument(
    organizationId: string,
    contactId: string,
    document: { name: string; id: string }
  ): Promise<void> {
    const contact = await ContactModel.findById(contactId);
    const firstName = contact?.attributes?.firstName || 'there';

    const body = `
      ${emailTemplate.greeting(firstName)}
      ${emailTemplate.paragraph('A new document has been uploaded to your account:')}
      ${emailTemplate.infoBox(`<strong>${document.name}</strong>`, 'info')}
      ${emailTemplate.paragraph('You can view and download this document from your portal.')}
    `;

    await this.sendPortalNotification(organizationId, contactId, 'new_document', {
      subject: 'New Document Available',
      body,
      entityType: 'document',
      entityId: document.id,
    });
  }

  // Notify portal user of new invoice
  async notifyNewInvoice(
    organizationId: string,
    contactId: string,
    invoice: { invoiceNumber: string; total: number; dueDate: string; id: string; currency?: string }
  ): Promise<void> {
    const contact = await ContactModel.findById(contactId);
    const firstName = contact?.attributes?.firstName || 'there';
    // Total is stored in cents, convert to dollars for display
    const formattedTotal = new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: invoice.currency || 'USD',
    }).format(invoice.total / 100);

    const body = `
      ${emailTemplate.greeting(firstName)}
      ${emailTemplate.paragraph('A new invoice has been created for your account:')}
      ${emailTemplate.detailsTable([
        { label: 'Invoice #', value: invoice.invoiceNumber },
        { label: 'Amount', value: formattedTotal },
        { label: 'Due Date', value: invoice.dueDate },
      ])}
      ${emailTemplate.paragraph('You can view and pay this invoice from your portal.')}
    `;

    await this.sendPortalNotification(organizationId, contactId, 'new_invoice', {
      subject: `New Invoice #${invoice.invoiceNumber}`,
      body,
      entityType: 'invoice',
      entityId: invoice.id,
    });
  }

  // Notify portal user of upcoming event
  async notifyEventReminder(
    organizationId: string,
    contactId: string,
    event: { title: string; startTime: string; location?: string; id: string }
  ): Promise<void> {
    const contact = await ContactModel.findById(contactId);
    const firstName = contact?.attributes?.firstName || 'there';

    const eventDetails = [
      { label: 'Event', value: event.title },
      { label: 'When', value: event.startTime },
    ];
    if (event.location) {
      eventDetails.push({ label: 'Where', value: event.location });
    }

    const body = `
      ${emailTemplate.greeting(firstName)}
      ${emailTemplate.paragraph('This is a reminder about your upcoming appointment:')}
      ${emailTemplate.detailsTable(eventDetails)}
      ${emailTemplate.paragraph('You can view more details in your portal.')}
    `;

    await this.sendPortalNotification(organizationId, contactId, 'event_reminder', {
      subject: `Reminder: ${event.title}`,
      body,
      entityType: 'event',
      entityId: event.id,
    });
  }

  // Notify portal user of new message
  async notifyNewMessage(
    organizationId: string,
    contactId: string,
    message: { subject: string; senderName?: string; id: string }
  ): Promise<void> {
    const contact = await ContactModel.findById(contactId);
    const firstName = contact?.attributes?.firstName || 'there';

    const senderInfo = message.senderName ? ` from ${message.senderName}` : '';

    const body = `
      ${emailTemplate.greeting(firstName)}
      ${emailTemplate.paragraph(`You have received a new message${senderInfo}:`)}
      ${emailTemplate.infoBox(`<strong>${message.subject}</strong>`, 'info')}
      ${emailTemplate.paragraph('Log in to your portal to read the full message.')}
    `;

    await this.sendPortalNotification(organizationId, contactId, 'new_message', {
      subject: `New Message: ${message.subject}`,
      body,
      entityType: 'message',
      entityId: message.id,
    });
  }
  // ============ Authentication ============

  // Lookup all portals a user has access to by email
  async lookupPortalsForEmail(email: string): Promise<PortalInfo[]> {
    const users = await ExternalUserModel.find({
      email: email.toLowerCase(),
      status: 'active',
    }).populate('organizationId', 'displayName name');

    const portals: PortalInfo[] = [];

    for (const user of users) {
      const org = user.organizationId as any;
      portals.push({
        organizationId: org._id?.toString() || user.organizationId.toString(),
        organizationName: org.displayName || org.legalName || 'Portal',
        portalName: (user as any).portalName,
        hasValidCode: user.isAccessCodeValid(),
      });
    }

    return portals;
  }

  // Lookup portal by slug (subdomain field is used as slug)
  async lookupPortalBySlug(slug: string): Promise<PortalInfo | null> {
    const config = await PortalConfigModel.findOne({
      subdomain: slug.toLowerCase(),
      enabled: true,
    });

    if (!config) {
      return null;
    }

    const org = await OrganizationModel.findById(config.organizationId).select('displayName legalName');
    const orgId = config.organizationId.toString();
    const orgName = org?.displayName || org?.legalName || 'Portal';

    return {
      organizationId: orgId,
      organizationName: orgName,
      portalName: config.branding?.welcomeTitle || orgName,
      hasValidCode: false,
    };
  }

  async login(
    email: string,
    accessCode: string,
    organizationId: string
  ): Promise<PortalLoginResult> {
    // Check if portal is enabled for this organization
    const portalConfig = await PortalConfigModel.findOne({ organizationId });
    if (!portalConfig?.enabled) {
      throw new ForbiddenError('Portal is not enabled for this organization');
    }

    const user = await ExternalUserModel.findOne({
      email: email.toLowerCase(),
      organizationId,
      status: 'active',
    }).select('+accessCodeHash');

    if (!user) {
      throw new UnauthorizedError('Invalid credentials');
    }

    // Verify access code
    const isValidCode = await user.compareAccessCode(accessCode);
    if (!isValidCode) {
      throw new UnauthorizedError('Invalid access code');
    }

    // Check if access code is expired
    if (!user.isAccessCodeValid()) {
      throw new UnauthorizedError('Access code has expired. Please request a new one.');
    }

    // Update last login
    user.lastLoginAt = new Date();
    await user.save();

    // Get session timeout from portal config (convert minutes to seconds for JWT)
    const sessionTimeoutSeconds = (portalConfig.sessionTimeoutMinutes || 480) * 60;
    const accessTokenExpiry = Math.min(sessionTimeoutSeconds, 3600); // Max 1 hour for access token
    const refreshTokenExpiry = sessionTimeoutSeconds;

    // Generate tokens with configurable expiry
    const accessToken = jwt.sign(
      {
        userId: user._id.toString(),
        organizationId: user.organizationId.toString(),
        contactId: user.contactId.toString(),
        type: 'portal',
      },
      config.jwt.secret,
      { expiresIn: accessTokenExpiry } as jwt.SignOptions
    );

    const refreshToken = jwt.sign(
      {
        userId: user._id.toString(),
        type: 'portal_refresh',
      },
      config.jwt.refreshSecret,
      { expiresIn: refreshTokenExpiry } as jwt.SignOptions
    );

    // Get user's capabilities from their portal role
    const capabilities = await this.getPortalUserCapabilities(user);

    // Get full profile with features
    const profile = await this.getProfile(user._id.toString(), organizationId);

    await auditService.log({
      organizationId: user.organizationId.toString(),
      actorId: user._id.toString(),
      actorType: 'external_user',
      action: 'portal.login',
      entityType: 'external_user',
      entityId: user._id.toString(),
      metadata: { email },
    });

    return { user, accessToken, refreshToken, profile };
  }

  // Get capabilities for a portal user based on their role
  async getPortalUserCapabilities(user: ExternalUserDocument): Promise<Capability[]> {
    if (!user.portalRoleId) {
      // Default capabilities if no role assigned
      return ['view_documents', 'view_schedule', 'view_messages', 'view_financials'] as Capability[];
    }

    const role = await RoleModel.findById(user.portalRoleId);
    if (!role) {
      return ['view_documents', 'view_schedule', 'view_messages', 'view_financials'] as Capability[];
    }

    return role.capabilities as Capability[];
  }

  async requestAccessCode(
    email: string,
    organizationId: string
  ): Promise<{ success: boolean; message: string }> {
    const user = await ExternalUserModel.findOne({
      email: email.toLowerCase(),
      organizationId,
      status: 'active',
    });

    if (!user) {
      // Return success even if user not found (security best practice)
      return { success: true, message: 'If an account exists, an access code has been sent.' };
    }

    // Import portalConfigService dynamically to avoid circular dependency
    const { portalConfigService } = await import('./portalConfig.service');

    try {
      await portalConfigService.resendAccessCode(
        user._id.toString(),
        organizationId,
        user._id.toString() // Self-request
      );
    } catch (err) {
      console.error('[PortalService] Failed to send access code:', err);
    }

    return { success: true, message: 'If an account exists, an access code has been sent.' };
  }

  // Self-registration for portal users (if enabled)
  async selfRegister(
    organizationId: string,
    data: {
      email: string;
      firstName: string;
      lastName: string;
      phone?: string;
    }
  ): Promise<{ success: boolean; message: string }> {
    // Check if portal is enabled and self-registration is allowed
    const portalConfig = await PortalConfigModel.findOne({ organizationId });
    if (!portalConfig?.enabled) {
      throw new ForbiddenError('Portal is not enabled for this organization');
    }
    if (!portalConfig.allowSelfRegistration) {
      throw new ForbiddenError('Self-registration is not enabled for this portal');
    }

    // Check if email already exists as a portal user
    const existingUser = await ExternalUserModel.findOne({
      email: data.email.toLowerCase(),
      organizationId,
    });
    if (existingUser) {
      // Don't reveal if user exists (security best practice)
      return { success: true, message: 'If eligible, you will receive an access code shortly.' };
    }

    // Check if contact with this email exists
    let contact = await ContactModel.findOne({
      organizationId,
      'attributes.email': data.email.toLowerCase(),
    });

    // Create contact if doesn't exist
    if (!contact) {
      contact = await ContactModel.create({
        organizationId,
        contactType: 'Client', // Default type for self-registered users
        status: 'new',
        attributes: {
          email: data.email.toLowerCase(),
          firstName: data.firstName,
          lastName: data.lastName,
          phone: data.phone,
        },
      });

      await auditService.log({
        organizationId,
        actorId: 'self-registration',
        actorType: 'system',
        action: 'contact.self_register',
        entityType: 'contact',
        entityId: contact._id.toString(),
        metadata: { email: data.email },
      });
    }

    // Create portal user
    const { portalConfigService } = await import('./portalConfig.service');

    try {
      await portalConfigService.createPortalUser(
        {
          organizationId,
          contactId: contact._id.toString(),
          email: data.email.toLowerCase(),
          portalRoleId: portalConfig.defaultPortalRoleId?.toString(),
          sendWelcomeEmail: true,
        },
        'self-registration'
      );
    } catch (err: any) {
      // If user already exists, just return success
      if (err.message?.includes('already exists')) {
        return { success: true, message: 'If eligible, you will receive an access code shortly.' };
      }
      throw err;
    }

    await auditService.log({
      organizationId,
      actorId: 'self-registration',
      actorType: 'system',
      action: 'portal.self_register',
      entityType: 'external_user',
      entityId: contact._id.toString(),
      metadata: { email: data.email },
    });

    return { success: true, message: 'If eligible, you will receive an access code shortly.' };
  }

  async refreshToken(
    refreshToken: string
  ): Promise<{ accessToken: string; refreshToken: string }> {
    try {
      const decoded = jwt.verify(refreshToken, config.jwt.refreshSecret) as {
        userId: string;
        type: string;
      };

      if (decoded.type !== 'portal_refresh') {
        throw new UnauthorizedError('Invalid token type');
      }

      const user = await ExternalUserModel.findById(decoded.userId);
      if (!user || user.status !== 'active') {
        throw new UnauthorizedError('User not found or inactive');
      }

      const newAccessToken = jwt.sign(
        {
          userId: user._id.toString(),
          organizationId: user.organizationId.toString(),
          contactId: user.contactId.toString(),
          type: 'portal',
        },
        config.jwt.secret,
        { expiresIn: config.jwt.accessTokenExpiry } as jwt.SignOptions
      );

      const newRefreshToken = jwt.sign(
        {
          userId: user._id.toString(),
          type: 'portal_refresh',
        },
        config.jwt.refreshSecret,
        { expiresIn: config.jwt.refreshTokenExpiry } as jwt.SignOptions
      );

      return { accessToken: newAccessToken, refreshToken: newRefreshToken };
    } catch {
      throw new UnauthorizedError('Invalid refresh token');
    }
  }

  // ============ Profile ============

  async getProfile(userId: string, organizationId: string): Promise<PortalProfile> {
    const user = await ExternalUserModel.findOne({ _id: userId, organizationId });
    if (!user) throw new NotFoundError('User');

    const contact = await ContactModel.findById(user.contactId);
    if (!contact) throw new NotFoundError('Contact');

    const org = await OrganizationModel.findById(organizationId);
    if (!org) throw new NotFoundError('Organization');

    // Get portal config for features
    const portalConfig = await PortalConfigModel.findOne({ organizationId });
    const features: PortalFeatures = portalConfig?.features || {
      documents: true,
      schedule: true,
      messages: true,
      invoices: true,
      assets: false,
      forms: false,
    };

    // Get user capabilities
    const capabilities = await this.getPortalUserCapabilities(user);

    // Fetch branding config by organizationId (more reliable than using brandingConfigId reference)
    let branding;
    const brandingConfig = await BrandingConfigModel.findOne({ organizationId });
    if (brandingConfig) {
      branding = {
        logoUrl: brandingConfig.logoUrl,
        primaryColor: brandingConfig.primaryColor,
        secondaryColor: brandingConfig.secondaryColor,
      };
    }

    return {
      user: {
        _id: user._id.toString(),
        email: user.email,
        contactId: user.contactId.toString(),
        organizationId: user.organizationId.toString(),
        status: user.status,
      },
      contact: {
        _id: contact._id.toString(),
        attributes: {
          firstName: contact.attributes?.firstName,
          lastName: contact.attributes?.lastName,
          email: contact.attributes?.email,
          phone: contact.attributes?.phone,
          company: contact.attributes?.company,
        },
      },
      organization: {
        _id: org._id.toString(),
        name: org.displayName,
        branding: branding ? {
          logoUrl: branding.logoUrl,
          primaryColor: branding.primaryColor,
        } : undefined,
      },
      features,
      capabilities,
    };
  }

  async updateProfile(
    userId: string,
    organizationId: string,
    updates: { firstName?: string; lastName?: string; phone?: string }
  ): Promise<ContactDocument> {
    const user = await ExternalUserModel.findOne({ _id: userId, organizationId });
    if (!user) throw new NotFoundError('User');

    const contact = await ContactModel.findById(user.contactId);
    if (!contact) throw new NotFoundError('Contact');

    // Only allow updating certain fields
    if (updates.firstName !== undefined) contact.attributes.firstName = updates.firstName;
    if (updates.lastName !== undefined) contact.attributes.lastName = updates.lastName;
    if (updates.phone !== undefined) contact.attributes.phone = updates.phone;

    await contact.save();

    await auditService.log({
      organizationId,
      actorId: userId,
      actorType: 'external_user',
      action: 'portal.profile_update',
      entityType: 'contact',
      entityId: contact._id.toString(),
      metadata: { updates },
    });

    return contact;
  }

  async changePassword(
    userId: string,
    organizationId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    const user = await ExternalUserModel.findOne({ _id: userId, organizationId }).select('+passwordHash');
    if (!user) throw new NotFoundError('User');

    if (!user.passwordHash) {
      throw new ValidationError('Password authentication not available for this account');
    }

    const isValidPassword = await bcrypt.compare(currentPassword, user.passwordHash);
    if (!isValidPassword) {
      throw new ValidationError('Current password is incorrect');
    }

    user.passwordHash = await bcrypt.hash(newPassword, 12);
    await user.save();

    await auditService.log({
      organizationId,
      actorId: userId,
      actorType: 'external_user',
      action: 'portal.password_change',
      entityType: 'external_user',
      entityId: userId,
      metadata: {},
    });
  }

  // ============ Documents ============

  async getDocuments(query: PortalDocumentQuery): Promise<DocumentDocument[]> {
    const filter: any = {
      organizationId: query.organizationId,
      contactId: query.contactId,
      visibility: 'portal_visible', // Only portal-visible documents
    };

    if (query.documentTypeId) {
      filter.documentTypeId = query.documentTypeId;
    }

    return DocumentModel.find(filter)
      .populate('documentTypeId', 'name label')
      .sort({ createdAt: -1 })
      .limit(query.limit || 50)
      .exec();
  }

  async getDocumentById(
    documentId: string,
    organizationId: string,
    contactId: string
  ): Promise<DocumentDocument> {
    const doc = await DocumentModel.findOne({
      _id: documentId,
      organizationId,
      contactId,
      visibility: 'portal_visible',
    }).populate('documentTypeId', 'name label');

    if (!doc) throw new NotFoundError('Document');
    return doc;
  }

  async getDocumentDownloadUrl(
    documentId: string,
    organizationId: string,
    contactId: string
  ): Promise<string> {
    const doc = await DocumentModel.findOne({
      _id: documentId,
      organizationId,
      contactId,
      visibility: 'portal_visible',
    });

    if (!doc) throw new NotFoundError('Document');

    // Return the public URL for the document
    return storageService.getPublicUrl(doc.storagePath);
  }

  // ============ Events/Schedule ============

  async getUpcomingEvents(
    organizationId: string,
    contactId: string,
    limit: number = 20
  ): Promise<EventDocument[]> {
    const now = new Date();
    return EventModel.find({
      organizationId,
      'participants.contactId': contactId,
      startAt: { $gte: now },
      status: { $in: ['scheduled', 'confirmed'] },
      portalVisible: { $ne: false }, // Only show portal-visible events
    })
      .populate('eventTypeId', 'name color')
      .populate('locationId', 'name address')
      .sort({ startAt: 1 })
      .limit(limit)
      .exec();
  }

  async getPastEvents(
    organizationId: string,
    contactId: string,
    limit: number = 20
  ): Promise<EventDocument[]> {
    const now = new Date();
    return EventModel.find({
      organizationId,
      'participants.contactId': contactId,
      startAt: { $lt: now },
      portalVisible: { $ne: false }, // Only show portal-visible events
    })
      .populate('eventTypeId', 'name color')
      .populate('locationId', 'name address')
      .sort({ startAt: -1 })
      .limit(limit)
      .exec();
  }

  async getEventById(
    eventId: string,
    organizationId: string,
    contactId: string
  ): Promise<EventDocument> {
    const event = await EventModel.findOne({
      _id: eventId,
      organizationId,
      'participants.contactId': contactId,
    })
      .populate('eventTypeId', 'name color duration')
      .populate('locationId', 'name address');

    if (!event) throw new NotFoundError('Event');
    return event;
  }

  async confirmEvent(
    eventId: string,
    organizationId: string,
    contactId: string,
    userId: string
  ): Promise<EventDocument> {
    const event = await EventModel.findOne({
      _id: eventId,
      organizationId,
      'participants.contactId': contactId,
    });

    if (!event) throw new NotFoundError('Event');

    // Update participant status
    const participant = event.participants.find(
      (p) => p.contactId?.toString() === contactId
    );
    if (participant) {
      participant.status = 'confirmed';
      participant.respondedAt = new Date();
    }

    await event.save();

    await auditService.log({
      organizationId,
      actorId: userId,
      actorType: 'external_user',
      action: 'portal.event_confirm',
      entityType: 'event',
      entityId: eventId,
      metadata: { contactId },
    });

    return event;
  }

  async cancelEventParticipation(
    eventId: string,
    organizationId: string,
    contactId: string,
    userId: string
  ): Promise<EventDocument> {
    const event = await EventModel.findOne({
      _id: eventId,
      organizationId,
      'participants.contactId': contactId,
    });

    if (!event) throw new NotFoundError('Event');

    // Check if cancellation is allowed (e.g., not too close to event)
    const now = new Date();
    const hoursUntilEvent =
      (event.startAt.getTime() - now.getTime()) / (1000 * 60 * 60);

    if (hoursUntilEvent < 24) {
      throw new ValidationError('Cannot cancel within 24 hours of event');
    }

    // Update participant status
    const participant = event.participants.find(
      (p) => p.contactId?.toString() === contactId
    );
    if (participant) {
      participant.status = 'declined';
      participant.respondedAt = new Date();
    }

    await event.save();

    await auditService.log({
      organizationId,
      actorId: userId,
      actorType: 'external_user',
      action: 'portal.event_cancel',
      entityType: 'event',
      entityId: eventId,
      metadata: { contactId },
    });

    return event;
  }

  // ============ Messages ============

  async getMessages(
    organizationId: string,
    contactId: string,
    limit: number = 50
  ): Promise<MessageDocument[]> {
    return MessageModel.find({
      organizationId,
      contactId,
      status: { $nin: ['failed', 'bounced'] },
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .exec();
  }

  async getMessageById(
    messageId: string,
    organizationId: string,
    contactId: string
  ): Promise<MessageDocument> {
    const message = await MessageModel.findOne({
      _id: messageId,
      organizationId,
      contactId,
    });

    if (!message) throw new NotFoundError('Message');

    // Mark as read if not already
    if (!message.readAt) {
      message.readAt = new Date();
      message.status = 'read';
      await message.save();
    }

    return message;
  }

  // ============ Invoices & Payments ============

  async getInvoices(
    organizationId: string,
    contactId: string
  ): Promise<InvoiceDocument[]> {
    return InvoiceModel.find({
      organizationId,
      contactId,
      status: { $ne: 'draft' }, // Don't show drafts
      portalVisible: { $ne: false }, // Only show portal-visible invoices (default true for backwards compat)
    })
      .sort({ createdAt: -1 })
      .exec();
  }

  async getInvoiceById(
    invoiceId: string,
    organizationId: string,
    contactId: string
  ): Promise<InvoiceDocument> {
    const invoice = await InvoiceModel.findOne({
      _id: invoiceId,
      organizationId,
      contactId,
      status: { $ne: 'draft' },
    });

    if (!invoice) throw new NotFoundError('Invoice');

    // Mark as viewed if not already
    if (invoice.status === 'sent' && !invoice.viewedAt) {
      invoice.status = 'viewed';
      invoice.viewedAt = new Date();
      await invoice.save();
    }

    return invoice;
  }

  // Public invoice access - for external invoices or checking if invoice requires login
  async getPublicInvoice(invoiceId: string): Promise<{
    invoice?: InvoiceDocument;
    requiresAuth: boolean;
    isExternal: boolean;
    organizationId?: string;
    contactId?: string;
  }> {
    const invoice = await InvoiceModel.findOne({
      _id: invoiceId,
      status: { $ne: 'draft' },
    }).populate('organizationId', 'displayName legalName');

    if (!invoice) {
      throw new NotFoundError('Invoice');
    }

    // Extract organizationId - handle both populated and non-populated cases
    const orgRef = invoice.organizationId as any;
    const orgId = orgRef?._id?.toString() || orgRef?.toString();

    // Check if this is an external invoice (sent to recipientEmail, not a contact)
    const isExternal = !!invoice.recipientEmail && !invoice.contactId;

    if (isExternal) {
      // External invoice - return full invoice (no auth needed)
      // Mark as viewed
      if (invoice.status === 'sent' && !invoice.viewedAt) {
        invoice.status = 'viewed';
        invoice.viewedAt = new Date();
        await invoice.save();
      }

      return {
        invoice,
        requiresAuth: false,
        isExternal: true,
        organizationId: orgId,
      };
    }

    // Contact invoice - requires portal login
    // Return minimal info so frontend knows to redirect to login
    return {
      requiresAuth: true,
      isExternal: false,
      organizationId: orgId,
      contactId: invoice.contactId?.toString(),
    };
  }

  async getPaymentsForInvoice(
    invoiceId: string,
    organizationId: string,
    contactId: string
  ): Promise<PaymentDocument[]> {
    // First verify invoice belongs to contact
    const invoice = await InvoiceModel.findOne({
      _id: invoiceId,
      organizationId,
      contactId,
    });

    if (!invoice) throw new NotFoundError('Invoice');

    return PaymentModel.find({
      organizationId,
      invoiceId,
    })
      .sort({ createdAt: -1 })
      .exec();
  }

  async recordPortalPayment(
    input: PortalPaymentInput,
    userId: string
  ): Promise<PaymentDocument> {
    // Verify invoice exists and belongs to contact
    const invoice = await InvoiceModel.findOne({
      _id: input.invoiceId,
      organizationId: input.organizationId,
      contactId: input.contactId,
    });

    if (!invoice) throw new NotFoundError('Invoice');

    if (['draft', 'cancelled', 'refunded', 'paid'].includes(invoice.status)) {
      throw new ValidationError(`Cannot pay invoice with status: ${invoice.status}`);
    }

    if (input.amount <= 0) {
      throw new ValidationError('Payment amount must be positive');
    }

    if (input.amount > invoice.amountDue) {
      throw new ValidationError('Payment amount exceeds amount due');
    }

    const payment = await PaymentModel.create({
      organizationId: input.organizationId,
      invoiceId: input.invoiceId,
      contactId: input.contactId,
      amount: input.amount,
      currency: invoice.currency,
      method: input.method,
      status: 'succeeded',
      stripePaymentIntentId: input.stripePaymentIntentId,
      stripeChargeId: input.stripeChargeId,
      cardBrand: input.cardBrand,
      cardLast4: input.cardLast4,
      processedAt: new Date(),
      isPortalPayment: true,
    });

    // Update invoice
    invoice.amountPaid += input.amount;
    invoice.amountDue = invoice.total - invoice.amountPaid;

    if (invoice.amountDue === 0) {
      invoice.status = 'paid';
      invoice.paidAt = new Date();
    } else if (invoice.amountPaid > 0) {
      invoice.status = 'partial';
    }

    await invoice.save();

    await auditService.log({
      organizationId: input.organizationId,
      actorId: userId,
      actorType: 'external_user',
      action: 'portal.payment',
      entityType: 'payment',
      entityId: payment._id.toString(),
      metadata: {
        invoiceId: input.invoiceId,
        amount: input.amount,
        method: input.method,
      },
    });

    return payment;
  }

  // ============ Assets ============

  async getAssignedAssets(
    organizationId: string,
    contactId: string
  ): Promise<AssetDocument[]> {
    return AssetModel.find({
      organizationId,
      assignedToContactId: contactId,
      isActive: true,
    })
      .populate('assetTypeId', 'name singularLabel')
      .populate('locationId', 'name')
      .sort({ name: 1 })
      .exec();
  }
}

export const portalService = new PortalService();
