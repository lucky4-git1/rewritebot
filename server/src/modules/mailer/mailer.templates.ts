import { config } from '../../config';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function sanitizeCtaUrl(rawUrl: string | undefined, safeAppBase: string): string {
  const trimmed = (rawUrl || '').trim();
  if (!trimmed) return `${safeAppBase}/app`;
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) return `${safeAppBase}${trimmed}`;
  return `${safeAppBase}/app`;
}

function wrapEditorialHtml(opts: {
  eyebrow: string;
  headline: string;
  preheader?: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  footerHtml: string;
}): string {
  const safeAppBase = config.app.url.replace(/\/$/, '');
  const resolvedCtaUrl = sanitizeCtaUrl(opts.ctaUrl, safeAppBase);
  const preheaderText = escapeHtml(opts.preheader || opts.headline);

  return `<!DOCTYPE html>
<html lang="en">
<head><meta charset="UTF-8" /></head>
<body style="margin:0;padding:24px;background:#F7F3EB;font-family:Inter,system-ui,-apple-system,sans-serif;color:#251F20;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;mso-hide:all;">${preheaderText}</div>
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;margin:0 auto;background:#FFFFFF;border:1px solid #E0D7CB;border-radius:16px;overflow:hidden;">
    <tr>
      <td style="background:#670626;padding:24px 28px;color:#FAF6EF;">
        <div style="font-size:11px;font-weight:700;letter-spacing:0.12em;text-transform:uppercase;color:#BAD797;margin-bottom:6px;">
          ${escapeHtml(opts.eyebrow)}
        </div>
        <h1 style="margin:0;font-size:23px;font-weight:700;line-height:1.25;color:#FAF6EF;">
          ${escapeHtml(opts.headline)}
        </h1>
      </td>
    </tr>
    <tr>
      <td style="padding:26px 28px;">
        ${opts.bodyHtml}
        ${
          opts.ctaLabel
            ? `<div style="margin-top:22px;">
                 <a href="${escapeHtml(resolvedCtaUrl)}" style="display:inline-block;padding:12px 22px;border-radius:10px;background:#670626;color:#FAF6EF;text-decoration:none;font-size:14px;font-weight:700;">
                   ${escapeHtml(opts.ctaLabel)} &rarr;
                 </a>
               </div>`
            : ''
        }
        <div style="margin-top:24px;padding-top:16px;border-top:1px solid #ECE5DB;font-size:12px;line-height:1.55;color:#8c8082;">
          ${opts.footerHtml}
        </div>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

export function buildWelcomeEmail(input: { name: string; dailyLimit: number }) {
  const safeName = escapeHtml(input.name);
  const subject = 'Welcome to RewriteBot Studio — Your Writing Engine is Ready';
  const text = [
    `Hi ${input.name},`,
    '',
    'Welcome to RewriteBot Studio! Your account is created and ready for syntactic clause restructuring.',
    `- Starter Free (${input.dailyLimit} Llama 3.3 70B rewrites/day): Complete free checkout in Billing to activate it and receive your receipt.`,
    '- Unlimited BYOK: Connect OpenAI, Claude, Groq, Gemini, or local Ollama anytime.',
    '',
    `Activate Starter Free: ${config.app.url.replace(/\/$/, '')}/billing?plan=free`,
  ].join('\n');

  const html = wrapEditorialHtml({
    eyebrow: 'REWRITEBOT STUDIO · WELCOME',
    headline: `Welcome aboard, ${input.name}.`,
    bodyHtml: `
      <p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#251F20;">
        Hi <strong>${safeName}</strong>, your RewriteBot account is ready with syntactic clause inversion, 9 rewrite modes, Freeze Words, and Originality Guard.
      </p>
      <div style="background:#FAF6EF;border:1px solid #E0D7CB;border-radius:12px;padding:16px;font-size:13.5px;line-height:1.6;color:#5a5052;">
        <div><strong>Starter Free (${input.dailyLimit} rewrites/day):</strong> Complete free checkout on the Billing page to activate managed Llama 3.3 70B and get your email receipt.</div>
        <div style="margin-top:6px;"><strong>Prefer BYOK?</strong> Connect your own API key, run local Ollama, or upgrade anytime.</div>
      </div>`,
    ctaLabel: 'Complete Free Plan Setup',
    ctaUrl: '/billing?plan=free',
    footerHtml: 'Sent by RewriteBot Studio · Transactional account onboarding notice.',
  });

  return { subject, html, text };
}

export function buildQuotaAlertEmail(input: {
  name: string;
  used: number;
  limit: number;
  exhausted: boolean;
  resetAt: string;
  unsubscribeUrl?: string;
}) {
  const safeName = escapeHtml(input.name);
  const resetFormatted = new Date(input.resetAt).toUTCString();
  const subject = input.exhausted
    ? `Daily RewriteBot Free Limit Reached (${input.used}/${input.limit})`
    : `Heads up: ${input.used}/${input.limit} Daily RewriteBot Requests Used`;

  const headline = input.exhausted
    ? `You’ve reached today’s ${input.limit}/${input.limit} limit`
    : `You’ve used ${input.used} of ${input.limit} daily requests`;

  const text = [
    `Hi ${input.name},`,
    '',
    input.exhausted
      ? `You have completed all ${input.limit} managed Llama 3.3 70B requests for today. Your daily quota automatically resets at ${resetFormatted}.`
      : `You have used ${input.used} out of your ${input.limit} daily managed Llama 3.3 70B requests. Your allowance resets at ${resetFormatted}.`,
    '',
    'Ways to continue immediately without waiting:',
    `1. Upgrade to Creator Pro (500/day) or Studio Max (2,500/day): ${config.app.url.replace(/\/$/, '')}/billing`,
    `2. Add your own free Groq, OpenRouter, or local Ollama provider: ${config.app.url.replace(/\/$/, '')}/providers`,
    ...(input.unsubscribeUrl ? ['', `Manage quota alert emails: ${input.unsubscribeUrl}`] : []),
  ].join('\n');

  const html = wrapEditorialHtml({
    eyebrow: input.exhausted ? 'REWRITEBOT QUOTA · LIMIT REACHED' : 'REWRITEBOT QUOTA · 80% USED',
    headline,
    bodyHtml: `
      <p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#251F20;">
        Hi <strong>${safeName}</strong>, ${
          input.exhausted
            ? `you have used all <strong>${input.limit}/${input.limit}</strong> built-in Llama 3.3 70B requests for today.`
            : `you’ve used <strong>${input.used}/${input.limit}</strong> built-in Llama 3.3 70B requests today.`
        }
      </p>
      <div style="background:#FAF6EF;border:1px solid #E0D7CB;border-radius:12px;padding:16px;font-size:13.5px;line-height:1.6;color:#5a5052;">
        <div><strong>Next Reset:</strong> ${escapeHtml(resetFormatted)}</div>
        <div style="margin-top:6px;"><strong>Keep writing right now:</strong> Upgrade for up to 2,500 daily cloud requests or connect your own BYOK / local Ollama key for unlimited rewrites.</div>
      </div>`,
    ctaLabel: input.exhausted ? 'Upgrade Plan or View Billing' : 'Explore Plans & Higher Limits',
    ctaUrl: '/billing?plan=pro',
    footerHtml: input.unsubscribeUrl
      ? `You can adjust quota alerts anytime in Studio Preferences or <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:#670626;">unsubscribe from quota emails</a>.`
      : 'Manage alert settings anytime inside RewriteBot Studio.',
  });

  return { subject, html, text };
}

