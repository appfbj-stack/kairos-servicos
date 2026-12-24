import React, { useState, useEffect } from 'react';
import { Star, X, CheckCircle2, AlertTriangle, DollarSign, Clock, Wrench } from 'lucide-react';
import { StorageService } from '../services/storage.ts';
import { ApiException, ReviewsApi } from '../services/api.ts';

interface ReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  targetId: string;
  targetName: string;
  targetType: 'profissional' | 'empresa';
  serviceName: string;
  clientName: string;
  requestId?: string;
  onReviewSubmitted: () => void;
}

const MiniStars: React.FC<{ label: string; icon: React.ReactNode; value: number; onChange: (n: number) => void }> = ({
  label, icon, value, onChange,
}) => (
  <div className="flex items-center justify-between gap-2 bg-slate-50 border border-slate-100 rounded-xl px-3 py-2">
    <span className="flex items-center gap-1.5 text-xs font-semibold text-slate-700">
      {icon}
      {label}
    </span>
    <div className="flex items-center gap-0.5">
      {[1, 2, 3, 4, 5].map((s) => (
        <button key={s} type="button" onClick={() => onChange(s)} className="p-0.5 cursor-pointer">
          <Star className={`w-4 h-4 ${s <= value ? 'text-amber-400 fill-amber-400' : 'text-slate-300'}`} />
        </button>
      ))}
    </div>
  </div>
);

