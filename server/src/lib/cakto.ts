import crypto from 'node:crypto';

export const CAKTO_TIMESTAMP_TOLERANCE_SECONDS = 15 * 60;
export const FREE_CREDITS_ON_SIGNUP = 5;

/**
 * Preço padrão da propaganda das lojas (R$/mês).
 * O valor real vem da setting `lojista_price_monthly` (editável no Super Admin).
 */
export const DEFAULT_LOJISTA_PRICE_MONTHLY = 50;

/**
 * Preço histórico da propaganda (R$ 30).
 * Mantido pra continuar casando webhooks de assinaturas que ainda cobram o valor antigo.
 */
export const LEGACY_LOJISTA_PRICE_MONTHLY = 30;

export type CaktoPlanSlug = 'basico_20' | 'profissional_50' | 'premium_80' | 'loja_mensal_30';
export type CaktoPaymentMethod = 'pix_automatico' | 'cartao_credito';
export type CaktoNormalizedAction = 'activate' | 'mark_late' | 'pause' | 'cancel' | 'refund' | 'ignore';

export interface SubscriptionPlanCatalogItem {
  slug: CaktoPlanSlug;
  targetRole: 'profissional' | 'empresa';
  name: string;
  tagline: string;
  description: string;
  priceMonthly: number;
  priceCents: number;
  creditsPerMonth: number;
  popular: boolean;
  badge?: string;
  bannerUrl: string;
  features: string[];
  checkoutUrl: string | null;
  caktoProductId: string | null;
  caktoOfferId: string | null;
}

export interface ParsedCaktoEvent {
  eventId: string;
  eventType: string;
  action: CaktoNormalizedAction;
  customerId: string | null;
  customerEmail: string | null;
  customerName: string | null;
  subscriptionId: string | null;
  productId: string | null;
  offerId: string | null;
  amountCents: number | null;
  paymentMethod: CaktoPaymentMethod | null;
  currentPeriodEnd: Date | null;
}

export function getSubscriptionPlansCatalog(env: NodeJS.ProcessEnv = process.env): SubscriptionPlanCatalogItem[] {
  return [
    {
      slug: 'basico_20',
      targetRole: 'profissional',
      name: 'Plano Básico',
      tagline: 'Ideal para começar a fechar serviços toda semana',
      description:
        'Perfeito para profissionais autônomos que querem manter a agenda ativa com fluxo constante de clientes novos na sua cidade.',
      priceMonthly: 29.9,
      priceCents: 2990,
      creditsPerMonth: 20,
      popular: false,
      badge: 'Entrada',
      bannerUrl: '/plans/plan-basico.jpg',
      features: [
        '20 créditos liberados automaticamente todo mês',
        'Acesso direto ao WhatsApp dos clientes interessados',
        'Perfil verificado nas buscas da sua cidade',
        'Renovação automática via PIX ou Cartão na Cakto',
      ],
      checkoutUrl: (env.CAKTO_PLAN_BASICO_CHECKOUT_URL ?? '').trim() || null,
      caktoProductId: (env.CAKTO_PLAN_BASICO_PRODUCT_ID ?? '').trim() || null,
      caktoOfferId: (env.CAKTO_PLAN_BASICO_OFFER_ID ?? '').trim() || null,
    },
    {
      slug: 'profissional_50',
      targetRole: 'profissional',
      name: 'Plano Profissional',
      tagline: 'Melhor custo-benefício para quem atende todo dia',
      description:
        'Para profissionais com alta disponibilidade que querem captar muito mais orçamentos pagando menos por cada contato desbloqueado.',
      priceMonthly: 49.9,
      priceCents: 4990,
      creditsPerMonth: 50,
      popular: true,
      badge: 'Mais Popular',
      bannerUrl: '/plans/plan-profissional.jpg',
      features: [
        '50 créditos liberados automaticamente todo mês',
        'Menor custo por oportunidade desbloqueada',
        'Destaque prioritário nas buscas por categoria',
        'Renovação automática via PIX ou Cartão na Cakto',
      ],
      checkoutUrl: (env.CAKTO_PLAN_PROFISSIONAL_CHECKOUT_URL ?? '').trim() || null,
      caktoProductId: (env.CAKTO_PLAN_PROFISSIONAL_PRODUCT_ID ?? '').trim() || null,
      caktoOfferId: (env.CAKTO_PLAN_PROFISSIONAL_OFFER_ID ?? '').trim() || null,
    },
    {
      slug: 'premium_80',
      targetRole: 'profissional',
      name: 'Plano Premium',
      tagline: 'Escala máxima para equipes e profissionais de alta demanda',
      description:
        'Pensado para quem quer dominar a região, atender múltiplos bairros e nunca perder um pedido por falta de créditos.',
      priceMonthly: 79.9,
      priceCents: 7990,
      creditsPerMonth: 80,
      popular: false,
      badge: 'Escala Máxima',
      bannerUrl: '/plans/plan-premium.jpg',
      features: [
        '80 créditos liberados automaticamente todo mês',
        'Máxima visibilidade para profissionais e equipes',
        'Prioridade no recebimento de pedidos urgentes',
        'Renovação automática via PIX ou Cartão na Cakto',
      ],
      checkoutUrl: (env.CAKTO_PLAN_PREMIUM_CHECKOUT_URL ?? '').trim() || null,
      caktoProductId: (env.CAKTO_PLAN_PREMIUM_PRODUCT_ID ?? '').trim() || null,
      caktoOfferId: (env.CAKTO_PLAN_PREMIUM_OFFER_ID ?? '').trim() || null,
    },
  ];
}

