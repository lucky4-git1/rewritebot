import { FastifyInstance } from 'fastify';
import { NotificationsController } from './notifications.controller';
import { errorHandler } from '../../middleware/errorHandler';
import { authenticate } from '../../middleware/auth';
import { apiRateLimit } from '../../middleware/rateLimit';

export async function notificationsRoutes(fastify: FastifyInstance) {
  const controller = new NotificationsController();

  fastify.setErrorHandler(errorHandler as any);

  // Public one-click email unsubscribe endpoint
  fastify.get('/unsubscribe', async (request, reply) => {
    return controller.unsubscribe(request as any, reply);
  });

  // Authenticated user endpoints
  fastify.get('/', {
    preHandler: [authenticate, apiRateLimit],
  }, async (request, reply) => {
    return controller.list(request as any, reply);
  });

  fastify.patch('/:id/read', {
    preHandler: [authenticate, apiRateLimit],
  }, async (request, reply) => {
    return controller.markRead(request as any, reply);
  });

  fastify.patch('/:id/unread', {
    preHandler: [authenticate, apiRateLimit],
  }, async (request, reply) => {
    return controller.markUnread(request as any, reply);
  });

  fastify.post('/read-all', {
    preHandler: [authenticate, apiRateLimit],
  }, async (request, reply) => {
    return controller.markAllRead(request, reply);
  });

  fastify.get('/preferences', {
    preHandler: [authenticate, apiRateLimit],
  }, async (request, reply) => {
    return controller.getPreferences(request, reply);
  });

  fastify.patch('/preferences', {
    preHandler: [authenticate, apiRateLimit],
  }, async (request, reply) => {
    return controller.updatePreferences(request, reply);
  });

  // Admin campaign check & bulk broadcast
  fastify.get('/admin-check', {
    preHandler: [authenticate, apiRateLimit],
  }, async (request, reply) => {
    return controller.adminCheck(request, reply);
  });

  fastify.post('/broadcast', {
    preHandler: [authenticate, apiRateLimit],
  }, async (request, reply) => {
    return controller.broadcast(request, reply);
  });
}
