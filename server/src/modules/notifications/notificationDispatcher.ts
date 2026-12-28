import crypto from 'crypto';
import type {
  BroadcastCampaignRequest,
  BroadcastCampaignResponse,
  NotificationCategory,
} from '@rewritebot/shared';
import { prisma } from '../../database/prisma';
import { config } from '../../config';
import { getRedisClient } from '../../config/redis';
import { logger } from '../../config/logger';
import { sendEmailMessage, type MailStream } from '../mailer/mailer.transport';
import { buildCampaignEmail } from '../mailer/mailer.templates';

export interface EmailContent {
  subject: string;
  html: string;
  text: string;
  stream?: MailStream;
}

export interface DispatchUserEventInput {
  userId: string;
  category: NotificationCategory;
  eventKey: string;
  dedupeKey?: string;
  title: string;
  message: string;
  ctaLabel?: string;
  ctaUrl?: string;
  metadata?: Record<string, unknown>;
  channels?: {
    inApp?: boolean;
    email?: boolean;
  };
  forceEmail?: boolean;
  buildEmail?: (ctx: {
    name: string;
    email: string;
    unsubscribeUrl: string;
  }) => EmailContent;
}

function getApiBase(): string {
  return config.app.apiUrl.replace(/\/$/, '');
}

export function buildUnsubscribeUrl(token: string, category: 'quota' | 'update' | 'offer' | 'all'): string {
  return `${getApiBase()}/api/v1/notifications/unsubscribe?token=${encodeURIComponent(token)}&category=${encodeURIComponent(category)}`;
}

async function claimRedisDedupe(scope: string, ttlSeconds = 86400): Promise<boolean> {
  try {
    const redis = getRedisClient();
    if (redis.status !== 'ready') return true;
    const res = await redis.set(`dedupe:${scope}`, '1', 'EX', ttlSeconds, 'NX');
    return res === 'OK';
  } catch {
    return true;
  }
}

export async function ensureUserPreferencesWithToken(userId: string) {
  const existing = await prisma.userPreferences.findUnique({ where: { userId } });
  if (existing) {
    if (existing.unsubscribeToken) return existing;
    return prisma.userPreferences.update({
      where: { userId },
      data: { unsubscribeToken: crypto.randomBytes(24).toString('hex') },
    });
  }

  return prisma.userPreferences.create({
    data: {
      userId,
      defaultMode: 'standard',
      defaultLanguage: 'en',
      defaultSynonymLevel: 2,
      autoSave: true,
      theme: 'light',
      emailQuotaAlerts: true,
      emailProductUpdates: true,
      emailOffers: true,
      inAppNotifications: true,
      unsubscribeToken: crypto.randomBytes(24).toString('hex'),
    },
  });
}

function isEmailAllowedByPreference(
  category: NotificationCategory,
  prefs: {
    emailQuotaAlerts: boolean;
    emailProductUpdates: boolean;
    emailOffers: boolean;
  },
  forceEmail?: boolean
): boolean {
  if (forceEmail) return true;
  if (category === 'quota') return prefs.emailQuotaAlerts;
  if (category === 'update') return prefs.emailProductUpdates;
  if (category === 'offer') return prefs.emailOffers;
  return true;
}

