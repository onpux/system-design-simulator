import { Loader2, ArrowRight, RotateCcw } from 'lucide-react';
import { PILLAR_OPTIONS, STRICTNESS_OPTIONS } from '../types';
import type { CritiqueInput, FindingPillar } from '../types';

interface ProposalInputFormProps {
  input: CritiqueInput;
  round: number;
  isLoading: boolean;
  onChange: (next: CritiqueInput) => void;
  onSubmit: () => void;
  onLoadExample: () => void;
  onExitSecondRound?: () => void;
}

export function ProposalInputForm({
  input,
  round,
  isLoading,
  onChange,
  onSubmit,
  onLoadExample,
  onExitSecondRound,
}: ProposalInputFormProps) {
  const canSubmit = input.githubProposal.trim().length >= 20 && !isLoading;

  function updateField<K extends keyof CritiqueInput>(key: K, value: CritiqueInput[K]) {
    onChange({ ...input, [key]: value });
  }

  function togglePillar(pillar: FindingPillar) {
    const exists = input.pillars.includes(pillar);
    if (exists && input.pillars.length === 1) return;
    const next = exists
      ? input.pillars.filter((p) => p !== pillar)
      : [...input.pillars, pillar];
    updateField('pillars', next);
  }

  function handleFormSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (canSubmit) {
      onSubmit();
    }
  }

  return (
    <form
      onSubmit={handleFormSubmit}
      className="bg-white border border-[#E2E6EC] rounded-xl flex flex-col h-full"
    >
      <div className="px-6 py-5 border-b border-[#E2E6EC] flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold text-[#0F172A] tabular-nums">
            {round > 1 ? `Propuesta revisada · Ronda ${round}` : 'Propuesta de la IA de GitHub'}
          </h2>
          <p className="text-sm text-[#64748B] mt-0.5">
            {round > 1
              ? 'Pega la nueva respuesta que te dio la IA tras aplicar tus correcciones.'
              : 'Pega el plan, explicación o cambios que te propuso Copilot u otro agente.'}
          </p>
        </div>

        {round > 1 && onExitSecondRound ? (
          <button
            type="button"
            onClick={onExitSecondRound}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-[#475569] hover:text-[#0F172A] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Ronda 1</span>
          </button>
        ) : (
          <button
            type="button"
            onClick={onLoadExample}
            className="text-sm font-medium text-[#1D4ED8] hover:text-[#1E40AF] underline underline-offset-4 decoration-[#1D4ED8]/30 hover:decoration-[#1D4ED8] whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] rounded"
          >
            Cargar ejemplo
          </button>
        )}
      </div>

      <div className="px-6 py-6 flex flex-col gap-5 flex-1">
        {/* Repo + Diploma context */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="flex flex-col gap-1.5">
            <label htmlFor="repo-project" className="text-sm font-medium text-[#0F172A]">
              Repositorio o página
            </label>
            <input
              id="repo-project"
              type="text"
              value={input.repoOrProject}
              onChange={(e) => updateField('repoOrProject', e.target.value)}
              placeholder="usuario/mi-portafolio"
              className="w-full px-3 py-2.5 text-sm bg-[#F8FAFC] border border-[#CBD2DC] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] font-mono focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label htmlFor="diploma-context" className="text-sm font-medium text-[#0F172A]">
              Diploma que representa
            </label>
            <input
              id="diploma-context"
              type="text"
              value={input.diplomaContext}
              onChange={(e) => updateField('diplomaContext', e.target.value)}
              placeholder="Ej. Frontend, Ciberseguridad, Full Stack"
              className="w-full px-3 py-2.5 text-sm bg-[#F8FAFC] border border-[#CBD2DC] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
            />
          </div>
        </div>

        {/* Main paste box */}
        <div className="flex flex-col gap-2 flex-1">
          <div className="flex items-baseline justify-between gap-3">
            <label htmlFor="github-proposal" className="text-sm font-medium text-[#0F172A]">
              Qué te propuso la IA de GitHub
            </label>
            <span className="text-xs text-[#64748B] tabular-nums">
              {input.githubProposal.trim().length} / 12000
            </span>
          </div>
          <textarea
            id="github-proposal"
            rows={9}
            maxLength={12000}
            value={input.githubProposal}
            onChange={(e) => updateField('githubProposal', e.target.value)}
            placeholder="Pega aquí la respuesta de GitHub Copilot: lista de cambios, arquitectura sugerida, código HTML/JS/CSS o resumen del pull request…"
            className="w-full flex-1 min-h-[210px] px-3.5 py-3 text-[14px] leading-relaxed font-mono bg-[#F8FAFC] border border-[#CBD2DC] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8] resize-y"
          />
        </div>

        {/* Pillars */}
        <div className="flex flex-col gap-2">
          <span className="text-sm font-medium text-[#0F172A]">Pilares a auditar</span>
          <div className="grid grid-cols-3 gap-2">
            {PILLAR_OPTIONS.map((pillar) => {
              const active = input.pillars.includes(pillar.value);
              return (
                <button
                  key={pillar.value}
                  type="button"
                  aria-pressed={active}
                  onClick={() => togglePillar(pillar.value)}
                  className={`px-3 py-2.5 text-left rounded-lg border transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] ${
                    active
                      ? 'bg-[#EFF6FF] border-[#1D4ED8] text-[#1E3A8A]'
                      : 'bg-white border-[#E2E6EC] text-[#475569] hover:border-[#CBD2DC] hover:text-[#0F172A]'
                  }`}
                >
                  <span className="block text-sm font-medium">{pillar.label}</span>
                  <span className="block text-[11px] leading-snug text-[#64748B] mt-0.5 line-clamp-2">
                    {pillar.description}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Optional concern */}
        <div className="flex flex-col gap-1.5">
          <label htmlFor="current-concern" className="text-xs font-medium text-[#475569]">
            Tu duda o sospecha puntual (opcional)
          </label>
          <input
            id="current-concern"
            type="text"
            value={input.currentConcern}
            onChange={(e) => updateField('currentConcern', e.target.value)}
            placeholder="Ej. ¿Esto abre un riesgo XSS? ¿Se verá demasiado genérico para un portafolio?"
            className="w-full px-3 py-2 text-sm bg-[#F8FAFC] border border-[#CBD2DC] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
          />
        </div>

        {/* Strictness */}
        <div className="pt-2 border-t border-[#E2E6EC] flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <span className="text-xs font-medium text-[#475569]">Rigor de la crítica</span>
          <div className="grid grid-cols-3 gap-1 p-1 bg-[#F1F3F6] rounded-lg sm:w-[300px]">
            {STRICTNESS_OPTIONS.map((opt) => {
              const active = input.strictness === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => updateField('strictness', opt.value)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                    active
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {opt.label}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Submit bar */}
      <div className="px-6 py-4 bg-[#F8FAFC] border-t border-[#E2E6EC] rounded-b-xl flex items-center justify-between gap-4">
        <span className="text-xs text-[#64748B]">
          {input.githubProposal.trim().length < 20
            ? 'Pega al menos 20 caracteres de la propuesta para auditar.'
            : 'Se evaluarán fallos concretos y se redactará el contra-prompt.'}
        </span>

        <button
          type="submit"
          disabled={!canSubmit}
          className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] disabled:bg-[#94A3B8] disabled:cursor-not-allowed rounded-lg transition-colors duration-150 whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1D4ED8] focus-visible:ring-offset-2"
        >
          {isLoading ? (
            <>
              <Loader2 className="w-4 h-4 animate-spin" aria-hidden="true" />
              <span>Auditando…</span>
            </>
          ) : (
            <>
              <span>Criticar propuesta</span>
              <ArrowRight className="w-4 h-4" aria-hidden="true" />
            </>
          )}
        </button>
      </div>
    </form>
  );
}
