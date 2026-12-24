import React, { useState } from 'react';
import {
  MapPin,
  Search,
  Heart,
  FileText,
  User,
  ShieldCheck,
  Briefcase,
  Store,
  ChevronDown,
  Menu,
  X,
  PlusCircle,
  Sparkles,
  Gift,
  Hourglass,
  LogIn,
  LogOut
} from 'lucide-react';
import { User as UserType, City, UserRole } from '../types.ts';
import { StorageService } from '../services/storage.ts';
import { PWAInstallButton } from './PWAInstallButton.tsx';
import { useLojaPrice } from '../hooks/useLojaPrice.ts';
import { ALL_CITIES_ID } from '../data/sorocabaNeighborhoods.ts';

interface NavbarProps {
  currentTab: string;
  setCurrentTab: (tab: string) => void;
  activeUser: UserType;
  isAuthenticated: boolean;
  selectedCityId: string;
  selectedCity: City | null;
  onSelectCityId: (cityId: string) => void;
  cities: City[];
  favoritesCount: number;
  openOrdersCount: number;
  onOpenNewRequest: () => void;
  onOpenAIHelper: () => void;
  onOpenLogin: () => void;
  onLogout: () => void;
  onOpenRegisterPro: () => void;
  onOpenRegisterClient: () => void;
  onOpenRegisterBusiness?: () => void;
  onOpenLandingPage?: (audience?: 'profissional' | 'cliente') => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  currentTab,
  setCurrentTab,
  activeUser,
  isAuthenticated,
  selectedCityId,
  selectedCity,
  onSelectCityId,
  cities,
  favoritesCount,
  openOrdersCount,
  onOpenNewRequest,
  onOpenAIHelper,
  onOpenLogin,
  onLogout,
  onOpenRegisterPro,
  onOpenRegisterClient,
  onOpenRegisterBusiness,
  onOpenLandingPage
}) => {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cityDropdownOpen, setCityDropdownOpen] = useState(false);
  const { brlCurtoMes } = useLojaPrice();

  const handleOpenMyPanel = () => {
    if (activeUser.role === 'admin') {
      setCurrentTab('admin');
    } else if (activeUser.role === 'profissional') {
      setCurrentTab('painel_profissional');
    } else if (activeUser.role === 'empresa') {
      setCurrentTab('painel_empresa');
    } else {
      setCurrentTab('pedidos');
    }
  };

  const getRoleLabel = (role: UserRole) => {
    switch (role) {
      case 'cliente':
        return 'Cliente';
      case 'profissional':
        return 'Profissional';
      case 'empresa':
        return 'Empresa / Loja';
      case 'admin':
        return 'Administrador';
    }
  };

  const getRoleBadgeColor = (role: UserRole) => {
    switch (role) {
      case 'cliente':
        return 'bg-teal-50 text-teal-700 border-teal-200';
      case 'profissional':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'empresa':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      case 'admin':
        return 'bg-purple-50 text-purple-700 border-purple-200';
    }
  };

  return (
    <header className="sticky top-0 z-40 bg-white/95 backdrop-blur-md border-b border-slate-200 shadow-xs">
      {/* Top Testing Utility Bar */}
      <div className="bg-slate-900 text-slate-300 text-xs px-4 py-1.5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-800">
        <div className="flex items-center gap-2">
          <span className="flex items-center gap-1 text-slate-400">
            <MapPin className="w-3.5 h-3.5 text-teal-400" />
            <span>Cidade:</span>
          </span>
          <div className="relative">
            <button
              id="btn-select-city"
              onClick={() => setCityDropdownOpen(!cityDropdownOpen)}
              className="flex items-center gap-1 font-semibold text-white hover:text-teal-300 transition cursor-pointer"
            >
              <span>
                {selectedCity
                  ? `${selectedCity.nome} / ${selectedCity.estado}`
                  : 'Sorocaba e Região'}
              </span>
              <ChevronDown className="w-3 h-3" />
            </button>
            {cityDropdownOpen && (
              <div className="absolute left-0 mt-1 w-64 max-h-80 overflow-y-auto rounded-lg bg-slate-800 border border-slate-700 shadow-xl py-1 z-50 text-white">
                <button
                  type="button"
                  onClick={() => {
                    onSelectCityId(ALL_CITIES_ID);
                    StorageService.setSelectedCityId(ALL_CITIES_ID);
                    setCityDropdownOpen(false);
                  }}
                  className={`w-full text-left px-3 py-2 text-xs flex items-center justify-between hover:bg-slate-700 transition cursor-pointer border-b border-slate-700/80 ${
                    selectedCityId === ALL_CITIES_ID ? 'bg-teal-900/60 text-teal-300 font-bold' : ''
                  }`}
                >
                  <span>Todas as cidades da região</span>
                  <span className="text-[10px] bg-amber-400/20 text-amber-300 px-1.5 py-0.5 rounded">Região</span>
                </button>
                {cities.filter(c => c.ativo).map(city => (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => {
                      onSelectCityId(city.id);
                      StorageService.setSelectedCityId(city.id);
                      setCityDropdownOpen(false);
                    }}
                    className={`w-full text-left px-3 py-1.5 text-xs flex items-center justify-between hover:bg-slate-700 transition cursor-pointer ${
                      city.id === selectedCityId ? 'bg-teal-900/60 text-teal-300 font-bold' : ''
                    }`}
                  >
                    <span>{city.nome} ({city.estado})</span>
                    {city.cidadePrincipal && (
                      <span className="text-[10px] bg-teal-500/20 text-teal-300 px-1.5 py-0.5 rounded">Principal</span>
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Quick Register CTAs */}
        <div className="hidden md:flex items-center gap-2">
          <button
            id="btn-nav-register-client-top"
            onClick={onOpenRegisterClient}
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-teal-800/90 hover:bg-teal-700 text-teal-100 hover:text-white font-semibold transition cursor-pointer text-[11px] border border-teal-600/50"
          >
            <User className="w-3 h-3 text-teal-300" />
            <span>Cadastrar como Cliente (Pedir Serviços)</span>
          </button>

          <button
            id="btn-nav-register-pro-top"
            onClick={onOpenRegisterPro}
            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold transition cursor-pointer text-[11px] shadow-2xs"
          >
            <Gift className="w-3 h-3 text-slate-950" />
            <span>Cadastre-se Grátis como Profissional (5 Créditos de Teste)</span>
          </button>
        </div>

        {/* Account Login / Session Bar (No demo role switcher or public Admin button) */}
        <div className="flex items-center gap-2">
          {isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={handleOpenMyPanel}
                className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-xs font-semibold border ${getRoleBadgeColor(activeUser.role)} cursor-pointer`}
              >
                <span>{getRoleLabel(activeUser.role)}: <strong>{activeUser.nome.split(' ')[0]}</strong></span>
              </button>
              <button
                type="button"
                id="btn-nav-logout"
                onClick={onLogout}
                title="Sair da conta"
                className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-slate-300 hover:text-white hover:bg-slate-800 transition cursor-pointer"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Sair</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              id="btn-nav-login"
              onClick={onOpenLogin}
              className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-white/10 hover:bg-white/20 text-white font-semibold transition cursor-pointer border border-white/20"
            >
              <LogIn className="w-3.5 h-3.5 text-amber-300" />
              <span>Entrar</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Navbar */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16 gap-4">
          {/* Brand Logo */}
          <div
            onClick={() => setCurrentTab('home')}
            className="flex items-center gap-2.5 cursor-pointer group"
          >
            <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-teal-800 via-teal-700 to-teal-600 flex items-center justify-center shadow-md shadow-teal-700/20 group-hover:scale-105 transition relative">
              <Hourglass className="w-5 h-5 text-amber-300 drop-shadow-xs" />
            </div>
            <div>
              <div className="font-extrabold text-slate-900 text-lg leading-tight tracking-tight flex items-center gap-1">
                <span>Kairos</span>
                <span className="text-teal-600 font-black">Serviços</span>
              </div>
              <div className="text-[11px] font-semibold text-slate-500 leading-none">
                Marketplace & Comércio Local
              </div>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-1">
            <button
              id="nav-link-home"
              onClick={() => setCurrentTab('home')}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                currentTab === 'home'
                  ? 'bg-teal-50 text-teal-700 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Início
            </button>

            <button
              id="nav-link-professionals"
              onClick={() => setCurrentTab('profissionais')}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                currentTab === 'profissionais'
                  ? 'bg-teal-50 text-teal-700 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Profissionais
            </button>

            <button
              id="nav-link-businesses"
              onClick={() => setCurrentTab('empresas')}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                currentTab === 'empresas'
                  ? 'bg-teal-50 text-teal-700 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Empresas & Lojas
            </button>

            <button
              id="nav-link-howitworks"
              onClick={() => setCurrentTab('como_funciona')}
              className={`px-3 py-2 rounded-lg text-sm font-medium transition cursor-pointer ${
                currentTab === 'como_funciona'
                  ? 'bg-teal-50 text-teal-700 font-semibold'
                  : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
              }`}
            >
              Como Funciona
            </button>

            {onOpenLandingPage && (
              <button
                id="nav-link-landing-capture"
                onClick={() => onOpenLandingPage('profissional')}
                className="px-3 py-2 rounded-lg text-sm font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 transition cursor-pointer whitespace-nowrap"
                title="Abrir Landing Page de Captação (Profissionais e Clientes)"
              >
                Página de Captação
              </button>
            )}

            {/* Role specific links (only when logged in) */}
            {isAuthenticated && activeUser.role === 'profissional' && (
              <button
                id="nav-link-pro-dashboard"
                onClick={() => setCurrentTab('painel_profissional')}
                className={`px-3 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                  currentTab === 'painel_profissional'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'text-blue-700 bg-blue-50 hover:bg-blue-100'
                }`}
              >
                Painel do Profissional
              </button>
            )}

            {isAuthenticated && activeUser.role === 'empresa' && (
              <button
                id="nav-link-biz-dashboard"
                onClick={() => setCurrentTab('painel_empresa')}
                className={`px-3 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                  currentTab === 'painel_empresa'
                    ? 'bg-amber-600 text-white shadow-xs'
                    : 'text-amber-700 bg-amber-50 hover:bg-amber-100'
                }`}
              >
                Painel da Loja
              </button>
            )}

            {isAuthenticated && activeUser.role === 'admin' && (
              <button
                id="nav-link-admin"
                onClick={() => setCurrentTab('admin')}
                className={`px-3 py-2 rounded-lg text-sm font-semibold transition cursor-pointer ${
                  currentTab === 'admin'
                    ? 'bg-purple-600 text-white shadow-xs'
                    : 'text-purple-700 bg-purple-50 hover:bg-purple-100'
                }`}
              >
                Painel Administrativo
              </button>
            )}
          </nav>

          {/* Right Action CTAs */}
          <div className="flex items-center gap-2.5">
            {/* AI Smart Search Helper */}
            <button
              id="btn-ai-helper"
              onClick={onOpenAIHelper}
              className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-teal-200 bg-teal-50/70 text-teal-800 text-xs font-semibold hover:bg-teal-100 transition cursor-pointer"
              title="Classificação inteligente de pedidos com IA"
            >
              <Sparkles className="w-3.5 h-3.5 text-teal-600" />
              <span>IA: O que precisa?</span>
            </button>

            {/* Favorites Icon */}
            <button
              id="btn-nav-favorites"
              onClick={() => setCurrentTab('favoritos')}
              className="relative p-2 rounded-lg text-slate-600 hover:text-rose-600 hover:bg-rose-50 transition cursor-pointer"
              title="Meus Favoritos"
            >
              <Heart className="w-5 h-5" />
              {favoritesCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-rose-500 text-white text-[10px] font-bold flex items-center justify-center">
                  {favoritesCount}
                </span>
              )}
            </button>

            {/* My Requests Icon */}
            <button
              id="btn-nav-requests"
              onClick={() => setCurrentTab('pedidos')}
              className="relative p-2 rounded-lg text-slate-600 hover:text-teal-700 hover:bg-teal-50 transition cursor-pointer"
              title="Meus Pedidos de Serviço"
            >
              <FileText className="w-5 h-5" />
              {openOrdersCount > 0 && (
                <span className="absolute top-1 right-1 w-4 h-4 rounded-full bg-teal-600 text-white text-[10px] font-bold flex items-center justify-center">
                  {openOrdersCount}
                </span>
              )}
            </button>

            {/* Cadastrar Profissional CTA - Visible and Prominent */}
            <button
              id="btn-nav-register-pro-desktop"
              onClick={onOpenRegisterPro}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs sm:text-sm font-extrabold transition cursor-pointer shadow-sm whitespace-nowrap"
            >
              <Briefcase className="w-4 h-4 text-slate-950" />
              <span>Cadastrar Profissional</span>
            </button>

            {/* Anunciar Empresa CTA */}
            {onOpenRegisterBusiness && (
              <button
                id="btn-nav-register-biz-desktop"
                onClick={onOpenRegisterBusiness}
                className="hidden xl:flex items-center gap-1.5 px-3 py-2 rounded-xl border border-amber-300/90 bg-amber-50 hover:bg-amber-100 text-amber-900 text-xs font-bold transition cursor-pointer whitespace-nowrap"
                title="Anuncie sua loja ou comércio pagando taxa via PIX"
              >
                <Store className="w-3.5 h-3.5 text-amber-700" />
                <span>Anunciar Loja</span>
              </button>
            )}

            {/* Sou Cliente CTA */}
            <button
              id="btn-nav-register-client-desktop"
              onClick={onOpenRegisterClient}
              className="hidden 2xl:flex items-center gap-1.5 px-3 py-2 rounded-xl border border-teal-200 bg-teal-50 text-teal-900 text-xs font-bold hover:bg-teal-100 transition cursor-pointer shadow-2xs"
            >
              <User className="w-3.5 h-3.5 text-teal-700" />
              <span>Sou Cliente</span>
            </button>

            {/* Request Service CTA */}
            <button
              id="btn-nav-new-request"
              onClick={onOpenNewRequest}
              className="hidden sm:flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-teal-600 text-white text-sm font-semibold hover:bg-teal-700 shadow-sm shadow-teal-600/20 transition cursor-pointer"
            >
              <PlusCircle className="w-4 h-4" />
              <span>Pedir Serviço</span>
            </button>

            {/* PWA Install Button */}
            <PWAInstallButton compact />

            {/* Mobile hamburger button */}
            <button
              id="btn-mobile-menu"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="lg:hidden p-2 rounded-lg text-slate-600 hover:bg-slate-100"
            >
              {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-slate-200 bg-white px-4 pt-3 pb-6 space-y-2 shadow-lg animate-in slide-in-from-top-2 duration-150">
          {/* Mobile Client Register Banner */}
          <button
            id="btn-mobile-register-client"
            onClick={() => {
              onOpenRegisterClient();
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center justify-between p-3 rounded-xl bg-teal-50 border border-teal-200 text-teal-900 font-bold text-xs shadow-xs cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <User className="w-4 h-4 text-teal-700" />
              <span>Cadastre-se como Cliente (Pedir Serviços)</span>
            </div>
            <span className="text-[10px] bg-teal-600 text-white px-2 py-0.5 rounded-full font-bold">
              GRÁTIS
            </span>
          </button>

          {/* Mobile Professional Self-Register Banner */}
          <button
            id="btn-mobile-register-pro"
            onClick={() => {
              onOpenRegisterPro();
              setMobileMenuOpen(false);
            }}
            className="w-full flex items-center justify-between p-3 rounded-xl bg-gradient-to-r from-amber-400 to-amber-300 text-slate-950 font-bold text-xs shadow-xs cursor-pointer"
          >
            <div className="flex items-center gap-2">
              <Briefcase className="w-4 h-4 text-slate-950" />
              <span>Cadastre-se como Prestador</span>
            </div>
            <span className="text-[10px] bg-slate-950 text-amber-300 px-2 py-0.5 rounded-full font-black">
              5 CRÉDITOS GRÁTIS
            </span>
          </button>

          <button
            onClick={() => { setCurrentTab('home'); setMobileMenuOpen(false); }}
            className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Início
          </button>
          <button
            onClick={() => { setCurrentTab('profissionais'); setMobileMenuOpen(false); }}
            className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Profissionais Autônomos
          </button>
          <button
            onClick={() => { setCurrentTab('empresas'); setMobileMenuOpen(false); }}
            className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Empresas & Lojas Locais
          </button>
          <button
            onClick={() => { setCurrentTab('como_funciona'); setMobileMenuOpen(false); }}
            className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Como Funciona
          </button>
          {onOpenLandingPage && (
            <button
              onClick={() => { onOpenLandingPage('profissional'); setMobileMenuOpen(false); }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100"
            >
              Página de Captação (Profissionais & Clientes)
            </button>
          )}
          <button
            onClick={() => { setCurrentTab('pedidos'); setMobileMenuOpen(false); }}
            className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-teal-700 bg-teal-50 flex items-center justify-between"
          >
            <span>Meus Pedidos</span>
            <span className="bg-teal-600 text-white text-xs px-2 py-0.5 rounded-full">{openOrdersCount}</span>
          </button>
          <button
            onClick={() => { setCurrentTab('favoritos'); setMobileMenuOpen(false); }}
            className="w-full text-left px-3 py-2 rounded-lg text-sm font-medium text-rose-700 bg-rose-50 flex items-center justify-between"
          >
            <span>Meus Favoritos</span>
            <span className="bg-rose-600 text-white text-xs px-2 py-0.5 rounded-full">{favoritesCount}</span>
          </button>

          {isAuthenticated && activeUser.role === 'profissional' && (
            <button
              onClick={() => { setCurrentTab('painel_profissional'); setMobileMenuOpen(false); }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-blue-700 bg-blue-50"
            >
              Painel do Profissional
            </button>
          )}

          {isAuthenticated && activeUser.role === 'empresa' && (
            <button
              onClick={() => { setCurrentTab('painel_empresa'); setMobileMenuOpen(false); }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-amber-700 bg-amber-50"
            >
              Painel da Loja
            </button>
          )}

          {isAuthenticated && activeUser.role === 'admin' && (
            <button
              onClick={() => { setCurrentTab('admin'); setMobileMenuOpen(false); }}
              className="w-full text-left px-3 py-2 rounded-lg text-sm font-semibold text-purple-700 bg-purple-50"
            >
              Painel Administrativo
            </button>
          )}

          <div className="pt-2 border-t border-slate-100 flex flex-col gap-2">
            {isAuthenticated ? (
              <button
                onClick={() => { onLogout(); setMobileMenuOpen(false); }}
                className="w-full py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-slate-700 text-sm font-bold text-center flex items-center justify-center gap-2"
              >
                <LogOut className="w-4 h-4" />
                <span>Sair da Conta ({activeUser.nome.split(' ')[0]})</span>
              </button>
            ) : (
              <button
                onClick={() => { onOpenLogin(); setMobileMenuOpen(false); }}
                className="w-full py-2.5 rounded-xl bg-slate-900 text-white text-sm font-bold text-center shadow-xs flex items-center justify-center gap-2"
              >
                <LogIn className="w-4 h-4 text-amber-300" />
                <span>Entrar na Minha Conta</span>
              </button>
            )}

            <PWAInstallButton />

            {onOpenRegisterBusiness && (
              <button
                onClick={() => { onOpenRegisterBusiness(); setMobileMenuOpen(false); }}
                className="w-full py-2.5 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 text-white text-sm font-bold text-center shadow-xs flex items-center justify-center gap-2"
              >
                <Store className="w-4 h-4" />
                <span>Divulgar Minha Loja ({brlCurtoMes})</span>
              </button>
            )}

            <button
              onClick={() => { onOpenNewRequest(); setMobileMenuOpen(false); }}
              className="w-full py-2.5 rounded-xl bg-teal-600 text-white text-sm font-semibold text-center shadow-xs"
            >
              + Pedir Serviço Agora
            </button>

            <button
              onClick={() => { onOpenAIHelper(); setMobileMenuOpen(false); }}
              className="w-full py-2.5 rounded-xl border border-teal-200 bg-teal-50 text-teal-800 text-sm font-semibold text-center flex items-center justify-center gap-2"
            >
              <Sparkles className="w-4 h-4 text-teal-600" />
              <span>Classificar Pedido com IA</span>
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
