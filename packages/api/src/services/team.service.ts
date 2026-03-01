import crypto from 'crypto';
import { TeamModel, TeamDocument } from '../models/schemas/team.schema';
import { InvitationModel, InvitationDocument } from '../models/schemas/invitation.schema';
import { UserModel } from '../models/schemas/user.schema';
import { RoleModel } from '../models/schemas/role.schema';
import { OrganizationModel } from '../models/schemas/organization.schema';
import { NotFoundError, ConflictError, ValidationError } from '../utils/errors';
import { auditService } from './audit.service';
import { emailService } from './email.service';
import { emailTemplate } from '../utils/emailTemplate';
import { config } from '../config';
import type { PaginationParams, Team } from '@standard/shared';

type TeamSettings = Team['settings'];
// eslint-disable-next-line @typescript-eslint/no-explicit-any
type MemberId = any;

interface CreateTeamInput {
  organizationId: string;
  name: string;
  description?: string;
  color?: string;
  icon?: string;
  memberIds?: string[];
  leaderId?: string;
  settings?: Partial<TeamSettings>;
}

interface UpdateTeamInput {
  name?: string;
  description?: string;
  color?: string;
  icon?: string;
  leaderId?: string | null;
  settings?: Partial<TeamSettings>;
  isActive?: boolean;
}

interface TeamQuery extends PaginationParams {
  organizationId: string;
  isActive?: boolean;
  search?: string;
  memberId?: string; // Filter teams by member
}

interface CreateInvitationInput {
  organizationId: string;
  email: string;
  phone?: string; // Optional phone for direct login support
  roleId: string;
  teamId?: string;
  invitedBy: string;
  message?: string;
  expiresInDays?: number;
}

interface InvitationQuery extends PaginationParams {
  organizationId: string;
  status?: string;
  teamId?: string;
  email?: string;
}

class TeamService {
  // ==========================================
  // TEAM CRUD
  // ==========================================