export function getBusinessPlanCatalogItem(
  env: NodeJS.ProcessEnv = process.env,
  priceMonthlyOverride?: number,
): SubscriptionPlanCatalogItem {
  const priceMonthly = priceMonthlyOverride ?? DEFAULT_LOJISTA_PRICE_MONTHLY;
  const priceCents = Math.round(priceMonthly * 100);

  return {
    slug: 'loja_mensal_30',
    targetRole: 'empresa',
    name: 'Plano Loja & Comércio Local',
    tagline: 'Divulgue sua loja com logotipo, telefone, WhatsApp e mapa',
    description:
      'Apareça na vitrine e no carrossel de propaganda do Kairós Serviços para clientes do seu bairro e cidade ligarem ou traçarem rota até a sua loja.',
    priceMonthly,
    priceCents,
    creditsPerMonth: 0,
    popular: true,
    badge: 'Comércio Local',
    bannerUrl: '/plans/plan-loja.jpg',
    features: [
      'Divulgação com logotipo, nome, endereço e telefone',
      'Botão direto de Ligar, WhatsApp e Como Chegar (Google Maps)',
      'Destaque na vitrine e no carrossel da sua cidade',
      'Ativação automática após pagamento na Cakto (bloqueio imediato se vencer)',
    ],
    checkoutUrl: (env.CAKTO_PLAN_LOJA_CHECKOUT_URL ?? '').trim() || null,
    caktoProductId: (env.CAKTO_PLAN_LOJA_PRODUCT_ID ?? '').trim() || null,
    caktoOfferId: (env.CAKTO_PLAN_LOJA_OFFER_ID ?? '').trim() || null,
  };
}

export function getAllCaktoPlansCatalog(
  env: NodeJS.ProcessEnv = process.env,
  lojistaPriceMonthly?: number,
): SubscriptionPlanCatalogItem[] {
  return [...getSubscriptionPlansCatalog(env), getBusinessPlanCatalogItem(env, lojistaPriceMonthly)];
}

/**
 * Validação fail-closed da assinatura HMAC-SHA256 da Cakto.
 * Recusa qualquer requisição sem secret, assinatura ou timestamp válido.
 */
