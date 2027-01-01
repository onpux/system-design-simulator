import { SCENARIO_PRESETS } from '../engine/presets.ts';

const PATTERNS = [
  {
    title: 'Rate Limiter (Token Bucket)',
    description:
      'Controla la entrada de tráfico mediante un depósito recargable de tokens. Cuando se agotan, responde con rechazo HTTP 429 para proteger los recursos internos.',
  },
  {
    title: 'Cola acotada y backpressure',
    description:
      'Mantiene un límite estricto de mensajes en espera para evitar consumo infinito de memoria; el exceso se descarta de forma explícita y medible.',
  },
  {
    title: 'Circuit Breaker (3 estados)',
    description:
      'Detecta fallos consecutivos en el servicio downstream, pasa de CLOSED a OPEN para cortar el tráfico rápido y valida la recuperación con una sola sonda en HALF_OPEN.',
  },
  {
    title: 'Reintentos, backoff con jitter y DLQ',
    description:
      'Espacia reintentos de forma exponencial con variación determinista para evitar tormentas de carga; al agotar el máximo de intentos, aísla el mensaje en la Dead Letter Queue.',
  },
  {
    title: 'Idempotencia y deduplicación',
    description:
      'Registra claves únicas para impedir que solicitudes repetidas se ejecuten dos veces, contabilizando los duplicados bloqueados aparte de los fallos en DLQ.',
  },
  {
    title: 'Ejecución 100 % determinista',
    description:
      'Usa un generador PRNG Mulberry32 sembrado (sin Math.random), de modo que cualquier escenario es reproducible bit a bit para estudio, depuración y pruebas.',
  },
];

export function ProjectOverview() {
  return (
    <section
      aria-labelledby="about-project-title"
      className="mt-2 pt-8 border-t border-border-subtle flex flex-col gap-6"
    >
      <div className="max-w-3xl flex flex-col gap-2">
        <span className="text-xs font-semibold uppercase tracking-wider text-accent">
          Acerca del proyecto
        </span>
        <h2
          id="about-project-title"
          className="text-xl sm:text-2xl font-display font-semibold tracking-tight text-ink"
        >
          ¿De qué trata System Design Lab?
        </h2>
        <p className="text-sm sm:text-base leading-relaxed text-ink-secondary">
          Es una herramienta web educativa para experimentar, paso a paso y sin levantar servidores externos, cómo sobrevive una arquitectura distribuida ante picos de tráfico, duplicados y caídas de dependencias. Está pensada como caso de estudio de ingeniería de software: separa un motor determinista puro de la interfaz visual y valida sus invariantes con pruebas unitarias automatizadas.
        </p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-x-6 gap-y-5 bg-surface border border-border-subtle rounded-lg p-5">
        {PATTERNS.map((item) => (
          <article key={item.title} className="flex flex-col gap-1">
            <h3 className="text-sm font-semibold text-ink">{item.title}</h3>
            <p className="text-xs sm:text-sm leading-relaxed text-ink-secondary">
              {item.description}
            </p>
          </article>
        ))}
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="text-sm font-semibold text-ink">
          Escenarios incluidos para explorar
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {SCENARIO_PRESETS.map((preset) => (
            <div
              key={preset.id}
              className="border-t-2 border-border-strong pt-2.5 flex flex-col gap-1"
            >
              <span className="text-sm font-semibold text-ink">{preset.name}</span>
              <p className="text-xs leading-relaxed text-ink-secondary">{preset.summary}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
