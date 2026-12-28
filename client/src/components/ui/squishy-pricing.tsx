import React from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import type { BillingCurrency, BillingPlanId, BillingPlanSpec } from "@rewritebot/shared";

export interface SquishyPricingProps {
  plans?: BillingPlanSpec[];
  currency?: BillingCurrency;
  selectedPlanId?: BillingPlanId;
  currentPlanId?: BillingPlanId;
  onSelectPlan?: (plan: BillingPlanSpec) => void;
  compact?: boolean;
}

export const DEFAULT_PRICING_PLANS: BillingPlanSpec[] = [
  {
    id: "free",
    name: "Starter Free",
    badge: "FREE + BYOK",
    tagline: "Start instantly with zero setup or bring your own API keys.",
    dailyManagedLimit: 25,
    monthlyPriceInr: 0,
    monthlyPriceUsd: 0,
    features: [
      "25 managed Llama 3.3 70B rewrites / day",
      "Unlimited OpenAI, Claude, Groq & Gemini (BYOK)",
      "100% offline local Ollama support",
      "9 paraphrase modes & Freeze Words",
    ],
    ctaLabel: "Start Free in Studio",
  },
  {
    id: "pro",
    name: "Creator Pro",
    badge: "MOST POPULAR",
    tagline: "For researchers and heavy writers wanting generous cloud capacity.",
    dailyManagedLimit: 500,
    monthlyPriceInr: 499,
    monthlyPriceUsd: 9,
    popular: true,
    features: [
      "500 managed Llama 3.3 70B rewrites / day",
      "Unlimited Originality Guard & Auto-Humanize",
      "Concurrent multi-mode Compare pane",
      "Priority inference + full BYOK unlocked",
    ],
    ctaLabel: "Upgrade to Pro",
  },
  {
    id: "studio",
    name: "Studio Max",
    badge: "HIGH THROUGHPUT",
    tagline: "For editorial teams, labs, and long-form publishing workflows.",
    dailyManagedLimit: 2500,
    monthlyPriceInr: 1499,
    monthlyPriceUsd: 24,
    features: [
      "2,500 managed Llama 3.3 70B rewrites / day",
      "Batch document exports (.docx, .pdf, MD)",
      "Custom brand glossaries & tone presets",
      "Dedicated cloud queue + local Ollama",
    ],
    ctaLabel: "Upgrade to Studio Max",
  },
];

const CARD_THEMES: Record<
  BillingPlanId,
  {
    background: string;
    badgeBg: string;
    badgeText: string;
    ctaBg: string;
    ctaText: string;
    ctaHover: string;
    BGComponent: React.FC;
  }
> = {
  free: {
    background: "bg-gradient-to-br from-[#2B2426] to-[#1A1516] border border-[#443a3c]",
    badgeBg: "bg-[#F7F3EB]/15 border-[#F7F3EB]/25",
    badgeText: "text-[#F7F3EB]",
    ctaBg: "bg-[#F7F3EB] border-[#F7F3EB]",
    ctaText: "text-[#251F20]",
    ctaHover: "hover:bg-transparent hover:text-[#F7F3EB]",
    BGComponent: BGComponent1,
  },
  pro: {
    background: "bg-gradient-to-br from-[#670626] to-[#420318] border border-[#BAD797]/40",
    badgeBg: "bg-[#BAD797]/20 border-[#BAD797]/45",
    badgeText: "text-[#BAD797]",
    ctaBg: "bg-[#BAD797] border-[#BAD797]",
    ctaText: "text-[#251F20]",
    ctaHover: "hover:bg-transparent hover:text-[#FAF6EF] hover:border-[#BAD797]",
    BGComponent: BGComponent2,
  },
  studio: {
    background: "bg-gradient-to-br from-[#294022] to-[#182714] border border-[#BAD797]/30",
    badgeBg: "bg-[#F7F3EB]/15 border-[#BAD797]/35",
    badgeText: "text-[#F7F3EB]",
    ctaBg: "bg-[#F7F3EB] border-[#F7F3EB]",
    ctaText: "text-[#1A2A15]",
    ctaHover: "hover:bg-transparent hover:text-[#F7F3EB]",
    BGComponent: BGComponent3,
  },
};

