import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import { v4 as uuidv4 } from 'uuid';
import { config } from '../config';
import { UserModel, UserDocument } from '../models/schemas/user.schema';
import { ExternalUserModel, ExternalUserDocument } from '../models/schemas/externalUser.schema';
import { SessionModel } from '../models/schemas/session.schema';
import { RoleModel } from '../models/schemas/role.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { BrandingConfigModel } from '../models/schemas/brandingConfig.schema';
import { InvitationModel } from '../models/schemas/invitation.schema';
import { TeamModel } from '../models/schemas/team.schema';
import { UnauthorizedError, NotFoundError, ForbiddenError, BadRequestError } from '../utils/errors';
import { auditService } from './audit.service';
import { smsService } from './sms.service';
import { AUDIT_ACTIONS } from '@standard/shared';
import type { AuthTokens, JWTPayload, Capability } from '@standard/shared';

export interface LoginResult {
  user: UserDocument | ExternalUserDocument;
  organization: any;
  tokens: AuthTokens;
  capabilities: Capability[];
}

class AuthService {
  // Login for internal users
  async loginUser(email: string, password: string, ipAddress?: string): Promise<LoginResult> {
    // Find user with password - sort by createdAt desc to get the most recent if duplicates exist
    const user = await UserModel.findOne({ email: email.toLowerCase() })
      .select('+passwordHash')
      .sort({ createdAt: -1 })
      .exec();

    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    if (user.status !== 'active') {
      throw new ForbiddenError('Account is not active');
    }

    // Verify password
    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email or password');
    }

    // Get organization
    const organization = await OrganizationModel.findById(user.organizationId);
    if (!organization || organization.status !== 'active') {
      throw new ForbiddenError('Organization is not active');
    }

    // Get role and capabilities
    const role = await RoleModel.findById(user.roleId);
    if (!role) {
      throw new NotFoundError('Role');
    }

    // Generate tokens
    const tokens = await this.generateTokens(user._id.toString(), 'user', user.organizationId.toString(), role._id.toString(), role.capabilities);

    // Create session
    await this.createSession(user._id.toString(), 'user', user.organizationId.toString(), tokens.refreshToken, ipAddress);

    // Update last login
    user.lastLoginAt = new Date();
    await user.save();

    // Auto-accept any pending invitations for this user
    try {
      const acceptedCount = await this.autoAcceptPendingInvitations(user);
      if (acceptedCount > 0) {
        console.log(`[Auth] Auto-accepted ${acceptedCount} pending invitation(s) for ${user.email}`);
      }
    } catch (error) {
      console.error('[Auth] Error auto-accepting invitations:', error);
    }

    // Audit log
    await auditService.log({
      organizationId: user.organizationId.toString(),
      actorId: user._id.toString(),
      actorType: 'user',
      action: AUDIT_ACTIONS.LOGIN,
      entityType: 'user',
      entityId: user._id.toString(),
      metadata: { ipAddress },
      ipAddress,
    });

