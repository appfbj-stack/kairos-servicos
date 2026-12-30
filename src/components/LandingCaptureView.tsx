import React, { useState, useEffect } from 'react';
import {
  Hourglass,
  ArrowRight,
  Check,
  Copy,
  Share2,
  Plus,
  X,
  CheckCircle2,
  Briefcase,
  User as UserIcon,
  MessageCircle,
  ExternalLink,
  Sparkles,
  Coins,
  Gift,
  ShieldCheck,
  BadgeCheck
} from 'lucide-react';
import { City, ServiceCategory, Professional, User } from '../types.ts';
import { StorageService } from '../services/storage.ts';
import {
  syncClientRegistrationToBackend,
  syncProfessionalRegistrationToBackend,
} from '../services/backendSync.ts';
import { LgpdConsentCheckbox } from './LgpdConsentCheckbox.tsx';
import { NeighborhoodCombobox } from './NeighborhoodCombobox.tsx';
import { getCityNeighborhoods, REGIONAL_CITIES_HIGHLIGHT, REGIONAL_CITY_NAMES } from '../data/sorocabaNeighborhoods.ts';
import { trackPixel } from '../utils/pixel.ts';
import { usePlanCatalog } from '../hooks/usePlanCatalog.ts';
import { formatarPrecoPlano } from '../services/planCatalog.ts';

import heroProImg from '../assets/images/lp_hero_pro_1797670427077.jpg';
import heroClientImg from '../assets/images/lp_hero_client_1797670427125.jpg';
import tradesShowcaseImg from '../assets/images/lp_showcase_trades_1797670428540.jpg';
import fotoResponsavel from '../assets/images/fernando-borges.jpg';

export type LandingAudience = 'profissional' | 'cliente';

interface LandingCaptureViewProps {
  initialAudience?: LandingAudience;
  selectedCity: City;
  cities: City[];
  categories: ServiceCategory[];
  professionalsCount: number;
  onChangeCity: (city: City) => void;
  onEnterMarketplace: (tab?: string) => void;
  onProfessionalRegistered: (pro: Professional, user: User) => void;
  onClientRegistered: (user: User, proceedToRequest: boolean, preferredCategoryId?: string) => void;
}

const DEFAULT_PRO_AVATAR = heroProImg;
const DEFAULT_CLIENT_AVATAR = heroClientImg;

// Grupo de WhatsApp exclusivo dos profissionais (Fase 1).
// Só entra em telas de profissional — nunca em cliente nem em lojista.
const WHATSAPP_PROFISSIONAIS_GROUP_URL =
  'https://chat.whatsapp.com/EyOMEJbZPVCCa1BWkN5aMf?s=cl&p=a&iam=2';

// WhatsApp direto da Kairós Tecnologia (Sorocaba/SP) — botão flutuante do site.
const WHATSAPP_DIRETO_NUMERO = '5515991522240';
const WHATSAPP_DIRETO_DISPLAY = '(15) 99152-2240';
const WHATSAPP_DIRETO_URL = `https://wa.me/${WHATSAPP_DIRETO_NUMERO}`;

// Empresa responsável pelo Kairos Serviços.
const CNPJ_KAIROS_TECNOLOGIA = '37.345.291/0001-60';

const WhatsAppProfissionaisGroupButton: React.FC<{ id: string; className?: string }> = ({
  id,
  className = '',
}) => (
  <a
    id={id}
    href={WHATSAPP_PROFISSIONAIS_GROUP_URL}
    target="_blank"
    rel="noopener noreferrer"
    className={`w-full px-5 py-3.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors inline-flex items-center justify-center gap-2 cursor-pointer ${className}`}
  >
    <MessageCircle className="w-4 h-4 shrink-0" />
    <span>Entrar no grupo de profissionais no WhatsApp</span>
  </a>
);

