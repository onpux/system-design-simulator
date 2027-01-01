import { useCallback, useEffect, useRef, useState } from 'react';
import { Activity, RotateCcw } from 'lucide-react';
import { ArchitectureDiagram } from './components/ArchitectureDiagram.tsx';
import { ArchitectureDocsView } from './components/ArchitectureDocsView.tsx';
import { ControlsPanel } from './components/ControlsPanel.tsx';
import { MetricsPanel } from './components/MetricsPanel.tsx';
import { ProjectOverview } from './components/ProjectOverview.tsx';
import { TestsInfoView } from './components/TestsInfoView.tsx';
import { getPreset } from './engine/presets.ts';
import { ResilienceSimulator } from './engine/simulator.ts';
import type { ScenarioId, SimulationConfig } from './engine/types.ts';

type ActiveView = 'simulator' | 'architecture' | 'tests';

interface Snapshot {
  metrics: ReturnType<ResilienceSimulator['getMetrics']>;
  nodes: ReturnType<ResilienceSimulator['getNodeStates']>;
  dlq: ReturnType<ResilienceSimulator['getDlqEntries']>;
  events: ReturnType<ResilienceSimulator['getEvents']>;
}

function readSnapshot(sim: ResilienceSimulator): Snapshot {
  return {
    metrics: sim.getMetrics(),
    nodes: sim.getNodeStates(),
    dlq: sim.getDlqEntries(),
    events: sim.getEvents(),
  };
}

export function App() {
  const initialPreset = getPreset('normal');
  const simRef = useRef<ResilienceSimulator | null>(null);
  if (!simRef.current) {
    simRef.current = new ResilienceSimulator(initialPreset.config);
  }

  const [view, setView] = useState<ActiveView>('simulator');
  const [scenarioId, setScenarioId] = useState<ScenarioId>('normal');
  const [config, setConfig] = useState<SimulationConfig>(() => simRef.current!.getConfig());
  const [snapshot, setSnapshot] = useState<Snapshot>(() => readSnapshot(simRef.current!));
  const [running, setRunning] = useState(false);
  const [speedMs, setSpeedMs] = useState(450);

  const syncSnapshot = useCallback(() => {
    if (!simRef.current) return;
    setSnapshot(readSnapshot(simRef.current));
    setConfig(simRef.current.getConfig());
  }, []);

  const handleStep = useCallback(() => {
    if (!simRef.current) return;
    simRef.current.step();
    syncSnapshot();
  }, [syncSnapshot]);

  const handleReset = useCallback(() => {
    setRunning(false);
    if (!simRef.current) return;
    simRef.current.reset(simRef.current.getConfig());
    syncSnapshot();
  }, [syncSnapshot]);

  const handleSelectScenario = useCallback(
    (id: ScenarioId) => {
      setRunning(false);
      const preset = getPreset(id);
      setScenarioId(id);
      if (!simRef.current) return;
      simRef.current.reset(preset.config);
      syncSnapshot();
    },
    [syncSnapshot]
  );

  const handleConfigChange = useCallback(
    (partial: Partial<SimulationConfig>) => {
      if (!simRef.current) return;
      if (partial.seed !== undefined) {
        setRunning(false);
        simRef.current.reset({ ...simRef.current.getConfig(), ...partial });
      } else {
        simRef.current.updateLiveConfig(partial);
      }
      syncSnapshot();
    },
    [syncSnapshot]
  );

  const handleToggleDownstream = useCallback(() => {
    if (!simRef.current) return;
    const current = simRef.current.getConfig().downstreamDown;
    simRef.current.setDownstreamDown(!current);
    syncSnapshot();
  }, [syncSnapshot]);

  useEffect(() => {
    if (!running) return;
    const timer = window.setInterval(() => {
      if (!simRef.current) return;
      simRef.current.step();
      setSnapshot(readSnapshot(simRef.current));
    }, speedMs);
    return () => window.clearInterval(timer);
  }, [running, speedMs]);

  const navItems: Array<{ id: ActiveView; label: string }> = [
    { id: 'simulator', label: 'Simulador' },
    { id: 'architecture', label: 'Arquitectura' },
    { id: 'tests', label: 'Pruebas' },
  ];

  return (
    <div className="min-h-screen flex flex-col bg-canvas text-ink">
      {/* Strict 3-zone top bar */}
      <header className="sticky top-0 z-20 bg-surface/95 backdrop-blur border-b border-border-subtle">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 h-14 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2 shrink-0">
            <Activity className="w-4 h-4 text-accent" aria-hidden="true" />
            <span className="font-display font-semibold text-sm sm:text-base tracking-tight text-ink whitespace-nowrap">
              System Design Lab
            </span>
          </div>

          <nav aria-label="Navegación principal" className="flex items-center gap-1 sm:gap-2">
            {navItems.map((item) => {
              const active = view === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setView(item.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`h-8 px-2.5 sm:px-3 text-xs sm:text-sm font-medium rounded-md whitespace-nowrap shrink-0 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer ${
                    active
                      ? 'bg-accent-soft text-accent'
                      : 'text-ink-secondary hover:text-ink hover:bg-surface-muted'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <button
            type="button"
            onClick={handleReset}
            className="h-8 px-2.5 sm:px-3 text-xs sm:text-sm font-medium rounded-md inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 border border-border-strong bg-surface text-ink hover:bg-surface-muted transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span className="hidden sm:inline">Reiniciar</span>
          </button>
        </div>
      </header>

      <main className="flex-1 max-w-[1440px] w-full mx-auto px-4 sm:px-6 py-5 sm:py-6">
        {view === 'simulator' && (
          <div className="flex flex-col gap-5">
            <div className="flex flex-col gap-1">
              <h1 className="text-xl sm:text-2xl font-display font-semibold tracking-tight text-ink">
                Simulador de resiliencia de sistemas distribuidos
              </h1>
              <p className="text-sm text-ink-secondary max-w-3xl">
                Observa en tiempo real cómo interactúan Token Bucket, cola acotada, workers, Circuit Breaker, backoff con jitter, idempotencia y Dead Letter Queue con ejecución determinista.
              </p>
            </div>

            <div className="grid grid-cols-1 xl:grid-cols-[310px_minmax(0,1fr)] gap-5 items-start">
              <ControlsPanel
                scenarioId={scenarioId}
                config={config}
                running={running}
                speedMs={speedMs}
                onSelectScenario={handleSelectScenario}
                onConfigChange={handleConfigChange}
                onToggleRun={() => setRunning((prev) => !prev)}
                onStep={handleStep}
                onReset={handleReset}
                onToggleDownstream={handleToggleDownstream}
                onSpeedChange={setSpeedMs}
              />

              <div className="flex flex-col gap-5 min-w-0">
                <ArchitectureDiagram
                  nodes={snapshot.nodes}
                  metrics={snapshot.metrics}
                  config={config}
                />
                <MetricsPanel
                  metrics={snapshot.metrics}
                  nodes={snapshot.nodes}
                  dlqEntries={snapshot.dlq}
                  events={snapshot.events}
                />
              </div>
            </div>

            <ProjectOverview />
          </div>
        )}

        {view === 'architecture' && <ArchitectureDocsView />}
        {view === 'tests' && <TestsInfoView />}
      </main>

      <footer className="border-t border-border-subtle bg-surface">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-2 text-xs text-ink-muted">
          <span>
            Simulación discreta determinista con fines educativos; no sustituye pruebas de carga en infraestructura real.
          </span>
          <span className="font-mono tabular-nums">PRNG: Mulberry32 · Semilla {config.seed}</span>
        </div>
      </footer>
    </div>
  );
}

export default App;
