import { FastifyReply, FastifyRequest } from 'fastify';
import { z } from 'zod';
import { billingService } from './billing.service';
import { successResponse } from '../../utils/response';
import { validateSchema } from '../../utils/validation';

const createOrderSchema = z.object({
  planId: z.enum(['pro', 'studio']),
  currency: z.enum(['INR', 'USD']).default('INR'),
  tipRate: z.number().min(0).max(0.5).optional().default(0),
});

const verifyPaymentSchema = z.object({
  razorpay_order_id: z.string().min(1),
  razorpay_payment_id: z.string().min(1),
  razorpay_signature: z.string().min(1),
});

const activateFreeSchema = z.object({
  currency: z.enum(['INR', 'USD']).default('INR'),
});

export class BillingController {
  async getPlans(_request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const catalog = billingService.getPlansCatalog();
    successResponse(reply, catalog);
  }

  async getStatus(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = (request as any).user?.id;
    const status = await billingService.getStatus(userId);
    successResponse(reply, status);
  }

  async createOrder(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = (request as any).user?.id;
    const input = validateSchema(createOrderSchema, request.body);
    const order = await billingService.createOrder(userId, {
      planId: input.planId,
      currency: input.currency ?? 'INR',
      tipRate: input.tipRate ?? 0,
    });
    successResponse(reply, order, 201);
  }

  async verifyPayment(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = (request as any).user?.id;
    const input = validateSchema(verifyPaymentSchema, request.body);
    const result = await billingService.verifyPayment(userId, input);
    successResponse(reply, result);
  }

  async activateFreePlan(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    const userId = (request as any).user?.id;
    const input = validateSchema(activateFreeSchema, request.body ?? {});
    const result = await billingService.activateFreePlan(userId, input.currency ?? 'INR');
    successResponse(reply, result, 201);
  }

  async resendReceipt(
    request: FastifyRequest<{ Params: { orderId: string } }>,
    reply: FastifyReply
  ): Promise<void> {
    const userId = (request as any).user?.id;
    const result = await billingService.resendReceipt(userId, request.params.orderId);
    successResponse(reply, result);
  }
}
