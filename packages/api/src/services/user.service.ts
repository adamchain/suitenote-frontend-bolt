import { UserModel, UserDocument } from '../models/schemas/user.schema';
import { RoleModel } from '../models/schemas/role.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { UsageCountersModel } from '../models/schemas/usageCounters.schema';
import { NotFoundError, ConflictError, ValidationError, LimitExceededError, BadRequestError, UnauthorizedError } from '../utils/errors';
import { auditService } from './audit.service';
import { emailService } from './email.service';
import { emailTemplate } from '../utils/emailTemplate';
import { smsService } from './sms.service';
import { config } from '../config';
import { AUDIT_ACTIONS, getPlanLimits } from '@standard/shared';
import type { UserStatus, PaginationParams, PlanId, SidebarConfig } from '@standard/shared';

interface CreateUserInput {
  organizationId: string;
  email: string;
  phone: string;
  password?: string;
  firstName: string;
  lastName: string;
  roleId: string;
  locationIds?: string[];
  sidebarConfig?: SidebarConfig;
}

interface UpdateUserInput {
  email?: string;
  phone?: string;
  firstName?: string;
  lastName?: string;
  roleId?: string;
  locationIds?: string[];
  status?: UserStatus;
}

interface UpdateProfileInput {
  firstName?: string;
  lastName?: string;
  phone?: string;
}

interface UserQuery extends PaginationParams {
  organizationId: string;
  status?: UserStatus;
  roleId?: string;
  locationId?: string;
  search?: string;
}

