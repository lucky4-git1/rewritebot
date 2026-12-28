import React from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Check, Sparkles } from "lucide-react";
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

interface CardTheme {
  gradientCss: string;
  background: string;
  glowColor: string;
  badgeBg: string;
  badgeText: string;
  checkColor: string;
  ctaBg: string;
  ctaText: string;
  ctaHover: string;
  shadowClass: string;
  BGComponent: React.FC<{ reduceMotion: boolean }>;
}

const CARD_THEMES: Record<BillingPlanId, CardTheme> = {
  free: {
    gradientCss: "linear-gradient(145deg, #4b7432 0%, #345622 52%, #203715 100%)",
    background: "bg-gradient-to-br from-[#4b7432] via-[#345622] to-[#203715] border border-solid border-[#BAD797]/45",
    glowColor: "radial-gradient(circle at 80% 12%, rgba(217, 239, 192, 0.28), transparent 55%)",
    badgeBg: "bg-[#F7F3EB]/20 border border-solid border-[#F7F3EB]/35",
    badgeText: "text-[#FAF6EF]",
    checkColor: "#D9EFC0",
    ctaBg: "bg-[#FAF6EF] border-2 border-solid border-[#FAF6EF]",
    ctaText: "text-[#203715]",
    ctaHover: "hover:bg-white/15 hover:text-[#FAF6EF]",
    shadowClass: "shadow-[0_18px_40px_-14px_rgba(32,55,21,0.55)] hover:shadow-[0_26px_54px_-12px_rgba(52,86,34,0.65)]",
    BGComponent: BGComponent1,
  },
  pro: {
    gradientCss: "linear-gradient(145deg, #a61344 0%, #75072c 52%, #470319 100%)",
    background: "bg-gradient-to-br from-[#a61344] via-[#75072c] to-[#470319] border border-solid border-[#BAD797]/55",
    glowColor: "radial-gradient(circle at 82% 10%, rgba(226, 114, 147, 0.34), transparent 55%)",
    badgeBg: "bg-[#BAD797]/25 border border-solid border-[#BAD797]/60",
    badgeText: "text-[#D9EFC0]",
    checkColor: "#BAD797",
    ctaBg: "bg-[#BAD797] border-2 border-solid border-[#BAD797]",
    ctaText: "text-[#251F20]",
    ctaHover: "hover:bg-white/15 hover:text-[#FAF6EF] hover:border-[#BAD797]",
    shadowClass: "shadow-[0_22px_48px_-12px_rgba(103,6,38,0.6)] hover:shadow-[0_30px_60px_-12px_rgba(166,19,68,0.72)]",
    BGComponent: BGComponent2,
  },
  studio: {
    gradientCss: "linear-gradient(145deg, #c25124 0%, #8e3013 54%, #571909 100%)",
    background: "bg-gradient-to-br from-[#c25124] via-[#8e3013] to-[#571909] border border-solid border-[#EADBB9]/45",
    glowColor: "radial-gradient(circle at 80% 12%, rgba(246, 189, 122, 0.3), transparent 55%)",
    badgeBg: "bg-[#FAF6EF]/20 border border-solid border-[#EADBB9]/45",
    badgeText: "text-[#FAF6EF]",
    checkColor: "#EADBB9",
    ctaBg: "bg-[#FAF6EF] border-2 border-solid border-[#FAF6EF]",
    ctaText: "text-[#571909]",
    ctaHover: "hover:bg-white/15 hover:text-[#FAF6EF]",
    shadowClass: "shadow-[0_18px_40px_-14px_rgba(142,48,19,0.55)] hover:shadow-[0_26px_54px_-12px_rgba(194,81,36,0.65)]",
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
  const reduceMotion = Boolean(useReducedMotion());

  return (
    <div className="mx-auto grid w-full max-w-[1080px] grid-cols-1 justify-items-center gap-6 lg:grid-cols-3">
      {plans.map((plan, index) => {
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
            index={index}
            popular={Boolean(plan.popular)}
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
            reduceMotion={reduceMotion}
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
  index: number;
  popular: boolean;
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
  reduceMotion: boolean;
  theme: CardTheme;
  onAction: () => void;
}

const PricingCard: React.FC<PricingCardProps> = ({
  index,
  popular,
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
  reduceMotion,
  theme,
  onAction,
}) => {
  const { BGComponent } = theme;

  return (
    <motion.div
      initial={reduceMotion ? undefined : { opacity: 0, y: 18 }}
      whileInView={reduceMotion ? undefined : { opacity: 1, y: 0 }}
      viewport={{ once: true, amount: 0.2 }}
      whileHover={reduceMotion ? undefined : "hover"}
      whileTap={reduceMotion ? undefined : { scale: 0.985 }}
      transition={{ duration: 0.45, delay: index * 0.08, ease: [0.22, 1, 0.36, 1] }}
      variants={reduceMotion ? undefined : { hover: { y: -6, scale: 1.025 } }}
      onClick={onAction}
      style={{ backgroundImage: theme.gradientCss }}
      className={`relative flex w-full max-w-[360px] lg:max-w-none cursor-pointer flex-col justify-between overflow-hidden rounded-2xl p-6 text-[#FAF6EF] transition-shadow duration-300 ${
        compact ? "min-h-[420px]" : "min-h-[450px]"
      } ${theme.background} ${theme.shadowClass} ${
        isSelected ? "ring-2 ring-[#BAD797] ring-offset-2 ring-offset-[var(--rb-background)]" : ""
      }`}
    >
      {/* Top radial ambient sheen */}
      <div
        aria-hidden="true"
        style={{ background: theme.glowColor }}
        className="pointer-events-none absolute inset-0 z-0"
      />

      <div className="relative z-10 flex flex-col">
        <div className="mb-3 flex items-center justify-between gap-2">
          <span
            className={`inline-flex w-fit items-center gap-1 rounded-full px-3 py-0.5 text-[11px] font-bold uppercase tracking-wider backdrop-blur-sm ${theme.badgeBg} ${theme.badgeText}`}
          >
            {popular && <Sparkles size={11} />}
            <span>{label}</span>
          </span>
          <span className="text-[12px] font-bold tracking-wide text-[#FAF6EF]/90">{title}</span>
        </div>

        <motion.div
          initial={reduceMotion ? undefined : { scale: 0.95 }}
          variants={reduceMotion ? undefined : { hover: { scale: 1.03 } }}
          transition={{ duration: 0.55, ease: "backInOut" }}
          className="my-1 origin-top-left font-mono"
        >
          <div className="flex items-baseline gap-1">
            <span className="text-[46px] font-black leading-none tracking-tight text-white drop-shadow-sm">
              {symbol}
              {monthlyPrice}
            </span>
            <span className="text-[15px] font-semibold text-[#FAF6EF]/85">/{periodLabel}</span>
          </div>
        </motion.div>

        <p className="mt-2 mb-4 text-[13.5px] leading-relaxed text-[#FAF6EF]/92">{tagline}</p>

        <ul className="m-0 flex list-none flex-col gap-2.5 p-0">
          {features.map((feat) => (
            <li key={feat} className="flex items-start gap-2 text-[12.5px] leading-snug text-white/95">
              <Check size={14} color={theme.checkColor} className="mt-0.5 shrink-0" />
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
        className={`relative z-20 mt-6 w-full cursor-pointer rounded-xl py-2.5 text-center font-mono text-[12.5px] font-black uppercase tracking-wide backdrop-blur-sm transition-all duration-200 focus:outline-none focus:ring-2 focus:ring-[#BAD797]/80 ${theme.ctaBg} ${theme.ctaText} ${theme.ctaHover}`}
      >
        {cta}
      </button>

      <BGComponent reduceMotion={reduceMotion} />
    </motion.div>
  );
};

function BGComponent1({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <motion.svg
      width="336"
      height="455"
      viewBox="0 0 320 384"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      variants={{ hover: { scale: 1.42 } }}
      transition={{ duration: 0.85, ease: "backInOut" }}
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    >
      <motion.circle
        animate={reduceMotion ? undefined : { y: [0, -10, 0], scale: [1, 1.04, 1] }}
        transition={{ duration: 6.5, repeat: Infinity, ease: "easeInOut" }}
        variants={{ hover: { scaleY: 0.55, y: -26 } }}
        cx="160.5"
        cy="114.5"
        r="101.5"
        fill="rgba(255, 255, 255, 0.14)"
      />
      <motion.ellipse
        animate={reduceMotion ? undefined : { y: [0, 8, 0], scaleX: [1, 1.05, 1] }}
        transition={{ duration: 7.5, repeat: Infinity, ease: "easeInOut", delay: 0.6 }}
        variants={{ hover: { scaleY: 2.1, y: -24 } }}
        cx="160.5"
        cy="265.5"
        rx="101.5"
        ry="43.5"
        fill="rgba(186, 215, 151, 0.2)"
      />
    </motion.svg>
  );
}

function BGComponent2({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <motion.svg
      width="336"
      height="455"
      viewBox="0 0 320 384"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      variants={{ hover: { scale: 1.08 } }}
      transition={{ duration: 0.85, ease: "backInOut" }}
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    >
      <motion.rect
        x="14"
        width="153"
        height="153"
        rx="18"
        fill="rgba(255, 255, 255, 0.14)"
        animate={reduceMotion ? undefined : { rotate: [0, 6, 0], y: [12, 22, 12] }}
        transition={{ duration: 7, repeat: Infinity, ease: "easeInOut" }}
        variants={{ hover: { y: 219, rotate: "90deg", scaleX: 2 } }}
      />
      <motion.rect
        x="155"
        width="153"
        height="153"
        rx="18"
        fill="rgba(186, 215, 151, 0.2)"
        animate={reduceMotion ? undefined : { rotate: [0, -6, 0], y: [219, 206, 219] }}
        transition={{ duration: 7.5, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
        variants={{ hover: { y: 12, rotate: "90deg", scaleX: 2 } }}
      />
    </motion.svg>
  );
}

function BGComponent3({ reduceMotion }: { reduceMotion: boolean }) {
  return (
    <motion.svg
      width="336"
      height="455"
      viewBox="0 0 320 384"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      variants={{ hover: { scale: 1.24 } }}
      transition={{ duration: 0.85, ease: "backInOut" }}
      className="pointer-events-none absolute inset-0 z-0 h-full w-full"
    >
      <motion.path
        animate={reduceMotion ? undefined : { y: [0, -10, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: 0.4 }}
        variants={{ hover: { y: -46 } }}
        d="M148.893 157.531C154.751 151.673 164.249 151.673 170.107 157.531L267.393 254.818C273.251 260.676 273.251 270.173 267.393 276.031L218.75 324.674C186.027 357.397 132.973 357.397 100.25 324.674L51.6068 276.031C45.7489 270.173 45.7489 260.676 51.6068 254.818L148.893 157.531Z"
        fill="rgba(255, 255, 255, 0.12)"
      />
      <motion.path
        animate={reduceMotion ? undefined : { y: [0, -8, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", delay: 0.2 }}
        variants={{ hover: { y: -46 } }}
        d="M148.893 99.069C154.751 93.2111 164.249 93.2111 170.107 99.069L267.393 196.356C273.251 202.213 273.251 211.711 267.393 217.569L218.75 266.212C186.027 298.935 132.973 298.935 100.25 266.212L51.6068 217.569C45.7489 211.711 45.7489 202.213 51.6068 196.356L148.893 99.069Z"
        fill="rgba(250, 246, 239, 0.18)"
      />
      <motion.path
        animate={reduceMotion ? undefined : { y: [0, -6, 0] }}
        transition={{ duration: 6, repeat: Infinity, ease: "easeInOut" }}
        variants={{ hover: { y: -46 } }}
        d="M148.893 40.6066C154.751 34.7487 164.249 34.7487 170.107 40.6066L267.393 137.893C273.251 143.751 273.251 153.249 267.393 159.106L218.75 207.75C186.027 240.473 132.973 240.473 100.25 207.75L51.6068 159.106C45.7489 153.249 45.7489 143.751 51.6068 137.893L148.893 40.6066Z"
        fill="rgba(234, 219, 185, 0.15)"
      />
    </motion.svg>
  );
}
