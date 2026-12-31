import { useEffect, useState } from 'react';
import {
  Bookmark,
  Check,
  Copy,
  Download,
  Loader2,
  RotateCcw,
  Send,
  ArrowRight,
} from 'lucide-react';
import {
  PILLAR_LABEL,
  SEVERITY_META,
  VERDICT_META,
} from '../types';
import type { CritiqueInput, CritiqueResult, FindingPillar } from '../types';
import { buildCritiqueMarkdown, downloadMarkdownFile, slugify } from '../utils';

interface CritiqueOutputProps {
  input: CritiqueInput;
  round: number;
  result: CritiqueResult | null;
  isLoading: boolean;
  isRefiningPrompt: boolean;
  error: string | null;
  isSaved: boolean;
  onUpdatePrompt: (nextPrompt: string) => void;
  onRefinePrompt: (instruction: string) => void;
  onSave: () => void;
  onStartNextRound: () => void;
  onRetry: () => void;
  onLoadExample: () => void;
}

const PROMPT_PRESETS = [
  'Más directo y firme',
  'Divídelo en pasos pequeños',
  'Exige pruebas y verificación',
  'Prioriza solo seguridad primero',
];

export function CritiqueOutput({
  input,
  round,
  result,
  isLoading,
  isRefiningPrompt,
  error,
  isSaved,
  onUpdatePrompt,
  onRefinePrompt,
  onSave,
  onStartNextRound,
  onRetry,
  onLoadExample,
}: CritiqueOutputProps) {
  const [activeTab, setActiveTab] = useState<'critique' | 'prompt' | 'markdown'>('critique');
  const [pillarFilter, setPillarFilter] = useState<'all' | FindingPillar>('all');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [copiedMd, setCopiedMd] = useState(false);
  const [refineText, setRefineText] = useState('');
  const [checkedItems, setCheckedItems] = useState<Record<number, boolean>>({});

  useEffect(() => {
    setCheckedItems({});
    setPillarFilter('all');
  }, [result?.title, round]);

  const fullMarkdown = result
    ? buildCritiqueMarkdown(result, {
        repoOrProject: input.repoOrProject,
        diplomaContext: input.diplomaContext,
        round,
      })
    : '';

  const filteredFindings = result
    ? pillarFilter === 'all'
      ? result.findings
      : result.findings.filter((f) => f.pillar === pillarFilter)
    : [];

  const counts = result
    ? {
        seguridad: result.findings.filter((f) => f.pillar === 'seguridad').length,
        apariencia: result.findings.filter((f) => f.pillar === 'apariencia').length,
        criterio: result.findings.filter((f) => f.pillar === 'criterio').length,
      }
    : { seguridad: 0, apariencia: 0, criterio: 0 };

  async function copyText(text: string, setFlag: (v: boolean) => void) {
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = window.document.createElement('textarea');
      textarea.value = text;
      window.document.body.appendChild(textarea);
      textarea.select();
      window.document.execCommand('copy');
      window.document.body.removeChild(textarea);
    }
    setFlag(true);
    window.setTimeout(() => setFlag(false), 2000);
  }

  function handleDownload() {
    if (!result) return;
    downloadMarkdownFile(`${slugify(result.title)}-ronda-${round}.md`, fullMarkdown);
  }

  function handleRefineSubmit(e: React.FormEvent) {
    e.preventDefault();
    const text = refineText.trim();
    if (!text || isRefiningPrompt) return;
    onRefinePrompt(text);
    setRefineText('');
  }

  return (
    <section
      aria-label="Resultado de la crítica técnica"
      className="bg-white border border-[#E2E6EC] rounded-xl flex flex-col h-full"
    >
      {/* Panel Header */}
      <div className="px-6 py-4 border-b border-[#E2E6EC] flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1 p-1 bg-[#F1F3F6] rounded-lg">
          <button
            type="button"
            onClick={() => setActiveTab('critique')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'critique'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Crítica técnica
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('prompt')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'prompt'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Prompt para GitHub
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('markdown')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
              activeTab === 'markdown'
                ? 'bg-white text-[#0F172A] shadow-sm'
                : 'text-[#475569] hover:text-[#0F172A]'
            }`}
          >
            Markdown
          </button>
        </div>

        {result && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => copyText(result.githubFollowUpPrompt, setCopiedPrompt)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F172A] hover:bg-[#1E293B] rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              {copiedPrompt ? (
                <>
                  <Check className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Prompt copiado</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Copiar prompt</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={handleDownload}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD2DC] hover:bg-[#F8FAFC] rounded-lg whitespace-nowrap shrink-0 transition-colors cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Exportar .md</span>
            </button>

            <button
              type="button"
              onClick={onSave}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border whitespace-nowrap shrink-0 transition-colors cursor-pointer ${
                isSaved
                  ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1E3A8A]'
                  : 'bg-white border-[#CBD2DC] text-[#0F172A] hover:bg-[#F8FAFC]'
              }`}
            >
              <Bookmark className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{isSaved ? 'Guardada' : 'Guardar'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Main Content */}
      <div className="flex-1 overflow-y-auto px-6 py-6">
        {isLoading ? (
          <div className="flex flex-col gap-6 animate-pulse" aria-busy="true">
            <div className="flex flex-col gap-2">
              <div className="h-5 w-48 bg-[#E2E6EC] rounded" />
              <div className="h-7 w-4/5 bg-[#E2E6EC] rounded" />
            </div>
            <div className="flex flex-col gap-2">
              <div className="h-4 w-full bg-[#F1F3F6] rounded" />
              <div className="h-4 w-5/6 bg-[#F1F3F6] rounded" />
            </div>
            <div className="pt-4 border-t border-[#E2E6EC] flex flex-col gap-4">
              <div className="h-24 w-full bg-[#F1F3F6] rounded-lg" />
              <div className="h-24 w-full bg-[#F1F3F6] rounded-lg" />
              <div className="h-24 w-full bg-[#F1F3F6] rounded-lg" />
            </div>
          </div>
        ) : error ? (
          <div className="h-full min-h-[300px] flex flex-col items-center justify-center text-center max-w-md mx-auto">
            <h3 className="font-display text-lg font-semibold text-[#991B1B]">
              No se pudo completar la auditoría
            </h3>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="mt-5 inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#CBD2DC] hover:bg-[#F8FAFC] rounded-lg transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
              <span>Reintentar</span>
            </button>
          </div>
        ) : !result ? (
          <div className="h-full min-h-[360px] flex flex-col justify-center max-w-lg mx-auto py-6">
            <h3 className="font-display text-xl font-semibold text-[#0F172A]">
              Tu segunda opinión técnica aparecerá aquí
            </h3>
            <p className="mt-2 text-sm text-[#475569] leading-relaxed">
              Antes de decirle «sí» a la IA de GitHub, pega su propuesta en el panel izquierdo.
              La revisaré con criterio de ingeniería para que no metas fallos de seguridad, diseño
              genérico ni complejidad innecesaria en los repositorios de tus diplomas.
            </p>

            <ol className="mt-7 flex flex-col gap-4 border-t border-[#E2E6EC] pt-6 text-sm">
              <li className="flex gap-4">
                <span className="font-mono text-xs text-[#64748B] tabular-nums pt-0.5">01</span>
                <div>
                  <p className="font-medium text-[#0F172A]">Pega lo que propuso Copilot o tu agente</p>
                  <p className="text-[#64748B] mt-0.5">
                    Sirve un plan en lista, una explicación de cambios o código concreto.
                  </p>
                </div>
              </li>
              <li className="flex gap-4">
                <span className="font-mono text-xs text-[#64748B] tabular-nums pt-0.5">02</span>
                <div>
                  <p className="font-medium text-[#0F172A]">Recibe crítica en tres pilares</p>
                  <p className="text-[#64748B] mt-0.5">
                    Seguridad real, apariencia cuidada y criterio técnico defendible en tus diplomas.
                  </p>
                </div>
              </li>
              <li className="flex gap-4">
                <span className="font-mono text-xs text-[#64748B] tabular-nums pt-0.5">03</span>
                <div>
                  <p className="font-medium text-[#0F172A]">Devuélvele el contra-prompt a GitHub</p>
                  <p className="text-[#64748B] mt-0.5">
                    Copia las instrucciones corregidas y, cuando responda, inicia la ronda 2 aquí mismo.
                  </p>
                </div>
              </li>
            </ol>

            <div className="mt-7">
              <button
                type="button"
                onClick={onLoadExample}
                className="px-4 py-2 text-sm font-medium text-[#0F172A] bg-[#F1F3F6] hover:bg-[#E2E6EC] rounded-lg transition-colors cursor-pointer"
              >
                Probar con una propuesta real de ejemplo
              </button>
            </div>
          </div>
        ) : activeTab === 'prompt' ? (
          <div className="flex flex-col gap-4 h-full min-h-[420px]">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h3 className="font-display text-lg font-semibold text-[#0F172A]">
                  Contra-prompt listo para la IA de GitHub
                </h3>
                <p className="text-sm text-[#64748B] mt-0.5">
                  Pégalo tal cual en tu chat de GitHub Copilot o ajústalo antes de enviarlo.
                </p>
              </div>
              <button
                type="button"
                onClick={() => copyText(result.githubFollowUpPrompt, setCopiedPrompt)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-4 whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedPrompt ? 'Copiado' : 'Copiar texto'}
              </button>
            </div>

            <textarea
              aria-label="Contra-prompt editable para la IA de GitHub"
              value={result.githubFollowUpPrompt}
              onChange={(e) => onUpdatePrompt(e.target.value)}
              className="w-full flex-1 min-h-[360px] px-4 py-3.5 text-[13px] leading-relaxed font-mono bg-[#F8FAFC] border border-[#CBD2DC] rounded-lg text-[#0F172A] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8] resize-none"
            />
          </div>
        ) : activeTab === 'markdown' ? (
          <div className="flex flex-col gap-4 h-full min-h-[420px]">
            <div className="flex items-center justify-between gap-4">
              <p className="text-sm text-[#64748B]">
                Reporte completo de la revisión listo para guardar en el repositorio o como nota.
              </p>
              <button
                type="button"
                onClick={() => copyText(fullMarkdown, setCopiedMd)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F172A] bg-white border border-[#CBD2DC] hover:bg-[#F8FAFC] rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
              >
                {copiedMd ? 'Copiado' : 'Copiar Markdown'}
              </button>
            </div>
            <pre className="w-full flex-1 overflow-auto px-4 py-3.5 text-[12.5px] leading-relaxed font-mono bg-[#F8FAFC] border border-[#E2E6EC] rounded-lg text-[#1E293B] whitespace-pre-wrap">
              {fullMarkdown}
            </pre>
          </div>
        ) : (
          <article className="flex flex-col gap-7">
            {/* Verdict Header */}
            <header className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#64748B]">
                <span className="tabular-nums">Ronda {round}</span>
                {input.repoOrProject && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-mono text-[#475569]">{input.repoOrProject}</span>
                  </>
                )}
                {input.diplomaContext && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span>{input.diplomaContext}</span>
                  </>
                )}
              </div>

              <h2 className="font-display text-2xl font-bold tracking-tight text-[#0F172A]">
                {result.title}
              </h2>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <span
                  className={`inline-block px-3 py-1 text-xs font-semibold border rounded-md ${VERDICT_META[result.verdict].toneClass}`}
                >
                  {VERDICT_META[result.verdict].label}
                </span>
                <button
                  type="button"
                  onClick={onStartNextRound}
                  className="inline-flex items-center gap-1 text-xs font-medium text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-4 cursor-pointer"
                >
                  <span>Evaluar respuesta corregida (ronda {round + 1})</span>
                  <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>

              <p className="mt-1 text-[15px] leading-relaxed text-[#1E293B] max-w-[70ch]">
                {result.verdictSummary}
              </p>
            </header>

            {/* What works & Remove/Avoid */}
            {(result.whatWorks.length > 0 || result.removeOrAvoid.length > 0) && (
              <section className="pt-5 border-t border-[#E2E6EC] grid grid-cols-1 md:grid-cols-2 gap-6">
                {result.whatWorks.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <h3 className="text-xs font-semibold tracking-wide text-[#166534]">
                      Qué sí conservar
                    </h3>
                    <ul className="flex flex-col gap-1.5 text-sm leading-relaxed text-[#1E293B] list-disc pl-5 marker:text-[#16A34A]">
                      {result.whatWorks.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}

                {result.removeOrAvoid.length > 0 && (
                  <div className="flex flex-col gap-2">
                    <h3 className="text-xs font-semibold tracking-wide text-[#991B1B]">
                      Qué descartar o evitar
                    </h3>
                    <ul className="flex flex-col gap-1.5 text-sm leading-relaxed text-[#1E293B] list-disc pl-5 marker:text-[#DC2626]">
                      {result.removeOrAvoid.map((item, idx) => (
                        <li key={idx}>{item}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </section>
            )}

            {/* Findings by pillar */}
            <section className="pt-5 border-t border-[#E2E6EC] flex flex-col gap-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <h3 className="text-xs font-semibold tracking-wide text-[#475569]">
                  Hallazgos concretos ({result.findings.length})
                </h3>

                <div className="flex flex-wrap items-center gap-1 p-1 bg-[#F1F3F6] rounded-lg">
                  <button
                    type="button"
                    onClick={() => setPillarFilter('all')}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md tabular-nums cursor-pointer ${
                      pillarFilter === 'all'
                        ? 'bg-white text-[#0F172A] shadow-sm'
                        : 'text-[#475569] hover:text-[#0F172A]'
                    }`}
                  >
                    Todos ({result.findings.length})
                  </button>
                  {(['seguridad', 'apariencia', 'criterio'] as const).map((pillar) => (
                    <button
                      key={pillar}
                      type="button"
                      onClick={() => setPillarFilter(pillar)}
                      className={`px-2.5 py-1 text-xs font-medium rounded-md tabular-nums cursor-pointer ${
                        pillarFilter === pillar
                          ? 'bg-white text-[#0F172A] shadow-sm'
                          : 'text-[#475569] hover:text-[#0F172A]'
                      }`}
                    >
                      {PILLAR_LABEL[pillar]} ({counts[pillar]})
                    </button>
                  ))}
                </div>
              </div>

              {filteredFindings.length === 0 ? (
                <p className="text-sm text-[#64748B] py-4">
                  No se registraron hallazgos en este pilar para esta propuesta.
                </p>
              ) : (
                <div className="divide-y divide-[#E2E6EC] border border-[#E2E6EC] rounded-lg">
                  {filteredFindings.map((finding, idx) => (
                    <div key={idx} className="p-4 sm:p-5 flex flex-col gap-2.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
                        <span className="font-medium text-[#0F172A]">
                          {PILLAR_LABEL[finding.pillar]}
                        </span>
                        <span aria-hidden="true" className="text-[#CBD2DC]">
                          ·
                        </span>
                        <span className={SEVERITY_META[finding.severity].textClass}>
                          {SEVERITY_META[finding.severity].label}
                        </span>
                      </div>

                      <h4 className="font-display text-base font-semibold text-[#0F172A]">
                        {finding.title}
                      </h4>

                      <p className="text-sm leading-relaxed text-[#475569]">
                        <span className="font-medium text-[#0F172A]">Problema: </span>
                        {finding.issue}
                      </p>

                      <p className="text-sm leading-relaxed text-[#1E293B]">
                        <span className="font-medium text-[#1D4ED8]">Corrección: </span>
                        {finding.recommendation}
                      </p>

                      <p className="text-xs leading-relaxed text-[#64748B] pt-1 border-t border-[#F1F3F6]">
                        <span className="font-medium text-[#475569]">Criterio para el diploma: </span>
                        {finding.diplomaTakeaway}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* Diploma defense notes */}
            {result.diplomaDefenseNotes.length > 0 && (
              <section className="pt-5 border-t border-[#E2E6EC] flex flex-col gap-2.5">
                <h3 className="text-xs font-semibold tracking-wide text-[#475569]">
                  Decisiones para defender tu diploma
                </h3>
                <ul className="flex flex-col gap-2 text-sm leading-relaxed text-[#1E293B] list-disc pl-5 marker:text-[#1D4ED8]">
                  {result.diplomaDefenseNotes.map((note, idx) => (
                    <li key={idx}>{note}</li>
                  ))}
                </ul>
              </section>
            )}

            {/* Verification Checklist */}
            {result.verificationChecklist.length > 0 && (
              <section className="pt-5 border-t border-[#E2E6EC] flex flex-col gap-2.5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="text-xs font-semibold tracking-wide text-[#475569]">
                    Verificación antes de aceptar los cambios
                  </h3>
                  <span className="text-xs text-[#64748B] tabular-nums">
                    {Object.values(checkedItems).filter(Boolean).length} /{' '}
                    {result.verificationChecklist.length}
                  </span>
                </div>
                <ul className="flex flex-col gap-2">
                  {result.verificationChecklist.map((item, idx) => {
                    const checked = Boolean(checkedItems[idx]);
                    return (
                      <li key={idx}>
                        <label className="flex items-start gap-2.5 text-sm leading-relaxed cursor-pointer">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setCheckedItems((prev) => ({ ...prev, [idx]: !prev[idx] }))
                            }
                            className="mt-1 h-4 w-4 rounded border-[#CBD2DC] text-[#1D4ED8] focus:ring-[#1D4ED8] shrink-0 cursor-pointer"
                          />
                          <span
                            className={checked ? 'line-through text-[#94A3B8]' : 'text-[#1E293B]'}
                          >
                            {item}
                          </span>
                        </label>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </article>
        )}
      </div>

      {/* Bottom Prompt Refiner */}
      {result && !isLoading && (
        <div className="px-6 py-4 bg-[#F8FAFC] border-t border-[#E2E6EC] rounded-b-xl flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs text-[#64748B] mr-1">Ajustar contra-prompt:</span>
            {PROMPT_PRESETS.map((preset) => (
              <button
                key={preset}
                type="button"
                disabled={isRefiningPrompt}
                onClick={() => onRefinePrompt(preset)}
                className="px-2.5 py-1 text-xs font-medium text-[#475569] bg-white border border-[#E2E6EC] hover:border-[#CBD2DC] hover:text-[#0F172A] disabled:opacity-50 rounded-md whitespace-nowrap transition-colors cursor-pointer"
              >
                {preset}
              </button>
            ))}
          </div>

          <form onSubmit={handleRefineSubmit} className="flex items-center gap-2">
            <input
              type="text"
              value={refineText}
              disabled={isRefiningPrompt}
              onChange={(e) => setRefineText(e.target.value)}
              placeholder="Ej. Pídele que explique cada cambio antes de tocar el archivo index.html…"
              className="flex-1 px-3.5 py-2 text-sm bg-white border border-[#CBD2DC] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8] disabled:opacity-60"
            />
            <button
              type="submit"
              disabled={isRefiningPrompt || refineText.trim().length < 4}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
            >
              {isRefiningPrompt ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
                  <span>Ajustando…</span>
                </>
              ) : (
                <>
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ajustar prompt</span>
                </>
              )}
            </button>
          </form>
        </div>
      )}
    </section>
  );
}
