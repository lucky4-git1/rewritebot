-- Add plan tracking columns on users
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "plan_tier" TEXT NOT NULL DEFAULT 'free';
ALTER TABLE "users" ADD COLUMN IF NOT EXISTS "plan_expires_at" TIMESTAMP(3);

-- Create billing_orders table for Razorpay checkouts and thermal receipts
CREATE TABLE IF NOT EXISTS "billing_orders" (
    "id" TEXT NOT NULL,
    "user_id" TEXT NOT NULL,
    "plan_id" TEXT NOT NULL,
    "plan_name" TEXT NOT NULL,
    "currency" TEXT NOT NULL DEFAULT 'INR',
    "subtotal_minor" INTEGER NOT NULL,
    "tax_minor" INTEGER NOT NULL,
    "tip_minor" INTEGER NOT NULL DEFAULT 0,
    "total_minor" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'created',
    "razorpay_order_id" TEXT NOT NULL,
    "razorpay_payment_id" TEXT,
    "razorpay_signature" TEXT,
    "paid_at" TIMESTAMP(3),
    "created_at" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updated_at" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "billing_orders_pkey" PRIMARY KEY ("id")
);

CREATE UNIQUE INDEX IF NOT EXISTS "billing_orders_razorpay_order_id_key" ON "billing_orders"("razorpay_order_id");
CREATE INDEX IF NOT EXISTS "billing_orders_user_id_idx" ON "billing_orders"("user_id");
CREATE INDEX IF NOT EXISTS "billing_orders_user_id_created_at_idx" ON "billing_orders"("user_id", "created_at");

DO $$
BEGIN
    IF NOT EXISTS (
        SELECT 1 FROM pg_constraint WHERE conname = 'billing_orders_user_id_fkey'
    ) THEN
        ALTER TABLE "billing_orders" ADD CONSTRAINT "billing_orders_user_id_fkey"
        FOREIGN KEY ("user_id") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE CASCADE;
    END IF;
END $$;
