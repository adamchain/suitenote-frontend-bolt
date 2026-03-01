import mongoose from 'mongoose';
import { ChatChannel, ChatMessage, ChatChannelRead, IChatChannel, IChatMessage } from '../models/schemas/chatChannel.schema';
import { NotFoundError, ForbiddenError } from '../utils/errors';
import { notificationService } from './notification.service';

class ChatService {
  // ============ CHANNELS ============

  async createChannel(
    organizationId: string,
    data: {
      name: string;
      description?: string;
      type: 'public' | 'private' | 'direct';
      members?: string[];
    },
    createdBy: string
  ): Promise<IChatChannel> {
    const members = data.members || [];
    if (!members.includes(createdBy)) {
      members.push(createdBy);
    }

    const channel = await ChatChannel.create({
      organizationId: new mongoose.Types.ObjectId(organizationId),
      name: data.name,
      description: data.description,
      type: data.type,
      members: members.map(id => new mongoose.Types.ObjectId(id)),
      createdBy: new mongoose.Types.ObjectId(createdBy),
    });

    return channel.populate(['members', 'createdBy']);
  }

  async getChannels(
    organizationId: string,
    userId: string,
    type?: 'public' | 'private' | 'direct'
  ): Promise<IChatChannel[]> {
    const query: any = {
      organizationId: new mongoose.Types.ObjectId(organizationId),
      isArchived: false,
      $or: [
        { type: 'public' },
        { members: new mongoose.Types.ObjectId(userId) },
      ],
    };

    if (type) {
      query.type = type;
    }

    return ChatChannel.find(query)
      .populate('members', 'firstName lastName email')
      .populate('createdBy', 'firstName lastName')
      .sort({ lastMessageAt: -1, createdAt: -1 });
  }

  async getChannelById(
    channelId: string,
    organizationId: string,
    userId: string
  ): Promise<IChatChannel> {
    const channel = await ChatChannel.findOne({
      _id: new mongoose.Types.ObjectId(channelId),
      organizationId: new mongoose.Types.ObjectId(organizationId),
    })
      .populate('members', 'firstName lastName email')
      .populate('createdBy', 'firstName lastName');

    if (!channel) {
      throw new NotFoundError('Channel not found');
    }

    // Check access
    if (channel.type !== 'public') {
      const isMember = channel.members.some(
        (m: any) => m._id.toString() === userId
      );
      if (!isMember) {
        throw new ForbiddenError('You are not a member of this channel');
      }
    }

    return channel;
  }

  async getOrCreateDirectChannel(
    organizationId: string,
    userId: string,
    otherUserId: string
  ): Promise<IChatChannel> {
    // Look for existing direct channel
    const existing = await ChatChannel.findOne({
      organizationId: new mongoose.Types.ObjectId(organizationId),
      type: 'direct',
      members: {
        $all: [
          new mongoose.Types.ObjectId(userId),
          new mongoose.Types.ObjectId(otherUserId),
        ],
        $size: 2,
      },
    }).populate('members', 'firstName lastName email');

    if (existing) {
      return existing;
    }

    // Create new direct channel
    return this.createChannel(
      organizationId,
      {
        name: 'Direct Message',
        type: 'direct',
        members: [userId, otherUserId],
      },
      userId
    );
  }

