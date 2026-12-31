export function ArchitectureDocsView() {
  const adrs = [
    {
      id: 'ADR-01',
      title: 'Separación estricta entre motor puro y capa React',
      decision:
        'Todo el estado y la lógica de ticks viven en src/engine/simulator.ts sin referencias a window, document ni temporizadores.',
      tradeoff:
        'Requiere sincronizar instantáneas inmutables hacia la interfaz, pero permite probar los 7 invariantes directamente con node --test.',
    },
    {
      id: 'ADR-02',
      title: 'PRNG determinista Mulberry32 en lugar de Math.random()',
      decision:
        'Cada instancia recibe una semilla numérica que alimenta un generador de 32 bits reproducible (createPrng).',
      tradeoff:
        'No es criptográficamente seguro ni pretende serlo; a cambio, dos ejecuciones con la misma semilla producen métricas idénticas bit a bit.',
    },
    {
      id: 'ADR-03',
      title: 'Token Bucket frente a ventana fija',
      decision:
        'El Rate Limiter acumula tokens hasta bucketCapacity y recarga bucketRefillRate por tick.',
      tradeoff:
        'Evita el efecto de doble ráfaga en los bordes de ventana y modela de forma explícita los rechazos HTTP 429.',
    },
    {
      id: 'ADR-04',
      title: 'Backoff exponencial con jitter y DLQ estrictamente separada',
      decision:
        'Los reintentos programan un retraso exponencial acotado con jitter sembrado; solo al agotar maxAttempts el mensaje pasa a DLQ.',
      tradeoff:
        'Los duplicados bloqueados por idempotencia se cuentan aparte (duplicatesBlocked) para no distorsionar la salud de la DLQ.',
    },
  ];

  const limits = [
    'Es una simulación discreta por ticks en un único proceso de navegador; no hay red real ni concurrencia distribuida entre nodos.',
    'La cola y el conjunto de claves de idempotencia no usan persistencia en disco ni expiración TTL configurable en esta versión.',
    'La latencia p95 se calcula sobre una ventana deslizante de las últimas 200 solicitudes completadas.',
    'No sustituye pruebas de carga reales (k6, Locust, Vegeta) ni ingeniería del caos sobre infraestructura productiva.',
  ];

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-8">
      <header className="flex flex-col gap-2 pb-4 border-b border-border-subtle">
        <h1 className="text-2xl sm:text-3xl font-display font-semibold tracking-tight text-ink">
          Arquitectura y decisiones técnicas
        </h1>
        <p className="text-sm leading-relaxed text-ink-secondary max-w-2xl">
          Diseño del motor determinista, máquina de estados del Circuit Breaker, decisiones de compromiso (ADRs) y límites explícitos del modelo.
        </p>
      </header>

      {/* Circuit Breaker state machine SVG */}
      <section className="bg-surface border border-border-subtle rounded-lg p-5 flex flex-col gap-3">
        <h2 className="text-base font-semibold text-ink">Máquina de estados del Circuit Breaker</h2>
        <div className="overflow-x-auto">
          <svg
            viewBox="0 0 760 190"
            className="w-full min-w-[560px] h-auto block"
            role="img"
            aria-label="Transiciones del Circuit Breaker entre CLOSED, OPEN y HALF_OPEN"
          >
            <defs>
              <marker id="cb-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#475569" />
              </marker>
            </defs>

            <rect x={30} y={62} width={170} height={62} rx={8} fill="#EFF6FF" stroke="#1E3A8A" strokeWidth={1.6} />
            <text x={115} y={90} textAnchor="middle" fill="#1E3A8A" fontSize={13} fontWeight={700} fontFamily="JetBrains Mono, ui-monospace, monospace">
              CLOSED
            </text>
            <text x={115} y={109} textAnchor="middle" fill="#475569" fontSize={11} fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
              Tráfico normal
            </text>

            <rect x={295} y={62} width={170} height={62} rx={8} fill="#FEF2F2" stroke="#B91C1C" strokeWidth={1.6} strokeDasharray="4 3" />
            <text x={380} y={90} textAnchor="middle" fill="#991B1B" fontSize={13} fontWeight={700} fontFamily="JetBrains Mono, ui-monospace, monospace">
              OPEN
            </text>
            <text x={380} y={109} textAnchor="middle" fill="#475569" fontSize={11} fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
              Cortocircuito rápido
            </text>

            <rect x={560} y={62} width={170} height={62} rx={8} fill="#FFFBEB" stroke="#B45309" strokeWidth={1.6} strokeDasharray="6 3" />
            <text x={645} y={90} textAnchor="middle" fill="#92400E" fontSize={13} fontWeight={700} fontFamily="JetBrains Mono, ui-monospace, monospace">
              HALF_OPEN
            </text>
            <text x={645} y={109} textAnchor="middle" fill="#475569" fontSize={11} fontFamily="Plus Jakarta Sans, system-ui, sans-serif">
              1 sonda permitida
            </text>

            {/* CLOSED -> OPEN */}
            <line x1={200} y1={93} x2={290} y2={93} stroke="#475569" strokeWidth={1.6} markerEnd="url(#cb-arrow)" />
            <text x={245} y={83} textAnchor="middle" fill="#475569" fontSize={10.5} fontFamily="JetBrains Mono, ui-monospace, monospace">
              fallos ≥ umbral
            </text>

            {/* OPEN -> HALF_OPEN */}
            <line x1={465} y1={93} x2={555} y2={93} stroke="#475569" strokeWidth={1.6} markerEnd="url(#cb-arrow)" />
            <text x={510} y={83} textAnchor="middle" fill="#475569" fontSize={10.5} fontFamily="JetBrains Mono, ui-monospace, monospace">
              ventana cumplida
            </text>

            {/* HALF_OPEN -> OPEN (probe fails) */}
            <path d="M 645 62 Q 512 12 380 58" fill="none" stroke="#B91C1C" strokeWidth={1.5} strokeDasharray="5 3" markerEnd="url(#cb-arrow)" />
            <text x={512} y={28} textAnchor="middle" fill="#991B1B" fontSize={10.5} fontFamily="JetBrains Mono, ui-monospace, monospace">
              sonda falla → OPEN
            </text>

            {/* HALF_OPEN -> CLOSED (probe succeeds) */}
            <path d="M 645 124 Q 380 186 115 128" fill="none" stroke="#1E3A8A" strokeWidth={1.5} markerEnd="url(#cb-arrow)" />
            <text x={380} y={176} textAnchor="middle" fill="#1E3A8A" fontSize={10.5} fontFamily="JetBrains Mono, ui-monospace, monospace">
              sonda exitosa → CLOSED (reinicia contador)
            </text>
          </svg>
        </div>
      </section>

      {/* ADRs */}
      <section className="flex flex-col gap-3">
        <h2 className="text-base font-semibold text-ink">Registro de decisiones (ADRs)</h2>
        <div className="divide-y divide-border-subtle bg-surface border border-border-subtle rounded-lg">
          {adrs.map((adr) => (
            <article key={adr.id} className="p-4 flex flex-col gap-1.5">
              <div className="flex items-baseline gap-2.5">
                <span className="text-xs font-mono font-semibold text-accent">{adr.id}</span>
                <h3 className="text-sm font-semibold text-ink">{adr.title}</h3>
              </div>
              <p className="text-sm text-ink-secondary leading-relaxed">{adr.decision}</p>
              <p className="text-xs text-ink-muted leading-relaxed">
                <span className="font-semibold text-ink-secondary">Compromiso:</span> {adr.tradeoff}
              </p>
            </article>
          ))}
        </div>
      </section>

      {/* Honest limitations */}
      <section className="bg-surface border border-border-subtle rounded-lg p-5 flex flex-col gap-2.5">
        <h2 className="text-base font-semibold text-ink">Límites explícitos</h2>
        <ul className="list-disc pl-5 flex flex-col gap-1.5 text-sm text-ink-secondary leading-relaxed">
          {limits.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
