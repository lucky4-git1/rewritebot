import crypto from 'crypto';
import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { config } from '../../config';
import { ForbiddenError } from '../../utils/errors';
import { successResponse } from '../../utils/response';
import { validateSchema } from '../../utils/validation';
import { broadcastCampaign } from './notificationDispatcher';
import { notificationsService } from './notifications.service';

const preferencesSchema = z.object({
  emailQuotaAlerts: z.boolean().optional(),
  emailProductUpdates: z.boolean().optional(),
  emailOffers: z.boolean().optional(),
  inAppNotifications: z.boolean().optional(),
});

const broadcastSchema = z.object({
  category: z.enum(['update', 'offer', 'system']),
  audience: z.enum(['all', 'free', 'paid']).default('all'),
  channels: z.object({
    inApp: z.boolean(),
    email: z.boolean(),
  }),
  badgeText: z.string().max(40).optional(),
  title: z.string().min(2).max(160),
  message: z.string().min(4).max(4000),
  ctaLabel: z.string().max(60).optional(),
  ctaUrl: z
    .string()
    .max(300)
    .refine(
      (val) => {
        const trimmed = val.trim();
        if (!trimmed) return true;
        if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return true;
        return /^https?:\/\//i.test(trimmed);
      },
      { message: 'ctaUrl must be a relative app path (/...) or an http(s) URL' }
    )
    .optional(),
});

function isAdminAuthorized(request: FastifyRequest): boolean {
  const headerKey = String(request.headers['x-admin-key'] || '').trim();
  const configuredKey = config.admin.apiKey;
  if (configuredKey && headerKey) {
    const a = Buffer.from(headerKey, 'utf8');
    const b = Buffer.from(configuredKey, 'utf8');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }

  const userEmail = String((request as any).user?.email || '').trim().toLowerCase();
  if (userEmail && config.admin.emails.includes(userEmail)) {
    return true;
  }

  return false;
}

export class NotificationsController {
  async list(
    request: FastifyRequest<{ Querystring: { limit?: string } }>,
    reply: FastifyReply
  ): Promise<void> {
    const userId = (request as any).user?.id;
    const limit = parseInt(request.query?.limit || '30', 10) || 30;
    const data = await notificationsService.listForUser(userId, limit);
    successResponse(reply, data);
  }

  async markRead(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ): Promise<void> {
    const userId = (request as any).user?.id;
    const updated = await notificationsService.markAsRead(userId, request.params.id);
    successResponse(reply, updated);
  }

  async markUnread(
    request: FastifyRequest<{ Params: { id: string } }>,
    reply: FastifyReply
  ): Promise<void> {
    const userId = (request as any).user?.id;
    const updated = await notificationsService.markAsUnread(userId, request.params.id);
    successResponse(reply, updated);
  }

  async markAllRead(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = (request as any).user?.id;
    const result = await notificationsService.markAllAsRead(userId);
    successResponse(reply, result);
  }

  async getPreferences(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = (request as any).user?.id;
    const prefs = await notificationsService.getPreferences(userId);
    successResponse(reply, prefs);
  }

  async updatePreferences(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = (request as any).user?.id;
    const input = validateSchema(preferencesSchema, request.body);
    const prefs = await notificationsService.updatePreferences(userId, input);
    successResponse(reply, prefs);
  }

  async adminCheck(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userEmail = String((request as any).user?.email || '').toLowerCase();
    const isAdminByEmail = Boolean(userEmail && config.admin.emails.includes(userEmail));
    const hasConfiguredAdminAuth = Boolean(config.admin.apiKey || config.admin.emails.length > 0);
    successResponse(reply, {
      authorized: isAdminAuthorized(request),
      isAdminByEmail,
      hasConfiguredAdminAuth,
      requiresAdminKey: Boolean(config.admin.apiKey) && !isAdminByEmail,
    });
  }

  async broadcast(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    if (!isAdminAuthorized(request)) {
      throw new ForbiddenError(
        'Admin authorization required. Configure ADMIN_API_KEY or ADMIN_EMAILS on the server and provide a valid key or admin account.'
      );
    }

    const input = validateSchema(broadcastSchema, request.body);
    const result = await broadcastCampaign({
      category: input.category,
      audience: input.audience ?? 'all',
      channels: input.channels,
      badgeText: input.badgeText,
      title: input.title,
      message: input.message,
      ctaLabel: input.ctaLabel,
      ctaUrl: input.ctaUrl,
    });
    successResponse(reply, result, 201);
  }

  async unsubscribe(
    request: FastifyRequest<{ Querystring: { token?: string; category?: string } }>,
    reply: FastifyReply
  ): Promise<void> {
    const token = String(request.query?.token || '').trim();
    const rawCat = String(request.query?.category || 'all').trim();
    const category =
      rawCat === 'quota' || rawCat === 'update' || rawCat === 'offer' ? rawCat : 'all';

    if (!token) {
      reply.type('text/html').status(400).send(
        '<html><body style="font-family:sans-serif;padding:40px;background:#F7F3EB;color:#251F20;"><h2>Missing unsubscribe token</h2></body></html>'
      );
      return;
    }

    const { categoryLabel } = await notificationsService.unsubscribeByToken(token, category);
    const appUrl = config.app.url.replace(/\/$/, '');

    reply.type('text/html').status(200).send(`<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /><title>Preferences Updated — RewriteBot</title></head>
<body style="margin:0;padding:40px 16px;background:#F7F3EB;font-family:Inter,system-ui,sans-serif;color:#251F20;">
  <div style="max-width:480px;margin:0 auto;background:#FFFFFF;border:1px solid #E0D7CB;border-radius:16px;padding:32px;text-align:center;">
    <div style="display:inline-block;padding:6px 12px;border-radius:999px;background:#BAD797;color:#251F20;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.08em;">Updated</div>
    <h1 style="margin:16px 0 10px;font-size:22px;color:#670626;">You’ve been unsubscribed</h1>
    <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#5a5052;">
      You will no longer receive <strong>${categoryLabel}</strong> from RewriteBot Studio. Important billing receipts and account security notices remain active.
    </p>
    <a href="${appUrl}/app" style="display:inline-block;padding:10px 20px;border-radius:8px;background:#670626;color:#FAF6EF;text-decoration:none;font-size:13px;font-weight:700;">Return to RewriteBot</a>
  </div>
</body>
</html>`);
  }
}