  async addMemberToChannel(
    channelId: string,
    organizationId: string,
    userId: string,
    addedBy: string
  ): Promise<IChatChannel> {
    const channel = await ChatChannel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(channelId),
        organizationId: new mongoose.Types.ObjectId(organizationId),
        type: { $ne: 'direct' },
      },
      {
        $addToSet: { members: new mongoose.Types.ObjectId(userId) },
      },
      { new: true }
    ).populate('members', 'firstName lastName email');

    if (!channel) {
      throw new NotFoundError('Channel not found');
    }

    // Send notification to the added user
    this.sendChannelInviteNotification(organizationId, channel, userId, addedBy).catch(err => {
      console.error('[ChatService] Failed to send channel invite notification:', err);
    });

    return channel;
  }

  private async sendChannelInviteNotification(
    organizationId: string,
    channel: IChatChannel,
    addedUserId: string,
    addedByUserId: string
  ): Promise<void> {
    // Get the user who added them
    const { UserModel } = await import('../models/schemas/user.schema');
    const addedBy = await UserModel.findById(addedByUserId).select('firstName lastName');
    const addedByName = addedBy ? `${addedBy.firstName} ${addedBy.lastName}` : 'Someone';

    await notificationService.send({
      organizationId,
      userId: addedUserId,
      type: 'chat_message_received',
      title: `You've been added to #${channel.name}`,
      message: `${addedByName} added you to the channel #${channel.name}`,
      entityType: 'chat_channel',
      entityId: channel._id.toString(),
      link: `/messages?channel=${channel._id}`,
      triggeredBy: addedByUserId,
      forceEmail: true,
      forceInApp: true,
    });
  }

  async removeMemberFromChannel(
    channelId: string,
    organizationId: string,
    userId: string
  ): Promise<IChatChannel> {
    const channel = await ChatChannel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(channelId),
        organizationId: new mongoose.Types.ObjectId(organizationId),
        type: { $ne: 'direct' },
      },
      {
        $pull: { members: new mongoose.Types.ObjectId(userId) },
      },
      { new: true }
    ).populate('members', 'firstName lastName email');

    if (!channel) {
      throw new NotFoundError('Channel not found');
    }

    return channel;
  }

  async archiveChannel(
    channelId: string,
    organizationId: string
  ): Promise<IChatChannel> {
    const channel = await ChatChannel.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(channelId),
        organizationId: new mongoose.Types.ObjectId(organizationId),
      },
      { isArchived: true },
      { new: true }
    );

    if (!channel) {
      throw new NotFoundError('Channel not found');
    }

    return channel;
  }

  // ============ MESSAGES ============

  async sendMessage(
    organizationId: string,
    channelId: string,
    senderId: string,
    data: {
      content: string;
      replyToId?: string;
      attachments?: Array<{ name: string; url: string; type: string; size: number }>;
    }
  ): Promise<IChatMessage> {
    // Verify channel access and get channel details
    const channel = await this.getChannelById(channelId, organizationId, senderId);

    const message = await ChatMessage.create({
      organizationId: new mongoose.Types.ObjectId(organizationId),
      channelId: new mongoose.Types.ObjectId(channelId),
      senderId: new mongoose.Types.ObjectId(senderId),
      content: data.content,
      replyToId: data.replyToId ? new mongoose.Types.ObjectId(data.replyToId) : undefined,
      attachments: data.attachments,
    });

    // Update channel's last message timestamp
    await ChatChannel.updateOne(
      { _id: new mongoose.Types.ObjectId(channelId) },
      { lastMessageAt: new Date() }
    );

    const populatedMessage = await message.populate('senderId', 'firstName lastName email');

    // Send notifications to channel members (excluding sender)
    this.sendMessageNotifications(organizationId, channel, populatedMessage, senderId).catch(err => {
      console.error('[ChatService] Failed to send message notifications:', err);
    });

    return populatedMessage;
  }

  private async sendMessageNotifications(
    organizationId: string,
    channel: IChatChannel,
    message: IChatMessage,
    senderId: string
  ): Promise<void> {
    const sender = message.senderId as any; // Already populated
    const senderName = `${sender.firstName} ${sender.lastName}`;

    // Get all members except the sender
    const recipientIds = channel.members
      .map((m: any) => m._id?.toString() || m.toString())
      .filter((id: string) => id !== senderId);

    if (recipientIds.length === 0) return;

    // Determine notification type based on channel type
    const notificationType = channel.type === 'direct' ? 'chat_direct_message' : 'chat_message_received';

    // Create notification message
    const messagePreview = message.content.length > 100
      ? message.content.substring(0, 100) + '...'
      : message.content;

    const title = channel.type === 'direct'
      ? `New message from ${senderName}`
      : `New message in #${channel.name}`;

    const notificationMessage = channel.type === 'direct'
      ? messagePreview || (message.attachments?.length ? `${senderName} sent ${message.attachments.length} attachment(s)` : 'New message')
      : `${senderName}: ${messagePreview || (message.attachments?.length ? `sent ${message.attachments.length} attachment(s)` : 'sent a message')}`;

    // Send notification to each recipient
    await notificationService.sendBulk({
      organizationId,
      userIds: recipientIds,
      type: notificationType,
      title,
      message: notificationMessage,
      entityType: 'chat_channel',
      entityId: channel._id.toString(),
      link: `/messages?channel=${channel._id}`,
      triggeredBy: senderId,
    });
  }

  async getMessages(
    organizationId: string,
    channelId: string,
    userId: string,
    options: {
      limit?: number;
      before?: string;
      after?: string;
    } = {}
  ): Promise<IChatMessage[]> {
    // Verify channel access
    await this.getChannelById(channelId, organizationId, userId);

    const query: any = {
      channelId: new mongoose.Types.ObjectId(channelId),
      isDeleted: false,
    };

    if (options.before) {
      query.createdAt = { $lt: new Date(options.before) };
    }

    if (options.after) {
      query.createdAt = { ...query.createdAt, $gt: new Date(options.after) };
    }

    const messages = await ChatMessage.find(query)
      .populate('senderId', 'firstName lastName email')
      .populate('replyToId')
      .sort({ createdAt: -1 })
      .limit(options.limit || 50);

    return messages.reverse();
  }

  async editMessage(
    messageId: string,
    organizationId: string,
    userId: string,
    content: string
  ): Promise<IChatMessage> {
    const message = await ChatMessage.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(messageId),
        organizationId: new mongoose.Types.ObjectId(organizationId),
        senderId: new mongoose.Types.ObjectId(userId),
      },
      {
        content,
        isEdited: true,
        editedAt: new Date(),
      },
      { new: true }
    ).populate('senderId', 'firstName lastName email');

    if (!message) {
      throw new NotFoundError('Message not found or you are not the sender');
    }

    return message;
  }

  async deleteMessage(
    messageId: string,
    organizationId: string,
    userId: string
  ): Promise<void> {
    const result = await ChatMessage.updateOne(
      {
        _id: new mongoose.Types.ObjectId(messageId),
        organizationId: new mongoose.Types.ObjectId(organizationId),
        senderId: new mongoose.Types.ObjectId(userId),
      },
      { isDeleted: true }
    );

    if (result.matchedCount === 0) {
      throw new NotFoundError('Message not found or you are not the sender');
    }
  }

  async addReaction(
    messageId: string,
    organizationId: string,
    userId: string,
    emoji: string
  ): Promise<IChatMessage> {
    // First, try to add user to existing reaction
    let message = await ChatMessage.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(messageId),
        organizationId: new mongoose.Types.ObjectId(organizationId),
        'reactions.emoji': emoji,
      },
      {
        $addToSet: { 'reactions.$.users': new mongoose.Types.ObjectId(userId) },
      },
      { new: true }
    ).populate('senderId', 'firstName lastName email');

    // If emoji doesn't exist, create new reaction
    if (!message) {
      message = await ChatMessage.findOneAndUpdate(
        {
          _id: new mongoose.Types.ObjectId(messageId),
          organizationId: new mongoose.Types.ObjectId(organizationId),
        },
        {
          $push: {
            reactions: {
              emoji,
              users: [new mongoose.Types.ObjectId(userId)],
            },
          },
        },
        { new: true }
      ).populate('senderId', 'firstName lastName email');
    }

    if (!message) {
      throw new NotFoundError('Message not found');
    }

    return message;
  }

  async removeReaction(
    messageId: string,
    organizationId: string,
    userId: string,
    emoji: string
  ): Promise<IChatMessage> {
    const message = await ChatMessage.findOneAndUpdate(
      {
        _id: new mongoose.Types.ObjectId(messageId),
        organizationId: new mongoose.Types.ObjectId(organizationId),
        'reactions.emoji': emoji,
      },
      {
        $pull: { 'reactions.$.users': new mongoose.Types.ObjectId(userId) },
      },
      { new: true }
    ).populate('senderId', 'firstName lastName email');

    if (!message) {
      throw new NotFoundError('Message not found');
    }

    // Clean up empty reaction arrays
    await ChatMessage.updateOne(
      { _id: new mongoose.Types.ObjectId(messageId) },
      { $pull: { reactions: { users: { $size: 0 } } } }
    );

    return message;
  }

  // ============ UNREAD COUNTS ============

  async getUnreadCounts(
    organizationId: string,
    userId: string
  ): Promise<{
    total: number;
    channels: Record<string, number>;
    latestSenders: Record<string, { odId: string; firstName: string; lastName: string }>;
    channelNames: Record<string, string>;
  }> {
    const userObjectId = new mongoose.Types.ObjectId(userId);
    const orgObjectId = new mongoose.Types.ObjectId(organizationId);

    // Get all channels user has access to
    const channels = await ChatChannel.find({
      organizationId: orgObjectId,
      isArchived: false,
      $or: [
        { type: 'public' },
        { members: userObjectId },
      ],
    }).select('_id name');

    const channelIds = channels.map(c => c._id);

    // Get last read timestamps for each channel
    const readRecords = await ChatChannelRead.find({
      organizationId: orgObjectId,
      userId: userObjectId,
      channelId: { $in: channelIds },
    });

    const lastReadMap = new Map<string, Date>();
    for (const record of readRecords) {
      lastReadMap.set(record.channelId.toString(), record.lastReadAt);
    }

    // Count unread messages per channel and get latest sender
    const unreadByChannel: Record<string, number> = {};
    const latestSenders: Record<string, { odId: string; firstName: string; lastName: string }> = {};
    const channelNames: Record<string, string> = {};
    let total = 0;

    for (const channel of channels) {
      const channelId = channel._id.toString();
      const lastRead = lastReadMap.get(channelId);

      const query: any = {
        channelId: channel._id,
        isDeleted: false,
        senderId: { $ne: userObjectId }, // Don't count own messages as unread
      };

      if (lastRead) {
        query.createdAt = { $gt: lastRead };
      }

      const count = await ChatMessage.countDocuments(query);
      if (count > 0) {
        unreadByChannel[channelId] = count;
        total += count;
        channelNames[channelId] = channel.name;

        // Get the latest unread message sender
        const latestMessage = await ChatMessage.findOne(query)
          .sort({ createdAt: -1 })
          .populate('senderId', 'firstName lastName')
          .lean();

        if (latestMessage?.senderId && typeof latestMessage.senderId === 'object') {
          const sender = latestMessage.senderId as any;
          latestSenders[channelId] = {
            odId: sender._id.toString(),
            firstName: sender.firstName || '',
            lastName: sender.lastName || '',
          };
        }
      }
    }

    return { total, channels: unreadByChannel, latestSenders, channelNames };
  }

  async markChannelAsRead(
    organizationId: string,
    channelId: string,
    userId: string
  ): Promise<void> {
    // Verify channel access first
    await this.getChannelById(channelId, organizationId, userId);

    await ChatChannelRead.findOneAndUpdate(
      {
        organizationId: new mongoose.Types.ObjectId(organizationId),
        channelId: new mongoose.Types.ObjectId(channelId),
        userId: new mongoose.Types.ObjectId(userId),
      },
      {
        lastReadAt: new Date(),
      },
      { upsert: true }
    );
  }
}

export const chatService = new ChatService();
