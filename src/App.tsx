import { useEffect, useState } from 'react';
import { TopBar } from './components/TopBar';
import { ProposalInputForm } from './components/ProposalInputForm';
import { CritiqueOutput } from './components/CritiqueOutput';
import { TemplatesView } from './components/TemplatesView';
import { LibraryView } from './components/LibraryView';
import { DEFAULT_EXAMPLE_INPUT } from './data/templates';
import type {
  ActiveView,
  CritiqueExample,
  CritiqueInput,
  CritiqueResult,
  ReviewStatus,
  SavedCritique,
} from './types';
import { generateId, loadSavedCritiques, persistSavedCritiques } from './utils';

const EMPTY_INPUT: CritiqueInput = {
  repoOrProject: '',
  diplomaContext: '',
  strictness: 'strict',
  pillars: ['seguridad', 'apariencia', 'criterio'],
  currentConcern: '',
  githubProposal: '',
};

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('audit');
  const [input, setInput] = useState<CritiqueInput>(EMPTY_INPUT);
  const [round, setRound] = useState(1);
  const [result, setResult] = useState<CritiqueResult | null>(null);
  const [activeSavedId, setActiveSavedId] = useState<string | null>(null);
  const [savedItems, setSavedItems] = useState<SavedCritique[]>(() => loadSavedCritiques());

  const [isLoading, setIsLoading] = useState(false);
  const [isRefiningPrompt, setIsRefiningPrompt] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  useEffect(() => {
    persistSavedCritiques(savedItems);
  }, [savedItems]);

  useEffect(() => {
    if (!notice) return;
    const timer = window.setTimeout(() => setNotice(null), 2800);
    return () => window.clearTimeout(timer);
  }, [notice]);

  async function handleCritique() {
    setIsLoading(true);
    setError(null);
    setActiveSavedId(null);

    try {
      const response = await fetch('/api/critique', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(input),
      });

      const payload = (await response.json()) as {
        critique?: CritiqueResult;
        error?: string;
      };

      if (!response.ok || !payload.critique) {
        throw new Error(payload.error || 'No se pudo procesar la auditoría técnica.');
      }

      setResult(payload.critique);
      setNotice(`Ronda ${round} auditada. Revisa los hallazgos y el contra-prompt.`);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Ocurrió un error al conectar con el servidor.'
      );
    } finally {
      setIsLoading(false);
    }
  }

  async function handleRefinePrompt(instruction: string) {
    if (!result) return;
    setIsRefiningPrompt(true);
    setError(null);

    try {
      const response = await fetch('/api/refine-prompt', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instruction,
          currentPrompt: result.githubFollowUpPrompt,
          critiqueTitle: result.title,
        }),
      });

      const payload = (await response.json()) as {
        refined?: { githubFollowUpPrompt: string; note: string };
        error?: string;
      };

      if (!response.ok || !payload.refined?.githubFollowUpPrompt) {
        throw new Error(payload.error || 'No se pudo ajustar el contra-prompt.');
      }

      setResult({
        ...result,
        githubFollowUpPrompt: payload.refined.githubFollowUpPrompt,
      });
      setNotice(payload.refined.note || 'Contra-prompt actualizado.');
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Ocurrió un error al ajustar el contra-prompt.'
      );
    } finally {
      setIsRefiningPrompt(false);
    }
  }

  function handleSaveCurrent() {
    if (!result) return;
    const now = new Date().toISOString();

    if (activeSavedId) {
      setSavedItems((prev) =>
        prev.map((item) =>
          item.id === activeSavedId
            ? { ...item, updatedAt: now, input: { ...input }, result: { ...result } }
            : item
        )
      );
      setNotice('Revisión actualizada en el Historial.');
      return;
    }

    const newItem: SavedCritique = {
      id: generateId(),
      round,
      createdAt: now,
      updatedAt: now,
      status: result.verdict === 'listo' ? 'Lista para merge' : 'Por corregir',
      input: { ...input },
      result: { ...result },
    };
    setSavedItems((prev) => [newItem, ...prev]);
    setActiveSavedId(newItem.id);
    setNotice('Revisión guardada en el Historial.');
  }

  function handleStartNextRound() {
    if (!result) return;
    const previousSummary = [
      `Veredicto anterior: ${result.verdict}`,
      result.verdictSummary,
      `Hallazgos clave previos: ${result.findings
        .slice(0, 5)
        .map((f) => `[${f.pillar}] ${f.title}`)
        .join('; ')}`,
    ].join('\n');

    setInput({
      ...input,
      githubProposal: '',
      currentConcern: '',
      previousVerdict: previousSummary,
    });
    setRound((r) => r + 1);
    setResult(null);
    setActiveSavedId(null);
    setError(null);
    setNotice(`Listo para evaluar la ronda ${round + 1}. Pega la nueva respuesta de GitHub.`);
  }

  function handleExitSecondRound() {
    setRound(1);
    setInput({ ...input, previousVerdict: undefined });
  }

  function handleNewCritique() {
    setInput(EMPTY_INPUT);
    setRound(1);
    setResult(null);
    setActiveSavedId(null);
    setError(null);
    setActiveView('audit');
  }

  function handleLoadDefaultExample() {
    setInput({ ...DEFAULT_EXAMPLE_INPUT, pillars: [...DEFAULT_EXAMPLE_INPUT.pillars] });
    setRound(1);
    setError(null);
    setActiveView('audit');
  }

  function handleUseExample(example: CritiqueExample) {
    setInput({
      repoOrProject: example.repoOrProject,
      diplomaContext: example.diplomaContext,
      strictness: example.strictness,
      pillars: [...example.pillars],
      currentConcern: example.currentConcern,
      githubProposal: example.githubProposal,
    });
    setRound(1);
    setResult(null);
    setActiveSavedId(null);
    setError(null);
    setActiveView('audit');
    setNotice(`Ejemplo cargado: ${example.title}`);
  }

  function handleOpenSaved(item: SavedCritique) {
    setInput({ ...item.input, pillars: [...item.input.pillars] });
    setRound(item.round);
    setResult({ ...item.result });
    setActiveSavedId(item.id);
    setError(null);
    setActiveView('audit');
  }

  function handleStatusChange(id: string, status: ReviewStatus) {
    const now = new Date().toISOString();
    setSavedItems((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status, updatedAt: now } : item))
    );
  }

  function handleDeleteSaved(id: string) {
    setSavedItems((prev) => prev.filter((item) => item.id !== id));
    if (activeSavedId === id) {
      setActiveSavedId(null);
    }
    setNotice('Revisión eliminada.');
  }

  return (
    <div className="min-h-screen flex flex-col bg-[#F6F7F9] text-[#0F172A]">
      <TopBar
        activeView={activeView}
        savedCount={savedItems.length}
        onNavigate={setActiveView}
        onNewCritique={handleNewCritique}
      />

      <main className="flex-1">
        {activeView === 'audit' && (
          <div className="max-w-[1440px] mx-auto px-5 sm:px-8 py-8 sm:py-10">
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 mb-8">
              <div className="max-w-2xl">
                <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] [text-wrap:balance]">
                  Critica las propuestas de la IA de GitHub antes de implementar
                </h1>
                <p className="mt-2.5 text-[15px] leading-relaxed text-[#475569]">
                  Pega lo que te propuso Copilot u otro agente para auditar seguridad, apariencia y
                  criterio de ingeniería en tus diplomas, y obtén un contra-prompt listo para
                  devolverle.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setActiveView('examples')}
                className="text-sm font-medium text-[#475569] hover:text-[#0F172A] underline underline-offset-4 decoration-[#CBD2DC] hover:decoration-[#0F172A] whitespace-nowrap shrink-0 self-start md:self-auto cursor-pointer"
              >
                Ver ejemplos
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
              <div className="lg:col-span-5 flex flex-col">
                <ProposalInputForm
                  input={input}
                  round={round}
                  isLoading={isLoading}
                  onChange={setInput}
                  onSubmit={handleCritique}
                  onLoadExample={handleLoadDefaultExample}
                  onExitSecondRound={handleExitSecondRound}
                />
              </div>

              <div className="lg:col-span-7 flex flex-col">
                <CritiqueOutput
                  input={input}
                  round={round}
                  result={result}
                  isLoading={isLoading}
                  isRefiningPrompt={isRefiningPrompt}
                  error={error}
                  isSaved={Boolean(activeSavedId)}
                  onUpdatePrompt={(nextPrompt) =>
                    setResult((prev) =>
                      prev ? { ...prev, githubFollowUpPrompt: nextPrompt } : prev
                    )
                  }
                  onRefinePrompt={handleRefinePrompt}
                  onSave={handleSaveCurrent}
                  onStartNextRound={handleStartNextRound}
                  onRetry={handleCritique}
                  onLoadExample={handleLoadDefaultExample}
                />
              </div>
            </div>
          </div>
        )}

        {activeView === 'examples' && <TemplatesView onUseExample={handleUseExample} />}

        {activeView === 'history' && (
          <LibraryView
            items={savedItems}
            onOpen={handleOpenSaved}
            onStatusChange={handleStatusChange}
            onDelete={handleDeleteSaved}
            onGoAudit={() => setActiveView('audit')}
          />
        )}
      </main>

      <footer className="border-t border-[#E2E6EC] bg-white">
        <div className="max-w-[1440px] mx-auto px-5 sm:px-8 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-[#64748B]">
          <span>Reforma · Revisión crítica para propuestas de IA en GitHub</span>
          <span>Las revisiones guardadas se almacenan localmente en tu navegador.</span>
        </div>
      </footer>

      {notice && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 px-4 py-2.5 text-sm font-medium text-white bg-[#0F172A] rounded-lg shadow-lg"
        >
          {notice}
        </div>
      )}
    </div>
  );
}
