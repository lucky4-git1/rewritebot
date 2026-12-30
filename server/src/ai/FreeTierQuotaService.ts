import { Provider } from '@prisma/client';
import { prisma } from '../database/prisma';
import { config, resolveCloudflareModelId } from '../config';
import { getRedisClient } from '../config/redis';
import { logger } from '../config/logger';
import { RateLimitError, ValidationError } from '../utils/errors';
import { resolveEffectivePlan } from '../modules/billing/billing.plans';
import { dispatchUserEvent } from '../modules/notifications/notificationDispatcher';
import { buildQuotaAlertEmail } from '../modules/mailer/mailer.templates';

export interface FreeTierQuotaStatus {
  enabled: boolean;
  used: number;
  limit: number;
  remaining: number;
  resetAt: string;
  model: string;
}

const BUILT_IN_FREE_PROVIDER_NAME = 'RewriteBot Free (Llama 3.3 70B)';
const LEGACY_FREE_PROVIDER_NAMES = new Set([
  'RewriteBot Free (Qwen3 30B)',
  'Llama 3.3 70B',
]);

interface StoredQuotaState {
  dayKey?: string;
  used?: number;
}

/**
 * Manages the built-in zero-setup Cloudflare Workers AI free tier
 * and enforces per-user daily Redis quotas so non-technical users
 * can use RewriteBot immediately without providing API keys.
 */
export class FreeTierQuotaService {
  private getUtcDayInfo(): { dayKey: string; ttlSeconds: number; resetAt: string } {
    const now = new Date();
    const dayKey = now.toISOString().slice(0, 10); // YYYY-MM-DD in UTC

    const nextMidnight = new Date(Date.UTC(
      now.getUTCFullYear(),
      now.getUTCMonth(),
      now.getUTCDate() + 1,
      0, 0, 0, 0
    ));
    const ttlSeconds = Math.max(60, Math.ceil((nextMidnight.getTime() - now.getTime()) / 1000));

    return {
      dayKey,
      ttlSeconds,
      resetAt: nextMidnight.toISOString(),
    };
  }

  private getRedisQuotaKey(userId: string, dayKey: string): string {
    return `freequota:${userId}:${dayKey}`;
  }

  /**
   * Determine if a provider record is using the server-managed free tier
   */
  isManagedFreeRecord(provider: { type: string; options?: unknown }, hasEncryptedKey: boolean): boolean {
    if (provider.type !== 'cloudflare') {
      return false;
    }
    if (hasEncryptedKey) {
      return false;
    }
    const opts = (provider.options as Record<string, unknown> | null) || {};
    return opts.managedFree === true || !opts.hasCustomKey;
  }

  /**
   * Check whether Redis is actively connected and ready for commands without queuing.
   */
  private isRedisReady(): boolean {
    try {
      const redis = getRedisClient();
      return redis.status === 'ready';
    } catch {
      return false;
    }
  }

  /**
   * Read per-day usage stored in Postgres provider.options when Redis is unavailable.
   */
  private async getPostgresQuotaUsed(userId: string, dayKey: string): Promise<number> {
    const cloudflareProviders = await prisma.provider.findMany({
      where: { userId, type: 'cloudflare' },
      include: { credentials: { select: { id: true } } },
      orderBy: { createdAt: 'asc' },
    });

    const managed = cloudflareProviders.find((p) =>
      this.isManagedFreeRecord(p, Boolean(p.credentials?.id))
    );

    if (managed) {
      const opts = (managed.options as Record<string, unknown> | null) || {};
      const quota = (opts.freeTierQuota as StoredQuotaState | undefined) || {};
      if (quota.dayKey === dayKey) {
        return Math.max(0, Number(quota.used) || 0);
      }
      return 0;
    }

    const startOfUtcDay = new Date(`${dayKey}T00:00:00.000Z`);
    return prisma.historyEvent.count({
      where: {
        userId,
        createdAt: { gte: startOfUtcDay },
        provider: { type: 'cloudflare' },
      },
    });
  }