export function verifyCaktoSignature(
  rawBody: string,
  signatureHeader: string | null | undefined,
  timestampHeader: string | null | undefined,
  secret: string | undefined,
  nowMs: number = Date.now(),
): { valid: boolean; reason?: string } {
  const cleanSecret = (secret ?? '').trim();
  if (!cleanSecret) return { valid: false, reason: 'missing_webhook_secret' };
  if (!signatureHeader) return { valid: false, reason: 'missing_signature_header' };
  if (!timestampHeader) return { valid: false, reason: 'missing_timestamp_header' };

  const ts = Number(timestampHeader);
  if (!Number.isFinite(ts) || ts <= 0) {
    return { valid: false, reason: 'invalid_timestamp' };
  }

  const nowSec = nowMs / 1000;
  if (Math.abs(nowSec - ts) > CAKTO_TIMESTAMP_TOLERANCE_SECONDS) {
    return { valid: false, reason: 'timestamp_out_of_tolerance' };
  }

  const v1Part = signatureHeader
    .split(',')
    .map((part) => part.trim())
    .find((part) => part.startsWith('v1='));
  if (!v1Part) return { valid: false, reason: 'missing_v1_signature' };

  const receivedHex = v1Part.slice(3).trim();
  const expectedHex = crypto
    .createHmac('sha256', cleanSecret)
    .update(`${timestampHeader}.${rawBody}`)
    .digest('hex');

  const receivedBuf = Buffer.from(receivedHex, 'utf8');
  const expectedBuf = Buffer.from(expectedHex, 'utf8');
  if (receivedBuf.length !== expectedBuf.length) {
    return { valid: false, reason: 'signature_length_mismatch' };
  }

  return crypto.timingSafeEqual(receivedBuf, expectedBuf)
    ? { valid: true }
    : { valid: false, reason: 'signature_mismatch' };
}

function normalizePaymentMethod(raw: unknown): CaktoPaymentMethod | null {
  const val = String(raw ?? '').trim().toLowerCase();
  if (!val) return null;
  if (val.includes('pix')) return 'pix_automatico';
  if (val.includes('card') || val.includes('cartao') || val.includes('cartão') || val.includes('credit')) {
    return 'cartao_credito';
  }
  return null;
}

function mapAction(eventType: string, status: string): CaktoNormalizedAction {
  if (
    eventType === 'subscription_created' ||
    eventType === 'subscription_renewed' ||
    eventType === 'subscription_resumed' ||
    eventType === 'subscription_late_recovered' ||
    eventType === 'purchase_approved' ||
    status === 'paid' ||
    status === 'approved'
  ) {
    return 'activate';
  }
  if (eventType === 'subscription_renewal_refused' || eventType === 'subscription_late') {
    return 'mark_late';
  }
  if (eventType === 'subscription_paused') {
    return 'pause';
  }
  if (eventType === 'subscription_canceled' || status === 'canceled') {
    return 'cancel';
  }
  if (eventType === 'refund' || eventType === 'chargeback' || status === 'refunded') {
    return 'refund';
  }
  return 'ignore';
}

function parseAmountCents(raw: unknown): number | null {
  if (typeof raw === 'number' && Number.isFinite(raw) && raw > 0) {
    return raw < 1000 ? Math.round(raw * 100) : Math.round(raw);
  }
  if (typeof raw === 'string' && raw.trim()) {
    const cleaned = Number(raw.replace(',', '.'));
    if (Number.isFinite(cleaned) && cleaned > 0) {
      return cleaned < 1000 ? Math.round(cleaned * 100) : Math.round(cleaned);
    }
  }
  return null;
}

