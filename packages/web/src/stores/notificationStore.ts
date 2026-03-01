import { create } from 'zustand';

export type NotificationType = 'success' | 'error' | 'warning' | 'info';

export interface Notification {
  id: string;
  type: NotificationType;
  title?: string;
  message: string;
  duration?: number; // 0 for no auto-dismiss
}

interface NotificationState {
  notifications: Notification[];
  recentMessages: Map<string, number>; // message hash -> timestamp for deduplication
  addNotification: (notification: Omit<Notification, 'id'>) => void;
  removeNotification: (id: string) => void;
  clearAll: () => void;
}

// Deduplication window in milliseconds (don't show same message twice within this period)
const DEDUP_WINDOW_MS = 3000;

export const useNotificationStore = create<NotificationState>((set, get) => ({
  notifications: [],
  recentMessages: new Map(),

  addNotification: (notification) => {
    const now = Date.now();
    const messageKey = `${notification.type}:${notification.message}:${notification.title || ''}`;

    // Check if we've shown this exact message recently
    const lastShown = get().recentMessages.get(messageKey);
    if (lastShown && now - lastShown < DEDUP_WINDOW_MS) {
      // Skip duplicate notification
      return;
    }

    const id = `${now}-${Math.random().toString(36).substr(2, 9)}`;

    set((state) => {
      // Clean up old entries from recentMessages (older than dedup window)
      const cleanedRecent = new Map(state.recentMessages);
      for (const [key, timestamp] of cleanedRecent) {
        if (now - timestamp > DEDUP_WINDOW_MS) {
          cleanedRecent.delete(key);
        }
      }
      // Add new message timestamp
      cleanedRecent.set(messageKey, now);

      return {
        notifications: [...state.notifications, { ...notification, id }],
        recentMessages: cleanedRecent,
      };
    });
  },

  removeNotification: (id) => {
    set((state) => ({
      notifications: state.notifications.filter((n) => n.id !== id),
    }));
  },

  clearAll: () => {
    set({ notifications: [], recentMessages: new Map() });
  },
}));

// Helper functions for common notifications
export const toast = {
  success: (message: string, title?: string) => {
    useNotificationStore.getState().addNotification({ type: 'success', message, title, duration: 4000 });
  },
  error: (message: string, title?: string) => {
    // Auto-dismiss errors after 6 seconds (longer than success for visibility)
    useNotificationStore.getState().addNotification({ type: 'error', message, title, duration: 6000 });
  },
  warning: (message: string, title?: string) => {
    useNotificationStore.getState().addNotification({ type: 'warning', message, title, duration: 5000 });
  },
  info: (message: string, title?: string) => {
    useNotificationStore.getState().addNotification({ type: 'info', message, title, duration: 4000 });
  },
};
