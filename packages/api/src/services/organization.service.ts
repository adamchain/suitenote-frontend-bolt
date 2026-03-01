import { OrganizationModel, OrganizationDocument } from '../models/schemas/organization.schema';
import { BrandingConfigModel } from '../models/schemas/brandingConfig.schema';
import { UsageCountersModel } from '../models/schemas/usageCounters.schema';
import { RoleModel } from '../models/schemas/role.schema';
import { UserModel } from '../models/schemas/user.schema';
import { ContactModel } from '../models/schemas/contact.schema';
import { FileModel } from '../models/schemas/file.schema';
import { TaskModel } from '../models/schemas/task.schema';
import { InvoiceModel } from '../models/schemas/invoice.schema';
import { EventModel } from '../models/schemas/event.schema';
import { MessageModel } from '../models/schemas/message.schema';
import { SessionModel } from '../models/schemas/session.schema';
import { AuditLogModel } from '../models/schemas/auditLog.schema';
import { IntegrationConfigModel } from '../models/schemas/integrationConfig.schema';
import { ModuleConfigModel } from '../models/schemas/moduleConfig.schema';
import { OrganizationModuleModel } from '../models/schemas/organizationModule.schema';
import { NotFoundError, ConflictError } from '../utils/errors';
import { auditService } from './audit.service';
import { AUDIT_ACTIONS, DEFAULT_ROLES } from '@standard/shared';
import type { IndustryType, OrganizationSettings, Capability } from '@standard/shared';
import { tenantProvisioningService } from '../provisioning/tenantProvisioning.service';

interface CreateOrganizationInput {
  legalName: string;
  displayName: string;
  industry: IndustryType;
  businessDescription?: string;
  settings?: Partial<OrganizationSettings>;
  adminEmail: string;
  adminPassword: string;
  adminFirstName: string;
  adminLastName: string;
}

interface DemoModuleConfig {
  moduleId: string;
  singularLabel: string;
  pluralLabel: string;
}

interface DemoContactType {
  name: string;
  label: string;
  states: string[];
}

interface DemoPipelineStage {
  name: string;
  description: string;
}

interface DemoConfig {
  modules?: DemoModuleConfig[];
  contactTypes?: DemoContactType[];
  pipelineStages?: DemoPipelineStage[];
}

interface CreateOrganizationForUserInput {
  legalName: string;
  displayName: string;
  industry: IndustryType;
  businessDescription?: string;
  settings?: Partial<OrganizationSettings>;
  demoConfig?: DemoConfig;
}

interface UpdateOrganizationInput {
  legalName?: string;
  displayName?: string;
  industry?: IndustryType;
  settings?: Partial<OrganizationSettings>;
}