export function parseCaktoEvent(rawBody: string, body: unknown): ParsedCaktoEvent | null {
  if (!body || typeof body !== 'object' || Array.isArray(body)) return null;
  const root = body as Record<string, unknown>;
  const dataRaw = Array.isArray(root.data) ? root.data[0] : (root.data ?? root);
  if (!dataRaw || typeof dataRaw !== 'object') return null;
  const data = dataRaw as Record<string, unknown>;

  const eventType = String(root.event ?? root.type ?? data.event ?? 'unknown').trim().toLowerCase();
  const status = String(data.status ?? root.status ?? '').trim().toLowerCase();

  const customer = data.customer && typeof data.customer === 'object' ? (data.customer as Record<string, unknown>) : {};
  const product = data.product && typeof data.product === 'object' ? (data.product as Record<string, unknown>) : {};
  const offer = data.offer && typeof data.offer === 'object' ? (data.offer as Record<string, unknown>) : {};
  const subscription =
    data.subscription && typeof data.subscription === 'object'
      ? (data.subscription as Record<string, unknown>)
      : {};

  const rawEventId = String(root.id ?? root.event_id ?? data.id ?? '').trim();
  const fallbackHash = crypto.createHash('sha256').update(rawBody).digest('hex').slice(0, 32);
  const eventId = rawEventId ? `${eventType}:${rawEventId}` : `${eventType}:${fallbackHash}`;

  const customerEmailRaw = String(customer.email ?? data.customer_email ?? '').trim().toLowerCase();
  const customerNameRaw = String(customer.name ?? data.customer_name ?? '').trim();
  const customerIdRaw = String(customer.id ?? data.customer_id ?? '').trim();
  const subscriptionIdRaw = String(subscription.id ?? data.subscription_id ?? '').trim();
  const productIdRaw = String(product.id ?? data.product_id ?? '').trim();
  const offerIdRaw = String(offer.id ?? data.offer_id ?? '').trim();
  const amountCents = parseAmountCents(data.amount ?? offer.price ?? product.price);

  const periodEndRaw = subscription.current_period_end ?? data.next_billing_at ?? data.expires_at;
  const parsedEnd = periodEndRaw ? new Date(String(periodEndRaw)) : null;

  return {
    eventId,
    eventType,
    action: mapAction(eventType, status),
    customerId: customerIdRaw || null,
    customerEmail: customerEmailRaw || null,
    customerName: customerNameRaw || null,
    subscriptionId: subscriptionIdRaw || null,
    productId: productIdRaw || null,
    offerId: offerIdRaw || null,
    amountCents,
    paymentMethod: normalizePaymentMethod(data.paymentMethod ?? data.payment_method),
    currentPeriodEnd: parsedEnd && Number.isFinite(parsedEnd.getTime()) ? parsedEnd : null,
  };
}

export function resolvePlanFromCaktoEvent(
  catalog: SubscriptionPlanCatalogItem[],
  event: Pick<ParsedCaktoEvent, 'productId' | 'offerId' | 'amountCents'>,
): SubscriptionPlanCatalogItem | null {
  if (event.offerId) {
    const byOffer = catalog.find((p) => p.caktoOfferId && p.caktoOfferId === event.offerId);
    if (byOffer) return byOffer;
  }
  if (event.productId) {
    const byProduct = catalog.find((p) => p.caktoProductId && p.caktoProductId === event.productId);
    if (byProduct) return byProduct;
  }
  if (event.amountCents) {
    const byPrice = catalog.find((p) => Math.abs(p.priceCents - event.amountCents!) <= 5);
    if (byPrice) return byPrice;
  }
  return null;
}

export function buildPrefilledCheckoutUrl(
  baseUrl: string | null,
  user?: { email?: string | null; nome?: string | null; telefone?: string | null } | null,
): string | null {
  if (!baseUrl) return null;
  try {
    const url = new URL(baseUrl);
    if (user?.email) url.searchParams.set('email', user.email);
    if (user?.nome) url.searchParams.set('name', user.nome);
    if (user?.telefone) url.searchParams.set('phone', user.telefone.replace(/\D/g, ''));
    return url.toString();
  } catch {
    return baseUrl;
  }
}