  async createTeam(input: CreateTeamInput, actorId: string): Promise<TeamDocument> {
    // Check if team name already exists in this org
    const existing = await TeamModel.findOne({
      organizationId: input.organizationId,
      name: { $regex: new RegExp(`^${input.name}$`, 'i') },
    });
    if (existing) {
      throw new ConflictError('Team with this name already exists');
    }

    // Validate members exist
    if (input.memberIds?.length) {
      const validMembers = await UserModel.countDocuments({
        _id: { $in: input.memberIds },
        organizationId: input.organizationId,
      });
      if (validMembers !== input.memberIds.length) {
        throw new ValidationError('One or more invalid member IDs');
      }
    }

    // Validate leader is a member
    if (input.leaderId) {
      if (!input.memberIds?.includes(input.leaderId)) {
        throw new ValidationError('Team leader must be a member of the team');
      }
    }

    const team = await TeamModel.create({
      organizationId: input.organizationId,
      name: input.name,
      description: input.description,
      color: input.color || '#106ebe',
      icon: input.icon || 'users',
      memberIds: input.memberIds || [],
      leaderId: input.leaderId,
      settings: {
        sharedCalendarEnabled: false,
        canSharePortals: false,
        notifyOnMemberJoin: true,
        notifyOnMemberLeave: true,
        ...input.settings,
      },
      isActive: true,
    });

    // Update users with team reference
    if (input.memberIds?.length) {
      await UserModel.updateMany(
        { _id: { $in: input.memberIds }, organizationId: input.organizationId },
        { $addToSet: { teamIds: team._id } }
      );
    }

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'team.create',
      entityType: 'team',
      entityId: team._id.toString(),
      metadata: { name: input.name },
    });

    return team;
  }

  async getTeamById(id: string, organizationId: string): Promise<TeamDocument> {
    const team = await TeamModel.findOne({ _id: id, organizationId })
      .populate('memberIds', 'firstName lastName email status')
      .populate('leaderId', 'firstName lastName email');
    if (!team) {
      throw new NotFoundError('Team');
    }
    return team;
  }

  async queryTeams(query: TeamQuery): Promise<{ teams: TeamDocument[]; total: number }> {
    const {
      organizationId,
      isActive,
      search,
      memberId,
      page = 1,
      limit = 50,
      sortBy = 'name',
      sortOrder = 'asc',
    } = query;

    const filter: any = { organizationId };

    if (isActive !== undefined) {
      filter.isActive = isActive;
    }

    if (search) {
      filter.$or = [
        { name: { $regex: search, $options: 'i' } },
        { description: { $regex: search, $options: 'i' } },
      ];
    }

    if (memberId) {
      filter.memberIds = memberId;
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [teams, total] = await Promise.all([
      TeamModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('memberIds', 'firstName lastName email status')
        .populate('leaderId', 'firstName lastName email')
        .exec(),
      TeamModel.countDocuments(filter),
    ]);

    return { teams, total };
  }

  async updateTeam(
    id: string,
    organizationId: string,
    input: UpdateTeamInput,
    actorId: string
  ): Promise<TeamDocument> {
    const team = await TeamModel.findOne({ _id: id, organizationId });
    if (!team) {
      throw new NotFoundError('Team');
    }

    // Check for name conflict
    if (input.name && input.name.toLowerCase() !== team.name.toLowerCase()) {
      const existing = await TeamModel.findOne({
        organizationId,
        name: { $regex: new RegExp(`^${input.name}$`, 'i') },
        _id: { $ne: id },
      });
      if (existing) {
        throw new ConflictError('Team with this name already exists');
      }
      team.name = input.name;
    }

    if (input.description !== undefined) {
      team.description = input.description;
    }

    if (input.color !== undefined) {
      team.color = input.color;
    }

    if (input.icon !== undefined) {
      team.icon = input.icon;
    }

    if (input.leaderId !== undefined) {
      if (input.leaderId === null) {
        team.leaderId = undefined;
      } else {
        // Verify leader is a member
        if (!team.memberIds.map((m: MemberId) => m.toString()).includes(input.leaderId)) {
          throw new ValidationError('Team leader must be a member of the team');
        }
        team.leaderId = input.leaderId as MemberId;
      }
    }

    if (input.settings) {
      team.settings = { ...team.settings, ...input.settings };
    }

    if (input.isActive !== undefined) {
      team.isActive = input.isActive;
    }

    await team.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'team.update',
      entityType: 'team',
      entityId: id,
      metadata: { changes: input },
    });

    return team;
  }

  async deleteTeam(id: string, organizationId: string, actorId: string): Promise<void> {
    const team = await TeamModel.findOne({ _id: id, organizationId });
    if (!team) {
      throw new NotFoundError('Team');
    }

    // Remove team reference from all users
    await UserModel.updateMany(
      { organizationId, teamIds: id },
      { $pull: { teamIds: id } }
    );

    // Delete the team
    await team.deleteOne();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'team.delete',
      entityType: 'team',
      entityId: id,
      metadata: { name: team.name },
    });
  }

  // ==========================================
  // TEAM MEMBERSHIP
  // ==========================================

  async addMember(teamId: string, userId: string, organizationId: string, actorId: string): Promise<TeamDocument> {
    const team = await TeamModel.findOne({ _id: teamId, organizationId });
    if (!team) {
      throw new NotFoundError('Team');
    }

    const user = await UserModel.findOne({ _id: userId, organizationId });
    if (!user) {
      throw new NotFoundError('User');
    }

    // Check if already a member
    if (team.memberIds.map((m: MemberId) => m.toString()).includes(userId)) {
      throw new ConflictError('User is already a member of this team');
    }

    // Add to team
    team.memberIds.push(userId as any);
    await team.save();

    // Add team to user
    await UserModel.updateOne(
      { _id: userId },
      { $addToSet: { teamIds: teamId } }
    );

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'team.member_add',
      entityType: 'team',
      entityId: teamId,
      metadata: { userId, userName: `${user.firstName} ${user.lastName}` },
    });

    return this.getTeamById(teamId, organizationId);
  }

  async removeMember(teamId: string, userId: string, organizationId: string, actorId: string): Promise<TeamDocument> {
    const team = await TeamModel.findOne({ _id: teamId, organizationId });
    if (!team) {
      throw new NotFoundError('Team');
    }

    // Check if member exists
    if (!team.memberIds.map((m: MemberId) => m.toString()).includes(userId)) {
      throw new ValidationError('User is not a member of this team');
    }

    // If removing the leader, clear leadership
    if (team.leaderId?.toString() === userId) {
      team.leaderId = undefined;
    }

    // Remove from team
    team.memberIds = team.memberIds.filter((m: MemberId) => m.toString() !== userId);
    await team.save();

    // Remove team from user
    await UserModel.updateOne(
      { _id: userId },
      { $pull: { teamIds: teamId } }
    );

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'team.member_remove',
      entityType: 'team',
      entityId: teamId,
      metadata: { userId },
    });

    return this.getTeamById(teamId, organizationId);
  }

  async setTeamLeader(teamId: string, userId: string | null, organizationId: string, actorId: string): Promise<TeamDocument> {
    const team = await TeamModel.findOne({ _id: teamId, organizationId });
    if (!team) {
      throw new NotFoundError('Team');
    }

    if (userId) {
      // Verify user is a member
      if (!team.memberIds.map((m: MemberId) => m.toString()).includes(userId)) {
        throw new ValidationError('Team leader must be a member of the team');
      }
      team.leaderId = userId as MemberId;
    } else {
      team.leaderId = undefined;
    }

    await team.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'team.leader_change',
      entityType: 'team',
      entityId: teamId,
      metadata: { newLeaderId: userId },
    });

    return this.getTeamById(teamId, organizationId);
  }

  // ==========================================
  // INVITATIONS
  // ==========================================

  private async sendInvitationEmail(invitation: InvitationDocument, organizationName: string, inviterName?: string): Promise<void> {
    const inviteUrl = `${config.webUrl}/invite/${invitation.token}`;

    const subject = `You've been invited to join ${organizationName}`;

    const inviteMessage = inviterName
      ? `${inviterName} has invited you to join <strong>${organizationName}</strong>.`
      : `You have been invited to join <strong>${organizationName}</strong>.`;

    const content = `
      ${emailTemplate.paragraph(inviteMessage)}
      ${invitation.message ? emailTemplate.infoBox(`"${invitation.message}"`, 'info') : ''}
      ${emailTemplate.paragraph(`This invitation will expire on ${invitation.expiresAt.toLocaleDateString()}.`)}
    `;

    const htmlBody = emailTemplate.wrap({
      content,
      title: "You're Invited!",
      ctaButton: {
        text: 'Accept Invitation',
        url: inviteUrl,
      },
      organizationName,
      footerText: "If you didn't expect this invitation, you can safely ignore this email.",
    });

    try {
      await emailService.sendEmail({
        to: invitation.email,
        subject,
        htmlBody,
      });
      console.log(`[TeamService] Invitation email sent to ${invitation.email}`);
    } catch (error) {
      console.error(`[TeamService] Failed to send invitation email to ${invitation.email}:`, error);
      // Don't throw - invitation is still created, email just failed
    }
  }

  async createInvitation(input: CreateInvitationInput, actorId: string): Promise<InvitationDocument> {
    // Check if there's already a pending invitation for this email
    const existingInvitation = await InvitationModel.findOne({
      organizationId: input.organizationId,
      email: input.email.toLowerCase(),
      status: 'pending',
    });
    if (existingInvitation) {
      throw new ConflictError('There is already a pending invitation for this email');
    }

    // Check if user already exists
    const existingUser = await UserModel.findOne({
      organizationId: input.organizationId,
      email: input.email.toLowerCase(),
    });
    if (existingUser) {
      throw new ConflictError('A user with this email already exists in the organization');
    }

    // Validate role
    const role = await RoleModel.findOne({
      _id: input.roleId,
      organizationId: input.organizationId,
      isPortalRole: false,
    });
    if (!role) {
      throw new ValidationError('Invalid role');
    }

    // Validate team if provided
    if (input.teamId) {
      const team = await TeamModel.findOne({
        _id: input.teamId,
        organizationId: input.organizationId,
      });
      if (!team) {
        throw new ValidationError('Invalid team');
      }
    }

    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + (input.expiresInDays || 7));

    const token = crypto.randomBytes(32).toString('hex');

    // Normalize phone if provided (store as 10 digits)
    let normalizedPhone: string | undefined;
    if (input.phone) {
      const digits = input.phone.replace(/\D/g, '');
      normalizedPhone = digits.startsWith('1') && digits.length === 11 ? digits.slice(1) : digits;
    }

    const invitation = await InvitationModel.create({
      organizationId: input.organizationId,
      teamId: input.teamId,
      email: input.email.toLowerCase(),
      phone: normalizedPhone,
      roleId: input.roleId,
      invitedBy: input.invitedBy,
      expiresAt,
      message: input.message,
      status: 'pending',
      token,
      lastSentAt: new Date(),
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'invitation.create',
      entityType: 'invitation',
      entityId: invitation._id.toString(),
      metadata: { email: input.email, teamId: input.teamId },
    });

    // Send invitation email
    const organization = await OrganizationModel.findById(input.organizationId);
    const inviter = await UserModel.findById(input.invitedBy);
    const inviterName = inviter ? `${inviter.firstName} ${inviter.lastName}` : undefined;
    await this.sendInvitationEmail(invitation, organization?.displayName || 'the organization', inviterName);

    return invitation;
  }

  async getInvitationByToken(token: string): Promise<InvitationDocument> {
    const invitation = await InvitationModel.findOne({ token })
      .populate('organizationId', 'displayName legalName')
      .populate('teamId', 'name')
      .populate('roleId', 'name')
      .populate('invitedBy', 'firstName lastName');
    if (!invitation) {
      throw new NotFoundError('Invitation');
    }
    return invitation;
  }

  async queryInvitations(query: InvitationQuery): Promise<{ invitations: InvitationDocument[]; total: number }> {
    const {
      organizationId,
      status,
      teamId,
      email,
      page = 1,
      limit = 50,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter: any = { organizationId };

    if (status) {
      filter.status = status;
    }

    if (teamId) {
      filter.teamId = teamId;
    }

    if (email) {
      filter.email = { $regex: email, $options: 'i' };
    }

    const sort: any = {};
    sort[sortBy] = sortOrder === 'desc' ? -1 : 1;

    const [invitations, total] = await Promise.all([
      InvitationModel.find(filter)
        .sort(sort)
        .skip((page - 1) * limit)
        .limit(limit)
        .populate('teamId', 'name')
        .populate('roleId', 'name')
        .populate('invitedBy', 'firstName lastName')
        .exec(),
      InvitationModel.countDocuments(filter),
    ]);

    return { invitations, total };
  }

  async acceptInvitation(token: string, userData: { firstName: string; lastName: string; phone: string; password?: string }): Promise<{ user: any; invitation: InvitationDocument; isExistingUser?: boolean }> {
    const invitation = await InvitationModel.findOne({ token, status: 'pending' });
    if (!invitation) {
      throw new NotFoundError('Invitation not found or already used');
    }

    // Check if expired
    if (new Date() > invitation.expiresAt) {
      invitation.status = 'expired';
      await invitation.save();
      throw new ValidationError('Invitation has expired');
    }

    // Check if phone number is already in use IN THIS ORGANIZATION
    // (users can have same phone across different orgs - that's how multi-org works)
    const phoneInUse = await UserModel.findOne({
      phone: userData.phone,
      organizationId: invitation.organizationId
    });
    if (phoneInUse) {
      throw new ConflictError('This phone number is already associated with another user in this organization');
    }

    // Check if user already exists with this email (in any organization)
    const existingUser = await UserModel.findOne({ email: invitation.email.toLowerCase() });

    let user;
    let isExistingUser = false;

    if (existingUser) {
      // Check if user already exists in THIS organization
      const existingInOrg = await UserModel.findOne({
        email: invitation.email.toLowerCase(),
        organizationId: invitation.organizationId
      });

      if (existingInOrg) {
        throw new ConflictError('You already have an account in this organization. Please log in instead.');
      }

      // Create a new user record for this organization (user has account in different org)
      user = await UserModel.create({
        organizationId: invitation.organizationId,
        email: invitation.email.toLowerCase(),
        phone: userData.phone,
        passwordHash: userData.password,
        firstName: userData.firstName || existingUser.firstName,
        lastName: userData.lastName || existingUser.lastName,
        roleId: invitation.roleId,
        teamIds: invitation.teamId ? [invitation.teamId] : [],
        status: 'active',
      });
      isExistingUser = true;
    } else {
      // Create a brand new user
      user = await UserModel.create({
        organizationId: invitation.organizationId,
        email: invitation.email.toLowerCase(),
        phone: userData.phone,
        passwordHash: userData.password,
        firstName: userData.firstName,
        lastName: userData.lastName,
        roleId: invitation.roleId,
        teamIds: invitation.teamId ? [invitation.teamId] : [],
        status: 'active',
      });
    }

    // Add user to team if specified
    if (invitation.teamId) {
      await TeamModel.updateOne(
        { _id: invitation.teamId },
        { $addToSet: { memberIds: user._id } }
      );
    }

    // Mark invitation as accepted
    invitation.status = 'accepted';
    invitation.acceptedAt = new Date();
    invitation.acceptedByUserId = user._id.toString();
    await invitation.save();

    await auditService.log({
      organizationId: invitation.organizationId.toString(),
      actorId: user._id.toString(),
      actorType: 'user',
      action: 'invitation.accept',
      entityType: 'invitation',
      entityId: invitation._id.toString(),
      metadata: { email: invitation.email, isExistingUser },
    });

    return { user, invitation, isExistingUser };
  }

  async revokeInvitation(id: string, organizationId: string, actorId: string): Promise<InvitationDocument> {
    const invitation = await InvitationModel.findOne({ _id: id, organizationId, status: 'pending' });
    if (!invitation) {
      throw new NotFoundError('Invitation');
    }

    invitation.status = 'revoked';
    await invitation.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'invitation.revoke',
      entityType: 'invitation',
      entityId: id,
      metadata: { email: invitation.email },
    });

    return invitation;
  }

  async resendInvitation(id: string, organizationId: string, actorId: string): Promise<InvitationDocument> {
    const invitation = await InvitationModel.findOne({ _id: id, organizationId });
    if (!invitation) {
      throw new NotFoundError('Invitation');
    }

    if (invitation.status !== 'pending' && invitation.status !== 'expired') {
      throw new ValidationError('Can only resend pending or expired invitations');
    }

    // Check if resent too recently (minimum 2 minutes between resends)
    const MIN_RESEND_INTERVAL_MS = 2 * 60 * 1000; // 2 minutes
    if (invitation.lastSentAt) {
      const timeSinceLastSend = Date.now() - new Date(invitation.lastSentAt).getTime();
      if (timeSinceLastSend < MIN_RESEND_INTERVAL_MS) {
        const remainingSeconds = Math.ceil((MIN_RESEND_INTERVAL_MS - timeSinceLastSend) / 1000);
        throw new ValidationError(`Please wait ${remainingSeconds} seconds before resending this invitation`);
      }
    }

    // Reset expiration and generate new token
    const expiresAt = new Date();
    expiresAt.setDate(expiresAt.getDate() + 7);
    invitation.expiresAt = expiresAt;
    invitation.status = 'pending';

    // Generate a new token
    invitation.token = crypto.randomBytes(32).toString('hex');

    // Track when the invite was sent
    invitation.lastSentAt = new Date();

    await invitation.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'invitation.resend',
      entityType: 'invitation',
      entityId: id,
      metadata: { email: invitation.email },
    });

    // Resend invitation email
    const organization = await OrganizationModel.findById(organizationId);
    const inviter = await UserModel.findById(invitation.invitedBy);
    const inviterName = inviter ? `${inviter.firstName} ${inviter.lastName}` : undefined;
    await this.sendInvitationEmail(invitation, organization?.displayName || 'the organization', inviterName);

    return invitation;
  }

  // ==========================================
  // TEAM SETTINGS
  // ==========================================

  async updateTeamCalendarSettings(
    teamId: string,
    organizationId: string,
    settings: { sharedCalendarEnabled: boolean; adminCalendarUserId?: string },
    actorId: string
  ): Promise<TeamDocument> {
    const team = await TeamModel.findOne({ _id: teamId, organizationId });
    if (!team) {
      throw new NotFoundError('Team');
    }

    if (settings.adminCalendarUserId) {
      // Verify user is a member
      if (!team.memberIds.map((m: MemberId) => m.toString()).includes(settings.adminCalendarUserId)) {
        throw new ValidationError('Admin calendar user must be a member of the team');
      }
    }

    team.settings.sharedCalendarEnabled = settings.sharedCalendarEnabled;
    team.settings.adminCalendarUserId = settings.adminCalendarUserId as any;
    await team.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'team.calendar_settings_update',
      entityType: 'team',
      entityId: teamId,
      metadata: settings,
    });

    return this.getTeamById(teamId, organizationId);
  }

  async updateTeamPortalSettings(
    teamId: string,
    organizationId: string,
    settings: { canSharePortals: boolean; sharedPortalContactIds?: string[] },
    actorId: string
  ): Promise<TeamDocument> {
    const team = await TeamModel.findOne({ _id: teamId, organizationId });
    if (!team) {
      throw new NotFoundError('Team');
    }

    team.settings.canSharePortals = settings.canSharePortals;
    team.settings.sharedPortalContactIds = settings.sharedPortalContactIds as any;
    await team.save();

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'team.portal_settings_update',
      entityType: 'team',
      entityId: teamId,
      metadata: settings,
    });

    return this.getTeamById(teamId, organizationId);
  }
}

export const teamService = new TeamService();