export const ReviewModal: React.FC<ReviewModalProps> = ({
  isOpen,
  onClose,
  targetId,
  targetName,
  targetType,
  serviceName,
  clientName,
  requestId,
  onReviewSubmitted,
}) => {
  const [nota, setNota] = useState(5);
  const [hoverNota, setHoverNota] = useState(0);
  const [notaValor, setNotaValor] = useState(5);
  const [notaQualidade, setNotaQualidade] = useState(5);
  const [notaPontualidade, setNotaPontualidade] = useState(5);
  const [servico, setServico] = useState(serviceName || '');
  const [comentario, setComentario] = useState('');
  const [ehQueixa, setEhQueixa] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setNota(5);
      setHoverNota(0);
      setNotaValor(5);
      setNotaQualidade(5);
      setNotaPontualidade(5);
      setServico(serviceName || '');
      setComentario('');
      setEhQueixa(false);
      setIsSubmitting(false);
      setErrorMsg(null);
      setSuccess(false);
    }
  }, [isOpen, targetId, requestId, serviceName]);

  if (!isOpen) return null;

  const isUuid = (v?: string) => Boolean(v && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v));

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (comentario.trim().length < 5) {
      setErrorMsg('Escreva um comentário com pelo menos 5 caracteres.');
      return;
    }

    setIsSubmitting(true);
    setErrorMsg(null);

    try {
      // Salva no banco PostgreSQL real para TODOS os usuários verem
      if (isUuid(targetId)) {
        await ReviewsApi.create({
          listingId: targetId,
          requestId: isUuid(requestId) ? requestId : undefined,
          nota,
          notaValor,
          notaQualidade,
          notaPontualidade,
          servicoRealizado: servico.trim() || 'Serviço contratado',
          comentario: comentario.trim(),
          ehQueixa: ehQueixa || nota <= 2,
        });
      }

      // Atualiza também o cache local imediato
      StorageService.addReview({
        pedidoId: requestId,
        alvoId: targetId,
        alvoTipo: targetType,
        clienteNome: clientName,
        nota,
        notaValor,
        notaQualidade,
        notaPontualidade,
        ehQueixa: ehQueixa || nota <= 2,
        comentario: comentario.trim(),
        servicoRealizado: servico.trim() || 'Serviço contratado',
      });

      setIsSubmitting(false);
      setSuccess(true);
      setTimeout(() => {
        setSuccess(false);
        onClose();
        onReviewSubmitted();
      }, 1200);
    } catch (err: unknown) {
      setIsSubmitting(false);
      const msg = err instanceof Error ? err.message : 'Não foi possível salvar sua avaliação.';
      if ((err instanceof ApiException && err.status === 401) || msg.toLowerCase().includes('autentic') || msg.includes('401')) {
        setErrorMsg('Faça login na sua conta de cliente para publicar uma avaliação verificada.');
      } else {
        setErrorMsg(msg);
      }
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-xs">
      <div className="w-full max-w-md bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden max-h-[92vh] overflow-y-auto">
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base">Avaliar Profissional</h3>
            <p className="text-xs text-slate-400 mt-0.5">{targetName}</p>
          </div>
          <button onClick={onClose} className="p-1 rounded-lg text-slate-400 hover:text-white cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {success ? (
          <div className="p-8 text-center space-y-2">
            <CheckCircle2 className="w-12 h-12 text-emerald-500 mx-auto" />
            <h4 className="font-bold text-slate-900">Avaliação publicada para todos!</h4>
            <p className="text-xs text-slate-500">
              Obrigado por ajudar outros clientes a escolherem os melhores profissionais.
            </p>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="p-5 space-y-4">
            {/* Nota Geral 1 a 5 */}
            <div className="text-center space-y-1.5">
              <span className="block text-xs font-bold text-slate-600 uppercase tracking-wider">
                Nota Geral do Serviço (1 a 5)
              </span>
              <div className="flex items-center justify-center gap-1.5">
                {[1, 2, 3, 4, 5].map((star) => {
                  const active = hoverNota ? star <= hoverNota : star <= nota;
                  return (
                    <button
                      key={star}
                      type="button"
                      onMouseEnter={() => setHoverNota(star)}
                      onMouseLeave={() => setHoverNota(0)}
                      onClick={() => {
                        setNota(star);
                        setEhQueixa(star <= 2);
                      }}
                      className="p-1 cursor-pointer transition transform hover:scale-110"
                    >
                      <Star className={`w-8 h-8 ${active ? 'text-amber-400 fill-amber-400' : 'text-slate-200'}`} />
                    </button>
                  );
                })}
              </div>
              <div className="text-xs font-bold text-slate-700">
                {nota === 5 && '⭐ 5/5 — Excelente! Recomendo muito'}
                {nota === 4 && '⭐ 4/5 — Muito bom atendimento'}
                {nota === 3 && '⭐ 3/5 — Regular / Atendeu o básico'}
                {nota === 2 && '⚠️ 2/5 — Ruim / Deixou a desejar'}
                {nota === 1 && '🚨 1/5 — Péssimo / Tive problemas'}
              </div>
            </div>

            {/* Critérios detalhados: Valor, Qualidade, Pontualidade */}
            <div className="space-y-2">
              <MiniStars
                label="Valor / Preço Justo"
                icon={<DollarSign className="w-3.5 h-3.5 text-emerald-600" />}
                value={notaValor}
                onChange={setNotaValor}
              />
              <MiniStars
                label="Qualidade do Serviço"
                icon={<Wrench className="w-3.5 h-3.5 text-teal-600" />}
                value={notaQualidade}
                onChange={setNotaQualidade}
              />
              <MiniStars
                label="Pontualidade"
                icon={<Clock className="w-3.5 h-3.5 text-blue-600" />}
                value={notaPontualidade}
                onChange={setNotaPontualidade}
              />
            </div>

            {/* Serviço realizado */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Qual serviço foi feito?
              </label>
              <input
                type="text"
                value={servico}
                onChange={(e) => setServico(e.target.value)}
                placeholder="Ex: Instalação elétrica, troca de chuveiro, pintura..."
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-xs text-slate-900 focus:ring-2 focus:ring-teal-500"
              />
            </div>

            {/* Comentário */}
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Seu relato para outros clientes
              </label>
              <textarea
                rows={3}
                required
                value={comentario}
                onChange={(e) => setComentario(e.target.value)}
                placeholder="Conte como foi o atendimento, se o valor foi justo e se recomenda..."
                className="w-full rounded-xl border border-slate-300 p-2.5 text-xs text-slate-900 focus:ring-2 focus:ring-teal-500"
              />
            </div>

            {/* Aviso de queixa se nota <= 2 */}
            {nota <= 2 && (
              <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 flex items-start gap-2 text-xs text-amber-800">
                <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-600" />
                <span>
                  Avaliações com nota 1 ou 2 estrelas ficam visíveis para outros clientes e geram um <strong>alerta de queixa</strong> no painel administrativo.
                </span>
              </div>
            )}

            {errorMsg && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 p-2.5 text-xs text-rose-700 font-medium">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting || comentario.trim().length < 5}
              className="w-full py-2.5 rounded-xl bg-teal-600 hover:bg-teal-700 text-white text-sm font-bold transition shadow-xs cursor-pointer disabled:opacity-50"
            >
              {isSubmitting ? 'Publicando...' : 'Publicar Avaliação Pública'}
            </button>
          </form>
        )}
      </div>
    </div>
  );
};