export function buildPlanExpiringEmail(input: {
  name: string;
  planName: string;
  expiresAt: string;
}) {
  const safeName = escapeHtml(input.name);
  const expiresFormatted = new Date(input.expiresAt).toUTCString();
  const subject = `Reminder: Your RewriteBot ${input.planName} Plan Expires Soon`;
  const text = [
    `Hi ${input.name},`,
    '',
    `Your RewriteBot ${input.planName} plan is scheduled to expire on ${expiresFormatted}.`,
    `Renew early in Billing to keep your expanded daily quota without interruption: ${config.app.url.replace(/\/$/, '')}/billing`,
  ].join('\n');

  const html = wrapEditorialHtml({
    eyebrow: 'REWRITEBOT BILLING · RENEWAL REMINDER',
    headline: `Your ${input.planName} plan expires soon`,
    bodyHtml: `
      <p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#251F20;">
        Hi <strong>${safeName}</strong>, your <strong>${escapeHtml(input.planName)}</strong> subscription is valid until <strong>${escapeHtml(expiresFormatted)}</strong>.
      </p>
      <p style="margin:0;font-size:13.5px;line-height:1.6;color:#5a5052;">
        After expiry, your account automatically reverts to Starter Free (25 daily managed requests + unlimited BYOK/Ollama). Renew anytime to extend another 30 days.
      </p>`,
    ctaLabel: 'Renew in Billing',
    ctaUrl: '/billing',
    footerHtml: 'RewriteBot Studio · Subscription Billing Notification',
  });

  return { subject, html, text };
}

