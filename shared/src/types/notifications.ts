export type NotificationCategory = 'quota' | 'billing' | 'update' | 'offer' | 'system';

export interface NotificationItem {
  id: string;
  category: NotificationCategory;
  eventKey: string;
  title: string;
  message: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

export interface NotificationsListResponse {
  items: NotificationItem[];
  unreadCount: number;
  total: number;
}

export interface NotificationPreferencesDto {
  emailQuotaAlerts: boolean;
  emailProductUpdates: boolean;
  emailOffers: boolean;
  inAppNotifications: boolean;
}

export interface BroadcastCampaignRequest {
  category: 'update' | 'offer' | 'system';
  audience: 'all' | 'free' | 'paid';
  channels: {
    inApp: boolean;
    email: boolean;
  };
  badgeText?: string;
  title: string;
  message: string;
  ctaLabel?: string;
  ctaUrl?: string;
}

export interface BroadcastCampaignResponse {
  totalMatched: number;
  inAppCreated: number;
  emailsSent: number;
  emailsSkippedOptOut: number;
  emailsFailed: number;
}
