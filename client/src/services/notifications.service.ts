import type {
  BroadcastCampaignRequest,
  BroadcastCampaignResponse,
  NotificationItem,
  NotificationPreferencesDto,
  NotificationsListResponse,
} from '@rewritebot/shared';
import { apiClient } from './api';

export interface AdminCheckResponse {
  authorized: boolean;
  isAdminByEmail: boolean;
  hasConfiguredAdminAuth: boolean;
  requiresAdminKey: boolean;
}

export const notificationsService = {
  async getNotifications(limit = 30): Promise<NotificationsListResponse> {
    return apiClient.get<NotificationsListResponse>(`/notifications?limit=${limit}`);
  },

  async markRead(id: string): Promise<NotificationItem> {
    return apiClient.patch<NotificationItem>(`/notifications/${id}/read`, {});
  },

  async markUnread(id: string): Promise<NotificationItem> {
    return apiClient.patch<NotificationItem>(`/notifications/${id}/unread`, {});
  },

  async markAllRead(): Promise<{ updatedCount: number }> {
    return apiClient.post<{ updatedCount: number }>('/notifications/read-all', {});
  },

  async getPreferences(): Promise<NotificationPreferencesDto> {
    return apiClient.get<NotificationPreferencesDto>('/notifications/preferences');
  },

  async updatePreferences(
    updates: Partial<NotificationPreferencesDto>
  ): Promise<NotificationPreferencesDto> {
    return apiClient.patch<NotificationPreferencesDto>('/notifications/preferences', updates);
  },

  async checkAdminAccess(adminKey?: string): Promise<AdminCheckResponse> {
    const config = adminKey ? { headers: { 'x-admin-key': adminKey } } : {};
    return apiClient.get<AdminCheckResponse>('/notifications/admin-check', config);
  },

  async broadcastCampaign(
    payload: BroadcastCampaignRequest,
    adminKey?: string
  ): Promise<BroadcastCampaignResponse> {
    const config = adminKey ? { headers: { 'x-admin-key': adminKey } } : {};
    return apiClient.post<BroadcastCampaignResponse>('/notifications/broadcast', payload, config);
  },
};
