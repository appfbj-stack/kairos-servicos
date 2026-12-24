import React, { useEffect, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronLeft,
  ExternalLink,
  Image as ImageIcon,
  MapPin,
  Phone,
  ShieldCheck,
  Store,
  Upload,
  X,
} from 'lucide-react';
import { Business, City, ServiceCategory } from '../types.ts';
import { ListingsApi, PlansApi, type PlanCatalogItem } from '../services/api.ts';
import { syncBusinessRegistrationToBackend } from '../services/backendSync.ts';
import { StorageService } from '../services/storage.ts';
import { LgpdConsentCheckbox } from './LgpdConsentCheckbox.tsx';
import { NeighborhoodCombobox } from './NeighborhoodCombobox.tsx';
import { getCityNeighborhoods } from '../data/sorocabaNeighborhoods.ts';
import { trackPixel } from '../utils/pixel.ts';

interface BusinessRegisterModalProps {
  isOpen: boolean;
  onClose: () => void;
  categories: ServiceCategory[];
  cities: City[];
  selectedCity: City;
  onSuccess: (newBusiness: Business) => void;
}

const DEFAULT_STORE_PLAN: PlanCatalogItem = {
  slug: 'loja_mensal_30',
  name: 'Plano Loja & Comércio Local',
  tagline: 'Divulgue sua loja com logotipo, telefone, WhatsApp e mapa',
  description:
    'Apareça na vitrine e no carrossel de propaganda do Kairós Serviços para clientes do seu bairro e cidade ligarem ou traçarem rota até a sua loja.',
  priceMonthly: 50,
  creditsPerMonth: 0,
  popular: true,
  badge: 'Comércio Local',
  bannerUrl: '/plans/plan-loja.jpg',
  features: [
    'Logotipo, nome, endereço e telefone/WhatsApp em destaque',
    'Botões diretos: Ligar, WhatsApp e Como Chegar (Google Maps)',
    'Ativação automática após pagamento na Cakto',
    'Sem fidelidade — bloqueio automático se não renovar',
  ],
  checkoutUrl: null,
  caktoConfigured: false,
};

