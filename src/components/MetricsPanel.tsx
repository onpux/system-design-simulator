import type { DlqEntry, NodeStatus, SimEvent, SimulationMetrics } from '../engine/types.ts';

interface MetricsPanelProps {
  metrics: SimulationMetrics;
  nodes: NodeStatus[];
  dlqEntries: DlqEntry[];
  events: SimEvent[];
}

function healthLabel(state: NodeStatus['state']): string {
  if (state === 'down') return '■ Caído';
  if (state === 'degraded') return '▲ Degradado';
  return '● Estable';
}

function healthTextClass(state: NodeStatus['state']): string {
  if (state === 'down') return 'text-[#991B1B] font-semibold';
  if (state === 'degraded') return 'text-[#92400E] font-semibold';
  return 'text-[#1E40AF] font-medium';
}

export function MetricsPanel({ metrics, nodes, dlqEntries, events }: MetricsPanelProps) {
  const kpis = [
    { label: 'Recibidas', value: metrics.received },
    { label: 'Procesadas', value: metrics.processed },
    { label: 'Rechazadas 429', value: metrics.rejected429 },
    { label: 'Desc. cola', value: metrics.discardedQueue },
    { label: 'Dup. bloqueados', value: metrics.duplicatesBlocked },
    { label: 'Dup. procesados', value: metrics.duplicatesProcessed },
    { label: 'Reintentos', value: metrics.retries },
    { label: 'DLQ', value: metrics.dlqCount },
    { label: 'p95 latencia', value: `${metrics.p95Latency} t` },
    { label: 'Circuit Breaker', value: metrics.breakerState },
  ];

  return (
    <div className="flex flex-col gap-5">
      {/* KPI strip with crisp hairline grid — zero nested pill soup */}
      <section aria-label="Métricas de simulación" className="bg-surface border border-border-subtle rounded-lg p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-ink">Métricas acumuladas</h2>
          <span className="text-xs font-mono text-ink-muted tabular-nums">
            Aceptadas: {metrics.accepted} · Cortocircuitos: {metrics.shortCircuited} · Fallos de intento: {metrics.failedAttempts}
          </span>
        </div>

        <dl className="grid grid-cols-2 sm:grid-cols-5 gap-x-4 gap-y-4 pt-3 border-t border-border-subtle">
          {kpis.map((item) => (
            <div key={item.label} className="flex flex-col gap-0.5 min-w-0">
              <dt className="text-[11px] font-medium uppercase tracking-wider text-ink-muted truncate">
                {item.label}
              </dt>
              <dd className="text-lg font-display font-semibold text-ink tabular-nums tracking-tight truncate">
                {item.value}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      {/* Node table + Event timeline side by side on desktop */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* Node status table */}
        <section aria-label="Estado de nodos" className="bg-surface border border-border-subtle rounded-lg p-4">
          <h2 className="text-sm font-semibold text-ink mb-3">Estado por componente</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border-strong text-ink-muted">
                  <th className="py-2 pr-3 font-semibold">Nodo</th>
                  <th className="py-2 pr-3 font-semibold">Salud</th>
                  <th className="py-2 pr-3 font-semibold">Estado</th>
                  <th className="py-2 font-semibold">Detalle</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle font-mono tabular-nums">
                {nodes.map((node) => (
                  <tr key={node.id}>
                    <td className="py-2 pr-3 font-sans font-medium text-ink whitespace-nowrap">
                      {node.name}
                    </td>
                    <td className={`py-2 pr-3 whitespace-nowrap ${healthTextClass(node.state)}`}>
                      {healthLabel(node.state)}
                    </td>
                    <td className="py-2 pr-3 text-ink whitespace-nowrap">{node.label}</td>
                    <td className="py-2 text-ink-secondary whitespace-nowrap">{node.detail}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Event timeline */}
        <section aria-label="Registro de eventos" className="bg-surface border border-border-subtle rounded-lg p-4 flex flex-col">
          <div className="flex items-baseline justify-between gap-2 mb-3">
            <h2 className="text-sm font-semibold text-ink">Eventos recientes</h2>
            <span className="text-xs font-mono text-ink-muted tabular-nums">
              Últimos {events.length}
            </span>
          </div>
          {events.length === 0 ? (
            <p className="text-xs text-ink-muted py-6 text-center">
              Sin eventos todavía. Pulsa «Iniciar» o «Paso» para avanzar la simulación.
            </p>
          ) : (
            <ol className="max-h-60 overflow-y-auto divide-y divide-border-subtle text-xs font-mono">
              {events.map((ev, idx) => (
                <li key={`${ev.tick}-${idx}`} className="py-1.5 flex gap-2.5 items-baseline">
                  <span className="text-ink-muted tabular-nums shrink-0 w-10">
                    t={ev.tick}
                  </span>
                  <span
                    className={
                      ev.level === 'error'
                        ? 'text-[#991B1B]'
                        : ev.level === 'warn'
                          ? 'text-[#92400E]'
                          : 'text-ink-secondary'
                    }
                  >
                    {ev.message}
                  </span>
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>

      {/* Dead Letter Queue table */}
      <section aria-label="Cola de mensajes muertos (DLQ)" className="bg-surface border border-border-subtle rounded-lg p-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
          <h2 className="text-sm font-semibold text-ink">Dead Letter Queue (DLQ)</h2>
          <span className="text-xs font-mono text-ink-muted tabular-nums">
            Total histórico: {metrics.dlqCount} (se muestran últimos {dlqEntries.length})
          </span>
        </div>

        {dlqEntries.length === 0 ? (
          <p className="text-xs text-ink-muted py-4">
            DLQ vacía. Solo llegan mensajes que agotan todos los reintentos (<code className="font-mono">max_attempts_exceeded</code>); los duplicados bloqueados por idempotencia se contabilizan por separado.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead>
                <tr className="border-b border-border-strong text-ink-muted font-sans">
                  <th className="py-2 pr-4 font-semibold">Mensaje</th>
                  <th className="py-2 pr-4 font-semibold">Clave idempotencia</th>
                  <th className="py-2 pr-4 font-semibold">Intentos</th>
                  <th className="py-2 pr-4 font-semibold">Tick</th>
                  <th className="py-2 font-semibold">Causa</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {dlqEntries.map((entry) => (
                  <tr key={`${entry.id}-${entry.failedAtTick}`}>
                    <td className="py-1.5 pr-4 text-ink font-medium">{entry.id}</td>
                    <td className="py-1.5 pr-4 text-ink-secondary">{entry.idempotencyKey}</td>
                    <td className="py-1.5 pr-4 text-ink">{entry.attempts}</td>
                    <td className="py-1.5 pr-4 text-ink-secondary">{entry.failedAtTick}</td>
                    <td className="py-1.5 text-[#991B1B]">{entry.cause}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
