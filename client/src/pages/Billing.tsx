import { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Lock,
  Mail,
  Receipt as ReceiptIcon,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type {
  BillingCurrency,
  BillingOrderSummary,
  BillingPlanId,
  BillingPlanSpec,
  BillingStatusResponse,
  EmailReceiptStatus,
} from '@rewritebot/shared';
import { BrandLogo } from '../components/BrandLogo';
import { ThemeToggle } from '../components/ThemeToggle';
import { NotificationBell } from '../components/notifications/NotificationBell';
import { SquishyPricing, DEFAULT_PRICING_PLANS } from '../components/ui/squishy-pricing';
import { ReceiptPrinter, type ReceiptItem } from '../components/ui/receipt-printer';
import { PaymentSuccessModal } from '../components/billing/PaymentSuccessModal';
import { billingService, loadRazorpayCheckoutScript } from '../services/billing.service';
import { useAuthStore } from '../stores/authStore';
import { useThemeStore } from '../stores/themeStore';
import { apiClient } from '../services/api';

function formatMoneyMinor(minor: number, currency: BillingCurrency): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

export function Billing() {
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);
  const user = useAuthStore((s) => s.user);
  const isDark = useThemeStore((s) => s.isDark);

  const initialPlanParam = searchParams.get('plan') as BillingPlanId | null;
  const initialCurrencyParam = searchParams.get('currency') as BillingCurrency | null;
  const workbenchRef = useRef<HTMLElement | null>(null);
  const [plans, setPlans] = useState<BillingPlanSpec[]>(DEFAULT_PRICING_PLANS);
  const [razorpayEnabled, setRazorpayEnabled] = useState<boolean>(false);
  const [currency, setCurrency] = useState<BillingCurrency>(
    initialCurrencyParam === 'USD' ? 'USD' : 'INR'
  );
  const [selectedPlanId, setSelectedPlanId] = useState<BillingPlanId>(
    initialPlanParam === 'studio' || initialPlanParam === 'free' ? initialPlanParam : 'pro'
  );
  const [tipRate, setTipRate] = useState<number>(0);
  const [status, setStatus] = useState<BillingStatusResponse | null>(null);

  const [activeReceiptOrder, setActiveReceiptOrder] = useState<BillingOrderSummary | null>(null);
  const [printTrigger, setPrintTrigger] = useState<number>(0);
  const [isProcessing, setIsProcessing] = useState<boolean>(false);
  const [resendingOrderId, setResendingOrderId] = useState<string | null>(null);
  const [emailFeedback, setEmailFeedback] = useState<EmailReceiptStatus | null>(null);
  const [errorMsg, setErrorMsg] = useState<string>('');
  const [successOrder, setSuccessOrder] = useState<BillingOrderSummary | null>(null);
  const [successLimit, setSuccessLimit] = useState<number | undefined>(undefined);
  const [successEmailReceipt, setSuccessEmailReceipt] = useState<EmailReceiptStatus | null>(null);
  const [showSuccessModal, setShowSuccessModal] = useState<boolean>(false);

  useEffect(() => {
    if (initialPlanParam && workbenchRef.current) {
      const id = window.setTimeout(() => {
        workbenchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 150);
      return () => window.clearTimeout(id);
    }
  }, [initialPlanParam]);

  useEffect(() => {
    let mounted = true;
    billingService
      .getPlans()
      .then((catalog) => {
        if (!mounted) return;
        if (catalog.plans?.length) setPlans(catalog.plans);
        setRazorpayEnabled(Boolean(catalog.razorpayEnabled));
      })
      .catch(() => {
        // Fallback to local catalog if offline
      });
    return () => {
      mounted = false;
    };
  }, []);

  const refreshBillingStatus = async () => {
    if (!isAuthenticated) return;
    try {
      const data = await billingService.getStatus();
      setStatus(data);
      setRazorpayEnabled(Boolean(data.razorpayEnabled));
    } catch {
      // Ignore quietly if unauthenticated or offline
    }
  };

  useEffect(() => {
    refreshBillingStatus();
  }, [isAuthenticated]);

  const selectedPlan = useMemo(
    () => plans.find((p) => p.id === selectedPlanId) || plans[1] || DEFAULT_PRICING_PLANS[1],
    [plans, selectedPlanId]
  );

  const handlePlanSelect = (plan: BillingPlanSpec) => {
    setErrorMsg('');
    setEmailFeedback(null);
    setActiveReceiptOrder(null);
    if (plan.id === 'free') setTipRate(0);
    setSelectedPlanId(plan.id);
    setSearchParams({ plan: plan.id, currency });
    setPrintTrigger((n) => n + 1);
    workbenchRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const taxRate = currency === 'INR' && selectedPlan.id !== 'free' ? 0.18 : 0;
  const planBaseMajor = currency === 'INR' ? selectedPlan.monthlyPriceInr : selectedPlan.monthlyPriceUsd;
  const effectiveTipRate = selectedPlan.id === 'free' ? 0 : tipRate;
  const totalWithTaxAndTipMinor = Math.round(
    (planBaseMajor + planBaseMajor * taxRate + planBaseMajor * effectiveTipRate) * 100
  );

  // Build thermal receipt props either from a verified paid/free order or live plan preview
  const receiptView = useMemo(() => {
    if (activeReceiptOrder) {
      const orderCurrency = activeReceiptOrder.currency;
      const isFreeOrder = activeReceiptOrder.planId === 'free' && activeReceiptOrder.totalMinor === 0;
      const subtotalMajor = activeReceiptOrder.subtotalMinor / 100;
      const derivedTaxRate =
        activeReceiptOrder.subtotalMinor > 0
          ? activeReceiptOrder.taxMinor / activeReceiptOrder.subtotalMinor
          : 0;
      const derivedTipRate =
        activeReceiptOrder.subtotalMinor > 0
          ? activeReceiptOrder.tipMinor / activeReceiptOrder.subtotalMinor
          : 0;

      const items: ReceiptItem[] = isFreeOrder
        ? [
            { name: `${activeReceiptOrder.planName} (Forever)`, quantity: 1, price: 0 },
            { name: '25/day Llama 3.3 70B', quantity: 1, price: 0 },
            { name: 'Unlimited BYOK + Ollama', quantity: 1, price: 0 },
          ]
        : [
            { name: `${activeReceiptOrder.planName} (30d)`, quantity: 1, price: subtotalMajor },
            { name: 'Razorpay Verified', quantity: 1, price: 0 },
          ];

      return {
        currency: orderCurrency,
        taxRate: Number(derivedTaxRate.toFixed(2)),
        defaultTip: Number(derivedTipRate.toFixed(2)),
        orderNumber: activeReceiptOrder.razorpayPaymentId || activeReceiptOrder.razorpayOrderId,
        table: isFreeOrder ? 'FREE · ACTIVE' : 'PAID · 30d',
        date: new Date(activeReceiptOrder.paidAt || activeReceiptOrder.createdAt).toLocaleString(),
        message: user?.email ? `Receipt for ${user.email}` : 'Thank you for supporting RewriteBot!',
        items,
      };
    }

    const items: ReceiptItem[] = [
      {
        name: selectedPlan.id === 'free' ? `${selectedPlan.name}` : `${selectedPlan.name} (30d)`,
        quantity: 1,
        price: planBaseMajor,
      },
      { name: `${selectedPlan.dailyManagedLimit}/day Llama 3.3`, quantity: 1, price: 0 },
      { name: 'BYOK + Ollama', quantity: 1, price: 0 },
    ];

    return {
      currency,
      taxRate,
      defaultTip: effectiveTipRate,
      orderNumber: `RB-${selectedPlan.id.toUpperCase()}-01`,
      table: selectedPlan.id === 'free' ? 'Forever' : 'Monthly',
      date: new Date().toLocaleDateString('en-US', {
        month: 'short',
        day: '2-digit',
        year: 'numeric',
      }),
      message:
        selectedPlan.id === 'free'
          ? user?.email
            ? `Email receipt -> ${user.email}`
            : 'Free forever · Email receipt included'
          : 'Secured via Razorpay Checkout',
      items,
    };
  }, [activeReceiptOrder, selectedPlan, planBaseMajor, currency, taxRate, effectiveTipRate, user?.email]);

  const handleCheckoutOrActivate = async () => {
    setErrorMsg('');
    setEmailFeedback(null);

    if (!isAuthenticated) {
      navigate(
        `/login?redirect=${encodeURIComponent(`/billing?plan=${selectedPlan.id}&currency=${currency}`)}`
      );
      return;
    }

    if (selectedPlan.id === 'free') {
      try {
        setIsProcessing(true);
        const activated = await billingService.activateFreePlan({ currency });
        setStatus((prev) => ({
          planTier: activated.planTier,
          hasActivatedPlan: true,
          planExpiresAt: prev?.planExpiresAt ?? null,
          dailyManagedLimit: activated.dailyManagedLimit,
          razorpayEnabled: prev?.razorpayEnabled ?? razorpayEnabled,
          orders: [activated.order, ...(prev?.orders || [])],
        }));
        setActiveReceiptOrder(activated.order);
        setPrintTrigger((n) => n + 1);
        setSuccessOrder(activated.order);
        setSuccessLimit(activated.dailyManagedLimit);
        setSuccessEmailReceipt(activated.emailReceipt);
        setEmailFeedback(activated.emailReceipt);
        setShowSuccessModal(true);
      } catch (err) {
        setErrorMsg(apiClient.handleError(err));
      } finally {
        setIsProcessing(false);
      }
      return;
    }

    try {
      setIsProcessing(true);
      const scriptReady = await loadRazorpayCheckoutScript();
      if (!scriptReady || !window.Razorpay) {
        setErrorMsg('Could not load Razorpay Checkout script. Please disable script blockers and retry.');
        setIsProcessing(false);
        return;
      }

      const orderData = await billingService.createOrder({
        planId: selectedPlan.id,
        currency,
        tipRate: effectiveTipRate,
      });

      const rzp = new window.Razorpay({
        key: orderData.razorpayKeyId,
        amount: orderData.amountMinor,
        currency: orderData.currency,
        name: 'RewriteBot Studio',
        description: `${orderData.plan.name} — Monthly Subscription`,
        order_id: orderData.razorpayOrderId,
        prefill: {
          name: user?.name || '',
          email: user?.email || '',
        },
        notes: {
          planId: orderData.plan.id,
          receiptNumber: orderData.receiptNumber,
        },
        theme: {
          color: '#670626',
        },
        modal: {
          ondismiss: () => {
            setIsProcessing(false);
          },
        },
        handler: async (rzpResponse: {
          razorpay_order_id: string;
          razorpay_payment_id: string;
          razorpay_signature: string;
        }) => {
          try {
            const verified = await billingService.verifyPayment(rzpResponse);
            setStatus((prev) => ({
              planTier: verified.planTier,
              hasActivatedPlan: true,
              planExpiresAt: verified.planExpiresAt,
              dailyManagedLimit: verified.dailyManagedLimit,
              razorpayEnabled: prev?.razorpayEnabled ?? true,
              orders: [verified.order, ...(prev?.orders || [])],
            }));
            setActiveReceiptOrder(verified.order);
            setPrintTrigger((n) => n + 1);
            setSuccessOrder(verified.order);
            setSuccessLimit(verified.dailyManagedLimit);
            setSuccessEmailReceipt(verified.emailReceipt ?? null);
            if (verified.emailReceipt) setEmailFeedback(verified.emailReceipt);
            setShowSuccessModal(true);
          } catch (verifyErr) {
            setErrorMsg(apiClient.handleError(verifyErr));
          } finally {
            setIsProcessing(false);
          }
        },
      });

      rzp.on('payment.failed', (failure: any) => {
        setErrorMsg(failure?.error?.description || 'Razorpay payment did not complete.');
        setIsProcessing(false);
      });

      rzp.open();
    } catch (err) {
      setErrorMsg(apiClient.handleError(err));
      setIsProcessing(false);
    }
  };

  const handleResendReceiptEmail = async (e: React.MouseEvent, orderId: string) => {
    e.stopPropagation();
    setErrorMsg('');
    setEmailFeedback(null);
    try {
      setResendingOrderId(orderId);
      const res = await billingService.resendReceipt(orderId);
      setEmailFeedback(res);
    } catch (err) {
      setErrorMsg(apiClient.handleError(err));
    } finally {
      setResendingOrderId(null);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        background: 'var(--rb-background)',
        color: 'var(--rb-text)',
        overflowX: 'clip',
        fontFamily: 'Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif',
      }}
    >
      {/* Top Bar */}
      <header
        style={{
          position: 'sticky',
          top: 0,
          zIndex: 40,
          background: isDark ? 'rgba(23, 19, 20, 0.9)' : 'rgba(247, 243, 235, 0.9)',
          backdropFilter: 'blur(14px)',
          WebkitBackdropFilter: 'blur(14px)',
          borderBottom: '1px solid var(--rb-border)',
          padding: '12px 20px',
        }}
      >
        <div className="mx-auto flex max-w-[1240px] items-center justify-between gap-4">
          <div className="flex items-center gap-4">
            <BrandLogo variant="compact" height={32} to="/" />
            <button
              type="button"
              onClick={() => navigate(isAuthenticated ? '/app' : '/')}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-[var(--rb-border)] bg-[var(--rb-surface)] px-3 py-1.5 text-[12.5px] font-semibold text-[var(--rb-text)] transition-colors hover:bg-[var(--rb-surface-cream)]"
            >
              <ArrowLeft size={14} />
              <span>{isAuthenticated ? 'Back to Studio' : 'Home'}</span>
            </button>
          </div>

          <div className="flex items-center gap-3">
            <NotificationBell />
            <ThemeToggle showLabel={false} />
            {!isAuthenticated ? (
              <Link
                to="/login?redirect=/billing"
                className="rounded-lg bg-[#670626] px-4 py-2 text-[12.5px] font-semibold text-[#FAF6EF] no-underline hover:bg-[#52041e]"
              >
                Sign In
              </Link>
            ) : (
              <span className="hidden rounded-full border border-[var(--rb-border)] bg-[var(--rb-surface-cream)] px-3 py-1 text-[12px] font-semibold text-[var(--rb-text)] sm:inline-flex">
                {status?.hasActivatedPlan
                  ? `Plan: ${status.planTier.toUpperCase()} (${status.dailyManagedLimit}/day)`
                  : 'No Active Plan · Choose Below'}
              </span>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-[1240px] px-4 py-10">
        {/* Header & Currency Switch */}
        <div className="mx-auto mb-10 max-w-[760px] text-center">
          <div className="editorial-eyebrow-badge mb-3">
            <span>PLANS & RAZORPAY BILLING</span>
          </div>
          <h1 className="editorial-headline m-0 text-[clamp(30px,4.5vw,48px)] font-bold tracking-tight text-[var(--rb-text)]">
            Simple plans. Zero subscription traps.
          </h1>
          <p className="mx-auto mt-3 mb-6 max-w-[560px] text-[15.5px] leading-relaxed text-[var(--rb-text-secondary)]">
            Use RewriteBot free forever with 25 daily Llama 3.3 70B rewrites and your own keys, or upgrade via Razorpay for high-volume managed inference.
          </p>

          <div
            role="group"
            aria-label="Billing Currency"
            className="inline-flex items-center gap-1 rounded-xl border border-solid border-[var(--rb-border)] bg-[var(--rb-surface-cream)] p-1"
          >
            {(['INR', 'USD'] as const).map((cur) => {
              const active = currency === cur;
              return (
                <button
                  key={cur}
                  type="button"
                  onClick={() => {
                    setActiveReceiptOrder(null);
                    setCurrency(cur);
                  }}
                  className={`cursor-pointer rounded-lg border-0 px-4 py-1.5 text-[12.5px] font-bold transition-colors ${
                    active
                      ? 'bg-[#670626] text-[#FAF6EF]'
                      : 'bg-transparent text-[var(--rb-text-secondary)] hover:text-[var(--rb-text)]'
                  }`}
                >
                  {cur === 'INR' ? '₹ INR (UPI / Cards / GST)' : '$ USD (International)'}
                </button>
              );
            })}
          </div>
        </div>

        {/* Squishy Pricing Cards */}
        <section className="mb-14">
          <SquishyPricing
            plans={plans}
            currency={currency}
            selectedPlanId={selectedPlanId}
            currentPlanId={status?.hasActivatedPlan ? status.planTier : undefined}
            onSelectPlan={handlePlanSelect}
          />
        </section>

        {/* Checkout Workbench + Interactive Thermal Receipt Printer */}
        <section
          id="billing-workbench"
          ref={workbenchRef}
          style={{ scrollMarginTop: '84px' }}
          className="grid grid-cols-1 items-start gap-8 rounded-3xl border border-solid border-[var(--rb-border)] bg-[var(--rb-surface)] p-6 shadow-sm lg:grid-cols-[1.15fr_0.85fr] lg:p-10"
        >
          {/* Left: Checkout Summary, Razorpay Button & History */}
          <div className="flex flex-col gap-6">
            <div>
              <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[var(--rb-border)] bg-[var(--rb-surface-cream)] px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[var(--rb-primary)]">
                <Sparkles size={12} />
                <span>{activeReceiptOrder ? 'Verified Paid Receipt' : 'Order & Checkout Summary'}</span>
              </div>
              <h2 className="editorial-headline m-0 text-[28px] font-bold text-[var(--rb-text)]">
                {selectedPlan.name}
              </h2>
              <p className="mt-1.5 text-[14.5px] text-[var(--rb-text-secondary)]">{selectedPlan.tagline}</p>
            </div>

            {/* Active Plan Breakdown Card */}
            <div className="rounded-2xl border border-solid border-[var(--rb-border)] bg-[var(--rb-surface-cream)] p-5">
              <div className="mb-3 flex items-center justify-between border-b border-[var(--rb-border-light)] pb-3">
                <span className="text-[13px] font-semibold text-[var(--rb-text-secondary)]">
                  Daily Managed Llama 3.3 70B Allowance
                </span>
                <span className="font-mono text-[14px] font-bold text-[var(--rb-primary)]">
                  {selectedPlan.dailyManagedLimit.toLocaleString()} req / day
                </span>
              </div>
              <div className="mb-2 flex items-center justify-between text-[13.5px]">
                <span className="text-[var(--rb-text-secondary)]">Monthly Plan Subtotal</span>
                <span className="font-mono font-semibold text-[var(--rb-text)]">
                  {formatMoneyMinor(Math.round(planBaseMajor * 100), currency)}
                </span>
              </div>
              <div className="mb-2 flex items-center justify-between text-[13.5px]">
                <span className="text-[var(--rb-text-secondary)]">
                  {currency === 'INR' ? 'Estimated GST (18%)' : 'Tax (0%)'}
                </span>
                <span className="font-mono font-semibold text-[var(--rb-text)]">
                  {formatMoneyMinor(Math.round(planBaseMajor * taxRate * 100), currency)}
                </span>
              </div>
              {effectiveTipRate > 0 && (
                <div className="mb-2 flex items-center justify-between text-[13.5px]">
                  <span className="text-[var(--rb-text-secondary)]">Creator Tip ({Math.round(effectiveTipRate * 100)}%)</span>
                  <span className="font-mono font-semibold text-[var(--rb-text)]">
                    {formatMoneyMinor(Math.round(planBaseMajor * effectiveTipRate * 100), currency)}
                  </span>
                </div>
              )}
              <div className="mt-3 flex items-center justify-between border-t border-dashed border-[var(--rb-border)] pt-3">
                <span className="text-[15px] font-bold text-[var(--rb-text)]">Total Payable</span>
                <span className="font-mono text-[22px] font-black text-[var(--rb-primary)]">
                  {formatMoneyMinor(totalWithTaxAndTipMinor, currency)}
                </span>
              </div>
            </div>

            {errorMsg && (
              <div
                role="alert"
                className="rounded-xl border border-solid border-red-500/35 bg-red-500/10 px-4 py-3 text-[13px] font-medium text-red-700 dark:text-red-300"
              >
                {errorMsg}
              </div>
            )}

            {emailFeedback && (
              <div
                className={`rounded-xl border border-solid px-4 py-3 text-[12.5px] leading-relaxed ${
                  emailFeedback.sent
                    ? 'border-emerald-500/35 bg-emerald-500/10 text-emerald-800 dark:text-emerald-200'
                    : 'border-amber-500/35 bg-amber-500/10 text-amber-800 dark:text-amber-200'
                }`}
              >
                <span className="inline-flex items-center gap-1.5 font-semibold">
                  <Mail size={14} />
                  {emailFeedback.sent
                    ? `Official receipt sent to ${emailFeedback.recipientEmail}`
                    : `Receipt generated for ${emailFeedback.recipientEmail}, but email delivery is not configured yet: ${emailFeedback.reason}`}
                </span>
              </div>
            )}

            {!razorpayEnabled && selectedPlan.id !== 'free' && (
              <div className="rounded-xl border border-solid border-amber-500/35 bg-amber-500/10 px-4 py-3 text-[12.5px] leading-relaxed text-amber-800 dark:text-amber-200">
                <strong>Server notice:</strong> <code>RAZORPAY_KEY_ID</code> and{' '}
                <code>RAZORPAY_KEY_SECRET</code> are not configured on the API server yet. Add them in your backend environment to activate live Razorpay Checkout.
              </div>
            )}

            {/* Primary Checkout / Free Activation Action */}
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={isProcessing}
                onClick={handleCheckoutOrActivate}
                className="inline-flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-0 bg-[#670626] px-6 py-3.5 text-[14.5px] font-bold text-[#FAF6EF] shadow-[0_10px_24px_rgba(103,6,38,0.3)] transition-all hover:bg-[#52041e] disabled:cursor-not-allowed disabled:opacity-60"
              >
                {selectedPlan.id === 'free' ? (
                  <>
                    <Mail size={17} color="#BAD797" />
                    <span>
                      {isProcessing
                        ? 'Completing Free Checkout & Sending Receipt...'
                        : !isAuthenticated
                          ? 'Sign In to Checkout Starter Free & Get Email Receipt'
                          : `Complete Free Checkout & Email Receipt (${user?.email})`}
                    </span>
                  </>
                ) : (
                  <>
                    <CreditCard size={17} color="#BAD797" />
                    <span>
                      {isProcessing
                        ? 'Connecting Razorpay...'
                        : !isAuthenticated
                          ? `Sign In to Pay ${formatMoneyMinor(totalWithTaxAndTipMinor, currency)}`
                          : `Pay ${formatMoneyMinor(totalWithTaxAndTipMinor, currency)} with Razorpay`}
                    </span>
                  </>
                )}
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-[12px] text-[var(--rb-text-muted)]">
              <span className="inline-flex items-center gap-1.5">
                <Lock size={13} className="text-[#15803d] dark:text-[#BAD797]" />
                <span>HMAC-SHA256 verified billing</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck size={13} className="text-[#15803d] dark:text-[#BAD797]" />
                <span>UPI, Cards, Netbanking & Email Receipts</span>
              </span>
            </div>

            {/* Verified Order History */}
            {isAuthenticated && status && status.orders.length > 0 && (
              <div className="mt-2 border-t border-solid border-[var(--rb-border-light)] pt-5">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-[12px] font-bold uppercase tracking-wider text-[var(--rb-text-muted)]">
                    Issued Receipts (Click to Print)
                  </span>
                  {activeReceiptOrder && (
                    <button
                      type="button"
                      onClick={() => {
                        setActiveReceiptOrder(null);
                        setPrintTrigger((n) => n + 1);
                      }}
                      className="cursor-pointer border-0 bg-transparent text-[12px] font-semibold text-[var(--rb-primary)] underline"
                    >
                      Back to Checkout Preview
                    </button>
                  )}
                </div>

                <div className="flex flex-col gap-2">
                  {status.orders.map((ord) => {
                    const isViewing = activeReceiptOrder?.id === ord.id;
                    const isFreeRow = ord.planId === 'free' && ord.totalMinor === 0;
                    return (
                      <div
                        key={ord.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => {
                          setActiveReceiptOrder(ord);
                          setPrintTrigger((n) => n + 1);
                        }}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setActiveReceiptOrder(ord);
                            setPrintTrigger((n) => n + 1);
                          }
                        }}
                        className={`flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-solid px-4 py-2.5 text-left transition-colors ${
                          isViewing
                            ? 'border-[var(--rb-primary)] bg-[var(--rb-surface-cream)]'
                            : 'border-[var(--rb-border)] bg-transparent hover:bg-[var(--rb-surface-cream)]'
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          <ReceiptIcon size={15} className="shrink-0 text-[var(--rb-primary)]" />
                          <div>
                            <div className="text-[13px] font-semibold text-[var(--rb-text)]">
                              {ord.planName}
                            </div>
                            <div className="font-mono text-[11px] text-[var(--rb-text-muted)]">
                              {ord.razorpayPaymentId || ord.razorpayOrderId}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            disabled={resendingOrderId === ord.id}
                            onClick={(e) => handleResendReceiptEmail(e, ord.id)}
                            title={`Email receipt to ${user?.email || 'your email'}`}
                            className="inline-flex cursor-pointer items-center gap-1 rounded-lg border border-solid border-[var(--rb-border)] bg-[var(--rb-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--rb-text)] transition-colors hover:bg-[var(--rb-surface-cream)] disabled:opacity-50"
                          >
                            <Mail size={11} />
                            <span>{resendingOrderId === ord.id ? 'Sending...' : 'Email'}</span>
                          </button>

                          <div className="text-right">
                            <div className="font-mono text-[13px] font-bold text-[var(--rb-text)]">
                              {formatMoneyMinor(ord.totalMinor, ord.currency)}
                            </div>
                            <div className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#15803d] dark:text-[#BAD797]">
                              <CheckCircle2 size={11} />
                              <span>{isFreeRow ? 'Active' : 'Paid'}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Right: Interactive RewriteBot Thermal Receipt Printer */}
          <div className="flex flex-col items-center rounded-2xl border border-solid border-[var(--rb-border-light)] bg-[var(--rb-surface-cream)] px-4 py-8">
            <p className="mb-4 text-center text-[11px] font-bold uppercase tracking-widest text-[var(--rb-text-muted)]">
              Interactive Thermal Receipt · Pull Down to Tear
            </p>
            <ReceiptPrinter
              store="REWRITEBOT STUDIO"
              address={user?.email || 'Cloud & BYOK Writing Engine'}
              orderNumber={receiptView.orderNumber}
              table={receiptView.table}
              date={receiptView.date}
              message={receiptView.message}
              items={receiptView.items}
              taxRate={receiptView.taxRate}
              tips={selectedPlan.id === 'free' ? [0] : [0, 0.05, 0.1, 0.15]}
              defaultTip={receiptView.defaultTip}
              onTipChange={(nextTip) => {
                if (!activeReceiptOrder && selectedPlan.id !== 'free') setTipRate(nextTip);
              }}
              currency={receiptView.currency}
              printTrigger={printTrigger}
            />
          </div>
        </section>
      </main>

      {/* Rork-Inspired Confetti Payment Success Dialog */}
      <PaymentSuccessModal
        open={showSuccessModal}
        order={successOrder}
        dailyManagedLimit={successLimit}
        emailReceipt={successEmailReceipt}
        onGoToStudio={() => {
          setShowSuccessModal(false);
          navigate('/app');
        }}
        onClose={() => setShowSuccessModal(false)}
      />
    </div>
  );
}
