import { create } from 'zustand';

interface LatestSender {
  odId: string;
  firstName: string;
  lastName: string;
}

interface ChatState {
  unreadTotal: number;
  unreadByChannel: Record<string, number>;
  latestSenders: Record<string, LatestSender>;
  channelNames: Record<string, string>;
  setUnreadCounts: (
    total: number,
    byChannel: Record<string, number>,
    latestSenders?: Record<string, LatestSender>,
    channelNames?: Record<string, string>
  ) => void;
  markChannelRead: (channelId: string) => void;
  incrementUnread: (channelId: string) => void;
}

export const useChatStore = create<ChatState>((set) => ({
  unreadTotal: 0,
  unreadByChannel: {},
  latestSenders: {},
  channelNames: {},

  setUnreadCounts: (total, byChannel, latestSenders = {}, channelNames = {}) => {
    set({
      unreadTotal: total,
      unreadByChannel: byChannel,
      latestSenders,
      channelNames,
    });
  },

  markChannelRead: (channelId) => {
    set((state) => {
      const channelUnread = state.unreadByChannel[channelId] || 0;
      const newByChannel = { ...state.unreadByChannel };
      const newLatestSenders = { ...state.latestSenders };
      const newChannelNames = { ...state.channelNames };
      delete newByChannel[channelId];
      delete newLatestSenders[channelId];
      delete newChannelNames[channelId];
      return {
        unreadTotal: Math.max(0, state.unreadTotal - channelUnread),
        unreadByChannel: newByChannel,
        latestSenders: newLatestSenders,
        channelNames: newChannelNames,
      };
    });
  },

  incrementUnread: (channelId) => {
    set((state) => ({
      unreadTotal: state.unreadTotal + 1,
      unreadByChannel: {
        ...state.unreadByChannel,
        [channelId]: (state.unreadByChannel[channelId] || 0) + 1,
      },
    }));
  },
}));
