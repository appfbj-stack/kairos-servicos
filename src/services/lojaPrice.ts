/**
 * Preço mensal da propaganda das lojas (R$).
 *
 * Fonte única: `/api/plans` → `businessPlan.priceMonthly`, que por sua vez lê a
 * setting `lojista_price_monthly` editável no Super Admin (Lojas & Propaganda).
 *
 * Mantém um cache em memória + assinantes, pra não refazer o request a cada
 * componente que exibe o preço.
 */

import { PlansApi } from './api.ts';

export const LOJA_PRICE_FALLBACK = 50;

let cached: number | null = null;
let inflight: Promise<number> | null = null;
const listeners = new Set<(valor: number) => void>();

/** Último valor conhecido (ou o fallback antes da primeira resposta da API). */
export function getCachedLojaPrice(): number {
  return cached ?? LOJA_PRICE_FALLBACK;
}

/** Busca o preço na API e avisa os assinantes. */
export function refreshLojaPrice(): Promise<number> {
  if (inflight) return inflight;

  inflight = PlansApi.list()
    .then((res) => {
      const raw = Number(res.businessPlan?.priceMonthly);
      const next = Number.isFinite(raw) && raw > 0 ? raw : LOJA_PRICE_FALLBACK;
      if (next !== cached) {
        cached = next;
        listeners.forEach((fn) => fn(next));
      }
      return next;
    })
    .catch(() => cached ?? LOJA_PRICE_FALLBACK)
    .finally(() => {
      inflight = null;
    });

  return inflight;
}

/** Assina mudanças de preço. Devolve a função de cancelamento. */
export function subscribeLojaPrice(fn: (valor: number) => void): () => void {
  listeners.add(fn);
  if (cached !== null) fn(cached);
  return () => {
    listeners.delete(fn);
  };
}

/** Formata em reais: 50 → "R$ 50,00" */
export function formatarPrecoLoja(valor: number): string {
  return `R$ ${valor.toFixed(2).replace('.', ',')}`;
}
