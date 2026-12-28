import type {
  NotificationCategory,
  NotificationItem,
  NotificationPreferencesDto,
  NotificationsListResponse,
} from '@rewritebot/shared';
import { prisma } from '../../database/prisma';
import { NotFoundError } from '../../utils/errors';
import { ensureUserPreferencesWithToken } from './notificationDispatcher';

export class NotificationsService {
  private mapNotification(n: {
    id: string;
    category: string;
    eventKey: string;
    title: string;
    message: string;
    ctaLabel: string | null;
    ctaUrl: string | null;
    isRead: boolean;
    readAt: Date | null;
    createdAt: Date;
  }): NotificationItem {
    return {
      id: n.id,
      category: (n.category as NotificationCategory) || 'system',
      eventKey: n.eventKey,
      title: n.title,
      message: n.message,
      ctaLabel: n.ctaLabel,
      ctaUrl: n.ctaUrl,
      isRead: n.isRead,
      readAt: n.readAt ? n.readAt.toISOString() : null,
      createdAt: n.createdAt.toISOString(),
    };
  }

  async listForUser(userId: string, limit = 30): Promise<NotificationsListResponse> {
    const safeLimit = Math.min(50, Math.max(1, limit));
    const [items, unreadCount, total] = await Promise.all([
      prisma.notification.findMany({
        where: { userId },
        orderBy: { createdAt: 'desc' },
        take: safeLimit,
      }),
      prisma.notification.count({
        where: { userId, isRead: false },
      }),
      prisma.notification.count({
        where: { userId },
      }),
    ]);

    return {
      items: items.map((n) => this.mapNotification(n)),
      unreadCount,
      total,
    };
  }

  async markAsRead(userId: string, notificationId: string): Promise<NotificationItem> {
    const existing = await prisma.notification.findUnique({
      where: { id: notificationId },
    });

    if (!existing || existing.userId !== userId) {
      throw new NotFoundError('Notification not found');
    }

    const updated = existing.isRead
      ? existing
      : await prisma.notification.update({
          where: { id: notificationId },
          data: { isRead: true, readAt: new Date() },
        });

    return this.mapNotification(updated);
  }

  async markAllAsRead(userId: string): Promise<{ updatedCount: number }> {
    const res = await prisma.notification.updateMany({
      where: { userId, isRead: false },
      data: { isRead: true, readAt: new Date() },
    });
    return { updatedCount: res.count };
  }

  async getPreferences(userId: string): Promise<NotificationPreferencesDto> {
    const prefs = await ensureUserPreferencesWithToken(userId);
    return {
      emailQuotaAlerts: prefs.emailQuotaAlerts,
      emailProductUpdates: prefs.emailProductUpdates,
      emailOffers: prefs.emailOffers,
      inAppNotifications: prefs.inAppNotifications,
    };
  }

  async updatePreferences(
    userId: string,
    updates: Partial<NotificationPreferencesDto>
  ): Promise<NotificationPreferencesDto> {
    await ensureUserPreferencesWithToken(userId);
    const updated = await prisma.userPreferences.update({
      where: { userId },
      data: {
        ...(typeof updates.emailQuotaAlerts === 'boolean'
          ? { emailQuotaAlerts: updates.emailQuotaAlerts }
          : {}),
        ...(typeof updates.emailProductUpdates === 'boolean'
          ? { emailProductUpdates: updates.emailProductUpdates }
          : {}),
        ...(typeof updates.emailOffers === 'boolean' ? { emailOffers: updates.emailOffers } : {}),
        ...(typeof updates.inAppNotifications === 'boolean'
          ? { inAppNotifications: updates.inAppNotifications }
          : {}),
      },
    });

    return {
      emailQuotaAlerts: updated.emailQuotaAlerts,
      emailProductUpdates: updated.emailProductUpdates,
      emailOffers: updated.emailOffers,
      inAppNotifications: updated.inAppNotifications,
    };
  }

  async unsubscribeByToken(
    token: string,
    category: 'quota' | 'update' | 'offer' | 'all'
  ): Promise<{ success: boolean; categoryLabel: string }> {
    const prefs = await prisma.userPreferences.findUnique({
      where: { unsubscribeToken: token },
    });

    if (!prefs) {
      throw new NotFoundError('Unsubscribe link is invalid or expired.');
    }

    const data: Record<string, boolean> = {};
    let categoryLabel = 'optional emails';

    if (category === 'quota') {
      data.emailQuotaAlerts = false;
      categoryLabel = 'quota limit alert emails';
    } else if (category === 'update') {
      data.emailProductUpdates = false;
      categoryLabel = 'product update emails';
    } else if (category === 'offer') {
      data.emailOffers = false;
      categoryLabel = 'special offer & promotion emails';
    } else {
      data.emailQuotaAlerts = false;
      data.emailProductUpdates = false;
      data.emailOffers = false;
      categoryLabel = 'all product updates, offers, and quota alert emails';
    }

    await prisma.userPreferences.update({
      where: { userId: prefs.userId },
      data,
    });

    return { success: true, categoryLabel };
  }
}

export const notificationsService = new NotificationsService();
