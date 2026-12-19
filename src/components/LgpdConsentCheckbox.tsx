import React from 'react';
import { ShieldCheck } from 'lucide-react';

interface LgpdConsentCheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  id?: string;
  compact?: boolean;
}

export const LgpdConsentCheckbox: React.FC<LgpdConsentCheckboxProps> = ({
  checked,
  onChange,
  id = 'lgpd-consent',
  compact = false,
}) => {
  return (
    <label
      htmlFor={id}
      className={`flex items-start gap-2.5 rounded-xl border border-slate-200 bg-slate-50/90 cursor-pointer select-none ${
        compact ? 'p-2.5' : 'p-3'
      }`}
    >
      <input
        id={id}
        type="checkbox"
        required
        checked={checked}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 rounded border-slate-300 text-teal-600 focus:ring-teal-500 shrink-0 cursor-pointer"
      />
      <span className="text-[11px] text-slate-600 leading-relaxed">
        <span className="inline-flex items-center gap-1 font-bold text-slate-800 mr-1">
          <ShieldCheck className="w-3.5 h-3.5 text-teal-600 inline" />
          LGPD (Lei nº 13.709/2018):
        </span>
        Não coletamos CPF neste cadastro. Autorizo o uso do meu nome e telefone exclusivamente para contato e divulgação no <strong>Kairós Serviços</strong>, podendo solicitar a exclusão dos meus dados a qualquer momento pelo WhatsApp <strong>(15) 99152-2240</strong>.
      </span>
    </label>
  );
};
