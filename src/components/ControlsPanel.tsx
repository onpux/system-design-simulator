import { Pause, Play, Power, RotateCcw, StepForward } from 'lucide-react';
import { SCENARIO_PRESETS } from '../engine/presets.ts';
import { CONFIG_LIMITS } from '../engine/simulator.ts';
import type { ScenarioId, SimulationConfig } from '../engine/types.ts';

interface ControlsPanelProps {
  scenarioId: ScenarioId;
  config: SimulationConfig;
  running: boolean;
  speedMs: number;
  onSelectScenario: (id: ScenarioId) => void;
  onConfigChange: (partial: Partial<SimulationConfig>) => void;
  onToggleRun: () => void;
  onStep: () => void;
  onReset: () => void;
  onToggleDownstream: () => void;
  onSpeedChange: (ms: number) => void;
}

export function ControlsPanel({
  scenarioId,
  config,
  running,
  speedMs,
  onSelectScenario,
  onConfigChange,
  onToggleRun,
  onStep,
  onReset,
  onToggleDownstream,
  onSpeedChange,
}: ControlsPanelProps) {
  const activePreset = SCENARIO_PRESETS.find((p) => p.id === scenarioId) ?? SCENARIO_PRESETS[0];

  return (
    <aside
      aria-label="Controles de simulación"
      className="bg-surface border border-border-subtle rounded-lg p-4 flex flex-col gap-5"
    >
      {/* Scenario preset selector */}
      <div className="flex flex-col gap-2">
        <label htmlFor="scenario-select" className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
          Escenario
        </label>
        <select
          id="scenario-select"
          value={scenarioId}
          onChange={(e) => onSelectScenario(e.target.value as ScenarioId)}
          className="w-full h-9 px-2.5 text-sm bg-canvas border border-border-strong rounded-md text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          {SCENARIO_PRESETS.map((preset) => (
            <option key={preset.id} value={preset.id}>
              {preset.name}
            </option>
          ))}
        </select>
        <p className="text-xs leading-relaxed text-ink-secondary">
          {activePreset.summary}
        </p>
        <p className="text-xs leading-relaxed text-ink-muted">
          <span className="font-semibold text-ink">Qué observar:</span> {activePreset.whatToWatch}
        </p>
      </div>

      {/* Execution controls */}
      <div className="flex flex-col gap-2 pt-3 border-t border-border-subtle">
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
          Ejecución
        </span>
        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onToggleRun}
            className="h-9 px-3 rounded-md text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 bg-accent text-white hover:bg-accent-hover transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-accent cursor-pointer"
          >
            {running ? <Pause className="w-3.5 h-3.5" aria-hidden="true" /> : <Play className="w-3.5 h-3.5" aria-hidden="true" />}
            {running ? 'Pausar' : 'Iniciar'}
          </button>
          <button
            type="button"
            onClick={onStep}
            disabled={running}
            className="h-9 px-3 rounded-md text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 border border-border-strong bg-surface text-ink hover:bg-surface-muted disabled:opacity-45 disabled:cursor-not-allowed transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
          >
            <StepForward className="w-3.5 h-3.5" aria-hidden="true" />
            Paso
          </button>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <button
            type="button"
            onClick={onReset}
            className="h-9 px-3 rounded-md text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 border border-border-subtle bg-canvas text-ink-secondary hover:text-ink hover:border-border-strong transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            Reiniciar
          </button>
          <select
            aria-label="Velocidad de simulación"
            value={speedMs}
            onChange={(e) => onSpeedChange(Number(e.target.value))}
            className="h-9 px-2 text-xs font-mono bg-canvas border border-border-subtle rounded-md text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <option value={800}>0.5× (800 ms)</option>
            <option value={450}>1× (450 ms)</option>
            <option value={200}>2× (200 ms)</option>
          </select>
        </div>

        <button
          type="button"
          onClick={onToggleDownstream}
          className={`h-9 px-3 rounded-md text-sm font-medium inline-flex items-center justify-center gap-1.5 whitespace-nowrap shrink-0 border transition-colors focus:outline-none focus-visible:ring-2 cursor-pointer ${
            config.downstreamDown
              ? 'border-[#B91C1C] bg-[#FEF2F2] text-[#991B1B] hover:bg-[#FEE2E2] focus-visible:ring-[#B91C1C]'
              : 'border-border-strong bg-surface text-ink hover:bg-surface-muted focus-visible:ring-accent'
          }`}
        >
          <Power className="w-3.5 h-3.5" aria-hidden="true" />
          {config.downstreamDown ? 'Restaurar downstream' : 'Tumbar downstream'}
        </button>
      </div>

      {/* Numeric parameters */}
      <div className="flex flex-col gap-3.5 pt-3 border-t border-border-subtle">
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
          Parámetros en vivo
        </span>

        <RangeControl
          id="ctrl-arrival"
          label="Tráfico (req/tick)"
          value={config.arrivalRate}
          min={CONFIG_LIMITS.arrivalRate.min}
          max={CONFIG_LIMITS.arrivalRate.max}
          step={1}
          onChange={(v) => onConfigChange({ arrivalRate: v })}
        />

        <RangeControl
          id="ctrl-queue"
          label="Capacidad cola"
          value={config.queueCapacity}
          min={CONFIG_LIMITS.queueCapacity.min}
          max={CONFIG_LIMITS.queueCapacity.max}
          step={1}
          onChange={(v) => onConfigChange({ queueCapacity: v })}
        />

        <RangeControl
          id="ctrl-bucket"
          label="Capacidad bucket"
          value={config.bucketCapacity}
          min={CONFIG_LIMITS.bucketCapacity.min}
          max={CONFIG_LIMITS.bucketCapacity.max}
          step={1}
          onChange={(v) => onConfigChange({ bucketCapacity: v })}
        />

        <RangeControl
          id="ctrl-workers"
          label="Workers"
          value={config.workerCount}
          min={CONFIG_LIMITS.workerCount.min}
          max={CONFIG_LIMITS.workerCount.max}
          step={1}
          onChange={(v) => onConfigChange({ workerCount: v })}
        />

        <RangeControl
          id="ctrl-fail-prob"
          label="Prob. de fallo"
          value={config.failureProbability}
          min={CONFIG_LIMITS.failureProbability.min}
          max={CONFIG_LIMITS.failureProbability.max}
          step={0.05}
          format={(v) => `${Math.round(v * 100)}%`}
          onChange={(v) => onConfigChange({ failureProbability: v })}
        />

        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-1">
            <label htmlFor="ctrl-attempts" className="text-xs font-medium text-ink-secondary">
              Max intentos
            </label>
            <input
              id="ctrl-attempts"
              type="number"
              min={CONFIG_LIMITS.maxAttempts.min}
              max={CONFIG_LIMITS.maxAttempts.max}
              value={config.maxAttempts}
              onChange={(e) => onConfigChange({ maxAttempts: Number(e.target.value) })}
              className="h-8 px-2 text-xs font-mono tabular-nums bg-canvas border border-border-strong rounded-md text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </div>
          <div className="flex flex-col gap-1">
            <label htmlFor="ctrl-seed" className="text-xs font-medium text-ink-secondary">
              Semilla PRNG
            </label>
            <input
              id="ctrl-seed"
              type="number"
              min={0}
              max={999999}
              value={config.seed}
              onChange={(e) => onConfigChange({ seed: Number(e.target.value) })}
              className="h-8 px-2 text-xs font-mono tabular-nums bg-canvas border border-border-strong rounded-md text-ink focus:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            />
          </div>
        </div>
      </div>

      {/* Resilience toggles */}
      <div className="flex flex-col gap-2.5 pt-3 border-t border-border-subtle">
        <span className="text-xs font-semibold uppercase tracking-wider text-ink-secondary">
          Mecanismos
        </span>

        <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={config.useBackoff}
            onChange={(e) => onConfigChange({ useBackoff: e.target.checked })}
            className="w-4 h-4 rounded border-border-strong text-accent focus:ring-accent"
          />
          Backoff exponencial con jitter
        </label>

        <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={config.idempotencyEnabled}
            onChange={(e) => onConfigChange({ idempotencyEnabled: e.target.checked })}
            className="w-4 h-4 rounded border-border-strong text-accent focus:ring-accent"
          />
          Idempotencia habilitada
        </label>

        <label className="flex items-center gap-2 text-sm text-ink cursor-pointer">
          <input
            type="checkbox"
            checked={config.injectDuplicates}
            onChange={(e) => onConfigChange({ injectDuplicates: e.target.checked })}
            className="w-4 h-4 rounded border-border-strong text-accent focus:ring-accent"
          />
          Inyectar duplicados ({Math.round(config.duplicateChance * 100)}%)
        </label>
      </div>
    </aside>
  );
}

function RangeControl({
  id,
  label,
  value,
  min,
  max,
  step,
  format,
  onChange,
}: {
  id: string;
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  format?: (val: number) => string;
  onChange: (val: number) => void;
}) {
  return (
    <div className="flex flex-col gap-1">
      <div className="flex items-center justify-between gap-2">
        <label htmlFor={id} className="text-xs font-medium text-ink-secondary">
          {label}
        </label>
        <output htmlFor={id} className="text-xs font-mono font-medium text-ink tabular-nums">
          {format ? format(value) : value}
        </output>
      </div>
      <input
        id={id}
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="w-full accent-[#1D4ED8] cursor-pointer"
      />
    </div>
  );
}