class UserService {
  // Create user
  async create(input: CreateUserInput, actorId: string): Promise<UserDocument> {
    // Get organization to check plan-specific limits
    const org = await OrganizationModel.findById(input.organizationId).select('subscription').lean();
    const planId = org?.subscription?.planId as PlanId | undefined;
    const planLimits = getPlanLimits(planId);

    // Check usage limits based on plan
    const counters = await UsageCountersModel.findOne({ organizationId: input.organizationId });
    if (counters && counters.activeUsers >= planLimits.maxUsers) {
      if (planId === 'launch') {
        throw new LimitExceededError('Launch plan is limited to 2 users. Please upgrade to Business to add more users.');
      }
      throw new LimitExceededError('Maximum internal users reached for your plan');
    }

    // Check if email already exists in this org
    const existingEmail = await UserModel.findOne({
      organizationId: input.organizationId,
      email: input.email.toLowerCase(),
    });
    if (existingEmail) {
      throw new ConflictError('User with this email already exists in this organization');
    }

    // Check if phone number is already in use in THIS organization
    // (users can have same phone across different orgs - that's how multi-org works)
    const existingPhone = await UserModel.findOne({
      organizationId: input.organizationId,
      phone: input.phone
    });
    if (existingPhone) {
      throw new ConflictError('This phone number is already associated with another user in this organization');
    }

    // Verify role exists and belongs to this org
    const role = await RoleModel.findOne({
      _id: input.roleId,
      organizationId: input.organizationId,
      isPortalRole: false,
    });
    if (!role) {
      throw new ValidationError('Invalid role');
    }

    const user = await UserModel.create({
      organizationId: input.organizationId,
      email: input.email.toLowerCase(),
      phone: input.phone,
      passwordHash: input.password, // Optional - user can login with phone OTP
      firstName: input.firstName,
      lastName: input.lastName,
      roleId: input.roleId,
      locationIds: input.locationIds || [],
      status: 'active',
      // Pre-configure sidebar if provided
      sidebarConfig: input.sidebarConfig ? {
        moduleVisibility: new Map(Object.entries(input.sidebarConfig.moduleVisibility || {})),
        navOrder: new Map(Object.entries(input.sidebarConfig.navOrder || {})),
        customSections: input.sidebarConfig.customSections || [],
        collapsedSections: new Map(Object.entries(input.sidebarConfig.collapsedSections || {})),
      } : undefined,
    });

    // Update usage counters
    await UsageCountersModel.updateOne(
      { organizationId: input.organizationId },
      { $inc: { activeUsers: 1 } }
    );

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: AUDIT_ACTIONS.USER_CREATE,
      entityType: 'user',
      entityId: user._id.toString(),
      metadata: { email: input.email },
    });

    // Send welcome email
    const organization = await OrganizationModel.findById(input.organizationId);
    await this.sendWelcomeEmail(user, organization?.displayName || 'the organization', role.name);

    return user;
  }

  // Send welcome email to newly created user
  private async sendWelcomeEmail(user: UserDocument, organizationName: string, roleName: string): Promise<void> {
    const loginUrl = `${config.webUrl}/login`;

    const subject = `Welcome to ${organizationName}`;

    const content = `
      ${emailTemplate.greeting(user.firstName)}
      ${emailTemplate.paragraph(`You've been added as a <strong>${roleName}</strong> to ${organizationName}. You can now sign in and start using the platform.`)}
      ${emailTemplate.infoBox(`To sign in, use your phone number <strong>${user.phone}</strong> and we'll send you a verification code.`, 'info')}
      ${emailTemplate.paragraph('If you have any questions, please contact your administrator.')}
    `;

    const htmlBody = emailTemplate.wrap({
      content,
      title: `Welcome to ${organizationName}!`,
      ctaButton: {
        text: 'Sign In Now',
        url: loginUrl,
      },
      organizationName,
      footerText: 'If you didn\'t expect this email, you can safely ignore it.',
    });

    try {
      await emailService.sendEmail({
        to: user.email,
        subject,
        htmlBody,
      });
      console.log(`[UserService] Welcome email sent to ${user.email}`);
    } catch (error) {
      console.error(`[UserService] Failed to send welcome email to ${user.email}:`, error);
      // Don't throw - user is still created, email just failed
    }
  }

  // Get user by ID
  async getById(id: string, organizationId: string): Promise<UserDocument> {
    const user = await UserModel.findOne({ _id: id, organizationId });
    if (!user) {
      throw new NotFoundError('User');
    }
    return user;
  }

  // Query users
  async query(query: UserQuery): Promise<{ users: UserDocument[]; total: number }> {
    const {
      organizationId,
      status,
      roleId,
      locationId,
      search,
      page = 1,
      limit = 20,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };

    if (status) {
      filter.status = status;
    }

    if (roleId) {
      filter.roleId = roleId;
    }

    if (locationId) {
      filter.locationIds = locationId;
    }

    if (search) {
      filter.$or = [
        { firstName: { $regex: search, $options: 'i' } },
        { lastName: { $regex: search, $options: 'i' } },
        { email: { $regex: search, $options: 'i' } },
      ];
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [users, total] = await Promise.all([
      UserModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('roleId', 'name')
        .exec(),
      UserModel.countDocuments(filter),
    ]);

    return { users, total };
  }

  // Update user
  async update(
    id: string,
    organizationId: string,
    input: UpdateUserInput,
    actorId: string
  ): Promise<UserDocument> {
    const user = await UserModel.findOne({ _id: id, organizationId });
    if (!user) {
      throw new NotFoundError('User');
    }

    // If changing email, check for conflicts
    if (input.email && input.email.toLowerCase() !== user.email) {
      const existing = await UserModel.findOne({
        organizationId,
        email: input.email.toLowerCase(),
        _id: { $ne: id },
      });
      if (existing) {
        throw new ConflictError('User with this email already exists');
      }
      user.email = input.email.toLowerCase();
    }

    if (input.firstName !== undefined) {
      user.firstName = input.firstName;
    }

    if (input.lastName !== undefined) {
      user.lastName = input.lastName;
    }

    if (input.phone !== undefined) {
      user.phone = input.phone;
    }

    if (input.roleId !== undefined) {
      const role = await RoleModel.findOne({
        _id: input.roleId,
        organizationId,
        isPortalRole: false,
      });
      if (!role) {
        throw new ValidationError('Invalid role');
      }
      user.roleId = input.roleId as any;

      await auditService.log({
        organizationId,
        actorId,
        actorType: 'user',
        action: AUDIT_ACTIONS.USER_ROLE_CHANGE,
        entityType: 'user',
        entityId: id,
        metadata: { newRoleId: input.roleId },
      });
    }

    if (input.locationIds !== undefined) {
      user.locationIds = input.locationIds as any;
    }

    if (input.status !== undefined) {
      const wasActive = user.status === 'active';
      const willBeActive = input.status === 'active';
      user.status = input.status;

      // Update usage counters if status changed
      if (wasActive !== willBeActive) {
        await UsageCountersModel.updateOne(
          { organizationId },
          { $inc: { activeUsers: willBeActive ? 1 : -1 } }
        );
      }
    }

    await user.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: AUDIT_ACTIONS.USER_UPDATE,
      entityType: 'user',
      entityId: id,
      metadata: { changes: input },
    });

    return user;
  }

  // Delete user (soft delete by setting status to inactive)
  async delete(id: string, organizationId: string, actorId: string): Promise<void> {
    const user = await UserModel.findOne({ _id: id, organizationId });
    if (!user) {
      throw new NotFoundError('User');
    }

    // Don't allow deleting self
    if (user._id.toString() === actorId) {
      throw new ValidationError('Cannot delete your own account');
    }

    // Only allow deleting inactive users (safety check)
    if (user.status === 'active') {
      throw new ValidationError('Cannot delete active users. Deactivate them first.');
    }

    // Permanently delete the user
    await UserModel.deleteOne({ _id: id, organizationId });

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: AUDIT_ACTIONS.USER_DELETE,
      entityType: 'user',
      entityId: id,
      metadata: { email: user.email, permanentDelete: true },
    });
  }

  // Delete own account (self-deletion with password verification)
  async deleteSelf(userId: string, organizationId: string, password: string): Promise<void> {
    const user = await UserModel.findOne({ _id: userId, organizationId }).select('+passwordHash');
    if (!user) {
      throw new NotFoundError('User');
    }

    // Verify password before deletion
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new ValidationError('Incorrect password');
    }

    const wasActive = user.status === 'active';
    user.status = 'inactive';
    await user.save();

    if (wasActive) {
      await UsageCountersModel.updateOne(
        { organizationId },
        { $inc: { activeUsers: -1 } }
      );
    }

    await auditService.log({
      organizationId,
      actorId: userId,
      actorType: 'user',
      action: 'user.self_delete',
      entityType: 'user',
      entityId: userId,
    });
  }

  // Request OTP for account deletion
  async requestDeleteOtp(userId: string): Promise<{ message: string; expiresIn: number }> {
    const user = await UserModel.findById(userId);
    if (!user) {
      throw new NotFoundError('User');
    }

    if (!user.phone) {
      throw new BadRequestError('No phone number associated with this account');
    }

    // Send OTP via Twilio Verify
    const sent = await smsService.sendVerifyOtp(user.phone);
    if (!sent) {
      throw new BadRequestError('Failed to send verification code');
    }

    return { message: 'Verification code sent to your phone number', expiresIn: 300 };
  }

  // Delete own account with OTP verification
  async deleteSelfWithOtp(userId: string, organizationId: string, otp: string): Promise<void> {
    const user = await UserModel.findOne({ _id: userId, organizationId });
    if (!user) {
      throw new NotFoundError('User');
    }

    if (!user.phone) {
      throw new BadRequestError('No phone number associated with this account');
    }

    // Verify OTP
    const isValid = await smsService.checkVerifyOtp(user.phone, otp);
    if (!isValid) {
      throw new UnauthorizedError('Invalid or expired verification code');
    }

    const wasActive = user.status === 'active';
    user.status = 'inactive';
    await user.save();

    if (wasActive) {
      await UsageCountersModel.updateOne(
        { organizationId },
        { $inc: { activeUsers: -1 } }
      );
    }

    await auditService.log({
      organizationId,
      actorId: userId,
      actorType: 'user',
      action: 'user.self_delete',
      entityType: 'user',
      entityId: userId,
    });
  }

  // Update own profile (self-service)
  async updateProfile(
    userId: string,
    organizationId: string,
    input: UpdateProfileInput
  ): Promise<UserDocument> {
    const user = await UserModel.findOne({ _id: userId, organizationId });
    if (!user) {
      throw new NotFoundError('User');
    }

    if (input.firstName !== undefined) {
      user.firstName = input.firstName;
    }

    if (input.lastName !== undefined) {
      user.lastName = input.lastName;
    }

    if (input.phone !== undefined) {
      user.phone = input.phone;
    }

    await user.save();

    await auditService.log({
      organizationId,
      actorId: userId,
      actorType: 'user',
      action: AUDIT_ACTIONS.USER_UPDATE,
      entityType: 'user',
      entityId: userId,
      metadata: { changes: input, selfUpdate: true },
    });

    return user;
  }

  // Change password
  async changePassword(
    id: string,
    organizationId: string,
    currentPassword: string,
    newPassword: string
  ): Promise<void> {
    const user = await UserModel.findOne({ _id: id, organizationId }).select('+passwordHash');
    if (!user) {
      throw new NotFoundError('User');
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      throw new ValidationError('Current password is incorrect');
    }

    user.passwordHash = newPassword;
    await user.save();

    await auditService.log({
      organizationId,
      actorId: id,
      actorType: 'user',
      action: AUDIT_ACTIONS.PASSWORD_CHANGE,
      entityType: 'user',
      entityId: id,
    });
  }

  // Get sidebar config for a user
  async getSidebarConfig(userId: string, organizationId: string): Promise<SidebarConfig> {
    const user = await UserModel.findOne({ _id: userId, organizationId });
    if (!user) {
      throw new NotFoundError('User');
    }

    // Return default empty config if none exists
    const config = user.sidebarConfig;
    if (!config) {
      return {
        moduleVisibility: {},
        navOrder: {},
        customSections: [],
        collapsedSections: {},
        dock: { enabled: false, items: [], size: 'medium', autoHide: false },
        itemPlacement: {},
      };
    }

    // Convert Mongoose Maps to plain objects
    return {
      moduleVisibility: config.moduleVisibility instanceof Map
        ? Object.fromEntries(config.moduleVisibility)
        : ((config.moduleVisibility as any) || {}),
      navOrder: config.navOrder instanceof Map
        ? Object.fromEntries(config.navOrder)
        : ((config.navOrder as any) || {}),
      customSections: config.customSections || [],
      collapsedSections: config.collapsedSections instanceof Map
        ? Object.fromEntries(config.collapsedSections)
        : ((config.collapsedSections as any) || {}),
      dock: (config as any).dock || { enabled: false, items: [], size: 'medium', autoHide: false },
      itemPlacement: (config as any).itemPlacement instanceof Map
        ? Object.fromEntries((config as any).itemPlacement)
        : ((config as any).itemPlacement || {}),
    };
  }

  // Update sidebar config for a user (partial update)
  // Uses findOneAndUpdate to avoid version conflicts from rapid concurrent updates
  async updateSidebarConfig(
    userId: string,
    organizationId: string,
    input: Partial<SidebarConfig>
  ): Promise<SidebarConfig> {
    // Build update object for atomic operation
    const updateFields: Record<string, any> = {};

    if (input.moduleVisibility !== undefined) {
      updateFields['sidebarConfig.moduleVisibility'] = input.moduleVisibility;
    }
    if (input.navOrder !== undefined) {
      updateFields['sidebarConfig.navOrder'] = input.navOrder;
    }
    if (input.customSections !== undefined) {
      updateFields['sidebarConfig.customSections'] = input.customSections;
    }
    if (input.collapsedSections !== undefined) {
      updateFields['sidebarConfig.collapsedSections'] = input.collapsedSections;
    }
    if (input.dock !== undefined) {
      updateFields['sidebarConfig.dock'] = input.dock;
    }
    if (input.itemPlacement !== undefined) {
      updateFields['sidebarConfig.itemPlacement'] = input.itemPlacement;
    }

    // Use findOneAndUpdate for atomic update - avoids version conflicts
    const user = await UserModel.findOneAndUpdate(
      { _id: userId, organizationId },
      { $set: updateFields },
      { new: true }
    );

    if (!user) {
      throw new NotFoundError('User');
    }

    return this.getSidebarConfig(userId, organizationId);
  }

  // Reset sidebar config to defaults
  async resetSidebarConfig(userId: string, organizationId: string): Promise<SidebarConfig> {
    const user = await UserModel.findOne({ _id: userId, organizationId });
    if (!user) {
      throw new NotFoundError('User');
    }

    // Reset to empty defaults (all modules visible, default order, dock disabled)
    user.sidebarConfig = {
      moduleVisibility: new Map(),
      navOrder: new Map(),
      customSections: [],
      collapsedSections: new Map(),
      dock: { enabled: false, items: [], size: 'medium', autoHide: false },
      itemPlacement: new Map(),
    } as any;

    await user.save();

    return this.getSidebarConfig(userId, organizationId);
  }
}

export const userService = new UserService();
