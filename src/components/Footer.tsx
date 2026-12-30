import React from 'react';
import { MapPin, ShieldCheck, Heart, Sparkles, Hourglass, MessageCircle } from 'lucide-react';
import { City } from '../types.ts';
import { useLojaPrice } from '../hooks/useLojaPrice.ts';
import { usePlanCatalog } from '../hooks/usePlanCatalog.ts';

interface FooterProps {
  selectedCity: City | null;
  onSelectCategory: (slug: string) => void;
  onOpenNewRequest: () => void;
  onOpenRegisterPro?: () => void;
  onOpenRegisterClient?: () => void;
  onOpenLandingPage?: (audience?: 'profissional' | 'cliente') => void;
}

export const Footer: React.FC<FooterProps> = ({
  selectedCity,
  onSelectCategory,
  onOpenNewRequest,
  onOpenRegisterPro,
  onOpenRegisterClient,
  onOpenLandingPage
}) => {
  const { brlMes } = useLojaPrice();
  const { freeCredits, precos } = usePlanCatalog();

  return (
    <footer className="bg-slate-900 text-slate-400 text-xs border-t border-slate-800 pt-12 pb-8 px-4 sm:px-6 lg:px-8">
      <div className="max-w-7xl mx-auto grid grid-cols-1 md:grid-cols-4 gap-8 mb-8">
        {/* Brand Col */}
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-tr from-teal-800 to-teal-600 flex items-center justify-center text-amber-300 shadow-sm">
              <Hourglass className="w-4 h-4 text-amber-300" />
            </div>
            <span className="text-white font-extrabold text-base tracking-tight">
              Kairos<span className="text-teal-400">Serviços</span>
            </span>
          </div>
          <p className="text-slate-400 leading-relaxed">
            Kairos Serviços — Marketplace & Comércio Local conectando moradores de Sorocaba e região (Votorantim, Itu, Salto, Tatuí, Itapetininga, São Roque e demais cidades) aos melhores profissionais e lojas locais.
          </p>
          <div className="flex items-center gap-1 text-teal-400 font-semibold">
            <MapPin className="w-3.5 h-3.5" />
            <span>Sorocaba e Região Metropolitana (16 cidades)</span>
          </div>
          <a
            href="https://wa.me/5515991522240?text=Ol%C3%A1!%20Preciso%20de%20atendimento%20no%20Kair%C3%B3s%20Servi%C3%A7os."
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600/20 border border-emerald-500/40 px-3 py-1.5 text-emerald-300 font-semibold hover:bg-emerald-600/30 transition"
          >
            <MessageCircle className="w-3.5 h-3.5" />
            <span>Suporte WhatsApp: (15) 99152-2240</span>
          </a>
        </div>

        {/* Categories SEO */}
        <div>
          <h4 className="text-white font-bold text-xs uppercase tracking-wider mb-3">
            Serviços Populares na Região
          </h4>
          <ul className="space-y-1.5 text-slate-400">
            <li>
              <button onClick={() => onSelectCategory('cat-eletrica')} className="hover:text-white transition">
                Eletricistas em Sorocaba e região
              </button>
            </li>
            <li>
              <button onClick={() => onSelectCategory('cat-limpeza')} className="hover:text-white transition">
                Diaristas e Faxineiras
              </button>
            </li>
            <li>
              <button onClick={() => onSelectCategory('cat-hidraulica')} className="hover:text-white transition">
                Encanadores e Desentupidoras
              </button>
            </li>
            <li>
              <button onClick={() => onSelectCategory('cat-climatizacao')} className="hover:text-white transition">
                Instalação de Ar-Condicionado
              </button>
            </li>
            <li>
              <button onClick={() => onSelectCategory('cat-manutencao')} className="hover:text-white transition">
                Marido de Aluguel e Montador
              </button>
            </li>
          </ul>
        </div>

        {/* Cities */}
        <div>
          <h4 className="text-white font-bold text-xs uppercase tracking-wider mb-3">
            Cidades Atendidas na Região
          </h4>
          <div className="flex flex-wrap gap-1.5 text-[11px]">
            {['Sorocaba', 'Votorantim', 'Itu', 'Salto', 'Tatuí', 'Itapetininga', 'São Roque', 'Boituva', 'Porto Feliz', 'Mairinque', 'Alumínio', 'Piedade', 'Iperó', 'Araçoiaba da Serra', 'Capela do Alto', 'Salto de Pirapora'].map((cidade, idx) => (
              <span key={idx} className="bg-slate-800 text-slate-300 px-2 py-0.5 rounded-md">
                {cidade}
              </span>
            ))}
          </div>
        </div>

        {/* Security and Trust */}
        <div className="space-y-3">
          <h4 className="text-white font-bold text-xs uppercase tracking-wider mb-3">
            Segurança & Transparência
          </h4>
          <div className="p-3 bg-slate-800/60 rounded-xl border border-slate-700/60 space-y-1.5">
            <div className="flex items-center gap-1.5 text-slate-200 font-bold">
              <ShieldCheck className="w-4 h-4 text-teal-400" />
              <span>Privacidade do Cliente</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-normal">
              Nunca divulgamos números ou endereços de clientes em páginas públicas. Todo contato ocorre após solicitação ou proposta.
            </p>
            <a
              href="/?lp=profissionais#termos-privacidade"
              className="inline-flex items-center gap-1 text-[11px] font-bold text-teal-300 hover:text-teal-200 transition-colors"
            >
              <span>Ver Termos de Uso e Privacidade</span>
            </a>
          </div>
          <p className="text-[11px] text-amber-300/90">
            ★ Profissionais: {freeCredits} créditos grátis + planos mensais ({precos.basico_20} / {precos.profissional_50} / {precos.premium_80}) · Lojas: {brlMes}.
          </p>
          <div className="space-y-2 pt-1">
            {onOpenRegisterClient && (
              <button
                id="btn-footer-register-client"
                onClick={onOpenRegisterClient}
                className="w-full py-2 px-3 rounded-xl bg-teal-600/20 hover:bg-teal-600/30 border border-teal-500/40 text-teal-300 text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Cadastrar-se como Cliente (Pedir Serviços)</span>
              </button>
            )}

            {onOpenRegisterPro && (
              <button
                id="btn-footer-register-pro"
                onClick={onOpenRegisterPro}
                className="w-full py-2 px-3 rounded-xl bg-amber-400/10 hover:bg-amber-400/20 border border-amber-400/30 text-amber-300 text-xs font-bold transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Cadastrar-se Grátis como Profissional (5 Créditos de Teste)</span>
              </button>
            )}

            {onOpenLandingPage && (
              <button
                id="btn-footer-landing-capture"
                onClick={() => onOpenLandingPage('profissional')}
                className="w-full py-2 px-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 text-xs font-semibold transition cursor-pointer flex items-center justify-center gap-1.5"
              >
                <span>Abrir Página de Captação (Link Divulgação)</span>
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto pt-6 border-t border-slate-800 flex flex-col sm:flex-row items-center justify-between gap-3 text-[11px] text-slate-500">
        <div>
          © {new Date().getFullYear()} Kairos Serviços - Marketplace & Comércio Local. Conectando você aos melhores negócios e profissionais.
        </div>
        <div className="flex items-center gap-1 text-slate-400">
          <span>Feito com dedicação para Sorocaba e Região Metropolitana</span>
        </div>
      </div>
    </footer>
  );
};
