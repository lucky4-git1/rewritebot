import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import jwt from '@fastify/jwt';
import { config } from './config';
import { logger } from './config/logger';
import { connectDatabase, disconnectDatabase, healthCheck } from './database/prisma';
import { getRedisClient, disconnectRedis, redisHealthCheck } from './config/redis';
import { authRoutes } from './modules/auth/auth.routes';
import { providersRoutes } from './modules/providers/providers.routes';
import { paraphraseRoutes } from './modules/paraphrase/paraphrase.routes';
import { documentsRoutes } from './modules/documents/documents.routes';
import { historyRoutes } from './modules/history/history.routes';
import { toolsRoutes } from './modules/tools/tools.routes';
import { billingRoutes } from './modules/billing/billing.routes';
import { notificationsRoutes } from './modules/notifications/notifications.routes';
import { dispatchUserEvent } from './modules/notifications/notificationDispatcher';
import { buildPlanExpiringEmail } from './modules/mailer/mailer.templates';
import { notificationsService } from './modules/notifications/notifications.service';
import { getPlanById } from './modules/billing/billing.plans';
import { prisma } from './database/prisma';
import { errorHandler } from './middleware/errorHandler';
import { initializeProviders } from './ai/initProviders';

const server = Fastify({
  logger: logger as any,
  trustProxy: true,
  requestIdHeader: 'x-request-id',
  requestIdLogLabel: 'requestId',
  disableRequestLogging: false,
  bodyLimit: 10485760, // 10MB
});

// Global error handler
server.setErrorHandler(errorHandler as any);

// Request timing hooks
server.addHook('onRequest', async (request) => {
  (request as any).startTime = Date.now();
});

server.addHook('onResponse', async (request, reply) => {
  const startTime = (request as any).startTime || Date.now();
  const duration = Date.now() - startTime;
  reply.header('Server-Timing', `total;dur=${duration}`);
  logger.info(`[HTTP] ${request.method} ${request.url} status=${reply.statusCode} duration=${duration}ms requestId=${request.id}`);
});

// Register plugins
async function registerPlugins() {
  // Security
  await server.register(helmet, {
    contentSecurityPolicy: false,
  });

  // CORS (supports single or comma-separated origin whitelist)
  const allowedOrigins = config.app.corsOrigin
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  await server.register(cors, {
    origin: allowedOrigins.length === 1 ? allowedOrigins[0] : allowedOrigins,
    credentials: true,
  });

  // JWT
  await server.register(jwt, {
    secret: config.jwt.secret,
    sign: {
      expiresIn: config.jwt.expiresIn,
    },
  });
}

// Register routes
async function registerRoutes() {
  // API v1 routes
  await server.register(
    async (fastify) => {
      // Auth routes
      await fastify.register(authRoutes, { prefix: '/auth' });

      // Provider routes
      await fastify.register(providersRoutes, { prefix: '/providers' });

      // Paraphrase routes
      await fastify.register(paraphraseRoutes, { prefix: '/paraphrase' });

      // Document routes
      await fastify.register(documentsRoutes, { prefix: '/documents' });

      // History routes
      await fastify.register(historyRoutes, { prefix: '/history' });

      // Tools routes
      await fastify.register(toolsRoutes, { prefix: '/tools' });

      // Billing & Razorpay routes
      await fastify.register(billingRoutes, { prefix: '/billing' });

      // Notifications & Auto-Mailer routes
      await fastify.register(notificationsRoutes, { prefix: '/notifications' });

      // Health check for API
      fastify.get('/health', async () => ({
        status: 'ok',
        timestamp: new Date().toISOString(),
      }));
    },
    { prefix: '/api/v1' }
  );
}

// Health check endpoint
server.get('/health', async (request, reply) => {
  const dbHealth = await healthCheck();
  const redisHealth = await redisHealthCheck();

  const isHealthy = dbHealth && redisHealth;

  return reply.status(isHealthy ? 200 : 503).send({
    status: isHealthy ? 'healthy' : 'unhealthy',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
    services: {
      database: dbHealth ? 'up' : 'down',
      redis: redisHealth ? 'up' : 'down',
    },
  });
});

