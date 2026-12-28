import {
  ActivateFreePlanRequest,
  ActivateFreePlanResponse,
  BillingCurrency,
  BillingPlanSpec,
  BillingStatusResponse,
  CreateBillingOrderRequest,
  CreateBillingOrderResponse,
  EmailReceiptStatus,
  VerifyBillingPaymentRequest,
  VerifyBillingPaymentResponse,
} from '@rewritebot/shared';
import { apiClient } from './api';

export interface PlansCatalogResponse {
  plans: BillingPlanSpec[];
  razorpayEnabled: boolean;
  currencies: Record<BillingCurrency, { taxRate: number; symbol: string }>;
}

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, any>) => {
      open: () => void;
      on: (event: string, handler: (response: any) => void) => void;
    };
  }
}

let razorpayScriptPromise: Promise<boolean> | null = null;

export function loadRazorpayCheckoutScript(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (window.Razorpay) return Promise.resolve(true);
  if (razorpayScriptPromise) return razorpayScriptPromise;

  razorpayScriptPromise = new Promise((resolve) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://checkout.razorpay.com/v1/checkout.js"]'
    );
    if (existing) {
      existing.addEventListener('load', () => resolve(Boolean(window.Razorpay)));
      existing.addEventListener('error', () => resolve(false));
      return;
    }

    const script = document.createElement('script');
    script.src = 'https://checkout.razorpay.com/v1/checkout.js';
    script.async = true;
    script.onload = () => resolve(Boolean(window.Razorpay));
    script.onerror = () => {
      razorpayScriptPromise = null;
      resolve(false);
    };
    document.body.appendChild(script);
  });

  return razorpayScriptPromise;
}

export const billingService = {
  async getPlans(): Promise<PlansCatalogResponse> {
    return apiClient.get<PlansCatalogResponse>('/billing/plans');
  },

  async getStatus(): Promise<BillingStatusResponse> {
    return apiClient.get<BillingStatusResponse>('/billing/status');
  },

  async createOrder(payload: CreateBillingOrderRequest): Promise<CreateBillingOrderResponse> {
    return apiClient.post<CreateBillingOrderResponse>('/billing/orders', payload);
  },

  async verifyPayment(payload: VerifyBillingPaymentRequest): Promise<VerifyBillingPaymentResponse> {
    return apiClient.post<VerifyBillingPaymentResponse>('/billing/verify', payload);
  },

  async activateFreePlan(payload: ActivateFreePlanRequest): Promise<ActivateFreePlanResponse> {
    return apiClient.post<ActivateFreePlanResponse>('/billing/activate-free', payload);
  },

  async resendReceipt(orderId: string): Promise<EmailReceiptStatus> {
    return apiClient.post<EmailReceiptStatus>(`/billing/orders/${orderId}/resend-receipt`, {});
  },
};