export const Component: React.FC<SquishyPricingProps> = ({
  plans = DEFAULT_PRICING_PLANS,
  currency = "INR",
  selectedPlanId,
  currentPlanId,
  onSelectPlan,
  compact = false,
}) => {
  return (
    <div className="mx-auto flex w-full max-w-[1100px] flex-wrap items-stretch justify-center gap-5">
      {plans.map((plan) => {
        const theme = CARD_THEMES[plan.id] || CARD_THEMES.pro;
        const priceNumber = currency === "INR" ? plan.monthlyPriceInr : plan.monthlyPriceUsd;
        const symbol = currency === "INR" ? "₹" : "$";
        const formattedPrice =
          currency === "INR" ? priceNumber.toLocaleString("en-IN") : priceNumber.toLocaleString("en-US");
        const isCurrent = currentPlanId === plan.id;
        const isSelected = selectedPlanId === plan.id;

        return (
          <PricingCard
            key={plan.id}
            label={isCurrent ? `${plan.name} · Active` : plan.badge}
            title={plan.name}
            symbol={symbol}
            monthlyPrice={formattedPrice}
            periodLabel={priceNumber === 0 ? "Forever" : "Month"}
            tagline={plan.tagline}
            features={plan.features}
            cta={isCurrent ? "Current Plan" : isSelected ? `Selected · ${plan.name}` : plan.ctaLabel}
            isSelected={isSelected}
            compact={compact}
            theme={theme}
            onAction={() => onSelectPlan?.(plan)}
          />
        );
      })}
    </div>
  );
};

export const SquishyPricing = Component;

interface PricingCardProps {
  label: string;
  title: string;
  symbol: string;
  monthlyPrice: string;
  periodLabel: string;
  tagline: string;
  features: string[];
  cta: string;
  isSelected?: boolean;
  compact?: boolean;
  theme: (typeof CARD_THEMES)["free"];
  onAction: () => void;
}

const PricingCard: React.FC<PricingCardProps> = ({
  label,
  title,
  symbol,
  monthlyPrice,
  periodLabel,
  tagline,
  features,
  cta,
  isSelected,
  compact,
  theme,
  onAction,
}) => {
  const { BGComponent } = theme;

  return (
    <motion.div
      whileHover="hover"
      transition={{ duration: 0.75, ease: "backInOut" }}
      variants={{ hover: { scale: 1.03 } }}
      onClick={onAction}
      className={`relative flex w-full max-w-[336px] shrink-0 cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-6 text-[#F7F3EB] shadow-lg transition-shadow hover:shadow-2xl ${
        compact ? "min-h-[420px]" : "min-h-[455px]"
      } ${theme.background} ${isSelected ? "ring-2 ring-[#BAD797] ring-offset-2 ring-offset-[var(--rb-background)]" : ""}`}
    >
      <div className="relative z-10 flex flex-col">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`inline-block w-fit rounded-full border px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider backdrop-blur-sm ${theme.badgeBg} ${theme.badgeText}`}
          >
            {label}
          </span>
          <span className="text-[12px] font-semibold text-[#F7F3EB]/80">{title}</span>
        </div>

        <motion.div
          initial={{ scale: 0.94 }}
          variants={{ hover: { scale: 1 } }}
          transition={{ duration: 0.65, ease: "backInOut" }}
          className="my-1 origin-top-left font-mono"
        >
          <div className="flex items-baseline gap-1">
            <span className="text-[46px] font-black leading-none tracking-tight text-[#FAF6EF]">
              {symbol}
              {monthlyPrice}
            </span>
            <span className="text-[15px] font-semibold text-[#F7F3EB]/75">/{periodLabel}</span>
          </div>
        </motion.div>

        <p className="mt-2 mb-4 text-[13.5px] leading-relaxed text-[#F7F3EB]/88">{tagline}</p>

        <ul className="m-0 flex list-none flex-col gap-2 p-0">
          {features.map((feat) => (
            <li key={feat} className="flex items-start gap-2 text-[12.5px] leading-snug text-[#FAF6EF]/92">
              <Check size={14} className="mt-0.5 shrink-0 text-[#BAD797]" />
              <span>{feat}</span>
            </li>
          ))}
        </ul>
      </div>

      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          onAction();
        }}
        className={`relative z-20 mt-6 w-full cursor-pointer rounded-xl border-2 py-2.5 text-center font-mono text-[12.5px] font-black uppercase tracking-wide backdrop-blur-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#BAD797]/70 ${theme.ctaBg} ${theme.ctaText} ${theme.ctaHover}`}
      >
        {cta}
      </button>

      <BGComponent />
    </motion.div>
  );
};

