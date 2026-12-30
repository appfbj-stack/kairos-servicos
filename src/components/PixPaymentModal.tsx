import React, { useEffect, useState } from 'react';
import {
  Check,
  Crown,
  ExternalLink,
  ShieldCheck,
  Sparkles,
  X,
  Zap,
} from 'lucide-react';
import { Professional } from '../types.ts';
import { PlansApi, type PlanCatalogItem } from '../services/api.ts';
import { trackPixel } from '../utils/pixel.ts';
import { usePlanCatalog } from '../hooks/usePlanCatalog.ts';

interface PixPaymentModalProps {
  isOpen: boolean;
  onClose: () => void;
  professional: Professional;
  onSuccess: (updatedPro: Professional) => void;
  pendingRequestIdToUnlock?: string;
}

const FALLBACK_PLANS: PlanCatalogItem[] = [
  {
    slug: 'basico_20',
    name: 'Plano Básico',
    tagline: 'Ideal para começar a fechar serviços toda semana',
    description:
      'Perfeito para profissionais autônomos que querem manter a agenda ativa com fluxo constante de clientes novos na sua cidade.',
    priceMonthly: 29.9,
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
    checkoutUrl: null,
    caktoConfigured: false,
  },
  {
    slug: 'profissional_50',
    name: 'Plano Profissional',
    tagline: 'Melhor custo-benefício para quem atende todo dia',
    description:
      'Para profissionais com alta disponibilidade que querem captar muito mais orçamentos pagando menos por cada contato desbloqueado.',
    priceMonthly: 49.9,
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
    checkoutUrl: null,
    caktoConfigured: false,
  },
  {
    slug: 'premium_80',
    name: 'Plano Premium',
    tagline: 'Escala máxima para equipes e profissionais de alta demanda',
    description:
      'Pensado para quem quer dominar a região, atender múltiplos bairros e nunca perder um pedido por falta de créditos.',
    priceMonthly: 79.9,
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
    checkoutUrl: null,
    caktoConfigured: false,
  },
];

