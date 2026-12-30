import React, { useState } from 'react';
import {
  Search,
  Sparkles,
  MapPin,
  ArrowRight,
  Shield,
  Clock,
  CheckCircle2,
  Navigation,
  Briefcase,
  UserPlus,
  Store,
  ExternalLink
} from 'lucide-react';
import { City, ServiceCategory } from '../types.ts';
import { useLojaPrice } from '../hooks/useLojaPrice.ts';
import { usePlanCatalog } from '../hooks/usePlanCatalog.ts';

interface HeroSearchProps {
  selectedCity: City | null;
  locationLabel?: string;
  categories: ServiceCategory[];
  onSearch: (query: string, categoryId?: string) => void;
  onSelectCategory: (categoryId: string) => void;
  onQuickAIQuery: (text: string) => void;
  onOpenNewRequest: () => void;
  onOpenNearMe?: () => void;
  onOpenRegisterPro?: () => void;
  onOpenRegisterClient?: () => void;
  onOpenRegisterBusiness?: () => void;
  onOpenLandingPage?: (audience?: 'profissional' | 'cliente') => void;
}

export const HeroSearch: React.FC<HeroSearchProps> = ({
  selectedCity,
  locationLabel,
  onSearch,
  onQuickAIQuery,
  onOpenNearMe,
  onOpenRegisterPro,
  onOpenRegisterClient,
  onOpenRegisterBusiness,
  onOpenLandingPage
}) => {
  const [query, setQuery] = useState('');
  const { brlCurtoMes } = useLojaPrice();
  const { freeCredits } = usePlanCatalog();

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (query.trim()) {
      onSearch(query.trim());
    }
  };

  const samplePrompts = [
    'Ajudante para descarregar caminhão ou diária',
    'Pedreiro para construir muro e reboco',
    'Instalador de box blindex e esquadrias de alumínio',
    'Preciso de uma diarista amanhã no Campolim',
    'Montador para guarda-roupas casal 6 portas'
  ];

  return (
    <section className="relative overflow-hidden bg-gradient-to-b from-teal-900 via-teal-800 to-slate-900 text-white pt-8 pb-14 px-4 sm:px-6 lg:px-8">
      {/* Decorative ambient gradients */}
      <div className="absolute top-0 right-0 -mt-12 -mr-12 w-96 h-96 rounded-full bg-teal-500/10 blur-3xl pointer-events-none" />
      <div className="absolute bottom-0 left-0 -mb-12 -ml-12 w-96 h-96 rounded-full bg-amber-500/10 blur-3xl pointer-events-none" />

      <div className="max-w-4xl mx-auto text-center relative z-10">
        {/* City Location Tag */}
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-700/60 border border-teal-500/30 text-teal-200 text-xs font-semibold mb-4 shadow-xs">
          <MapPin className="w-3.5 h-3.5 text-amber-300" />
          <span>
            {selectedCity
              ? `Atendendo em ${selectedCity.nome} e cidades vizinhas`
              : `Atendendo em ${locationLabel || 'Sorocaba e região'} · 16 cidades`}
          </span>
        </div>

        {/* Hero Title */}
        <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight leading-tight text-white mb-3">
          Encontre o profissional ou serviço que você precisa
        </h1>

        {/* Hero Subtitle */}
        <p className="text-base sm:text-lg text-teal-100/90 font-normal max-w-2xl mx-auto mb-6">
          Profissionais autônomos e lojas locais em <strong>Sorocaba e região</strong> (Votorantim, Itu, Salto, Tatuí, Itapetininga, São Roque e mais) com contato direto via WhatsApp.
        </p>

        {/* PROMINENT ABOVE-THE-FOLD REGISTRATION BLOCK (Professionals + Clients + Stores) */}
        {(onOpenRegisterPro || onOpenRegisterClient || onOpenRegisterBusiness) && (
          <div className="max-w-3xl mx-auto mb-7 bg-slate-950/45 border border-amber-400/35 rounded-2xl p-4 sm:p-5 backdrop-blur-xs shadow-xl">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              {onOpenRegisterPro && (
                <button
                  id="btn-hero-register-pro"
                  type="button"
                  onClick={onOpenRegisterPro}
                  className="flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-extrabold text-sm transition shadow-lg shadow-amber-500/25 cursor-pointer group"
                >
                  <Briefcase className="w-5 h-5 shrink-0 text-slate-950" />
                  <div className="text-left leading-tight">
                    <div>Sou Profissional</div>
                    <div className="text-[11px] font-bold text-slate-800">
                      Grátis · {freeCredits} créditos iniciais
                    </div>
                  </div>
                </button>
              )}

              {onOpenRegisterClient && (
                <button
                  id="btn-hero-register-client"
                  type="button"
                  onClick={onOpenRegisterClient}
                  className="flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-xl bg-white/10 hover:bg-white/20 border border-white/25 text-white font-bold text-sm transition cursor-pointer"
                >
                  <UserPlus className="w-4 h-4 shrink-0 text-teal-200" />
                  <div className="text-left leading-tight">
                    <div>Sou Cliente</div>
                    <div className="text-[11px] font-medium text-teal-100">
                      100% grátis · sem CPF
                    </div>
                  </div>
                </button>
              )}

              {onOpenRegisterBusiness && (
                <button
                  id="btn-hero-register-business"
                  type="button"
                  onClick={onOpenRegisterBusiness}
                  className="flex items-center justify-center gap-2.5 px-4 py-3.5 rounded-xl bg-emerald-500/20 hover:bg-emerald-500/30 border border-emerald-400/40 text-white font-bold text-sm transition cursor-pointer"
                >
                  <Store className="w-4 h-4 shrink-0 text-emerald-300" />
                  <div className="text-left leading-tight">
                    <div>Divulgar Loja</div>
                    <div className="text-[11px] font-medium text-emerald-200">
                      Plano {brlCurtoMes} · WhatsApp
                    </div>
                  </div>
                </button>
              )}
            </div>

            {onOpenLandingPage && (
              <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-center">
                <button
                  id="btn-hero-open-landing"
                  type="button"
                  onClick={() => onOpenLandingPage('profissional')}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-200 hover:text-amber-100 transition cursor-pointer"
                >
                  <span>Abrir Página de Captação exclusiva para divulgar no WhatsApp e anúncios</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        {/* Main Search Input Form */}
        <form
          onSubmit={handleFormSubmit}
          className="max-w-2xl mx-auto bg-white p-2 rounded-2xl shadow-2xl flex flex-col sm:flex-row items-center gap-2 border border-white/20"
        >
          <div className="flex items-center gap-2.5 flex-1 px-3 w-full">
            <Search className="w-5 h-5 text-slate-400 shrink-0" />
            <input
              id="hero-search-input"
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Digite o que você precisa... Ex: Eletricista, diarista, pedreiro"
              className="w-full text-slate-900 placeholder:text-slate-400 text-sm sm:text-base py-2 bg-transparent focus:outline-none"
            />
          </div>

          <div className="grid grid-cols-2 sm:flex sm:items-center gap-2 w-full sm:w-auto">
            {onOpenNearMe && (
              <button
                type="button"
                onClick={onOpenNearMe}
                className="w-full sm:w-auto px-3 py-3 rounded-xl bg-slate-900/90 hover:bg-slate-900 text-teal-300 font-bold text-xs sm:text-sm transition flex items-center justify-center gap-1.5 border border-teal-500/30 cursor-pointer shadow-xs"
                title="Filtrar por proximidade GPS"
              >
                <Navigation className="w-4 h-4 text-amber-300 shrink-0" />
                <span className="whitespace-nowrap">Perto de mim</span>
              </button>
            )}

            <button
              id="btn-hero-search-submit"
              type="submit"
              className="w-full sm:w-auto px-4 sm:px-6 py-3 rounded-xl bg-teal-600 hover:bg-teal-700 text-white font-bold text-xs sm:text-sm transition flex items-center justify-center gap-1.5 sm:gap-2 shadow-md shadow-teal-600/30 cursor-pointer"
            >
              <span>Encontrar</span>
              <ArrowRight className="w-4 h-4 shrink-0" />
            </button>
          </div>
        </form>

        {/* Natural Language Prompt Suggestion (AI Simulation) */}
        <div className="mt-5 max-w-2xl mx-auto text-left">
          <div className="flex items-center gap-1.5 text-xs text-teal-200/80 mb-2">
            <Sparkles className="w-3.5 h-3.5 text-amber-300" />
            <span>Busca Inteligente por Frases (preenchimento automático):</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {samplePrompts.map((promptText, idx) => (
              <button
                key={idx}
                type="button"
                onClick={() => {
                  setQuery(promptText);
                  onQuickAIQuery(promptText);
                }}
                className="text-xs text-left px-2.5 py-1 rounded-lg bg-teal-950/60 hover:bg-teal-700/60 border border-teal-500/20 text-teal-100 transition cursor-pointer"
              >
                "{promptText}"
              </button>
            ))}
          </div>
        </div>

        {/* Trust Badges */}
        <div className="mt-7 pt-5 border-t border-teal-700/50 flex flex-wrap items-center justify-center gap-6 text-xs text-teal-200">
          <div className="flex items-center gap-1.5">
            <CheckCircle2 className="w-4 h-4 text-amber-300" />
            <span>Profissionais Verificados</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-amber-300" />
            <span>Filtro "Disponível Agora"</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Shield className="w-4 h-4 text-amber-300" />
            <span>100% Gratuito para Clientes</span>
          </div>
        </div>
      </div>
    </section>
  );
};