export function buildCampaignEmail(input: {
  recipientName: string;
  category: 'update' | 'offer' | 'system';
  badgeText?: string;
  title: string;
  message: string;
  ctaLabel?: string;
  ctaUrl?: string;
  unsubscribeUrl?: string;
}) {
  const safeName = escapeHtml(input.recipientName);
  const eyebrow = input.badgeText?.trim()
    ? `REWRITEBOT · ${input.badgeText.trim().toUpperCase()}`
    : input.category === 'offer'
      ? 'REWRITEBOT · SPECIAL OFFER'
      : input.category === 'update'
        ? 'REWRITEBOT · PRODUCT UPDATE'
        : 'REWRITEBOT · ANNOUNCEMENT';

  const paragraphsHtml = input.message
    .split(/\n{2,}/)
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#251F20;">${escapeHtml(p).replace(/\n/g, '<br />')}</p>`
    )
    .join('');

  const resolvedTextCta = input.ctaUrl
    ? sanitizeCtaUrl(input.ctaUrl, config.app.url.replace(/\/$/, ''))
    : '';
  const text = [
    `Hi ${input.recipientName},`,
    '',
    input.title,
    '',
    input.message,
    ...(resolvedTextCta ? ['', `${input.ctaLabel || 'Open RewriteBot'}: ${resolvedTextCta}`] : []),
    ...(input.unsubscribeUrl ? ['', `Unsubscribe from ${input.category === 'offer' ? 'offers' : 'updates'}: ${input.unsubscribeUrl}`] : []),
  ].join('\n');

  const html = wrapEditorialHtml({
    eyebrow,
    headline: input.title,
    preheader: input.message.slice(0, 110).replace(/\s+/g, ' '),
    bodyHtml: `
      <p style="margin:0 0 12px;font-size:14px;color:#5a5052;">Hi <strong>${safeName}</strong>,</p>
      ${paragraphsHtml}`,
    ctaLabel: input.ctaLabel || 'Open RewriteBot',
    ctaUrl: input.ctaUrl || '/app',
    footerHtml: input.unsubscribeUrl
      ? `You received this because you have a RewriteBot Studio account · <a href="${escapeHtml(input.unsubscribeUrl)}" style="color:#670626;">Unsubscribe from ${input.category === 'offer' ? 'offer notices' : 'product updates'}</a>.`
      : 'Sent to your RewriteBot Studio account.',
  });

  return {
    subject: input.title,
    html,
    text,
  };
}