class OrganizationService {
  // Create organization with default setup
  async create(input: CreateOrganizationInput): Promise<{ organization: OrganizationDocument; adminUser: any }> {
    // Create organization
    const organization = await OrganizationModel.create({
      legalName: input.legalName,
      displayName: input.displayName,
      industry: input.industry,
      settings: {
        timezone: input.settings?.timezone || 'America/New_York',
        currency: input.settings?.currency || 'USD',
        dateFormat: input.settings?.dateFormat || 'MM/DD/YYYY',
        fiscalYearStart: input.settings?.fiscalYearStart || 1,
        defaults: input.settings?.defaults || {},
      },
      status: 'active',
    });

    // Create default branding config
    await BrandingConfigModel.create({
      organizationId: organization._id,
      primaryColor: '#0078d4',
      secondaryColor: '#64748b',
      emailSenderName: input.displayName,
      emailReplyTo: input.adminEmail,
    });

    // Create usage counters
    const now = new Date();
    await UsageCountersModel.create({
      organizationId: organization._id,
      emailsSentThisMonth: 0,
      smsSentThisMonth: 0,
      storageUsedBytes: 0,
      activeUsers: 0,
      contactCount: 0,
      workflowTemplateCount: 0,
      monthResetDate: new Date(now.getFullYear(), now.getMonth() + 1, 1),
    });

    // Create default roles
    const adminRole = await RoleModel.create({
      organizationId: organization._id,
      name: DEFAULT_ROLES.OWNER_ADMIN.name,
      description: 'Full access to all features',
      capabilities: [...DEFAULT_ROLES.OWNER_ADMIN.capabilities] as Capability[],
      isSystem: true,
      isPortalRole: false,
    });

    await RoleModel.create({
      organizationId: organization._id,
      name: DEFAULT_ROLES.MANAGER.name,
      description: 'Operational access with limited admin capabilities',
      capabilities: [...DEFAULT_ROLES.MANAGER.capabilities] as Capability[],
      isSystem: true,
      isPortalRole: false,
    });

    await RoleModel.create({
      organizationId: organization._id,
      name: DEFAULT_ROLES.STAFF.name,
      description: 'Day-to-day task and schedule access',
      capabilities: [...DEFAULT_ROLES.STAFF.capabilities] as Capability[],
      isSystem: true,
      isPortalRole: false,
    });

    await RoleModel.create({
      organizationId: organization._id,
      name: DEFAULT_ROLES.CONTRACTOR.name,
      description: 'Limited access for external contractors',
      capabilities: [...DEFAULT_ROLES.CONTRACTOR.capabilities] as Capability[],
      isSystem: true,
      isPortalRole: false,
    });

    await RoleModel.create({
      organizationId: organization._id,
      name: DEFAULT_ROLES.PORTAL_USER.name,
      description: 'Access for portal users (clients, tenants, etc.)',
      capabilities: [...DEFAULT_ROLES.PORTAL_USER.capabilities] as Capability[],
      isSystem: true,
      isPortalRole: true,
    });

    // Create admin user
    const adminUser = await UserModel.create({
      organizationId: organization._id,
      email: input.adminEmail,
      passwordHash: input.adminPassword, // Will be hashed by the schema pre-save hook
      firstName: input.adminFirstName,
      lastName: input.adminLastName,
      roleId: adminRole._id,
      locationIds: [],
      status: 'active',
    });

    // Update usage counters
    await UsageCountersModel.updateOne(
      { organizationId: organization._id },
      { $inc: { activeUsers: 1 } }
    );

    // Audit log
    await auditService.log({
      organizationId: organization._id.toString(),
      actorId: adminUser._id.toString(),
      actorType: 'user',
      action: 'organization.create',
      entityType: 'organization',
      entityId: organization._id.toString(),
      metadata: { industry: input.industry },
    });

    // Start module provisioning in background with AI analysis
    tenantProvisioningService.startProvisioning(organization._id, {
      industry: input.industry,
      businessDescription: input.businessDescription,
    }).catch(err => {
      console.error('Module provisioning failed:', err);
    });

    return { organization, adminUser };
  }

