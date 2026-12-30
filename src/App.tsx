import React, { useState, useEffect, useMemo } from 'react';
import {
  Search,
  MapPin,
  Star,
  Clock,
  Filter,
  ArrowRight,
  ShieldCheck,
  Zap,
  Gift,
  PlusCircle,
  Sparkles,
  SlidersHorizontal,
  X,
  Phone,
  MessageCircle,
  Building2,
  Users,
  Navigation,
  Store,
  CheckCircle2,
  Briefcase
} from 'lucide-react';
import {
  City,
  ServiceCategory,
  User,
  Professional,
  Business,
  ServiceRequest,
  Review,
  AuditLog,
  SmartClassificationResult,
  UserLocation,
  DistanceFilterOptions
} from './types.ts';
import { StorageService } from './services/storage.ts';
import { bootstrapFromBackend } from './services/backendSync.ts';
import * as api from './services/api.ts';
import { getCityNeighborhoods, ALL_CITIES_ID, normalizeText } from './data/sorocabaNeighborhoods.ts';

// Components
import { Navbar } from './components/Navbar.tsx';
import { HeroSearch } from './components/HeroSearch.tsx';
import { CategoryGrid } from './components/CategoryGrid.tsx';
import { ProfessionalCard } from './components/ProfessionalCard.tsx';
import { BusinessCard } from './components/BusinessCard.tsx';
import { ProfessionalProfileModal } from './components/ProfessionalProfileModal.tsx';
import { BusinessProfileModal } from './components/BusinessProfileModal.tsx';
import { ServiceRequestModal } from './components/ServiceRequestModal.tsx';
import { SmartOrderClassifierModal } from './components/SmartOrderClassifierModal.tsx';
import { ReviewModal } from './components/ReviewModal.tsx';
import { ClientOrdersView } from './components/ClientOrdersView.tsx';
import { FavoritesView } from './components/FavoritesView.tsx';
import { ProfessionalDashboardView } from './components/ProfessionalDashboardView.tsx';
import { BusinessDashboardView } from './components/BusinessDashboardView.tsx';
import { AdminDashboardView } from './components/AdminDashboardView.tsx';
import { AdminBackendPanel } from './components/AdminBackendPanel.tsx';
import { HowItWorksView } from './components/HowItWorksView.tsx';
import { Footer } from './components/Footer.tsx';
import { OfflineIndicator } from './components/OfflineIndicator.tsx';
import { GeolocationDistanceFilter } from './components/GeolocationDistanceFilter.tsx';
import { ProfessionalRegisterModal } from './components/ProfessionalRegisterModal.tsx';
import { ClientRegisterModal } from './components/ClientRegisterModal.tsx';
import { BusinessCarousel } from './components/BusinessCarousel.tsx';
import { BusinessRegisterModal } from './components/BusinessRegisterModal.tsx';
import { AuthLoginModal } from './components/AuthLoginModal.tsx';
import { LandingCaptureView, LandingAudience } from './components/LandingCaptureView.tsx';
import { useLojaPrice } from './hooks/useLojaPrice.ts';
import { usePlanCatalog } from './hooks/usePlanCatalog.ts';
import {
  calculateDistanceKm,
  getProfessionalCoordinates
} from './utils/geolocation.ts';

function getInitialLandingState(): { tab: string; audience: LandingAudience } {
  try {
    const params = new URLSearchParams(window.location.search);
    if (
      params.has('admin') ||
      window.location.pathname.toLowerCase() === '/admin' ||
      window.location.hash.toLowerCase() === '#/admin'
    ) {
      return { tab: 'admin_portal', audience: 'profissional' };
    }
    const lp = params.get('lp')?.toLowerCase();
    if (lp === 'clientes' || lp === 'cliente') {
      return { tab: 'landing', audience: 'cliente' };
    }
    if (lp === 'profissionais' || lp === 'profissional' || lp === 'cadastro') {
      return { tab: 'landing', audience: 'profissional' };
    }
  } catch {
    // Fallback to home
  }
  return { tab: 'home', audience: 'profissional' };
}