export async function dispatchUserEvent(input: DispatchUserEventInput): Promise<void> {
  const wantInApp = input.channels?.inApp !== false;
  const wantEmail = Boolean(input.channels?.email && input.buildEmail);

  try {
    const user = await prisma.user.findUnique({
      where: { id: input.userId },
      select: { id: true, name: true, email: true },
    });
    if (!user) return;

    const prefs = await ensureUserPreferencesWithToken(user.id);
    const unsubCategory =
      input.category === 'quota'
        ? 'quota'
        : input.category === 'offer'
          ? 'offer'
          : input.category === 'update'
            ? 'update'
            : 'all';
    const unsubscribeUrl = buildUnsubscribeUrl(prefs.unsubscribeToken || '', unsubCategory);

    // 1. In-App Notification Channel
    if (wantInApp && prefs.inAppNotifications) {
      const inAppLockKey = input.dedupeKey ? `inapp:${user.id}:${input.dedupeKey}` : null;
      const canCreateInApp = inAppLockKey ? await claimRedisDedupe(inAppLockKey, 86400) : true;

      if (canCreateInApp) {
        try {
          await prisma.notification.create({
            data: {
              userId: user.id,
              category: input.category,
              eventKey: input.eventKey,
              dedupeKey: input.dedupeKey ?? null,
              title: input.title,
              message: input.message,
              ctaLabel: input.ctaLabel ?? null,
              ctaUrl: input.ctaUrl ?? null,
              metadata: (input.metadata as any) ?? undefined,
            },
          });
        } catch (err: any) {
          // Ignore unique dedupe conflict (P2002) safely
          if (err?.code !== 'P2002') {
            logger.warn(`Failed to create in-app notification (${input.eventKey}):`, err);
          }
        }
      }
    }

    // 2. Auto-Mailer Channel
    if (wantEmail && input.buildEmail) {
      const emailDedupeKey = input.dedupeKey ? `email:${input.dedupeKey}` : null;
      const emailLockKey = emailDedupeKey ? `mail:${user.email}:${emailDedupeKey}` : null;
      const canSendEmail = emailLockKey ? await claimRedisDedupe(emailLockKey, 86400) : true;

      if (!canSendEmail) return;

      if (emailDedupeKey) {
        const alreadyLogged = await prisma.emailDispatchLog.findFirst({
          where: { recipientEmail: user.email, dedupeKey: emailDedupeKey },
          select: { id: true },
        });
        if (alreadyLogged) return;
      }

      const content = input.buildEmail({
        name: user.name,
        email: user.email,
        unsubscribeUrl,
      });
      const stream: MailStream =
        content.stream || (input.category === 'offer' || input.category === 'update' ? 'marketing' : 'transactional');

      const allowed = isEmailAllowedByPreference(input.category, prefs, input.forceEmail);
      if (!allowed) {
        await prisma.emailDispatchLog
          .create({
            data: {
              userId: user.id,
              recipientEmail: user.email,
              stream,
              eventType: input.eventKey,
              dedupeKey: emailDedupeKey,
              subject: content.subject,
              status: 'skipped',
              provider: 'none',
              errorMessage: `User opted out of ${input.category} emails`,
            },
          })
          .catch(() => {});
        return;
      }

      const result = await sendEmailMessage({
        to: user.email,
        subject: content.subject,
        html: content.html,
        text: content.text,
        stream,
        unsubscribeUrl,
      });

      await prisma.emailDispatchLog
        .create({
          data: {
            userId: user.id,
            recipientEmail: user.email,
            stream,
            eventType: input.eventKey,
            dedupeKey: emailDedupeKey,
            subject: content.subject,
            status: result.sent ? 'sent' : 'failed',
            provider: result.provider,
            errorMessage: result.reason ?? null,
          },
        })
        .catch(() => {});
    }
  } catch (err) {
    logger.warn(`Notification dispatch error (${input.eventKey}) for user ${input.userId}:`, err);
  }
}

