import React, { useEffect, useRef } from 'react';
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion';
import { ArrowRight, CheckCircle2, Mail, Receipt, ShieldCheck, Sparkles, X } from 'lucide-react';
import type { BillingOrderSummary, EmailReceiptStatus } from '@rewritebot/shared';

interface PaymentSuccessModalProps {
  open: boolean;
  order: BillingOrderSummary | null;
  dailyManagedLimit?: number;
  emailReceipt?: EmailReceiptStatus | null;
  onGoToStudio: () => void;
  onClose: () => void;
}

const CONFETTI_COLORS = ['#670626', '#E27293', '#BAD797', '#EADBB9', '#FAF6EF', '#D94162'];

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vRot: number;
  color: string;
  alpha: number;
}

export const PaymentSuccessModal: React.FC<PaymentSuccessModalProps> = ({
  open,
  order,
  dailyManagedLimit,
  emailReceipt,
  onGoToStudio,
  onClose,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (!open || reduceMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let raf = 0;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const w = window.innerWidth;
    const h = window.innerHeight;
    const particles: Particle[] = [];

    const spawnBurst = (originX: number, originY: number, angleCenter: number, spread: number, count: number) => {
      for (let i = 0; i < count; i++) {
        const angle = angleCenter + (Math.random() - 0.5) * spread;
        const speed = 5 + Math.random() * 10;
        particles.push({
          x: originX,
          y: originY,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2,
          w: 6 + Math.random() * 6,
          h: 4 + Math.random() * 5,
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.24,
          color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
          alpha: 1,
        });
      }
    };

    // Dual surrounding bursts around the centered success modal
    spawnBurst(w * 0.22, h * 0.45, -Math.PI / 3, 1.1, 48);
    spawnBurst(w * 0.78, h * 0.45, (-2 * Math.PI) / 3, 1.1, 48);
    spawnBurst(w * 0.5, h * 0.14, Math.PI / 2, 1.8, 36);

    const tick = () => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.vy += 0.21;
        p.vx *= 0.99;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;
        if (p.y > window.innerHeight * 0.75) {
          p.alpha -= 0.025;
        }
        if (p.alpha <= 0 || p.y > window.innerHeight + 40) {
          particles.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, p.alpha);
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;
        ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        ctx.restore();
      }
      if (particles.length > 0) {
        raf = requestAnimationFrame(tick);
      }
    };

    raf = requestAnimationFrame(tick);

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', resize);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [open, reduceMotion, onClose]);

  const formatTotal = (o: BillingOrderSummary) => {
    const locale = o.currency === 'INR' ? 'en-IN' : 'en-US';
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: o.currency,
      minimumFractionDigits: 2,
    }).format(o.totalMinor / 100);
  };

  return (
    <AnimatePresence>
      {open && order && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="payment-success-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4"
        >
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
            className="fixed inset-0 bg-[#14090D]/75 backdrop-blur-md"
          />

          {/* Confetti canvas surrounding modal */}
          <canvas
            ref={canvasRef}
            aria-hidden="true"
            className="pointer-events-none fixed inset-0 z-10 h-full w-full"
          />

          {/* Success Dialog */}
          <motion.div
            initial={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.88, y: 20 }}
            animate={reduceMotion ? { opacity: 1 } : { opacity: 1, scale: 1, y: 0 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0, scale: 0.94, y: 12 }}
            transition={{ type: 'spring', duration: 0.55, bounce: 0.28 }}
            className="relative z-20 w-full max-w-[440px] overflow-hidden rounded-3xl border border-solid border-[#BAD797]/40 bg-[var(--rb-surface)] p-7 text-center shadow-[0_28px_70px_rgba(20,9,13,0.55)]"
          >
            <button
              type="button"
              onClick={onClose}
              aria-label="Close confirmation dialog"
              className="absolute right-4 top-4 flex h-8 w-8 cursor-pointer items-center justify-center rounded-full border border-[var(--rb-border)] bg-[var(--rb-surface-cream)] text-[var(--rb-text-muted)] transition-colors hover:text-[var(--rb-text)]"
            >
              <X size={15} />
            </button>

            <motion.div
              initial={reduceMotion ? undefined : { scale: 0.5, rotate: -14 }}
              animate={reduceMotion ? undefined : { scale: 1, rotate: 0 }}
              transition={{ type: 'spring', delay: 0.1, duration: 0.55, bounce: 0.42 }}
              className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-[#670626] text-[#BAD797] shadow-[0_12px_28px_rgba(103,6,38,0.35)]"
            >
              <CheckCircle2 size={32} />
            </motion.div>

            <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-solid border-[#BAD797]/45 bg-[#BAD797]/15 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-[#4a662b] dark:text-[#BAD797]">
              <Sparkles size={12} />
              <span>
                {order.planId === 'free' && order.totalMinor === 0
                  ? `Free Plan Activated · ${order.planName}`
                  : `Payment Verified · ${order.planName}`}
              </span>
            </div>

            <h2
              id="payment-success-title"
              className="editorial-headline m-0 text-[28px] font-bold tracking-tight text-[var(--rb-text)]"
            >
              You’re ready to write.
            </h2>

            <p className="mt-2 mb-5 text-[14px] leading-relaxed text-[var(--rb-text-secondary)]">
              Your <strong>{order.planName}</strong> plan is active
              {dailyManagedLimit ? ` with ${dailyManagedLimit.toLocaleString()} daily Llama 3.3 70B rewrites` : ''} and full studio features unlocked.
            </p>

            {/* Verified Receipt Summary Pill */}
            <div className="mb-6 rounded-2xl border border-solid border-[var(--rb-border)] bg-[var(--rb-surface-cream)] p-4 text-left text-[12.5px]">
              <div className="mb-2 flex items-center justify-between text-[var(--rb-text-secondary)]">
                <span>Amount Paid</span>
                <span className="font-mono text-[14px] font-bold text-[var(--rb-text)]">{formatTotal(order)}</span>
              </div>
              <div className="mb-2 flex items-center justify-between text-[var(--rb-text-secondary)]">
                <span>{order.planId === 'free' ? 'Receipt Reference' : 'Razorpay Payment ID'}</span>
                <span className="font-mono text-[11.5px] font-semibold text-[var(--rb-text)]">
                  {order.razorpayPaymentId || order.razorpayOrderId}
                </span>
              </div>
              <div className="flex items-center gap-1.5 pt-1 text-[11.5px] font-semibold text-[#15803d] dark:text-[#BAD797]">
                <ShieldCheck size={14} />
                <span>
                  {order.planId === 'free'
                    ? 'Starter Free receipt issued & printed'
                    : 'HMAC-SHA256 verified & thermal receipt printed'}
                </span>
              </div>
              {emailReceipt && (
                <div
                  className={`mt-2 flex items-start gap-1.5 text-[11.5px] font-medium ${
                    emailReceipt.sent
                      ? 'text-[#15803d] dark:text-[#BAD797]'
                      : 'text-amber-700 dark:text-amber-300'
                  }`}
                >
                  <Mail size={13} className="mt-0.5 shrink-0" />
                  <span>
                    {emailReceipt.sent
                      ? `Official receipt mailed to ${emailReceipt.recipientEmail}`
                      : `Email pending setup (${emailReceipt.reason || 'configure SMTP / Resend on server'})`}
                  </span>
                </div>
              )}
            </div>

            {/* Primary & Secondary Actions */}
            <div className="flex flex-col gap-2.5 sm:flex-row">
              <button
                type="button"
                onClick={onGoToStudio}
                className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl border-0 bg-[#670626] px-5 py-3 text-[14px] font-bold text-[#FAF6EF] shadow-[0_10px_24px_rgba(103,6,38,0.35)] transition-transform hover:-translate-y-0.5 hover:bg-[#52041e]"
              >
                <span>Go to Studio</span>
                <ArrowRight size={15} color="#BAD797" />
              </button>

              <button
                type="button"
                onClick={onClose}
                className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-[var(--rb-border)] bg-[var(--rb-surface)] px-4 py-3 text-[13.5px] font-semibold text-[var(--rb-text)] transition-colors hover:bg-[var(--rb-surface-cream)]"
              >
                <Receipt size={15} />
                <span>View Receipt</span>
              </button>
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
};