export default function App() {
  const initialRoute = useMemo(() => getInitialLandingState(), []);

  // Navigation & role
  const [currentTab, setCurrentTab] = useState<string>(initialRoute.tab);
  const [landingAudience, setLandingAudience] = useState<LandingAudience>(initialRoute.audience);
  const [activeUser, setActiveUser] = useState<User>(() => StorageService.getActiveUser());
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [backendConnected, setBackendConnected] = useState(false);
  const [isLoginModalOpen, setIsLoginModalOpen] = useState(false);

  // Cities & Categories
  const [cities, setCities] = useState<City[]>(() => StorageService.getCities());
  const [selectedCityId, setSelectedCityId] = useState<string>(() => StorageService.getSelectedCityId());
  const [categories, setCategories] = useState<ServiceCategory[]>(() => StorageService.getCategories());

  // Entities
  const [professionals, setProfessionals] = useState<Professional[]>(() => StorageService.getProfessionals());
  const [businesses, setBusinesses] = useState<Business[]>(() => StorageService.getBusinesses());
  const [requests, setRequests] = useState<ServiceRequest[]>(() => StorageService.getServiceRequests());
  const [reviews, setReviews] = useState<Review[]>(() => StorageService.getReviews());
  const [favorites, setFavorites] = useState<string[]>(() => StorageService.getFavorites());
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>(() => StorageService.getAuditLogs());

  // Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategoryId, setSelectedCategoryId] = useState<string | null>(null);
  const [selectedNeighborhood, setSelectedNeighborhood] = useState<string | null>(null);
  const [filterAvailableNowOnly, setFilterAvailableNowOnly] = useState(false);
  const [minRatingFilter, setMinRatingFilter] = useState<number>(0);
  const { brl, brlMes, brlCurtoMes } = useLojaPrice();
  const { freeCredits, precos, creditos, precoMinimo } = usePlanCatalog();

  // Geolocation & Distance Filter
  const [userLocation, setUserLocation] = useState<UserLocation | null>(null);
  const [distanceFilter, setDistanceFilter] = useState<DistanceFilterOptions>({
    enabled: false,
    maxDistanceKm: null,
    sortByProximity: false
  });

  // Modals
  const [selectedProForModal, setSelectedProForModal] = useState<Professional | null>(null);
  const [selectedBizForModal, setSelectedBizForModal] = useState<Business | null>(null);
  const [isRequestModalOpen, setIsRequestModalOpen] = useState(false);
  const [targetProForRequest, setTargetProForRequest] = useState<Professional | null>(null);
  const [requestModalDefaults, setRequestModalDefaults] = useState<{
    category?: string;
    service?: string;
    description?: string;
    urgency?: 'baixa' | 'normal' | 'alta' | 'urgente';
  }>({});

  const [isAIHelperOpen, setIsAIHelperOpen] = useState(false);
  const [aiHelperQuery, setAiHelperQuery] = useState('');

  const [reviewModalData, setReviewModalData] = useState<{
    isOpen: boolean;
    targetId: string;
    targetName: string;
    serviceName: string;
    requestId?: string;
    targetType: 'profissional' | 'empresa';
  }>({
    isOpen: false,
    targetId: '',
    targetName: '',
    serviceName: '',
    targetType: 'profissional'
  });

  const [isRegisterProModalOpen, setIsRegisterProModalOpen] = useState(false);
  const [isRegisterClientModalOpen, setIsRegisterClientModalOpen] = useState(false);
  const [isBusinessRegisterModalOpen, setIsBusinessRegisterModalOpen] = useState(false);
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3500);
  };

  // Garante título da aba unificado para home, ?lp=profissionais e ?lp=clientes
  useEffect(() => {
    document.title = 'Kairós Serviços — Profissionais & Lojas Locais em Sorocaba e Região';
  }, [currentTab, landingAudience]);

  // Active city filter (null = Todas as cidades da região) + fallback city for forms/modals
  const activeFilterCity = useMemo(() => {
    if (!selectedCityId || selectedCityId === ALL_CITIES_ID) return null;
    return cities.find(c => c.id === selectedCityId) || null;
  }, [cities, selectedCityId]);

  const selectedCity = useMemo(() => {
    return activeFilterCity || cities.find(c => c.cidadePrincipal) || cities[0];
  }, [cities, activeFilterCity]);

  const locationLabel = activeFilterCity ? activeFilterCity.nome : 'Sorocaba e região';

  const getCityNameById = (cityId: string) => {
    return cities.find(c => c.id === cityId)?.nome;
  };

  // Current active professional if the logged-in user is a pro
  const activeProfessional = useMemo(() => {
    return (
      professionals.find(p => p.usuarioId === activeUser.id || p.id === activeUser.id) ||
      professionals[0]
    );
  }, [professionals, activeUser]);

  // Current active business if the logged-in user is a business
  const activeBusiness = useMemo(() => {
    return (
      businesses.find(b => b.usuarioId === activeUser.id || b.id === activeUser.id) ||
      businesses[0]
    );
  }, [businesses, activeUser]);

  // Businesses belonging to selected city (or all regional cities)
  const cityBusinesses = useMemo(() => {
    return businesses.filter(
      b => (!activeFilterCity || b.cidadeId === activeFilterCity.id) && b.status !== 'BLOQUEADO',
    );
  }, [businesses, activeFilterCity]);

  // Active professionals count in selected city (or all regional cities, including neighboring-city pros)
  const activeCityProsCount = useMemo(() => {
    return professionals.filter(
      p =>
        (!activeFilterCity || p.cidadeId === activeFilterCity.id || Boolean(p.atendeCidadesVizinhas)) &&
        p.status !== 'BLOQUEADO',
    ).length;
  }, [professionals, activeFilterCity]);

  // Bairro options for the currently selected city (clean, without "(Região)" cities)
  const filterNeighborhoodOptions = useMemo(() => {
    if (!activeFilterCity) return [];
    const base = getCityNeighborhoods(activeFilterCity);
    if (base.length > 0) return base;
    // Para cidades sem lista fixa, mostra apenas bairros reais já cadastrados naquela cidade
    const dynamic = new Set<string>();
    for (const p of professionals) {
      if (p.cidadeId === activeFilterCity.id && p.bairroBase?.trim()) dynamic.add(p.bairroBase.trim());
    }
    for (const b of businesses) {
      if (b.cidadeId === activeFilterCity.id && b.bairro?.trim()) dynamic.add(b.bairro.trim());
    }
    return Array.from(dynamic).sort((a, b) => a.localeCompare(b, 'pt-BR'));
  }, [activeFilterCity, professionals, businesses]);

  // Hidrata dados reais da API PostgreSQL (cidades, bairros, categorias, anúncios, pedidos e sessão)
  const hydrateFromBackend = async (isCancelled?: () => boolean) => {
    const data = await bootstrapFromBackend();
    if ((isCancelled && isCancelled()) || !data) return false;
    setBackendConnected(true);
    if (data.cities.length > 0) {
      setCities(data.cities);
      setSelectedCityId((prev) => {
        if (prev === ALL_CITIES_ID) return ALL_CITIES_ID;
        const exists = data.cities.some((c) => c.id === prev);
        if (exists) return prev;
        StorageService.setSelectedCityId(ALL_CITIES_ID);
        return ALL_CITIES_ID;
      });
    }
    if (data.categories.length > 0) {
      setCategories(data.categories);
    }
    setProfessionals(data.professionals);
    setBusinesses(data.businesses);
    setRequests(data.requests);
    if (data.user) {
      setActiveUser(data.user);
      setIsAuthenticated(true);
    }
    return true;
  };

  // Refresh state: re-hidrata da API real quando conectada (evita sobrescrever com mockData)
  const refreshAllState = () => {
    setFavorites(StorageService.getFavorites());
    setReviews(StorageService.getReviews());
    setAuditLogs(StorageService.getAuditLogs());
    if (backendConnected) {
      void hydrateFromBackend();
      return;
    }
    setCities(StorageService.getCities());
    setCategories(StorageService.getCategories());
    setProfessionals(StorageService.getProfessionals());
    setBusinesses(StorageService.getBusinesses());
    setRequests(StorageService.getServiceRequests());
    setActiveUser(StorageService.getActiveUser());
  };

  // Hidrata dados reais da API PostgreSQL no boot
  useEffect(() => {
    let cancelled = false;
    void hydrateFromBackend(() => cancelled);
    return () => {
      cancelled = true;
    };
  }, []);

  const handleResetData = () => {
    setIsResetConfirmOpen(true);
  };

  const confirmResetData = () => {
    StorageService.resetDatabase();
    setSelectedCityId(StorageService.getSelectedCityId());
    clearAllFilters();
    refreshAllState();
    setIsResetConfirmOpen(false);
    showToast('Dados de demonstração restaurados com sucesso!');
  };

  const handleUserLoginSuccess = (user: User) => {
    StorageService.setActiveUser(user);
    setActiveUser(user);
    setIsAuthenticated(true);
    if (user.role === 'admin') {
      setCurrentTab('admin_portal');
    } else if (user.role === 'profissional') {
      setCurrentTab('painel_profissional');
    } else if (user.role === 'empresa') {
      setCurrentTab('painel_empresa');
    } else {
      setCurrentTab('pedidos');
    }
    showToast(`Bem-vindo(a), ${user.nome.split(' ')[0]}!`);
  };

  const handleLogout = async () => {
    await api.AuthApi.logout().catch(() => undefined);
    setIsAuthenticated(false);
    setCurrentTab('home');
    showToast('Você saiu da sua conta.');
  };

  const handleToggleFavorite = (id: string) => {
    StorageService.toggleFavorite(id);
    setFavorites(StorageService.getFavorites());
  };

  const handleCityIdChange = (cityId: string) => {
    setSelectedCityId(cityId);
    StorageService.setSelectedCityId(cityId);
    setSelectedNeighborhood(null);
  };

  const handleCityChange = (city: City) => {
    handleCityIdChange(city.id);
  };

  // Calculate distance in km from user's current location to each professional
  const proDistancesMap = useMemo(() => {
    const map = new Map<string, number>();
    if (!userLocation) return map;

    for (const pro of professionals) {
      const coords = getProfessionalCoordinates(pro);
      const dist = calculateDistanceKm(
        userLocation.latitude,
        userLocation.longitude,
        coords.latitude,
        coords.longitude
      );
      map.set(pro.id, dist);
    }
    return map;
  }, [professionals, userLocation]);

  // Filtered Professionals
  const filteredProfessionals = useMemo(() => {
    return professionals.filter(pro => {
      // Must be active (or pending if looking directly)
      if (pro.status === 'BLOQUEADO') return false;

      // Distance radius filter: if enabled and max distance is specified, filter by proximity
      if (distanceFilter.enabled && distanceFilter.maxDistanceKm !== null && userLocation) {
        const dist = proDistancesMap.get(pro.id);
        if (dist === undefined || dist > distanceFilter.maxDistanceKm) {
          return false;
        }
      } else if (activeFilterCity) {
        // City filter applies when a specific city is chosen (keeps pros who also serve neighboring cities)
        if (pro.cidadeId !== activeFilterCity.id && !pro.atendeCidadesVizinhas) return false;
      }

      // Category
      if (selectedCategoryId && pro.categoriaId !== selectedCategoryId) return false;

      // Neighborhood (normalized match so free-text regional neighborhoods match cleanly)
      if (selectedNeighborhood && selectedNeighborhood.trim()) {
        const nq = normalizeText(selectedNeighborhood);
        const matchesBase = normalizeText(pro.bairroBase || '').includes(nq);
        const matchesServed = pro.bairrosAtendidos.some(b => normalizeText(b).includes(nq));
        if (!matchesBase && !matchesServed) {
          return false;
        }
      }

      // Available now
      if (filterAvailableNowOnly && !pro.disponivelAgora) return false;

      // Rating
      if (minRatingFilter > 0 && pro.notaMedia < minRatingFilter) return false;

      // Text query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = pro.nome.toLowerCase().includes(q);
        const matchesTitle = pro.tituloProfissional.toLowerCase().includes(q);
        const matchesDesc = pro.descricao.toLowerCase().includes(q);
        const matchesServices = pro.servicos.some(s => s.toLowerCase().includes(q));
        const matchesNeighborhood = pro.bairrosAtendidos.some(b => b.toLowerCase().includes(q));
        if (!matchesName && !matchesTitle && !matchesDesc && !matchesServices && !matchesNeighborhood) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      // Proximity sorting when requested and user location is active
      if (distanceFilter.enabled && distanceFilter.sortByProximity && userLocation) {
        const distA = proDistancesMap.get(a.id) ?? 9999;
        const distB = proDistancesMap.get(b.id) ?? 9999;
        if (Math.abs(distA - distB) > 0.05) {
          return distA - distB;
        }
      }

      // When a specific city is filtered, prioritize professionals based in that city before neighboring-city pros
      if (activeFilterCity) {
        const aLocal = a.cidadeId === activeFilterCity.id;
        const bLocal = b.cidadeId === activeFilterCity.id;
        if (aLocal && !bLocal) return -1;
        if (!aLocal && bLocal) return 1;
      }

      // Prioritize available now, then rating
      if (a.disponivelAgora && !b.disponivelAgora) return -1;
      if (!a.disponivelAgora && b.disponivelAgora) return 1;
      return b.notaMedia - a.notaMedia;
    });
  }, [
    professionals,
    activeFilterCity,
    selectedCategoryId,
    selectedNeighborhood,
    filterAvailableNowOnly,
    minRatingFilter,
    searchQuery,
    proDistancesMap,
    distanceFilter,
    userLocation
  ]);

  // Filtered Businesses
  const filteredBusinesses = useMemo(() => {
    return businesses.filter(biz => {
      if (biz.status === 'BLOQUEADO') return false;

      // City (when filtered)
      if (activeFilterCity && biz.cidadeId !== activeFilterCity.id) return false;

      // Category
      if (selectedCategoryId && biz.categoriaId !== selectedCategoryId) return false;

      // Neighborhood (normalized match)
      if (selectedNeighborhood && selectedNeighborhood.trim()) {
        const nq = normalizeText(selectedNeighborhood);
        if (!normalizeText(biz.bairro || '').includes(nq)) return false;
      }

      // Rating
      if (minRatingFilter > 0 && biz.notaMedia < minRatingFilter) return false;

      // Text query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchesName = biz.nome.toLowerCase().includes(q);
        const matchesDesc = biz.descricao.toLowerCase().includes(q);
        const matchesAddress = biz.endereco.toLowerCase().includes(q);
        const matchesItems = biz.servicosOuProdutos.some(p => p.toLowerCase().includes(q));
        if (!matchesName && !matchesDesc && !matchesAddress && !matchesItems) {
          return false;
        }
      }

      return true;
    }).sort((a, b) => {
      // Prioritize sponsored businesses
      if (a.patrocinada && !b.patrocinada) return -1;
      if (!a.patrocinada && b.patrocinada) return 1;
      return b.notaMedia - a.notaMedia;
    });
  }, [businesses, activeFilterCity, selectedCategoryId, selectedNeighborhood, minRatingFilter, searchQuery]);

  // Professional count per category
  const proCountsPerCategory = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const pro of professionals) {
      if (
        (!activeFilterCity || pro.cidadeId === activeFilterCity.id || Boolean(pro.atendeCidadesVizinhas)) &&
        pro.status !== 'BLOQUEADO'
      ) {
        counts[pro.categoriaId] = (counts[pro.categoriaId] || 0) + 1;
      }
    }
    return counts;
  }, [professionals, activeFilterCity]);

  const getCategoryName = (catId: string) => {
    return categories.find(c => c.id === catId)?.nome || 'Especialidade';
  };

  const clearAllFilters = () => {
    setSearchQuery('');
    setSelectedCategoryId(null);
    setSelectedNeighborhood(null);
    setFilterAvailableNowOnly(false);
    setMinRatingFilter(0);
    setDistanceFilter({
      enabled: false,
      maxDistanceKm: null,
      sortByProximity: false
    });
    setUserLocation(null);
  };

  const handleHeroSearch = (query: string, catId?: string) => {
    setSearchQuery(query);
    if (catId) setSelectedCategoryId(catId);
    setCurrentTab('profissionais');
  };

  const handleAIQuery = (queryText: string) => {
    setAiHelperQuery(queryText);
    setIsAIHelperOpen(true);
  };

  const handleProceedFromAI = (result: SmartClassificationResult, originalText: string) => {
    setTargetProForRequest(null);
    setRequestModalDefaults({
      category: result.categoriaId,
      service: result.servicoSugerido,
      description: originalText,
      urgency: result.urgencia
    });
    setIsRequestModalOpen(true);
  };

  const handleOpenReviewModal = (targetId: string, targetName: string, serviceName: string, requestId?: string) => {
    setReviewModalData({
      isOpen: true,
      targetId,
      targetName,
      serviceName,
      requestId,
      targetType: 'profissional'
    });
  };

  const openLandingPage = (audience: LandingAudience = 'profissional') => {
    setLandingAudience(audience);
    setCurrentTab('landing');
    try {
      const url = new URL(window.location.href);
      url.searchParams.set('lp', audience === 'profissional' ? 'profissionais' : 'clientes');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore if restricted
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleEnterMarketplace = (tab: string = 'home') => {
    setCurrentTab(tab);
    try {
      const url = new URL(window.location.href);
      url.searchParams.delete('lp');
      window.history.replaceState({}, '', url.toString());
    } catch {
      // Ignore if restricted
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  if (currentTab === 'landing') {
    return (
      <LandingCaptureView
        initialAudience={landingAudience}
        selectedCity={selectedCity}
        cities={cities}
        categories={categories}
        professionalsCount={activeCityProsCount}
        onChangeCity={handleCityChange}
        onEnterMarketplace={handleEnterMarketplace}
        onProfessionalRegistered={(_newPro, newUser) => {
          setActiveUser(newUser);
          setIsAuthenticated(true);
          refreshAllState();
          handleEnterMarketplace('painel_profissional');
        }}
        onClientRegistered={(newUser, proceedToRequest, preferredCategoryId) => {
          setActiveUser(newUser);
          setIsAuthenticated(true);
          refreshAllState();
          if (proceedToRequest) {
            handleEnterMarketplace('home');
            setTargetProForRequest(null);
            setRequestModalDefaults({
              category: preferredCategoryId
            });
            setIsRequestModalOpen(true);
          } else {
            if (preferredCategoryId) {
              setSelectedCategoryId(preferredCategoryId);
            }
            handleEnterMarketplace('profissionais');
          }
        }}
      />
    );
  }

  // Dedicated Super Admin Portal (/?admin or /admin — completely separate from public navbar)
  if (currentTab === 'admin_portal') {
    return (
      <div className="min-h-screen bg-slate-50">
        <div className="bg-slate-900 text-slate-300 px-4 py-2 flex items-center justify-between text-xs border-b border-slate-800">
          <span className="font-bold text-white">Kairós Serviços · Portal Exclusivo Super Admin</span>
          <button
            type="button"
            onClick={() => {
              try {
                const url = new URL(window.location.href);
                url.searchParams.delete('admin');
                if (url.pathname.toLowerCase() === '/admin') url.pathname = '/';
                window.history.replaceState({}, '', url.toString());
              } catch {
                // ignore
              }
              setCurrentTab('home');
            }}
            className="text-teal-300 hover:text-white font-semibold cursor-pointer"
          >
            ← Voltar ao site público
          </button>
        </div>
        <AdminBackendPanel />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col selection:bg-teal-500 selection:text-white">
      {/* Navigation Bar */}
      <Navbar
        currentTab={currentTab}
        setCurrentTab={setCurrentTab}
        activeUser={activeUser}
        isAuthenticated={isAuthenticated}
        selectedCityId={selectedCityId}
        selectedCity={activeFilterCity}
        onSelectCityId={handleCityIdChange}
        cities={cities}
        favoritesCount={favorites.length}
        openOrdersCount={requests.filter(r => r.status === 'aberto' || r.status === 'profissional_interessado').length}
        onOpenNewRequest={() => {
          setTargetProForRequest(null);
          setRequestModalDefaults({});
          setIsRequestModalOpen(true);
        }}
        onOpenAIHelper={() => {
          setAiHelperQuery('');
          setIsAIHelperOpen(true);
        }}
        onOpenLogin={() => setIsLoginModalOpen(true)}
        onLogout={handleLogout}
        onOpenRegisterPro={() => setIsRegisterProModalOpen(true)}
        onOpenRegisterClient={() => setIsRegisterClientModalOpen(true)}
        onOpenRegisterBusiness={() => setIsBusinessRegisterModalOpen(true)}
        onOpenLandingPage={openLandingPage}
      />

      {/* Main Dynamic Content Area */}
      <main className="flex-1">
        {/* VIEW: HOME */}
        {currentTab === 'home' && (
          <div className="space-y-6">
            {/* Hero & Search Banner */}
            <HeroSearch
              selectedCity={activeFilterCity}
              locationLabel={locationLabel}
              categories={categories}
              onSearch={handleHeroSearch}
              onSelectCategory={(catId) => {
                setSelectedCategoryId(catId);
                setCurrentTab('profissionais');
              }}
              onQuickAIQuery={handleAIQuery}
              onOpenNewRequest={() => {
                setTargetProForRequest(null);
                setRequestModalDefaults({});
                setIsRequestModalOpen(true);
              }}
              onOpenNearMe={() => {
                setCurrentTab('profissionais');
                setDistanceFilter({
                  enabled: true,
                  maxDistanceKm: 10,
                  sortByProximity: true
                });
              }}
              onOpenRegisterPro={() => setIsRegisterProModalOpen(true)}
              onOpenRegisterClient={() => setIsRegisterClientModalOpen(true)}
              onOpenRegisterBusiness={() => setIsBusinessRegisterModalOpen(true)}
              onOpenLandingPage={openLandingPage}
            />

            {/* Popular Categories Grid */}
            <CategoryGrid
              categories={categories}
              selectedCategoryId={selectedCategoryId}
              onSelectCategory={(catId) => {
                setSelectedCategoryId(catId);
                setCurrentTab('profissionais');
              }}
              professionalCounts={proCountsPerCategory}
            />

            {/* Featured Section on Homepage */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
                <div>
                  <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-semibold mb-1 border border-emerald-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    <span>Destaques com Disponibilidade Imediata</span>
                  </div>
                  <h2 className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight">
                    Profissionais em Destaque em {locationLabel}
                  </h2>
                </div>

                <button
                  onClick={() => setCurrentTab('profissionais')}
                  className="text-xs font-bold text-teal-700 hover:text-teal-800 flex items-center gap-1 cursor-pointer self-start sm:self-auto"
                >
                  <span>Ver todos os {activeCityProsCount} profissionais</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                {filteredProfessionals.slice(0, 6).map((pro) => (
                  <ProfessionalCard
                    key={pro.id}
                    professional={pro}
                    categoryName={getCategoryName(pro.categoriaId)}
                    isFavorite={favorites.includes(pro.id)}
                    distanceKm={userLocation ? proDistancesMap.get(pro.id) : null}
                    onToggleFavorite={handleToggleFavorite}
                    onViewProfile={(p) => setSelectedProForModal(p)}
                    onRequestService={(p) => {
                      setTargetProForRequest(p);
                      setIsRequestModalOpen(true);
                    }}
                  />
                ))}
              </div>
            </section>

            {/* Local Businesses & Commercial Advertisements Carousel */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 border-t border-slate-200/80">
              <BusinessCarousel
                businesses={cityBusinesses}
                cityName={locationLabel}
                onViewProfile={(b) => setSelectedBizForModal(b)}
                onOpenRegisterModal={() => setIsBusinessRegisterModalOpen(true)}
                getCategoryName={getCategoryName}
              />

              <div className="mt-4 flex justify-end">
                <button
                  onClick={() => setCurrentTab('empresas')}
                  className="text-xs font-bold text-amber-700 hover:text-amber-800 flex items-center gap-1 cursor-pointer"
                >
                  <span>Ver todas as lojas e filtrar por cidade e bairro em {locationLabel}</span>
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </section>

            {/* Transparent Overview: What Kairós Serviços Offers for Clients, Pros & Stores */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 border-t border-slate-200/80">
              <div className="text-center max-w-2xl mx-auto mb-7">
                <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-teal-50 border border-teal-200 text-teal-800 text-xs font-bold mb-2">
                  <ShieldCheck className="w-3.5 h-3.5 text-teal-600" />
                  <span>Transparência Total • Sem Surpresas</span>
                </div>
                <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-900 tracking-tight">
                  O que o Kairós Serviços oferece em {locationLabel}
                </h2>
                <p className="text-sm text-slate-600 mt-1.5">
                  Veja exatamente o que é gratuito, como funcionam os planos e o que cada perfil pode fazer na plataforma.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {/* Card 1: Para Clientes */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-teal-50 text-teal-800 text-xs font-bold">
                        <Users className="w-3.5 h-3.5" /> Para Clientes
                      </span>
                      <span className="text-xs font-black text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-full">
                        100% Grátis
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      Encontre profissionais e lojas perto de você
                    </h3>
                    <ul className="space-y-2 text-xs text-slate-600">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span><strong>Sem mensalidade e sem CPF:</strong> cadastro rápido protegido pela LGPD.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span><strong>Busca por bairro:</strong> todos os bairros de Sorocaba e região com filtro rápido.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span><strong>Contato direto:</strong> peça orçamento ou fale com lojas pelo WhatsApp, telefone ou Google Maps.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span><strong>Privacidade:</strong> seu WhatsApp não fica público no site.</span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsRegisterClientModalOpen(true)}
                    className="mt-5 w-full py-2.5 px-4 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold transition cursor-pointer"
                  >
                    Cadastrar Grátis como Cliente
                  </button>
                </div>

                {/* Card 2: Para Profissionais */}
                <div className="bg-white rounded-2xl border-2 border-amber-400 p-6 shadow-sm flex flex-col justify-between relative">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-bold">
                        <Briefcase className="w-3.5 h-3.5" /> Para Profissionais
                      </span>
                      <span className="text-xs font-black text-amber-900 bg-amber-100 px-2.5 py-1 rounded-full">
                        5 Créditos Grátis
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      Receba pedidos sem pagar comissão
                    </h3>
                    <ul className="space-y-2 text-xs text-slate-600">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span><strong>Teste grátis:</strong> comece com {freeCredits} créditos ({freeCredits} contatos de clientes) sem cartão.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span><strong>Planos mensais automáticos:</strong> Básico <strong>{precos.basico_20}</strong> ({creditos.basico_20} créditos), Profissional <strong>{precos.profissional_50}</strong> ({creditos.profissional_50} créditos) e Premium <strong>{precos.premium_80}</strong> ({creditos.premium_80} créditos).</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span><strong>Zero comissão:</strong> 100% do valor do serviço fechado fica com você.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
                        <span><strong>Sem fidelidade:</strong> não cobramos taxa por serviço nem exigimos CPF no cadastro.</span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsRegisterProModalOpen(true)}
                    className="mt-5 w-full py-2.5 px-4 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 text-xs font-black transition cursor-pointer"
                  >
                    Cadastrar Grátis (5 Créditos)
                  </button>
                </div>

                {/* Card 3: Para Lojas & Comércios */}
                <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs flex flex-col justify-between">
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 text-xs font-bold">
                        <Store className="w-3.5 h-3.5" /> Para Lojas & Comércios
                      </span>
                      <span className="text-xs font-black text-emerald-800 bg-emerald-100 px-2.5 py-1 rounded-full">
                        {brl} / mês
                      </span>
                    </div>
                    <h3 className="text-lg font-extrabold text-slate-900">
                      Divulgue sua loja para quem mora perto
                    </h3>
                    <ul className="space-y-2 text-xs text-slate-600">
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span><strong>Banner na vitrine:</strong> logotipo, descrição curta, telefone e botão direto para o WhatsApp da loja.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span><strong>Rota no mapa:</strong> clientes acham seu endereço no Google Maps com 1 clique.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span><strong>Painel próprio:</strong> você mesmo edita logo, descrição, WhatsApp e endereço quando quiser.</span>
                      </li>
                      <li className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
                        <span><strong>Ativação automática:</strong> liberação imediata no pagamento e pausa automática se não renovar.</span>
                      </li>
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsBusinessRegisterModalOpen(true)}
                    className="mt-5 w-full py-2.5 px-4 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition cursor-pointer"
                  >
                    Divulgar Minha Loja ({brlCurtoMes})
                  </button>
                </div>
              </div>
            </section>

            {/* How It Works Teaser Banner */}
            <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
              <div className="bg-gradient-to-r from-teal-900 to-slate-900 rounded-3xl p-8 text-white flex flex-col md:flex-row items-center justify-between gap-6 shadow-xl">
                <div className="space-y-2 max-w-xl">
                  <div className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300 bg-amber-400/20 px-3 py-1 rounded-full">
                    <Zap className="w-3.5 h-3.5" />
                    <span>Profissionais: 5 Créditos Grátis • Lojas: {brlMes}</span>
                  </div>
                  <h3 className="text-2xl font-extrabold text-white">
                    Você é profissional autônomo ou tem uma loja em {locationLabel}?
                  </h3>
                  <p className="text-sm text-teal-100 leading-relaxed">
                    Profissionais começam com {freeCredits} créditos grátis e planos a partir de {precoMinimo}/mês. Lojas e comércios locais anunciam com banner, WhatsApp direto e mapa por {brlMes}.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row gap-3 w-full md:w-auto shrink-0">
                  <button
                    id="btn-home-promo-register-pro"
                    onClick={() => setIsRegisterProModalOpen(true)}
                    className="px-5 py-3 rounded-xl bg-amber-400 hover:bg-amber-300 text-slate-950 font-bold text-sm transition text-center cursor-pointer shadow-md"
                  >
                    Sou Profissional
                  </button>

                  <button
                    id="btn-home-promo-register-business"
                    onClick={() => setIsBusinessRegisterModalOpen(true)}
                    className="px-5 py-3 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-bold text-sm transition text-center cursor-pointer shadow-md"
                  >
                    Divulgar Loja ({brlCurtoMes})
                  </button>

                  <button
                    onClick={() => setCurrentTab('como_funciona')}
                    className="px-5 py-3 rounded-xl bg-white/10 hover:bg-white/20 text-white font-semibold text-sm transition text-center cursor-pointer border border-white/20"
                  >
                    Como Funciona
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* VIEW: PROFESSIONALS SEARCH & CATALOG */}
        {currentTab === 'profissionais' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
            {/* Header */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
                  Profissionais Autônomos em {locationLabel}
                </h1>
                <p className="text-sm text-slate-500">
                  Encontre eletricistas, encanadores, diaristas e especialistas verificados em Sorocaba e região com WhatsApp direto.
                </p>
              </div>

              <button
                onClick={() => {
                  setTargetProForRequest(null);
                  setRequestModalDefaults({});
                  setIsRequestModalOpen(true);
                }}
                className="flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold shadow-xs transition cursor-pointer self-start sm:self-auto"
              >
                <PlusCircle className="w-4 h-4" />
                <span>Pedir Serviço / Orçamento</span>
              </button>
            </div>

            {/* Geolocation Distance Filter Component */}
            <GeolocationDistanceFilter
              userLocation={userLocation}
              distanceFilter={distanceFilter}
              cityName={selectedCity.nome}
              totalMatchingPros={filteredProfessionals.length}
              onUpdateLocation={setUserLocation}
              onUpdateFilter={(patch) => setDistanceFilter((prev) => ({ ...prev, ...patch }))}
            />

            {/* Filter Toolbar — Busca em duas partes: Cidade + Bairro */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
                {/* Search Text Input */}
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar por nome ou serviço..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-teal-500"
                  />
                </div>

                {/* Category Dropdown */}
                <div>
                  <select
                    value={selectedCategoryId || ''}
                    onChange={(e) => setSelectedCategoryId(e.target.value || null)}
                    className="w-full py-2 px-3 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-teal-500"
                  >
                    <option value="">Todas as Categorias</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome} ({proCountsPerCategory[c.id] || 0})
                      </option>
                    ))}
                  </select>
                </div>

                {/* City Dropdown */}
                <div>
                  <select
                    id="filter-pro-city"
                    value={selectedCityId}
                    onChange={(e) => handleCityIdChange(e.target.value)}
                    className="w-full py-2 px-3 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-teal-500 font-medium"
                  >
                    <option value={ALL_CITIES_ID}>Todas as cidades da região</option>
                    {cities.filter(c => c.ativo).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome} ({c.estado}){c.cidadePrincipal ? ' — Principal' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Neighborhood Filter (changes by city; clean, no "(Região)" cities) */}
                <div>
                  {filterNeighborhoodOptions.length > 0 ? (
                    <select
                      id="filter-pro-neighborhood"
                      value={selectedNeighborhood || ''}
                      onChange={(e) => setSelectedNeighborhood(e.target.value || null)}
                      className="w-full py-2 px-3 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-teal-500"
                    >
                      <option value="">Todos os bairros de {activeFilterCity?.nome}</option>
                      {filterNeighborhoodOptions.map((b: string, idx: number) => (
                        <option key={idx} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="filter-pro-neighborhood"
                      type="text"
                      value={selectedNeighborhood || ''}
                      onChange={(e) => setSelectedNeighborhood(e.target.value || null)}
                      placeholder={
                        activeFilterCity
                          ? `Filtrar bairro em ${activeFilterCity.nome}...`
                          : 'Filtrar por bairro (ex: Centro)...'
                      }
                      className="w-full py-2 px-3 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-teal-500"
                    />
                  )}
                </div>

                {/* Quick Filters */}
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => setFilterAvailableNowOnly(!filterAvailableNowOnly)}
                    className={`flex-1 flex items-center justify-center gap-1.5 py-2 px-2.5 rounded-xl text-xs font-semibold border transition cursor-pointer ${
                      filterAvailableNowOnly
                        ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <span className={`w-2 h-2 rounded-full ${filterAvailableNowOnly ? 'bg-white' : 'bg-emerald-500'}`} />
                    <span>Disponível Agora</span>
                  </button>

                  {(searchQuery || selectedCategoryId || selectedNeighborhood || activeFilterCity || filterAvailableNowOnly || minRatingFilter > 0) && (
                    <button
                      onClick={() => {
                        clearAllFilters();
                        handleCityIdChange(ALL_CITIES_ID);
                      }}
                      className="p-2 rounded-xl text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition cursor-pointer"
                      title="Limpar todos os filtros"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Results count & active distance indicators */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 px-1">
              <div className="flex items-center gap-2 flex-wrap">
                <span>
                  Mostrando <strong>{filteredProfessionals.length}</strong> profissionais em {locationLabel}
                </span>

                {distanceFilter.enabled && userLocation && (
                  <span className="inline-flex items-center gap-1 text-teal-800 bg-teal-50 px-2.5 py-0.5 rounded-md border border-teal-200 font-semibold">
                    <Navigation className="w-3 h-3 text-teal-600" />
                    <span>
                      {distanceFilter.maxDistanceKm ? `Até ${distanceFilter.maxDistanceKm} km` : 'Todas distâncias'}
                    </span>
                    {distanceFilter.sortByProximity && (
                      <span className="text-[10px] text-teal-700 font-normal">
                        (ordenados por proximidade)
                      </span>
                    )}
                  </span>
                )}

                {filterAvailableNowOnly && (
                  <span className="text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200">
                    ● Disponibilidade imediata
                  </span>
                )}
              </div>

              {(userLocation || distanceFilter.enabled) && (
                <button
                  onClick={() => {
                    setUserLocation(null);
                    setDistanceFilter({
                      enabled: false,
                      maxDistanceKm: null,
                      sortByProximity: false
                    });
                  }}
                  className="text-xs text-rose-600 hover:text-rose-700 font-medium underline cursor-pointer"
                >
                  Desativar filtro de distância
                </button>
              )}
            </div>

            {/* Cards Grid */}
            {filteredProfessionals.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center max-w-md mx-auto">
                <Users className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                <h3 className="font-bold text-slate-800">Nenhum profissional encontrado</h3>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Tente ampliar o raio de distância em km ou alterar os filtros de busca.
                </p>
                <button
                  onClick={() => {
                    clearAllFilters();
                    handleCityIdChange(ALL_CITIES_ID);
                  }}
                  className="px-4 py-2 bg-teal-600 text-white rounded-xl text-xs font-semibold hover:bg-teal-700 cursor-pointer"
                >
                  Limpar Filtros
                </button>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredProfessionals.map((pro) => (
                  <ProfessionalCard
                    key={pro.id}
                    professional={pro}
                    categoryName={getCategoryName(pro.categoriaId)}
                    isFavorite={favorites.includes(pro.id)}
                    distanceKm={userLocation ? proDistancesMap.get(pro.id) : null}
                    onToggleFavorite={handleToggleFavorite}
                    onViewProfile={(p) => setSelectedProForModal(p)}
                    onRequestService={(p) => {
                      setTargetProForRequest(p);
                      setIsRequestModalOpen(true);
                    }}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* VIEW: BUSINESSES & STORES */}
        {currentTab === 'empresas' && (
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-7">
            {/* Top Carousel of Advertisements & Sponsored Stores */}
            <BusinessCarousel
              businesses={cityBusinesses}
              cityName={locationLabel}
              onViewProfile={(b) => setSelectedBizForModal(b)}
              onOpenRegisterModal={() => setIsBusinessRegisterModalOpen(true)}
              getCategoryName={getCategoryName}
            />

            {/* Header with Title & Registration CTA */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pt-2">
              <div>
                <h1 className="text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
                  <Store className="w-6 h-6 text-amber-600" />
                  <span>Guia de Empresas & Comércios Locais em {locationLabel}</span>
                </h1>
                <p className="text-sm text-slate-600 mt-1">
                  Ache a loja mais perto da sua casa, confira o endereço no mapa e faça seu pedido direto pelo WhatsApp!
                </p>
              </div>

              <button
                onClick={() => setIsBusinessRegisterModalOpen(true)}
                className="flex items-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-amber-600 to-amber-500 hover:from-amber-700 hover:to-amber-600 text-white text-xs font-black shadow-md transition cursor-pointer self-start sm:self-auto shrink-0"
                title={`Divulgue sua loja por ${brlMes} com WhatsApp direto e mapa`}
              >
                <PlusCircle className="w-4 h-4" />
                <span>Divulgar Minha Loja ({brlCurtoMes})</span>
              </button>
            </div>

            {/* City Quick Filter Pills (shows clean neighborhoods only when a city with neighborhoods is chosen) */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs space-y-3">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <MapPin className="w-4 h-4 text-teal-600" />
                  <span>
                    {activeFilterCity && filterNeighborhoodOptions.length > 0
                      ? `Filtrar por Bairro em ${activeFilterCity.nome}:`
                      : 'Filtrar por Cidade da Região:'}
                  </span>
                </div>

                {(selectedNeighborhood || activeFilterCity) && (
                  <button
                    onClick={() => {
                      setSelectedNeighborhood(null);
                      if (!selectedNeighborhood) handleCityIdChange(ALL_CITIES_ID);
                    }}
                    className="text-xs text-amber-700 font-bold hover:underline flex items-center gap-1 cursor-pointer"
                  >
                    <span>
                      {selectedNeighborhood
                        ? `Limpar bairro (${selectedNeighborhood})`
                        : 'Ver todas as cidades'}
                    </span>
                    <X className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>

              {/* Horizontal scrollable pills */}
              <div className="flex items-center gap-2 overflow-x-auto pb-1.5 scrollbar-thin">
                {activeFilterCity && filterNeighborhoodOptions.length > 0 ? (
                  <>
                    <button
                      onClick={() => setSelectedNeighborhood(null)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer ${
                        !selectedNeighborhood
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      Todos os Bairros
                    </button>

                    {filterNeighborhoodOptions.slice(0, 20).map((bairroName: string, idx: number) => {
                      const isSelected = selectedNeighborhood === bairroName;
                      const count = businesses.filter(
                        b => b.cidadeId === activeFilterCity.id && b.bairro === bairroName && b.status === 'ATIVO'
                      ).length;

                      return (
                        <button
                          key={idx}
                          onClick={() => setSelectedNeighborhood(isSelected ? null : bairroName)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                            isSelected
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'bg-slate-100 hover:bg-amber-50 hover:text-amber-900 text-slate-700'
                          }`}
                        >
                          <span>{bairroName}</span>
                          {count > 0 && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-black ${
                              isSelected ? 'bg-amber-700 text-white' : 'bg-slate-200 text-slate-700'
                            }`}>
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </>
                ) : (
                  <>
                    <button
                      onClick={() => handleCityIdChange(ALL_CITIES_ID)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold transition shrink-0 cursor-pointer ${
                        !activeFilterCity
                          ? 'bg-amber-600 text-white shadow-xs'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700'
                      }`}
                    >
                      Todas as cidades da região
                    </button>
                    {cities.filter(c => c.ativo).map((c) => {
                      const isSelected = activeFilterCity?.id === c.id;
                      const count = businesses.filter(b => b.cidadeId === c.id && b.status === 'ATIVO').length;
                      return (
                        <button
                          key={c.id}
                          onClick={() => handleCityIdChange(isSelected ? ALL_CITIES_ID : c.id)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 cursor-pointer ${
                            isSelected
                              ? 'bg-amber-600 text-white shadow-xs'
                              : 'bg-slate-100 hover:bg-amber-50 hover:text-amber-900 text-slate-700'
                          }`}
                        >
                          <span>{c.nome}</span>
                          {count > 0 && (
                            <span className={`text-[10px] px-1.5 py-0.5 rounded-full font-black ${
                              isSelected ? 'bg-amber-700 text-white' : 'bg-slate-200 text-slate-700'
                            }`}>
                              {count}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </>
                )}
              </div>
            </div>

            {/* Filter toolbar: Search, Category, City, Neighborhood */}
            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                <div className="relative">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Buscar loja por nome, produto ou endereço..."
                    className="w-full pl-9 pr-3 py-2 rounded-xl border border-slate-300 text-xs focus:ring-2 focus:ring-amber-500"
                  />
                </div>

                <div>
                  <select
                    value={selectedCategoryId || ''}
                    onChange={(e) => setSelectedCategoryId(e.target.value || null)}
                    className="w-full py-2 px-3 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-amber-500"
                  >
                    <option value="">Todas as Categorias</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <select
                    id="filter-biz-city"
                    value={selectedCityId}
                    onChange={(e) => handleCityIdChange(e.target.value)}
                    className="w-full py-2 px-3 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-amber-500 font-medium"
                  >
                    <option value={ALL_CITIES_ID}>Todas as cidades da região</option>
                    {cities.filter(c => c.ativo).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome} ({c.estado}){c.cidadePrincipal ? ' — Principal' : ''}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  {filterNeighborhoodOptions.length > 0 ? (
                    <select
                      id="filter-biz-neighborhood"
                      value={selectedNeighborhood || ''}
                      onChange={(e) => setSelectedNeighborhood(e.target.value || null)}
                      className="w-full py-2 px-3 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-amber-500 font-medium"
                    >
                      <option value="">Todos os bairros de {activeFilterCity?.nome}</option>
                      {filterNeighborhoodOptions.map((b: string, idx: number) => (
                        <option key={idx} value={b}>
                          {b}
                        </option>
                      ))}
                    </select>
                  ) : (
                    <input
                      id="filter-biz-neighborhood"
                      type="text"
                      value={selectedNeighborhood || ''}
                      onChange={(e) => setSelectedNeighborhood(e.target.value || null)}
                      placeholder={
                        activeFilterCity
                          ? `Filtrar bairro em ${activeFilterCity.nome}...`
                          : 'Filtrar por bairro (ex: Centro)...'
                      }
                      className="w-full py-2 px-3 rounded-xl border border-slate-300 text-xs bg-white focus:ring-2 focus:ring-amber-500"
                    />
                  )}
                </div>
              </div>

              {/* Status banner */}
              <div className="flex items-center justify-between text-xs text-slate-600 pt-1 border-t border-slate-100">
                <span>
                  Mostrando <strong>{filteredBusinesses.length} comércios</strong> {selectedNeighborhood ? `no bairro ${selectedNeighborhood}` : `em ${locationLabel}`}.
                </span>
                {(searchQuery || selectedCategoryId || selectedNeighborhood || activeFilterCity) && (
                  <button
                    onClick={() => {
                      clearAllFilters();
                      handleCityIdChange(ALL_CITIES_ID);
                    }}
                    className="text-amber-700 font-bold hover:underline cursor-pointer"
                  >
                    Limpar todos os filtros
                  </button>
                )}
              </div>
            </div>

            {/* Results Grid */}
            {filteredBusinesses.length === 0 ? (
              <div className="bg-white rounded-3xl border border-slate-200 p-12 text-center max-w-md mx-auto shadow-xs">
                <Building2 className="w-12 h-12 text-slate-300 mx-auto mb-2" />
                <h3 className="font-bold text-slate-800">Nenhum comércio encontrado</h3>
                <p className="text-xs text-slate-500 mt-1 mb-4">
                  Não encontramos lojas com os filtros selecionados {selectedNeighborhood && `no bairro ${selectedNeighborhood}`}.
                </p>
                <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                  <button
                    onClick={() => {
                      clearAllFilters();
                      handleCityIdChange(ALL_CITIES_ID);
                    }}
                    className="px-4 py-2 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Ver Todas as Lojas da Região
                  </button>
                  <button
                    onClick={() => setIsBusinessRegisterModalOpen(true)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-semibold cursor-pointer"
                  >
                    Cadastrar Loja no Bairro
                  </button>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
                {filteredBusinesses.map((biz) => (
                  <BusinessCard
                    key={biz.id}
                    business={biz}
                    categoryName={getCategoryName(biz.categoriaId)}
                    isFavorite={favorites.includes(biz.id)}
                    onToggleFavorite={handleToggleFavorite}
                    onViewProfile={(b) => setSelectedBizForModal(b)}
                  />
                ))}
              </div>
            )}
          </div>
        )}

        {/* VIEW: HOW IT WORKS */}
        {currentTab === 'como_funciona' && (
          <HowItWorksView
            onOpenNewRequest={() => {
              setTargetProForRequest(null);
              setRequestModalDefaults({});
              setIsRequestModalOpen(true);
            }}
            onGoToPros={() => setCurrentTab('profissionais')}
            onGoToBizs={() => setCurrentTab('empresas')}
            onOpenRegisterPro={() => setIsRegisterProModalOpen(true)}
            onOpenRegisterClient={() => setIsRegisterClientModalOpen(true)}
            onOpenRegisterBusiness={() => setIsBusinessRegisterModalOpen(true)}
          />
        )}

        {/* VIEW: CLIENT ORDERS */}
        {currentTab === 'pedidos' && (
          <ClientOrdersView
            requests={isAuthenticated ? requests.filter(r => r.clienteId === activeUser.id) : []}
            onOpenNewRequest={() => {
              setTargetProForRequest(null);
              setRequestModalDefaults({});
              setIsRequestModalOpen(true);
            }}
            onOpenReview={handleOpenReviewModal}
            onRefresh={refreshAllState}
          />
        )}

        {/* VIEW: FAVORITES */}
        {currentTab === 'favoritos' && (
          <FavoritesView
            favoriteIds={favorites}
            professionals={professionals}
            businesses={businesses}
            categories={categories}
            onToggleFavorite={handleToggleFavorite}
            onViewProProfile={(p) => setSelectedProForModal(p)}
            onRequestProService={(p) => {
              setTargetProForRequest(p);
              setIsRequestModalOpen(true);
            }}
            onViewBizProfile={(b) => setSelectedBizForModal(b)}
          />
        )}

        {/* VIEW: PROFESSIONAL DASHBOARD */}
        {currentTab === 'painel_profissional' && (
          <ProfessionalDashboardView
            professional={activeProfessional || professionals[0] || ({} as any)}
            categories={categories}
            requests={requests}
            onRefresh={refreshAllState}
          />
        )}

        {/* VIEW: BUSINESS DASHBOARD */}
        {currentTab === 'painel_empresa' && (
          <BusinessDashboardView
            business={activeBusiness}
            categories={categories}
            onRefresh={refreshAllState}
          />
        )}

        {/* VIEW: ADMIN DASHBOARD (consome API real) */}
        {currentTab === 'admin' && (
          <AdminBackendPanel />
        )}
      </main>

      {/* Footer */}
      <Footer
        selectedCity={selectedCity}
        onSelectCategory={(catId) => {
          setSelectedCategoryId(catId);
          setCurrentTab('profissionais');
        }}
        onOpenNewRequest={() => {
          setTargetProForRequest(null);
          setRequestModalDefaults({});
          setIsRequestModalOpen(true);
        }}
        onOpenRegisterPro={() => setIsRegisterProModalOpen(true)}
        onOpenRegisterClient={() => setIsRegisterClientModalOpen(true)}
        onOpenLandingPage={openLandingPage}
      />

      {/* Offline Banner Indicator */}
      <OfflineIndicator />

      {/* MODALS */}
      {/* Self-Registration Modal for Clients */}
      <ClientRegisterModal
        isOpen={isRegisterClientModalOpen}
        onClose={() => setIsRegisterClientModalOpen(false)}
        cities={cities}
        selectedCity={selectedCity}
        onSwitchToProfessional={() => {
          setIsRegisterClientModalOpen(false);
          setIsRegisterProModalOpen(true);
        }}
        onSuccess={(newUser, proceedToRequest) => {
          refreshAllState();
          setActiveUser(newUser);
          setIsAuthenticated(true);
          setIsRegisterClientModalOpen(false);
          if (proceedToRequest) {
            setTargetProForRequest(null);
            setRequestModalDefaults({});
            setIsRequestModalOpen(true);
          } else {
            setCurrentTab('profissionais');
          }
        }}
      />

      {/* Self-Registration Modal for Professionals */}
      <ProfessionalRegisterModal
        isOpen={isRegisterProModalOpen}
        onClose={() => setIsRegisterProModalOpen(false)}
        categories={categories}
        cities={cities}
        selectedCity={selectedCity}
        onSwitchToClient={() => {
          setIsRegisterProModalOpen(false);
          setIsRegisterClientModalOpen(true);
        }}
        onSuccess={(newPro, newUser) => {
          refreshAllState();
          setActiveUser(newUser);
          setIsAuthenticated(true);
          setCurrentTab('painel_profissional');
          setSelectedProForModal(newPro);
        }}
      />
      {/* Professional Profile Modal */}
      {selectedProForModal && (
        <ProfessionalProfileModal
          professional={selectedProForModal}
          category={categories.find(c => c.id === selectedProForModal.categoriaId)}
          reviews={reviews.filter(r => r.alvoTipo === 'profissional' && r.alvoId === selectedProForModal.id)}
          distanceKm={selectedProForModal && userLocation ? proDistancesMap.get(selectedProForModal.id) : null}
          onClose={() => setSelectedProForModal(null)}
          onRequestService={(pro) => {
            setTargetProForRequest(pro);
            setIsRequestModalOpen(true);
          }}
          onRateProfessional={(pro) => {
            setSelectedProForModal(null);
            handleOpenReviewModal(pro.id, pro.nome, pro.tituloProfissional || pro.servicos?.[0] || 'Serviço contratado');
          }}
        />
      )}

      {/* Business Profile Modal */}
      {selectedBizForModal && (
        <BusinessProfileModal
          business={selectedBizForModal}
          category={categories.find(c => c.id === selectedBizForModal.categoriaId)}
          reviews={reviews.filter(r => r.alvoTipo === 'empresa' && r.alvoId === selectedBizForModal.id)}
          onClose={() => setSelectedBizForModal(null)}
        />
      )}

      {/* Business Register & Fee Payment Modal (Taxa PIX) */}
      <BusinessRegisterModal
        isOpen={isBusinessRegisterModalOpen}
        onClose={() => setIsBusinessRegisterModalOpen(false)}
        categories={categories}
        cities={cities}
        selectedCity={selectedCity}
        onSuccess={() => {
          refreshAllState();
        }}
      />

      {/* Service Request Creation Modal */}
      <ServiceRequestModal
        isOpen={isRequestModalOpen}
        onClose={() => {
          setIsRequestModalOpen(false);
          setTargetProForRequest(null);
        }}
        categories={categories}
        selectedCity={selectedCity}
        activeUser={activeUser}
        targetProfessional={targetProForRequest}
        initialCategory={requestModalDefaults.category}
        initialService={requestModalDefaults.service}
        initialDescription={requestModalDefaults.description}
        initialUrgency={requestModalDefaults.urgency}
        onSuccess={() => {
          refreshAllState();
          setCurrentTab('pedidos');
        }}
      />

      {/* AI Smart Order Classifier Modal */}
      <SmartOrderClassifierModal
        isOpen={isAIHelperOpen}
        onClose={() => setIsAIHelperOpen(false)}
        initialQuery={aiHelperQuery}
        onProceedToRequest={handleProceedFromAI}
      />

      {/* Customer Review Modal */}
      <ReviewModal
        isOpen={reviewModalData.isOpen}
        onClose={() => setReviewModalData({ ...reviewModalData, isOpen: false })}
        targetId={reviewModalData.targetId}
        targetName={reviewModalData.targetName}
        targetType={reviewModalData.targetType}
        serviceName={reviewModalData.serviceName}
        clientName={activeUser.nome}
        requestId={reviewModalData.requestId}
        onReviewSubmitted={() => {
          refreshAllState();
        }}
      />

      {/* In-App Reset Confirmation Modal */}
      {isResetConfirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
          <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 p-6 space-y-4 animate-in fade-in zoom-in-95 duration-150">
            <h3 className="text-lg font-extrabold text-slate-900">
              Restaurar dados de demonstração?
            </h3>
            <p className="text-sm text-slate-600 leading-relaxed">
              Isso irá restaurar os cadastros, pedidos e avaliações iniciais da plataforma Kairos Serviços neste navegador.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsResetConfirmOpen(false)}
                className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmResetData}
                className="px-4 py-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold shadow-xs cursor-pointer"
              >
                Sim, Restaurar Dados
              </button>
            </div>
          </div>
        </div>
      )}

      {/* User Login Modal (Clients, Professionals & Stores — no Admin button) */}
      <AuthLoginModal
        isOpen={isLoginModalOpen}
        onClose={() => setIsLoginModalOpen(false)}
        onLoginSuccess={handleUserLoginSuccess}
        onOpenRegisterClient={() => setIsRegisterClientModalOpen(true)}
        onOpenRegisterPro={() => setIsRegisterProModalOpen(true)}
        onOpenRegisterBusiness={() => setIsBusinessRegisterModalOpen(true)}
      />

      {/* Non-blocking Toast Feedback */}
      {toastMessage && (
        <div className="fixed bottom-5 right-5 z-50 bg-slate-900 text-white text-xs font-bold px-4 py-3 rounded-2xl shadow-xl border border-slate-700 flex items-center gap-2 animate-in fade-in slide-in-from-bottom-2 duration-150">
          <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}
    </div>
  );
}
