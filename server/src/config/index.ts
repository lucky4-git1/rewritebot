import dotenv from 'dotenv';
import { z } from 'zod';

// Load environment variables
dotenv.config();

// Environment schema
const envSchema = z.object({
  // Environment
  NODE_ENV: z.enum(['development', 'production', 'test']).default('development'),
  PORT: z.string().transform(Number).default('3000'),
  
  // Database
  DATABASE_URL: z.string().url(),
  
  // Redis
  REDIS_URL: z.string().url(),
  
  // JWT
  JWT_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  JWT_EXPIRES_IN: z.string().default('15m'),
  JWT_REFRESH_EXPIRES_IN: z.string().default('7d'),
  
  // Encryption
  CREDENTIAL_ENCRYPTION_KEY: z.string().min(32),
  
  // Application
  APP_URL: z.string().url(),
  API_URL: z.string().url(),
  CORS_ORIGIN: z.string(),
  
  // Rate Limiting
  RATE_LIMIT_WINDOW_MS: z.string().transform(Number).default('900000'),
  RATE_LIMIT_MAX_REQUESTS: z.string().transform(Number).default('100'),
  
  // File Upload
  MAX_FILE_SIZE: z.string().transform(Number).default('10485760'),
  MAX_INPUT_CHARACTERS: z.string().transform(Number).default('50000'),
  
  // Feature Flags
  GRAMMAR_ENABLED: z.string().transform(v => v === 'true').default('true'),
  SUMMARIZER_ENABLED: z.string().transform(v => v === 'true').default('true'),
  TRANSLATOR_ENABLED: z.string().transform(v => v === 'true').default('true'),
  CITATIONS_ENABLED: z.string().transform(v => v === 'true').default('true'),
  AI_DETECTOR_ENABLED: z.string().transform(v => v === 'true').default('true'),
  PLAGIARISM_ENABLED: z.string().transform(v => v === 'true').default('true'),
  
  // Logging
  LOG_LEVEL: z.enum(['debug', 'info', 'warn', 'error']).default('info'),

  // NVIDIA Provider Configuration
  NVIDIA_TIMEOUT_MS: z.string().transform(Number).default('180000'),
  NVIDIA_MAX_TOKENS: z.string().transform(Number).default('8192'),

  // Built-in Free Tier (Cloudflare Workers AI)
  CLOUDFLARE_ACCOUNT_ID: z.string().optional(),
  CLOUDFLARE_API_TOKEN: z.string().optional(),
  CLOUDFLARE_DEFAULT_MODEL: z.string().default('@cf/meta/llama-3.3-70b-instruct-fp8-fast'),
  FREE_TIER_DAILY_LIMIT: z.string().transform(Number).default('25'),

  // Razorpay Payment Gateway
  RAZORPAY_KEY_ID: z.string().optional(),
  RAZORPAY_KEY_SECRET: z.string().optional(),
  RAZORPAY_WEBHOOK_SECRET: z.string().optional(),

  // Transactional Receipt Email (Resend API or SMTP)
  RESEND_API_KEY: z.string().optional(),
  SMTP_HOST: z.string().optional(),
  SMTP_PORT: z.string().transform(Number).default('587'),
  SMTP_SECURE: z.string().transform((v) => v === 'true').default('false'),
  SMTP_USER: z.string().optional(),
  SMTP_PASS: z.string().optional(),
  EMAIL_FROM: z.string().default('RewriteBot Studio <billing@rewritebot.app>'),
  EMAIL_MARKETING_FROM: z.string().optional(),

  // Admin Campaign Broadcast Auth
  ADMIN_API_KEY: z.string().optional(),
  ADMIN_EMAILS: z.string().optional(),
});

export const DEFAULT_CLOUDFLARE_MODEL = '@cf/meta/llama-3.3-70b-instruct-fp8-fast';

const DEPRECATED_CLOUDFLARE_MODELS: Record<string, string> = {
  '@cf/qwen/qwen3-30b-a3b-fp8': DEFAULT_CLOUDFLARE_MODEL,
  '@cf/qwen/qwq-32b': '@cf/qwen/qwen3.8-27b',
  '@cf/meta/llama-3.2-3b-instruct': '@cf/meta/llama-3.1-8b-instruct-fast',
  '@cf/meta/llama-3.1-8b-instruct-fp8': '@cf/meta/llama-3.1-8b-instruct-fast',
  '@cf/meta/llama-3.1-8b-instruct-fp8-fast': '@cf/meta/llama-3.1-8b-instruct-fast',
};

/**
 * Resolve deprecated Cloudflare Workers AI model IDs (removed Nov 20, 2026) to active replacements.
 */
