# System Design Lab — Simulador de Resiliencia Distribuida

Aplicación web interactiva y determinista para observar cómo interactúan los mecanismos clásicos de resiliencia en sistemas distribuidos: **Token Bucket (HTTP 429)**, **cola acotada con backpressure**, **pool de workers**, **Circuit Breaker (`CLOSED` / `OPEN` / `HALF_OPEN`)**, **backoff exponencial con jitter**, **idempotencia** y **Dead Letter Queue (DLQ)**.

> Simulación discreta determinista con fines educativos; no sustituye pruebas de carga ni ingeniería del caos sobre infraestructura real.

## Arquitectura

El motor (`src/engine/`) está completamente desacoplado de React y del DOM, lo que permite reproducir escenarios exactos mediante una semilla PRNG de 32 bits (`Mulberry32`) y ejecutar pruebas unitarias directamente con `node --test`.

```mermaid
flowchart LR
  C[Cliente] --> RL[Rate Limiter\nToken Bucket]
  RL -->|429| R429((Rechazadas))
  RL --> ID[Idempotencia]
  ID -->|duplicado| BLK((Bloqueados))
  ID --> Q[Cola acotada]
  Q -->|llena| DROP((Descartadas))
  Q --> W[Workers]
  W --> CB[Circuit Breaker]
  CB --> D[Downstream]
  CB -->|fallo / OPEN| RT[Reintentos\nbackoff + jitter]
  RT --> Q
  RT -->|max_attempts_exceeded| DLQ[Dead Letter Queue]
```

### Máquina de estados del Circuit Breaker

```mermaid
stateDiagram-v2
  [*] --> CLOSED
  CLOSED --> OPEN: fallos consecutivos >= umbral
  OPEN --> HALF_OPEN: ventana de recuperación cumplida
  HALF_OPEN --> OPEN: sonda falla
  HALF_OPEN --> CLOSED: sonda exitosa
```

## Decisiones técnicas (ADRs)

- **ADR-01 — Motor puro separado de la UI:** `src/engine/simulator.ts` no depende de `window`, `document` ni temporizadores. La UI solo invoca `step()`, `reset()`, `updateLiveConfig()` y lee instantáneas.
- **ADR-02 — PRNG determinista (`Mulberry32`):** cero `Math.random()`. Dos ejecuciones con la misma semilla y configuración generan resultados idénticos bit a bit.
- **ADR-03 — Token Bucket frente a ventana fija:** evita el efecto de doble ráfaga en los bordes de ventana y expone explícitamente los rechazos `429`.
- **ADR-04 — DLQ aislada de idempotencia:** solo llegan mensajes que agotan `maxAttempts` (`max_attempts_exceeded`); los duplicados bloqueados se contabilizan en `duplicatesBlocked`.

## Escenarios integrados

1. **Operación normal:** flujo equilibrado, Circuit Breaker en `CLOSED`, DLQ vacía.
2. **Pico de tráfico / Flash sale:** activa `429` en el Rate Limiter y backpressure en la cola acotada.
3. **Caída del downstream:** permite pulsar *Restaurar downstream* para observar `OPEN → HALF_OPEN → CLOSED`.
4. **Tormenta de reintentos:** expone la diferencia entre reintentos inmediatos sin idempotencia frente a backoff con jitter e idempotencia activa.

## Ejecución local y pruebas

Requisitos: **Node.js 22+** (usa el runner nativo `node --test` con soporte TypeScript) y `npm`.

```bash
npm install
npm run dev      # Servidor Vite en http://localhost:3000
npm test         # Ejecuta los 7 invariantes en tests/simulator.test.ts
npm run lint     # Verificación estricta TypeScript (tsc --noEmit)
npm run build    # Compilación estática en dist/
```

## Límites explícitos

- Modelo discreto en memoria dentro de un solo proceso; no simula red real, latencia TCP ni fallos parciales entre múltiples réplicas.
- El conjunto de claves de idempotencia no implementa expiración TTL ni almacenamiento persistente en esta versión.
- La latencia `p95` se calcula sobre una ventana deslizante de las últimas 200 solicitudes completadas.

## Licencia

MIT — ver [`LICENSE`](./LICENSE).
