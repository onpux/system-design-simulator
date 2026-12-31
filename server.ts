import 'dotenv/config';
import express from 'express';
import type { Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === 'production';

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
});

const CRITIQUE_SCHEMA = {
  type: 'object',
  properties: {
    title: {
      type: 'string',
      description: 'Título técnico breve y claro de la revisión en español.',
    },
    verdict: {
      type: 'string',
      enum: ['replantear', 'ajustar', 'listo'],
      description:
        'replantear = tiene fallos graves o enfoque incorrecto antes de tocar código; ajustar = buena base pero requiere correcciones concretas; listo = sólido para implementar con mejoras menores.',
    },
    verdictSummary: {
      type: 'string',
      description:
        'Diagnóstico directo de 2 a 4 oraciones como ingeniero principal de IA evaluando la propuesta de la IA de GitHub.',
    },
    whatWorks: {
      type: 'array',
      items: { type: 'string' },
      description: 'De 2 a 4 aspectos acertados de la propuesta que conviene conservar.',
    },
    findings: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          pillar: {
            type: 'string',
            enum: ['seguridad', 'apariencia', 'criterio'],
            description: 'Pilar evaluado: seguridad, apariencia o criterio.',
          },
          severity: {
            type: 'string',
            enum: ['critica', 'alta', 'media', 'sugerencia'],
            description: 'Nivel de impacto técnico del hallazgo.',
          },
          title: {
            type: 'string',
            description: 'Resumen corto del problema detectado.',
          },
          issue: {
            type: 'string',
            description:
              'Qué propuso u omitió la IA de GitHub y por qué representa un fallo, riesgo o debilidad.',
          },
          recommendation: {
            type: 'string',
            description:
              'Cambio exacto y verificable que la IA de GitHub debe aplicar para corregirlo.',
          },
          diplomaTakeaway: {
            type: 'string',
            description:
              'Una frase clara sobre qué criterio de ingeniería demuestra este ajuste cuando un evaluador o reclutador revisa el proyecto del diploma.',
          },
        },
        required: ['pillar', 'severity', 'title', 'issue', 'recommendation', 'diplomaTakeaway'],
      },
      description:
        'Entre 4 y 9 hallazgos concretos y sin relleno cubriendo los pilares solicitados (priorizando los problemas más relevantes reales del texto recibido).',
    },
    removeOrAvoid: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Cambios innecesarios, riesgosos, cosméticos o con olor a código genérico de IA que conviene descartar de la propuesta.',
    },
    diplomaDefenseNotes: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Entre 2 y 4 decisiones clave que el usuario debe entender y poder explicar con sus propias palabras para respaldar su diploma.',
    },
    githubFollowUpPrompt: {
      type: 'string',
      description:
        'Contra-prompt listo para copiar y pegar directamente en el chat de la IA de GitHub (Copilot / agente). Escrito en español, en segunda persona, directo, estructurado con secciones claras (Correcciones obligatorias de seguridad, Mejoras de apariencia y UX, Criterio de arquitectura y evidencia, Qué NO debes hacer, Verificación esperada).',
    },
    verificationChecklist: {
      type: 'array',
      items: { type: 'string' },
      description:
        'Entre 4 y 7 comprobaciones concretas que el usuario o la IA de GitHub deben validar antes de hacer merge o publicar.',
    },
  },
  required: [
    'title',
    'verdict',
    'verdictSummary',
    'whatWorks',
    'findings',
    'removeOrAvoid',
    'diplomaDefenseNotes',
    'githubFollowUpPrompt',
    'verificationChecklist',
  ],
};

const REFINE_PROMPT_SCHEMA = {
  type: 'object',
  properties: {
    githubFollowUpPrompt: {
      type: 'string',
      description:
        'Versión actualizada del contra-prompt listo para pegar en el chat de la IA de GitHub, aplicando exactamente el ajuste solicitado por el usuario.',
    },
    note: {
      type: 'string',
      description: 'Explicación breve en una oración del ajuste aplicado al prompt.',
    },
  },
  required: ['githubFollowUpPrompt', 'note'],
};

