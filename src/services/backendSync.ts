/**
 * Ponte de integração entre o frontend (React/StorageService) e a API real PostgreSQL.
 *
 * - Carrega cidades, bairros, categorias, anúncios (profissionais/empresas) e sessão real no boot.
 * - Persiste novos cadastros (cliente, profissional, empresa), pedidos de serviço e cliques no PostgreSQL.
 * - Mantém compatibilidade com fallback offline/local caso a API esteja inacessível em dev local.
 */

import * as api from './api.ts';
import type {
  Business,
  City,
  Listing,
  Professional,
  ServiceCategory,
  ServiceRequest,
  User,
} from '../types.ts';

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | undefined | null): value is string {
  return Boolean(value && UUID_REGEX.test(value));
}

function mapStatus(status: Listing['status']): 'ATIVO' | 'PENDENTE' | 'BLOQUEADO' {
  if (status === 'ativo') return 'ATIVO';
  if (status === 'bloqueado') return 'BLOQUEADO';
  return 'PENDENTE';
}

export function mapListingToProfessional(l: Listing, city?: City): Professional {
  const cityNeighborhoods = city?.bairros ?? [];
  const resolvedBairro = l.bairroTexto?.trim() || l.neighborhoodNome?.trim() || (cityNeighborhoods[0] || '');
  const atendeToda = l.atendeTodaCidade !== false;
  return {
    id: l.id,
    usuarioId: l.userId,
    nome: l.nome,
    tituloProfissional: l.servicos[0] || 'Profissional Autônomo',
    fotoUrl:
      l.imagemUrl ||
      'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?w=400&h=400&fit=crop',
    categoriaId: l.categoryId,
    servicos: l.servicos ?? [],
    descricao: l.descricao || 'Atendimento rápido e orçamento direto pelo WhatsApp.',
    cidadeId: l.cityId,
    cidadeNome: l.cityNome || city?.nome || undefined,
    bairrosAtendidos: atendeToda && cityNeighborhoods.length > 0 ? cityNeighborhoods : (resolvedBairro ? [resolvedBairro] : ['Centro']),
    bairroBase: resolvedBairro || 'Centro',
    atendeTodaCidade: atendeToda,
    atendeCidadesVizinhas: Boolean(l.atendeCidadesVizinhas),
    latitude: l.latitude != null ? Number(l.latitude) : undefined,
    longitude: l.longitude != null ? Number(l.longitude) : undefined,
    whatsapp: l.whatsapp,
    telefone: l.telefone || l.whatsapp,
    horarioAtendimento: 'Seg a Sáb · 08:00 às 18:00',
    disponivelAgora: l.status === 'ativo',
    verificado: l.status === 'ativo',
    status: mapStatus(l.status),
    notaMedia: Number(l.totalAvaliacoes ?? 0) > 0 ? Number(l.notaMedia ?? 0) : 0,
    totalAvaliacoes: Number(l.totalAvaliacoes ?? 0),
    portfolio: [],
    plano: {
      tipo: (l.planoAtual as Professional['plano']['tipo']) || 'gratuito_6_meses',
      nome: 'Plano Gratuito 6 Meses',
      dataInicio: l.criadoEm,
      dataTermino: l.creditosExpiraEm || undefined,
      status: (l.planoStatus as Professional['plano']['status']) || 'ativo',
      limiteOrcamentosPorMes: 10,
      origemCadastro: 'organico',
    },
    oportunidadesDisponiveis: l.creditos ?? 0,
    pedidosDesbloqueadosIds: [],
    criadoEm: l.criadoEm,
  };
}

export function mapListingToBusiness(l: Listing, city?: City): Business {
  const resolvedBairro = l.bairroTexto?.trim() || l.neighborhoodNome?.trim() || 'Centro';
  const resolvedCityName = l.cityNome || city?.nome || 'Sorocaba';
  return {
    id: l.id,
    usuarioId: l.userId,
    nome: l.nome,
    logoUrl:
      l.imagemUrl ||
      'https://images.unsplash.com/photo-1556740758-90de374c12ad?w=400&h=400&fit=crop',
    fotos: l.imagemUrl ? [l.imagemUrl] : [],
    descricao: l.descricao || 'Comércio local parceiro do Kairós Serviços.',
    categoriaId: l.categoryId,
    cidadeId: l.cityId,
    cidadeNome: resolvedCityName,
    bairro: resolvedBairro,
    endereco: l.endereco || `${resolvedCityName} / SP`,
    telefone: l.telefone || l.whatsapp,
    whatsapp: l.whatsapp,
    horarioAtendimento: 'Seg a Sáb · 08:00 às 18:00',
    site: l.site || undefined,
    instagram: l.instagram || undefined,
    servicosOuProdutos: l.servicos ?? [],
    patrocinada: Boolean(l.anuncioAtivo),
    anuncioAtivo: Boolean(l.anuncioAtivo),
    dataFimAnuncio: l.anuncioExpiraEm || undefined,
    status: mapStatus(l.status),
    notaMedia: Number(l.totalAvaliacoes ?? 0) > 0 ? Number(l.notaMedia ?? 0) : 0,
    totalAvaliacoes: Number(l.totalAvaliacoes ?? 0),
    analytics: {
      visualizacoes: l.visualizacoes ?? 0,
      cliquesWhatsapp: l.cliquesWhatsapp ?? 0,
      cliquesComoChegar: 0,
      cliquesSiteOuInsta: 0,
    },
    criadoEm: l.criadoEm,
  };
}

