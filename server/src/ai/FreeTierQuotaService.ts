import { Provider } from '@prisma/client';
import { prisma } from '../database/prisma';
import { config, resolveCloudflareModelId } from '../config';
import { getRedisClient } from '../config/redis';
import { logger } from '../config/logger';
import { RateLimitError, ValidationError } from '../utils/errors';

export interface FreeTierQuotaStatus {
  enabled: boolean;
  used: number;
  limit: number;
  remaining: number;
  resetAt: string;
  model: string;
}

const BUILT_IN_FREE_PROVIDER_NAME = 'RewriteBot Free (Llama 3.3 70B)';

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
   * Get current daily free tier quota status for a user
   */
  async getQuotaStatus(userId?: string): Promise<FreeTierQuotaStatus> {
    const { dayKey, resetAt } = this.getUtcDayInfo();
    const limit = config.cloudflare.dailyUserLimit;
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

    try {
      const redis = getRedisClient();
      const raw = await redis.get(this.getRedisQuotaKey(userId, dayKey));
      const used = raw ? Math.max(0, parseInt(raw, 10) || 0) : 0;

      return {
        enabled,
        used,
        limit,
        remaining: Math.max(0, limit - used),
        resetAt,
        model: resolveCloudflareModelId(config.cloudflare.defaultModel),
      };
    } catch (error) {
      logger.warn('Failed to fetch free tier quota from Redis (failing open):', error);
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

    const { dayKey, ttlSeconds } = this.getUtcDayInfo();
    const limit = config.cloudflare.dailyUserLimit;
    const key = this.getRedisQuotaKey(userId, dayKey);

    try {
      const redis = getRedisClient();
      const currentRaw = await redis.get(key);
      const currentCount = currentRaw ? parseInt(currentRaw, 10) || 0 : 0;

      if (currentCount >= limit) {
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
    } catch (error) {
      if (error instanceof RateLimitError) {
        throw error;
      }
      // Fail open if Redis is temporarily unavailable
      logger.warn('Redis free-tier quota check failed (allowing request):', error);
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
    if (resolvedModel === provider.modelId) {
      return provider;
    }

    return prisma.provider.update({
      where: { id: provider.id },
      data: {
        modelId: resolvedModel,
        name:
          provider.name === 'RewriteBot Free (Qwen3 30B)'
            ? BUILT_IN_FREE_PROVIDER_NAME
            : provider.name,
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
