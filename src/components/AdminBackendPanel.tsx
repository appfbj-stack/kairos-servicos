/**
 * Painel Admin Backend — consome a API real do Kairós Serviços.
 *
 * Abas:
 *   - Dashboard: métricas gerais
 *   - Listings: aprovar/bloquear pendentes
 *   - PIX: confirmar pagamentos pendentes
 *   - Settings: editar valores de monetização
 *   - Logs: audit log
 */

import { useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard, Star, Store, Banknote, Settings, ScrollText, RefreshCw, Check, X, Loader2,
  AlertTriangle, Users, Search, Megaphone, Plus, Pencil, Upload,
} from 'lucide-react';
import * as api from '../services/api';
import { AdminApi, ReviewsApi, type ApiReview, type AutoBlockConfig } from '../services/api';
import type { City, ServiceCategory } from '../types.ts';

type Tab = 'dashboard' | 'users' | 'listings' | 'reviews' | 'pix' | 'lojas' | 'settings' | 'logs';

interface DashboardData {
  usersTotal: number;
  listingsAtivos: number;
  listingsPendentes: number;
  requestsAbertos: number;
  requestsConcluidos: number;
  pixPendentes: number;
}

interface ListingRow {
  id: string;
  nome: string;
  tipo: 'profissional' | 'empresa';
  whatsapp: string;
  cidadeId: string;
  status: 'pendente' | 'ativo' | 'bloqueado';
  criadoEm: string;
}

interface PixRow {
  id: string;
  txid: string;
  tipo: string;
  valor: string;
  status: string;
  criadoEm: string;
  descricao: string;
}

interface AuditRow {
  id: string;
  tipo: string;
  acao: string;
  usuarioNome?: string;
  criadoEm: string;
  detalhes?: unknown;
}

