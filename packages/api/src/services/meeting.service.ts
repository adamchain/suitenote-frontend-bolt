import { MeetingModel, MeetingDocument } from '../models/schemas/meeting.schema';
import { UserModel } from '../models/schemas/user.schema';
import { TeamModel } from '../models/schemas/team.schema';
import { NotFoundError } from '../utils/errors';
import { auditService } from './audit.service';
import type { PaginationParams, MeetingStatus, MeetingType, MeetingAttendee, MeetingAgendaItem, MeetingActionItem } from '@standard/shared';

// ============ Interfaces ============

interface CreateMeetingInput {
  organizationId: string;
  title: string;
  description?: string;
  startTime?: Date; // Optional for impromptu meetings
  endTime?: Date; // Optional for impromptu meetings
  location?: string;
  meetingLink?: string;
  type?: MeetingType;
  hostId: string;
  attendees?: MeetingAttendee[];
  isPrivate?: boolean;
  teamId?: string;
  contactId?: string;
  leadId?: string;
  taskId?: string;
  agenda?: MeetingAgendaItem[];
  actionItems?: MeetingActionItem[];
  notes?: string;
  summary?: string;
  reminder?: number;
  templateId?: string;
  metadata?: Record<string, unknown>;
}

interface UpdateMeetingInput {
  title?: string;
  description?: string;
  startTime?: Date;
  endTime?: Date;
  location?: string;
  meetingLink?: string;
  type?: MeetingType;
  attendees?: MeetingAttendee[];
  isPrivate?: boolean;
  teamId?: string;
  agenda?: MeetingAgendaItem[];
  actionItems?: MeetingActionItem[];
  notes?: string;
  summary?: string;
  reminder?: number;
}

interface MeetingQuery extends PaginationParams {
  organizationId: string;
  userId: string; // Required for privacy filtering
  hostId?: string;
  status?: MeetingStatus;
  type?: MeetingType;
  contactId?: string;
  leadId?: string;
  teamId?: string;
  startAfter?: Date;
  startBefore?: Date;
}

class MeetingService {
  // ============ Meetings ============

  async create(input: CreateMeetingInput, actorId: string): Promise<MeetingDocument> {
    const meeting = await MeetingModel.create({
      organizationId: input.organizationId,
      title: input.title,
      description: input.description,
      startTime: input.startTime,
      endTime: input.endTime,
      location: input.location,
      meetingLink: input.meetingLink,
      status: 'scheduled',
      type: input.type || 'video_call',
      hostId: input.hostId,
      attendees: input.attendees || [],
      isPrivate: input.isPrivate ?? false,
      teamId: input.teamId,
      contactId: input.contactId,
      leadId: input.leadId,
      taskId: input.taskId,
      agenda: input.agenda || [],
      actionItems: input.actionItems || [],
      notes: input.notes,
      summary: input.summary,
      reminder: input.reminder,
      templateId: input.templateId,
      metadata: input.metadata,
    });

    await auditService.log({
      organizationId: input.organizationId,
      actorId,
      actorType: 'user',
      action: 'meeting.created',
      entityType: 'Meeting',
      entityId: meeting._id.toString(),
      metadata: { title: input.title },
    });

    return this.getById(meeting._id.toString(), input.organizationId);
  }

  async getById(id: string, organizationId: string, userId?: string): Promise<MeetingDocument> {
    const meeting = await MeetingModel.findOne({ _id: id, organizationId })
      .populate('hostId', 'firstName lastName email')
      .populate('contactId', 'attributes')
      .populate('leadId', 'attributes')
      .populate('attendees.userId', 'firstName lastName email')
      .populate('attendees.contactId', 'attributes')
      .populate('teamId', 'name color');

    if (!meeting) {
      throw new NotFoundError('Meeting');
    }

    // Check access if userId is provided and meeting is private
    if (userId && meeting.isPrivate) {
      const isHost = meeting.hostId?.toString() === userId || (meeting.hostId as any)?._id?.toString() === userId;
      const isAttendee = meeting.attendees?.some(a => a.userId?.toString() === userId);

      // Check team membership
      let isTeamMember = false;
      if (meeting.teamId) {
        const team = await TeamModel.findOne({
          _id: meeting.teamId,
          memberIds: userId,
          isActive: true,
        });
        isTeamMember = !!team;
      }

      if (!isHost && !isAttendee && !isTeamMember) {
        throw new NotFoundError('Meeting');
      }
    }

    return meeting;
  }