export function resolveCloudflareModelId(modelId?: string | null): string {
  const trimmed = modelId?.trim();
  if (!trimmed) {
    return DEFAULT_CLOUDFLARE_MODEL;
  }
  return DEPRECATED_CLOUDFLARE_MODELS[trimmed] || trimmed;
}

// Parse and validate environment variables
const parsed = envSchema.safeParse(process.env);

if (!parsed.success) {
  console.error('❌ Invalid environment variables:');
  console.error(parsed.error.flatten().fieldErrors);
  throw new Error('Invalid environment configuration');
}

export const config = {
  env: parsed.data.NODE_ENV,
  port: parsed.data.PORT,
  
  database: {
    url: parsed.data.DATABASE_URL,
  },
  
  redis: {
    url: parsed.data.REDIS_URL,
  },
  
  jwt: {
    secret: parsed.data.JWT_SECRET,
    refreshSecret: parsed.data.JWT_REFRESH_SECRET,
    expiresIn: parsed.data.JWT_EXPIRES_IN,
    refreshExpiresIn: parsed.data.JWT_REFRESH_EXPIRES_IN,
  },
  
  encryption: {
    key: parsed.data.CREDENTIAL_ENCRYPTION_KEY,
  },
  
  app: {
    url: parsed.data.APP_URL,
    apiUrl: parsed.data.API_URL,
    corsOrigin: parsed.data.CORS_ORIGIN,
  },
  
  rateLimit: {
    windowMs: parsed.data.RATE_LIMIT_WINDOW_MS,
    maxRequests: parsed.data.RATE_LIMIT_MAX_REQUESTS,
  },
  
  upload: {
    maxFileSize: parsed.data.MAX_FILE_SIZE,
    maxInputCharacters: parsed.data.MAX_INPUT_CHARACTERS,
  },
  
  features: {
    grammar: parsed.data.GRAMMAR_ENABLED,
    summarizer: parsed.data.SUMMARIZER_ENABLED,
    translator: parsed.data.TRANSLATOR_ENABLED,
    citations: parsed.data.CITATIONS_ENABLED,
    aiDetector: parsed.data.AI_DETECTOR_ENABLED,
    plagiarism: parsed.data.PLAGIARISM_ENABLED,
  },
  
  logging: {
    level: parsed.data.LOG_LEVEL,
  },

  nvidia: {
    timeoutMs: parsed.data.NVIDIA_TIMEOUT_MS,
    maxTokens: parsed.data.NVIDIA_MAX_TOKENS,
  },

  cloudflare: {
    accountId: parsed.data.CLOUDFLARE_ACCOUNT_ID?.trim() || '',
    apiToken: parsed.data.CLOUDFLARE_API_TOKEN?.trim() || '',
    defaultModel: resolveCloudflareModelId(parsed.data.CLOUDFLARE_DEFAULT_MODEL),
    dailyUserLimit: parsed.data.FREE_TIER_DAILY_LIMIT,
    isConfigured: Boolean(
      parsed.data.CLOUDFLARE_ACCOUNT_ID?.trim() && parsed.data.CLOUDFLARE_API_TOKEN?.trim()
    ),
  },

  razorpay: {
    keyId: parsed.data.RAZORPAY_KEY_ID?.trim() || '',
    keySecret: parsed.data.RAZORPAY_KEY_SECRET?.trim() || '',
    webhookSecret: parsed.data.RAZORPAY_WEBHOOK_SECRET?.trim() || '',
    isConfigured: Boolean(
      parsed.data.RAZORPAY_KEY_ID?.trim() && parsed.data.RAZORPAY_KEY_SECRET?.trim()
    ),
  },

  email: {
    resendApiKey: parsed.data.RESEND_API_KEY?.trim() || '',
    smtpHost: parsed.data.SMTP_HOST?.trim() || '',
    smtpPort: parsed.data.SMTP_PORT,
    smtpSecure: parsed.data.SMTP_SECURE,
    smtpUser: parsed.data.SMTP_USER?.trim() || '',
    smtpPass: parsed.data.SMTP_PASS?.trim() || '',
    from: parsed.data.EMAIL_FROM.trim(),
    marketingFrom: parsed.data.EMAIL_MARKETING_FROM?.trim() || parsed.data.EMAIL_FROM.trim(),
    isConfigured: Boolean(
      parsed.data.RESEND_API_KEY?.trim() ||
        (parsed.data.SMTP_HOST?.trim() && parsed.data.SMTP_USER?.trim() && parsed.data.SMTP_PASS?.trim())
    ),
  },

  admin: {
    apiKey: parsed.data.ADMIN_API_KEY?.trim() || '',
    emails: (parsed.data.ADMIN_EMAILS || '')
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean),
  },
} as const;
