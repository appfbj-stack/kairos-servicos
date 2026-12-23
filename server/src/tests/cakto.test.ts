import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import {
  buildPrefilledCheckoutUrl,
  FREE_CREDITS_ON_SIGNUP,
  getAllCaktoPlansCatalog,
  getBusinessPlanCatalogItem,
  getSubscriptionPlansCatalog,
  parseCaktoEvent,
  resolvePlanFromCaktoEvent,
  verifyCaktoSignature,
} from '../lib/cakto.ts';

test('FREE_CREDITS_ON_SIGNUP é 5 e catálogo possui exatamente os 3 planos mensais', () => {
  assert.equal(FREE_CREDITS_ON_SIGNUP, 5);
  const plans = getSubscriptionPlansCatalog({});
  assert.equal(plans.length, 3);
  assert.deepEqual(
    plans.map((p) => ({ slug: p.slug, price: p.priceMonthly, credits: p.creditsPerMonth })),
    [
      { slug: 'basico_20', price: 29.9, credits: 20 },
      { slug: 'profissional_50', price: 49.9, credits: 50 },
      { slug: 'premium_80', price: 79.9, credits: 80 },
    ],
  );
});

test('verifyCaktoSignature é fail-closed e aceita HMAC-SHA256 válido', () => {
  const secret = 'cakto_test_secret_123456';
  const rawBody = JSON.stringify({ event: 'purchase_approved', data: { id: 'ord_1' } });
  const nowSec = Math.floor(Date.now() / 1000);
  const ts = String(nowSec);
  const sig = `v1=${crypto.createHmac('sha256', secret).update(`${ts}.${rawBody}`).digest('hex')}`;

  assert.equal(verifyCaktoSignature(rawBody, sig, ts, undefined).valid, false);
  assert.equal(verifyCaktoSignature(rawBody, null, ts, secret).valid, false);
  assert.equal(verifyCaktoSignature(rawBody, sig, String(nowSec - 3600), secret).valid, false);
  assert.equal(verifyCaktoSignature(`${rawBody} `, sig, ts, secret).valid, false);
  assert.equal(verifyCaktoSignature(rawBody, sig, ts, secret).valid, true);
});

test('parseCaktoEvent e resolvePlanFromCaktoEvent identificam plano por offerId, productId ou preço', () => {
  const catalog = getSubscriptionPlansCatalog({
    CAKTO_PLAN_BASICO_OFFER_ID: 'off_basico',
    CAKTO_PLAN_PROFISSIONAL_PRODUCT_ID: 'prod_pro',
  });

  const payload = {
    id: 'evt_100',
    event: 'subscription_renewed',
    data: {
      status: 'paid',
      amount: 49.9,
      paymentMethod: 'pix',
      customer: { id: 'cus_1', email: 'Pro@Example.com', name: 'Carlos' },
      product: { id: 'prod_pro' },
      subscription: { id: 'sub_1' },
    },
  };

  const parsed = parseCaktoEvent(JSON.stringify(payload), payload);
  assert.ok(parsed);
  assert.equal(parsed.action, 'activate');
  assert.equal(parsed.customerEmail, 'pro@example.com');
  assert.equal(parsed.paymentMethod, 'pix_automatico');

  const matched = resolvePlanFromCaktoEvent(catalog, parsed);
  assert.equal(matched?.slug, 'profissional_50');
  assert.equal(matched?.creditsPerMonth, 50);

  const byPrice = resolvePlanFromCaktoEvent(catalog, {
    productId: null,
    offerId: null,
    amountCents: 7990,
  });
  assert.equal(byPrice?.slug, 'premium_80');
  assert.equal(byPrice?.creditsPerMonth, 80);
});

test('buildPrefilledCheckoutUrl adiciona email, name e phone limpo', () => {
  const url = buildPrefilledCheckoutUrl('https://pay.cakto.com.br/abc123', {
    email: 'pro@kairos.com',
    nome: 'João Silva',
    telefone: '(15) 99999-8888',
  });
  assert.ok(url);
  assert.ok(url.includes('email=pro%40kairos.com'));
  assert.ok(url.includes('phone=15999998888'));
});

test('Plano Loja & Comércio Local tem preço configurável (default R$ 50, override do Super Admin)', () => {
  const env = {
    CAKTO_PLAN_LOJA_CHECKOUT_URL: 'https://pay.cakto.com.br/loja30',
    CAKTO_PLAN_LOJA_OFFER_ID: 'off_loja_30',
  };

  const padrao = getBusinessPlanCatalogItem(env);
  assert.equal(padrao.slug, 'loja_mensal_30');
  assert.equal(padrao.priceMonthly, 50);
  assert.equal(padrao.priceCents, 5000);
  assert.equal(padrao.targetRole, 'empresa');

  // Admin muda o valor no painel → o catálogo reflete o preço novo
  const custom = getBusinessPlanCatalogItem(env, 30);
  assert.equal(custom.priceMonthly, 30);
  assert.equal(custom.priceCents, 3000);

  const allPlans = getAllCaktoPlansCatalog(env, 30);
  assert.equal(resolvePlanFromCaktoEvent(allPlans, { productId: null, offerId: 'off_loja_30', amountCents: null })?.slug, 'loja_mensal_30');
  assert.equal(resolvePlanFromCaktoEvent(allPlans, { productId: null, offerId: null, amountCents: 3000 })?.slug, 'loja_mensal_30');

  // Com o preço novo, o webhook casa pelo valor atualizado
  const allPlans50 = getAllCaktoPlansCatalog(env, 50);
  assert.equal(resolvePlanFromCaktoEvent(allPlans50, { productId: null, offerId: null, amountCents: 5000 })?.slug, 'loja_mensal_30');
});
