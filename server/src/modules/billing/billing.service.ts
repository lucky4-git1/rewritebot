import crypto from 'crypto';
import axios from 'axios';
import {
  BillingCurrency,
  BillingOrderSummary,
  BillingStatusResponse,
  CreateBillingOrderRequest,
  CreateBillingOrderResponse,
  VerifyBillingPaymentRequest,
  VerifyBillingPaymentResponse,
} from '@rewritebot/shared';
import { prisma } from '../../database/prisma';
import { config } from '../../config';
import { logger } from '../../config/logger';
import { AppError, NotFoundError, ValidationError } from '../../utils/errors';
import { BILLING_PLANS, getPlanById, resolveEffectivePlan } from './billing.plans';

const PLAN_DURATION_DAYS = 30;
const INR_TAX_RATE = 0.18;
const USD_TAX_RATE = 0;

export class BillingService {
  getPlansCatalog() {
    return {
      plans: BILLING_PLANS,
      razorpayEnabled: config.razorpay.isConfigured,
      currencies: {
        INR: { taxRate: INR_TAX_RATE, symbol: '₹' },
        USD: { taxRate: USD_TAX_RATE, symbol: '$' },
      },
    };
  }

  private mapOrder(order: {
    id: string;
    planId: string;
    planName: string;
    currency: string;
    subtotalMinor: number;
    taxMinor: number;
    tipMinor: number;
    totalMinor: number;
    status: string;
    razorpayOrderId: string;
    razorpayPaymentId: string | null;
    paidAt: Date | null;
    createdAt: Date;
  }): BillingOrderSummary {
    return {
      id: order.id,
      planId: (order.planId as BillingOrderSummary['planId']) || 'pro',
      planName: order.planName,
      currency: (order.currency as BillingCurrency) || 'INR',
      subtotalMinor: order.subtotalMinor,
      taxMinor: order.taxMinor,
      tipMinor: order.tipMinor,
      totalMinor: order.totalMinor,
      status: (order.status as BillingOrderSummary['status']) || 'created',
      razorpayOrderId: order.razorpayOrderId,
      razorpayPaymentId: order.razorpayPaymentId,
      paidAt: order.paidAt ? order.paidAt.toISOString() : null,
      createdAt: order.createdAt.toISOString(),
    };
  }