  /**
   * Atomically enforce and increment per-day usage in Postgres provider.options.
   */
  private async consumePostgresQuota(userId: string, dayKey: string, limit: number): Promise<number> {
    return prisma.$transaction(async (tx) => {
      const rows = await tx.$queryRaw<Array<{ id: string; options: unknown }>>`
        SELECT id, options
        FROM providers
        WHERE user_id = ${userId} AND type = 'cloudflare'
        ORDER BY created_at ASC
        FOR UPDATE
      `;

      const rowIds = rows.map((r) => r.id);
      const creds = rowIds.length > 0
        ? await tx.providerCredentials.findMany({
            where: { providerId: { in: rowIds } },
            select: { providerId: true },
          })
        : [];
      const credSet = new Set(creds.map((c) => c.providerId));

      const managed = rows.find((r) =>
        this.isManagedFreeRecord({ type: 'cloudflare', options: r.options }, credSet.has(r.id))
      );

      if (!managed) {
        const startOfUtcDay = new Date(`${dayKey}T00:00:00.000Z`);
        const count = await tx.historyEvent.count({
          where: {
            userId,
            createdAt: { gte: startOfUtcDay },
            provider: { type: 'cloudflare' },
          },
        });
        if (count >= limit) {
          throw new RateLimitError(
            `Daily free tier limit reached (${limit}/${limit} requests). Your allowance resets at 00:00 UTC — or add your own free Groq/OpenRouter/Cloudflare key under AI Providers for unlimited access.`
          );
        }
        return count + 1;
      }

      const opts = ((managed.options as Record<string, unknown> | null) || {});
      const quota = (opts.freeTierQuota as StoredQuotaState | undefined) || {};
      const currentCount = quota.dayKey === dayKey ? Math.max(0, Number(quota.used) || 0) : 0;

      if (currentCount >= limit) {
        throw new RateLimitError(
          `Daily free tier limit reached (${limit}/${limit} requests). Your allowance resets at 00:00 UTC — or add your own free Groq/OpenRouter/Cloudflare key under AI Providers for unlimited access.`
        );
      }

      const nextCount = currentCount + 1;
      await tx.provider.update({
        where: { id: managed.id },
        data: {
          options: {
            ...opts,
            managedFree: true,
            freeTierQuota: {
              dayKey,
              used: nextCount,
            },
          } as any,
        },
      });

      return nextCount;
    });
  }

  /**
   * Resolve user's daily managed request allowance from their active subscription plan.
   */
  private async getUserDailyLimit(userId?: string): Promise<number> {
    if (!userId) return config.cloudflare.dailyUserLimit;
    try {
      const user = await prisma.user.findUnique({
        where: { id: userId },
        select: { planTier: true, planExpiresAt: true },
      });
      return resolveEffectivePlan(user?.planTier, user?.planExpiresAt).dailyManagedLimit;
    } catch {
      return config.cloudflare.dailyUserLimit;
    }
  }

  /**
   * Get current daily free tier quota status for a user
   */
  async getQuotaStatus(userId?: string): Promise<FreeTierQuotaStatus> {
    const { dayKey, resetAt } = this.getUtcDayInfo();
    const limit = await this.getUserDailyLimit(userId);
    const enabled = config.cloudflare.isConfigured;

    if (!userId || !enabled) {
      return {
        enabled,
        used: 0,
        limit,
        remaining: enabled ? limit : 0,
        resetAt,
        model: resolveCloudflareModelId(config.cloudflare.defaultModel),
      };
    }

    if (this.isRedisReady()) {
      try {
        const redis = getRedisClient();
        const raw = await redis.get(this.getRedisQuotaKey(userId, dayKey));
        if (raw !== null) {
          const used = Math.max(0, parseInt(raw, 10) || 0);
          return {
            enabled,
            used,
            limit,
            remaining: Math.max(0, limit - used),
            resetAt,
            model: resolveCloudflareModelId(config.cloudflare.defaultModel),
          };
        }
      } catch (error) {
        logger.warn('Failed to fetch free tier quota from Redis (falling back to Postgres):', error);
      }
    }

    try {
      const used = await this.getPostgresQuotaUsed(userId, dayKey);
      return {
        enabled,
        used,
        limit,
        remaining: Math.max(0, limit - used),
        resetAt,
        model: resolveCloudflareModelId(config.cloudflare.defaultModel),
      };
    } catch (error) {
      logger.warn('Failed to fetch free tier quota from Postgres:', error);
      return {
        enabled,
        used: 0,
        limit,
        remaining: limit,
        resetAt,
        model: resolveCloudflareModelId(config.cloudflare.defaultModel),
      };
    }
  }

