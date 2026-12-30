/**
 * Planos de profissionais (grátis + créditos mensais) vindos da API.
 *
 * Fonte única: `/api/plans` → `plans[]` (basico_20, profissional_50, premium_80)
 * e `freeCreditsOnSignup`. Os preços são os mesmos cobrados na Cakto, então o
 * site nunca diverge do checkout.
 *
 * Mantém cache em memória + assinantes, no mesmo padrão do `lojaPrice.ts`.
 */

import { PlansApi, PlanCatalogItem } from './api.ts';

/** Fallback usado só enquanto a API não respondeu (ou se ela falhar). */
export const PLAN_FALLBACKS: PlanCatalogItem[] = [
  {
    slug: 'basico_20',
    name: 'Básico',
    tagline: 'Para começar a fechar serviços toda semana',
    description: 'Plano mensal com 20 créditos liberados automaticamente.',
    priceMonthly: 29.9,
    creditsPerMonth: 20,
    popular: false,
    badge: 'Entrada',
    bannerUrl: '/plans/plan-basico.jpg',
    features: ['20 créditos por mês', 'Contato direto no WhatsApp'],
    checkoutUrl: null,
    caktoConfigured: false,
  },
  {
    slug: 'profissional_50',
    name: 'Profissional',
    tagline: 'Melhor custo-benefício para quem atende todo dia',
    description: 'Plano mensal com 50 créditos liberados automaticamente.',
    priceMonthly: 49.9,
    creditsPerMonth: 50,
    popular: true,
    badge: 'Mais popular',
    bannerUrl: '/plans/plan-profissional.jpg',
    features: ['50 créditos por mês', 'Contato direto no WhatsApp'],
    checkoutUrl: null,
    caktoConfigured: false,
  },
  {
    slug: 'premium_80',
    name: 'Premium',
    tagline: 'Escala máxima para alta demanda',
    description: 'Plano mensal com 80 créditos liberados automaticamente.',
    priceMonthly: 79.9,
    creditsPerMonth: 80,
    popular: false,
    badge: 'Escala máxima',
    bannerUrl: '/plans/plan-premium.jpg',
    features: ['80 créditos por mês', 'Contato direto no WhatsApp'],
    checkoutUrl: null,
    caktoConfigured: false,
  },
];

export const FREE_CREDITS_FALLBACK = 5;

export interface ProfessionalPlanCatalog {
  freeCredits: number;
  plans: PlanCatalogItem[];
}

let cached: ProfessionalPlanCatalog | null = null;
let inflight: Promise<ProfessionalPlanCatalog> | null = null;
const listeners = new Set<(catalog: ProfessionalPlanCatalog) => void>();

/** Último catálogo conhecido (ou o fallback antes da primeira resposta da API). */
export function getCachedPlanCatalog(): ProfessionalPlanCatalog {
  return cached ?? { freeCredits: FREE_CREDITS_FALLBACK, plans: PLAN_FALLBACKS };
}

/** Busca o catálogo na API e avisa os assinantes. */
export function refreshPlanCatalog(): Promise<ProfessionalPlanCatalog> {
  if (inflight) return inflight;

  inflight = PlansApi.list()
    .then((res) => {
      const raw = (res.plans || []).filter((p) => p.slug !== 'loja_mensal_30');
      const plans = raw.length > 0 ? raw : PLAN_FALLBACKS;
      const freeCreditsRaw = Number(res.freeCreditsOnSignup);
      const next: ProfessionalPlanCatalog = {
        freeCredits:
          Number.isFinite(freeCreditsRaw) && freeCreditsRaw > 0
            ? freeCreditsRaw
            : FREE_CREDITS_FALLBACK,
        plans,
      };
      cached = next;
      listeners.forEach((fn) => fn(next));
      return next;
    })
    .catch(() => getCachedPlanCatalog())
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

/** Assina mudanças do catálogo. Devolve a função de cancelamento. */
export function subscribePlanCatalog(fn: (catalog: ProfessionalPlanCatalog) => void): () => void {
  listeners.add(fn);
  if (cached !== null) fn(cached);
  return () => {
    listeners.delete(fn);
  };
}

/** Formata em reais: 29.9 → "R$ 29,90" */
export function formatarPrecoPlano(valor: number): string {
  return `R$ ${valor.toFixed(2).replace('.', ',')}`;
}