function formatBRL(value: number): string {
  return value.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

export const PixPaymentModal: React.FC<PixPaymentModalProps> = ({
  isOpen,
  onClose,
  professional,
}) => {
  const [plans, setPlans] = useState<PlanCatalogItem[]>(FALLBACK_PLANS);
  const [loading, setLoading] = useState(false);
  const { freeCredits } = usePlanCatalog();
  const [selectedNotice, setSelectedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedNotice(null);
    setLoading(true);
    void PlansApi.list()
      .then((res) => {
        if (res.plans?.length) setPlans(res.plans);
      })
      .catch(() => {
        setPlans(FALLBACK_PLANS);
      })
      .finally(() => setLoading(false));
  }, [isOpen]);

  if (!isOpen) return null;

  const saldoAtual =
    typeof professional.oportunidadesDisponiveis === 'number'
      ? professional.oportunidadesDisponiveis
      : 0;

  const handleSubscribe = (plan: PlanCatalogItem) => {
    trackPixel('InitiateCheckout', { content_name: plan.slug, value: plan.priceMonthly, currency: 'BRL' });
    if (plan.checkoutUrl) {
      window.open(plan.checkoutUrl, '_blank', 'noopener,noreferrer');
      setSelectedNotice(
        `Checkout da Cakto aberto para o ${plan.name} (${plan.creditsPerMonth} créditos/mês). Assim que o pagamento for aprovado, seus créditos serão liberados automaticamente.`,
      );
      return;
    }

    setSelectedNotice(
      `O link de checkout automático da Cakto para o ${plan.name} (${formatBRL(plan.priceMonthly)}/mês) está sendo vinculado. Em instantes estará ativo!`,
    );
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-5 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-5xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-6 animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-gradient-to-r from-slate-950 via-teal-950 to-emerald-950 text-white p-5 sm:p-6 flex items-start justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-11 h-11 rounded-2xl bg-emerald-400/20 text-emerald-300 border border-emerald-400/30 flex items-center justify-center shrink-0">
              <Zap className="w-5 h-5 fill-emerald-400 text-emerald-400" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-lg sm:text-xl font-extrabold tracking-tight">
                  Escolha seu Plano Mensal · Kairós Serviços
                </h2>
                <span className="inline-flex items-center gap-1 rounded-full bg-white/10 border border-white/15 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-200">
                  Saldo atual: {saldoAtual} crédito{saldoAtual === 1 ? '' : 's'}
                </span>
              </div>
              <p className="text-xs sm:text-sm text-teal-100/90 mt-1">
                Após os <strong>{freeCredits} créditos gratuitos</strong>, assine um plano mensal com pagamento automático na <strong>Cakto</strong> (PIX ou Cartão) e liberação imediata.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar modal de planos"
            className="rounded-xl p-2 text-slate-300 hover:bg-white/10 hover:text-white transition cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 bg-slate-50 space-y-5">
          {selectedNotice && (
            <div className="rounded-2xl border border-teal-200 bg-teal-50 px-4 py-3 text-xs sm:text-sm text-teal-900 flex items-start gap-2.5">
              <Sparkles className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
              <span>{selectedNotice}</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-5">
            {plans.map((plan) => {
              const costPerCredit = plan.priceMonthly / plan.creditsPerMonth;
              return (
                <div
                  key={plan.slug}
                  className={`flex flex-col rounded-2xl overflow-hidden bg-white transition shadow-sm hover:shadow-md ${
                    plan.popular
                      ? 'border-2 border-teal-600 ring-4 ring-teal-500/10'
                      : 'border border-slate-200'
                  }`}
                >
                  {/* Banner 16:9 */}
                  <div className="relative h-36 sm:h-40 w-full overflow-hidden bg-slate-900">
                    <img
                      src={plan.bannerUrl}
                      alt={plan.name}
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-slate-950/80 via-slate-950/20 to-transparent" />
                    {plan.badge && (
                      <span
                        className={`absolute top-3 right-3 inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold shadow ${
                          plan.popular
                            ? 'bg-amber-400 text-slate-950'
                            : 'bg-white/90 text-slate-900'
                        }`}
                      >
                        {plan.slug === 'premium_80' && <Crown className="w-3 h-3" />}
                        {plan.badge}
                      </span>
                    )}
                    <div className="absolute bottom-3 left-3.5 right-3.5">
                      <h3 className="text-lg font-extrabold text-white leading-tight">
                        {plan.name}
                      </h3>
                      <p className="text-[11px] text-slate-200 line-clamp-1">{plan.tagline}</p>
                    </div>
                  </div>

                  {/* Pricing & credits */}
                  <div className="p-4 sm:p-5 flex-1 flex flex-col">
                    <div className="flex items-baseline justify-between gap-2 pb-3 border-b border-slate-100">
                      <div>
                        <span className="text-2xl sm:text-3xl font-black text-slate-900">
                          {formatBRL(plan.priceMonthly)}
                        </span>
                        <span className="text-xs font-medium text-slate-500">/mês</span>
                      </div>
                      <span className="rounded-xl bg-emerald-50 border border-emerald-200 px-2.5 py-1 text-xs font-extrabold text-emerald-700">
                        {plan.creditsPerMonth} créditos
                      </span>
                    </div>

                    <p className="text-[11px] text-slate-500 mt-2">
                      Apenas <strong className="text-slate-700">{formatBRL(costPerCredit)}</strong> por crédito · renovação mensal automática
                    </p>

                    <p className="text-xs text-slate-600 mt-2.5 leading-relaxed">
                      {plan.description}
                    </p>

                    <ul className="mt-3.5 space-y-2 flex-1">
                      {plan.features.map((feat) => (
                        <li key={feat} className="flex items-start gap-2 text-xs text-slate-700">
                          <Check className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                          <span>{feat}</span>
                        </li>
                      ))}
                    </ul>

                    <button
                      type="button"
                      disabled={loading}
                      onClick={() => handleSubscribe(plan)}
                      className={`mt-5 w-full inline-flex items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold transition cursor-pointer disabled:opacity-50 ${
                        plan.popular
                          ? 'bg-teal-600 text-white hover:bg-teal-700 shadow-sm'
                          : 'bg-slate-900 text-white hover:bg-slate-800'
                      }`}
                    >
                      <span>Assinar {plan.name}</span>
                      <ExternalLink className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2 text-xs text-slate-500">
            <div className="inline-flex flex-wrap items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-teal-600" />
              <span>Pagamento seguro processado pela <strong>Cakto</strong> · liberação automática via webhook.</span>
              <a
                href="https://wa.me/5515991522240?text=Ol%C3%A1!%20Tenho%20uma%20d%C3%BAvida%20sobre%20os%20planos%20do%20Kair%C3%B3s%20Servi%C3%A7os."
                target="_blank"
                rel="noopener noreferrer"
                className="text-emerald-700 font-bold hover:underline"
              >
                Suporte WhatsApp: (15) 99152-2240
              </a>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="text-slate-600 hover:text-slate-900 font-semibold cursor-pointer"
            >
              Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