    return {
      user,
      organization,
      tokens,
      capabilities: role.capabilities,
    };
  }

  // Login for external/portal users
  async loginExternalUser(email: string, password: string, ipAddress?: string): Promise<LoginResult> {
    const user = await ExternalUserModel.findOne({ email: email.toLowerCase() })
      .select('+passwordHash')
      .exec();

    if (!user) {
      throw new UnauthorizedError('Invalid email or password');
    }

    if (user.status !== 'active') {
      throw new ForbiddenError('Account is not active');
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      throw new UnauthorizedError('Invalid email or password');
    }

    const organization = await OrganizationModel.findById(user.organizationId);
    if (!organization || organization.status !== 'active') {
      throw new ForbiddenError('Organization is not active');
    }

    const role = await RoleModel.findById(user.portalRoleId);
    if (!role) {
      throw new NotFoundError('Role');
    }

    const tokens = await this.generateTokens(user._id.toString(), 'external_user', user.organizationId.toString(), role._id.toString(), role.capabilities);

    await this.createSession(user._id.toString(), 'external_user', user.organizationId.toString(), tokens.refreshToken, ipAddress);

    user.lastLoginAt = new Date();
    await user.save();

    await auditService.log({
      organizationId: user.organizationId.toString(),
      actorId: user._id.toString(),
      actorType: 'external_user',
      action: AUDIT_ACTIONS.LOGIN,
      entityType: 'external_user',
      entityId: user._id.toString(),
      metadata: { ipAddress },
      ipAddress,
    });

    return {
      user,
      organization,
      tokens,
      capabilities: role.capabilities,
    };
  }

  // Refresh token
  async refreshToken(refreshToken: string): Promise<AuthTokens> {
    const session = await SessionModel.findOne({ refreshToken }).select('+refreshToken').exec();

    if (!session || session.expiresAt < new Date()) {
      throw new UnauthorizedError('Invalid or expired refresh token');
    }

    // Get user and role
    let user: UserDocument | ExternalUserDocument | null;
    let role;

    if (session.userType === 'user') {
      user = await UserModel.findById(session.userId);
      if (user) {
        role = await RoleModel.findById((user as UserDocument).roleId);
      }
    } else {
      user = await ExternalUserModel.findById(session.userId);
      if (user) {
        role = await RoleModel.findById((user as ExternalUserDocument).portalRoleId);
      }
    }

    if (!user || user.status !== 'active' || !role) {
      await session.deleteOne();
      throw new UnauthorizedError('Invalid session');
    }

    // Generate new tokens
    const tokens = await this.generateTokens(
      user._id.toString(),
      session.userType,
      session.organizationId.toString(),
      role._id.toString(),
      role.capabilities
    );

    // Update session with new refresh token
    session.refreshToken = tokens.refreshToken;
    session.expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000); // 30 days
    await session.save();

    return tokens;
  }

  // Logout
  async logout(userId: string, userType: 'user' | 'external_user', refreshToken?: string): Promise<void> {
    if (refreshToken) {
      // Logout specific session
      await SessionModel.deleteOne({ userId, userType, refreshToken });
    } else {
      // Logout all sessions
      await SessionModel.deleteMany({ userId, userType });
    }
  }

  // Verify access token
  verifyAccessToken(token: string): JWTPayload {
    try {
      return jwt.verify(token, config.jwt.secret) as JWTPayload;
    } catch (error) {
      throw new UnauthorizedError('Invalid access token');
    }
  }

  // Generate tokens
  private async generateTokens(
    userId: string,
    userType: 'user' | 'external_user',
    organizationId: string,
    roleId: string,
    capabilities: Capability[]
  ): Promise<AuthTokens> {
    const payload: Omit<JWTPayload, 'iat' | 'exp'> = {
      userId,
      userType,
      organizationId,
      roleId,
      capabilities,
    };

    const accessToken = jwt.sign(payload, config.jwt.secret, {
      expiresIn: config.jwt.accessTokenExpiry as string,
    } as jwt.SignOptions);

    const refreshToken = uuidv4();

    return {
      accessToken,
      refreshToken,
      expiresIn: 7 * 24 * 60 * 60, // 7 days in seconds
    };
  }

  // Create session
  private async createSession(
    userId: string,
    userType: 'user' | 'external_user',
    organizationId: string,
    refreshToken: string,
    ipAddress?: string
  ): Promise<void> {
    await SessionModel.create({
      userId,
      userType,
      organizationId,
      refreshToken,
      expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000), // 30 days
      ipAddress,
    });
  }

  // Create session for a new user (e.g., after invitation acceptance)
  // Returns tokens for immediate auto-login
  async createSessionForUser(
    userId: string,
    organizationId: string,
    ipAddress?: string
  ): Promise<{ tokens: AuthTokens; user: any; organization: any; capabilities: Capability[] }> {
    const user = await UserModel.findById(userId);
    if (!user) {
      throw new NotFoundError('User');
    }

    const organization = await OrganizationModel.findById(organizationId);
    if (!organization) {
      throw new NotFoundError('Organization');
    }

    const role = await RoleModel.findById(user.roleId);
    if (!role) {
      throw new NotFoundError('Role');
    }

    const tokens = await this.generateTokens(
      user._id.toString(),
      'user',
      organizationId,
      role._id.toString(),
      role.capabilities
    );

    await this.createSession(
      user._id.toString(),
      'user',
      organizationId,
      tokens.refreshToken,
      ipAddress
    );

    return {
      tokens,
      user,
      organization,
      capabilities: role.capabilities,
    };
  }

  // Auto-accept any pending invitations for this user's email
  // This runs when a user logs in, so they automatically get access to orgs they were invited to
  async autoAcceptPendingInvitations(user: UserDocument): Promise<number> {
    if (!user.email) return 0;

    // Find all pending, non-expired invitations for this email
    const pendingInvitations = await InvitationModel.find({
      email: user.email.toLowerCase(),
      status: 'pending',
      expiresAt: { $gt: new Date() },
    });

    let acceptedCount = 0;

    for (const invitation of pendingInvitations) {
      try {
        // Check if user already has an account in this org
        const existingInOrg = await UserModel.findOne({
          email: user.email.toLowerCase(),
          organizationId: invitation.organizationId,
        });

        if (existingInOrg) {
          // Already has account, just mark invitation as accepted
          invitation.status = 'accepted';
          invitation.acceptedAt = new Date();
          await invitation.save();
          continue;
        }

        // Check if phone is already in use in this org (by someone else)
        if (user.phone) {
          const phoneInUse = await UserModel.findOne({
            phone: user.phone,
            organizationId: invitation.organizationId,
          });
          if (phoneInUse) {
            // Can't auto-accept, phone conflict - skip silently
            console.log(`[Auth] Cannot auto-accept invitation ${invitation._id}: phone ${user.phone} already in use in org ${invitation.organizationId}`);
            continue;
          }
        }

        // Create new user record in the invited org
        const newUser = await UserModel.create({
          organizationId: invitation.organizationId,
          email: user.email.toLowerCase(),
          phone: user.phone,
          firstName: user.firstName,
          lastName: user.lastName,
          roleId: invitation.roleId,
          teamIds: invitation.teamId ? [invitation.teamId] : [],
          status: 'active',
        });

        // Add user to team if specified
        if (invitation.teamId) {
          await TeamModel.updateOne(
            { _id: invitation.teamId },
            { $addToSet: { memberIds: newUser._id } }
          );
        }

        // Mark invitation as accepted
        invitation.status = 'accepted';
        invitation.acceptedAt = new Date();
        await invitation.save();

        // Audit log
        await auditService.log({
          organizationId: invitation.organizationId.toString(),
          actorId: newUser._id.toString(),
          actorType: 'user',
          action: 'invitation.auto_accept',
          entityType: 'invitation',
          entityId: invitation._id.toString(),
          metadata: { email: user.email },
        });

        acceptedCount++;
        console.log(`[Auth] Auto-accepted invitation ${invitation._id} for ${user.email} to org ${invitation.organizationId}`);
      } catch (error) {
        console.error(`[Auth] Failed to auto-accept invitation ${invitation._id}:`, error);
        // Continue with other invitations
      }
    }

    return acceptedCount;
  }

  // Get all organizations where the user (by email or phone) has accounts
  async getUserOrganizations(userId: string): Promise<Array<{
    organizationId: string;
    organizationName: string;
    roleName: string;
    isCurrent: boolean;
    logoUrl?: string;
  }>> {
    // Get current user to find their email and phone
    const currentUser = await UserModel.findById(userId);
    if (!currentUser) {
      throw new NotFoundError('User');
    }

    // Build query to find by email OR phone (whichever exists)
    const matchConditions: any[] = [];
    if (currentUser.email) {
      matchConditions.push({ email: currentUser.email.toLowerCase() });
    }
    if (currentUser.phone) {
      matchConditions.push({ phone: currentUser.phone });
    }

    // Find all users with this email or phone across organizations
    const allUserAccounts = await UserModel.find({
      $or: matchConditions,
      status: 'active',
    }).populate('organizationId').populate('roleId');

    // Deduplicate by organization and filter out deleted/inactive organizations
    const seen = new Set<string>();
    const uniqueAccounts = allUserAccounts.filter((u) => {
      // Skip if organization was deleted (populate returns null)
      const org = u.organizationId as any;
      if (!org || !org._id) return false;

      // Skip if organization is not active
      if (org.status !== 'active') return false;

      const orgId = org._id.toString();
      if (seen.has(orgId)) return false;
      seen.add(orgId);
      return true;
    });

    // Fetch branding logos for all organizations
    const orgIds = uniqueAccounts.map((u) =>
      (u.organizationId as any)?._id?.toString() || u.organizationId.toString()
    );
    const brandingConfigs = await BrandingConfigModel.find({
      organizationId: { $in: orgIds },
    }).select('organizationId logoUrl');

    const logoMap = new Map<string, string>();
    for (const b of brandingConfigs) {
      if (b.logoUrl) {
        logoMap.set(b.organizationId.toString(), b.logoUrl);
      }
    }

    // Get the current user's organization ID to mark the correct one as current
    const currentUserOrgId = currentUser.organizationId.toString();

    return uniqueAccounts.map((u) => {
      const orgId = (u.organizationId as any)?._id?.toString() || u.organizationId.toString();
      return {
        organizationId: orgId,
        organizationName: (u.organizationId as any)?.displayName || (u.organizationId as any)?.legalName || 'Organization',
        roleName: (u.roleId as any)?.name || 'Member',
        isCurrent: orgId === currentUserOrgId,
        logoUrl: logoMap.get(orgId),
      };
    });
  }

  // Switch to a different organization
  async switchOrganization(
    currentUserId: string,
    targetOrganizationId: string,
    ipAddress?: string
  ): Promise<LoginResult> {
    // Get current user to find their email and phone
    const currentUser = await UserModel.findById(currentUserId);
    if (!currentUser) {
      throw new NotFoundError('User');
    }

    // Build query to find by email OR phone in the target org
    const matchConditions: any[] = [];
    if (currentUser.email) {
      matchConditions.push({ email: currentUser.email.toLowerCase() });
    }
    if (currentUser.phone) {
      matchConditions.push({ phone: currentUser.phone });
    }

    // Find user account in the target organization by email or phone
    const targetUser = await UserModel.findOne({
      $or: matchConditions,
      organizationId: targetOrganizationId,
      status: 'active',
    });

    if (!targetUser) {
      throw new ForbiddenError('You do not have an account in this organization');
    }

    // Get organization
    const organization = await OrganizationModel.findById(targetOrganizationId);
    if (!organization || organization.status !== 'active') {
      throw new ForbiddenError('Organization is not active');
    }

    // Get role and capabilities
    const role = await RoleModel.findById(targetUser.roleId);
    if (!role) {
      throw new NotFoundError('Role');
    }

    // Generate new tokens for the target user/org
    const tokens = await this.generateTokens(
      targetUser._id.toString(),
      'user',
      targetOrganizationId,
      role._id.toString(),
      role.capabilities
    );

    // Create session for new context
    await this.createSession(
      targetUser._id.toString(),
      'user',
      targetOrganizationId,
      tokens.refreshToken,
      ipAddress
    );

    // Audit log
    await auditService.log({
      organizationId: targetOrganizationId,
      actorId: targetUser._id.toString(),
      actorType: 'user',
      action: AUDIT_ACTIONS.LOGIN,
      entityType: 'user',
      entityId: targetUser._id.toString(),
      metadata: { ipAddress, switchedFrom: currentUser.organizationId.toString() },
      ipAddress,
    });

    return {
      user: targetUser,
      organization,
      tokens,
      capabilities: role.capabilities,
    };
  }

  // Helper to find user by phone - prioritizes active users with active orgs
  private async findUserByPhone(phone: string): Promise<{ user: UserDocument | null; normalizedPhone: string; digitsOnly: string }> {
    const digitsOnly = phone.replace(/\D/g, '');
    const normalizedPhone = digitsOnly.startsWith('1') && digitsOnly.length === 11
      ? digitsOnly.slice(1)
      : digitsOnly;

    // Build phone patterns to check
    const phonePatterns: any[] = [
      { phone: normalizedPhone },
    ];
    if (normalizedPhone.length === 10) {
      phonePatterns.push({ phone: `1${normalizedPhone}` });
    }
    phonePatterns.push({ phone: digitsOnly });
    if (normalizedPhone.length === 10) {
      const phoneRegex = new RegExp(normalizedPhone.replace(/(\d{3})(\d{3})(\d{4})/, '$1.*$2.*$3'));
      phonePatterns.push({ phone: { $regex: phoneRegex } });
    }

    // Find all matching users (don't populate to avoid issues with save() later)
    const users = await UserModel.find({ $or: phonePatterns }).exec();

    if (users.length === 0) {
      return { user: null, normalizedPhone, digitsOnly };
    }

    // If only one user, return it
    if (users.length === 1) {
      return { user: users[0], normalizedPhone, digitsOnly };
    }

    // Multiple users - need to check org status to prioritize
    const orgIds = users.map(u => u.organizationId);
    const orgs = await OrganizationModel.find({ _id: { $in: orgIds } }).exec();
    const orgStatusMap = new Map(orgs.map(o => [o._id.toString(), o.status]));

    // Prioritize: active user in active org > active user in any org > any user
    let bestUser: UserDocument | null = null;

    for (const u of users) {
      const orgStatus = orgStatusMap.get(u.organizationId.toString());
      const isOrgActive = orgStatus === 'active';
      const isUserActive = u.status === 'active';

      if (isUserActive && isOrgActive) {
        // Best case: active user in active org
        return { user: u, normalizedPhone, digitsOnly };
      }
      if (isUserActive && !bestUser) {
        // Second best: active user (even if org not active)
        bestUser = u;
      }
      if (!bestUser) {
        // Fallback: any user (to show appropriate error)
        bestUser = u;
      }
    }

    return { user: bestUser, normalizedPhone, digitsOnly };
  }

  // Request OTP for phone login using Twilio Verify
  async requestPhoneOtp(phone: string): Promise<{ message: string; expiresIn: number }> {
    console.log(`[Auth] Looking up phone: input="${phone}"`);

    const { user: foundUser, normalizedPhone, digitsOnly } = await this.findUserByPhone(phone);
    let user = foundUser;

    if (!user) {
      console.log(`[Auth] No user found for phone: ${normalizedPhone}`);

      // Check if there's a pending invitation for this phone number
      // This handles the case where user was invited but tries to login directly
      // without clicking the accept invitation link
      const createdUser = await this.autoCreateUserFromPendingInvitation(normalizedPhone);

      if (createdUser) {
        console.log(`[Auth] Auto-created user from invitation: ${createdUser._id} for phone: ${normalizedPhone}`);
        user = createdUser;
      } else {
        // Don't reveal if phone exists or not for security
        // But still return success to prevent enumeration
        return { message: 'If this phone number is registered, you will receive an OTP', expiresIn: 300 };
      }
    }

    console.log(`[Auth] Found user: ${user._id} (${user.firstName} ${user.lastName}) for phone: ${normalizedPhone}`);

    if (user.status !== 'active') {
      throw new ForbiddenError('Account is not active');
    }

    // Send OTP via Twilio Verify - use the phone number format from the user record
    // Twilio expects E.164 format, smsService handles this
    const phoneToSend = user.phone || normalizedPhone;
    const sent = await smsService.sendVerifyOtp(phoneToSend);
    if (!sent) {
      throw new BadRequestError('Failed to send verification code');
    }

    return { message: 'OTP sent to your phone number', expiresIn: 300 };
  }

  // Auto-create user from a pending invitation when they try to login with phone
  // This handles the UX case where invited users click "Login" instead of "Accept Invitation"
  private async autoCreateUserFromPendingInvitation(phone: string): Promise<UserDocument | null> {
    // Strategy 1: Check if there's a pending invitation with this phone number directly
    // (invitations can optionally include phone for direct login support)
    let invitation = await InvitationModel.findOne({
      phone: phone,
      status: 'pending',
      expiresAt: { $gt: new Date() },
    });

    let existingUserWithPhone: UserDocument | null = null;

    // Strategy 2: If no invitation with phone, check if any existing user with this phone
    // has a pending invitation by email
    if (!invitation) {
      existingUserWithPhone = await UserModel.findOne({ phone });

      if (!existingUserWithPhone || !existingUserWithPhone.email) {
        return null;
      }

      // Found a user with this phone in some org - check for pending invitations by email
      invitation = await InvitationModel.findOne({
        email: existingUserWithPhone.email.toLowerCase(),
        status: 'pending',
        expiresAt: { $gt: new Date() },
      });

      if (!invitation) {
        return null;
      }
    }

    // Check if user already exists in this org (by email or phone)
    const existingInOrg = await UserModel.findOne({
      organizationId: invitation.organizationId,
      $or: [
        { email: invitation.email.toLowerCase() },
        { phone: phone },
      ],
    });

    if (existingInOrg) {
      // User already exists in this org, return it
      invitation.status = 'accepted';
      invitation.acceptedAt = new Date();
      await invitation.save();
      return existingInOrg;
    }

    // Create new user in the invited org
    try {
      // Use data from existing user if available, otherwise use defaults
      const firstName = existingUserWithPhone?.firstName || 'New';
      const lastName = existingUserWithPhone?.lastName || 'User';

      const newUser = await UserModel.create({
        organizationId: invitation.organizationId,
        email: invitation.email.toLowerCase(),
        phone: phone,
        firstName: firstName,
        lastName: lastName,
        roleId: invitation.roleId,
        teamIds: invitation.teamId ? [invitation.teamId] : [],
        status: 'active',
      });

      // Add to team if specified
      if (invitation.teamId) {
        await TeamModel.updateOne(
          { _id: invitation.teamId },
          { $addToSet: { memberIds: newUser._id } }
        );
      }

      // Mark invitation as accepted
      invitation.status = 'accepted';
      invitation.acceptedAt = new Date();
      invitation.acceptedByUserId = newUser._id.toString();
      await invitation.save();

      console.log(`[Auth] Auto-created user ${newUser._id} from invitation ${invitation._id}`);

      return newUser;
    } catch (error) {
      console.error('[Auth] Failed to auto-create user from invitation:', error);
      return null;
    }
  }

  // Phone signup - stores signup data temporarily and sends OTP
  async requestPhoneSignup(params: {
    phone: string;
    firstName: string;
    lastName: string;
    organizationName: string;
    demoConfig?: any;
  }): Promise<{ message: string; expiresIn: number }> {
    const { phone, firstName, lastName, organizationName, demoConfig } = params;
    const normalizedPhone = phone.replace(/\D/g, '').replace(/^1/, '');

    // Check if phone already exists
    const existingUser = await UserModel.findOne({
      $or: [
        { phone: normalizedPhone },
        { phone: `1${normalizedPhone}` },
        { phone: phone },
      ],
    });

    if (existingUser) {
      throw new BadRequestError('An account with this phone number already exists. Please sign in instead.');
    }

    // Store signup data in a pending signup record (using session model temporarily)
    // We'll use the phone as the key
    const signupData = {
      phone: normalizedPhone,
      firstName,
      lastName,
      organizationName,
      demoConfig,
      createdAt: new Date(),
    };

    // Store in memory cache (in production, use Redis)
    // For now, we'll store it in the session model with a special userType
    const existingPending = await SessionModel.findOne({
      refreshToken: `signup_${normalizedPhone}`,
    });

    if (existingPending) {
      existingPending.expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 min
      (existingPending as any).metadata = signupData;
      await existingPending.save();
    } else {
      await SessionModel.create({
        userId: 'pending_signup',
        userType: 'user',
        organizationId: 'pending',
        refreshToken: `signup_${normalizedPhone}`,
        expiresAt: new Date(Date.now() + 10 * 60 * 1000), // 10 min
        metadata: signupData,
      });
    }

    // Send OTP via Twilio Verify
    const sent = await smsService.sendVerifyOtp(normalizedPhone);
    if (!sent) {
      throw new BadRequestError('Failed to send verification code');
    }

    return { message: 'Verification code sent to your phone', expiresIn: 300 };
  }

  // Verify phone signup OTP and complete account creation
  async verifyPhoneSignup(phone: string, otp: string, ipAddress?: string): Promise<LoginResult> {
    const normalizedPhone = phone.replace(/\D/g, '').replace(/^1/, '');

    // Verify OTP with Twilio
    const isValid = await smsService.checkVerifyOtp(normalizedPhone, otp);
    if (!isValid) {
      throw new UnauthorizedError('Invalid or expired verification code');
    }

    // Retrieve pending signup data
    const pendingSession = await SessionModel.findOne({
      refreshToken: `signup_${normalizedPhone}`,
    });

    if (!pendingSession || !pendingSession.metadata) {
      throw new BadRequestError('Signup session expired. Please start again.');
    }

    const signupData = pendingSession.metadata as {
      phone: string;
      firstName: string;
      lastName: string;
      organizationName: string;
      demoConfig?: any;
    };

    // Delete the pending session
    await pendingSession.deleteOne();

    // Import services needed for provisioning
    const { onboardingService } = await import('./onboarding.service');
    const { provisioningService } = await import('./provisioning.service');

    // Create organization and user using the demoConfig
    const demoConfig = signupData.demoConfig;

    // Get industry preset if available
    const industry = demoConfig?.industry || 'other';
    const preset = onboardingService.getIndustryPreset(industry as any);

    // Create organization
    const organization = await OrganizationModel.create({
      legalName: signupData.organizationName,
      displayName: signupData.organizationName,
      industry: industry,
      settings: {
        timezone: 'America/New_York',
        currency: 'USD',
        dateFormat: 'MM/DD/YYYY',
        fiscalYearStart: 1,
        defaults: {},
      },
      subscription: {
        planId: 'business',
        status: 'trialing',
        billingInterval: 'month',
        currentPeriodStart: new Date(),
        currentPeriodEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000), // 14 day trial
        trialEnd: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
        quantity: 1,
        monthlyPrice: 2900, // $29 in cents
      },
      status: 'active',
    });

    // Create admin role with all capabilities
    const { ALL_CAPABILITIES } = await import('@standard/shared');
    const adminRole = await RoleModel.create({
      organizationId: organization._id,
      name: 'Administrator',
      description: 'Full system access',
      capabilities: ALL_CAPABILITIES,
      isSystem: true,
      isPortalRole: false,
    });

    // Build sidebar config based on demoConfig modules
    const sidebarModuleVisibility: Record<string, boolean> = { dashboard: true };
    if (demoConfig?.modules) {
      for (const mod of demoConfig.modules) {
        // Map module IDs to sidebar keys
        const sidebarKey = mod.moduleId === 'crm' ? 'contacts' : mod.moduleId;
        sidebarModuleVisibility[sidebarKey] = true;
      }
    } else {
      // Default modules
      sidebarModuleVisibility['contacts'] = true;
      sidebarModuleVisibility['calendar'] = true;
      sidebarModuleVisibility['tasks'] = true;
      sidebarModuleVisibility['files'] = true;
    }

    // Create admin user
    const adminUser = await UserModel.create({
      organizationId: organization._id,
      phone: normalizedPhone,
      firstName: signupData.firstName,
      lastName: signupData.lastName,
      roleId: adminRole._id,
      locationIds: [],
      status: 'active',
      sidebarConfig: {
        moduleVisibility: sidebarModuleVisibility,
        navOrder: {},
        customSections: [],
        collapsedSections: {},
      },
    });

    // Set billing owner
    organization.billingUserId = adminUser._id;
    await organization.save();

    // Provision based on demoConfig or defaults
    try {
      await provisioningService.provisionWithDemoConfig(
        organization._id.toString(),
        demoConfig,
        preset
      );
    } catch (err) {
      console.error('[Auth] Provisioning error (continuing anyway):', err);
    }

    // Generate tokens
    const tokens = await this.generateTokens(
      adminUser._id.toString(),
      'user',
      organization._id.toString(),
      adminRole._id.toString(),
      adminRole.capabilities
    );

    // Create session
    await this.createSession(
      adminUser._id.toString(),
      'user',
      organization._id.toString(),
      tokens.refreshToken,
      ipAddress
    );

    // Audit log
    await auditService.log({
      organizationId: organization._id.toString(),
      actorId: adminUser._id.toString(),
      actorType: 'user',
      action: 'user.signup',
      entityType: 'organization',
      entityId: organization._id.toString(),
      metadata: { method: 'phone_signup', industry },
      ipAddress,
    });

    return {
      user: adminUser,
      organization,
      tokens,
      capabilities: adminRole.capabilities,
    };
  }

  // Login with phone + OTP using Twilio Verify
  async loginWithPhoneOtp(phone: string, otp: string, ipAddress?: string): Promise<LoginResult> {
    console.log(`[Auth] Login attempt with phone: input="${phone}"`);

    const { user, normalizedPhone } = await this.findUserByPhone(phone);

    if (!user) {
      throw new UnauthorizedError('Invalid phone number or OTP');
    }

    if (user.status !== 'active') {
      throw new ForbiddenError('Account is not active');
    }

    // Verify OTP with Twilio Verify - use the phone from the user record
    const phoneToVerify = user.phone || normalizedPhone;
    const isValid = await smsService.checkVerifyOtp(phoneToVerify, otp);
    if (!isValid) {
      throw new UnauthorizedError('Invalid or expired verification code');
    }

    // Get organization
    const organization = await OrganizationModel.findById(user.organizationId);
    if (!organization || organization.status !== 'active') {
      throw new ForbiddenError('Organization is not active');
    }

    // Get role and capabilities
    const role = await RoleModel.findById(user.roleId);
    if (!role) {
      throw new NotFoundError('Role');
    }

    const orgId = user.organizationId.toString();

    // Generate tokens
    const tokens = await this.generateTokens(
      user._id.toString(),
      'user',
      orgId,
      role._id.toString(),
      role.capabilities
    );

    // Create session
    await this.createSession(
      user._id.toString(),
      'user',
      orgId,
      tokens.refreshToken,
      ipAddress
    );

    // Update last login
    user.lastLoginAt = new Date();
    await user.save();

    // Auto-accept any pending invitations for this user
    // This ensures they get access to orgs they were invited to
    try {
      const acceptedCount = await this.autoAcceptPendingInvitations(user);
      if (acceptedCount > 0) {
        console.log(`[Auth] Auto-accepted ${acceptedCount} pending invitation(s) for ${user.email}`);
      }
    } catch (error) {
      console.error('[Auth] Error auto-accepting invitations:', error);
      // Don't fail login if auto-accept fails
    }

    // Audit log
    await auditService.log({
      organizationId: orgId,
      actorId: user._id.toString(),
      actorType: 'user',
      action: AUDIT_ACTIONS.LOGIN,
      entityType: 'user',
      entityId: user._id.toString(),
      metadata: { ipAddress, method: 'phone_otp' },
      ipAddress,
    });

    return {
      user,
      organization,
      tokens,
      capabilities: role.capabilities,
    };
  }
}

export const authService = new AuthService();
