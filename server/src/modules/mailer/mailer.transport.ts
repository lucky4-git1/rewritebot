import { randomUUID } from 'node:crypto';
import axios from 'axios';
import nodemailer, { type Transporter } from 'nodemailer';
import { config } from '../../config';
import { logger } from '../../config/logger';

export type MailStream = 'transactional' | 'marketing';

export interface SendEmailPayload {
  to: string;
  subject: string;
  html: string;
  text: string;
  stream?: MailStream;
  unsubscribeUrl?: string;
}

export interface SendEmailResult {
  sent: boolean;
  provider: 'resend' | 'smtp' | 'none';
  reason?: string;
}

let pooledSmtpTransporter: Transporter | null = null;

function parseDisplayAndEmail(raw: string): { displayName: string; email: string } {
  const trimmed = raw.trim();
  const match = /^(.*?)\s*<([^>]+)>$/.exec(trimmed);
  if (match) {
    return {
      displayName: match[1].replace(/^["']|["']$/g, '').trim() || 'RewriteBot Studio',
      email: match[2].trim(),
    };
  }
  return {
    displayName: 'RewriteBot Studio',
    email: trimmed,
  };
}

function resolveSenderIdentity(stream: MailStream, forSmtp: boolean): {
  formattedFrom: string;
  email: string;
  domain: string;
} {
  const configured = stream === 'marketing' ? config.email.marketingFrom : config.email.from;
  const parsed = parseDisplayAndEmail(configured);
  let email = parsed.email;

  // On Gmail SMTP or when EMAIL_FROM still points to the unverified default placeholder,
  // align the envelope/header email to SMTP_USER so DMARC & SPF checks pass.
  if (forSmtp && config.email.smtpUser.includes('@')) {
    const isGmailHost = config.email.smtpHost.toLowerCase().includes('gmail.com');
    const isDefaultPlaceholder = email.toLowerCase().endsWith('@rewritebot.app');
    if (isGmailHost || isDefaultPlaceholder) {
      email = config.email.smtpUser;
    }
  }

  const domain = email.includes('@') ? email.split('@')[1] : 'rewritebot.app';
  return {
    formattedFrom: `${parsed.displayName} <${email}>`,
    email,
    domain,
  };
}

function getSmtpTransporter(): Transporter | null {
  if (!config.email.smtpHost || !config.email.smtpUser || !config.email.smtpPass) {
    return null;
  }
  if (!pooledSmtpTransporter) {
    const isGmailHost = config.email.smtpHost.toLowerCase().includes('gmail.com');
    pooledSmtpTransporter = nodemailer.createTransport({
      host: config.email.smtpHost,
      port: config.email.smtpPort,
      secure: config.email.smtpSecure,
      pool: true,
      maxConnections: isGmailHost ? 2 : 5,
      maxMessages: isGmailHost ? 30 : 100,
      auth: {
        user: config.email.smtpUser,
        pass: config.email.smtpPass,
      },
    });
  }
  return pooledSmtpTransporter;
}

export async function sendEmailMessage(payload: SendEmailPayload): Promise<SendEmailResult> {
  const stream = payload.stream || 'transactional';
  const useResend = Boolean(config.email.resendApiKey);
  const sender = resolveSenderIdentity(stream, !useResend);
  const headers: Record<string, string> = {};

  if (stream === 'marketing' && payload.unsubscribeUrl) {
    headers['List-Unsubscribe'] = `<mailto:${sender.email}?subject=Unsubscribe>, <${payload.unsubscribeUrl}>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }

  if (useResend) {
    try {
      await axios.post(
        'https://api.resend.com/emails',
        {
          from: sender.formattedFrom,
          reply_to: sender.email,
          to: [payload.to],
          subject: payload.subject,
          html: payload.html,
          text: payload.text,
          ...(Object.keys(headers).length > 0 ? { headers } : {}),
        },
        {
          headers: {
            Authorization: `Bearer ${config.email.resendApiKey}`,
            'Content-Type': 'application/json',
          },
          timeout: 12000,
        }
      );
      return { sent: true, provider: 'resend' };
    } catch (err: any) {
      const reason = err?.response?.data?.message || err?.message || 'Resend delivery failed';
      logger.warn(`Resend delivery error for ${payload.to}: ${reason}`);
      return { sent: false, provider: 'resend', reason };
    }
  }

  const transporter = getSmtpTransporter();
  if (transporter) {
    try {
      await transporter.sendMail({
        from: sender.formattedFrom,
        replyTo: sender.email,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
        messageId: `<${randomUUID()}@${sender.domain}>`,
        ...(Object.keys(headers).length > 0 ? { headers } : {}),
      });
      return { sent: true, provider: 'smtp' };
    } catch (err: any) {
      const reason = err?.message || 'SMTP sendMail failed';
      logger.warn(`SMTP delivery error for ${payload.to}: ${reason}`);
      return { sent: false, provider: 'smtp', reason };
    }
  }

  return {
    sent: false,
    provider: 'none',
    reason: 'Email delivery is not configured (set RESEND_API_KEY or SMTP_HOST/SMTP_USER/SMTP_PASS).',
  };
}
