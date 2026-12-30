import type { BillingOrderSummary, BillingPlanSpec, EmailReceiptStatus } from '@rewritebot/shared';
import { config } from '../../config';
import { prisma } from '../../database/prisma';
import { sendEmailMessage } from '../mailer/mailer.transport';

interface SendReceiptInput {
  recipientName: string;
  recipientEmail: string;
  order: BillingOrderSummary;
  plan: BillingPlanSpec;
  planExpiresAt?: string | null;
}

function formatMoney(minor: number, currency: 'INR' | 'USD'): string {
  const locale = currency === 'INR' ? 'en-IN' : 'en-US';
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(minor / 100);
}

function formatUtcDate(dateInput: string | Date): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  }).format(new Date(dateInput)) + ' UTC';
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function buildReceiptEmail(input: SendReceiptInput): { subject: string; html: string; text: string } {
  const { recipientName, recipientEmail, order, plan, planExpiresAt } = input;
  const isFree = order.planId === 'free' && order.totalMinor === 0;
  const receiptRef = order.razorpayPaymentId || order.razorpayOrderId;
  const issuedDate = formatUtcDate(order.paidAt || order.createdAt);
  const validUntil = planExpiresAt
    ? formatUtcDate(planExpiresAt)
    : isFree
    ? 'Ongoing (No Expiry)'
    : '30 Days from Activation';

  const subtotalText = formatMoney(order.subtotalMinor, order.currency);
  const taxText = formatMoney(order.taxMinor, order.currency);
  const tipText = formatMoney(order.tipMinor, order.currency);
  const totalText = formatMoney(order.totalMinor, order.currency);
  const taxLabel = order.currency === 'INR' && order.taxMinor > 0 ? 'GST (18%)' : 'Tax & Fees (0%)';
  const paymentMethod = isFree ? 'No Charge — Starter Free Plan' : 'Razorpay Verified Checkout';
  const statusLabel = isFree ? 'Active · Free Plan' : 'Paid · Verified';
  const safeAppBase = config.app.url.replace(/\/$/, '');

  const subject = isFree
    ? `RewriteBot Studio — Plan Confirmation & Receipt (${receiptRef})`
    : `RewriteBot Studio — Payment Receipt ${totalText} (${receiptRef})`;

  const preheader = `${plan.name} receipt ${receiptRef} · ${totalText} · Issued ${issuedDate}`;

  const text = [
    'REWRITEBOT STUDIO — BILLING RECEIPT',
    '------------------------------------------------------------',
    `Receipt Number  : ${receiptRef}`,
    `Order Reference : ${order.razorpayOrderId}`,
    `Status          : ${statusLabel}`,
    `Issue Date      : ${issuedDate}`,
    `Billed To       : ${recipientName} <${recipientEmail}>`,
    `Plan            : ${plan.name}`,
    `Daily Allowance : ${plan.dailyManagedLimit.toLocaleString()} Llama 3.3 70B requests/day + Unlimited BYOK & Ollama`,
    `Coverage        : ${validUntil}`,
    `Payment Method  : ${paymentMethod}`,
    '',
    'LINE ITEMS',
    `  1 x ${order.planName} (${isFree ? 'Starter Tier' : '30-Day Pass'}): ${subtotalText}`,
    `  ${taxLabel}: ${taxText}`,
    ...(order.tipMinor > 0 ? [`  Creator Support Tip: ${tipText}`] : []),
    '------------------------------------------------------------',
    `  Total Paid: ${totalText}`,
    '',
    `Open RewriteBot Studio: ${safeAppBase}/app`,
    `Manage Billing & Receipts: ${safeAppBase}/billing`,
    '',
    'This is an automated transactional receipt from RewriteBot Studio.',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:28px 16px;background:#F7F3EB;font-family:Inter,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif;color:#251F20;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${escapeHtml(preheader)}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;margin:0 auto;background:#FFFFFF;border:1px solid #E0D7CB;border-radius:16px;overflow:hidden;box-shadow:0 4px 20px rgba(37,31,32,0.06);">
    <tr>
      <td style="background:#670626;padding:24px 28px;color:#FAF6EF;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
          <tr>
            <td style="vertical-align:top;">
              <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#BAD797;margin-bottom:6px;">
                RewriteBot Studio &middot; Official Receipt
              </div>
              <h1 style="margin:0;font-size:22px;font-weight:700;line-height:1.25;color:#FAF6EF;">
                ${escapeHtml(plan.name)} ${isFree ? 'Plan Confirmation' : 'Payment Receipt'}
              </h1>
            </td>
            <td align="right" style="vertical-align:top;">
              <span style="display:inline-block;padding:5px 11px;border-radius:999px;background:rgba(186,215,151,0.18);border:1px solid rgba(186,215,151,0.45);color:#BAD797;font-size:11px;font-weight:700;letter-spacing:0.04em;white-space:nowrap;">
                ${escapeHtml(statusLabel.toUpperCase())}
              </span>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <tr>
      <td style="padding:26px 28px;">
        <p style="margin:0 0 20px;font-size:14px;line-height:1.6;color:#4a4042;">
          Hi <strong>${escapeHtml(recipientName)}</strong>, thank you for choosing RewriteBot Studio. Below are the confirmed billing details and receipt record for your account.
        </p>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FAF6EF;border:1px solid #E0D7CB;border-radius:12px;padding:14px 18px;margin-bottom:22px;font-size:13px;">
          <tr>
            <td style="padding:6px 0;color:#6b5f61;width:44%;">Receipt Number</td>
            <td align="right" style="padding:6px 0;font-family:'SFMono-Regular',Consolas,monospace;font-weight:700;color:#670626;">${escapeHtml(receiptRef)}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#6b5f61;">Order Reference</td>
            <td align="right" style="padding:6px 0;font-family:'SFMono-Regular',Consolas,monospace;color:#251F20;">${escapeHtml(order.razorpayOrderId)}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#6b5f61;">Billed To</td>
            <td align="right" style="padding:6px 0;font-weight:600;color:#251F20;">${escapeHtml(recipientEmail)}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#6b5f61;">Issue Date</td>
            <td align="right" style="padding:6px 0;color:#251F20;">${escapeHtml(issuedDate)}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#6b5f61;">Coverage Period</td>
            <td align="right" style="padding:6px 0;font-weight:600;color:#251F20;">${escapeHtml(validUntil)}</td>
          </tr>
          <tr>
            <td style="padding:6px 0;color:#6b5f61;">Payment Method</td>
            <td align="right" style="padding:6px 0;color:#251F20;">${escapeHtml(paymentMethod)}</td>
          </tr>
        </table>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-collapse:collapse;font-size:13.5px;margin-bottom:18px;">
          <thead>
            <tr style="border-bottom:2px solid #E0D7CB;">
              <th align="left" style="padding:0 0 8px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#6b5f61;">Description</th>
              <th align="center" style="padding:0 8px 8px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#6b5f61;">Qty</th>
              <th align="right" style="padding:0 0 8px;font-size:11px;font-weight:700;text-transform:uppercase;letter-spacing:0.06em;color:#6b5f61;">Amount</th>
            </tr>
          </thead>
          <tbody>
            <tr style="border-bottom:1px solid #F0EAE0;">
              <td style="padding:12px 0;color:#251F20;">
                <div style="font-weight:600;">${escapeHtml(order.planName)}</div>
                <div style="font-size:12px;color:#6b5f61;margin-top:2px;">
                  ${plan.dailyManagedLimit.toLocaleString()} managed Llama 3.3 70B rewrites/day &middot; Unlimited BYOK &amp; Ollama
                </div>
              </td>
              <td align="center" style="padding:12px 8px;color:#6b5f61;">1</td>
              <td align="right" style="padding:12px 0;font-family:'SFMono-Regular',Consolas,monospace;font-weight:600;color:#251F20;">${escapeHtml(subtotalText)}</td>
            </tr>
            <tr>
              <td colspan="2" style="padding:8px 0 4px;color:#6b5f61;">${escapeHtml(taxLabel)}</td>
              <td align="right" style="padding:8px 0 4px;font-family:'SFMono-Regular',Consolas,monospace;color:#6b5f61;">${escapeHtml(taxText)}</td>
            </tr>
            ${
              order.tipMinor > 0
                ? `<tr>
                     <td colspan="2" style="padding:4px 0;color:#6b5f61;">Creator Support Tip</td>
                     <td align="right" style="padding:4px 0;font-family:'SFMono-Regular',Consolas,monospace;color:#6b5f61;">${escapeHtml(tipText)}</td>
                   </tr>`
                : ''
            }
            <tr>
              <td colspan="2" style="padding:12px 0 4px;border-top:1px dashed #D8CEC0;font-size:15.5px;font-weight:700;color:#670626;">Total Paid</td>
              <td align="right" style="padding:12px 0 4px;border-top:1px dashed #D8CEC0;font-size:15.5px;font-family:'SFMono-Regular',Consolas,monospace;font-weight:700;color:#670626;">${escapeHtml(totalText)}</td>
            </tr>
          </tbody>
        </table>

        <div style="margin-top:22px;">
          <a href="${escapeHtml(`${safeAppBase}/app`)}" style="display:inline-block;margin:0 10px 8px 0;padding:11px 20px;border-radius:10px;background:#670626;color:#FAF6EF;text-decoration:none;font-size:13.5px;font-weight:700;">
            Open Writing Studio &rarr;
          </a>
          <a href="${escapeHtml(`${safeAppBase}/billing`)}" style="display:inline-block;margin:0 0 8px 0;padding:11px 18px;border-radius:10px;background:#FAF6EF;border:1px solid #E0D7CB;color:#251F20;text-decoration:none;font-size:13.5px;font-weight:600;">
            View Billing History
          </a>
        </div>

        <p style="margin:22px 0 0;padding-top:16px;border-top:1px solid #F0EAE0;font-size:11.5px;line-height:1.55;color:#8c8082;">
          This automated transactional receipt was generated for <strong>${escapeHtml(recipientEmail)}</strong> by RewriteBot Studio. Keep this email for your billing records.
        </p>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, html, text };
}

export async function sendReceiptEmail(input: SendReceiptInput): Promise<EmailReceiptStatus> {
  const { subject, html, text } = buildReceiptEmail(input);
  const res = await sendEmailMessage({
    to: input.recipientEmail,
    subject,
    html,
    text,
    stream: 'transactional',
  });

  await prisma.emailDispatchLog
    .create({
      data: {
        recipientEmail: input.recipientEmail,
        stream: 'transactional',
        eventType: input.order.planId === 'free' ? 'billing.receipt.free' : 'billing.receipt.paid',
        subject,
        status: res.sent ? 'sent' : 'failed',
        provider: res.provider,
        errorMessage: res.reason ?? null,
      },
    })
    .catch(() => {});

  return {
    sent: res.sent,
    recipientEmail: input.recipientEmail,
    provider: res.provider,
    reason: res.reason,
  };
}