  /**
   * Fire non-blocking in-app notification + auto-email at 80% warning and 100% exhaustion.
   */
  private notifyQuotaMilestone(
    userId: string,
    used: number,
    limit: number,
    dayKey: string,
    resetAt: string
  ): void {
    const warningAt = Math.max(1, Math.ceil(limit * 0.8));
    if (used >= limit) {
      void dispatchUserEvent({
        userId,
        category: 'quota',
        eventKey: 'quota.exhausted',
        dedupeKey: `quota_exhausted_${dayKey}`,
        title: `Daily Limit Completed (${limit}/${limit})`,
        message: `You've used all ${limit} built-in Llama 3.3 70B requests for today. Resets at 00:00 UTC — upgrade for up to 2,500/day or connect your own BYOK key.`,
        ctaLabel: 'Upgrade Plan',
        ctaUrl: '/billing?plan=pro',
        channels: { inApp: true, email: true },
        metadata: { used: Math.min(used, limit), limit, resetAt },
        buildEmail: ({ name, unsubscribeUrl }) => ({
          ...buildQuotaAlertEmail({
            name,
            used: Math.min(used, limit),
            limit,
            exhausted: true,
            resetAt,
            unsubscribeUrl,
          }),
          stream: 'transactional',
        }),
      });
    } else if (used === warningAt) {
      void dispatchUserEvent({
        userId,
        category: 'quota',
        eventKey: 'quota.warning_80',
        dedupeKey: `quota_80_${dayKey}`,
        title: `80% of Daily Quota Used (${used}/${limit})`,
        message: `You have ${Math.max(0, limit - used)} built-in Llama 3.3 70B requests left before 00:00 UTC.`,
        ctaLabel: 'View Plans',
        ctaUrl: '/billing?plan=pro',
        channels: { inApp: true, email: true },
        metadata: { used, limit, resetAt },
        buildEmail: ({ name, unsubscribeUrl }) => ({
          ...buildQuotaAlertEmail({
            name,
            used,
            limit,
            exhausted: false,
            resetAt,
            unsubscribeUrl,
          }),
          stream: 'transactional',
        }),
      });
    }
  }

  /**
   * Enforce and consume 1 request unit from the user's daily free tier allowance.
   * Throws RateLimitError if daily limit is exhausted.
   */
  async consumeQuota(userId?: string): Promise<void> {
    if (!config.cloudflare.isConfigured) {
      throw new ValidationError(
        'Built-in free tier is not configured on the server yet. Please add your own API key under AI Providers.'
      );
    }

    if (!userId) {
      throw new RateLimitError('Please sign in to use the built-in free AI tier.');
    }

    const { dayKey, ttlSeconds, resetAt } = this.getUtcDayInfo();
    const limit = await this.getUserDailyLimit(userId);
    const key = this.getRedisQuotaKey(userId, dayKey);

    if (this.isRedisReady()) {
      try {
        const redis = getRedisClient();
        const currentRaw = await redis.get(key);
        const currentCount = currentRaw ? parseInt(currentRaw, 10) || 0 : 0;

        if (currentCount >= limit) {
          this.notifyQuotaMilestone(userId, currentCount, limit, dayKey, resetAt);
          throw new RateLimitError(
            `Daily free tier limit reached (${limit}/${limit} requests). Your allowance resets at 00:00 UTC — or add your own free Groq/OpenRouter/Cloudflare key under AI Providers for unlimited access.`
          );
        }

        const newCount = await redis.incr(key);
        if (newCount === 1) {
          await redis.expire(key, ttlSeconds);
        } else {
          const ttl = await redis.ttl(key);
          if (ttl < 0) {
            await redis.expire(key, ttlSeconds);
          }
        }
        this.notifyQuotaMilestone(userId, newCount, limit, dayKey, resetAt);
        return;
      } catch (error) {
        if (error instanceof RateLimitError) {
          throw error;
        }
        logger.warn('Redis free-tier quota check failed (falling back to Postgres):', error);
      }
    }

    try {
      const nextCount = await this.consumePostgresQuota(userId, dayKey, limit);
      this.notifyQuotaMilestone(userId, nextCount, limit, dayKey, resetAt);
    } catch (error) {
      if (error instanceof RateLimitError) {
        this.notifyQuotaMilestone(userId, limit, limit, dayKey, resetAt);
      }
      throw error;
    }
  }

