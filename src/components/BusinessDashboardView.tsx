import React, { useEffect, useState } from 'react';
import {
  Store,
  Eye,
  MessageCircle,
  Navigation,
  Globe,
  Award,
  MapPin,
  Phone,
  CheckCircle2,
  TrendingUp,
  Upload,
  Save,
  Image as ImageIcon,
} from 'lucide-react';
import { Business, ServiceCategory } from '../types.ts';
import { StorageService } from '../services/storage.ts';
import { ListingsApi } from '../services/api.ts';
import { isUuid } from '../services/backendSync.ts';
import { useLojaPrice } from '../hooks/useLojaPrice.ts';

interface BusinessDashboardViewProps {
  business: Business;
  categories: ServiceCategory[];
  onRefresh: () => void;
}

const MAX_NOME = 50;
const MAX_ENDERECO = 120;
const MAX_DESCRICAO = 140;

export const BusinessDashboardView: React.FC<BusinessDashboardViewProps> = ({
  business,
  categories,
  onRefresh,
}) => {
  const [nome, setNome] = useState(business?.nome ?? '');
  const [whatsapp, setWhatsapp] = useState(business?.whatsapp ?? '');
  const [endereco, setEndereco] = useState(business?.endereco ?? '');
  const [descricao, setDescricao] = useState((business?.descricao ?? '').slice(0, MAX_DESCRICAO));
  const [logoPreview, setLogoPreview] = useState(business?.logoUrl || business?.fotos?.[0] || '');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const { brlCurtoMes } = useLojaPrice();

  useEffect(() => {
    if (!business) return;
    setNome(business.nome.slice(0, MAX_NOME));
    setWhatsapp(business.whatsapp || business.telefone || '');
    setEndereco(business.endereco.slice(0, MAX_ENDERECO));
    setDescricao(business.descricao.slice(0, MAX_DESCRICAO));
    setLogoPreview(business.logoUrl || business.fotos?.[0] || '');
    setLogoFile(null);
    setFeedback(null);
  }, [business?.id]);

  if (!business) {
    return (
      <div className="max-w-3xl mx-auto px-4 py-12 text-center">
        <div className="bg-white rounded-3xl border border-slate-200 p-8 shadow-xs">
          <Store className="w-10 h-10 text-amber-500 mx-auto mb-3" />
          <h2 className="text-lg font-bold text-slate-900">Nenhuma loja vinculada</h2>
          <p className="text-sm text-slate-500 mt-1">
            Cadastre sua loja pelo botão "Anuncie Sua Loja ({brlCurtoMes})" para acessar seu painel e editar seu banner.
          </p>
        </div>
      </div>
    );
  }

  const isActive = business.status === 'ATIVO' && business.anuncioAtivo !== false;
  const categoryName = categories.find((c) => c.id === business.categoriaId)?.nome || 'Comércio Local';

  const handleLogoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFeedback({ type: 'err', text: 'A logotipo deve ter no máximo 5 MB.' });
      return;
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
    setFeedback(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const cleanNome = nome.trim().slice(0, MAX_NOME);
    const cleanWhats = whatsapp.replace(/\D/g, '');
    const cleanEndereco = endereco.trim().slice(0, MAX_ENDERECO);
    const cleanDesc = descricao.trim().slice(0, MAX_DESCRICAO);

    if (cleanNome.length < 2) {
      setFeedback({ type: 'err', text: 'Informe o nome da sua empresa (mínimo 2 caracteres).' });
      return;
    }
    if (cleanWhats.length < 10) {
      setFeedback({ type: 'err', text: 'Informe um WhatsApp válido com DDD (ex: 15 99999-8888).' });
      return;
    }
    if (cleanEndereco.length < 4) {
      setFeedback({ type: 'err', text: 'Informe o endereço da loja.' });
      return;
    }

    setSaving(true);
    try {
      let finalLogoUrl = logoPreview;

      if (isUuid(business.id)) {
        await ListingsApi.update(business.id, {
          nome: cleanNome,
          whatsapp: cleanWhats,
          telefone: cleanWhats,
          endereco: cleanEndereco,
          descricao: cleanDesc,
        });

        if (logoFile) {
          const uploaded = await ListingsApi.uploadImage(business.id, logoFile);
          finalLogoUrl = uploaded.imagemUrl;
        }
      }

      StorageService.updateBusinessProfile(business.id, {
        nome: cleanNome,
        whatsapp: cleanWhats,
        telefone: whatsapp.trim(),
        endereco: cleanEndereco,
        descricao: cleanDesc,
        logoUrl: finalLogoUrl,
        fotos: finalLogoUrl ? [finalLogoUrl] : business.fotos,
      });

      setLogoFile(null);
      setFeedback({ type: 'ok', text: 'Banner e dados da loja atualizados com sucesso!' });
      onRefresh();
    } catch (err) {
      setFeedback({
        type: 'err',
        text: err instanceof Error ? err.message : 'Erro ao salvar alterações da loja.',
      });
    } finally {
      setSaving(false);
    }
  };

  const previewWhatsUrl = StorageService.buildWhatsAppUrl(
    whatsapp || business.whatsapp,
    `Olá! Vi o banner da ${nome || business.nome} no Kairos Serviços e gostaria de mais informações.`,
  );
  const previewMapsUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(endereco || business.endereco)}`;

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Top Banner */}
      <div className="bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-2xl border border-amber-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center">
            {logoPreview ? (
              <img src={logoPreview} alt={nome} referrerPolicy="no-referrer" className="w-full h-full object-cover" />
            ) : (
              <Store className="w-6 h-6 text-amber-600" />
            )}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg sm:text-xl font-extrabold text-slate-900">{nome || business.nome}</h1>
              <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200">
                {categoryName}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">{endereco || business.endereco}</p>
          </div>
        </div>

        {/* Assinatura Mensal Cakto Status */}
        <div className="flex items-center gap-3 bg-slate-50 p-3 rounded-2xl border border-slate-200 w-full md:w-auto justify-between">
          <div className="px-2">
            <span className="text-xs font-bold text-slate-700 block">Plano Loja & Comércio · {brlCurtoMes}</span>
            <span className={`text-[11px] font-semibold flex items-center gap-1.5 ${isActive ? 'text-emerald-600' : 'text-rose-600'}`}>
              <Award className="w-3.5 h-3.5" />
              {isActive
                ? 'Divulgação Ativa (aparecendo na vitrine e banner)'
                : 'Bloqueada / Aguardando pagamento mensal na Cakto'}
            </span>
          </div>

          <span
            className={`px-3 py-1.5 rounded-xl font-bold text-xs shrink-0 ${
              isActive ? 'bg-emerald-100 text-emerald-800' : 'bg-rose-100 text-rose-800'
            }`}
          >
            {isActive ? 'Ativo' : 'Bloqueado'}
          </span>
        </div>
      </div>

      {/* Mini-Dashboard Editor + Prévia ao vivo do Banner */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Editor compacto */}
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-white rounded-3xl border border-slate-200/90 p-5 sm:p-6 shadow-xs space-y-4"
        >
          <div>
            <h2 className="text-base font-extrabold text-slate-900">Editar Banner da Minha Loja</h2>
            <p className="text-xs text-slate-500">
              Atualize sua logotipo pequena, nome, WhatsApp, endereço e descrição curta — já atualiza direto no seu banner.
            </p>
          </div>

          {feedback && (
            <div
              className={`rounded-xl px-3.5 py-2.5 text-xs font-semibold flex items-center gap-2 ${
                feedback.type === 'ok'
                  ? 'bg-emerald-50 border border-emerald-200 text-emerald-800'
                  : 'bg-rose-50 border border-rose-200 text-rose-700'
              }`}
            >
              {feedback.type === 'ok' && <CheckCircle2 className="w-4 h-4 shrink-0" />}
              <span>{feedback.text}</span>
            </div>
          )}

          {/* Logo pequena */}
          <div className="flex items-center gap-3.5 p-3 rounded-2xl border border-dashed border-slate-300 bg-slate-50">
            <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 overflow-hidden shrink-0 flex items-center justify-center">
              {logoPreview ? (
                <img src={logoPreview} alt="Logo" className="w-full h-full object-cover" />
              ) : (
                <ImageIcon className="w-5 h-5 text-slate-400" />
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold text-slate-800">Logotipo pequena da loja</p>
              <p className="text-[11px] text-slate-500">JPG, PNG ou WebP até 5 MB</p>
            </div>
            <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer shrink-0">
              <Upload className="w-3.5 h-3.5" />
              <span>Trocar logo</span>
              <input type="file" accept="image/*" onChange={handleLogoChange} className="hidden" />
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-bold text-slate-700">Nome da Empresa *</label>
                <span className="text-[10px] text-slate-400">{nome.length}/{MAX_NOME}</span>
              </div>
              <input
                type="text"
                required
                maxLength={MAX_NOME}
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Pet Shop Amigo Fiel"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-slate-700 mb-1">Telefone / WhatsApp *</label>
              <input
                type="tel"
                required
                maxLength={20}
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                placeholder="(15) 99999-8888"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">Endereço (para rota no mapa) *</label>
              <span className="text-[10px] text-slate-400">{endereco.length}/{MAX_ENDERECO}</span>
            </div>
            <input
              type="text"
              required
              maxLength={MAX_ENDERECO}
              value={endereco}
              onChange={(e) => setEndereco(e.target.value)}
              placeholder="Rua, número, bairro - cidade"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-1">
              <label className="text-xs font-bold text-slate-700">Descrição curta do que sua loja oferece *</label>
              <span className={`text-[10px] font-semibold ${descricao.length >= MAX_DESCRICAO ? 'text-amber-600' : 'text-slate-400'}`}>
                {descricao.length}/{MAX_DESCRICAO}
              </span>
            </div>
            <textarea
              rows={3}
              required
              maxLength={MAX_DESCRICAO}
              value={descricao}
              onChange={(e) => setDescricao(e.target.value)}
              placeholder="Ex: Pet shop completo com banho, tosa, limpeza, corte, rações e produtos para seu pet."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={saving}
            className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold transition cursor-pointer disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Salvando...' : 'Salvar Banner da Loja'}</span>
          </button>
        </form>

        {/* Prévia ao vivo do Banner */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-amber-50/60 border border-amber-200 rounded-3xl p-5 space-y-3">
            <span className="text-xs font-extrabold uppercase tracking-wider text-amber-800 block">
              Prévia do seu Banner para os clientes
            </span>

            <div className="bg-white rounded-2xl border border-amber-300/80 ring-1 ring-amber-400/20 overflow-hidden shadow-sm">
              <div className="p-4 space-y-3">
                <div className="flex items-start gap-3">
                  <div className="w-12 h-12 rounded-xl border border-slate-200 bg-slate-50 overflow-hidden shrink-0 flex items-center justify-center">
                    {logoPreview ? (
                      <img src={logoPreview} alt={nome} className="w-full h-full object-cover" />
                    ) : (
                      <Store className="w-5 h-5 text-amber-600" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5 mb-1">
                      <span className="px-2 py-0.5 rounded-md bg-teal-50 text-teal-800 border border-teal-200 text-[10px] font-bold">
                        {categoryName}
                      </span>
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-slate-500">
                        <MapPin className="w-3 h-3 text-amber-600" />
                        {business.bairro}
                      </span>
                    </div>
                    <h3 className="font-extrabold text-slate-900 text-base leading-tight truncate">
                      {nome || 'Nome da sua loja'}
                    </h3>
                  </div>
                </div>

                <p className="text-xs text-slate-700 leading-relaxed min-h-[42px]">
                  {descricao || 'Sua descrição curta aparecerá aqui (até 140 caracteres).'}
                </p>

                <div className="flex items-center gap-1.5 text-xs font-bold text-slate-800">
                  <Phone className="w-3.5 h-3.5 text-teal-600 shrink-0" />
                  <span>{whatsapp || '(15) 99999-8888'}</span>
                </div>
              </div>

              <div className="p-3 bg-slate-50 border-t border-slate-100 flex items-center gap-2">
                <a
                  href={previewWhatsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex-1 flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold"
                >
                  <MessageCircle className="w-4 h-4 fill-white" />
                  <span>WhatsApp da Loja</span>
                </a>
                <a
                  href={previewMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3 py-2.5 rounded-xl border border-sky-200 bg-sky-50 text-sky-700 text-xs font-bold inline-flex items-center gap-1"
                >
                  <Navigation className="w-3.5 h-3.5" />
                  <span>Mapa</span>
                </a>
              </div>
            </div>
          </div>

          {/* Métricas compactas */}
          <div className="grid grid-cols-2 gap-3">
            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-1">
                <span className="text-[11px] font-bold uppercase">Visualizações</span>
                <Eye className="w-4 h-4 text-teal-600" />
              </div>
              <span className="text-2xl font-black text-slate-900">{business.analytics.visualizacoes}</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-1">
                <span className="text-[11px] font-bold uppercase">WhatsApp</span>
                <MessageCircle className="w-4 h-4 text-emerald-600" />
              </div>
              <span className="text-2xl font-black text-slate-900">{business.analytics.cliquesWhatsapp}</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-1">
                <span className="text-[11px] font-bold uppercase">Mapa</span>
                <Navigation className="w-4 h-4 text-sky-600" />
              </div>
              <span className="text-2xl font-black text-slate-900">{business.analytics.cliquesComoChegar}</span>
            </div>
            <div className="bg-white p-4 rounded-2xl border border-slate-200/90 shadow-xs">
              <div className="flex items-center justify-between text-slate-500 mb-1">
                <span className="text-[11px] font-bold uppercase">Redes</span>
                <Globe className="w-4 h-4 text-purple-600" />
              </div>
              <span className="text-2xl font-black text-slate-900">{business.analytics.cliquesSiteOuInsta}</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs text-slate-400">
        <TrendingUp className="w-4 h-4 text-teal-600" />
        <span>Métricas de visibilidade atualizadas automaticamente.</span>
      </div>
    </div>
  );
};
