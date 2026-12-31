import type { NodeHealth, NodeStatus, SimulationConfig, SimulationMetrics } from '../engine/types.ts';

interface ArchitectureDiagramProps {
  nodes: NodeStatus[];
  metrics: SimulationMetrics;
  config: SimulationConfig;
}

const NODE_STYLE: Record<NodeHealth, { fill: string; stroke: string; badgeFill: string; badgeText: string; dash?: string }> = {
  ok: {
    fill: '#FFFFFF',
    stroke: '#1E3A8A',
    badgeFill: '#EFF6FF',
    badgeText: '#1E40AF',
  },
  degraded: {
    fill: '#FFFBEB',
    stroke: '#B45309',
    badgeFill: '#FEF3C7',
    badgeText: '#92400E',
    dash: '6 3',
  },
  down: {
    fill: '#FEF2F2',
    stroke: '#B91C1C',
    badgeFill: '#FEE2E2',
    badgeText: '#991B1B',
    dash: '3 3',
  },
};

function findNode(nodes: NodeStatus[], id: NodeStatus['id']): NodeStatus {
  return (
    nodes.find((n) => n.id === id) ?? {
      id,
      name: id,
      state: 'ok',
      label: 'OK',
      detail: '',
    }
  );
}

function DiagramNode({
  x,
  y,
  w,
  h,
  node,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  node: NodeStatus;
}) {
  const s = NODE_STYLE[node.state];
  const statePrefix = node.state === 'ok' ? '● ' : node.state === 'degraded' ? '▲ ' : '■ ';

  return (
    <g>
      <rect
        x={x}
        y={y}
        width={w}
        height={h}
        rx={8}
        fill={s.fill}
        stroke={s.stroke}
        strokeWidth={node.state === 'ok' ? 1.5 : 2}
        strokeDasharray={s.dash}
      />
      <text
        x={x + 12}
        y={y + 24}
        fill="#0F172A"
        fontSize={12.5}
        fontWeight={600}
        fontFamily="Plus Jakarta Sans, system-ui, sans-serif"
      >
        {node.name}
      </text>
      <rect
        x={x + 12}
        y={y + 34}
        width={w - 24}
        height={22}
        rx={4}
        fill={s.badgeFill}
      />
      <text
        x={x + 18}
        y={y + 49}
        fill={s.badgeText}
        fontSize={11}
        fontWeight={600}
        fontFamily="JetBrains Mono, ui-monospace, monospace"
      >
        {statePrefix}
        {node.label}
      </text>
      <text
        x={x + 12}
        y={y + 74}
        fill="#475569"
        fontSize={11}
        fontFamily="JetBrains Mono, ui-monospace, monospace"
      >
        {node.detail}
      </text>
    </g>
  );
}