export const BusinessRegisterModal: React.FC<BusinessRegisterModalProps> = ({
  isOpen,
  onClose,
  categories,
  cities,
  selectedCity,
  onSuccess,
}) => {
  const activeCities = cities.filter((c) => c.ativo);
  const [step, setStep] = useState<'form' | 'checkout' | 'done'>('form');
  const [storePlan, setStorePlan] = useState<PlanCatalogItem>(DEFAULT_STORE_PLAN);
  const precoLoja = `R$ ${storePlan.priceMonthly.toFixed(2).replace('.', ',')}`;
  const precoLojaCurto = `R$ ${storePlan.priceMonthly}`;

  // Form states
  const [nome, setNome] = useState('');
  const [email, setEmail] = useState('');
  const [categoriaId, setCategoriaId] = useState(categories[0]?.id || '');
  const [cidadeId, setCidadeId] = useState(selectedCity.id);
  const formCity = activeCities.find((c) => c.id === cidadeId) || selectedCity;
  const cityNeighborhoods = getCityNeighborhoods(formCity);
  const [bairro, setBairro] = useState(cityNeighborhoods[0] || '');
  const [endereco, setEndereco] = useState('');
  const [whatsapp, setWhatsapp] = useState('');
  const [telefone, setTelefone] = useState('');
  const [horarioAtendimento, setHorarioAtendimento] = useState('Seg a Sex: 08h às 18h | Sáb: 08h às 13h');
  const [descricao, setDescricao] = useState('');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [logoPreview, setLogoPreview] = useState<string>('');
  const [lgpdAccepted, setLgpdAccepted] = useState(false);
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [checkoutNotice, setCheckoutNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setStep('form');
    setNome('');
    setEmail('');
    setCategoriaId(categories[0]?.id || '');
    setCidadeId(selectedCity.id);
    setBairro(getCityNeighborhoods(selectedCity)[0] || '');
    setEndereco('');
    setWhatsapp('');
    setTelefone('');
    setHorarioAtendimento('Seg a Sex: 08h às 18h | Sáb: 08h às 13h');
    setDescricao('');
    setLogoFile(null);
    setLogoPreview('');
    setFormError('');
    setSubmitting(false);
    setCheckoutNotice(null);

    void PlansApi.list()
      .then((res) => {
        if (res.businessPlan) setStorePlan(res.businessPlan);
      })
      .catch(() => setStorePlan(DEFAULT_STORE_PLAN));
  }, [isOpen, categories, selectedCity]);

  if (!isOpen) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      setFormError('A logotipo deve ter no máximo 5 MB.');
      return;
    }
    setLogoFile(file);
    setLogoPreview(URL.createObjectURL(file));
    setFormError('');
  };

  const handleNextStep = (e: React.FormEvent) => {
    e.preventDefault();
    setFormError('');
    if (!nome.trim() || nome.trim().length < 2) {
      setFormError('Informe o nome da sua loja ou comércio.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setFormError('Informe um e-mail válido (usado na Cakto para liberar sua loja automaticamente).');
      return;
    }
    const cleanWhats = whatsapp.replace(/\D/g, '');
    if (cleanWhats.length < 10) {
      setFormError('Informe um telefone/WhatsApp válido com DDD (ex: 15 99999-8888).');
      return;
    }
    if (!endereco.trim()) {
      setFormError('Informe o endereço completo da loja para o botão de rota no Google Maps.');
      return;
    }
    if (!lgpdAccepted) {
      setFormError('É necessário aceitar o termo LGPD para concluir o cadastro.');
      return;
    }
    setStep('checkout');
  };

  const handleRegisterAndGoToCakto = async () => {
    setSubmitting(true);
    setFormError('');
    try {
      const cleanWhats = whatsapp.replace(/\D/g, '');
      const cleanTel = (telefone.trim() || whatsapp.trim()).replace(/\D/g, '');
      const cleanBairro = bairro.trim() || 'Centro';
      const finalEndereco = `${endereco.trim()} - ${cleanBairro}, ${formCity.nome}/${formCity.estado}`;
      const finalDescricao =
        descricao.trim() ||
        `${nome.trim()} em ${cleanBairro}, ${formCity.nome}. Clique para ligar, chamar no WhatsApp ou ver a rota no mapa.`;

      let uploadedLogoUrl = logoPreview;
      const backendCreated = await syncBusinessRegistrationToBackend({
        nome: nome.trim(),
        email: email.trim().toLowerCase(),
        whatsapp: cleanWhats,
        telefone: cleanTel,
        categoriaId,
        cidadeId: formCity.id,
        bairroTexto: cleanBairro,
        endereco: finalEndereco,
        descricao: finalDescricao,
        servicos: [cleanBairro, 'Atendimento Presencial', 'WhatsApp Direto'],
      });

      if (backendCreated?.listingId && logoFile) {
        try {
          const uploadRes = await ListingsApi.uploadImage(backendCreated.listingId, logoFile);
          uploadedLogoUrl = uploadRes.imagemUrl;
        } catch (uploadErr) {
          console.warn('[BusinessRegisterModal] upload de logo falhou:', uploadErr);
        }
      }

      // Salva localmente com status PENDENTE até confirmação automática da Cakto
      const localBiz = StorageService.registerBusiness({
        nome: nome.trim(),
        categoriaId,
        cidadeId: formCity.id,
        bairro: cleanBairro,
        endereco: finalEndereco,
        telefone: telefone.trim() || whatsapp.trim(),
        whatsapp: cleanWhats,
        descricao: finalDescricao,
        horarioAtendimento,
        servicosOuProdutos: [cleanBairro, 'Atendimento Presencial', 'WhatsApp Direto'],
        fotos: uploadedLogoUrl ? [uploadedLogoUrl] : ['/plans/plan-loja.jpg'],
        patrocinada: true,
        anuncioAtivo: false,
        status: 'PENDENTE',
      });

      trackPixel('CompleteRegistration', { content_name: 'loja' });
      let finalCheckoutUrl = storePlan.checkoutUrl;
      if (finalCheckoutUrl) {
        try {
          const u = new URL(finalCheckoutUrl);
          u.searchParams.set('email', email.trim().toLowerCase());
          u.searchParams.set('name', nome.trim());
          u.searchParams.set('phone', cleanWhats);
          finalCheckoutUrl = u.toString();
        } catch {
          // keep original url
        }
        trackPixel('InitiateCheckout', { content_name: 'loja_mensal_30', value: storePlan.priceMonthly, currency: 'BRL' });
        window.open(finalCheckoutUrl, '_blank', 'noopener,noreferrer');
        setCheckoutNotice(
          `Checkout da Cakto (${precoLoja}/mês) aberto! Assim que o pagamento for aprovado, sua loja é liberada automaticamente no site e no carrossel.`,
        );
      } else {
        setCheckoutNotice(
          `Cadastro salvo! O link de pagamento automático da Cakto (${precoLoja}/mês) está sendo vinculado e assim que aprovado sua loja entra no ar.`,
        );
      }

      onSuccess(localBiz);
      setStep('done');
    } catch (err) {
      setFormError(
        err instanceof Error
          ? err.message
          : 'Não foi possível concluir o cadastro da loja. Verifique os dados e tente novamente.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-3 sm:p-4 backdrop-blur-xs overflow-y-auto">
      <div className="w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-6 max-h-[92vh] flex flex-col">
        {/* Header */}
        <div className="bg-gradient-to-r from-amber-600 via-amber-700 to-slate-900 text-white p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-2xl bg-white/15 flex items-center justify-center">
              <Store className="w-5 h-5 text-amber-200" />
            </div>
            <div>
              <h2 className="text-lg font-extrabold">Anunciar minha Loja · {precoLojaCurto}/mês</h2>
              <p className="text-xs text-amber-100">
                Logotipo, telefone, WhatsApp e rota no Google Maps · ativação automática pela Cakto
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl hover:bg-white/15 text-white cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 sm:p-6 overflow-y-auto flex-1 space-y-4">
          {formError && (
            <div className="rounded-xl bg-rose-50 border border-rose-200 px-3.5 py-2.5 text-xs text-rose-700 font-medium">
              {formError}
            </div>
          )}

          {step === 'form' && (
            <form onSubmit={handleNextStep} className="space-y-4">
              {/* Upload Logo */}
              <div className="flex items-center gap-4 p-3.5 rounded-2xl border border-dashed border-slate-300 bg-slate-50">
                <div className="w-16 h-16 rounded-2xl bg-white border border-slate-200 overflow-hidden flex items-center justify-center shrink-0">
                  {logoPreview ? (
                    <img src={logoPreview} alt="Prévia da logotipo" className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon className="w-6 h-6 text-slate-400" />
                  )}
                </div>
                <div className="flex-1">
                  <p className="text-xs font-bold text-slate-800">Logotipo ou foto da fachada</p>
                  <p className="text-[11px] text-slate-500">PNG, JPG ou WebP até 5 MB</p>
                  <label className="mt-2 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold cursor-pointer">
                    <Upload className="w-3.5 h-3.5" />
                    <span>{logoFile ? 'Trocar imagem' : 'Enviar logotipo'}</span>
                    <input type="file" accept="image/*" onChange={handleFileChange} className="hidden" />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-xs font-bold text-slate-700">Nome da Loja *</label>
                    <span className="text-[10px] text-slate-400">{nome.length}/50</span>
                  </div>
                  <input
                    type="text"
                    required
                    maxLength={50}
                    value={nome}
                    onChange={(e) => setNome(e.target.value)}
                    placeholder="Ex: Pet Shop Amigo Fiel"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Categoria *</label>
                  <select
                    value={categoriaId}
                    onChange={(e) => setCategoriaId(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label htmlFor="business-cidade" className="block text-xs font-bold text-slate-700 mb-1">
                    Cidade *
                  </label>
                  <select
                    id="business-cidade"
                    required
                    value={cidadeId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setCidadeId(nextId);
                      const nextCity = activeCities.find((c) => c.id === nextId);
                      setBairro(getCityNeighborhoods(nextCity)[0] || '');
                    }}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                  >
                    {activeCities.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome} ({c.estado}){c.cidadePrincipal ? ' — Principal' : ''}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Bairro *</label>
                  <NeighborhoodCombobox
                    id="business-bairro"
                    value={bairro}
                    onChange={setBairro}
                    neighborhoods={cityNeighborhoods}
                    placeholder={
                      cityNeighborhoods.length > 0
                        ? 'Digite o bairro da loja ou clique na seta...'
                        : `Digite o bairro em ${formCity.nome} (ex: Centro)`
                    }
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  E-mail do responsável (Cakto) *
                </label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="contato@sualoja.com.br"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  <MapPin className="w-3.5 h-3.5 inline mr-1 text-teal-600" />
                  Endereço completo (para rota no Google Maps) *
                </label>
                <input
                  type="text"
                  required
                  value={endereco}
                  onChange={(e) => setEndereco(e.target.value)}
                  placeholder="Rua, número e ponto de referência"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    <Phone className="w-3.5 h-3.5 inline mr-1 text-emerald-600" />
                    WhatsApp / Celular *
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsapp}
                    onChange={(e) => setWhatsapp(e.target.value)}
                    placeholder="(15) 99999-8888"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Telefone fixo (opcional)
                  </label>
                  <input
                    type="tel"
                    value={telefone}
                    onChange={(e) => setTelefone(e.target.value)}
                    placeholder="(15) 3222-0000"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-bold text-slate-700">
                    Descrição curta do que sua loja oferece (até 140 caracteres)
                  </label>
                  <span className="text-[10px] text-slate-400">{descricao.length}/140</span>
                </div>
                <textarea
                  rows={2}
                  maxLength={140}
                  value={descricao}
                  onChange={(e) => setDescricao(e.target.value)}
                  placeholder="Ex: Pet shop com banho, tosa, limpeza, corte e produtos para pets."
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm resize-none"
                />
              </div>

              <LgpdConsentCheckbox
                id="lgpd-business-register"
                checked={lgpdAccepted}
                onChange={setLgpdAccepted}
              />

              <button
                type="submit"
                className="w-full inline-flex items-center justify-center gap-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white py-3 text-sm font-extrabold transition cursor-pointer"
              >
                <span>Continuar para o Plano {precoLojaCurto}/mês</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
          )}

          {step === 'checkout' && (
            <div className="space-y-4">
              <div className="rounded-2xl overflow-hidden border border-amber-200 bg-white shadow-sm">
                <div className="relative h-40 w-full bg-slate-900">
                  <img
                    src={storePlan.bannerUrl}
                    alt={storePlan.name}
                    className="w-full h-full object-cover"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/25 to-transparent" />
                  <div className="absolute bottom-3.5 left-4 right-4 flex items-end justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                        Divulgação Local
                      </span>
                      <h3 className="text-xl font-black text-white">{storePlan.name}</h3>
                    </div>
                    <div className="text-right">
                      <span className="text-2xl font-black text-white">{precoLoja}</span>
                      <span className="block text-[11px] text-amber-200">/mês na Cakto</span>
                    </div>
                  </div>
                </div>

                <div className="p-4 space-y-3">
                  <p className="text-xs text-slate-600 leading-relaxed">{storePlan.description}</p>
                  <ul className="space-y-2">
                    {storePlan.features.map((feat) => (
                      <li key={feat} className="flex items-start gap-2 text-xs text-slate-700">
                        <Check className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                  <div className="rounded-xl bg-amber-50 border border-amber-200 px-3.5 py-2.5 text-[11px] text-amber-900">
                    <strong>Regra automática:</strong> sua loja aparece no site assim que a Cakto confirmar o pagamento (PIX ou Cartão). Se a mensalidade vencer ou for cancelada, a divulgação é pausada automaticamente na hora.
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => setStep('form')}
                  className="inline-flex items-center gap-1.5 px-4 py-3 rounded-xl border border-slate-300 text-slate-700 text-xs font-bold hover:bg-slate-50 cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" />
                  Voltar
                </button>
                <button
                  type="button"
                  disabled={submitting}
                  onClick={() => void handleRegisterAndGoToCakto()}
                  className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-teal-600 hover:bg-teal-700 text-white py-3 text-sm font-extrabold transition cursor-pointer disabled:opacity-50"
                >
                  <span>{submitting ? 'Salvando loja...' : `Cadastrar e Pagar ${precoLojaCurto}/mês na Cakto`}</span>
                  <ExternalLink className="w-4 h-4" />
                </button>
              </div>

              <p className="text-[11px] text-slate-500 flex flex-wrap items-center justify-center gap-1.5">
                <ShieldCheck className="w-4 h-4 text-teal-600" />
                <span>Use o mesmo e-mail ({email}) na Cakto para liberação automática imediata.</span>
                <a
                  href="https://wa.me/5515991522240?text=Ol%C3%A1!%20Quero%20tirar%20uma%20d%C3%BAvida%20sobre%20anunciar%20minha%20loja%20no%20Kair%C3%B3s%20Servi%C3%A7os."
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-emerald-700 font-bold hover:underline"
                >
                  Dúvidas? WhatsApp (15) 99152-2240
                </a>
              </p>
            </div>
          )}

          {step === 'done' && (
            <div className="text-center py-6 space-y-4">
              <div className="w-14 h-14 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <h3 className="text-xl font-black text-slate-900">Loja cadastrada com sucesso!</h3>
              <p className="text-sm text-slate-600 max-w-md mx-auto">
                {checkoutNotice}
              </p>
              <button
                type="button"
                onClick={onClose}
                className="px-6 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-sm font-bold cursor-pointer"
              >
                Voltar para o site
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
