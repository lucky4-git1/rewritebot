import { create } from 'zustand';
import type { NotificationItem, NotificationPreferencesDto } from '@rewritebot/shared';
import { notificationsService } from '../services/notifications.service';

interface NotificationsState {
  items: NotificationItem[];
  unreadCount: number;
  preferences: NotificationPreferencesDto | null;
  isLoading: boolean;
  lastFetchedAt: number;
  fetchNotifications: () => Promise<void>;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  fetchPreferences: () => Promise<void>;
  updatePreferences: (updates: Partial<NotificationPreferencesDto>) => Promise<void>;
  reset: () => void;
}

export const useNotificationsStore = create<NotificationsState>((set, get) => ({
  items: [],
  unreadCount: 0,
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
    const target = prev.find((n) => n.id === id);
    if (!target || target.isRead) return;

    // Optimistic update
    set((state) => ({
      items: state.items.map((n) => (n.id === id ? { ...n, isRead: true } : n)),
      unreadCount: Math.max(0, state.unreadCount - 1),
    }));

    try {
      await notificationsService.markRead(id);
    } catch {
      // Revert quietly if failed
      set({
        items: prev,
        unreadCount: prev.filter((n) => !n.isRead).length,
      });
    }
  },

  markAllAsRead: async () => {
    const prev = get().items;
    set((state) => ({
      items: state.items.map((n) => ({ ...n, isRead: true })),
      unreadCount: 0,
    }));

    try {
      await notificationsService.markAllRead();
    } catch {
      set({
        items: prev,
        unreadCount: prev.filter((n) => !n.isRead).length,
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

  reset: () => set({ items: [], unreadCount: 0, preferences: null, isLoading: false, lastFetchedAt: 0 }),
}));