  /**
   * Create a new organization for an existing authenticated user
   * This adds the user to the new org as an admin (creates a new user record)
   */
  async createForExistingUser(
    input: CreateOrganizationForUserInput,
    existingUser: { id: string; phone: string; email?: string; firstName: string; lastName: string }
  ): Promise<{ organization: OrganizationDocument; newUserRecord: any }> {
    // Create organization
    const organization = await OrganizationModel.create({
      legalName: input.legalName,
      displayName: input.displayName,
      industry: input.industry,
      settings: {
        timezone: input.settings?.timezone || 'America/New_York',
        currency: input.settings?.currency || 'USD',
        dateFormat: input.settings?.dateFormat || 'MM/DD/YYYY',
        fiscalYearStart: input.settings?.fiscalYearStart || 1,
        defaults: input.settings?.defaults || {},
      },
      status: 'active',
    });

    // Create default branding config
    await BrandingConfigModel.create({
      organizationId: organization._id,
      primaryColor: '#0078d4',
      secondaryColor: '#64748b',
      emailSenderName: input.displayName,
      emailReplyTo: existingUser.email || '',
    });

    // Create usage counters
    const now = new Date();
    await UsageCountersModel.create({
      organizationId: organization._id,
      emailsSentThisMonth: 0,
      smsSentThisMonth: 0,
      storageUsedBytes: 0,
      activeUsers: 0,
      contactCount: 0,
      workflowTemplateCount: 0,
      monthResetDate: new Date(now.getFullYear(), now.getMonth() + 1, 1),
    });

    // Create default roles
    const adminRole = await RoleModel.create({
      organizationId: organization._id,
      name: DEFAULT_ROLES.OWNER_ADMIN.name,
      description: 'Full access to all features',
      capabilities: [...DEFAULT_ROLES.OWNER_ADMIN.capabilities] as Capability[],
      isSystem: true,
      isPortalRole: false,
    });

    await RoleModel.create({
      organizationId: organization._id,
      name: DEFAULT_ROLES.MANAGER.name,
      description: 'Operational access with limited admin capabilities',
      capabilities: [...DEFAULT_ROLES.MANAGER.capabilities] as Capability[],
      isSystem: true,
      isPortalRole: false,
    });

    await RoleModel.create({
      organizationId: organization._id,
      name: DEFAULT_ROLES.STAFF.name,
      description: 'Day-to-day task and schedule access',
      capabilities: [...DEFAULT_ROLES.STAFF.capabilities] as Capability[],
      isSystem: true,
      isPortalRole: false,
    });

    await RoleModel.create({
      organizationId: organization._id,
      name: DEFAULT_ROLES.CONTRACTOR.name,
      description: 'Limited access for external contractors',
      capabilities: [...DEFAULT_ROLES.CONTRACTOR.capabilities] as Capability[],
      isSystem: true,
      isPortalRole: false,
    });

    await RoleModel.create({
      organizationId: organization._id,
      name: DEFAULT_ROLES.PORTAL_USER.name,
      description: 'Access for portal users (clients, tenants, etc.)',
      capabilities: [...DEFAULT_ROLES.PORTAL_USER.capabilities] as Capability[],
      isSystem: true,
      isPortalRole: true,
    });

    // Create a new user record for this user in the new organization
    // (users can have multiple records, one per organization)
    const newUserRecord = await UserModel.create({
      organizationId: organization._id,
      phone: existingUser.phone,
      email: existingUser.email,
      firstName: existingUser.firstName,
      lastName: existingUser.lastName,
      roleId: adminRole._id,
      locationIds: [],
      status: 'active',
    });

    // Update usage counters
    await UsageCountersModel.updateOne(
      { organizationId: organization._id },
      { $inc: { activeUsers: 1 } }
    );

    // Audit log
    await auditService.log({
      organizationId: organization._id.toString(),
      actorId: newUserRecord._id.toString(),
      actorType: 'user',
      action: 'organization.create',
      entityType: 'organization',
      entityId: organization._id.toString(),
      metadata: { industry: input.industry, createdByExistingUser: true },
    });

    // Start module provisioning in background with AI analysis
    // If demoConfig is provided, convert it to the format expected by the provisioning service
    const provisioningConfig: any = {
      industry: input.industry,
      businessDescription: input.businessDescription,
    };

    // If we have demo config with modules, create a pre-analyzed result
    if (input.demoConfig?.modules && input.demoConfig.modules.length > 0) {
      const moduleRecommendations = input.demoConfig.modules.map(m => ({
        moduleKey: m.moduleId,
        moduleName: m.pluralLabel,
        enabled: true,
        reason: 'Configured during setup',
        config: {
          singularLabel: m.singularLabel,
          pluralLabel: m.pluralLabel,
        },
      }));

      provisioningConfig.analysisResult = {
        industry: input.industry || 'other',
        modules: moduleRecommendations,
        contactTypes: input.demoConfig.contactTypes || [],
        pipelineStages: input.demoConfig.pipelineStages || [],
        summary: 'Custom configuration from demo setup',
      };
    }

    tenantProvisioningService.startProvisioning(organization._id, provisioningConfig).catch(err => {
      console.error('Module provisioning failed:', err);
    });

    return { organization, newUserRecord };
  }

  // Get organization by ID
  async getById(id: string): Promise<OrganizationDocument> {
    const organization = await OrganizationModel.findById(id);
    if (!organization) {
      throw new NotFoundError('Organization');
    }
    return organization;
  }

