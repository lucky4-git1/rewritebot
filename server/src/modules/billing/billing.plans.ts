import { BillingPlanId, BillingPlanSpec } from '@rewritebot/shared';
import { config } from '../../config';

export const BILLING_PLANS: BillingPlanSpec[] = [
  {
    id: 'free',
    name: 'Starter Free',
    badge: 'FREE + BYOK',
    tagline: 'Start instantly with zero setup or bring your own API keys.',
    dailyManagedLimit: config.cloudflare.dailyUserLimit,
    monthlyPriceInr: 0,
    monthlyPriceUsd: 0,
    features: [
      `${config.cloudflare.dailyUserLimit} managed Llama 3.3 70B rewrites / day`,
      'Unlimited OpenAI, Claude, Groq & Gemini (BYOK)',
      '100% offline local Ollama support',
      '9 paraphrase modes & unlimited Freeze Words',
    ],
    ctaLabel: 'Start Free in Studio',
  },
  {
    id: 'pro',
    name: 'Creator Pro',
    badge: 'MOST POPULAR',
    tagline: 'For researchers and heavy writers who want effortless cloud capacity.',
    dailyManagedLimit: 500,
    monthlyPriceInr: 499,
    monthlyPriceUsd: 9,
    popular: true,
    features: [
      '500 managed Llama 3.3 70B rewrites / day',
      'Unlimited Originality Guard & Auto-Humanize scans',
      'Concurrent multi-mode side-by-side comparison',
      'Priority cloud inference + full BYOK unlocked',
    ],
    ctaLabel: 'Upgrade to Pro',
  },
  {
    id: 'studio',
    name: 'Studio Max',
    badge: 'HIGH THROUGHPUT',
    tagline: 'For editorial teams, labs, and long-form publishing workflows.',
    dailyManagedLimit: 2500,
    monthlyPriceInr: 1499,
    monthlyPriceUsd: 24,
    features: [
      '2,500 managed Llama 3.3 70B rewrites / day',
      'Batch document exports (.docx, .pdf, Markdown)',
      'Shared glossary lock presets & priority queue',
      'Dedicated SLA + unlimited BYOK & Ollama',
    ],
    ctaLabel: 'Upgrade to Studio Max',
  },
];

export function getPlanById(planId: string): BillingPlanSpec | undefined {
  return BILLING_PLANS.find((p) => p.id === planId);
}

export function resolveEffectivePlan(
  planTier?: string | null,
  planExpiresAt?: Date | null
): { planTier: BillingPlanId; dailyManagedLimit: number; active: boolean } {
  const isExpired = planExpiresAt ? planExpiresAt.getTime() < Date.now() : false;
  if (!planTier || planTier === 'free' || isExpired) {
    return {
      planTier: 'free',
      dailyManagedLimit: config.cloudflare.dailyUserLimit,
      active: true,
    };
  }

  const matched = getPlanById(planTier);
  if (!matched) {
    return {
      planTier: 'free',
      dailyManagedLimit: config.cloudflare.dailyUserLimit,
      active: true,
    };
  }

  return {
    planTier: matched.id,
    dailyManagedLimit: matched.dailyManagedLimit,
    active: true,
  };
}