export const LandingCaptureView: React.FC<LandingCaptureViewProps> = ({
  initialAudience = 'profissional',
  selectedCity,
  cities,
  categories,
  onChangeCity,
  onEnterMarketplace,
  onProfessionalRegistered,
  onClientRegistered
}) => {
  const [audience, setAudience] = useState<LandingAudience>(initialAudience);
  const [copiedLinkType, setCopiedLinkType] = useState<'profissional' | 'cliente' | null>(null);
  const [heroImgFailed, setHeroImgFailed] = useState(false);
  const [tradesImgFailed, setTradesImgFailed] = useState(false);
  const { freeCredits, plans: planCatalog } = usePlanCatalog();
  const { precos, creditos, precoMinimo } = usePlanCatalog();

  const planosOrdenados = [...planCatalog].sort(
    (a, b) => (a.creditsPerMonth || 0) - (b.creditsPerMonth || 0)
  );

  const activeCities = cities.filter(c => c.ativo);

  // Professional form state
  const [proNome, setProNome] = useState('');
  const [proWhatsapp, setProWhatsapp] = useState('');
  const [proEmail, setProEmail] = useState('');
  const [proCategoriaId, setProCategoriaId] = useState('');
  const [proTitulo, setProTitulo] = useState('');
  const [proCidadeId, setProCidadeId] = useState(selectedCity.id);
  const proCity = activeCities.find(c => c.id === proCidadeId) || selectedCity;
  const proCityNeighborhoods = getCityNeighborhoods(proCity);
  const [proBairroBase, setProBairroBase] = useState('');
  const [proAtendeTodaCidade, setProAtendeTodaCidade] = useState(false);
  const [proAtendeCidadesVizinhas, setProAtendeCidadesVizinhas] = useState(false);
  const [proServicos, setProServicos] = useState<string[]>([]);
  const [proNovoServico, setProNovoServico] = useState('');
  const [proDescricao, setProDescricao] = useState('');
  const [proErrors, setProErrors] = useState<Record<string, string>>({});
  const [proSubmitting, setProSubmitting] = useState(false);
  const [proLgpdAccepted, setProLgpdAccepted] = useState(false);
  const [cliLgpdAccepted, setCliLgpdAccepted] = useState(false);
  const [registeredPro, setRegisteredPro] = useState<{ professional: Professional; user: User } | null>(null);

  // Client form state
  const [cliNome, setCliNome] = useState('');
  const [cliWhatsapp, setCliWhatsapp] = useState('');
  const [cliEmail, setCliEmail] = useState('');
  const [cliCidadeId, setCliCidadeId] = useState(selectedCity.id);
  const cliCity = activeCities.find(c => c.id === cliCidadeId) || selectedCity;
  const cliCityNeighborhoods = getCityNeighborhoods(cliCity);
  const [cliBairro, setCliBairro] = useState(cliCityNeighborhoods[0] || '');
  const [cliCustomBairro, setCliCustomBairro] = useState('');
  const [cliIsCustomBairro, setCliIsCustomBairro] = useState(false);
  const [cliCategoriaInteresse, setCliCategoriaInteresse] = useState('');
  const [cliError, setCliError] = useState('');
  const [cliSubmitting, setCliSubmitting] = useState(false);
  const [registeredClient, setRegisteredClient] = useState<User | null>(null);

  useEffect(() => {
    setAudience(initialAudience);
  }, [initialAudience]);

  useEffect(() => {
    setHeroImgFailed(false);
  }, [audience]);

  useEffect(() => {
    setProCidadeId(selectedCity.id);
    setCliCidadeId(selectedCity.id);
    const firstNeighborhood = getCityNeighborhoods(selectedCity)[0] || '';
    setProBairroBase('');
    setCliBairro(firstNeighborhood);
  }, [selectedCity.id]);

  // Keep URL query parameter synchronized for direct link sharing
  const switchAudience = (next: LandingAudience, scrollToForm = false) => {
    setAudience(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('lp', next === 'profissional' ? 'profissionais' : 'clientes');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore if URL update is restricted
    }
    if (scrollToForm) {
      const formEl = document.getElementById('formulario-cadastro');
      formEl?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const buildShareUrl = (target: LandingAudience) => {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}?lp=${target === 'profissional' ? 'profissionais' : 'clientes'}`;
  };

  const handleCopyShareLink = (target: LandingAudience) => {
    const link = buildShareUrl(target);
    navigator.clipboard.writeText(link);
    setCopiedLinkType(target);
    setTimeout(() => setCopiedLinkType(null), 2200);
  };

  const buildWhatsAppInviteUrl = (target: LandingAudience) => {
    const link = buildShareUrl(target);
    const text =
      target === 'profissional'
        ? `Olá! Estamos abrindo o cadastro de profissionais fundadores no Kairos Serviços em Sorocaba e região (${REGIONAL_CITIES_HIGHLIGHT}). O cadastro é gratuito, sem comissão e o cliente chama direto no WhatsApp. Cadastre-se aqui: ${link}`
        : `Olá! Já está no ar o Kairos Serviços em Sorocaba e região (${REGIONAL_CITIES_HIGHLIGHT}) para encontrar profissionais verificados na sua cidade com contato direto no WhatsApp. Cadastre-se grátis: ${link}`;
    return `https://wa.me/?text=${encodeURIComponent(text)}`;
  };

  const formatPhone = (val: string) => {
    const digits = val.replace(/\D/g, '').slice(0, 11);
    if (digits.length <= 2) return digits ? `(${digits}` : '';
    if (digits.length <= 7) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  };

  const currentProCategory = categories.find(c => c.id === proCategoriaId);
  const categorySuggestions =
    currentProCategory?.servicosPadrao || currentProCategory?.servicosExemplos || [];

  const handleProCategoryChange = (catId: string) => {
    // Trocar de categoria zera os serviços marcados: o profissional escolhe os dele.
    setProCategoriaId(catId);
    setProServicos([]);
  };

  const handleAddProService = (srv: string) => {
    const clean = srv.trim();
    if (!clean) return;
    if (!proServicos.includes(clean)) {
      setProServicos(prev => [...prev, clean]);
    }
    setProNovoServico('');
  };

  const handleRemoveProService = (srv: string) => {
    setProServicos(prev => prev.filter(item => item !== srv));
  };

  const handleSubmitProfessional = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs: Record<string, string> = {};

    if (!proNome.trim() || proNome.trim().length < 3) {
      errs.nome = 'Informe seu nome completo (mínimo 3 caracteres).';
    }
    const cleanWhats = proWhatsapp.replace(/\D/g, '');
    if (cleanWhats.length < 10) {
      errs.whatsapp = 'Informe um WhatsApp válido com DDD (ex: 15 99999-9999).';
    }
    if (!proTitulo.trim()) {
      errs.titulo = 'Informe sua função principal (ex: Eletricista, Pedreiro, Ajudante).';
    }
    if (!proCategoriaId) {
      errs.categoria = 'Escolha a categoria principal do serviço que você faz.';
    }
    if (!proBairroBase.trim()) {
      errs.bairro = 'Informe o bairro onde você atende.';
    }
    if (proServicos.length === 0) {
      errs.servicos = 'Adicione pelo menos 1 serviço que você realiza.';
    }
    if (!proLgpdAccepted) {
      errs.lgpd = 'É necessário aceitar o termo de privacidade (LGPD) para concluir o cadastro.';
    }

    setProErrors(errs);
    if (Object.keys(errs).length > 0) return;

    setProSubmitting(true);
    try {
      const cleanBairroBase = proBairroBase.trim() || 'Centro';
      const descricaoFinal =
        proDescricao.trim() ||
        `Profissional autônomo em ${proCity.nome} (${cleanBairroBase})${proAtendeCidadesVizinhas ? ' e cidades vizinhas' : ''} disponível para orçamentos e atendimento direto via WhatsApp.`;
      await syncProfessionalRegistrationToBackend({
        nome: proNome.trim(),
        email: proEmail.trim() || undefined,
        whatsapp: proWhatsapp,
        telefone: proWhatsapp,
        categoriaId: proCategoriaId,
        cidadeId: proCity.id,
        bairroTexto: cleanBairroBase,
        atendeTodaCidade: proAtendeTodaCidade,
        atendeCidadesVizinhas: proAtendeCidadesVizinhas,
        descricao: descricaoFinal,
        servicos: proServicos,
      }).catch((err) => console.warn('[LandingCaptureView] sync pro backend falhou:', err));

      const result = StorageService.registerProfessional({
        nome: proNome.trim(),
        tituloProfissional: proTitulo.trim(),
        categoriaId: proCategoriaId,
        servicos: proServicos,
        descricao: descricaoFinal,
        bairrosAtendidos:
          proAtendeTodaCidade && proCityNeighborhoods.length > 0
            ? proCityNeighborhoods
            : [cleanBairroBase],
        bairroBase: cleanBairroBase,
        atendeTodaCidade: proAtendeTodaCidade,
        atendeCidadesVizinhas: proAtendeCidadesVizinhas,
        cidadeNome: proCity.nome,
        whatsapp: proWhatsapp,
        telefone: proWhatsapp,
        cidadeId: proCity.id,
        fotoUrl: DEFAULT_PRO_AVATAR,
        status: 'ATIVO',
        email: proEmail.trim() || undefined
      });
      trackPixel('CompleteRegistration', { content_name: 'profissional_lp' });
      setRegisteredPro(result);
    } catch {
      setProErrors({ form: 'Não foi possível concluir seu cadastro. Tente novamente.' });
    } finally {
      setProSubmitting(false);
    }
  };

  const handleSubmitClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setCliError('');

    if (!cliNome.trim() || cliNome.trim().length < 3) {
      setCliError('Informe seu nome completo para concluir o cadastro.');
      return;
    }
    const cleanWhats = cliWhatsapp.replace(/\D/g, '');
    if (cleanWhats.length < 10) {
      setCliError('Informe um número de WhatsApp válido com DDD (ex: 15 99999-8888).');
      return;
    }
    if (!cliLgpdAccepted) {
      setCliError('É necessário aceitar o termo de privacidade (LGPD) para concluir o cadastro.');
      return;
    }
    const finalBairro = (cliIsCustomBairro ? cliCustomBairro.trim() : cliBairro.trim()) || 'Centro';

    setCliSubmitting(true);
    try {
      await syncClientRegistrationToBackend({
        nome: cliNome.trim(),
        email: cliEmail.trim() || undefined,
        whatsapp: cleanWhats,
        cidadeId: cliCity.id,
        bairroTexto: finalBairro,
      }).catch((err) => console.warn('[LandingCaptureView] sync cli backend falhou:', err));

      const created = StorageService.registerClient({
        nome: cliNome.trim(),
        email: cliEmail.trim() || undefined,
        telefone: cleanWhats,
        bairro: finalBairro,
        cidadeId: cliCity.id,
        avatarUrl: DEFAULT_CLIENT_AVATAR
      });
      trackPixel('CompleteRegistration', { content_name: 'cliente_lp' });
      setRegisteredClient(created);
    } catch {
      setCliError('Não foi possível salvar seu cadastro. Tente novamente.');
    } finally {
      setCliSubmitting(false);
    }
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col">
      {/* Clean 3-Zone Top Bar Contract */}
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => onEnterMarketplace('home')}
            className="flex items-center gap-2 text-lg font-extrabold tracking-tight text-slate-900 whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Hourglass className="w-5 h-5 text-teal-700" />
            <span>
              Kairos <span className="text-teal-700">Serviços</span>
            </span>
          </button>

          {/* Zone 2: 4 Concise Single-line Nav Links */}
          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-600">
            <button
              type="button"
              onClick={() => switchAudience('profissional', false)}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
                audience === 'profissional' ? 'text-slate-900 border-b-2 border-teal-700 font-semibold' : ''
              }`}
            >
              Profissionais
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('etapas-lancamento')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Como Funciona
            </button>
            <button
              type="button"
              onClick={() => switchAudience('cliente', false)}
              className={`hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer pb-0.5 ${
                audience === 'cliente' ? 'text-slate-900 border-b-2 border-teal-700 font-semibold' : ''
              }`}
            >
              Clientes
            </button>
            <button
              type="button"
              onClick={() => onEnterMarketplace('home')}
              className="hover:text-slate-900 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Abrir Portal
            </button>
          </nav>

          {/* Zone 3: Single Primary Action */}
          <div className="shrink-0">
            <button
              id="btn-lp-top-cta"
              type="button"
              onClick={() => scrollToSection('formulario-cadastro')}
              className="px-4 py-2 rounded-lg bg-teal-700 hover:bg-teal-800 text-white text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              Fazer Cadastro
            </button>
          </div>
        </div>
      </header>

      <main className="flex-1">
        {/* SECTION 1: HERO SPLIT (PROPOSITION) */}
        <section id="captacao-hero" className="bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 lg:py-16">
            {/* Audience Phase Segmented Switcher */}
            <div className="flex flex-wrap items-center justify-between gap-4 mb-8">
              <div
                role="tablist"
                aria-label="Escolha o perfil de cadastro"
                className="inline-flex items-center p-1 bg-slate-100 rounded-xl border border-slate-200"
              >
                <button
                  id="tab-lp-profissional"
                  role="tab"
                  aria-selected={audience === 'profissional'}
                  type="button"
                  onClick={() => switchAudience('profissional')}
                  className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    audience === 'profissional'
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Fase 1 · Sou Profissional
                </button>
                <button
                  id="tab-lp-cliente"
                  role="tab"
                  aria-selected={audience === 'cliente'}
                  type="button"
                  onClick={() => switchAudience('cliente')}
                  className={`px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    audience === 'cliente'
                      ? 'bg-teal-700 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  Fase 2 · Sou Cliente
                </button>
              </div>

              {activeCities.length > 1 && (
                <div className="flex items-center gap-2 text-xs text-slate-500">
                  <label htmlFor="lp-city-select" className="font-medium text-slate-600">
                    Cidade de atuação:
                  </label>
                  <select
                    id="lp-city-select"
                    value={selectedCity.id}
                    onChange={(e) => {
                      const found = activeCities.find(c => c.id === e.target.value);
                      if (found) onChangeCity(found);
                    }}
                    className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-slate-800 text-xs font-semibold focus:outline-none focus:ring-2 focus:ring-teal-600"
                  >
                    {activeCities.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.nome} / {c.estado}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>

            {/* 2-Column Stretched Hero Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-stretch">
              {/* Left Copy Column */}
              <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-6">
                <div className="space-y-5">
                  {/* Unboxed editorial metadata line */}
                  <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-500">
                    <span className="text-teal-700 font-semibold">
                      {audience === 'profissional'
                        ? 'Captação prioritária de prestadores'
                        : 'Cadastro gratuito para moradores'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>Sorocaba e Região</span>
                    <span aria-hidden="true">·</span>
                    <span>
                      {audience === 'profissional' ? 'Zero comissão sobre serviços' : 'Contato direto no WhatsApp'}
                    </span>
                  </div>

                  {/* Balanced Display Headline */}
                  <h1 className="text-[clamp(2.25rem,4vw,3.5rem)] font-extrabold tracking-tight leading-[1.08] text-slate-900 text-balance">
                    {audience === 'profissional'
                      ? 'Receba pedidos de serviço direto no seu WhatsApp em Sorocaba e região.'
                      : 'Encontre profissionais verificados em Sorocaba e região sem pagar taxas.'}
                  </h1>

                  {/* Concrete Value Proposition */}
                  <p className="text-base sm:text-lg text-slate-600 leading-relaxed max-w-xl">
                    {audience === 'profissional'
                      ? `Estamos montando a rede de profissionais fundadores em Sorocaba, ${REGIONAL_CITIES_HIGHLIGHT}. Cadastre seu perfil hoje, apareça para clientes da sua cidade e negocie 100% direto no WhatsApp.`
                      : `Cadastre sua conta gratuita para encontrar eletricistas, pedreiros, ajudantes, diaristas e especialistas em Sorocaba, ${REGIONAL_CITIES_HIGHLIGHT}, com contato direto pelo WhatsApp.`}
                  </p>

                  {/* Regional Cities Strip */}
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {REGIONAL_CITY_NAMES.map((cityLabel) => (
                      <span
                        key={cityLabel}
                        className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-[11px] font-medium text-slate-600"
                      >
                        {cityLabel}
                      </span>
                    ))}
                  </div>

                  {/* Founder Batch Highlight — no lugar do contador de profissionais */}
                  {audience === 'profissional' && (
                    <div className="rounded-2xl border-2 border-amber-400 bg-amber-50/80 p-4 sm:p-5 space-y-2">
                      <span className="inline-flex items-center gap-1.5 rounded-full bg-amber-500 px-2.5 py-1 text-[11px] font-black uppercase tracking-wide text-slate-950">
                        <Sparkles className="w-3.5 h-3.5" />
                        <span>500 primeiros</span>
                      </span>
                      <p className="text-sm sm:text-base font-extrabold text-slate-900 leading-snug">
                        Faça parte dos 500 primeiros profissionais da plataforma — cadastro grátis +{' '}
                        {freeCredits} créditos grátis, sem comissão, preço de inauguração por tempo limitado.
                      </p>
                    </div>
                  )}
                </div>

                {/* Single Primary CTA + Quiet Secondary Share Utility */}
                <div className="space-y-4 pt-2">
                  <div className="flex flex-wrap items-center gap-4">
                    <button
                      id="btn-lp-hero-primary"
                      type="button"
                      onClick={() => scrollToSection('formulario-cadastro')}
                      className={`inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-xl text-sm font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        audience === 'profissional'
                          ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                          : 'bg-teal-700 hover:bg-teal-800 text-white'
                      }`}
                    >
                      <span>
                        {audience === 'profissional'
                          ? 'Cadastrar meu perfil profissional'
                          : 'Criar meu cadastro gratuito'}
                      </span>
                      <ArrowRight className="w-4 h-4" />
                    </button>

                    <button
                      type="button"
                      onClick={() => handleCopyShareLink(audience)}
                      className="inline-flex items-center gap-1.5 text-sm font-semibold text-slate-700 hover:text-teal-700 transition-colors cursor-pointer py-2"
                    >
                      {copiedLinkType === audience ? (
                        <>
                          <Check className="w-4 h-4 text-emerald-600" />
                          <span className="text-emerald-700">Link de divulgação copiado</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-4 h-4" />
                          <span>Copiar link desta página</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Quiet inline trust note */}
                  <p className="text-xs text-slate-500">
                    {audience === 'profissional'
                      ? `Cadastro 100% grátis · ${freeCredits} créditos de teste (${freeCredits} telefones de clientes) · Depois recarregue só se quiser continuar`
                      : 'Cadastro em 1 minuto · Sem intermediários financeiros · Avaliação real de vizinhos'}
                  </p>
                </div>
              </div>

              {/* Right Full-Height Editorial Photography Column */}
              <div className="lg:col-span-6">
                <div className="relative w-full min-h-[320px] lg:h-full rounded-2xl overflow-hidden bg-slate-900 border border-slate-200">
                  {!heroImgFailed ? (
                    <img
                      src={audience === 'profissional' ? heroProImg : heroClientImg}
                      alt={
                        audience === 'profissional'
                          ? 'Profissional autônomo realizando manutenção elétrica residencial'
                          : 'Moradora satisfeita em residência após contratação de serviço local'
                      }
                      referrerPolicy="no-referrer"
                      onError={() => setHeroImgFailed(true)}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <div className="w-full h-full min-h-[320px] bg-gradient-to-br from-slate-900 via-teal-900 to-slate-800 flex flex-col items-center justify-center p-8 text-center text-white">
                      <Hourglass className="w-10 h-10 text-amber-400 mb-3" />
                      <p className="font-bold text-base">Kairos Serviços · {selectedCity.nome}</p>
                      <p className="text-xs text-slate-300 mt-1">Conexão direta entre profissionais e moradores</p>
                    </div>
                  )}

                  {/* Measured Contrast Scrim */}
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />

                  {/* Clean Bottom Editorial Caption */}
                  <div className="absolute bottom-0 inset-x-0 p-6 text-white">
                    <p className="text-xs text-amber-300 font-semibold">
                      {audience === 'profissional'
                        ? 'Fase 1 · Profissionais Fundadores em Sorocaba e Região'
                        : 'Fase 2 · Moradores e Empresas em Sorocaba e Região'}
                    </p>
                    <p className="text-sm sm:text-base font-semibold text-white mt-1 max-w-md leading-snug">
                      {audience === 'profissional'
                        ? 'Eletricistas, pedreiros, ajudantes, diaristas, encanadores e técnicos prontos para atender no bairro.'
                        : 'Orçamentos rápidos direto no WhatsApp com profissionais avaliados perto da sua casa.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>

            {/* Full-Width 3-Column Quantitative Proof & Launch Strip */}
            <div className="mt-12 pt-8 border-t border-slate-200 grid grid-cols-1 sm:grid-cols-3 gap-6 sm:gap-8">
              <div>
                <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
                  {categories.length}
                </p>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  Categorias de obra, casa, carga e diárias
                </p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-extrabold text-teal-700 tabular-nums">
                  5 Grátis
                </p>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  Créditos iniciais + planos a partir de {precoMinimo} (0% comissão)
                </p>
              </div>
              <div>
                <p className="text-2xl sm:text-3xl font-extrabold text-slate-900 tabular-nums">
                  100%
                </p>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  Gratuito para clientes pedirem orçamentos
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2: ASYMMETRIC BENTO STRATEGY & MECHANISM */}
        <section id="etapas-lancamento" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-10">
          <div className="max-w-2xl space-y-3">
            <p className="text-xs font-semibold text-teal-700">
              Estratégia de lançamento em 2 fases · Sorocaba e região (16 cidades)
            </p>
            <h2 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-slate-900 text-balance">
              Primeiro os melhores profissionais, depois os clientes do bairro.
            </h2>
            <p className="text-base text-slate-600 leading-relaxed">
              Um marketplace local só funciona quando o cliente encontra quem resolva o problema no mesmo dia. Por isso abrimos primeiro as vagas para prestadores de serviço.
            </p>
          </div>

          {/* Asymmetric Bento Grid (col-span-2 + col-span-1) */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* 01: Marquee Pro-First Card */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-7 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <h3 className="text-xl font-bold text-slate-900">
                  01. Vantagem de entrar agora na Fase 1 (Profissionais)
                </h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                  Quem se cadastra agora na abertura da plataforma em <strong>Sorocaba e região</strong> ({REGIONAL_CITIES_HIGHLIGHT}) entra 100% de graça com perfil ativo e ganha {freeCredits} créditos de teste ({freeCredits} contatos de clientes) para conversar, testar a plataforma e fechar os primeiros serviços antes de começar a pagar por créditos.
                </p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 pt-6 border-t border-slate-100 text-sm">
                <div>
                  <p className="font-bold text-slate-900">Agenda no seu controle</p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Ative o botão Disponível Agora quando estiver livre para serviços imediatos.
                  </p>
                </div>
                <div>
                  <p className="font-bold text-slate-900">Bairros que você escolhe</p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Atenda a cidade inteira ou apenas os bairros mais perto da sua casa.
                  </p>
                </div>
                <div>
                  <p className="font-bold text-slate-900">WhatsApp sem intermediários</p>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    Você negocia preço, material e prazo direto com o cliente no seu celular.
                  </p>
                </div>
              </div>
            </div>

            {/* 02: Dark Contrast Transparent Model Card */}
            <div className="bg-slate-900 text-white rounded-2xl p-7 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <h3 className="text-xl font-bold text-white tracking-wide">
                  02. Modelo justo sem comissão
                </h3>
                <p className="text-sm text-slate-300 leading-relaxed">
                  Você não paga porcentagem sobre o serviço fechado. Todo o valor combinado com o cliente fica 100% com você.
                </p>
              </div>

              <div className="pt-6 border-t border-slate-800 space-y-2">
                <p className="text-3xl font-extrabold text-amber-400 tabular-nums">
                  {precoMinimo}
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Plano Básico mensal com {creditos.basico_20 ?? 20} créditos (ou {creditos.profissional_50 ?? 50} créditos por {precos.profissional_50} e {creditos.premium_80 ?? 80} créditos por {precos.premium_80}) com liberação automática.
                </p>
              </div>
            </div>

            {/* 03: Editorial Media Card — Trades Coverage */}
            <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col">
              <div className="aspect-video w-full bg-slate-900 overflow-hidden">
                {!tradesImgFailed ? (
                  <img
                    src={tradesShowcaseImg}
                    alt="Ferramentas de trabalho organizadas sobre bancada de madeira"
                    referrerPolicy="no-referrer"
                    onError={() => setTradesImgFailed(true)}
                    className="w-full h-full object-cover"
                  />
                ) : (
                  <div className="w-full h-full bg-slate-800 flex items-center justify-center text-slate-300 text-xs font-medium">
                    Especialidades Profissionais
                  </div>
                )}
              </div>
              <div className="p-6 flex-1 flex flex-col justify-between space-y-3">
                <h3 className="text-lg font-bold text-slate-900">
                  03. Profissões em aberto
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  {categories.map(c => c.nome).join(' · ')}
                </p>
              </div>
            </div>

            {/* 04: Phase 2 Clients Card */}
            <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-7 sm:p-8 flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <h3 className="text-xl font-bold text-slate-900">
                  04. Fase 2: Captação de Clientes e Moradores
                </h3>
                <p className="text-sm sm:text-base text-slate-600 leading-relaxed max-w-2xl">
                  Com a rede de prestadores estruturada em <strong>Sorocaba e região</strong> ({REGIONAL_CITIES_HIGHLIGHT}), moradores se cadastram gratuitamente para publicar pedidos de serviço, filtrar por cidade e bairro e contratar com segurança.
                </p>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-4 pt-6 border-t border-slate-100">
                <div className="text-xs sm:text-sm text-slate-600">
                  Precisa contratar um serviço em Sorocaba ou na sua cidade da região? O cadastro de cliente já está liberado.
                </div>
                <button
                  type="button"
                  onClick={() => switchAudience('cliente', true)}
                  className="inline-flex items-center gap-1.5 text-sm font-bold text-teal-700 hover:text-teal-800 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <span>Ir para o cadastro de cliente</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2.5: TABELA DE PLANOS LADO A LADO */}
        <section id="planos-profissionais" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-14 lg:py-18">
          <div className="max-w-3xl space-y-3">
            <p className="text-xs font-semibold text-teal-700">Planos de profissionais</p>
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 text-balance">
              Você paga só pelos contatos que quer liberar.
            </h2>
            <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
              <strong className="text-slate-900">1 crédito = 1 contato de cliente no WhatsApp direto</strong>, sem
              comissão sobre o serviço que você fechar. O cadastro é 100% grátis e você começa com{' '}
              {freeCredits} créditos de teste — sem mensalidade.
            </p>
          </div>

          <div className="mt-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Plano Grátis */}
            <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 flex flex-col gap-3">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 text-emerald-800 px-2.5 py-1 text-[11px] font-black uppercase tracking-wide">
                  <Gift className="w-3.5 h-3.5" />
                  <span>Para começar</span>
                </span>
                <h3 className="mt-2 text-lg font-extrabold text-slate-900">Grátis</h3>
                <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">R$ 0,00</p>
                <p className="text-xs text-slate-600 mt-1">
                  {freeCredits} créditos de teste para começar
                </p>
              </div>
              <ul className="space-y-1.5 text-xs text-slate-600 flex-1">
                <li className="flex items-start gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Cadastro e perfil ativo, sem mensalidade</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>{freeCredits} contatos de cliente no WhatsApp</span>
                </li>
                <li className="flex items-start gap-1.5">
                  <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                  <span>Zero comissão sobre o serviço</span>
                </li>
              </ul>
              <button
                type="button"
                onClick={() => scrollToSection('formulario-cadastro')}
                className="w-full py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold transition-colors cursor-pointer"
              >
                <span>Começar agora, de graça</span>
              </button>
            </div>

            {/* Planos pagos (preços vindos de /api/plans) */}
            {planosOrdenados.map((plan) => (
              <div
                key={plan.slug}
                className={`rounded-2xl border p-5 sm:p-6 flex flex-col gap-3 ${
                  plan.popular
                    ? 'border-amber-400 bg-amber-50/70 shadow-sm'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <div>
                  {plan.badge && (
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-900 text-white px-2.5 py-1 text-[11px] font-black uppercase tracking-wide">
                      {plan.popular && <Sparkles className="w-3.5 h-3.5" />}
                      <span>{plan.badge}</span>
                    </span>
                  )}
                  <h3 className="mt-2 text-lg font-extrabold text-slate-900">{plan.name}</h3>
                  <p className="mt-1 text-2xl font-extrabold text-slate-900 tabular-nums">
                    {formatarPrecoPlano(plan.priceMonthly)}
                    <span className="text-sm font-bold text-slate-500">/mês</span>
                  </p>
                  <p className="text-xs text-slate-600 mt-1">
                    {plan.creditsPerMonth} créditos por mês
                  </p>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600 flex-1">
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>{plan.creditsPerMonth} contatos de cliente no WhatsApp</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Créditos liberados todo mês</span>
                  </li>
                  <li className="flex items-start gap-1.5">
                    <Check className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5" />
                    <span>Zero comissão sobre o serviço</span>
                  </li>
                </ul>
                <button
                  type="button"
                  onClick={() => scrollToSection('formulario-cadastro')}
                  className={`w-full py-3 rounded-xl text-sm font-bold transition-colors cursor-pointer ${
                    plan.popular
                      ? 'bg-amber-500 hover:bg-amber-600 text-slate-950'
                      : 'bg-slate-900 hover:bg-slate-800 text-white'
                  }`}
                >
                  <span>Quero este plano</span>
                </button>
              </div>
            ))}
          </div>
        </section>

        {/* SECTION 3: INTERACTIVE LEAD CAPTURE FORM (CONVERSION / ACTION) */}
        <section id="formulario-cadastro" className="bg-white border-t border-slate-200 py-14 lg:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-start">
              {/* Left Context + Campaign Share Kit */}
              <div className="lg:col-span-5 space-y-8">
                <div className="space-y-3">
                  <p className="text-xs font-semibold text-teal-700">
                    {audience === 'profissional' ? 'Cadastro Fase 1 · Profissionais' : 'Cadastro Fase 2 · Clientes'}
                  </p>
                  <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-slate-900 text-balance">
                    {audience === 'profissional'
                      ? 'Garanta seu perfil profissional ativo hoje mesmo.'
                      : 'Crie sua conta gratuita para pedir orçamentos.'}
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 leading-relaxed">
                    {audience === 'profissional'
                      ? 'Preencha seus dados de atuação abaixo. Assim que concluir, seu perfil já aparece no catálogo e no painel de oportunidades.'
                      : 'Seus dados ficam salvos para agilizar pedidos de serviço e encontrar prestadores próximos ao seu bairro.'}
                  </p>
                </div>

                {/* Plain Editorial Checklist */}
                <div className="space-y-3 pt-4 border-t border-slate-200 text-sm text-slate-700">
                  <div className="flex items-start gap-3">
                    <span className="font-bold text-teal-700 tabular-nums">1.</span>
                    <span>Cadastro rápido sem burocracia ou aprovação demorada.</span>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="font-bold text-teal-700 tabular-nums">2.</span>
                    <span>
                      {audience === 'profissional'
                        ? 'Seu WhatsApp fica protegido e pronto para receber clientes interessados.'
                        : 'Seu WhatsApp só é compartilhado com os profissionais que você autorizar.'}
                    </span>
                  </div>
                  <div className="flex items-start gap-3">
                    <span className="font-bold text-teal-700 tabular-nums">3.</span>
                    <span>
                      {audience === 'profissional'
                        ? `Acesso imediato ao Painel Profissional com ${freeCredits} créditos de teste (${freeCredits} telefones de clientes).`
                        : 'Acompanhe propostas, compare valores e avalie o atendimento.'}
                    </span>
                  </div>
                </div>

                {/* Trust Block — quem está atrás o produto */}
                <div className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 space-y-4">
                  <div className="flex items-center gap-4">
                    <img
                      src={fotoResponsavel}
                      alt="Fernando Borges, desenvolvedor do Kairos Serviços"
                      className="h-20 w-20 shrink-0 rounded-full object-cover ring-4 ring-teal-50"
                      referrerPolicy="no-referrer"
                    />
                    <div className="min-w-0">
                      <p className="text-base font-extrabold text-slate-900 leading-tight">
                        Fernando Borges
                      </p>
                      <p className="text-xs text-slate-600 leading-snug">
                        Desenvolvedor · Kairós Tecnologia, Sorocaba/SP
                      </p>
                      <p className="text-[11px] text-slate-500 leading-snug mt-0.5">
                        CNPJ {CNPJ_KAIROS_TECNOLOGIA}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    Kairos Serviços é da <strong className="text-slate-900">Kairós Tecnologia</strong>, de
                    Sorocaba/SP — Fernando Borges, desenvolvedor.
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5">
                      <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-[11px] font-bold text-emerald-900 leading-tight">
                        Cadastro 100% grátis
                      </span>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5">
                      <Coins className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-[11px] font-bold text-emerald-900 leading-tight">
                        Zero comissão sobre o serviço
                      </span>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5">
                      <Gift className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-[11px] font-bold text-emerald-900 leading-tight">
                        {freeCredits} créditos de teste
                      </span>
                    </div>
                    <div className="flex items-center gap-2 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2.5">
                      <ShieldCheck className="w-4 h-4 text-emerald-600 shrink-0" />
                      <span className="text-[11px] font-bold text-emerald-900 leading-tight">
                        Dados protegidos pela LGPD
                      </span>
                    </div>
                  </div>

                  <a
                    href="#termos-privacidade"
                    onClick={(e) => {
                      e.preventDefault();
                      scrollToSection('termos-privacidade');
                    }}
                    className="inline-flex items-center gap-1.5 text-xs font-bold text-teal-700 hover:text-teal-800 transition-colors cursor-pointer"
                  >
                    <ShieldCheck className="w-3.5 h-3.5" />
                    <span>Termos de Uso e Privacidade</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>

              {/* Right Inline Registration Form Card */}
              <div className="lg:col-span-7 bg-slate-50 rounded-2xl border border-slate-200 p-6 sm:p-8">
                {/* Form Track Switcher */}
                <div className="grid grid-cols-2 gap-2 p-1 bg-white rounded-xl border border-slate-200 mb-6">
                  <button
                    type="button"
                    onClick={() => switchAudience('profissional')}
                    className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                      audience === 'profissional'
                        ? 'bg-slate-900 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <Briefcase className="w-4 h-4" />
                    <span>Sou Profissional</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => switchAudience('cliente')}
                    className={`py-2.5 px-3 rounded-lg text-xs sm:text-sm font-bold transition-colors flex items-center justify-center gap-2 cursor-pointer ${
                      audience === 'cliente'
                        ? 'bg-teal-700 text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    <UserIcon className="w-4 h-4" />
                    <span>Sou Cliente</span>
                  </button>
                </div>

                {/* PROFESSIONAL CAPTURE FORM */}
                {audience === 'profissional' && (
                  <>
                    {registeredPro ? (
                      <div className="py-8 text-center space-y-5">
                        <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                          <CheckCircle2 className="w-8 h-8" />
                        </div>
                        <div className="space-y-2 max-w-md mx-auto">
                          <h3 className="text-2xl font-extrabold text-slate-900">
                            Cadastro confirmado, {registeredPro.professional.nome}!
                          </h3>
                          <p className="text-sm text-slate-600 leading-relaxed">
                            Seu perfil de <strong>{registeredPro.professional.tituloProfissional}</strong> já está ativo em{' '}
                            <strong>{proCity.nome} ({registeredPro.professional.bairroBase})</strong>{proAtendeCidadesVizinhas ? ' e cidades vizinhas' : ''} com{' '}
                            <strong>{registeredPro.professional.oportunidadesDisponiveis ?? 5} créditos de teste liberados</strong>.
                          </p>
                        </div>

                        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                          <button
                            id="btn-lp-pro-go-dashboard"
                            type="button"
                            onClick={() =>
                              onProfessionalRegistered(registeredPro.professional, registeredPro.user)
                            }
                            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                          >
                            <span>Acessar Meu Painel Profissional</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>

                          <a
                            href={buildWhatsAppInviteUrl('profissional')}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-sm font-semibold transition-colors inline-flex items-center justify-center gap-2"
                          >
                            <MessageCircle className="w-4 h-4 text-emerald-600" />
                            <span>Indicar outro profissional</span>
                          </a>
                        </div>

                        <div className="max-w-md mx-auto pt-2 space-y-3">
                          <p className="text-sm text-slate-600 leading-relaxed">
                            Cadastro feito! Agora entre no grupo de profissionais para acompanhar os
                            avisos e os pedidos quando começarmos a trazer os clientes.
                          </p>
                          <WhatsAppProfissionaisGroupButton id="btn-lp-pro-sucesso-grupo-whatsapp" />
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmitProfessional} className="space-y-5" noValidate>
                        {proErrors.form && (
                          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                            {proErrors.form}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="lp-pro-nome" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              Nome completo *
                            </label>
                            <input
                              id="lp-pro-nome"
                              type="text"
                              value={proNome}
                              onChange={(e) => setProNome(e.target.value)}
                              placeholder="Ex: Marcos Antônio Silva"
                              className={`w-full px-3.5 py-2.5 rounded-xl border bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                                proErrors.nome ? 'border-rose-400' : 'border-slate-300'
                              }`}
                            />
                            {proErrors.nome && <p className="text-xs text-rose-600 mt-1">{proErrors.nome}</p>}
                          </div>

                          <div>
                            <label htmlFor="lp-pro-whatsapp" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              WhatsApp com DDD *
                            </label>
                            <input
                              id="lp-pro-whatsapp"
                              type="tel"
                              value={proWhatsapp}
                              onChange={(e) => setProWhatsapp(formatPhone(e.target.value))}
                              placeholder="(15) 99999-9999"
                              maxLength={15}
                              className={`w-full px-3.5 py-2.5 rounded-xl border bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                                proErrors.whatsapp ? 'border-rose-400' : 'border-slate-300'
                              }`}
                            />
                            {proErrors.whatsapp && <p className="text-xs text-rose-600 mt-1">{proErrors.whatsapp}</p>}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="lp-pro-categoria" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              Categoria principal *
                            </label>
                            <select
                              id="lp-pro-categoria"
                              value={proCategoriaId}
                              onChange={(e) => handleProCategoryChange(e.target.value)}
                              className={`w-full px-3.5 py-2.5 rounded-xl border bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                                proErrors.categoria ? 'border-rose-400' : 'border-slate-300'
                              }`}
                            >
                              <option value="">Escolha a categoria...</option>
                              {categories.map(c => (
                                <option key={c.id} value={c.id}>
                                  {c.nome}
                                </option>
                              ))}
                            </select>
                            {proErrors.categoria && <p className="text-xs text-rose-600 mt-1">{proErrors.categoria}</p>}
                          </div>

                          <div>
                            <label htmlFor="lp-pro-titulo" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              Sua especialidade / título *
                            </label>
                            <input
                              id="lp-pro-titulo"
                              type="text"
                              value={proTitulo}
                              onChange={(e) => setProTitulo(e.target.value)}
                              placeholder="Ex: Pedreiro, Eletricista, Ajudante"
                              className={`w-full px-3.5 py-2.5 rounded-xl border bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600 ${
                                proErrors.titulo ? 'border-rose-400' : 'border-slate-300'
                              }`}
                            />
                            {proErrors.titulo && <p className="text-xs text-rose-600 mt-1">{proErrors.titulo}</p>}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="lp-pro-cidade" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              Cidade *
                            </label>
                            <select
                              id="lp-pro-cidade"
                              required
                              value={proCidadeId}
                              onChange={(e) => {
                                const nextId = e.target.value;
                                setProCidadeId(nextId);
                                const nextCity = activeCities.find(c => c.id === nextId);
                                setProBairroBase('');
                              }}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                            >
                              {activeCities.map(c => (
                                <option key={c.id} value={c.id}>
                                  {c.nome} ({c.estado}){c.cidadePrincipal ? ' — Principal' : ''}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label htmlFor="lp-pro-bairro" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              Bairro base *
                            </label>
                            <NeighborhoodCombobox
                              id="lp-pro-bairro"
                              value={proBairroBase}
                              onChange={setProBairroBase}
                              neighborhoods={proCityNeighborhoods}
                              placeholder={
                                proCityNeighborhoods.length > 0
                                  ? 'Digite o bairro ou clique na seta...'
                                  : `Digite seu bairro em ${proCity.nome} (ex: Centro)`
                              }
                              required
                            />
                            {proErrors.bairro && <p className="text-xs text-rose-600 mt-1">{proErrors.bairro}</p>}
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white cursor-pointer">
                            <input
                              id="lp-pro-toda-cidade"
                              type="checkbox"
                              checked={proAtendeTodaCidade}
                              onChange={(e) => setProAtendeTodaCidade(e.target.checked)}
                              className="w-4 h-4 rounded text-teal-700 focus:ring-teal-600"
                            />
                            <span className="text-xs font-medium text-slate-700">
                              Atendo em toda a minha cidade
                            </span>
                          </label>

                          <label className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-white cursor-pointer">
                            <input
                              id="lp-pro-cidades-vizinhas"
                              type="checkbox"
                              checked={proAtendeCidadesVizinhas}
                              onChange={(e) => setProAtendeCidadesVizinhas(e.target.checked)}
                              className="w-4 h-4 rounded text-teal-700 focus:ring-teal-600"
                            />
                            <span className="text-xs font-medium text-slate-700">
                              Atendo também nas cidades vizinhas
                            </span>
                          </label>
                        </div>

                        {/* Services Offered */}
                        <div className="space-y-2.5">
                          <label className="block text-xs font-semibold text-slate-700">
                            Serviços que você realiza ({proServicos.length}) *
                          </label>

                          {categorySuggestions.length > 0 && (
                            <div className="flex flex-wrap gap-1.5">
                              {categorySuggestions.map(sug => {
                                const selected = proServicos.includes(sug);
                                return (
                                  <button
                                    key={sug}
                                    type="button"
                                    onClick={() =>
                                      selected ? handleRemoveProService(sug) : handleAddProService(sug)
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                                      selected
                                        ? 'bg-teal-700 text-white border-teal-700'
                                        : 'bg-white text-slate-700 border-slate-300 hover:border-teal-600'
                                    }`}
                                  >
                                    {selected ? `✓ ${sug}` : `+ ${sug}`}
                                  </button>
                                );
                              })}
                            </div>
                          )}

                          <div className="flex gap-2">
                            <input
                              type="text"
                              value={proNovoServico}
                              onChange={(e) => setProNovoServico(e.target.value)}
                              onKeyDown={(e) => {
                                if (e.key === 'Enter') {
                                  e.preventDefault();
                                  handleAddProService(proNovoServico);
                                }
                              }}
                              placeholder="Adicionar outro serviço específico..."
                              className="flex-1 px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                            />
                            <button
                              type="button"
                              onClick={() => handleAddProService(proNovoServico)}
                              className="px-3.5 py-2 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                            >
                              <Plus className="w-3.5 h-3.5" />
                              <span>Adicionar</span>
                            </button>
                          </div>

                          {proServicos.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {proServicos.map(srv => (
                                <span
                                  key={srv}
                                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white border border-slate-200 text-xs font-medium text-slate-800"
                                >
                                  <span>{srv}</span>
                                  <button
                                    type="button"
                                    onClick={() => handleRemoveProService(srv)}
                                    aria-label={`Remover ${srv}`}
                                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                                  >
                                    <X className="w-3 h-3" />
                                  </button>
                                </span>
                              ))}
                            </div>
                          )}
                          {proErrors.servicos && <p className="text-xs text-rose-600">{proErrors.servicos}</p>}
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="lp-pro-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              E-mail (opcional)
                            </label>
                            <input
                              id="lp-pro-email"
                              type="email"
                              value={proEmail}
                              onChange={(e) => setProEmail(e.target.value)}
                              placeholder="seuemail@exemplo.com"
                              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                            />
                          </div>

                          <div>
                            <label htmlFor="lp-pro-bio" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              Experiência / resumo (opcional)
                            </label>
                            <input
                              id="lp-pro-bio"
                              type="text"
                              value={proDescricao}
                              onChange={(e) => setProDescricao(e.target.value)}
                              placeholder="Ex: 8 anos de experiência, atendo emergências"
                              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                            />
                          </div>
                        </div>

                        <LgpdConsentCheckbox
                          id="lgpd-lp-pro"
                          checked={proLgpdAccepted}
                          onChange={(checked) => {
                            setProLgpdAccepted(checked);
                            if (checked && proErrors.lgpd) {
                              setProErrors((prev) => {
                                const next = { ...prev };
                                delete next.lgpd;
                                return next;
                              });
                            }
                          }}
                          compact
                        />
                        {proErrors.lgpd && <p className="text-xs text-rose-600 font-medium">{proErrors.lgpd}</p>}

                        <button
                          id="btn-lp-submit-pro"
                          type="submit"
                          disabled={proSubmitting}
                          className="w-full py-3.5 px-6 rounded-xl bg-amber-500 hover:bg-amber-600 text-slate-950 font-extrabold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <span>
                            {proSubmitting ? 'Criando perfil...' : 'Concluir Cadastro de Profissional'}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </button>

                        <WhatsAppProfissionaisGroupButton id="btn-lp-pro-grupo-whatsapp" />
                      </form>
                    )}
                  </>
                )}

                {/* CLIENT CAPTURE FORM */}
                {audience === 'cliente' && (
                  <>
                    {registeredClient ? (
                      <div className="py-8 text-center space-y-5">
                        <div className="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-700 flex items-center justify-center mx-auto">
                          <CheckCircle2 className="w-8 h-8" />
                        </div>
                        <div className="space-y-2 max-w-md mx-auto">
                          <h3 className="text-2xl font-extrabold text-slate-900">
                            Bem-vindo(a), {registeredClient.nome}!
                          </h3>
                          <p className="text-sm text-slate-600 leading-relaxed">
                            Sua conta gratuita está pronta em{' '}
                            <strong>
                              {cliCity.nome} ({registeredClient.bairro})
                            </strong>
                            . Você já pode solicitar orçamentos ou falar direto com profissionais da sua região.
                          </p>
                        </div>

                        <div className="flex flex-col sm:flex-row items-center justify-center gap-3 pt-2">
                          <button
                            id="btn-lp-client-new-request"
                            type="button"
                            onClick={() =>
                              onClientRegistered(
                                registeredClient,
                                true,
                                cliCategoriaInteresse || undefined
                              )
                            }
                            className="w-full sm:w-auto px-6 py-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white text-sm font-bold transition-colors cursor-pointer inline-flex items-center justify-center gap-2"
                          >
                            <span>Pedir um Serviço Agora</span>
                            <ArrowRight className="w-4 h-4" />
                          </button>
                          <button
                            id="btn-lp-client-explore"
                            type="button"
                            onClick={() => onClientRegistered(registeredClient, false)}
                            className="w-full sm:w-auto px-5 py-3 rounded-xl bg-white border border-slate-300 hover:bg-slate-100 text-slate-800 text-sm font-semibold transition-colors cursor-pointer"
                          >
                            Ver Profissionais
                          </button>
                        </div>
                      </div>
                    ) : (
                      <form onSubmit={handleSubmitClient} className="space-y-5" noValidate>
                        {cliError && (
                          <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                            {cliError}
                          </div>
                        )}

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="lp-cli-nome" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              Nome completo *
                            </label>
                            <input
                              id="lp-cli-nome"
                              type="text"
                              value={cliNome}
                              onChange={(e) => setCliNome(e.target.value)}
                              placeholder="Ex: Juliana Mendes"
                              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                            />
                          </div>

                          <div>
                            <label htmlFor="lp-cli-whatsapp" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              WhatsApp com DDD *
                            </label>
                            <input
                              id="lp-cli-whatsapp"
                              type="tel"
                              value={cliWhatsapp}
                              onChange={(e) => setCliWhatsapp(formatPhone(e.target.value))}
                              placeholder="(15) 99999-8888"
                              maxLength={15}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                            />
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                          <div>
                            <label htmlFor="lp-cli-cidade" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              Cidade *
                            </label>
                            <select
                              id="lp-cli-cidade"
                              required
                              value={cliCidadeId}
                              onChange={(e) => {
                                const nextId = e.target.value;
                                setCliCidadeId(nextId);
                                const nextCity = activeCities.find(c => c.id === nextId);
                                setCliIsCustomBairro(false);
                                setCliCustomBairro('');
                                setCliBairro(getCityNeighborhoods(nextCity)[0] || '');
                              }}
                              className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                            >
                              {activeCities.map(c => (
                                <option key={c.id} value={c.id}>
                                  {c.nome} ({c.estado}){c.cidadePrincipal ? ' — Principal' : ''}
                                </option>
                              ))}
                            </select>
                          </div>

                          <div>
                            <label htmlFor="lp-cli-bairro" className="block text-xs font-semibold text-slate-700 mb-1.5">
                              Seu bairro *
                            </label>
                            <NeighborhoodCombobox
                              id="lp-cli-bairro"
                              value={cliIsCustomBairro ? cliCustomBairro : cliBairro}
                              onChange={(val) => {
                                setCliIsCustomBairro(false);
                                setCliCustomBairro('');
                                setCliBairro(val);
                              }}
                              neighborhoods={cliCityNeighborhoods}
                              placeholder={
                                cliCityNeighborhoods.length > 0
                                  ? 'Digite seu bairro ou clique na seta...'
                                  : `Digite seu bairro em ${cliCity.nome} (ex: Centro)`
                              }
                              required
                            />
                          </div>
                        </div>

                        <div>
                          <label htmlFor="lp-cli-email" className="block text-xs font-semibold text-slate-700 mb-1.5">
                            E-mail (opcional)
                          </label>
                          <input
                            id="lp-cli-email"
                            type="email"
                            value={cliEmail}
                            onChange={(e) => setCliEmail(e.target.value)}
                            placeholder="seuemail@exemplo.com"
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                          />
                        </div>

                        <div>
                          <label htmlFor="lp-cli-interesse" className="block text-xs font-semibold text-slate-700 mb-1.5">
                            Qual serviço você costuma ou pretende precisar? (opcional)
                          </label>
                          <select
                            id="lp-cli-interesse"
                            value={cliCategoriaInteresse}
                            onChange={(e) => setCliCategoriaInteresse(e.target.value)}
                            className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
                          >
                            <option value="">Selecione apenas se desejar</option>
                            {categories.map(c => (
                              <option key={c.id} value={c.id}>
                                {c.nome}
                              </option>
                            ))}
                          </select>
                        </div>

                        <LgpdConsentCheckbox
                          id="lgpd-lp-client"
                          checked={cliLgpdAccepted}
                          onChange={setCliLgpdAccepted}
                          compact
                        />

                        <button
                          id="btn-lp-submit-client"
                          type="submit"
                          disabled={cliSubmitting}
                          className="w-full py-3.5 px-6 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-bold text-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                        >
                          <span>
                            {cliSubmitting ? 'Cadastrando...' : 'Concluir Cadastro Gratuito de Cliente'}
                          </span>
                          <ArrowRight className="w-4 h-4" />
                        </button>
                      </form>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>
        </section>
      </main>

        {/* SECTION 4: TERMOS DE USO E PRIVACIDADE (LGPD) */}
        <section id="termos-privacidade" className="bg-slate-50 border-t border-slate-200 py-12 lg:py-16">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
            <div className="max-w-3xl space-y-2">
              <p className="text-xs font-semibold text-teal-700">Transparência</p>
              <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight text-slate-900">
                Termos de Uso e Privacidade (LGPD)
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                Resumo simples de como o Kairos Serviços trata seus dados. Dúvidas ou pedidos de
                exclusão: WhatsApp {WHATSAPP_DIRETO_DISPLAY}.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs text-slate-600">
              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5">
                <p className="font-bold text-slate-900">Quem é o responsável</p>
                <p>
                  Kairós Tecnologia, CNPJ {CNPJ_KAIROS_TECNOLOGIA}, de Sorocaba/SP. O Kairos Serviços
                  é o produto dessa empresa.
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5">
                <p className="font-bold text-slate-900">Dados que coletamos</p>
                <p>
                  Nome, WhatsApp, cidade, bairro, categoria e serviços informados no cadastro. Não
                  coletamos CPF e não pedimos dados de cartão — o pagamento é feito direto com a
                  Cakto.
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5">
                <p className="font-bold text-slate-900">Para que usamos</p>
                <p>
                  Exibir seu perfil no diretório local da sua cidade e permitir que clientes falem
                  com você direto no WhatsApp. A base legal é o seu consentimento no cadastro.
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5">
                <p className="font-bold text-slate-900">Compartilhamento</p>
                <p>
                  Não vendemos nem alugamos dados. O contato acontece direto entre você e o
                  profissional. Usamos cookies de medição de audiência do Meta Pixel e guardamos
                  preferências e cadastro no seu navegador.
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5">
                <p className="font-bold text-slate-900">Retenção</p>
                <p>
                  Os dados ficam enquanto o seu perfil estiver ativo no diretório. Você pode pedir a
                  exclusão quando quiser.
                </p>
              </div>

              <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-1.5">
                <p className="font-bold text-slate-900">Seus direitos (LGPD)</p>
                <p>
                  Acesso, correção, portabilidade, anonimização e eliminação dos dados. Solicite
                  pelo WhatsApp {WHATSAPP_DIRETO_DISPLAY} — respondemos direto com o responsável.
                </p>
              </div>
            </div>
          </div>
        </section>

      {/* Quiet Footer */}
      <footer className="bg-slate-900 text-slate-400 border-t border-slate-800 py-8 px-4 sm:px-6 lg:px-8 pb-24 sm:pb-8">
        <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-white font-bold">
              <Hourglass className="w-4 h-4 text-amber-400" />
              <span>Kairos Serviços</span>
              <span className="text-slate-500 font-normal">
                · Sorocaba e Região (SP)
              </span>
            </div>
            <p className="text-[11px] text-slate-500">
              Kairós Tecnologia · CNPJ {CNPJ_KAIROS_TECNOLOGIA}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={() => onEnterMarketplace('home')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Início do Portal
            </button>
            <button
              type="button"
              onClick={() => onEnterMarketplace('profissionais')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Catálogo de Profissionais
            </button>
            <button
              type="button"
              onClick={() => onEnterMarketplace('empresas')}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Empresas & Lojas
            </button>
            <a
              href="#termos-privacidade"
              onClick={(e) => {
                e.preventDefault();
                scrollToSection('termos-privacidade');
              }}
              className="hover:text-white transition-colors cursor-pointer"
            >
              Termos e Privacidade
            </a>
            <button
              type="button"
              onClick={() => onEnterMarketplace('home')}
              className="inline-flex items-center gap-1 text-teal-400 hover:text-teal-300 font-semibold transition-colors cursor-pointer"
            >
              <span>Acessar Marketplace</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      </footer>

      {/* Botão flutuante de WhatsApp — contato direto da Kairós Tecnologia */}
      <a
        id="btn-lp-whatsapp-flutuante"
        href={WHATSAPP_DIRETO_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label={`Falar no WhatsApp ${WHATSAPP_DIRETO_DISPLAY}`}
        className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-bold px-4 sm:px-5 py-3.5 shadow-lg shadow-emerald-900/25 transition-colors"
      >
        <MessageCircle className="w-5 h-5 shrink-0" />
        <span className="sm:hidden">WhatsApp</span>
        <span className="hidden sm:inline">WhatsApp {WHATSAPP_DIRETO_DISPLAY}</span>
      </a>
    </div>
  );
};
