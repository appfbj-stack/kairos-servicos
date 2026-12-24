import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ChevronDown, MapPin, Plus, Search, X } from 'lucide-react';
import { normalizeText } from '../data/sorocabaNeighborhoods.ts';

interface NeighborhoodComboboxProps {
  id?: string;
  value: string;
  onChange: (value: string) => void;
  neighborhoods: string[];
  placeholder?: string;
  required?: boolean;
  className?: string;
}

/**
 * Seletor híbrido de bairro:
 * 1) Permite digitar para filtrar instantaneamente (sem acento) e clicar no resultado —
 *    inclusive usar um bairro personalizado caso não esteja na lista.
 * 2) Permite clicar na seta/campo e rolar toda a lista A-Z de bairros.
 */
export const NeighborhoodCombobox: React.FC<NeighborhoodComboboxProps> = ({
  id,
  value,
  onChange,
  neighborhoods,
  placeholder = 'Digite seu bairro ou clique para ver a lista...',
  required = false,
  className = '',
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState(value);
  const [isSearching, setIsSearching] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setQuery(value);
  }, [value]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setIsOpen(false);
        setIsSearching(false);
        const trimmed = query.trim();
        if (trimmed && trimmed !== value) {
          onChange(trimmed);
        } else if (!trimmed) {
          setQuery(value);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [query, value, onChange]);

  const filtered = useMemo(() => {
    const q = isSearching ? normalizeText(query) : '';
    if (!q) return neighborhoods;

    const startsWith: string[] = [];
    const includes: string[] = [];

    for (const item of neighborhoods) {
      const norm = normalizeText(item);
      if (norm.startsWith(q)) {
        startsWith.push(item);
      } else if (norm.includes(q)) {
        includes.push(item);
      }
    }

    return [...startsWith, ...includes];
  }, [neighborhoods, query, isSearching]);

  const trimmedQuery = query.trim();
  const hasExactMatch = useMemo(() => {
    if (!trimmedQuery) return true;
    const normQ = normalizeText(trimmedQuery);
    return neighborhoods.some((n) => normalizeText(n) === normQ);
  }, [neighborhoods, trimmedQuery]);

  const selectItem = (selected: string) => {
    const clean = selected.trim();
    if (!clean) return;
    onChange(clean);
    setQuery(clean);
    setIsOpen(false);
    setIsSearching(false);
  };

  // Quando a cidade não tem lista fixa de bairros, permite digitação livre direta.
  if (neighborhoods.length === 0) {
    return (
      <div ref={containerRef} className={`relative ${className}`}>
        <div className="relative flex items-center">
          <MapPin className="w-4 h-4 text-teal-600 absolute left-3 pointer-events-none" />
          <input
            id={id}
            type="text"
            required={required}
            value={value}
            onChange={(e) => {
              setQuery(e.target.value);
              onChange(e.target.value);
            }}
            placeholder={placeholder || 'Digite seu bairro (ex: Centro)'}
            autoComplete="off"
            className="w-full pl-9 pr-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
          />
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className={`relative ${className}`}>
      <div className="relative flex items-center">
        <MapPin className="w-4 h-4 text-teal-600 absolute left-3 pointer-events-none" />
        <input
          id={id}
          type="text"
          role="combobox"
          aria-expanded={isOpen}
          aria-autocomplete="list"
          required={required}
          value={query}
          onFocus={() => {
            setIsOpen(true);
            setIsSearching(false);
          }}
          onChange={(e) => {
            setQuery(e.target.value);
            setIsOpen(true);
            setIsSearching(true);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Escape') {
              setIsOpen(false);
              setIsSearching(false);
              setQuery(value);
            } else if (e.key === 'Enter' && isOpen) {
              e.preventDefault();
              if (filtered.length > 0 && isSearching) {
                selectItem(filtered[0]);
              } else if (trimmedQuery.length >= 2) {
                selectItem(trimmedQuery);
              }
            }
          }}
          placeholder={placeholder}
          autoComplete="off"
          className="w-full pl-9 pr-14 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-teal-500"
        />

        <div className="absolute right-2 flex items-center gap-0.5">
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setIsSearching(true);
                setIsOpen(true);
              }}
              title="Limpar e digitar outro bairro"
              className="p-1 text-slate-400 hover:text-slate-700 rounded-md transition cursor-pointer"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setIsOpen((prev) => !prev);
              setIsSearching(false);
            }}
            title="Ver lista completa de bairros"
            className="p-1 text-slate-500 hover:text-teal-700 rounded-md transition cursor-pointer"
          >
            <ChevronDown className={`w-4 h-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} />
          </button>
        </div>
      </div>

      {isOpen && (
        <div className="absolute z-40 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-xl overflow-hidden">
          <div className="px-3 py-1.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between text-[11px] text-slate-500">
            <span className="inline-flex items-center gap-1">
              <Search className="w-3 h-3 text-teal-600" />
              {isSearching && trimmedQuery
                ? `${filtered.length} resultado${filtered.length === 1 ? '' : 's'} para "${trimmedQuery}"`
                : `${neighborhoods.length} bairros (A–Z) • digite para filtrar`}
            </span>
          </div>

          <ul className="max-h-56 overflow-y-auto divide-y divide-slate-50">
            {isSearching && trimmedQuery.length >= 2 && !hasExactMatch && (
              <li>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => selectItem(trimmedQuery)}
                  className="w-full text-left px-3 py-2.5 text-xs font-bold text-teal-800 bg-teal-50/70 hover:bg-teal-100 flex items-center gap-1.5 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5 shrink-0" />
                  <span>Usar "{trimmedQuery}"</span>
                </button>
              </li>
            )}

            {filtered.length > 0 ? (
              filtered.map((item) => {
                const isSelected = normalizeText(item) === normalizeText(value);
                return (
                  <li key={item}>
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => selectItem(item)}
                      className={`w-full text-left px-3 py-2 text-sm flex items-center justify-between transition cursor-pointer ${
                        isSelected
                          ? 'bg-teal-50 text-teal-900 font-bold'
                          : 'text-slate-700 hover:bg-slate-50'
                      }`}
                    >
                      <span>{item}</span>
                      {isSelected && <span className="text-[11px] text-teal-600 font-bold">Selecionado</span>}
                    </button>
                  </li>
                );
              })
            ) : (
              <li className="px-3 py-3 text-xs text-slate-500 text-center">
                Nenhum bairro encontrado na lista. Clique em <strong>Usar "{trimmedQuery}"</strong> acima para adicionar.
              </li>
            )}
          </ul>
        </div>
      )}
    </div>
  );
};