  // Update organization
  async update(
    id: string,
    input: UpdateOrganizationInput,
    actorId: string
  ): Promise<OrganizationDocument> {
    const organization = await OrganizationModel.findById(id);
    if (!organization) {
      throw new NotFoundError('Organization');
    }

    if (input.legalName !== undefined) {
      organization.legalName = input.legalName;
    }
    if (input.displayName !== undefined) {
      organization.displayName = input.displayName;
    }
    if (input.industry !== undefined) {
      organization.industry = input.industry;
    }
    if (input.settings !== undefined) {
      organization.settings = {
        ...organization.settings,
        ...input.settings,
      };
    }

    await organization.save();

    await auditService.log({
      organizationId: id,
      actorId,
      actorType: 'user',
      action: AUDIT_ACTIONS.ORG_UPDATE,
      entityType: 'organization',
      entityId: id,
      metadata: { changes: input },
    });

    return organization;
  }

  // Get branding config (returns null if not found)
  async getBrandingConfig(organizationId: string): Promise<any | null> {
    const config = await BrandingConfigModel.findOne({ organizationId });
    return config;
  }

  // Get or create branding config with defaults
  async getOrCreateBrandingConfig(organizationId: string): Promise<any> {
    let config = await BrandingConfigModel.findOne({ organizationId });
    if (!config) {
      // Get organization to use for default email settings
      const org = await OrganizationModel.findById(organizationId);
      config = await BrandingConfigModel.create({
        organizationId,
        primaryColor: '#0ea5e9',
        secondaryColor: '#64748b',
        emailSenderName: org?.displayName || org?.legalName || 'Team',
        emailReplyTo: 'noreply@suitenote.com',
      });
    }
    return config;
  }

  // Update branding config (creates if not exists)
  async updateBrandingConfig(
    organizationId: string,
    input: Partial<{
      logoUrl: string;
      primaryColor: string;
      secondaryColor: string;
      portalDomain: string;
      emailSenderName: string;
      emailReplyTo: string;
    }>,
    actorId: string
  ): Promise<any> {
    // Get organization to use for default email settings if creating
    const org = await OrganizationModel.findById(organizationId);

    const config = await BrandingConfigModel.findOneAndUpdate(
      { organizationId },
      {
        $set: input,
        $setOnInsert: {
          organizationId,
          primaryColor: input.primaryColor || '#0ea5e9',
          secondaryColor: input.secondaryColor || '#64748b',
          emailSenderName: input.emailSenderName || org?.displayName || org?.legalName || 'Team',
          emailReplyTo: input.emailReplyTo || 'noreply@suitenote.com',
        },
      },
      { new: true, upsert: true }
    );

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'organization.branding_update',
      entityType: 'branding_config',
      entityId: config._id.toString(),
      metadata: { changes: input },
    });

    return config;
  }

  // Get usage counters
  async getUsageCounters(organizationId: string): Promise<any> {
    const counters = await UsageCountersModel.findOne({ organizationId });
    if (!counters) {
      throw new NotFoundError('Usage counters');
    }
    return counters;
  }

  // Delete organization and all associated data
  async deleteOrganization(organizationId: string, actorId: string): Promise<void> {
    const organization = await OrganizationModel.findById(organizationId);
    if (!organization) {
      throw new NotFoundError('Organization');
    }

    // Delete all data associated with the organization
    await Promise.all([
      // Core data
      ContactModel.deleteMany({ organizationId }),
      FileModel.deleteMany({ organizationId }),
      TaskModel.deleteMany({ organizationId }),
      InvoiceModel.deleteMany({ organizationId }),
      EventModel.deleteMany({ organizationId }),
      MessageModel.deleteMany({ organizationId }),

      // Users and auth
      UserModel.deleteMany({ organizationId }),
      SessionModel.deleteMany({ organizationId }),
      RoleModel.deleteMany({ organizationId }),

      // Configuration
      BrandingConfigModel.deleteMany({ organizationId }),
      UsageCountersModel.deleteMany({ organizationId }),
      IntegrationConfigModel.deleteMany({ organizationId }),
      ModuleConfigModel.deleteMany({ organizationId }),
      OrganizationModuleModel.deleteMany({ organizationId }),

      // Audit logs (optional - could keep for compliance)
      AuditLogModel.deleteMany({ organizationId }),
    ]);

    // Finally delete the organization itself
    await OrganizationModel.findByIdAndDelete(organizationId);

    console.log(`[OrganizationService] Deleted organization ${organizationId} and all associated data`);
  }
}

export const organizationService = new OrganizationService();
