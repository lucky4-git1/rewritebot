-- Extend user_preferences with notification & email subscription controls
ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "email_quota_alerts" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "email_product_updates" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "email_offers" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "in_app_notifications" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "user_preferences" ADD COLUMN IF NOT EXISTS "unsubscribe_token" TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS "user_preferences_unsubscribe_token_key" ON "user_preferences"("unsubscribe_token");

-- Create in-app notifications table
CREATE TABLE IF NOT EXISTS "notifications" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "category" TEXT NOT NULL DEFAULT 'system',
    "event_key" TEXT NOT NULL,
    "dedupe_key" TEXT,
    "title" TEXT NOT NULL,
    "message" TEXT NOT NULL,
    "cta_label" TEXT,
    "cta_url" TEXT,
    "is_read" BOOLEAN NOT NULL DEFAULT false,
    "read_at" TIMESTAMP(3),
    "metadata" JSONB,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "notifications_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "notifications_user_id_dedupe_key_key" ON "notifications"("user_id", "dedupe_key");
CREATE INDEX IF NOT EXISTS "notifications_user_id_is_read_idx" ON "notifications"("user_id", "is_read");
CREATE INDEX IF NOT EXISTS "notifications_user_id_created_at_idx" ON "notifications"("user_id", "created_at");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'notifications_user_id_fkey'
    ) THEN
        ALTER TABLE "notifications" ADD CONSTRAINT "notifications_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;

-- Create email dispatch audit & deduplication log
CREATE TABLE IF NOT EXISTS "email_dispatch_logs" (
    "id" TEXT NOT NULL,
    "user_id" TEXT,
    "recipient_email" TEXT NOT NULL,
    "stream" TEXT NOT NULL DEFAULT 'transactional',
    "event_type" TEXT NOT NULL,
    "dedupe_key" TEXT,
    "subject" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'sent',
    "provider" TEXT NOT NULL DEFAULT 'none',
    "error_message" TEXT,
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "email_dispatch_logs_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "email_dispatch_logs_recipient_email_dedupe_key_key" ON "email_dispatch_logs"("recipient_email", "dedupe_key");
CREATE INDEX IF NOT EXISTS "email_dispatch_logs_user_id_created_at_idx" ON "email_dispatch_logs"("user_id", "created_at");
CREATE INDEX IF NOT EXISTS "email_dispatch_logs_event_type_created_at_idx" ON "email_dispatch_logs"("event_type", "created_at");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'email_dispatch_logs_user_id_fkey'
    ) THEN
        ALTER TABLE "email_dispatch_logs" ADD CONSTRAINT "email_dispatch_logs_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE CASCADE;
    END IF;
END $$;
