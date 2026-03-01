import mongoose, { Schema, Document } from 'mongoose';

export interface IChatChannel extends Document {
  organizationId: mongoose.Types.ObjectId;
  name: string;
  description?: string;
  type: 'public' | 'private' | 'direct';
  members: mongoose.Types.ObjectId[];
  createdBy: mongoose.Types.ObjectId;
  isArchived: boolean;
  lastMessageAt?: Date;
  createdAt: Date;
  updatedAt: Date;
}

export interface IChatMessage extends Document {
  organizationId: mongoose.Types.ObjectId;
  channelId: mongoose.Types.ObjectId;
  senderId: mongoose.Types.ObjectId;
  content: string;
  attachments?: Array<{
    name: string;
    url: string;
    type: string;
    size: number;
  }>;
  replyToId?: mongoose.Types.ObjectId;
  reactions?: Array<{
    emoji: string;
    users: mongoose.Types.ObjectId[];
  }>;
  isEdited: boolean;
  editedAt?: Date;
  isDeleted: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const ChatChannelSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 80,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 500,
    },
    type: {
      type: String,
      enum: ['public', 'private', 'direct'],
      default: 'public',
    },
    members: [{
      type: Schema.Types.ObjectId,
      ref: 'User',
    }],
    createdBy: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    isArchived: {
      type: Boolean,
      default: false,
    },
    lastMessageAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Compound index for organization channels
ChatChannelSchema.index({ organizationId: 1, name: 1 });
ChatChannelSchema.index({ organizationId: 1, type: 1 });
ChatChannelSchema.index({ members: 1 });

const ChatMessageSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    channelId: {
      type: Schema.Types.ObjectId,
      ref: 'ChatChannel',
      required: true,
      index: true,
    },
    senderId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    content: {
      type: String,
      default: '',
      maxlength: 10000,
    },
    attachments: [{
      name: { type: String },
      url: { type: String },
      type: { type: String },
      size: { type: Number },
      _id: false,
    }],
    replyToId: {
      type: Schema.Types.ObjectId,
      ref: 'ChatMessage',
    },
    reactions: [{
      emoji: String,
      users: [{
        type: Schema.Types.ObjectId,
        ref: 'User',
      }],
    }],
    isEdited: {
      type: Boolean,
      default: false,
    },
    editedAt: {
      type: Date,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (_doc, ret: any) => {
        ret.id = ret._id;
        delete ret.__v;
        return ret;
      },
    },
  }
);

// Index for fetching messages in a channel
ChatMessageSchema.index({ channelId: 1, createdAt: -1 });
ChatMessageSchema.index({ organizationId: 1, createdAt: -1 });

// Track when each user last read each channel
export interface IChatChannelRead extends Document {
  organizationId: mongoose.Types.ObjectId;
  channelId: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId;
  lastReadAt: Date;
}

const ChatChannelReadSchema = new Schema(
  {
    organizationId: {
      type: Schema.Types.ObjectId,
      ref: 'Organization',
      required: true,
      index: true,
    },
    channelId: {
      type: Schema.Types.ObjectId,
      ref: 'ChatChannel',
      required: true,
    },
    userId: {
      type: Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    lastReadAt: {
      type: Date,
      required: true,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

// Compound unique index for user-channel pair
ChatChannelReadSchema.index({ channelId: 1, userId: 1 }, { unique: true });
ChatChannelReadSchema.index({ organizationId: 1, userId: 1 });

export const ChatChannel = mongoose.model<IChatChannel>('ChatChannel', ChatChannelSchema);
export const ChatMessage = mongoose.model<IChatMessage>('ChatMessage', ChatMessageSchema);
export const ChatChannelRead = mongoose.model<IChatChannelRead>('ChatChannelRead', ChatChannelReadSchema);
