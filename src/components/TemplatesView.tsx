import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { CRITIQUE_EXAMPLES } from '../data/templates';
import type { CritiqueExample } from '../types';

interface TemplatesViewProps {
  onUseExample: (example: CritiqueExample) => void;
}

const FOCUS_FILTERS = ['Todos', 'Integral', 'Seguridad', 'Apariencia', 'Criterio'] as const;

export function TemplatesView({ onUseExample }: TemplatesViewProps) {
  const [selectedFocus, setSelectedFocus] = useState<(typeof FOCUS_FILTERS)[number]>('Todos');

  const filtered =
    selectedFocus === 'Todos'
      ? CRITIQUE_EXAMPLES
      : CRITIQUE_EXAMPLES.filter((item) => item.focus === selectedFocus);

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 py-10">
      <div className="max-w-2xl">
        <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] [text-wrap:balance]">
          Ejemplos reales para auditar propuestas de IA
        </h1>
        <p className="mt-3 text-[15px] leading-relaxed text-[#475569]">
          Carga uno de estos casos habituales en proyectos de diplomas para ver cómo la crítica
          detecta fallos de seguridad, clichés visuales y falta de criterio técnico.
        </p>
      </div>

      <div className="mt-8 flex flex-wrap items-center gap-1 p-1 bg-[#EAECEF] rounded-lg w-fit">
        {FOCUS_FILTERS.map((focus) => {
          const active = selectedFocus === focus;
          return (
            <button
              key={focus}
              type="button"
              onClick={() => setSelectedFocus(focus)}
              className={`px-3.5 py-2 text-xs sm:text-sm font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                active
                  ? 'bg-white text-[#0F172A] shadow-sm'
                  : 'text-[#475569] hover:text-[#0F172A]'
              }`}
            >
              {focus}
            </button>
          );
        })}
      </div>

      <div className="mt-8 grid grid-cols-1 md:grid-cols-2 gap-6">
        {filtered.map((example) => (
          <article
            key={example.id}
            className="bg-white border border-[#E2E6EC] rounded-xl p-6 flex flex-col h-full hover:border-[#CBD2DC] transition-colors"
          >
            <div className="flex flex-wrap items-center gap-2 text-xs text-[#64748B]">
              <span>{example.focus}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono">{example.repoOrProject}</span>
            </div>

            <h2 className="mt-2.5 font-display text-lg font-semibold text-[#0F172A] leading-snug">
              {example.title}
            </h2>

            <p className="mt-2 text-sm leading-relaxed text-[#475569] flex-1">
              {example.summary}
            </p>

            <p className="mt-4 text-xs text-[#64748B]">
              Diploma: <span className="text-[#475569]">{example.diplomaContext}</span>
            </p>

            <div className="mt-5 pt-4 border-t border-[#E2E6EC] flex items-center justify-between gap-4">
              <span className="text-xs text-[#64748B] truncate">
                {example.pillars.join(' · ')}
              </span>

              <button
                type="button"
                onClick={() => onUseExample(example)}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1D4ED8] hover:text-[#1E40AF] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <span>Cargar para auditar</span>
                <ArrowRight className="w-4 h-4" aria-hidden="true" />
              </button>
            </div>
          </article>
        ))}
      </div>
    </div>
  );
}
