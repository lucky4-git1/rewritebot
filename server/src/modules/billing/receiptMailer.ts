import axios from 'axios';
import nodemailer from 'nodemailer';
import type { BillingOrderSummary, BillingPlanSpec, EmailReceiptStatus } from '@rewritebot/shared';
import { config } from '../../config';
import { logger } from '../../config/logger';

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

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function buildReceiptEmail(input: SendReceiptInput): { subject: string; html: string; text: string } {
  const { recipientName, recipientEmail, order, plan, planExpiresAt } = input;
  const isFree = order.planId === 'free' && order.totalMinor === 0;
  const receiptRef = order.razorpayPaymentId || order.razorpayOrderId;
  const issuedDate = new Date(order.paidAt || order.createdAt).toUTCString();
  const validUntil = planExpiresAt ? new Date(planExpiresAt).toUTCString() : isFree ? 'Forever (No Expiry)' : '30 Days';

  const subtotalText = formatMoney(order.subtotalMinor, order.currency);
  const taxText = formatMoney(order.taxMinor, order.currency);
  const tipText = formatMoney(order.tipMinor, order.currency);
  const totalText = formatMoney(order.totalMinor, order.currency);
  const taxLabel = order.currency === 'INR' ? 'GST (18%)' : 'Tax';

  const subject = isFree
    ? `Your RewriteBot ${plan.name} Receipt (${receiptRef})`
    : `Payment Receipt: RewriteBot ${plan.name} — ${totalText} (${receiptRef})`;

  const text = [
    'REWRITEBOT STUDIO — OFFICIAL RECEIPT',
    '====================================',
    `Customer: ${recipientName} (${recipientEmail})`,
    `Receipt / Payment Ref: ${receiptRef}`,
    `Order Reference: ${order.razorpayOrderId}`,
    `Plan: ${plan.name} (${plan.dailyManagedLimit.toLocaleString()} Llama 3.3 70B requests/day)`,
    `Issued At: ${issuedDate}`,
    `Coverage / Valid Until: ${validUntil}`,
    '',
    'ITEMIZED SUMMARY',
    `  1x ${order.planName}: ${subtotalText}`,
    `  ${taxLabel}: ${taxText}`,
    ...(order.tipMinor > 0 ? [`  Creator Support Tip: ${tipText}`] : []),
    `  TOTAL PAID: ${totalText}`,
    '',
    `Status: ${isFree ? 'ACTIVE (FREE TIER)' : 'PAID & VERIFIED'}`,
    '',
    'Thank you for writing with RewriteBot Studio.',
  ].join('\n');

  const html = `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:24px;background:#F7F3EB;font-family:Inter,system-ui,-apple-system,sans-serif;color:#251F20;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E0D7CB;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="background:#670626;padding:24px 28px;color:#FAF6EF;">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#BAD797;margin-bottom:6px;">
          REWRITEBOT STUDIO · OFFICIAL RECEIPT
        </div>
        <h1 style="margin:0;font-size:24px;font-weight:700;color:#FAF6EF;">
          ${escapeHtml(plan.name)} ${isFree ? 'Activated' : 'Confirmed'}
        </h1>
      </td>
    </tr>
    <tr>
      <td style="padding:24px 28px;">
        <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#5a5052;">
          Hi <strong>${escapeHtml(recipientName)}</strong>, here is your verified billing receipt for <strong>${escapeHtml(plan.name)}</strong> (${plan.dailyManagedLimit.toLocaleString()} managed Llama 3.3 70B rewrites/day + unlimited BYOK &amp; local Ollama).
        </p>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#FAF6EF;border:1px solid #E0D7CB;border-radius:12px;padding:16px;margin-bottom:20px;font-size:13px;">
          <tr>
            <td style="padding:5px 0;color:#5a5052;">Customer Email</td>
            <td align="right" style="padding:5px 0;font-weight:600;color:#251F20;">${escapeHtml(recipientEmail)}</td>
          </tr>
          <tr>
            <td style="padding:5px 0;color:#5a5052;">Receipt / Payment Ref</td>
            <td align="right" style="padding:5px 0;font-family:monospace;font-weight:700;color:#670626;">${escapeHtml(receiptRef)}</td>
          </tr>
          <tr>
            <td style="padding:5px 0;color:#5a5052;">Order ID</td>
            <td align="right" style="padding:5px 0;font-family:monospace;color:#251F20;">${escapeHtml(order.razorpayOrderId)}</td>
          </tr>
          <tr>
            <td style="padding:5px 0;color:#5a5052;">Issued Date</td>
            <td align="right" style="padding:5px 0;color:#251F20;">${escapeHtml(issuedDate)}</td>
          </tr>
          <tr>
            <td style="padding:5px 0;color:#5a5052;">Plan Coverage</td>
            <td align="right" style="padding:5px 0;font-weight:600;color:#251F20;">${escapeHtml(validUntil)}</td>
          </tr>
        </table>

        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="border-top:1px dashed #E0D7CB;border-bottom:1px dashed #E0D7CB;padding:12px 0;font-size:13.5px;">
          <tr>
            <td style="padding:5px 0;color:#251F20;">1 &times; ${escapeHtml(order.planName)}</td>
            <td align="right" style="padding:5px 0;font-family:monospace;font-weight:600;">${escapeHtml(subtotalText)}</td>
          </tr>
          <tr>
            <td style="padding:5px 0;color:#5a5052;">${escapeHtml(taxLabel)}</td>
            <td align="right" style="padding:5px 0;font-family:monospace;color:#5a5052;">${escapeHtml(taxText)}</td>
          </tr>
          ${
            order.tipMinor > 0
              ? `<tr><td style="padding:5px 0;color:#5a5052;">Creator Support Tip</td><td align="right" style="padding:5px 0;font-family:monospace;color:#5a5052;">${escapeHtml(tipText)}</td></tr>`
              : ''
          }
          <tr>
            <td style="padding:10px 0 4px;font-size:16px;font-weight:700;color:#670626;">Total Paid</td>
            <td align="right" style="padding:10px 0 4px;font-size:16px;font-family:monospace;font-weight:700;color:#670626;">${escapeHtml(totalText)}</td>
          </tr>
        </table>

        <p style="margin:18px 0 0;font-size:12px;color:#8c8082;">
          Status: <strong>${isFree ? 'ACTIVE FREE PLAN' : 'PAID &amp; HMAC-VERIFIED'}</strong> · RewriteBot Studio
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

  if (config.email.resendApiKey) {
    try {
      await axios.post(
        'https://api.resend.com/emails',
        {
          from: config.email.from,
          to: [input.recipientEmail],
          subject,
          html,
          text,
        },
        {
          headers: {
            Authorization: `Bearer ${config.email.resendApiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 12000,
        }
      );

      logger.info(`Receipt email sent via Resend to ${input.recipientEmail} for order ${input.order.razorpayOrderId}`);
      return {
        sent: true,
        recipientEmail: input.recipientEmail,
        provider: 'resend',
      };
    } catch (err: any) {
      const reason = err?.response?.data?.message || err?.message || 'Resend API failed';
      logger.warn(`Failed to send receipt via Resend to ${input.recipientEmail}:`, reason);
      return {
        sent: false,
        recipientEmail: input.recipientEmail,
        provider: 'resend',
        reason,
      };
    }
  }

  if (config.email.smtpHost && config.email.smtpUser && config.email.smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        host: config.email.smtpHost,
        port: config.email.smtpPort,
        secure: config.email.smtpSecure,
        auth: {
          user: config.email.smtpUser,
          pass: config.email.smtpPass,
        },
      });

      await transporter.sendMail({
        from: config.email.from,
        to: input.recipientEmail,
        subject,
        text,
        html,
      });

      logger.info(`Receipt email sent via SMTP to ${input.recipientEmail} for order ${input.order.razorpayOrderId}`);
      return {
        sent: true,
        recipientEmail: input.recipientEmail,
        provider: 'smtp',
      };
    } catch (err: any) {
      const reason = err?.message || 'SMTP sendMail failed';
      logger.warn(`Failed to send receipt via SMTP to ${input.recipientEmail}:`, reason);
      return {
        sent: false,
        recipientEmail: input.recipientEmail,
        provider: 'smtp',
        reason,
      };
    }
  }

  return {
    sent: false,
    recipientEmail: input.recipientEmail,
    provider: 'none',
    reason: 'Email delivery is not configured on the server (set RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS).',
  };
}