export function AdminBackendPanel() {
  const [tab, setTab] = useState<Tab>('dashboard');
  const [authState, setAuthState] = useState<'checking' | 'unauthenticated' | 'authenticated'>('checking');
  const [adminEmail, setAdminEmail] = useState('');
  const [adminPassword, setAdminPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [loggingIn, setLoggingIn] = useState(false);

  useEffect(() => {
    void api.AuthApi.me()
      .then(({ user }) => {
        setAuthState(user.role === 'admin' ? 'authenticated' : 'unauthenticated');
      })
      .catch(() => setAuthState('unauthenticated'));
  }, []);

  const handleAdminLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoggingIn(true);
    try {
      const { user } = await api.AuthApi.login(adminEmail.trim(), adminPassword);
      if (user.role !== 'admin') {
        setLoginError('Esta conta não tem permissão de administrador.');
        return;
      }
      setAuthState('authenticated');
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'Email ou senha inválidos.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleLogout = async () => {
    await api.AuthApi.logout().catch(() => undefined);
    setAuthState('unauthenticated');
  };

  if (authState === 'checking') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center text-slate-600">
        <Loader2 className="w-5 h-5 animate-spin mr-2" /> Verificando sessão administrativa...
      </div>
    );
  }

  if (authState === 'unauthenticated') {
    return (
      <div className="min-h-screen bg-slate-50 flex items-center justify-center p-4">
        <form onSubmit={handleAdminLogin} className="w-full max-w-md bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
          <div className="flex items-center gap-2 text-slate-900">
            <LayoutDashboard className="w-5 h-5 text-teal-600" />
            <h1 className="text-lg font-bold">Acesso Administrativo · Kairós Serviços</h1>
          </div>
          <p className="text-xs text-slate-500">Entre com sua conta de administrador para aprovar anúncios, confirmar PIX e gerenciar configurações.</p>
          {loginError && (
            <div className="rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">{loginError}</div>
          )}
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">E-mail</label>
            <input
              type="email"
              required
              value={adminEmail}
              onChange={(e) => setAdminEmail(e.target.value)}
              placeholder="admin@kairostecnologia.cloud"
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Senha</label>
            <input
              type="password"
              required
              value={adminPassword}
              onChange={(e) => setAdminPassword(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={loggingIn}
            className="w-full rounded-lg bg-teal-600 text-white py-2.5 text-sm font-semibold hover:bg-teal-700 disabled:opacity-50"
          >
            {loggingIn ? 'Entrando...' : 'Entrar no Painel Admin'}
          </button>
        </form>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-50">
      {/* Header */}
      <div className="bg-slate-900 text-white px-6 py-4">
        <div className="max-w-7xl mx-auto flex items-center gap-3">
          <LayoutDashboard className="w-6 h-6 text-teal-400" />
          <h1 className="text-xl font-bold">Painel Admin · Kairós Serviços</h1>
          <span className="ml-auto text-xs text-teal-300">backend conectado</span>
          <button
            type="button"
            onClick={() => void handleLogout()}
            className="text-xs px-3 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-slate-200"
          >
            Sair
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="bg-white border-b border-slate-200 px-6">
        <div className="max-w-7xl mx-auto flex gap-1 overflow-x-auto">
          <TabButton active={tab==='dashboard'} onClick={()=>setTab('dashboard')} icon={LayoutDashboard} label="Dashboard" />
          <TabButton active={tab==='users'} onClick={()=>setTab('users')} icon={Users} label="Usuários" />
          <TabButton active={tab==='listings'} onClick={()=>setTab('listings')} icon={Store} label="Anúncios" />
          <TabButton active={tab==='reviews'} onClick={()=>setTab('reviews')} icon={Star} label="Avaliações & Queixas" />
          <TabButton active={tab==='pix'} onClick={()=>setTab('pix')} icon={Banknote} label="PIX" />
          <TabButton active={tab==='lojas'} onClick={()=>setTab('lojas')} icon={Megaphone} label="Lojas & Propaganda" />
          <TabButton active={tab==='settings'} onClick={()=>setTab('settings')} icon={Settings} label="Configurações" />
          <TabButton active={tab==='logs'} onClick={()=>setTab('logs')} icon={ScrollText} label="Logs" />
        </div>
      </div>

      {/* Content */}
      <div className="max-w-7xl mx-auto px-6 py-6">
        {tab === 'dashboard' && <DashboardTab onNavigate={setTab} />}
        {tab === 'users' && <UsersTab />}
        {tab === 'listings' && <ListingsTab />}
        {tab === 'reviews' && <ReviewsTab />}
        {tab === 'pix' && <PixTab />}
        {tab === 'lojas' && <LojasTab />}
        {tab === 'settings' && <SettingsTab />}
        {tab === 'logs' && <LogsTab />}
      </div>
    </div>
  );
}

// ============================================================
// UI helpers
// ============================================================

function TabButton({ active, onClick, icon: Icon, label }: { active: boolean; onClick: () => void; icon: typeof LayoutDashboard; label: string }) {
  return (
    <button
      onClick={onClick}
      className={`flex items-center gap-2 px-4 py-3 text-sm font-medium border-b-2 transition-colors whitespace-nowrap ${
        active
          ? 'border-teal-500 text-teal-700'
          : 'border-transparent text-slate-600 hover:text-slate-900 hover:bg-slate-50'
      }`}
    >
      <Icon className="w-4 h-4" />
      {label}
    </button>
  );
}

function Card({ title, value, icon: Icon, color, onClick }: { title: string; value: string | number; icon: typeof LayoutDashboard; color: string; onClick?: () => void }) {
  const Tag = onClick ? 'button' : 'div';
  return (
    <Tag
      type={onClick ? 'button' : undefined}
      onClick={onClick}
      className={`w-full text-left bg-white rounded-xl border border-slate-200 p-5 shadow-sm transition ${
        onClick ? 'hover:border-teal-400 hover:shadow-md cursor-pointer' : ''
      }`}
    >
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-slate-600">{title}</p>
          <p className="text-3xl font-bold text-slate-900 mt-1">{value}</p>
          {onClick && <p className="text-[11px] text-teal-600 font-semibold mt-1">Ver lista →</p>}
        </div>
        <div className={`p-3 rounded-lg ${color}`}>
          <Icon className="w-5 h-5" />
        </div>
      </div>
    </Tag>
  );
}

function EmptyState({ msg }: { msg: string }) {
  return (
    <div className="bg-white rounded-xl border border-slate-200 p-12 text-center">
      <p className="text-slate-500">{msg}</p>
    </div>
  );
}

function ErrorBox({ msg }: { msg: string }) {
  return (
    <div className="bg-red-50 border border-red-200 rounded-xl p-4 flex items-start gap-3">
      <AlertTriangle className="w-5 h-5 text-red-600 flex-shrink-0 mt-0.5" />
      <div className="flex-1">
        <p className="text-sm font-medium text-red-900">Erro</p>
        <p className="text-sm text-red-700 mt-1">{msg}</p>
      </div>
    </div>
  );
}

function StatusBadge({ status }: { status: string }) {
  const colors: Record<string, string> = {
    pendente: 'bg-amber-100 text-amber-700',
    ativo: 'bg-emerald-100 text-emerald-700',
    bloqueado: 'bg-red-100 text-red-700',
    concluido: 'bg-emerald-100 text-emerald-700',
    pago: 'bg-emerald-100 text-emerald-700',
    expirado: 'bg-slate-100 text-slate-700',
    cancelado: 'bg-slate-100 text-slate-700',
  };
  return (
    <span className={`inline-flex px-2 py-0.5 rounded-full text-xs font-medium ${colors[status] ?? 'bg-slate-100 text-slate-700'}`}>
      {status}
    </span>
  );
}

// ============================================================
// Tab: Dashboard
// ============================================================

function DashboardTab({ onNavigate }: { onNavigate: (tab: Tab) => void }) {
  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.AdminApi.dashboard();
      setData(res.dashboard as unknown as DashboardData);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-teal-600" /></div>;
  if (error) return <ErrorBox msg={error} />;
  if (!data) return null;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-slate-900">Visão Geral</h2>
        <button onClick={load} className="text-sm text-teal-600 hover:text-teal-700 flex items-center gap-1 cursor-pointer">
          <RefreshCw className="w-4 h-4" /> Atualizar
        </button>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        <Card title="Usuários totais" value={data.usersTotal} icon={Users} color="bg-teal-100 text-teal-700" onClick={() => onNavigate('users')} />
        <Card title="Anúncios ativos" value={data.listingsAtivos} icon={Store} color="bg-emerald-100 text-emerald-700" onClick={() => onNavigate('listings')} />
        <Card title="Pendentes aprovação" value={data.listingsPendentes} icon={AlertTriangle} color="bg-amber-100 text-amber-700" onClick={() => onNavigate('listings')} />
        <Card title="Pedidos abertos" value={data.requestsAbertos} icon={ScrollText} color="bg-blue-100 text-blue-700" />
        <Card title="Pedidos concluídos" value={data.requestsConcluidos} icon={Check} color="bg-emerald-100 text-emerald-700" />
        <Card title="PIX aguardando" value={data.pixPendentes} icon={Banknote} color="bg-purple-100 text-purple-700" onClick={() => onNavigate('pix')} />
      </div>
    </div>
  );
}

// ============================================================
// Tab: Users (listar, filtrar, ativar/bloquear)
// ============================================================

function UsersTab() {
  const [users, setUsers] = useState<api.AdminUserRow[]>([]);
  const [roleFilter, setRoleFilter] = useState<string>('');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.AdminApi.users(roleFilter || undefined);
      setUsers(res.users ?? []);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, [roleFilter]);

  useEffect(() => { void load(); }, [load]);

  const toggleStatus = async (u: api.AdminUserRow) => {
    setBusyId(u.id);
    try {
      await api.AdminApi.setUserStatus(u.id, !u.ativo);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setBusyId(null);
    }
  };

  const filtered = users.filter((u) => {
    if (!search.trim()) return true;
    const q = search.toLowerCase();
    return (
      u.nome.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q) ||
      (u.telefone || '').toLowerCase().includes(q)
    );
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Usuários Cadastrados ({filtered.length})</h2>
          <p className="text-xs text-slate-500">Clientes, profissionais, lojistas e administradores no banco de dados</p>
        </div>
        <button onClick={() => void load()} className="text-sm text-teal-600 hover:text-teal-700 flex items-center gap-1 cursor-pointer self-start">
          <RefreshCw className="w-4 h-4" /> Atualizar
        </button>
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por nome, e-mail ou telefone..."
            className="w-full pl-9 pr-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
          />
        </div>
        <select
          value={roleFilter}
          onChange={(e) => setRoleFilter(e.target.value)}
          className="px-3 py-2 rounded-lg border border-slate-300 bg-white text-sm"
        >
          <option value="">Todos os perfis</option>
          <option value="cliente">Clientes</option>
          <option value="profissional">Profissionais</option>
          <option value="empresa">Lojas / Empresas</option>
          <option value="admin">Administradores</option>
        </select>
      </div>

      {loading && <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-teal-600" /></div>}
      {error && <ErrorBox msg={error} />}
      {!loading && !error && filtered.length === 0 && <EmptyState msg="Nenhum usuário encontrado com esse filtro." />}

      {!loading && !error && filtered.length > 0 && (
        <div className="bg-white rounded-xl border border-slate-200 overflow-x-auto shadow-sm">
          <table className="w-full text-left text-sm">
            <thead className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500">
              <tr>
                <th className="px-4 py-3">Nome / E-mail</th>
                <th className="px-4 py-3">WhatsApp</th>
                <th className="px-4 py-3">Perfil</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Ação</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((u) => (
                <tr key={u.id} className="hover:bg-slate-50/70">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-900">{u.nome}</div>
                    <div className="text-xs text-slate-500">{u.email}</div>
                  </td>
                  <td className="px-4 py-3 text-xs text-slate-700">{u.telefone || '—'}</td>
                  <td className="px-4 py-3">
                    <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-semibold bg-slate-100 text-slate-700 capitalize">
                      {u.role}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={u.ativo ? 'ativo' : 'bloqueado'} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    {u.role !== 'admin' ? (
                      <button
                        type="button"
                        disabled={busyId === u.id}
                        onClick={() => void toggleStatus(u)}
                        className={`px-3 py-1 rounded-lg text-xs font-semibold transition cursor-pointer ${
                          u.ativo
                            ? 'bg-red-50 text-red-700 hover:bg-red-100 border border-red-200'
                            : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100 border border-emerald-200'
                        }`}
                      >
                        {busyId === u.id ? '...' : u.ativo ? 'Bloquear' : 'Ativar'}
                      </button>
                    ) : (
                      <span className="text-xs text-slate-400">Super Admin</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}

// ============================================================
// Tab: Listings (aprovar/bloquear)
// ============================================================

function ListingsTab() {
  const [listings, setListings] = useState<ListingRow[]>([]);
  const [statusFilter, setStatusFilter] = useState<string>('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.AdminApi.listings(statusFilter || undefined);
      setListings(res.listings as unknown as ListingRow[]);
    } catch (e) { setError(String(e)); }
    finally { setLoading(false); }
  }, [statusFilter]);

  useEffect(() => { load(); }, [load]);

  const handleAction = async (id: string, status: 'ativo' | 'bloqueado', motivo?: string) => {
    try {
      if (status === 'ativo') await api.AdminApi.approveListing(id, motivo);
      else await api.AdminApi.blockListing(id, motivo ?? 'Bloqueado pelo admin');
      await load();
    } catch (e) {
      alert('Erro: ' + String(e));
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold text-slate-900">Anúncios ({listings.length})</h2>
          <p className="text-xs text-slate-500">Profissionais e lojas cadastrados — aprove, ative ou bloqueie com 1 clique</p>
        </div>
        <div className="flex items-center gap-2">
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-medium"
          >
            <option value="">Todos os status</option>
            <option value="ativo">Ativos</option>
            <option value="pendente">Pendentes</option>
            <option value="bloqueado">Bloqueados</option>
          </select>
          <button onClick={load} className="text-sm text-teal-600 hover:text-teal-700 flex items-center gap-1 cursor-pointer">
            <RefreshCw className="w-4 h-4" /> Atualizar
          </button>
        </div>
      </div>

      {loading && <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-teal-600" /></div>}
      {error && <ErrorBox msg={error} />}
      {!loading && !error && listings.length === 0 && <EmptyState msg="Nenhum anúncio encontrado neste filtro." />}

      {!loading && !error && listings.length > 0 && (
        <div className="space-y-3">
          {listings.map((l) => (
            <div key={l.id} className="bg-white rounded-xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center gap-4">
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-medium text-slate-900">{l.nome}</p>
                  <StatusBadge status={l.tipo} />
                  <StatusBadge status={l.status} />
                </div>
              <p className="text-sm text-slate-600 mt-1">📱 {l.whatsapp}</p>
              <p className="text-xs text-slate-400 mt-1">Cadastrado em {new Date(l.criadoEm).toLocaleString('pt-BR')}</p>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => handleAction(l.id, 'ativo')}
                className="px-3 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 flex items-center gap-1"
              >
                <Check className="w-4 h-4" /> Aprovar
              </button>
              <button
                onClick={() => {
                  const motivo = prompt('Motivo do bloqueio?');
                  if (motivo !== null) handleAction(l.id, 'bloqueado', motivo);
                }}
                className="px-3 py-2 bg-red-600 text-white rounded-lg text-sm font-medium hover:bg-red-700 flex items-center gap-1"
              >
                <X className="w-4 h-4" /> Bloquear
              </button>
            </div>
          </div>
        ))}
        </div>
      )}
    </div>
  );
}

// ============================================================
// Tab: PIX (confirmar pagamentos)
// ============================================================

function PixTab() {
  const [txs, setTxs] = useState<PixRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await api.AdminApi.pendingPix();
      setTxs(res.transactions as unknown as PixRow[]);
    } catch (e) { setError(String(e)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const confirm = async (id: string) => {
    if (!confirm('Confirmar que o pagamento deste PIX foi recebido? Isso vai liberar os créditos/anuncio.')) return;
    try {
      await api.AdminApi.confirmPix(id);
      await load();
    } catch (e) {
      alert('Erro: ' + String(e));
    }
  };

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-teal-600" /></div>;
  if (error) return <ErrorBox msg={error} />;
  if (txs.length === 0) return <EmptyState msg="Nenhum PIX aguardando confirmação 🎉" />;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-slate-900">PIX pendentes ({txs.length})</h2>
        <button onClick={load} className="text-sm text-teal-600 hover:text-teal-700 flex items-center gap-1">
          <RefreshCw className="w-4 h-4" /> Atualizar
        </button>
      </div>
      <div className="space-y-3">
        {txs.map((t) => (
          <div key={t.id} className="bg-white rounded-xl border border-slate-200 p-4">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <div className="flex items-center gap-2 mb-1">
                  <Banknote className="w-4 h-4 text-purple-600" />
                  <p className="font-bold text-2xl text-slate-900">R$ {Number(t.valor).toFixed(2)}</p>
                  <StatusBadge status={t.status} />
                </div>
                <p className="text-sm text-slate-900 font-medium">{t.descricao}</p>
                <p className="text-xs text-slate-500 mt-1">txid: <code className="text-xs bg-slate-100 px-1 rounded">{t.tipo}</code> · {new Date(t.criadoEm).toLocaleString('pt-BR')}</p>
              </div>
              <button
                onClick={() => confirm(t.id)}
                className="px-4 py-2 bg-emerald-600 text-white rounded-lg text-sm font-medium hover:bg-emerald-700 flex items-center gap-1 whitespace-nowrap"
              >
                <Check className="w-4 h-4" /> Confirmar pagamento
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// Tab: Settings (editor de monetização)
// ============================================================

interface SettingField {
  key: string;
  label: string;
  type: 'boolean' | 'number' | 'text';
  help?: string;
}

const SETTING_FIELDS: SettingField[] = [
  { key: 'monetization_enabled', label: 'Ativar cobrança', type: 'boolean', help: 'Liga/desliga toda a monetização (false = MVP grátis)' },
  { key: 'lojista_price_monthly', label: 'Mensalidade lojista (R$)', type: 'number' },
  { key: 'lojista_free_months', label: 'Meses grátis iniciais do lojista', type: 'number' },
  { key: 'profissional_free_credits', label: 'Créditos grátis ao profissional', type: 'number' },
  { key: 'profissional_free_credits_validity_days', label: 'Validade dos créditos grátis (dias)', type: 'number' },
  { key: 'credit_pack_qty', label: 'Créditos por pacote', type: 'number' },
  { key: 'credit_pack_price', label: 'Preço do pacote (R$)', type: 'number' },
  { key: 'credit_pack_validity_days', label: 'Validade créditos comprados (dias)', type: 'number' },
  { key: 'pix_key', label: 'Chave PIX', type: 'text', help: 'CPF, CNPJ, email ou telefone' },
  { key: 'pix_key_type', label: 'Tipo da chave PIX', type: 'text' },
  { key: 'promo_text', label: 'Texto do banner de promoção', type: 'text' },
  { key: 'promo_active', label: 'Banner de promoção ativo', type: 'boolean' },
];

function SettingsTab() {
  const [settings, setSettings] = useState<Record<string, unknown>>({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);

  // Como ainda não há /api/admin/settings (preciso adicionar uma rota),
  // vou usar SettingsApi.public pra leitura + AdminApi-style fetch direto
  // Workaround: vou buscar via api usando admin endpoint

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      // Get all settings via admin endpoint
      const res = await fetch('/api/admin/settings', { credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setSettings(data.settings);
    } catch (e) { setError(String(e)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  const update = (key: string, value: unknown) => {
    setSettings((s) => ({ ...s, [key]: value }));
    setSaved(false);
  };

  const save = async () => {
    setSaving(true); setSaved(false);
    try {
      // Salva cada chave via PATCH
      for (const [key, value] of Object.entries(settings)) {
        const res = await fetch('/api/admin/settings', {
          method: 'PATCH',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ key, value }),
        });
        if (!res.ok) {
          const txt = await res.text();
          throw new Error(`${key}: ${txt}`);
        }
      }
      setSaved(true);
      await load();
    } catch (e) {
      setError(String(e));
    } finally {
      setSaving(false);
    }
  };

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-teal-600" /></div>;
  if (error) return <ErrorBox msg={error} />;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-slate-900">Configurações</h2>
        <div className="flex items-center gap-2">
          {saved && <span className="text-sm text-emerald-600">✓ Salvo</span>}
          <button onClick={save} disabled={saving} className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm font-medium hover:bg-teal-700 disabled:opacity-50 flex items-center gap-1">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
            Salvar tudo
          </button>
        </div>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
        {SETTING_FIELDS.map((f) => (
          <div key={f.key} className="p-4 grid grid-cols-1 md:grid-cols-3 gap-3 items-center">
            <div>
              <label className="text-sm font-medium text-slate-900">{f.label}</label>
              {f.help && <p className="text-xs text-slate-500 mt-1">{f.help}</p>}
            </div>
            <div className="md:col-span-2">
              {f.type === 'boolean' ? (
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={!!settings[f.key]}
                    onChange={(e) => update(f.key, e.target.checked)}
                    className="w-5 h-5 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-sm text-slate-700">{settings[f.key] ? 'Ativado' : 'Desativado'}</span>
                </label>
              ) : f.type === 'number' ? (
                <input
                  type="number"
                  step="any"
                  value={Number(settings[f.key] ?? 0)}
                  onChange={(e) => update(f.key, Number(e.target.value))}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
              ) : (
                <input
                  type="text"
                  value={String(settings[f.key] ?? '')}
                  onChange={(e) => update(f.key, e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />
              )}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// ============================================================
// Tab: Lojas & Propaganda
// ============================================================

interface LojaForm {
  nome: string;
  categoryId: string;
  cityId: string;
  bairro: string;
  whatsapp: string;
  telefone: string;
  email: string;
  endereco: string;
  descricao: string;
  site: string;
  instagram: string;
  servicos: string;
  status: 'pendente' | 'ativo' | 'bloqueado';
  propaganda: boolean;
  meses: string;
}

const LOJA_FORM_VAZIO: LojaForm = {
  nome: '',
  categoryId: '',
  cityId: '',
  bairro: '',
  whatsapp: '',
  telefone: '',
  email: '',
  endereco: '',
  descricao: '',
  site: '',
  instagram: '',
  servicos: '',
  status: 'ativo',
  propaganda: true,
  meses: '0',
};

function LojasTab() {
  const [lojas, setLojas] = useState<api.AdminLojaRow[]>([]);
  const [cities, setCities] = useState<City[]>([]);
  const [categories, setCategories] = useState<ServiceCategory[]>([]);
  const [price, setPrice] = useState(50);
  const [precoSalvo, setPrecoSalvo] = useState(false);
  const [salvandoPreco, setSalvandoPreco] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [modal, setModal] = useState(false);
  const [editando, setEditando] = useState<api.AdminLojaRow | null>(null);
  const [form, setForm] = useState<LojaForm>(LOJA_FORM_VAZIO);
  const [logo, setLogo] = useState<File | null>(null);
  const [salvando, setSalvando] = useState(false);
  const [formErro, setFormErro] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [lojasRes, citiesRes, catsRes, settingsRes] = await Promise.all([
        api.AdminLojasApi.list(),
        api.CitiesApi.list(),
        api.CategoriesApi.list(),
        api.AdminSettingsApi.all(),
      ]);
      setLojas(lojasRes.lojas ?? []);
      setCities(citiesRes.cities ?? []);
      setCategories(catsRes.categories ?? []);
      const raw = Number(settingsRes.settings?.lojista_price_monthly?.value);
      if (Number.isFinite(raw) && raw > 0) setPrice(raw);
    } catch (e) {
      setError(String(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const salvarPreco = async () => {
    setSalvandoPreco(true);
    try {
      await api.AdminSettingsApi.update('lojista_price_monthly', price);
      setPrecoSalvo(true);
      window.setTimeout(() => setPrecoSalvo(false), 2500);
    } catch (e) {
      setError(String(e));
    } finally {
      setSalvandoPreco(false);
    }
  };

  const resolverBairro = async (cityId: string, nome: string): Promise<string | undefined> => {
    if (!cityId) return undefined;
    try {
      const res = await api.CitiesApi.neighborhoods(cityId);
      const alvo = nome.trim().toLowerCase();
      return (res.neighborhoods ?? []).find((n) => n.nome.trim().toLowerCase() === alvo)?.id;
    } catch {
      return undefined;
    }
  };

  const abrirNova = () => {
    setEditando(null);
    setForm({
      ...LOJA_FORM_VAZIO,
      categoryId: categories[0]?.id ?? '',
      cityId: cities[0]?.id ?? '',
    });
    setLogo(null);
    setFormErro(null);
    setModal(true);
  };

  const abrirEdicao = (loja: api.AdminLojaRow) => {
    setEditando(loja);
    setForm({
      nome: loja.nome,
      categoryId: loja.categoryId,
      cityId: loja.cityId,
      bairro: '',
      whatsapp: loja.whatsapp,
      telefone: loja.telefone ?? '',
      email: loja.emailPublico ?? loja.email ?? '',
      endereco: loja.endereco ?? '',
      descricao: loja.descricao ?? '',
      site: loja.site ?? '',
      instagram: loja.instagram ?? '',
      servicos: (loja.servicos ?? []).join(', '),
      status: loja.status,
      propaganda: loja.anuncioAtivo,
      meses: '0',
    });
    setLogo(null);
    setFormErro(null);
    setModal(true);
  };

  const salvar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSalvando(true);
    setFormErro(null);
    try {
      const payload: api.AdminLojaInput = {
        nome: form.nome.trim(),
        categoryId: form.categoryId,
        cityId: form.cityId,
        whatsapp: form.whatsapp.trim(),
        servicos: form.servicos.split(',').map((s) => s.trim()).filter(Boolean),
        status: form.status,
      };

      if (form.bairro.trim()) {
        const bairroId = await resolverBairro(form.cityId, form.bairro);
        if (bairroId) payload.neighborhoodId = bairroId;
      }
      if (form.telefone.trim()) payload.telefone = form.telefone.trim();
      if (form.email.trim()) payload.email = form.email.trim();
      if (form.endereco.trim()) payload.endereco = form.endereco.trim();
      if (form.descricao.trim()) payload.descricao = form.descricao.trim();
      if (form.site.trim()) payload.site = form.site.trim();
      if (form.instagram.trim()) payload.instagram = form.instagram.trim();

      let id = editando?.id;
      if (editando) {
        await api.AdminLojasApi.update(editando.id, payload);
      } else {
        const res = await api.AdminLojasApi.create(payload);
        id = res.loja.id;
      }

      if (id) {
        const meses = Number(form.meses) > 0 ? Number(form.meses) : undefined;
        await api.AdminLojasApi.setAnuncio(id, form.propaganda, meses);
        if (logo) await api.ListingsApi.uploadImage(id, logo);
      }

      setModal(false);
      await load();
    } catch (e) {
      setFormErro(e instanceof Error ? e.message : String(e));
    } finally {
      setSalvando(false);
    }
  };

  const alternarPropaganda = async (loja: api.AdminLojaRow) => {
    try {
      await api.AdminLojasApi.setAnuncio(loja.id, !loja.anuncioAtivo, undefined);
      await load();
    } catch (e) {
      setError(String(e));
    }
  };

  const nomeCidade = (id: string) => cities.find((c) => c.id === id)?.nome ?? '—';
  const nomeCategoria = (id: string) => categories.find((c) => c.id === id)?.nome ?? '—';

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-teal-600" /></div>;
  if (error) return <ErrorBox msg={error} />;

  return (
    <div className="space-y-6">
      {/* Preço da propaganda */}
      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-lg font-semibold text-slate-900 flex items-center gap-2">
              <Banknote className="w-5 h-5 text-teal-600" /> Valor da propaganda
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Mensalidade cobrada das lojas que divulgam na plataforma. Aparece no plano
              &quot;Loja &amp; Comércio Local&quot; e no PIX de mensalidade.
            </p>
          </div>
          <div className="flex items-end gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Valor (R$)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={price}
                onChange={(e) => setPrice(Number(e.target.value))}
                className="w-32 px-3 py-2 border border-slate-300 rounded-lg text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              />
            </div>
            <button
              onClick={salvarPreco}
              disabled={salvandoPreco}
              className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm font-medium hover:bg-teal-700 disabled:opacity-50 flex items-center gap-1"
            >
              {salvandoPreco ? <Loader2 className="w-4 h-4 animate-spin" /> : <Check className="w-4 h-4" />}
              Salvar
            </button>
          </div>
        </div>
        {precoSalvo && <p className="text-xs text-emerald-600 mt-2">✓ Valor da propaganda atualizado</p>}
      </div>

      {/* Lista de lojas */}
      <div>
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-semibold text-slate-900">
            Lojas ({lojas.length}) — {lojas.filter((l) => l.anuncioAtivo).length} em propaganda
          </h2>
          <div className="flex items-center gap-3">
            <button onClick={load} className="text-sm text-teal-600 hover:text-teal-700 flex items-center gap-1">
              <RefreshCw className="w-4 h-4" /> Atualizar
            </button>
            <button
              onClick={abrirNova}
              className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm font-medium hover:bg-teal-700 flex items-center gap-1"
            >
              <Plus className="w-4 h-4" /> Nova loja
            </button>
          </div>
        </div>

        {lojas.length === 0 ? (
          <EmptyState msg="Nenhuma loja cadastrada ainda. Clique em “Nova loja” para colocar uma loja na propaganda." />
        ) : (
          <div className="space-y-3">
            {lojas.map((loja) => (
              <div key={loja.id} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
                <div className="flex items-start gap-4">
                  {loja.imagemUrl ? (
                    <img src={loja.imagemUrl} alt={loja.nome} className="w-14 h-14 rounded-lg object-cover border border-slate-200" />
                  ) : (
                    <div className="w-14 h-14 rounded-lg bg-slate-100 flex items-center justify-center text-slate-400">
                      <Store className="w-6 h-6" />
                    </div>
                  )}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <p className="font-semibold text-slate-900">{loja.nome}</p>
                      <StatusBadge status={loja.status} />
                      {loja.anuncioAtivo && (
                        <span className="inline-flex px-2 py-0.5 rounded-full text-xs font-medium bg-amber-100 text-amber-700">
                          Em propaganda
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {nomeCategoria(loja.categoryId)} · {nomeCidade(loja.cityId)}
                      {loja.endereco ? ` · ${loja.endereco}` : ''}
                    </p>
                    <p className="text-xs text-slate-500 mt-0.5">
                      WhatsApp: {loja.whatsapp} · {loja.email}
                    </p>
                    <p className="text-xs text-slate-400 mt-0.5">
                      {loja.visualizacoes} visualizações · {loja.cliquesWhatsapp} cliques no WhatsApp
                      {loja.anuncioExpiraEm ? ` · propaganda até ${new Date(loja.anuncioExpiraEm).toLocaleDateString('pt-BR')}` : loja.anuncioAtivo ? ' · sem vencimento' : ''}
                    </p>
                  </div>
                  <div className="flex flex-col items-end gap-2">
                    <label className="inline-flex items-center gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={loja.anuncioAtivo}
                        onChange={() => alternarPropaganda(loja)}
                        className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                      />
                      <span className="text-xs text-slate-600">Propaganda</span>
                    </label>
                    <button
                      onClick={() => abrirEdicao(loja)}
                      className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                    >
                      <Pencil className="w-3 h-3" /> Editar
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Modal cadastro / edição */}
      {modal && (
        <div className="fixed inset-0 bg-slate-900/50 flex items-start justify-center p-4 overflow-y-auto z-50">
          <form onSubmit={salvar} className="bg-white rounded-2xl border border-slate-200 w-full max-w-2xl my-8 shadow-lg">
            <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between">
              <h3 className="text-base font-bold text-slate-900">
                {editando ? `Editar loja — ${editando.nome}` : 'Nova loja para propaganda'}
              </h3>
              <button type="button" onClick={() => setModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 grid grid-cols-1 md:grid-cols-2 gap-4">
              {formErro && (
                <div className="md:col-span-2 rounded-lg bg-red-50 border border-red-200 px-3 py-2 text-xs text-red-700">
                  {formErro}
                </div>
              )}

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Nome da loja *</label>
                <input
                  required
                  value={form.nome}
                  onChange={(e) => setForm({ ...form, nome: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="Ex.: Sorocaba Materiais de Construção"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Categoria *</label>
                <select
                  required
                  value={form.categoryId}
                  onChange={(e) => setForm({ ...form, categoryId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {categories.map((c) => (
                    <option key={c.id} value={c.id}>{c.nome}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Cidade *</label>
                <select
                  required
                  value={form.cityId}
                  onChange={(e) => setForm({ ...form, cityId: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  {cities.map((c) => (
                    <option key={c.id} value={c.id}>{c.nome} / {c.estado}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Bairro</label>
                <input
                  value={form.bairro}
                  onChange={(e) => setForm({ ...form, bairro: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="Ex.: Centro"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">WhatsApp *</label>
                <input
                  required
                  value={form.whatsapp}
                  onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="5515999999999"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Telefone</label>
                <input
                  value={form.telefone}
                  onChange={(e) => setForm({ ...form, telefone: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">E-mail</label>
                <input
                  type="email"
                  value={form.email}
                  onChange={(e) => setForm({ ...form, email: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Endereço</label>
                <input
                  value={form.endereco}
                  onChange={(e) => setForm({ ...form, endereco: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="Rua, número, bairro"
                />
              </div>

              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">Descrição</label>
                <textarea
                  value={form.descricao}
                  onChange={(e) => setForm({ ...form, descricao: e.target.value })}
                  rows={3}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="O que a loja oferece, horário de funcionamento..."
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Serviços / produtos</label>
                <input
                  value={form.servicos}
                  onChange={(e) => setForm({ ...form, servicos: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="separados por vírgula"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Instagram</label>
                <input
                  value={form.instagram}
                  onChange={(e) => setForm({ ...form, instagram: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="@loja"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Site</label>
                <input
                  value={form.site}
                  onChange={(e) => setForm({ ...form, site: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  placeholder="https://loja.com.br"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={form.status}
                  onChange={(e) => setForm({ ...form, status: e.target.value as LojaForm['status'] })}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                >
                  <option value="ativo">Ativo</option>
                  <option value="pendente">Pendente</option>
                  <option value="bloqueado">Bloqueado</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Logotipo</label>
                <input
                  type="file"
                  accept="image/*"
                  onChange={(e) => setLogo(e.target.files?.[0] ?? null)}
                  className="w-full text-xs text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-medium"
                />
                <p className="text-[11px] text-slate-400 mt-1">jpg, png ou webp até 5MB</p>
              </div>

              <div className="md:col-span-2 rounded-lg bg-amber-50 border border-amber-200 p-3 space-y-2">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.propaganda}
                    onChange={(e) => setForm({ ...form, propaganda: e.target.checked })}
                    className="w-4 h-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500"
                  />
                  <span className="text-sm font-medium text-amber-900">Divulgar esta loja na propaganda</span>
                </label>
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Duração da propaganda (meses) — 0 = sem vencimento
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="24"
                    value={form.meses}
                    onChange={(e) => setForm({ ...form, meses: e.target.value })}
                    className="w-28 px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-200 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setModal(false)}
                className="px-4 py-2 text-sm font-medium border border-slate-300 rounded-lg text-slate-700 hover:bg-slate-50"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={salvando}
                className="px-4 py-2 bg-teal-600 text-white rounded-lg text-sm font-medium hover:bg-teal-700 disabled:opacity-50 flex items-center gap-1"
              >
                {salvando ? <Loader2 className="w-4 h-4 animate-spin" /> : <Upload className="w-4 h-4" />}
                {editando ? 'Salvar loja' : 'Cadastrar loja'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}

// ============================================================
// Tab: Logs
// ============================================================

function LogsTab() {
  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true); setError(null);
    try {
      const res = await fetch('/api/admin/audit-logs?limit=100', { credentials: 'include' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setLogs(data.logs);
    } catch (e) { setError(String(e)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="flex justify-center py-12"><Loader2 className="w-8 h-8 animate-spin text-teal-600" /></div>;
  if (error) return <ErrorBox msg={error} />;
  if (logs.length === 0) return <EmptyState msg="Nenhuma ação registrada ainda." />;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h2 className="text-lg font-semibold text-slate-900">Audit log (últimos {logs.length})</h2>
        <button onClick={load} className="text-sm text-teal-600 hover:text-teal-700 flex items-center gap-1">
          <RefreshCw className="w-4 h-4" /> Atualizar
        </button>
      </div>
      <div className="bg-white rounded-xl border border-slate-200 divide-y divide-slate-100">
        {logs.map((l) => (
          <div key={l.id} className="p-4 flex items-start gap-3">
            <StatusBadge status={l.tipo} />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-medium text-slate-900">{l.acao}</p>
              {l.usuarioNome && <p className="text-xs text-slate-500 mt-0.5">por {l.usuarioNome}</p>}
            </div>
            <p className="text-xs text-slate-400 whitespace-nowrap">{new Date(l.criadoEm).toLocaleString('pt-BR')}</p>
          </div>
        ))}
      </div>
    </div>
  );
}


// ============================================================
// Tab: Avaliações & Queixas (com bloqueio automático opcional — desligado por padrão)
// ============================================================
function ReviewsTab() {
  const [items, setItems] = useState<ApiReview[]>([]);
  const [config, setConfig] = useState<AutoBlockConfig>({ ativo: false, notaMinima: 3.5, minimoAvaliacoes: 3 });
  const [filter, setFilter] = useState<'all' | 'queixas' | 'boas'>('all');
  const [loading, setLoading] = useState(true);
  const [savingConfig, setSavingConfig] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      const res = await ReviewsApi.adminAll();
      setItems(res.reviews);
      setConfig(res.configBloqueioAutomatico);
    } catch (e) {
      console.error('Erro ao carregar avaliações:', e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { void load(); }, []);

  const toggleAutoBlock = async () => {
    setSavingConfig(true);
    try {
      const res = await ReviewsApi.adminSetConfig({
        ativo: !config.ativo,
        notaMinima: config.notaMinima,
        minimoAvaliacoes: config.minimoAvaliacoes,
      });
      setConfig(res.configBloqueioAutomatico);
    } finally {
      setSavingConfig(false);
    }
  };

  const handleBlockListing = async (listingId: string, block: boolean) => {
    if (block) {
      await AdminApi.blockListing(listingId, 'Bloqueado pela moderação devido a avaliações negativas/queixas');
    } else {
      await AdminApi.approveListing(listingId, 'Reativado pela moderação');
    }
    await load();
  };

  const handleModerate = async (reviewId: string, status: 'publicada' | 'queixa_analisada' | 'oculta') => {
    await ReviewsApi.adminModerate(reviewId, status);
    await load();
  };

  const filtered = items.filter((r) => {
    if (filter === 'queixas') return Boolean(r.ehQueixa || r.nota <= 2);
    if (filter === 'boas') return r.nota >= 4;
    return true;
  });

  const queixasCount = items.filter((r) => r.ehQueixa || r.nota <= 2).length;

  return (
    <div className="space-y-4">
      {/* Banner de controle de bloqueio automático */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h3 className="font-bold text-slate-900 text-sm">Controle de Qualidade & Bloqueio Automático</h3>
            <span className={`px-2 py-0.5 rounded-full text-[11px] font-bold ${config.ativo ? 'bg-rose-100 text-rose-700' : 'bg-slate-100 text-slate-600'}`}>
              {config.ativo ? 'ATIVO' : 'DESLIGADO (Modo Observação)'}
            </span>
          </div>
          <p className="text-xs text-slate-500 mt-1">
            {config.ativo
              ? `Bloqueando automaticamente profissionais com média abaixo de ${config.notaMinima.toFixed(1)} ★ após ${config.minimoAvaliacoes} avaliações.`
              : `No momento nenhum profissional é bloqueado automaticamente. Todas as notas (1 a 5 ★) ficam visíveis ao público e você pode ativar o bloqueio automático quando quiser.`}
          </p>
        </div>
        <button
          type="button"
          disabled={savingConfig}
          onClick={toggleAutoBlock}
          className={`px-4 py-2 rounded-xl text-xs font-bold shrink-0 cursor-pointer transition ${
            config.ativo
              ? 'bg-slate-900 text-white hover:bg-slate-800'
              : 'bg-emerald-600 text-white hover:bg-emerald-700'
          }`}
        >
          {savingConfig ? 'Salvando...' : config.ativo ? 'Desativar Bloqueio Automático' : 'Ativar Bloqueio Automático'}
        </button>
      </div>

      {/* Filtros */}
      <div className="flex flex-wrap items-center gap-2">
        <button
          onClick={() => setFilter('all')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${filter === 'all' ? 'bg-slate-900 text-white' : 'bg-white border border-slate-200 text-slate-700'}`}
        >
          Todas ({items.length})
        </button>
        <button
          onClick={() => setFilter('queixas')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer flex items-center gap-1 ${filter === 'queixas' ? 'bg-rose-600 text-white' : 'bg-white border border-rose-200 text-rose-700'}`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          Queixas / Notas 1–2★ ({queixasCount})
        </button>
        <button
          onClick={() => setFilter('boas')}
          className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer ${filter === 'boas' ? 'bg-emerald-600 text-white' : 'bg-white border border-emerald-200 text-emerald-700'}`}
        >
          Boas 4–5★ ({items.filter((r) => r.nota >= 4).length})
        </button>
      </div>

      {loading ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Carregando avaliações...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-500">
          Nenhuma avaliação encontrada neste filtro ainda.
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((rev) => (
            <div
              key={rev.id}
              className={`bg-white rounded-2xl border p-4 space-y-2 ${
                rev.ehQueixa || rev.nota <= 2 ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-bold text-sm text-slate-900">{rev.alvoNome || rev.alvoId}</span>
                  <span className="ml-2 text-xs text-slate-500">
                    Média atual: <b>★ {(rev.listingNotaMedia ?? 0).toFixed(1)}</b> ({rev.listingTotalAvaliacoes ?? 0} aval.)
                  </span>
                  {rev.listingStatus === 'bloqueado' && (
                    <span className="ml-2 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 text-[10px] font-bold">BLOQUEADO</span>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-bold ${rev.nota <= 2 ? 'bg-rose-100 text-rose-700' : 'bg-amber-50 text-amber-700'}`}>
                    ★ {rev.nota}/5
                  </span>
                  <span className="text-[11px] text-slate-400">
                    {new Date(rev.criadoEm).toLocaleDateString('pt-BR')}
                  </span>
                </div>
              </div>

              <div className="text-xs text-slate-600 flex flex-wrap gap-3">
                <span>Cliente: <b>{rev.clienteNome}</b></span>
                <span>Serviço: <b>{rev.servicoRealizado || '—'}</b></span>
                <span>💰 Valor: <b>{rev.notaValor ?? rev.nota}/5</b></span>
                <span>🛠️ Qualidade: <b>{rev.notaQualidade ?? rev.nota}/5</b></span>
                <span>⏰ Pontualidade: <b>{rev.notaPontualidade ?? rev.nota}/5</b></span>
              </div>

              <p className="text-xs text-slate-800 bg-slate-50 rounded-xl p-2.5 border border-slate-100">
                "{rev.comentario}"
              </p>

              <div className="flex flex-wrap items-center gap-2 pt-1">
                {rev.listingStatus !== 'bloqueado' ? (
                  <button
                    onClick={() => handleBlockListing(rev.alvoId, true)}
                    className="px-3 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Bloquear Profissional
                  </button>
                ) : (
                  <button
                    onClick={() => handleBlockListing(rev.alvoId, false)}
                    className="px-3 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                  >
                    Reativar Profissional
                  </button>
                )}
                {rev.statusModeracao !== 'queixa_analisada' && (rev.ehQueixa || rev.nota <= 2) && (
                  <button
                    onClick={() => handleModerate(rev.id, 'queixa_analisada')}
                    className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold cursor-pointer"
                  >
                    Marcar Queixa Analisada
                  </button>
                )}
                {rev.statusModeracao !== 'oculta' ? (
                  <button
                    onClick={() => handleModerate(rev.id, 'oculta')}
                    className="px-3 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 text-xs font-semibold cursor-pointer"
                  >
                    Ocultar Avaliação
                  </button>
                ) : (
                  <button
                    onClick={() => handleModerate(rev.id, 'publicada')}
                    className="px-3 py-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 text-xs font-semibold cursor-pointer"
                  >
                    Restaurar Avaliação
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