function BGComponent1() {
  return (
    <motion.svg
      width="336"
      height="455"
      viewBox="0 0 320 384"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      variants={{ hover: { scale: 1.45 } }}
      transition={{ duration: 0.9, ease: "backInOut" }}
      className="pointer-events-none absolute inset-0 z-0 h-full w-full opacity-80"
    >
      <motion.circle
        variants={{ hover: { scaleY: 0.55, y: -24 } }}
        transition={{ duration: 0.9, ease: "backInOut", delay: 0.15 }}
        cx="160.5"
        cy="114.5"
        r="101.5"
        fill="rgba(247, 243, 235, 0.08)"
      />
      <motion.ellipse
        variants={{ hover: { scaleY: 2.1, y: -24 } }}
        transition={{ duration: 0.9, ease: "backInOut", delay: 0.15 }}
        cx="160.5"
        cy="265.5"
        rx="101.5"
        ry="43.5"
        fill="rgba(186, 215, 151, 0.08)"
      />
    </motion.svg>
  );
}

function BGComponent2() {
  return (
    <motion.svg
      width="336"
      height="455"
      viewBox="0 0 320 384"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      variants={{ hover: { scale: 1.06 } }}
      transition={{ duration: 0.9, ease: "backInOut" }}
      className="pointer-events-none absolute inset-0 z-0 h-full w-full opacity-90"
    >
      <motion.rect
        x="14"
        width="153"
        height="153"
        rx="16"
        fill="rgba(0, 0, 0, 0.22)"
        variants={{ hover: { y: 219, rotate: "90deg", scaleX: 2 } }}
        style={{ y: 12 }}
        transition={{ delay: 0.15, duration: 0.9, ease: "backInOut" }}
      />
      <motion.rect
        x="155"
        width="153"
        height="153"
        rx="16"
        fill="rgba(186, 215, 151, 0.11)"
        variants={{ hover: { y: 12, rotate: "90deg", scaleX: 2 } }}
        style={{ y: 219 }}
        transition={{ delay: 0.15, duration: 0.9, ease: "backInOut" }}
      />
    </motion.svg>
  );
}

function BGComponent3() {
  return (
    <motion.svg
      width="336"
      height="455"
      viewBox="0 0 320 384"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      variants={{ hover: { scale: 1.22 } }}
      transition={{ duration: 0.9, ease: "backInOut" }}
      className="pointer-events-none absolute inset-0 z-0 h-full w-full opacity-85"
    >
      <motion.path
        variants={{ hover: { y: -46 } }}
        transition={{ delay: 0.25, duration: 0.9, ease: "backInOut" }}
        d="M148.893 157.531C154.751 151.673 164.249 151.673 170.107 157.531L267.393 254.818C273.251 260.676 273.251 270.173 267.393 276.031L218.75 324.674C186.027 357.397 132.973 357.397 100.25 324.674L51.6068 276.031C45.7489 270.173 45.7489 260.676 51.6068 254.818L148.893 157.531Z"
        fill="rgba(0, 0, 0, 0.2)"
      />
      <motion.path
        variants={{ hover: { y: -46 } }}
        transition={{ delay: 0.16, duration: 0.9, ease: "backInOut" }}
        d="M148.893 99.069C154.751 93.2111 164.249 93.2111 170.107 99.069L267.393 196.356C273.251 202.213 273.251 211.711 267.393 217.569L218.75 266.212C186.027 298.935 132.973 298.935 100.25 266.212L51.6068 217.569C45.7489 211.711 45.7489 202.213 51.6068 196.356L148.893 99.069Z"
        fill="rgba(186, 215, 151, 0.12)"
      />
      <motion.path
        variants={{ hover: { y: -46 } }}
        transition={{ delay: 0.08, duration: 0.9, ease: "backInOut" }}
        d="M148.893 40.6066C154.751 34.7487 164.249 34.7487 170.107 40.6066L267.393 137.893C273.251 143.751 273.251 153.249 267.393 159.106L218.75 207.75C186.027 240.473 132.973 240.473 100.25 207.75L51.6068 159.106C45.7489 153.249 45.7489 143.751 51.6068 137.893L148.893 40.6066Z"
        fill="rgba(247, 243, 235, 0.08)"
      />
    </motion.svg>
  );
}
