ALTER TYPE "public"."plan_type" ADD VALUE 'basico_20';--> statement-breakpoint
ALTER TYPE "public"."plan_type" ADD VALUE 'profissional_50';--> statement-breakpoint
ALTER TYPE "public"."plan_type" ADD VALUE 'premium_80';--> statement-breakpoint
CREATE TABLE "cakto_subscriptions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"listing_id" uuid,
	"plan_slug" varchar(60) NOT NULL,
	"cakto_customer_id" varchar(120),
	"cakto_subscription_id" varchar(120),
	"cakto_product_id" varchar(120),
	"cakto_offer_id" varchar(120),
	"payment_method" varchar(40),
	"status" varchar(30) DEFAULT 'pending' NOT NULL,
	"current_period_end" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cakto_webhook_events" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"event_id" varchar(160) NOT NULL,
	"event_type" varchar(80) NOT NULL,
	"signature_valid" boolean DEFAULT true NOT NULL,
	"payload" jsonb NOT NULL,
	"processed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "cakto_subscriptions" ADD CONSTRAINT "cakto_subscriptions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "cakto_subscriptions" ADD CONSTRAINT "cakto_subscriptions_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "cakto_subs_user_idx" ON "cakto_subscriptions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "cakto_subs_cakto_id_idx" ON "cakto_subscriptions" USING btree ("cakto_subscription_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cakto_events_event_id_idx" ON "cakto_webhook_events" USING btree ("event_id");