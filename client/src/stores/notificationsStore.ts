import { create } from 'zustand';
import type { NotificationItem, NotificationPreferencesDto } from '@rewritebot/shared';
import { notificationsService } from '../services/notifications.service';

interface NotificationsState {
  items: NotificationItem[];
  unreadCount: number;
  lastCleared: NotificationItem | null;
  preferences: NotificationPreferencesDto | null;
  isLoading: boolean;
  lastFetchedAt: number;
  fetchNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  undoLastCleared: () => Promise<void>;
  dismissUndo: () => void;
  markAllAsRead: () => Promise<void>;
  fetchPreferences: () => Promise<void>;
  updatePreferences: (updates: Partial<NotificationPreferencesDto>) => Promise<void>;
  reset: () => void;
}

export const useNotificationsStore = create<NotificationsState>((set, get) => ({
  items: [],
  unreadCount: 0,
  lastCleared: null,
  preferences: null,
  isLoading: false,
  lastFetchedAt: 0,

  fetchNotifications: async () => {
    try {
      set({ isLoading: true });
      const data = await notificationsService.getNotifications(30);
      set({
        items: data.items || [],
        unreadCount: data.unreadCount || 0,
        isLoading: false,
        lastFetchedAt: Date.now(),
      });
    } catch {
      set({ isLoading: false });
    }
  },

  markAsRead: async (id: string) => {
    const prev = get().items;
    const prevUnread = get().unreadCount;
    const target = prev.find((n) => n.id === id);
    if (!target) return;

    // Clear immediately on read from the active inbox
    set((state) => ({
      items: state.items.filter((n) => n.id !== id),
      unreadCount: Math.max(0, state.unreadCount - (target.isRead ? 0 : 1)),
      lastCleared: target,
    }));

    try {
      await notificationsService.markRead(id);
    } catch {
      // Revert quietly if failed
      set({
        items: prev,
        unreadCount: prevUnread,
        lastCleared: null,
      });
    }
  },

  undoLastCleared: async () => {
    const target = get().lastCleared;
    if (!target) return;

    const prev = get().items;
    const prevUnread = get().unreadCount;

    set((state) => {
      if (state.items.some((n) => n.id === target.id)) {
        return { lastCleared: null };
      }
      const restored = [{ ...target, isRead: false, readAt: null }, ...state.items].sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      return {
        items: restored,
        unreadCount: state.unreadCount + 1,
        lastCleared: null,
      };
    });

    try {
      await notificationsService.markUnread(target.id);
    } catch {
      set({ items: prev, unreadCount: prevUnread });
    }
  },

  dismissUndo: () => set({ lastCleared: null }),

  markAllAsRead: async () => {
    const prev = get().items;
    const prevUnread = get().unreadCount;
    set({
      items: [],
      unreadCount: 0,
      lastCleared: null,
    });

    try {
      await notificationsService.markAllRead();
    } catch {
      set({
        items: prev,
        unreadCount: prevUnread,
      });
    }
  },

  fetchPreferences: async () => {
    try {
      const prefs = await notificationsService.getPreferences();
      set({ preferences: prefs });
    } catch {
      // Ignore silently
    }
  },

  updatePreferences: async (updates: Partial<NotificationPreferencesDto>) => {
    const prev = get().preferences;
    if (prev) {
      set({ preferences: { ...prev, ...updates } });
    }
    try {
      const saved = await notificationsService.updatePreferences(updates);
      set({ preferences: saved });
    } catch {
      if (prev) set({ preferences: prev });
    }
  },

  reset: () =>
    set({
      items: [],
      unreadCount: 0,
      lastCleared: null,
      preferences: null,
      isLoading: false,
      lastFetchedAt: 0,
    }),
}));
