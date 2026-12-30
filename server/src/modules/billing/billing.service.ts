import crypto from 'crypto';
import axios from 'axios';
import {
  ActivateFreePlanResponse,
  BillingCurrency,
  BillingOrderSummary,
  BillingStatusResponse,
  CreateBillingOrderRequest,
  CreateBillingOrderResponse,
  EmailReceiptStatus,
  VerifyBillingPaymentRequest,
  VerifyBillingPaymentResponse,
} from '@rewritebot/shared';
import { prisma } from '../../database/prisma';
import { config } from '../../config';
import { logger } from '../../config/logger';
import { AppError, NotFoundError, ValidationError } from '../../utils/errors';
import { BILLING_PLANS, getPlanById, resolveEffectivePlan } from './billing.plans';
import { freeTierQuotaService } from '../../ai/FreeTierQuotaService';
import { sendReceiptEmail } from './receiptMailer';
import { dispatchUserEvent } from '../notifications/notificationDispatcher';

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

    const [orders, existingManaged] = await Promise.all([
      prisma.billingOrder.findMany({
        where: { userId, status: 'paid' },
        orderBy: { createdAt: 'desc' },
        take: 15,
      }),
      prisma.provider.findFirst({
        where: { userId, type: 'cloudflare', credentials: { is: null } },
        select: { id: true },
      }),
    ]);

    const hasActivatedPlan = Boolean(
      effective.planTier !== 'free' || orders.length > 0 || existingManaged
    );

    return {
      planTier: effective.planTier,
      hasActivatedPlan,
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
        'RAZORPAY_NOT_CONFIGURED',
        'Razorpay is not configured on the server yet. Set RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET in environment variables.'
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
      throw new AppError(502, 'RAZORPAY_ORDER_FAILED', `Razorpay order creation failed: ${rzpDesc}`);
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
        'RAZORPAY_NOT_CONFIGURED',
        'Razorpay credentials are missing on the server.'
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
      if (order.status === 'created') {
        await prisma.billingOrder.update({
          where: { id: order.id },
          data: { status: 'failed' },
        });
      }
      throw new ValidationError('Payment signature verification failed.');
    }

    if (order.status === 'failed') {
      throw new ValidationError('This order failed verification. Please initiate a new checkout.');
    }

    const currentUser = await prisma.user.findUnique({
      where: { id: userId },
      select: { name: true, email: true, planTier: true, planExpiresAt: true },
    });

    if (!currentUser) {
      throw new NotFoundError('User account not found');
    }

    // Idempotent replay protection: never re-credit plan duration or re-send emails on replay
    if (order.status === 'paid') {
      const effective = resolveEffectivePlan(currentUser.planTier, currentUser.planExpiresAt);
      const mappedExisting = this.mapOrder(order);
      return {
        verified: true,
        planTier: effective.planTier,
        planExpiresAt: (currentUser.planExpiresAt || new Date()).toISOString(),
        dailyManagedLimit: effective.dailyManagedLimit,
        order: mappedExisting,
        emailReceipt: {
          sent: false,
          recipientEmail: currentUser.email,
          provider: 'none',
          reason: 'Order already verified',
        },
      };
    }

    const now = new Date();
    const txResult = await prisma.$transaction(async (tx) => {
      // Atomic claim prevents concurrent /verify race conditions from extending plan multiple times
      const claimed = await tx.billingOrder.updateMany({
        where: {
          id: order.id,
          userId,
          status: 'created',
        },
        data: {
          status: 'paid',
          razorpayPaymentId: payload.razorpay_payment_id,
          razorpaySignature: payload.razorpay_signature,
          paidAt: now,
        },
      });

      if (claimed.count === 0) {
        const latestOrder = await tx.billingOrder.findUniqueOrThrow({ where: { id: order.id } });
        const latestUser = await tx.user.findUniqueOrThrow({
          where: { id: userId },
          select: { planTier: true, planExpiresAt: true },
        });
        return {
          alreadyProcessed: true,
          updatedOrder: latestOrder,
          nextExpiresAt: latestUser.planExpiresAt || now,
        };
      }

      const freshUser = await tx.user.findUniqueOrThrow({
        where: { id: userId },
        select: { planTier: true, planExpiresAt: true },
      });

      const baseDate =
        freshUser.planExpiresAt &&
        freshUser.planExpiresAt.getTime() > now.getTime() &&
        freshUser.planTier === order.planId
          ? freshUser.planExpiresAt
          : now;

      const nextExpiresAt = new Date(baseDate.getTime() + PLAN_DURATION_DAYS * 24 * 60 * 60 * 1000);

      const [updatedOrder] = await Promise.all([
        tx.billingOrder.findUniqueOrThrow({ where: { id: order.id } }),
        tx.user.update({
          where: { id: userId },
          data: {
            planTier: order.planId,
            planExpiresAt: nextExpiresAt,
          },
        }),
      ]);

      return {
        alreadyProcessed: false,
        updatedOrder,
        nextExpiresAt,
      };
    });

    const { alreadyProcessed, updatedOrder, nextExpiresAt } = txResult;
    const effective = resolveEffectivePlan(
      alreadyProcessed ? currentUser.planTier : order.planId,
      nextExpiresAt
    );
    const mappedOrder = this.mapOrder(updatedOrder);

    if (alreadyProcessed) {
      return {
        verified: true,
        planTier: effective.planTier,
        planExpiresAt: nextExpiresAt.toISOString(),
        dailyManagedLimit: effective.dailyManagedLimit,
        order: mappedOrder,
        emailReceipt: {
          sent: false,
          recipientEmail: currentUser.email,
          provider: 'none',
          reason: 'Order already verified',
        },
      };
    }

    const planSpec = getPlanById(order.planId) || BILLING_PLANS[1];

    await freeTierQuotaService.enableBuiltInFreeProvider(userId, true).catch(() => {});

    const emailReceipt = await sendReceiptEmail({
      recipientName: currentUser.name,
      recipientEmail: currentUser.email,
      order: mappedOrder,
      plan: planSpec,
      planExpiresAt: nextExpiresAt.toISOString(),
    });

    void dispatchUserEvent({
      userId,
      category: 'billing',
      eventKey: 'billing.plan.verified',
      dedupeKey: `billing_paid_${mappedOrder.id}`,
      title: `${planSpec.name} Plan Activated`,
      message: `Your ${planSpec.name} plan (${effective.dailyManagedLimit.toLocaleString()} daily requests) is active and your receipt was issued.`,
      ctaLabel: 'View Receipt',
      ctaUrl: `/billing?plan=${planSpec.id}`,
      channels: { inApp: true, email: false },
    });

    return {
      verified: true,
      planTier: effective.planTier,
      planExpiresAt: nextExpiresAt.toISOString(),
      dailyManagedLimit: effective.dailyManagedLimit,
      order: mappedOrder,
      emailReceipt,
    };
  }

  async activateFreePlan(
    userId: string,
    currency: BillingCurrency = 'INR'
  ): Promise<ActivateFreePlanResponse> {
    const user = await prisma.user.findUnique({
      where: { id: userId },
      select: { id: true, name: true, email: true, planTier: true, planExpiresAt: true },
    });

    if (!user) {
      throw new NotFoundError('User account not found');
    }

    const freePlan = getPlanById('free')!;
    const now = new Date();
    const dateStamp = now.toISOString().slice(0, 10).replace(/-/g, '');
    const serial = crypto.randomInt(100000, 999999);
    const freeOrderRef = `ORD-${dateStamp}-${serial}`;
    const freeReceiptRef = `RB-${dateStamp}-${serial}`;

    const createdOrder = await prisma.billingOrder.create({
      data: {
        userId: user.id,
        planId: 'free',
        planName: freePlan.name,
        currency: currency === 'USD' ? 'USD' : 'INR',
        subtotalMinor: 0,
        taxMinor: 0,
        tipMinor: 0,
        totalMinor: 0,
        status: 'paid',
        razorpayOrderId: freeOrderRef,
        razorpayPaymentId: freeReceiptRef,
        paidAt: now,
      },
    });

    await freeTierQuotaService.enableBuiltInFreeProvider(user.id, true);

    const effective = resolveEffectivePlan(user.planTier, user.planExpiresAt);
    const mappedOrder = this.mapOrder(createdOrder);

    const emailReceipt = await sendReceiptEmail({
      recipientName: user.name,
      recipientEmail: user.email,
      order: mappedOrder,
      plan: freePlan,
      planExpiresAt: null,
    });

    void dispatchUserEvent({
      userId: user.id,
      category: 'billing',
      eventKey: 'billing.plan.free_activated',
      dedupeKey: `billing_free_${mappedOrder.id}`,
      title: 'Starter Free Receipt Issued',
      message: `Starter Free (${effective.dailyManagedLimit}/day managed Llama 3.3 70B + unlimited BYOK) is ready and receipt ${freeReceiptRef} was generated.`,
      ctaLabel: 'Open Billing',
      ctaUrl: '/billing?plan=free',
      channels: { inApp: true, email: false },
    });

    return {
      activated: true,
      planTier: effective.planTier,
      dailyManagedLimit: effective.dailyManagedLimit,
      order: mappedOrder,
      emailReceipt,
    };
  }

  async resendReceipt(userId: string, orderId: string): Promise<EmailReceiptStatus> {
    const [user, order] = await Promise.all([
      prisma.user.findUnique({
        where: { id: userId },
        select: { name: true, email: true, planExpiresAt: true },
      }),
      prisma.billingOrder.findUnique({
        where: { id: orderId },
      }),
    ]);

    if (!user) {
      throw new NotFoundError('User account not found');
    }

    if (!order || order.userId !== userId || order.status !== 'paid') {
      throw new NotFoundError('Paid billing receipt not found for this account.');
    }

    const mappedOrder = this.mapOrder(order);
    const planSpec = getPlanById(order.planId) || BILLING_PLANS[0];

    return sendReceiptEmail({
      recipientName: user.name,
      recipientEmail: user.email,
      order: mappedOrder,
      plan: planSpec,
      planExpiresAt:
        order.planId === 'free' || !user.planExpiresAt ? null : user.planExpiresAt.toISOString(),
    });
  }
}

export const billingService = new BillingService();