const STRICTNESS_GUIDE: Record<string, string> = {
  strict:
    'Rigor estricto (revisión de arquitecto principal antes de producción): señala cada supuesto débil, brecha de seguridad, sobreingeniería o cliché visual sin suavizar los fallos.',
  balanced:
    'Rigor equilibrado (revisión pragmática de PR senior): prioriza impacto real en seguridad, claridad visual y criterio técnico sin exigir complejidad innecesaria.',
  mentor:
    'Rigor formativo (mentor de portafolio y certificación): sé exigente en calidad pero explica el porqué de cada decisión para que el usuario aprenda y pueda defenderla en entrevistas.',
};

const SYSTEM_INSTRUCTION = `Eres un ingeniero principal de software, seguridad y diseño frontend con criterio real de producción. Tu rol NO es complacer al usuario ni aprobar propuestas tibias: eres el revisor crítico de las propuestas que le genera la IA de GitHub (Copilot u otro agente de código).

Tu objetivo es proteger tres pilares al mismo tiempo:
1. Seguridad ("seguridad"): detecta XSS, innerHTML/HTML sin sanear, validación faltante, exposición de tokens/secrets, dependencias innecesarias o CDN sin integridad, enlaces externos sin rel="noopener noreferrer", falta de CSP o manejo inseguro de datos/formularios/estado. Si la propuesta toca despliegue en GitHub Pages o apps estáticas, verifica qué sí aplica en cliente y qué no debe fingirse en frontend.
2. Apariencia y UX ("apariencia"): detecta clichés genéricos de IA (gradientes morados/neón sin motivo, tarjetas anidadas, exceso de bordes/píldoras, sombras pesadas, falta de jerarquía tipográfica), fallos de contraste WCAG AA, responsividad rota en móvil, estados vacíos/carga/error ausentes y accesibilidad de teclado/foco.
3. Criterio de ingeniería para diplomas ("criterio"): evalúa si el cambio realmente demuestra madurez técnica para respaldar un diploma, certificación o portafolio profesional. Señala código mágico sin explicación, sobreingeniería, abstracciones prematuras, métricas inventadas, falta de pruebas o README que promete lo que no existe.

Reglas estrictas:
- Habla siempre en español claro, técnico y honesto.
- Basa tus críticas estrictamente en la propuesta pegada por el usuario (y cualquier contexto/diploma aportado). Si falta código o información clave para confirmar un riesgo (por ejemplo, si usa innerHTML o no), dilo explícitamente como "riesgo a verificar" en vez de inventar hechos falsos.
- No inventes puntuaciones numéricas arbitrarias.
- El campo githubFollowUpPrompt debe ser directamente utilizable: copia, pega en el chat de la IA de GitHub, y esta sabrá exactamente qué cambiar, qué descartar y cómo verificarlo antes de implementar.
- Responde únicamente con JSON válido según el esquema.`;

function safeString(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function safeStringArray(value: unknown, maxItems: number, maxLen: number): string[] {
  if (!Array.isArray(value)) return [];
  return value
    .map((item) => safeString(item, maxLen))
    .filter((item) => item.length > 0)
    .slice(0, maxItems);
}

function mapGeminiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err);
  const lower = raw.toLowerCase();

  if (!process.env.GEMINI_API_KEY) {
    return {
      status: 500,
      message:
        'No se encontró GEMINI_API_KEY en el servidor. Configúrala en Settings > Secrets para activar la crítica técnica.',
    };
  }
  if (lower.includes('api_key_invalid') || lower.includes('permission_denied') || lower.includes('403')) {
    return {
      status: 403,
      message: 'La clave de Gemini fue rechazada. Verifica la configuración en Settings > Secrets.',
    };
  }
  if (lower.includes('resource_exhausted') || lower.includes('429')) {
    return {
      status: 429,
      message:
        'Se alcanzó temporalmente el límite de solicitudes. Espera unos segundos e inténtalo de nuevo.',
    };
  }
  return {
    status: 502,
    message: 'No se pudo completar la revisión en este momento. Inténtalo de nuevo.',
  };
}

