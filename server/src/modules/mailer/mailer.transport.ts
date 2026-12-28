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

function getSmtpTransporter(): Transporter | null {
  if (!config.email.smtpHost || !config.email.smtpUser || !config.email.smtpPass) {
    return null;
  }
  if (!pooledSmtpTransporter) {
    pooledSmtpTransporter = nodemailer.createTransport({
      host: config.email.smtpHost,
      port: config.email.smtpPort,
      secure: config.email.smtpSecure,
      pool: true,
      maxConnections: 5,
      maxMessages: 100,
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
  const fromAddress = stream === 'marketing' ? config.email.marketingFrom : config.email.from;
  const headers: Record<string, string> = {};

  if (stream === 'marketing' && payload.unsubscribeUrl) {
    headers['List-Unsubscribe'] = `<${payload.unsubscribeUrl}>`;
    headers['List-Unsubscribe-Post'] = 'List-Unsubscribe=One-Click';
  }

  if (config.email.resendApiKey) {
    try {
      await axios.post(
        'https://api.resend.com/emails',
        {
          from: fromAddress,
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
        from: fromAddress,
        to: payload.to,
        subject: payload.subject,
        text: payload.text,
        html: payload.html,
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