export function ArchitectureDiagram({ nodes, metrics, config }: ArchitectureDiagramProps) {
  const client = findNode(nodes, 'client');
  const limiter = findNode(nodes, 'rate-limiter');
  const queue = findNode(nodes, 'queue');
  const workers = findNode(nodes, 'workers');
  const breaker = findNode(nodes, 'circuit-breaker');
  const downstream = findNode(nodes, 'downstream');
  const dlq = findNode(nodes, 'dlq');

  const breakerOpen = metrics.breakerState === 'OPEN';
  const queueFillRatio = Math.min(1, metrics.queueDepth / Math.max(1, config.queueCapacity));
  const tokenFillRatio = Math.min(1, metrics.tokensAvailable / Math.max(1, config.bucketCapacity));

  return (
    <div className="w-full overflow-x-auto bg-surface border border-border-subtle rounded-lg p-3 sm:p-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2 mb-3">
        <h2 className="text-sm font-semibold text-ink">
          Topología en vivo
        </h2>
        <p className="text-xs font-mono text-ink-secondary tabular-nums">
          Tick {metrics.tick} · {metrics.breakerState} · En espera de reintento: {metrics.retryWaiting}
        </p>
      </div>

      <svg
        viewBox="0 0 1040 300"
        className="w-full min-w-[740px] h-auto block"
        role="img"
        aria-labelledby="sim-diagram-title sim-diagram-desc"
      >
        <title id="sim-diagram-title">Diagrama interactivo de resiliencia de sistemas distribuidos</title>
        <desc id="sim-diagram-desc">
          Flujo desde Cliente hacia Rate Limiter, Cola acotada, Workers, Circuit Breaker y Downstream, con rutas de retorno de reintentos y descarga hacia la Dead Letter Queue.
        </desc>

        <defs>
          <marker id="arrow-main" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
          </marker>
          <marker id="arrow-warn" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#B45309" />
          </marker>
          <marker id="arrow-down" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
            <path d="M 0 1 L 10 5 L 0 9 z" fill="#B91C1C" />
          </marker>
        </defs>

        {/* Primary horizontal connections */}
        <line x1="152" y1="88" x2="180" y2="88" stroke="#475569" strokeWidth={1.75} markerEnd="url(#arrow-main)" />
        <line x1="332" y1="88" x2="360" y2="88" stroke="#475569" strokeWidth={1.75} markerEnd="url(#arrow-main)" />
        <line x1="512" y1="88" x2="540" y2="88" stroke="#475569" strokeWidth={1.75} markerEnd="url(#arrow-main)" />
        <line x1="692" y1="88" x2="720" y2="88" stroke="#475569" strokeWidth={1.75} markerEnd="url(#arrow-main)" />
        <line
          x1="872"
          y1="88"
          x2="896"
          y2="88"
          stroke={breakerOpen ? '#B91C1C' : '#475569'}
          strokeWidth={1.75}
          strokeDasharray={breakerOpen ? '4 4' : undefined}
          markerEnd={breakerOpen ? 'url(#arrow-down)' : 'url(#arrow-main)'}
        />

        {/* Nodes row */}
        <DiagramNode x={12} y={40} w={140} h={92} node={client} />
        <DiagramNode x={184} y={40} w={148} h={92} node={limiter} />
        <DiagramNode x={364} y={40} w={148} h={92} node={queue} />
        <DiagramNode x={544} y={40} w={148} h={92} node={workers} />
        <DiagramNode x={724} y={40} w={148} h={92} node={breaker} />
        <DiagramNode x={900} y={40} w={128} h={92} node={downstream} />

        {/* Mini capacity bars under Rate Limiter and Queue */}
        <g>
          <rect x={184} y={142} width={148} height={6} rx={3} fill="#E2E6EC" />
          <rect
            x={184}
            y={142}
            width={Math.round(148 * tokenFillRatio)}
            height={6}
            rx={3}
            fill={tokenFillRatio > 0.25 ? '#1D4ED8' : '#B45309'}
          />
          <text x={184} y={162} fill="#64748B" fontSize={10.5} fontFamily="JetBrains Mono, ui-monospace, monospace">
            429 rech.: {metrics.rejected429}
          </text>
        </g>

        <g>
          <rect x={364} y={142} width={148} height={6} rx={3} fill="#E2E6EC" />
          <rect
            x={364}
            y={142}
            width={Math.round(148 * queueFillRatio)}
            height={6}
            rx={3}
            fill={queueFillRatio >= 0.9 ? '#B91C1C' : queueFillRatio >= 0.6 ? '#B45309' : '#1D4ED8'}
          />
          <text x={364} y={162} fill="#64748B" fontSize={10.5} fontFamily="JetBrains Mono, ui-monospace, monospace">
            Descartadas: {metrics.discardedQueue}
          </text>
        </g>

        {/* Retry feedback arc from Circuit Breaker back to Queue */}
        <path
          d="M 798 132 L 798 238 L 438 238 L 438 140"
          fill="none"
          stroke="#B45309"
          strokeWidth={1.6}
          strokeDasharray="6 4"
          markerEnd="url(#arrow-warn)"
        />
        <rect x={515} y={224} width={220} height={26} rx={4} fill="#FFFBEB" stroke="#F59E0B" strokeWidth={1} />
        <text
          x={625}
          y={241}
          textAnchor="middle"
          fill="#92400E"
          fontSize={11}
          fontWeight={600}
          fontFamily="JetBrains Mono, ui-monospace, monospace"
        >
          Reintentos ({metrics.retries}) · {config.useBackoff ? 'backoff+jitter' : 'inmediato'}
        </text>

        {/* DLQ branch from Circuit Breaker / retries exhaustion */}
        <path
          d="M 798 238 L 876 238"
          fill="none"
          stroke="#B91C1C"
          strokeWidth={1.6}
          markerEnd="url(#arrow-down)"
        />
        <DiagramNode x={880} y={192} w={148} h={92} node={dlq} />

        {/* Short-circuit note when OPEN */}
        {breakerOpen ? (
          <g>
            <rect x={718} y={6} width={160} height={24} rx={4} fill="#FEE2E2" stroke="#B91C1C" strokeWidth={1} />
            <text
              x={798}
              y={22}
              textAnchor="middle"
              fill="#991B1B"
              fontSize={10.5}
              fontWeight={600}
              fontFamily="JetBrains Mono, ui-monospace, monospace"
            >
              Cortocircuito: {metrics.shortCircuited}
            </text>
          </g>
        ) : (
          <text
            x={964}
            y={24}
            textAnchor="middle"
            fill="#64748B"
            fontSize={10.5}
            fontFamily="JetBrains Mono, ui-monospace, monospace"
          >
            OK: {metrics.processed}
          </text>
        )}

        {/* Idempotency annotation */}
        <text
          x={258}
          y={28}
          textAnchor="middle"
          fill="#475569"
          fontSize={10.5}
          fontFamily="JetBrains Mono, ui-monospace, monospace"
        >
          Idemp.: {config.idempotencyEnabled ? 'ON' : 'OFF'} (bloq. {metrics.duplicatesBlocked})
        </text>

        {/* Legend bottom-left */}
        <g transform="translate(12, 212)">
          <text x={0} y={14} fill="#64748B" fontSize={10.5} fontWeight={600} fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
            Leyenda (color + símbolo + trazo)
          </text>
          <rect x={0} y={24} width={14} height={14} rx={3} fill="#FFFFFF" stroke="#1E3A8A" strokeWidth={1.5} />
          <text x={20} y={35} fill="#475569" fontSize={10.5} fontFamily="JetBrains Mono, ui-monospace, monospace">
            ● Estable
          </text>
          <rect x={92} y={24} width={14} height={14} rx={3} fill="#FFFBEB" stroke="#B45309" strokeWidth={1.5} strokeDasharray="3 2" />
          <text x={112} y={35} fill="#475569" fontSize={10.5} fontFamily="JetBrains Mono, ui-monospace, monospace">
            ▲ Degradado
          </text>
          <rect x={198} y={24} width={14} height={14} rx={3} fill="#FEF2F2" stroke="#B91C1C" strokeWidth={1.5} strokeDasharray="2 2" />
          <text x={218} y={35} fill="#475569" fontSize={10.5} fontFamily="JetBrains Mono, ui-monospace, monospace">
            ■ Caído / OPEN
          </text>
        </g>
      </svg>
    </div>
  );
}
