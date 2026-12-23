/**
 * Configurações da plataforma (tabela `settings`) — leitura centralizada.
 *
 * Cache curto (5s) pra não bater no Postgres a cada request do catálogo de planos.
 * O cache é invalidado quando o admin salva uma setting (ver routes/settings.ts).
 */

import { db } from '../db/client.ts';
import { settings } from '../db/schema.ts';

const CACHE_TTL_MS = 5_000;

let cache: { at: number; map: Record<string, unknown> } | null = null;

/** Lê todas as settings da plataforma (com cache curto). */
export async function getPlatformSettings(): Promise<Record<string, unknown>> {
  if (cache && Date.now() - cache.at < CACHE_TTL_MS) return cache.map;

  const rows = await db.select().from(settings);
  const map: Record<string, unknown> = {};
  for (const r of rows) map[r.key] = r.value;

  cache = { at: Date.now(), map };
  return map;
}

/** Invalida o cache — chamar sempre que uma setting for salva pelo admin. */
export function invalidatePlatformSettingsCache(): void {
  cache = null;
}

/**
 * Preço mensal da propaganda das lojas (R$).
 * Cai no `fallback` quando a setting não existe ou tem valor inválido.
 */
export async function getLojistaPriceMonthly(fallback: number): Promise<number> {
  const map = await getPlatformSettings();
  const raw = Number(map.lojista_price_monthly);
  return Number.isFinite(raw) && raw > 0 ? raw : fallback;
}