// Root endpoint
server.get('/', async (request, reply) => {
  return {
    name: 'RewriteBot API',
    version: '1.0.0',
    status: 'running',
  };
});

async function checkExpiringSubscriptions() {
  try {
    const now = new Date();
    const soon = new Date(now.getTime() + 3 * 24 * 60 * 60 * 1000);
    const expiringUsers = await prisma.user.findMany({
      where: {
        planTier: { in: ['pro', 'studio'] },
        planExpiresAt: { gt: now, lte: soon },
      },
      select: { id: true, planTier: true, planExpiresAt: true },
      take: 200,
    });

    for (const u of expiringUsers) {
      if (!u.planExpiresAt) continue;
      const plan = getPlanById(u.planTier);
      const planName = plan?.name || u.planTier.toUpperCase();
      const expiryKey = u.planExpiresAt.toISOString().slice(0, 10);
      await dispatchUserEvent({
        userId: u.id,
        category: 'billing',
        eventKey: 'billing.expiring_soon',
        dedupeKey: `expiring_${u.planTier}_${expiryKey}`,
        title: `${planName} Plan Expires Soon`,
        message: `Your ${planName} subscription expires on ${u.planExpiresAt.toUTCString()}. Renew in Billing to keep your expanded daily allowance.`,
        ctaLabel: 'Renew Plan',
        ctaUrl: `/billing?plan=${u.planTier}`,
        channels: { inApp: true, email: true },
        forceEmail: true,
        buildEmail: ({ name }) => ({
          ...buildPlanExpiringEmail({
            name,
            planName,
            expiresAt: u.planExpiresAt!.toISOString(),
          }),
          stream: 'transactional',
        }),
      });
    }
  } catch (err) {
    logger.warn('Subscription expiry reminder scan failed:', err);
  }
}

let expiryTimer: NodeJS.Timeout | null = null;
let notificationCleanupTimer: NodeJS.Timeout | null = null;

// Graceful shutdown
async function gracefulShutdown(signal: string) {
  logger.info(`${signal} received, starting graceful shutdown...`);

  try {
    if (expiryTimer) clearInterval(expiryTimer);
    if (notificationCleanupTimer) clearInterval(notificationCleanupTimer);
    await server.close();
    await disconnectDatabase();
    await disconnectRedis();
    logger.info('Graceful shutdown completed');
    process.exit(0);
  } catch (error) {
    logger.error('Error during graceful shutdown:', error);
    process.exit(1);
  }
}

process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
process.on('SIGINT', () => gracefulShutdown('SIGINT'));

// Start server
async function start() {
  try {
    // Connect to database
    await connectDatabase();

    // Initialize Redis
    getRedisClient();

    // Initialize AI providers
    initializeProviders();

    // Register plugins
    await registerPlugins();

    // Register routes
    await registerRoutes();

    // Start listening
    await server.listen({
      port: config.port,
      host: '0.0.0.0',
    });

    logger.info(`🚀 Server running on ${config.app.apiUrl}`);
    logger.info(`📝 Environment: ${config.env}`);
    logger.info(`📚 API Documentation: ${config.app.apiUrl}/api/v1`);

    // Run subscription expiry reminder check on boot (delayed 30s) and every 6 hours
    setTimeout(() => void checkExpiringSubscriptions(), 30000).unref();
    expiryTimer = setInterval(() => void checkExpiringSubscriptions(), 6 * 60 * 60 * 1000);
    expiryTimer.unref();

    // Purge expired/read notifications (24h quota / 48h standard TTL) on boot (45s) and every 6 hours
    setTimeout(() => void notificationsService.purgeExpiredNotifications().catch(() => {}), 45000).unref();
    notificationCleanupTimer = setInterval(
      () => void notificationsService.purgeExpiredNotifications().catch(() => {}),
      6 * 60 * 60 * 1000
    );
    notificationCleanupTimer.unref();
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

start();
