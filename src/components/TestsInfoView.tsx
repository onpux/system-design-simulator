export function TestsInfoView() {
  const invariants = [
    {
      name: '1. Determinismo',
      detail: 'Dos instancias creadas con la misma semilla y configuración producen métricas idénticas tras N ticks.',
    },
    {
      name: '2. Rate Limiter (Token Bucket 429)',
      detail: 'Cuando el tráfico supera los tokens disponibles, el exceso se rechaza con contador rejected429 > 0.',
    },
    {
      name: '3. Backpressure de cola acotada',
      detail: 'queueDepth nunca supera queueCapacity; los excedentes incrementan discardedQueue.',
    },
    {
      name: '4. Ciclo completo del Circuit Breaker',
      detail: 'Verifica CLOSED → OPEN → HALF_OPEN → OPEN (sonda fallida) y finalmente HALF_OPEN → CLOSED al restaurar downstream.',
    },
    {
      name: '5. Reintentos y DLQ aislada',
      detail: 'Al agotar maxAttempts, el mensaje entra a DLQ con causa max_attempts_exceeded sin mezclarse con duplicatesBlocked.',
    },
    {
      name: '6. Deduplicación por idempotencia',
      detail: 'Con duplicados inyectados, activar idempotencia bloquea repeticiones; desactivarla permite duplicatesProcessed > 0.',
    },
    {
      name: '7. Saneamiento de entradas hostiles',
      detail: 'normalizeConfig acota NaN, Infinity, negativos y extremos dentro de límites seguros.',
    },
  ];

  const securityChecks = [
    'Cero innerHTML, dangerouslySetInnerHTML, eval() o new Function().',
    'Cero uso de Math.random(); toda aleatoriedad pasa por Mulberry32 sembrado.',
    'Cero dependencias CDN para lógica o visualización de datos.',
    'Workflow CI con permisos mínimos (contents: read) y persist-credentials: false.',
  ];

  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-8">
      <header className="flex flex-col gap-2 pb-4 border-b border-border-subtle">
        <h1 className="text-2xl sm:text-3xl font-display font-semibold tracking-tight text-ink">
          Pruebas e invariantes
        </h1>
        <p className="text-sm leading-relaxed text-ink-secondary max-w-2xl">
          El motor de simulación es puro (sin DOM ni red) y se valida con el runner nativo de Node.js 22.
        </p>
      </header>

      <section className="bg-surface border border-border-subtle rounded-lg p-5 flex flex-col gap-3">
        <h2 className="text-base font-semibold text-ink">Ejecución local</h2>
        <pre className="p-3 bg-canvas border border-border-subtle rounded-md text-xs font-mono text-ink overflow-x-auto">
          <code>node --test tests/simulator.test.ts</code>
        </pre>
        <p className="text-xs text-ink-muted">
          Las pruebas cubren exclusivamente <code className="font-mono">src/engine/simulator.ts</code> y <code className="font-mono">src/engine/prng.ts</code>. El flujo de CI ejecuta pruebas, verificación TypeScript (<code className="font-mono">npm run lint</code>) y compilación (<code className="font-mono">npm run build</code>).
        </p>
      </section>

      <section className="bg-surface border border-border-subtle rounded-lg divide-y divide-border-subtle">
        {invariants.map((item) => (
          <div key={item.name} className="p-4 flex flex-col gap-1">
            <h3 className="text-sm font-semibold text-ink">{item.name}</h3>
            <p className="text-sm text-ink-secondary leading-relaxed">{item.detail}</p>
          </div>
        ))}
      </section>

      <section className="bg-surface border border-border-subtle rounded-lg p-5 flex flex-col gap-2.5">
        <h2 className="text-base font-semibold text-ink">Invariantes de seguridad estática</h2>
        <ul className="list-disc pl-5 flex flex-col gap-1.5 text-sm text-ink-secondary leading-relaxed">
          {securityChecks.map((check) => (
            <li key={check}>{check}</li>
          ))}
        </ul>
      </section>
    </div>
  );
}