  /**
   * Migrate any already-provisioned managed free provider off deprecated Cloudflare model IDs
   * without auto-provisioning a new free tier before Starter Free checkout completes.
   */
  async migrateExistingFreeTierProviders(userId: string): Promise<void> {
    if (!config.cloudflare.isConfigured) {
      return;
    }

    const existing = await prisma.provider.findMany({
      where: { userId, type: 'cloudflare' },
      include: { credentials: { select: { id: true } } },
    });

    for (const p of existing) {
      if (this.isManagedFreeRecord(p, Boolean(p.credentials?.id))) {
        await this.migrateDeprecatedManagedProvider(p);
      }
    }
  }

  /**
   * Auto-provision a managed free provider for users who have 0 providers configured,
   * and transparently migrate any existing managed provider stuck on deprecated Cloudflare model IDs.
   */
  async ensureFreeTierProviderForUser(userId: string): Promise<Provider | null> {
    if (!config.cloudflare.isConfigured) {
      return null;
    }

    const existing = await prisma.provider.findMany({
      where: { userId },
      include: { credentials: { select: { id: true } } },
    });

    if (existing.length > 0) {
      for (const p of existing) {
        if (this.isManagedFreeRecord(p, Boolean(p.credentials?.id))) {
          await this.migrateDeprecatedManagedProvider(p);
        }
      }
      return null;
    }

    return this.createManagedProvider(userId, true);
  }

  private async migrateDeprecatedManagedProvider(provider: Provider): Promise<Provider> {
    const resolvedModel = resolveCloudflareModelId(provider.modelId);
    const shouldRename = LEGACY_FREE_PROVIDER_NAMES.has(provider.name);

    if (resolvedModel === provider.modelId && !shouldRename) {
      return provider;
    }

    return prisma.provider.update({
      where: { id: provider.id },
      data: {
        modelId: resolvedModel,
        name: shouldRename ? BUILT_IN_FREE_PROVIDER_NAME : provider.name,
      },
    });
  }

  /**
   * Explicitly enable (or return existing) built-in free provider for a user and optionally make it default.
   */
  async enableBuiltInFreeProvider(userId: string, makeDefault: boolean = true): Promise<Provider> {
    if (!config.cloudflare.isConfigured) {
      throw new ValidationError(
        'Built-in free AI tier is not enabled on this server (missing CLOUDFLARE_ACCOUNT_ID / CLOUDFLARE_API_TOKEN).'
      );
    }

    const existingProviders = await prisma.provider.findMany({
      where: { userId, type: 'cloudflare' },
      include: { credentials: { select: { id: true } } },
    });

    const existingManaged = existingProviders.find((p) => !p.credentials?.id);

    if (existingManaged) {
      const migrated = await this.migrateDeprecatedManagedProvider(existingManaged);
      if (makeDefault && !migrated.isDefault) {
        await prisma.provider.updateMany({
          where: { userId, isDefault: true },
          data: { isDefault: false },
        });
        return prisma.provider.update({
          where: { id: migrated.id },
          data: { isDefault: true },
        });
      }
      return migrated;
    }

    if (makeDefault) {
      await prisma.provider.updateMany({
        where: { userId, isDefault: true },
        data: { isDefault: false },
      });
    }

    return this.createManagedProvider(userId, makeDefault);
  }

  private async createManagedProvider(userId: string, isDefault: boolean): Promise<Provider> {
    const created = await prisma.provider.create({
      data: {
        userId,
        name: BUILT_IN_FREE_PROVIDER_NAME,
        type: 'cloudflare',
        protocol: 'openai',
        baseUrl: null,
        authenticationType: 'none',
        modelId: resolveCloudflareModelId(config.cloudflare.defaultModel),
        isDefault,
        connectionStatus: 'connected',
        options: {
          streamingEnabled: true,
          managedFree: true,
        },
      },
    });

    logger.info(`Auto-provisioned built-in free tier provider for user ${userId}: ${created.id}`);
    return created;
  }
}

export const freeTierQuotaService = new FreeTierQuotaService();
