import { FastifyInstance } from 'fastify';
import { BillingController } from './billing.controller';
import { errorHandler } from '../../middleware/errorHandler';
import { authenticate } from '../../middleware/auth';
import { apiRateLimit } from '../../middleware/rateLimit';

export async function billingRoutes(fastify: FastifyInstance) {
  const controller = new BillingController();

  fastify.setErrorHandler(errorHandler as any);

  // Public plan catalog
  fastify.get('/plans', async (request, reply) => {
    return controller.getPlans(request, reply);
  });

  // Protected billing status, Razorpay order creation, and payment verification
  fastify.get('/status', {
    preHandler: [authenticate, apiRateLimit],
  }, async (request, reply) => {
    return controller.getStatus(request, reply);
  });

  fastify.post('/orders', {
    preHandler: [authenticate, apiRateLimit],
  }, async (request, reply) => {
    return controller.createOrder(request, reply);
  });

  fastify.post('/verify', {
    preHandler: [authenticate, apiRateLimit],
  }, async (request, reply) => {
    return controller.verifyPayment(request, reply);
  });
}
