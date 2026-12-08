CREATE TYPE "public"."billing_interval" AS ENUM('once', 'month', 'year');--> statement-breakpoint
-- Recreate product_type with the new value instead of ALTER TYPE ... ADD VALUE: migrations run in one
-- transaction, and a value added that way could not be used by the plan inserted at the end of this file.
ALTER TYPE "public"."product_type" RENAME TO "product_type_old";--> statement-breakpoint
CREATE TYPE "public"."product_type" AS ENUM('course', 'bundle', 'subscription');--> statement-breakpoint
ALTER TABLE "products" ALTER COLUMN "type" TYPE "public"."product_type" USING "type"::text::"public"."product_type";--> statement-breakpoint
DROP TYPE "public"."product_type_old";--> statement-breakpoint
CREATE TABLE "access_passes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"redeem_code_id" uuid,
	"starts_at" timestamp with time zone NOT NULL,
	"ends_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "access_passes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "redeem_codes" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"code" text NOT NULL,
	"months" integer NOT NULL,
	"max_redemptions" integer DEFAULT 1 NOT NULL,
	"redemption_count" integer DEFAULT 0 NOT NULL,
	"expires_at" timestamp with time zone,
	"active" boolean DEFAULT true NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "redeem_codes_code_unique" UNIQUE("code")
);
--> statement-breakpoint
ALTER TABLE "redeem_codes" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
CREATE TABLE "subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid,
	"price_id" uuid NOT NULL,
	"provider" text NOT NULL,
	"provider_subscription_id" text NOT NULL,
	"provider_customer_id" text,
	"status" text NOT NULL,
	"current_period_end" timestamp with time zone NOT NULL,
	"cancel_at_period_end" boolean DEFAULT false NOT NULL,
	"provider_updated_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "subscriptions" ENABLE ROW LEVEL SECURITY;--> statement-breakpoint
DROP INDEX "prices_one_active_per_market";--> statement-breakpoint
ALTER TABLE "prices" ADD COLUMN "interval" "billing_interval" DEFAULT 'once' NOT NULL;--> statement-breakpoint
ALTER TABLE "access_passes" ADD CONSTRAINT "access_passes_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "access_passes" ADD CONSTRAINT "access_passes_redeem_code_id_redeem_codes_id_fk" FOREIGN KEY ("redeem_code_id") REFERENCES "public"."redeem_codes"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "subscriptions" ADD CONSTRAINT "subscriptions_price_id_prices_id_fk" FOREIGN KEY ("price_id") REFERENCES "public"."prices"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "access_passes_user" ON "access_passes" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "access_passes_code_user" ON "access_passes" USING btree ("redeem_code_id","user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "subscriptions_provider_subscription" ON "subscriptions" USING btree ("provider","provider_subscription_id");--> statement-breakpoint
CREATE INDEX "subscriptions_user" ON "subscriptions" USING btree ("user_id");--> statement-breakpoint
CREATE UNIQUE INDEX "prices_one_active_per_market" ON "prices" USING btree ("product_id","market","interval") WHERE "prices"."active";--> statement-breakpoint
-- The membership plan that unlocks every course, at the default prices (USD 19.90 a month,
-- USD 99 a year) for the INTL market, which other markets fall back to until priced themselves.
WITH plan AS (INSERT INTO "products" ("type") VALUES ('subscription') RETURNING "id")
INSERT INTO "prices" ("product_id", "market", "currency", "amount_minor", "interval")
SELECT plan."id", 'INTL', 'USD', v.amount, v.billing::"billing_interval"
FROM plan, (VALUES (1990, 'month'), (9900, 'year')) AS v(amount, billing);
