import React, { useState } from 'react';
import { X, LogIn, Mail, Lock, Loader2, Briefcase, User as UserIcon, Store } from 'lucide-react';
import * as api from '../services/api.ts';
import type { User } from '../types.ts';

interface AuthLoginModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: User) => void;
  onOpenRegisterClient: () => void;
  onOpenRegisterPro: () => void;
  onOpenRegisterBusiness: () => void;
}

/**
 * Modal de login exclusivo para Clientes, Profissionais e Lojistas.
 * Totalmente separado do acesso Super Admin (/?admin).
 */
export const AuthLoginModal: React.FC<AuthLoginModalProps> = ({
  isOpen,
  onClose,
  onLoginSuccess,
  onOpenRegisterClient,
  onOpenRegisterPro,
  onOpenRegisterBusiness,
}) => {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setLoading(true);
    try {
      const { user } = await api.AuthApi.login(email.trim(), password);
      setEmail('');
      setPassword('');
      onLoginSuccess(user);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'E-mail ou senha inválidos. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      id="modal-user-login"
      className="fixed inset-0 z-50 bg-slate-950/70 backdrop-blur-xs flex items-center justify-center p-4 animate-in fade-in duration-150"
    >
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-200 overflow-hidden">
        <div className="bg-gradient-to-r from-teal-800 via-teal-700 to-slate-900 text-white p-5 relative">
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar"
            className="absolute top-4 right-4 p-1.5 rounded-full bg-white/10 hover:bg-white/20 text-white transition cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>

          <div className="flex items-center gap-2 text-amber-300 text-xs font-bold mb-1">
            <LogIn className="w-4 h-4" />
            <span>Acesso à Sua Conta</span>
          </div>
          <h2 className="text-xl font-black text-white">Entrar no Kairós Serviços</h2>
          <p className="text-xs text-teal-100 mt-0.5">
            Para Clientes, Profissionais Autônomos e Lojistas cadastrados.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 font-medium">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="login-email" className="block text-xs font-bold text-slate-700 mb-1">
              E-mail cadastrado
            </label>
            <div className="relative">
              <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                id="login-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="seuemail@exemplo.com"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <div>
            <label htmlFor="login-password" className="block text-xs font-bold text-slate-700 mb-1">
              Senha
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-3" />
              <input
                id="login-password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-60 text-white font-bold text-sm shadow-md transition flex items-center justify-center gap-2 cursor-pointer"
          >
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <LogIn className="w-4 h-4" />}
            <span>{loading ? 'Entrando...' : 'Entrar na Minha Conta'}</span>
          </button>

          <div className="pt-4 border-t border-slate-100 space-y-2">
            <p className="text-[11px] text-center text-slate-500 font-semibold">
              Ainda não tem conta? Cadastre-se agora:
            </p>
            <div className="grid grid-cols-3 gap-2">
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRegisterClient();
                }}
                className="py-2 px-2 rounded-xl bg-teal-50 hover:bg-teal-100 border border-teal-200 text-teal-800 text-[11px] font-bold flex flex-col items-center gap-1 cursor-pointer"
              >
                <UserIcon className="w-3.5 h-3.5" />
                <span>Cliente</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRegisterPro();
                }}
                className="py-2 px-2 rounded-xl bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 text-[11px] font-bold flex flex-col items-center gap-1 cursor-pointer"
              >
                <Briefcase className="w-3.5 h-3.5" />
                <span>Profissional</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenRegisterBusiness();
                }}
                className="py-2 px-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-900 text-[11px] font-bold flex flex-col items-center gap-1 cursor-pointer"
              >
                <Store className="w-3.5 h-3.5" />
                <span>Loja</span>
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};