export interface BackendBootstrapData {
  connected: boolean;
  cities: City[];
  categories: ServiceCategory[];
  professionals: Professional[];
  businesses: Business[];
  user: User | null;
  requests: ServiceRequest[];
}

export async function bootstrapFromBackend(): Promise<BackendBootstrapData | null> {
  try {
    const [citiesRes, categoriesRes, listingsRes] = await Promise.all([
      api.CitiesApi.list(),
      api.CategoriesApi.list(),
      api.ListingsApi.search({ limit: 100 }),
    ]);

    const rawCities = citiesRes.cities ?? [];
    const cities: City[] = await Promise.all(
      rawCities.map(async (c) => {
        if (!c.cidadePrincipal) {
          return {
            ...c,
            bairros: c.bairros ?? [],
          };
        }
        try {
          const nb = await api.CitiesApi.neighborhoods(c.id);
          const bairros = nb.neighborhoods.map((n) => n.nome);
          const bairrosPrincipais = nb.neighborhoods.filter((n) => n.principal).map((n) => n.nome);
          return {
            ...c,
            bairros,
            bairrosPrincipais,
          };
        } catch {
          return {
            ...c,
            bairros: c.bairros ?? [],
          };
        }
      }),
    );

    const categories: ServiceCategory[] = (categoriesRes.categories ?? []).map((cat) => ({
      ...cat,
      servicosPadrao: cat.servicosPadrao ?? [],
      servicosExemplos: cat.servicosPadrao ?? [],
    }));

    const listings = listingsRes.listings ?? [];
    const cityById = new Map(cities.map((c) => [c.id, c]));

    const professionals: Professional[] = listings
      .filter((l) => l.tipo === 'profissional')
      .map((l) => mapListingToProfessional(l, cityById.get(l.cityId)));

    const businesses: Business[] = listings
      .filter((l) => l.tipo === 'empresa')
      .map((l) => mapListingToBusiness(l, cityById.get(l.cityId)));

    let user: User | null = null;
    let requests: ServiceRequest[] = [];
    try {
      const me = await api.AuthApi.me();
      user = me.user;
      const reqRes =
        me.user.role === 'profissional' || me.user.role === 'empresa'
          ? await api.RequestsApi.available().catch(() => ({ requests: [] }))
          : await api.RequestsApi.mine().catch(() => ({ requests: [] }));
      requests = reqRes.requests ?? [];
    } catch {
      user = null;
    }

    return {
      connected: true,
      cities,
      categories,
      professionals,
      businesses,
      user,
      requests,
    };
  } catch (err) {
    console.warn('[backendSync] API indisponível, mantendo fallback local:', err);
    return null;
  }
}

function buildFallbackEmail(whatsapp: string, prefix: string): string {
  const digits = whatsapp.replace(/\D/g, '') || String(Date.now());
  return `${prefix}.${digits}.${Date.now().toString(36)}@kairos.local`;
}

function buildGeneratedPassword(): string {
  const random =
    typeof crypto !== 'undefined' && crypto.randomUUID
      ? crypto.randomUUID().replace(/-/g, '')
      : `${Date.now()}${Math.random().toString(36).slice(2)}`;
  return `Ks!${random.slice(0, 14)}`;
}