  async query(params: MeetingQuery): Promise<{ meetings: MeetingDocument[]; total: number }> {
    const {
      organizationId,
      userId,
      hostId,
      status,
      type,
      contactId,
      leadId,
      teamId,
      startAfter,
      startBefore,
      page = 1,
      limit = 20,
      sortBy = 'startTime',
      sortOrder = 'asc',
    } = params;

    // Get user's teams for team-based filtering
    const userTeams = await TeamModel.find({
      organizationId,
      memberIds: userId,
      isActive: true,
    }).select('_id');
    const userTeamIds = userTeams.map(t => t._id);

    // Build privacy filter: user can see meetings where:
    // 1. Meeting is not private (isPrivate = false or undefined), OR
    // 2. User is the host, OR
    // 3. User is an attendee, OR
    // 4. Meeting is assigned to a team the user belongs to
    const privacyFilter = {
      $or: [
        { isPrivate: { $ne: true } }, // Not private
        { hostId: userId }, // User is host
        { 'attendees.userId': userId }, // User is attendee
        ...(userTeamIds.length > 0 ? [{ teamId: { $in: userTeamIds } }] : []),
      ],
    };

    const filter: any = {
      organizationId,
      ...privacyFilter,
    };

    if (hostId) filter.hostId = hostId;
    if (status) filter.status = status;
    if (type) filter.type = type;
    if (contactId) filter.contactId = contactId;
    if (leadId) filter.leadId = leadId;
    if (teamId) filter.teamId = teamId;

    if (startAfter || startBefore) {
      filter.startTime = {};
      if (startAfter) filter.startTime.$gte = startAfter;
      if (startBefore) filter.startTime.$lte = startBefore;
    }

    const skip = (page - 1) * limit;
    const sort: any = { [sortBy]: sortOrder === 'desc' ? -1 : 1 };

    const [meetings, total] = await Promise.all([
      MeetingModel.find(filter)
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .populate('hostId', 'firstName lastName email')
        .populate('contactId', 'attributes')
        .populate('leadId', 'attributes')
        .populate('attendees.userId', 'firstName lastName email')
        .populate('attendees.contactId', 'attributes')
        .populate('teamId', 'name color'),
      MeetingModel.countDocuments(filter),
    ]);

    return { meetings, total };
  }

  async getUpcoming(organizationId: string, userId: string, limit = 10): Promise<MeetingDocument[]> {
    // Get user's teams for team-based filtering
    const userTeams = await TeamModel.find({
      organizationId,
      memberIds: userId,
      isActive: true,
    }).select('_id');
    const userTeamIds = userTeams.map(t => t._id);

    // Privacy filter
    const privacyFilter = {
      $or: [
        { isPrivate: { $ne: true } },
        { hostId: userId },
        { 'attendees.userId': userId },
        ...(userTeamIds.length > 0 ? [{ teamId: { $in: userTeamIds } }] : []),
      ],
    };

    const filter: any = {
      organizationId,
      startTime: { $gte: new Date() },
      status: { $in: ['scheduled', 'in_progress'] },
      ...privacyFilter,
    };

    return MeetingModel.find(filter)
      .sort({ startTime: 1 })
      .limit(limit)
      .populate('hostId', 'firstName lastName email')
      .populate('contactId', 'attributes')
      .populate('attendees.userId', 'firstName lastName email')
      .populate('teamId', 'name color');
  }

  async getMyMeetings(
    organizationId: string,
    userId: string,
    status?: MeetingStatus,
    page = 1,
    limit = 20
  ): Promise<{ meetings: MeetingDocument[]; total: number }> {
    const filter: any = {
      organizationId,
      $or: [
        { hostId: userId },
        { 'attendees.userId': userId },
      ],
    };

    if (status) filter.status = status;

    const skip = (page - 1) * limit;

    const [meetings, total] = await Promise.all([
      MeetingModel.find(filter)
        .sort({ startTime: -1 })
        .skip(skip)
        .limit(limit)
        .populate('hostId', 'firstName lastName email')
        .populate('contactId', 'attributes')
        .populate('attendees.userId', 'firstName lastName email'),
      MeetingModel.countDocuments(filter),
    ]);

    return { meetings, total };
  }

