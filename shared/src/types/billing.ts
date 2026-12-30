export type BillingPlanId = 'free' | 'pro' | 'studio';
export type BillingCurrency = 'INR' | 'USD';

export interface BillingPlanSpec {
  id: BillingPlanId;
  name: string;
  badge: string;
  tagline: string;
  dailyManagedLimit: number;
  monthlyPriceInr: number;
  monthlyPriceUsd: number;
  features: string[];
  ctaLabel: string;
  popular?: boolean;
}

export interface BillingOrderSummary {
  id: string;
  planId: BillingPlanId;
  planName: string;
  currency: BillingCurrency;
  subtotalMinor: number;
  taxMinor: number;
  tipMinor: number;
  totalMinor: number;
  status: 'created' | 'paid' | 'failed';
  razorpayOrderId: string;
  razorpayPaymentId?: string | null;
  paidAt?: string | null;
  createdAt: string;
}

export interface BillingStatusResponse {
  planTier: BillingPlanId;
  hasActivatedPlan?: boolean;
  planExpiresAt: string | null;
  dailyManagedLimit: number;
  razorpayEnabled: boolean;
  orders: BillingOrderSummary[];
}

export interface CreateBillingOrderRequest {
  planId: Exclude<BillingPlanId, 'free'>;
  currency: BillingCurrency;
  tipRate?: number;
}

export interface CreateBillingOrderResponse {
  orderId: string;
  razorpayOrderId: string;
  razorpayKeyId: string;
  amountMinor: number;
  currency: BillingCurrency;
  plan: BillingPlanSpec;
  receiptNumber: string;
  subtotalMinor: number;
  taxMinor: number;
  tipMinor: number;
  taxRate: number;
}

export interface VerifyBillingPaymentRequest {
  razorpay_order_id: string;
  razorpay_payment_id: string;
  razorpay_signature: string;
}

export interface EmailReceiptStatus {
  sent: boolean;
  recipientEmail: string;
  provider: 'resend' | 'smtp' | 'none';
  reason?: string;
}

export interface VerifyBillingPaymentResponse {
  verified: boolean;
  planTier: BillingPlanId;
  planExpiresAt: string;
  dailyManagedLimit: number;
  order: BillingOrderSummary;
  emailReceipt?: EmailReceiptStatus;
}

export interface ActivateFreePlanRequest {
  currency: BillingCurrency;
}

export interface ActivateFreePlanResponse {
  activated: boolean;
  planTier: BillingPlanId;
  dailyManagedLimit: number;
  order: BillingOrderSummary;
  emailReceipt: EmailReceiptStatus;
}