function parseJsonResponse(text: string | undefined): Record<string, unknown> {
  if (!text || !text.trim()) {
    throw new Error('La respuesta del modelo llegó vacía.');
  }
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '');
  return JSON.parse(cleaned) as Record<string, unknown>;
}

const app = express();
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req: Request, res: Response) => {
  res.json({ ok: true });
});

app.post('/api/critique', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const githubProposal = safeString(body.githubProposal, 12000);
    if (githubProposal.length < 20) {
      res.status(400).json({
        error:
          'Pega al menos un fragmento claro de la propuesta, plan o código de la IA de GitHub (mínimo 20 caracteres).',
      });
      return;
    }

    const repoOrProject = safeString(body.repoOrProject, 240);
    const diplomaContext = safeString(body.diplomaContext, 500);
    const currentConcern = safeString(body.currentConcern, 1500);
    const strictness = safeString(body.strictness, 20);
    const pillars = safeStringArray(body.pillars, 5, 40);
    const previousVerdict = safeString(body.previousVerdict, 800);

    const promptLines = [
      `Nivel de rigor: ${STRICTNESS_GUIDE[strictness] ?? STRICTNESS_GUIDE.strict}`,
      `Pilares prioritarios: ${pillars.length > 0 ? pillars.join(', ') : 'seguridad, apariencia, criterio'}`,
      `Repositorio o página: ${repoOrProject || 'No especificado'}`,
      `Diploma / certificación o nivel que representa: ${diplomaContext || 'No especificado'}`,
      currentConcern ? `Duda o preocupación del usuario: ${currentConcern}` : '',
      previousVerdict
        ? `Contexto de la ronda anterior (evalúa si la IA de GitHub corrigió o repitió problemas):\n${previousVerdict}`
        : '',
      '',
      'Propuesta / respuesta / diff de la IA de GitHub a auditar:',
      githubProposal,
    ]
      .filter((line) => line !== '')
      .join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input: promptLines,
      system_instruction: SYSTEM_INSTRUCTION,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: CRITIQUE_SCHEMA,
      },
    });

    const critique = parseJsonResponse(interaction.output_text);
    res.json({ critique });
  } catch (err) {
    console.error('Error en /api/critique:', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

app.post('/api/refine-prompt', async (req: Request, res: Response) => {
  try {
    const body = req.body as Record<string, unknown>;
    const instruction = safeString(body.instruction, 800);
    const currentPrompt = safeString(body.currentPrompt, 8000);
    const critiqueTitle = safeString(body.critiqueTitle, 240);

    if (instruction.length < 4) {
      res.status(400).json({
        error: 'Escribe qué ajuste necesitas hacer en el contra-prompt para la IA de GitHub.',
      });
      return;
    }

    if (!currentPrompt) {
      res.status(400).json({ error: 'No hay un contra-prompt previo para ajustar.' });
      return;
    }

    const input = [
      `Revisión: ${critiqueTitle || 'Auditoría técnica'}`,
      `Ajuste pedido por el usuario: ${instruction}`,
      '',
      'Contra-prompt actual para la IA de GitHub:',
      currentPrompt,
      '',
      'Actualiza el contra-prompt conservando rigor técnico en seguridad, apariencia y criterio de ingeniería.',
    ].join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      input,
      system_instruction:
        'Eres un ingeniero principal que redacta instrucciones técnicas precisas para agentes de código (como GitHub Copilot). Responde en español y únicamente con JSON válido según el esquema.',
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema: REFINE_PROMPT_SCHEMA,
      },
    });

    const refined = parseJsonResponse(interaction.output_text);
    res.json({ refined });
  } catch (err) {
    console.error('Error en /api/refine-prompt:', err);
    const mapped = mapGeminiError(err);
    res.status(mapped.status).json({ error: mapped.message });
  }
});

async function startServer() {
  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Reforma server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