  async update(
    id: string,
    organizationId: string,
    updates: UpdateMeetingInput,
    actorId: string
  ): Promise<MeetingDocument> {
    const meeting = await MeetingModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: updates },
      { new: true }
    )
      .populate('hostId', 'firstName lastName email')
      .populate('contactId', 'attributes')
      .populate('attendees.userId', 'firstName lastName email');

    if (!meeting) {
      throw new NotFoundError('Meeting');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'meeting.updated',
      entityType: 'Meeting',
      entityId: id,
      metadata: updates as Record<string, unknown>,
    });

    return meeting;
  }

  async updateStatus(
    id: string,
    organizationId: string,
    status: MeetingStatus,
    actorId: string
  ): Promise<MeetingDocument> {
    const meeting = await MeetingModel.findOneAndUpdate(
      { _id: id, organizationId },
      { $set: { status } },
      { new: true }
    )
      .populate('hostId', 'firstName lastName email')
      .populate('contactId', 'attributes');

    if (!meeting) {
      throw new NotFoundError('Meeting');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: `meeting.${status}`,
      entityType: 'Meeting',
      entityId: id,
    });

    return meeting;
  }

  async startMeeting(id: string, organizationId: string, actorId: string): Promise<MeetingDocument> {
    return this.updateStatus(id, organizationId, 'in_progress', actorId);
  }

  async completeMeeting(id: string, organizationId: string, actorId: string): Promise<MeetingDocument> {
    return this.updateStatus(id, organizationId, 'completed', actorId);
  }

  async cancelMeeting(id: string, organizationId: string, actorId: string): Promise<MeetingDocument> {
    return this.updateStatus(id, organizationId, 'cancelled', actorId);
  }

  async markNoShow(id: string, organizationId: string, actorId: string): Promise<MeetingDocument> {
    return this.updateStatus(id, organizationId, 'no_show', actorId);
  }

  async delete(id: string, organizationId: string, actorId: string): Promise<void> {
    const meeting = await MeetingModel.findOneAndDelete({ _id: id, organizationId });

    if (!meeting) {
      throw new NotFoundError('Meeting');
    }

    await auditService.log({
      organizationId,
      actorId,
      actorType: 'user',
      action: 'meeting.deleted',
      entityType: 'Meeting',
      entityId: id,
      metadata: { title: meeting.title },
    });
  }

  // ============ Stats ============

  async getCountsByStatus(organizationId: string, userId: string): Promise<Map<string, number>> {
    // Get user's teams for team-based filtering
    const userTeams = await TeamModel.find({
      organizationId,
      memberIds: userId,
      isActive: true,
    }).select('_id');
    const userTeamIds = userTeams.map(t => t._id);

    const match: any = {
      organizationId,
      $or: [
        { isPrivate: { $ne: true } },
        { hostId: userId },
        { 'attendees.userId': userId },
        ...(userTeamIds.length > 0 ? [{ teamId: { $in: userTeamIds } }] : []),
      ],
    };

    const result = await MeetingModel.aggregate([
      { $match: match },
      { $group: { _id: '$status', count: { $sum: 1 } } },
    ]);

    return new Map(result.map((r) => [r._id, r.count]));
  }

  async getTodaysMeetings(organizationId: string, userId: string): Promise<MeetingDocument[]> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const tomorrow = new Date(today);
    tomorrow.setDate(tomorrow.getDate() + 1);

    // Get user's teams for team-based filtering
    const userTeams = await TeamModel.find({
      organizationId,
      memberIds: userId,
      isActive: true,
    }).select('_id');
    const userTeamIds = userTeams.map(t => t._id);

    // Privacy filter
    const privacyFilter = {
      $or: [
        { isPrivate: { $ne: true } },
        { hostId: userId },
        { 'attendees.userId': userId },
        ...(userTeamIds.length > 0 ? [{ teamId: { $in: userTeamIds } }] : []),
      ],
    };

    const filter: any = {
      organizationId,
      startTime: { $gte: today, $lt: tomorrow },
      status: { $in: ['scheduled', 'in_progress'] },
      ...privacyFilter,
    };

    return MeetingModel.find(filter)
      .sort({ startTime: 1 })
      .populate('hostId', 'firstName lastName email')
      .populate('contactId', 'attributes')
      .populate('attendees.userId', 'firstName lastName email')
      .populate('teamId', 'name color');
  }
}

export const meetingService = new MeetingService();
