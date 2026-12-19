CREATE TYPE "public"."audit_type" AS ENUM('seguranca', 'aprovacao', 'bloqueio', 'pedido', 'pagamento', 'configuracao');--> statement-breakpoint
CREATE TYPE "public"."listing_type" AS ENUM('profissional', 'empresa');--> statement-breakpoint
CREATE TYPE "public"."pix_tx_status" AS ENUM('pendente', 'concluido', 'expirado');--> statement-breakpoint
CREATE TYPE "public"."pix_tx_type" AS ENUM('recarga_creditos', 'mensalidade_lojista');--> statement-breakpoint
CREATE TYPE "public"."plan_status" AS ENUM('ativo', 'expirado', 'aviso_vencimento');--> statement-breakpoint
CREATE TYPE "public"."plan_type" AS ENUM('gratuito_6_meses', 'profissional', 'pacote_10_creditos');--> statement-breakpoint
CREATE TYPE "public"."proposal_status" AS ENUM('enviado', 'aceito', 'recusado', 'cancelado');--> statement-breakpoint
CREATE TYPE "public"."request_status" AS ENUM('aberto', 'recebido', 'em_negociacao', 'agendado', 'concluido', 'cancelado');--> statement-breakpoint
CREATE TYPE "public"."review_target" AS ENUM('listing');--> statement-breakpoint
CREATE TYPE "public"."listing_status" AS ENUM('pendente', 'ativo', 'bloqueado');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('cliente', 'profissional', 'empresa', 'admin');--> statement-breakpoint
CREATE TABLE "audit_logs" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tipo" "audit_type" NOT NULL,
	"acao" varchar(200) NOT NULL,
	"usuario_id" uuid,
	"usuario_nome" varchar(200),
	"detalhes" jsonb,
	"ip" varchar(64),
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "cities" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" varchar(120) NOT NULL,
	"estado" varchar(2) NOT NULL,
	"slug" varchar(120),
	"ativo" boolean DEFAULT true NOT NULL,
	"cidade_principal" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "listings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"tipo" "listing_type" NOT NULL,
	"category_id" uuid NOT NULL,
	"nome" varchar(200) NOT NULL,
	"imagem_url" text,
	"descricao" text,
	"whatsapp" varchar(20) NOT NULL,
	"telefone" varchar(20),
	"email_publico" varchar(200),
	"city_id" uuid NOT NULL,
	"neighborhood_id" uuid,
	"endereco" text,
	"latitude" numeric(10, 7),
	"longitude" numeric(10, 7),
	"site" text,
	"instagram" varchar(80),
	"servicos" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" "listing_status" DEFAULT 'pendente' NOT NULL,
	"motivo_status" text,
	"creditos" integer DEFAULT 0 NOT NULL,
	"creditos_expira_em" timestamp with time zone,
	"plano_atual" "plan_type",
	"plano_status" "plan_status",
	"anuncio_ativo" boolean DEFAULT false NOT NULL,
	"anuncio_expira_em" timestamp with time zone,
	"visualizacoes" integer DEFAULT 0 NOT NULL,
	"cliques_whatsapp" integer DEFAULT 0 NOT NULL,
	"cliques_telefone" integer DEFAULT 0 NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "neighborhoods" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"city_id" uuid NOT NULL,
	"nome" varchar(120) NOT NULL,
	"principal" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pix_transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"txid" varchar(80) NOT NULL,
	"tipo" "pix_tx_type" NOT NULL,
	"user_id" uuid NOT NULL,
	"listing_id" uuid,
	"valor" numeric(12, 2) NOT NULL,
	"chave_pix" varchar(200) NOT NULL,
	"descricao" varchar(200) NOT NULL,
	"payload" text NOT NULL,
	"qrcode_image" text,
	"creditos_liberados" integer DEFAULT 0 NOT NULL,
	"meses_liberados" integer DEFAULT 0 NOT NULL,
	"status" "pix_tx_status" DEFAULT 'pendente' NOT NULL,
	"expira_em" timestamp with time zone NOT NULL,
	"pago_em" timestamp with time zone,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "reviews" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid,
	"target_type" "review_target" DEFAULT 'listing' NOT NULL,
	"listing_id" uuid NOT NULL,
	"cliente_id" uuid NOT NULL,
	"cliente_nome" varchar(200) NOT NULL,
	"nota" integer NOT NULL,
	"comentario" text,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" varchar(120) NOT NULL,
	"slug" varchar(120) NOT NULL,
	"icone" varchar(80) NOT NULL,
	"descricao" text NOT NULL,
	"popular" boolean DEFAULT false NOT NULL,
	"servicos_padrao" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_proposals" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"request_id" uuid NOT NULL,
	"listing_id" uuid NOT NULL,
	"valor_estimado" numeric(12, 2),
	"prazo_estimado" varchar(120),
	"mensagem" text,
	"status" "proposal_status" DEFAULT 'enviado' NOT NULL,
	"credito_consumido" boolean DEFAULT false NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "service_requests" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"cliente_id" uuid NOT NULL,
	"cliente_nome" varchar(200) NOT NULL,
	"cliente_whatsapp" varchar(20) NOT NULL,
	"category_id" uuid NOT NULL,
	"servico" varchar(200) NOT NULL,
	"descricao" text NOT NULL,
	"city_id" uuid NOT NULL,
	"neighborhood_id" uuid,
	"data_desejada" timestamp with time zone,
	"urgencia" varchar(20) DEFAULT 'normal' NOT NULL,
	"status" "request_status" DEFAULT 'aberto' NOT NULL,
	"profissional_escolhido_id" uuid,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "settings" (
	"key" varchar(80) PRIMARY KEY NOT NULL,
	"value" jsonb NOT NULL,
	"descricao" text,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_por" uuid
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"nome" varchar(200) NOT NULL,
	"email" varchar(200) NOT NULL,
	"password_hash" text NOT NULL,
	"telefone" varchar(20),
	"role" "user_role" DEFAULT 'cliente' NOT NULL,
	"city_id" uuid,
	"neighborhood_id" uuid,
	"avatar_url" text,
	"ativo" boolean DEFAULT true NOT NULL,
	"criado_em" timestamp with time zone DEFAULT now() NOT NULL,
	"atualizado_em" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_usuario_id_users_id_fk" FOREIGN KEY ("usuario_id") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_category_id_service_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."service_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "listings" ADD CONSTRAINT "listings_neighborhood_id_neighborhoods_id_fk" FOREIGN KEY ("neighborhood_id") REFERENCES "public"."neighborhoods"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "neighborhoods" ADD CONSTRAINT "neighborhoods_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pix_transactions" ADD CONSTRAINT "pix_transactions_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "pix_transactions" ADD CONSTRAINT "pix_transactions_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_request_id_service_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."service_requests"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "reviews" ADD CONSTRAINT "reviews_cliente_id_users_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_proposals" ADD CONSTRAINT "service_proposals_request_id_service_requests_id_fk" FOREIGN KEY ("request_id") REFERENCES "public"."service_requests"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_proposals" ADD CONSTRAINT "service_proposals_listing_id_listings_id_fk" FOREIGN KEY ("listing_id") REFERENCES "public"."listings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_cliente_id_users_id_fk" FOREIGN KEY ("cliente_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_category_id_service_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."service_categories"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_neighborhood_id_neighborhoods_id_fk" FOREIGN KEY ("neighborhood_id") REFERENCES "public"."neighborhoods"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "service_requests" ADD CONSTRAINT "service_requests_profissional_escolhido_id_listings_id_fk" FOREIGN KEY ("profissional_escolhido_id") REFERENCES "public"."listings"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "settings" ADD CONSTRAINT "settings_atualizado_por_users_id_fk" FOREIGN KEY ("atualizado_por") REFERENCES "public"."users"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_city_id_cities_id_fk" FOREIGN KEY ("city_id") REFERENCES "public"."cities"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "users" ADD CONSTRAINT "users_neighborhood_id_neighborhoods_id_fk" FOREIGN KEY ("neighborhood_id") REFERENCES "public"."neighborhoods"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "audit_tipo_idx" ON "audit_logs" USING btree ("tipo","criado_em");--> statement-breakpoint
CREATE INDEX "audit_usuario_idx" ON "audit_logs" USING btree ("usuario_id");--> statement-breakpoint
CREATE UNIQUE INDEX "cities_slug_idx" ON "cities" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "cities_estado_idx" ON "cities" USING btree ("estado");--> statement-breakpoint
CREATE UNIQUE INDEX "listings_user_idx" ON "listings" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "listings_type_city_cat_idx" ON "listings" USING btree ("tipo","city_id","category_id");--> statement-breakpoint
CREATE INDEX "listings_status_idx" ON "listings" USING btree ("status");--> statement-breakpoint
CREATE INDEX "listings_anuncio_idx" ON "listings" USING btree ("anuncio_ativo","criado_em");--> statement-breakpoint
CREATE INDEX "neighborhoods_city_idx" ON "neighborhoods" USING btree ("city_id");--> statement-breakpoint
CREATE UNIQUE INDEX "neighborhoods_city_nome_idx" ON "neighborhoods" USING btree ("city_id","nome");--> statement-breakpoint
CREATE UNIQUE INDEX "pix_txid_idx" ON "pix_transactions" USING btree ("txid");--> statement-breakpoint
CREATE INDEX "pix_user_idx" ON "pix_transactions" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "pix_status_idx" ON "pix_transactions" USING btree ("status","expira_em");--> statement-breakpoint
CREATE INDEX "reviews_listing_idx" ON "reviews" USING btree ("listing_id");--> statement-breakpoint
CREATE INDEX "reviews_nota_idx" ON "reviews" USING btree ("nota");--> statement-breakpoint
CREATE UNIQUE INDEX "service_categories_slug_idx" ON "service_categories" USING btree ("slug");--> statement-breakpoint
CREATE INDEX "proposals_request_idx" ON "service_proposals" USING btree ("request_id");--> statement-breakpoint
CREATE INDEX "proposals_listing_idx" ON "service_proposals" USING btree ("listing_id");--> statement-breakpoint
CREATE UNIQUE INDEX "proposals_unique_listing_request_idx" ON "service_proposals" USING btree ("request_id","listing_id");--> statement-breakpoint
CREATE INDEX "requests_status_city_cat_idx" ON "service_requests" USING btree ("status","city_id","category_id");--> statement-breakpoint
CREATE INDEX "requests_cliente_idx" ON "service_requests" USING btree ("cliente_id");--> statement-breakpoint
CREATE UNIQUE INDEX "users_email_idx" ON "users" USING btree ("email");--> statement-breakpoint
CREATE INDEX "users_role_idx" ON "users" USING btree ("role");--> statement-breakpoint
CREATE INDEX "users_city_idx" ON "users" USING btree ("city_id");