import { FastifyInstance } from 'fastify';
import { BillingController } from './billing.controller';
import { errorHandler } from '../../middleware/errorHandler';
import { authenticate } from '../../middleware/auth';
import { apiRateLimit, billingMailRateLimit } from '../../middleware/rateLimit';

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
    preHandler: [authenticate, apiRateLimit, billingMailRateLimit],
  }, async (request, reply) => {
    return controller.createOrder(request, reply);
  });

  fastify.post('/verify', {
    preHandler: [authenticate, apiRateLimit],
  }, async (request, reply) => {
    return controller.verifyPayment(request, reply);
  });

  fastify.post('/activate-free', {
    preHandler: [authenticate, apiRateLimit, billingMailRateLimit],
  }, async (request, reply) => {
    return controller.activateFreePlan(request, reply);
  });

  fastify.post('/orders/:orderId/resend-receipt', {
    preHandler: [authenticate, apiRateLimit, billingMailRateLimit],
  }, async (request, reply) => {
    return controller.resendReceipt(request as any, reply);
  });
}
