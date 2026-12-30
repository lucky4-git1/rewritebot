"use client";

import { useCallback, useEffect, useRef, useState, type PointerEvent } from "react";
import {
  AnimatePresence,
  animate,
  motion,
  useInView,
  useMotionValue,
  useMotionValueEvent,
  useReducedMotion,
  useTransform,
} from "framer-motion";
import { cn } from "@/lib/utils";

/* -------------------------------------------------------------------------- */
/*  Types                                                                     */
/* -------------------------------------------------------------------------- */

export interface ReceiptItem {
  name: string;
  quantity?: number;
  /** Price of one */
  price: number;
}

export interface ReceiptPrinterProps {
  store?: string;
  address?: string;
  /** Printed as given */
  date?: string;
  orderNumber?: string;
  /** Right of the order number */
  table?: string;
  /** Last line, under the barcode */
  message?: string;
  items?: ReceiptItem[];
  /** Tax rate (0 is 0% extra tax) */
  taxRate?: number;
  /** Tip choices, 0.15 is 15% */
  tips?: number[];
  defaultTip?: number;
  onTipChange?: (tipRate: number) => void;
  currency?: string;
  /** Print once as soon as the printer scrolls into view */
  autoPrint?: boolean;
  /** Change trigger to cleanly auto-reset & feed a new verified receipt */
  printTrigger?: string | number;
  onPrint?: (total: number) => void;
  onTear?: () => void;
  className?: string;
}

const DEFAULT_ITEMS: ReceiptItem[] = [
  { name: "Creator Pro (Monthly)", quantity: 1, price: 199 },
  { name: "500/day Llama 3.3 70B", quantity: 1, price: 0 },
  { name: "Compare & Guard Suite", quantity: 1, price: 0 },
];

type Phase = "idle" | "printing" | "printed" | "torn" | "leaving";

const TEAR = 74; // px of pulling before the paper gives
const HOLD = 0.24; // how much it follows until then
const REST = { y: 30, r: -2.2 };
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const TEETH_DOWN = "conic-gradient(from -45deg at bottom,#0000,#000 1deg 89deg,#0000 90deg)";
const TEETH_UP = "conic-gradient(from 135deg at top,#0000,#000 1deg 89deg,#0000 90deg)";

/** The motor: one line, a breath, the next line. Longer breaths where the layout changes. */
const LINES = 21;
const feed = (() => {
  const at = [0];
  const times = [0];
  const weight = Array.from({ length: LINES }, (_, i) => 1 + ((i * 7) % 5) * 0.13 + (i === 4 || i === 11 || i === 16 ? 0.9 : 0));
  const sum = weight.reduce((a, b) => a + b, 0);
  let t = 0;
  weight.forEach((w, i) => {
    at.push((i + 1) / LINES, (i + 1) / LINES);
    times.push((t + Math.min(0.62, w * 0.6)) / sum, i === LINES - 1 ? 1 : (t + w) / sum);
    t += w;
  });
  return { at, times };
})();

/* -------------------------------------------------------------------------- */
/*  Component                                                                 */
/* -------------------------------------------------------------------------- */