export async function syncProfessionalRegistrationToBackend(input: {
  nome: string;
  email?: string;
  password?: string;
  whatsapp: string;
  telefone?: string;
  categoriaId: string;
  cidadeId: string;
  bairroTexto?: string;
  atendeTodaCidade?: boolean;
  atendeCidadesVizinhas?: boolean;
  descricao?: string;
  servicos: string[];
}): Promise<{ userId: string; listingId: string } | null> {
  if (!isUuid(input.categoriaId) || !isUuid(input.cidadeId)) {
    return null;
  }
  const cleanWhats = input.whatsapp.replace(/\D/g, '');
  const email = input.email?.trim() || buildFallbackEmail(cleanWhats, 'pro');
  const password = input.password?.trim() || buildGeneratedPassword();

  const { user } = await api.AuthApi.register({
    nome: input.nome.trim(),
    email,
    password,
    telefone: cleanWhats,
    role: 'profissional',
    cityId: input.cidadeId,
    bairroTexto: input.bairroTexto?.trim() || undefined,
  });

  const { listing } = await api.ListingsApi.create({
    tipo: 'profissional',
    categoryId: input.categoriaId,
    nome: input.nome.trim(),
    descricao: input.descricao?.trim() || undefined,
    whatsapp: cleanWhats,
    telefone: (input.telefone || cleanWhats).replace(/\D/g, ''),
    cityId: input.cidadeId,
    bairroTexto: input.bairroTexto?.trim() || undefined,
    atendeTodaCidade: input.atendeTodaCidade ?? true,
    atendeCidadesVizinhas: input.atendeCidadesVizinhas ?? false,
    servicos: input.servicos,
  });

  return { userId: user.id, listingId: listing.id };
}

export async function syncBusinessRegistrationToBackend(input: {
  nome: string;
  email?: string;
  password?: string;
  whatsapp: string;
  telefone?: string;
  categoriaId: string;
  cidadeId: string;
  bairroTexto?: string;
  endereco?: string;
  descricao?: string;
  site?: string;
  instagram?: string;
  servicos: string[];
}): Promise<{ userId: string; listingId: string } | null> {
  if (!isUuid(input.categoriaId) || !isUuid(input.cidadeId)) {
    return null;
  }
  const cleanWhats = input.whatsapp.replace(/\D/g, '');
  const email = input.email?.trim() || buildFallbackEmail(cleanWhats, 'emp');
  const password = input.password?.trim() || buildGeneratedPassword();

  const { user } = await api.AuthApi.register({
    nome: input.nome.trim(),
    email,
    password,
    telefone: cleanWhats,
    role: 'empresa',
    cityId: input.cidadeId,
    bairroTexto: input.bairroTexto?.trim() || undefined,
  });

  const { listing } = await api.ListingsApi.create({
    tipo: 'empresa',
    categoryId: input.categoriaId,
    nome: input.nome.trim(),
    descricao: input.descricao?.trim() || undefined,
    whatsapp: cleanWhats,
    telefone: (input.telefone || cleanWhats).replace(/\D/g, ''),
    cityId: input.cidadeId,
    bairroTexto: input.bairroTexto?.trim() || undefined,
    endereco: input.endereco?.trim() || undefined,
    site: input.site?.trim() || undefined,
    instagram: input.instagram?.trim() || undefined,
    servicos: input.servicos,
  });

  return { userId: user.id, listingId: listing.id };
}

export async function syncClientRegistrationToBackend(input: {
  nome: string;
  email?: string;
  password?: string;
  whatsapp: string;
  cidadeId: string;
  bairroTexto?: string;
}): Promise<{ userId: string } | null> {
  const cleanWhats = input.whatsapp.replace(/\D/g, '');
  const email = input.email?.trim() || buildFallbackEmail(cleanWhats, 'cli');
  const password = input.password?.trim() || buildGeneratedPassword();

  const { user } = await api.AuthApi.register({
    nome: input.nome.trim(),
    email,
    password,
    telefone: cleanWhats,
    role: 'cliente',
    cityId: isUuid(input.cidadeId) ? input.cidadeId : undefined,
    bairroTexto: input.bairroTexto?.trim() || undefined,
  });

  return { userId: user.id };
}

export async function syncServiceRequestToBackend(input: {
  categoryId: string;
  servico: string;
  descricao: string;
  cityId: string;
  clienteWhatsapp: string;
  clienteNome: string;
  urgencia?: 'baixa' | 'normal' | 'alta' | 'urgente';
}): Promise<ServiceRequest | null> {
  if (!isUuid(input.categoryId) || !isUuid(input.cityId)) {
    return null;
  }
  const cleanWhats = input.clienteWhatsapp.replace(/\D/g, '');
  try {
    await api.AuthApi.me();
  } catch {
    await api.AuthApi.register({
      nome: input.clienteNome.trim() || 'Cliente',
      email: buildFallbackEmail(cleanWhats, 'cli'),
      password: buildGeneratedPassword(),
      telefone: cleanWhats,
      role: 'cliente',
      cityId: input.cityId,
    });
  }

  const { request } = await api.RequestsApi.create({
    categoryId: input.categoryId,
    servico: input.servico,
    descricao: input.descricao,
    cityId: input.cityId,
    urgencia: input.urgencia ?? 'normal',
    clienteWhatsapp: cleanWhats,
    clienteNome: input.clienteNome,
  });

  return request;
}

export function trackListingClickInBackend(id: string, tipo: 'whatsapp' | 'telefone'): void {
  if (!isUuid(id)) return;
  void api.ListingsApi.click(id, tipo).catch(() => undefined);
}
