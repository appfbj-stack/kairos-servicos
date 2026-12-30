import { useEffect, useState } from 'react';
import {
  getCachedPlanCatalog,
  refreshPlanCatalog,
  subscribePlanCatalog,
  type ProfessionalPlanCatalog,
} from '../services/planCatalog.ts';

export interface PlanCatalogState extends ProfessionalPlanCatalog {
  loading: boolean;
  /** Preço já formatado por slug, ex.: { basico_20: 'R$ 29,90' }. */
  precos: Record<string, string>;
  /** Créditos por slug, ex.: { basico_20: 20 }. */
  creditos: Record<string, number>;
  /** Menor preço entre os planos pagos, já formatado. */
  precoMinimo: string;
}

function formatar(valor: number): string {
  return `R$ ${valor.toFixed(2).replace('.', ',')}`;
}

function montarExtras(catalog: ProfessionalPlanCatalog) {
  const precos: Record<string, string> = {};
  const creditos: Record<string, number> = {};
  let menor = Number.POSITIVE_INFINITY;

  catalog.plans.forEach((plan) => {
    precos[plan.slug] = formatar(plan.priceMonthly);
    creditos[plan.slug] = plan.creditsPerMonth;
    if (plan.priceMonthly > 0 && plan.priceMonthly < menor) menor = plan.priceMonthly;
  });

  return {
    precos,
    creditos,
    precoMinimo: Number.isFinite(menor) ? formatar(menor) : 'R$ 29,90',
  };
}

/** Planos de profissionais sincronizados com o backend (`/api/plans`). */
export function usePlanCatalog(): PlanCatalogState {
  const [catalog, setCatalog] = useState(getCachedPlanCatalog());
  const [loading, setLoading] = useState(catalog.plans.length === 0);

  useEffect(() => {
    let alive = true;
    refreshPlanCatalog().then((next) => {
      if (!alive) return;
      setCatalog(next);
      setLoading(false);
    });
    const unsubscribe = subscribePlanCatalog((next) => {
      if (!alive) return;
      setCatalog(next);
      setLoading(false);
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, []);

  return { ...catalog, loading, ...montarExtras(catalog) };
}