export function ReceiptPrinter({
  store = "REWRITEBOT STUDIO",
  address = "Cloud & BYOK Writing Engine",
  date = "28 Dec 2026, 11:30",
  orderNumber = "RB-PRO-0417",
  table = "30 Days",
  message = "Say it better. Instantly.",
  items = DEFAULT_ITEMS,
  taxRate = 0,
  tips = [0, 0.05, 0.1, 0.15],
  defaultTip = 0,
  onTipChange,
  currency = "INR",
  autoPrint = true,
  printTrigger,
  onPrint,
  onTear,
  className,
}: ReceiptPrinterProps) {
  const reduce = useReducedMotion();
  const root = useRef<HTMLDivElement>(null);
  const seen = useInView(root, { once: true, amount: 0.35 });
  const [phase, setPhase] = useState<Phase>("idle");
  const now = useRef<Phase>("idle");
  const [tip, setTip] = useState(defaultTip);
  const go = (p: Phase) => {
    now.current = p;
    setPhase(p);
  };

  useEffect(() => {
    setTip(defaultTip);
  }, [defaultTip]);

  const locale = currency === "INR" ? "en-IN" : "en-US";
  const money = (v: number) =>
    new Intl.NumberFormat(locale, {
      style: "currency",
      currency,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(v);
  const plain = (v: number) => v.toFixed(2);
  const seed = [...orderNumber].reduce((h, c) => (h * 31 + c.charCodeAt(0)) % 9973, 7);
  const subtotal = items.reduce((s, i) => s + i.price * (i.quantity ?? 1), 0);
  const tax = Math.round(subtotal * taxRate * 100) / 100;
  const tipValue = Math.round(subtotal * tip * 100) / 100;
  const total = subtotal + tax + tipValue;

  const amount = useMotionValue(total);
  const amountText = useTransform(amount, (v) => money(v));
  useEffect(() => {
    if (reduce) {
      amount.set(total);
      return;
    }
    const a = animate(amount, total, { duration: 0.35, ease: [0.23, 1, 0.32, 1] });
    return () => a.stop();
  }, [total, amount, reduce, currency]);

  /* ---- Paper ---- */
  const fed = useMotionValue(0);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const r = useMotionValue(0);
  const fade = useMotionValue(1);
  const grip = useMotionValue(0);
  const paper = useTransform([fed, x, y, r], (vals: number[]) => {
    const [f = 0, dx = 0, dy = 0, deg = 0] = vals;
    return `translate(${dx.toFixed(2)}px, calc(${((f - 1) * 100).toFixed(2)}% + ${dy.toFixed(2)}px)) rotate(${deg.toFixed(2)}deg)`;
  });

  const print = useCallback(() => {
    if (now.current !== "idle") return;
    onPrint?.(total);
    if (reduce) {
      fed.set(1);
      return go("printed");
    }
    go("printing");
    animate(fed, feed.at, {
      duration: 2.1,
      times: feed.times,
      ease: "linear",
      onComplete: () => go("printed"),
    });
  }, [fed, onPrint, reduce, total]);

  const started = useRef(false);
  useEffect(() => {
    if (!autoPrint || !seen || started.current) return;
    const id = window.setTimeout(() => {
      started.current = true;
      print();
    }, 350);
    return () => window.clearTimeout(id);
  }, [autoPrint, seen, print]);

  // Allow caller (e.g. post-payment or selecting a historical invoice) to trigger a fresh print
  const lastTrigger = useRef(printTrigger);
  useEffect(() => {
    if (printTrigger === undefined || printTrigger === lastTrigger.current) return;
    lastTrigger.current = printTrigger;
    [fed, x, y, r, fade, grip].forEach((m) => m.stop());
    fed.set(0);
    x.set(0);
    y.set(0);
    r.set(0);
    fade.set(1);
    grip.set(0);
    go("idle");
    const id = window.setTimeout(() => {
      started.current = true;
      print();
    }, 120);
    return () => window.clearTimeout(id);
  }, [printTrigger, fed, x, y, r, fade, grip, print]);

  const settle = (vx = 0, vy = 0) => {
    const s = reduce ? { duration: 0 } : { type: "spring" as const, duration: 0.55, bounce: 0.24 };
    animate(y, REST.y, { ...s, velocity: vy });
    animate(x, 0, { ...s, velocity: vx });
    animate(r, REST.r, s);
  };
  const tear = () => {
    go("torn");
    if ("vibrate" in navigator) navigator.vibrate?.([8, 14, 12]);
    onTear?.();
  };
  const next = () => {
    go("leaving");
    const out = { duration: reduce ? 0.12 : 0.24, ease: [0.4, 0, 0.8, 0.6] as [number, number, number, number] };
    if (!reduce) animate(y, REST.y + 90, out);
    animate(fade, 0, {
      ...out,
      onComplete: () => {
        fed.set(0);
        x.set(0);
        y.set(0);
        r.set(0);
        fade.set(1);
        go("idle");
      },
    });
  };

  /* ---- Pull ---- */
  const drag = useRef<{ id: number; sx: number; sy: number; bx: number; by: number; dx: number; dy: number; free: boolean; held: number } | null>(null);
  const follow = () => {
    const d = drag.current;
    if (!d) return;
    if (!d.free) {
      const pull = d.dy < 0 ? d.dy * 0.06 : d.dy * HOLD;
      y.set(pull);
      x.set(d.dx * 0.03);
      r.set(clamp(-d.dx * 0.014 * clamp(d.dy / TEAR, 0, 1), -2.4, 2.4));
    } else {
      const g = grip.get();
      y.set(d.by + d.dy - g * d.held);
      x.set(d.bx + d.dx * (1 - g * 0.97));
      r.set(clamp(d.dx * 0.035, -9, 9) * (1 - g) + r.get() * g);
    }
  };
  useMotionValueEvent(grip, "change", follow);

  const down = (e: PointerEvent<HTMLDivElement>) => {
    if ((phase !== "printed" && phase !== "torn") || drag.current || (e.pointerType === "mouse" && e.button !== 0)) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    [x, y, r].forEach((m) => m.stop());
    grip.stop();
    grip.set(0);
    drag.current = {
      id: e.pointerId,
      sx: e.clientX,
      sy: e.clientY,
      bx: x.get(),
      by: phase === "torn" ? y.get() : 0,
      dx: 0,
      dy: 0,
      free: phase === "torn",
      held: 0,
    };
  };
  const move = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    d.dx = e.clientX - d.sx;
    d.dy = e.clientY - d.sy;
    if (!d.free && d.dy > TEAR) {
      d.held = d.dy * (1 - HOLD);
      d.free = true;
      grip.set(1);
      if (reduce) grip.set(0);
      else animate(grip, 0, { type: "spring", duration: 0.32, bounce: 0.2 });
      tear();
    }
    follow();
  };
  const up = (e: PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    if (!d || d.id !== e.pointerId) return;
    drag.current = null;
    grip.stop();
    if (d.free) return settle(x.getVelocity(), y.getVelocity());
    const s = { type: "spring" as const, duration: 0.4, bounce: 0.3 };
    animate(y, 0, s);
    animate(x, 0, s);
    animate(r, 0, s);
  };

  const action = { idle: "Print receipt", printing: "Printing", printed: "Tear off", torn: "New receipt", leaving: "New receipt" }[phase];
  const press = () => {
    if (phase === "idle") print();
    else if (phase === "printed") {
      tear();
      settle(0, 260);
    } else if (phase === "torn") next();
  };
  const status = { idle: "Ready", printing: "Printing", printed: "Pull to tear", torn: "Saved", leaving: "Ready" }[phase];
  const out = phase === "printed" || phase === "torn";
  const cut = phase === "torn" || phase === "leaving";
  const rule = "my-3 border-t border-dashed border-[#251F20]/30";
  const line = "flex justify-between gap-4";

  return (
    <div ref={root} className={cn("relative w-full max-w-[356px] select-none pb-10", className)}>
      {/* ------------------------------ Cherry Printer Chassis ------------------------------ */}
      <motion.div
        className="relative rounded-[30px] bg-[linear-gradient(180deg,#7a1134,#5a0621_46%,#380314)] p-4 pb-9 text-[#F7F3EB] shadow-[inset_0_1.5px_0_rgba(255,255,255,0.28),inset_0_-3px_6px_rgba(0,0,0,0.45),0_30px_44px_-24px_rgba(56,3,20,0.85)] dark:shadow-[inset_0_1.5px_0_rgba(255,255,255,0.22),inset_0_-3px_6px_rgba(0,0,0,0.55),0_30px_50px_-20px_#000]"
        animate={{ y: phase === "printing" && !reduce ? [0, 0.7, 0, 0.5, 0] : 0 }}
        transition={phase === "printing" ? { duration: 0.22, repeat: Infinity, ease: "linear" } : { duration: 0.1 }}
      >
        <div className="flex h-[74px] items-center justify-between rounded-[18px] bg-[#14090D] px-4 shadow-[inset_0_2px_7px_rgba(0,0,0,0.9),0_1px_0_rgba(255,255,255,0.14)]">
          <div>
            <p className="m-0 text-[12px] font-medium text-[#e8c6d0]">Total Due</p>
            <motion.p className="m-0 text-[26px] font-semibold leading-8 tracking-[-0.035em] tabular-nums text-[#BAD797]">
              {amountText}
            </motion.p>
          </div>
          <p role="status" className="m-0 flex items-center gap-2 text-[12.5px] font-medium text-[#f2dce2]">
            {status}
            <span
              aria-hidden
              className={cn(
                "size-2 rounded-full transition-[background-color,box-shadow] duration-200",
                phase === "printing"
                  ? "animate-pulse bg-[#ffc14d] shadow-[0_0_8px_#ffc14d]"
                  : "bg-[#BAD797] shadow-[0_0_8px_#BAD797]"
              )}
            />
          </p>
        </div>

        <div className="mt-3 flex items-center gap-2">
          <div role="radiogroup" aria-label="Support Tip" className="flex flex-1 gap-1.5">
            {tips.map((t) => (
              <button
                key={t}
                type="button"
                role="radio"
                aria-checked={tip === t}
                aria-label={t ? `${Math.round(t * 100)}% support tip` : "No tip"}
                disabled={phase !== "idle"}
                onClick={() => {
                  setTip(t);
                  onTipChange?.(t);
                }}
                className={cn(
                  "h-10 flex-1 rounded-[12px] border-0 text-[12.5px] font-semibold tabular-nums outline-none transition-[background-color,color,transform,box-shadow,opacity] duration-100 focus-visible:ring-2 focus-visible:ring-[#BAD797] enabled:cursor-pointer enabled:active:translate-y-[2px]",
                  tip === t
                    ? "translate-y-[1.5px] bg-[#25020e] text-[#BAD797] shadow-[inset_0_2px_4px_rgba(0,0,0,0.6),0_1px_0_rgba(255,255,255,0.14)] [text-shadow:0_0_10px_rgba(186,215,151,0.45)]"
                    : "bg-[#881c40] text-[#F7F3EB] shadow-[inset_0_1px_0_rgba(255,255,255,0.22),0_2.5px_0_#2b0311] enabled:active:shadow-[inset_0_1px_0_rgba(255,255,255,0.18),0_0.5px_0_#2b0311]",
                  phase !== "idle" && tip !== t && "opacity-55"
                )}
              >
                {t ? `${Math.round(t * 100)}%` : "0%"}
              </button>
            ))}
          </div>
        </div>

        <button
          type="button"
          onClick={press}
          aria-disabled={phase === "printing" || phase === "leaving"}
          className={cn(
            "relative mt-3 h-[48px] w-full overflow-hidden rounded-[15px] border-0 bg-[linear-gradient(180deg,#FAF6EF,#EDE3D2)] text-[15px] font-bold tracking-[-0.015em] text-[#460319] shadow-[inset_0_1px_0_#fff,0_3px_0_#2b0311,0_10px_16px_-6px_rgba(0,0,0,0.48)] outline-none transition-[transform,box-shadow] duration-100 cursor-pointer active:translate-y-[2px] active:shadow-[inset_0_1px_0_#fff,0_1px_0_#2b0311,0_4px_8px_-4px_rgba(0,0,0,0.48)] focus-visible:ring-2 focus-visible:ring-[#BAD797]",
            phase === "printing" && "cursor-default"
          )}
        >
          <AnimatePresence initial={false}>
            <motion.span
              key={action}
              className={cn("absolute inset-0 grid place-items-center", phase === "printing" && "text-[#460319]/65")}
              initial={{ opacity: 0, y: reduce ? 0 : 10, filter: "blur(3px)" }}
              animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
              exit={{ opacity: 0, y: reduce ? 0 : -10, filter: "blur(3px)" }}
              transition={{ duration: 0.18, ease: [0.23, 1, 0.32, 1] }}
            >
              {action}
            </motion.span>
          </AnimatePresence>
        </button>

        {/* Slot, with the stub that stays behind after tearing */}
        <div
          aria-hidden
          className="absolute inset-x-6 bottom-[13px] h-[11px] rounded-full bg-[#120409] shadow-[inset_0_2px_4px_#000,0_1px_0_rgba(255,255,255,0.2)]"
        >
          {cut && (
            <span
              className="absolute inset-x-[15px] top-[5px] h-[8px] bg-[#ede5d6]"
              style={{ mask: `${TEETH_DOWN} 50%/9px 100%`, WebkitMask: `${TEETH_DOWN} 50%/9px 100%` }}
            />
          )}
        </div>
      </motion.div>

      {/* ------------------------------- Warm Cream Receipt Paper ------------------------------- */}
      <div className="relative -mt-[19px] px-[20px] sm:px-[34px]" style={{ clipPath: "inset(0 -80px -260px -80px)" }}>
        <motion.div
          role="group"
          aria-label={`Receipt from ${store}`}
          aria-hidden={!out}
          onPointerDown={down}
          onPointerMove={move}
          onPointerUp={up}
          onPointerCancel={up}
          style={{ transform: paper, opacity: fade, transformOrigin: "50% 0%" }}
          className={cn(
            "will-change-transform",
            out && "cursor-grab active:cursor-grabbing",
            phase === "printed" ? "touch-none" : "touch-pan-y"
          )}
        >
          <div className="[filter:drop-shadow(0_1px_1px_rgba(37,31,32,0.18))_drop-shadow(0_16px_16px_rgba(37,31,32,0.18))]">
            {!cut && <span aria-hidden className="absolute inset-x-0 -top-12 h-[49px] bg-[#f2ebe0]" />}
            <div
              className="relative bg-[linear-gradient(180deg,#f2ebe0,#fffdf8_40%,#F7F3EB)] px-4 pb-8 pt-7 font-mono text-[11px] leading-[18px] text-[#251F20] sm:px-5 sm:text-[12px] sm:leading-[19px]"
              style={
                cut
                  ? {
                      mask: `${TEETH_UP} top/9px 51% repeat-x,${TEETH_DOWN} bottom/9px 51% repeat-x`,
                      WebkitMask: `${TEETH_UP} top/9px 51% repeat-x,${TEETH_DOWN} bottom/9px 51% repeat-x`,
                    }
                  : { mask: `${TEETH_DOWN} 50%/9px 100%`, WebkitMask: `${TEETH_DOWN} 50%/9px 100%` }
              }
            >
              <p className="m-0 text-center font-sans text-[16px] font-bold leading-6 tracking-[-0.02em] text-[#670626] sm:text-[17px]">
                {store}
              </p>
              <p className="m-0 mt-0.5 truncate text-center text-[10.5px] text-[#5a5052] sm:text-[11px]">{address}</p>
              <div className={rule} />
              <p className={cn(line, "m-0 text-[10.5px] sm:text-[11.5px]")}>
                <span className="truncate">Ref {orderNumber}</span>
                <span className="shrink-0">{table}</span>
              </p>
              <p className="m-0 text-[11px] text-[#5a5052]">{date}</p>
              <div className={rule} />
              {items.map((i) => (
                <p key={i.name} className={cn(line, "m-0")}>
                  <span className="truncate">
                    {i.quantity ?? 1}x {i.name}
                  </span>
                  <span className="tabular-nums">{plain(i.price * (i.quantity ?? 1))}</span>
                </p>
              ))}
              <div className={rule} />
              <p className={cn(line, "m-0")}>
                <span>Subtotal</span>
                <span className="tabular-nums">{plain(subtotal)}</span>
              </p>
              <p className={cn(line, "m-0")}>
                <span>{currency === "INR" ? "GST" : "Tax"} {+(taxRate * 100).toFixed(2)}%</span>
                <span className="tabular-nums">{plain(tax)}</span>
              </p>
              {tip > 0 && (
                <p className={cn(line, "m-0")}>
                  <span>Support {Math.round(tip * 100)}%</span>
                  <span className="tabular-nums">{plain(tipValue)}</span>
                </p>
              )}
              <p className={cn(line, "m-0 mt-1.5 text-[16px] font-bold leading-6 text-[#670626]")}>
                <span>Total</span>
                <span className="tabular-nums tracking-[-0.03em]">{money(total)}</span>
              </p>
              <svg viewBox="0 0 220 34" preserveAspectRatio="none" className="mt-4 h-[34px] w-full" aria-hidden>
                {Array.from({ length: 55 }, (_, i) => (
                  <rect
                    key={i}
                    x={i * 4}
                    width={[1.3, 2.6, 1.3, 3.2, 0, 2][(i * 13 + seed + ((i * i) % 7)) % 6]}
                    height={34}
                    fill="#251F20"
                  />
                ))}
              </svg>
              <p className="m-0 mt-2 text-center text-[11px] font-semibold text-[#5a5052]">{message}</p>
            </div>
          </div>
        </motion.div>
        <span
          aria-hidden
          className={cn(
            "pointer-events-none absolute inset-x-[36px] top-0 h-[18px] bg-[linear-gradient(180deg,rgba(37,31,32,0.4),rgba(37,31,32,0))] transition-opacity duration-150",
            (phase === "idle" || cut) && "opacity-0"
          )}
        />
      </div>
    </div>
  );
}

export default ReceiptPrinter;