  async getStatus(userId: string): Promise<BillingStatusResponse> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: {
        planTier: true,
        planExpiresAt: true,
      },
    });

    if (!user) {
      throw new NotFoundError('User account not found');
    }

    const effective = resolveEffectivePlan(user.planTier, user.planExpiresAt);

    const orders = await prisma.billingOrder.findMany({
      where: { userId, status: 'paid' },
      orderBy: { createdAt: 'desc' },
      take: 15,
    });

    return {
      planTier: effective.planTier,
      planExpiresAt:
        effective.planTier === 'free' || !user.planExpiresAt
          ? null
          : user.planExpiresAt.toISOString(),
      dailyManagedLimit: effective.dailyManagedLimit,
      razorpayEnabled: config.razorpay.isConfigured,
      orders: orders.map((o) => this.mapOrder(o)),
    };
  }

  async createOrder(
    userId: string,
    input: CreateBillingOrderRequest
  ): Promise<CreateBillingOrderResponse> {
    if (!config.razorpay.isConfigured) {
      throw new AppError(
        503,
        'Razorpay is not configured on the server yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in environment variables.',
        'RAZORPAY_NOT_CONFIGURED'
      );
    }

    const plan = getPlanById(input.planId);
    if (!plan || plan.id === 'free') {
      throw new ValidationError('Please choose a valid paid plan (pro or studio).');
    }

    const currency: BillingCurrency = input.currency === 'USD' ? 'USD' : 'INR';
    const baseMajor = currency === 'INR' ? plan.monthlyPriceInr : plan.monthlyPriceUsd;
    const taxRate = currency === 'INR' ? INR_TAX_RATE : USD_TAX_RATE;
    const safeTipRate = Math.min(0.5, Math.max(0, Number(input.tipRate) || 0));

    const subtotalMinor = Math.round(baseMajor * 100);
    const taxMinor = Math.round(subtotalMinor * taxRate);
    const tipMinor = Math.round(subtotalMinor * safeTipRate);
    const totalMinor = subtotalMinor + taxMinor + tipMinor;

    const receiptNumber = `RB-${plan.id.toUpperCase()}-${Date.now().toString().slice(-6)}`;
    const authToken = Buffer.from(
      `${config.razorpay.keyId}:${config.razorpay.keySecret}`
    ).toString('base64');

    let razorpayOrder: { id: string; amount: number; currency: string };
    try {
      const response = await axios.post(
        'https://api.razorpay.com/v1/orders',
        {
          amount: totalMinor,
          currency,
          receipt: receiptNumber,
          notes: {
            userId,
            planId: plan.id,
            planName: plan.name,
          },
        },
        {
          headers: {
            Authorization: `Basic ${authToken}`,
            'Content-Type': 'application/json',
          },
          timeout: 15000,
        }
      );
      razorpayOrder = response.data;
    } catch (error: any) {
      const rzpDesc =
        error?.response?.data?.error?.description ||
        error?.message ||
        'Unable to create Razorpay order';
      logger.error('Razorpay createOrder failed:', rzpDesc);
      throw new AppError(502, `Razorpay order creation failed: ${rzpDesc}`, 'RAZORPAY_ORDER_FAILED');
    }

    const created = await prisma.billingOrder.create({
      data: {
        userId,
        planId: plan.id,
        planName: plan.name,
        currency,
        subtotalMinor,
        taxMinor,
        tipMinor,
        totalMinor: razorpayOrder.amount ?? totalMinor,
        status: 'created',
        razorpayOrderId: razorpayOrder.id,
      },
    });

    return {
      orderId: created.id,
      razorpayOrderId: razorpayOrder.id,
      razorpayKeyId: config.razorpay.keyId,
      amountMinor: created.totalMinor,
      currency,
      plan,
      receiptNumber,
      subtotalMinor,
      taxMinor,
      tipMinor,
      taxRate,
    };
  }

  async verifyPayment(
    userId: string,
    payload: VerifyBillingPaymentRequest
  ): Promise<VerifyBillingPaymentResponse> {
    if (!config.razorpay.isConfigured) {
      throw new AppError(
        503,
        'Razorpay credentials are missing on the server.',
        'RAZORPAY_NOT_CONFIGURED'
      );
    }

    const order = await prisma.billingOrder.findUnique({
      where: { razorpayOrderId: payload.razorpay_order_id },
    });

    if (!order || order.userId !== userId) {
      throw new NotFoundError('Matching billing order was not found for this account.');
    }

    const expectedHmac = crypto
      .createHmac('sha256', config.razorpay.keySecret)
      .update(`${payload.razorpay_order_id}|${payload.razorpay_payment_id}`)
      .digest('hex');

    const actualBuf = Buffer.from(payload.razorpay_signature, 'utf8');
    const expectedBuf = Buffer.from(expectedHmac, 'utf8');

    const isSignatureValid =
      actualBuf.length === expectedBuf.length &&
      crypto.timingSafeEqual(actualBuf, expectedBuf);

    if (!isSignatureValid) {
      await prisma.billingOrder.update({
        where: { id: order.id },
        data: { status: 'failed' },
      });
      throw new ValidationError('Payment signature verification failed.');
    }

    const now = new Date();
    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { planTier: true, planExpiresAt: true },
    });

    const baseDate =
      currentUser?.planExpiresAt &&
      currentUser.planExpiresAt.getTime() > now.getTime() &&
      currentUser.planTier === order.planId
        ? currentUser.planExpiresAt
        : now;

    const nextExpiresAt = new Date(baseDate.getTime() + PLAN_DURATION_DAYS * 24 * 60 * 60 * 1000);

    const [updatedOrder] = await prisma.$transaction([
      prisma.billingOrder.update({
        where: { id: order.id },
        data: {
          status: 'paid',
          razorpayPaymentId: payload.razorpay_payment_id,
          razorpaySignature: payload.razorpay_signature,
          paidAt: now,
        },
      }),
      prisma.user.update({
        where: { id: userId },
        data: {
          planTier: order.planId,
          planExpiresAt: nextExpiresAt,
        },
      }),
    ]);

    const effective = resolveEffectivePlan(order.planId, nextExpiresAt);

    return {
      verified: true,
      planTier: effective.planTier,
      planExpiresAt: nextExpiresAt.toISOString(),
      dailyManagedLimit: effective.dailyManagedLimit,
      order: this.mapOrder(updatedOrder),
    };
  }
}

export const billingService = new BillingService();