export async function broadcastCampaign(
  input: BroadcastCampaignRequest
): Promise<BroadcastCampaignResponse> {
  const batchSize = 50;
  const campaignId = `${Date.now().toString(36)}_${crypto.randomBytes(3).toString('hex')}`;
  const eventKey = `campaign.${input.category}.${campaignId}`;
  const now = new Date();

  const whereClause: any = {};
  if (input.audience === 'free') {
    whereClause.OR = [
      { planTier: 'free' },
      { planExpiresAt: { lt: now } },
    ];
  } else if (input.audience === 'paid') {
    whereClause.planTier = { in: ['pro', 'studio'] };
    whereClause.OR = [
      { planExpiresAt: null },
      { planExpiresAt: { gte: now } },
    ];
  }

  let totalMatched = 0;
  let inAppCreated = 0;
  let emailsSent = 0;
  let emailsSkippedOptOut = 0;
  let emailsFailed = 0;

  let cursorId: string | undefined;

  while (true) {
    const users = await prisma.user.findMany({
      where: whereClause,
      take: batchSize,
      ...(cursorId ? { skip: 1, cursor: { id: cursorId } } : {}),
      orderBy: { id: 'asc' },
      select: {
        id: true,
        name: true,
        email: true,
        userPreferences: true,
      },
    });

    if (users.length === 0) break;
    cursorId = users[users.length - 1].id;
    totalMatched += users.length;

    // Ensure preferences & tokens exist for all matched users in batch
    const prefsByUserId = new Map<
      string,
      {
        inAppNotifications: boolean;
        emailProductUpdates: boolean;
        emailOffers: boolean;
        unsubscribeToken: string;
      }
    >();

    for (const u of users) {
      if (u.userPreferences?.unsubscribeToken) {
        prefsByUserId.set(u.id, {
          inAppNotifications: u.userPreferences.inAppNotifications,
          emailProductUpdates: u.userPreferences.emailProductUpdates,
          emailOffers: u.userPreferences.emailOffers,
          unsubscribeToken: u.userPreferences.unsubscribeToken,
        });
      } else {
        const ensured = await ensureUserPreferencesWithToken(u.id);
        prefsByUserId.set(u.id, {
          inAppNotifications: ensured.inAppNotifications,
          emailProductUpdates: ensured.emailProductUpdates,
          emailOffers: ensured.emailOffers,
          unsubscribeToken: ensured.unsubscribeToken || '',
        });
      }
    }

    // 1. Batch In-App Notifications
    if (input.channels.inApp) {
      const inAppRows = users
        .filter((u) => prefsByUserId.get(u.id)?.inAppNotifications !== false)
        .map((u) => ({
          userId: u.id,
          category: input.category,
          eventKey,
          dedupeKey: `campaign_${campaignId}`,
          title: input.title,
          message: input.message,
          ctaLabel: input.ctaLabel?.trim() || null,
          ctaUrl: input.ctaUrl?.trim() || null,
          metadata: input.badgeText ? ({ badgeText: input.badgeText } as any) : undefined,
        }));

      if (inAppRows.length > 0) {
        const res = await prisma.notification.createMany({
          data: inAppRows,
          skipDuplicates: true,
        });
        inAppCreated += res.count;
      }
    }

    // 2. Pooled Bulk Email Sending (concurrency chunks of 6)
    if (input.channels.email) {
      const stream: MailStream = input.category === 'system' ? 'transactional' : 'marketing';
      const emailTasks = users.map((u) => async () => {
        const prefs = prefsByUserId.get(u.id)!;
        const allowed =
          input.category === 'system'
            ? true
            : input.category === 'offer'
              ? prefs.emailOffers
              : prefs.emailProductUpdates;

        const unsubscribeUrl = buildUnsubscribeUrl(
          prefs.unsubscribeToken,
          input.category === 'offer' ? 'offer' : input.category === 'update' ? 'update' : 'all'
        );

        const content = buildCampaignEmail({
          recipientName: u.name,
          category: input.category,
          badgeText: input.badgeText,
          title: input.title,
          message: input.message,
          ctaLabel: input.ctaLabel,
          ctaUrl: input.ctaUrl,
          unsubscribeUrl: stream === 'marketing' ? unsubscribeUrl : undefined,
        });

        if (!allowed) {
          emailsSkippedOptOut += 1;
          await prisma.emailDispatchLog
            .create({
              data: {
                userId: u.id,
                recipientEmail: u.email,
                stream,
                eventType: eventKey,
                dedupeKey: `email_${campaignId}`,
                subject: content.subject,
                status: 'skipped',
                provider: 'none',
                errorMessage: `Opted out of ${input.category} emails`,
              },
            })
            .catch(() => {});
          return;
        }

        const res = await sendEmailMessage({
          to: u.email,
          subject: content.subject,
          html: content.html,
          text: content.text,
          stream,
          unsubscribeUrl: stream === 'marketing' ? unsubscribeUrl : undefined,
        });

        if (res.sent) {
          emailsSent += 1;
        } else {
          emailsFailed += 1;
        }

        await prisma.emailDispatchLog
          .create({
            data: {
              userId: u.id,
              recipientEmail: u.email,
              stream,
              eventType: eventKey,
              dedupeKey: `email_${campaignId}`,
              subject: content.subject,
              status: res.sent ? 'sent' : 'failed',
              provider: res.provider,
              errorMessage: res.reason ?? null,
            },
          })
          .catch(() => {});
      });

      // Pacing: fast chunks for Resend API; gentler pacing for SMTP (especially consumer Gmail)
      const isResend = Boolean(config.email.resendApiKey);
      const concurrency = isResend ? 6 : 2;
      const delayMs = isResend ? 80 : 250;
      for (let i = 0; i < emailTasks.length; i += concurrency) {
        const chunk = emailTasks.slice(i, i + concurrency).map((fn) => fn());
        await Promise.allSettled(chunk);
        if (i + concurrency < emailTasks.length) {
          await new Promise((r) => setTimeout(r, delayMs));
        }
      }
    }
  }

  return {
    totalMatched,
    inAppCreated,
    emailsSent,
    emailsSkippedOptOut,
    emailsFailed,
  };
}
