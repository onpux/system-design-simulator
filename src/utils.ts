import type { CritiqueResult, SavedCritique } from './types';
import { PILLAR_LABEL, SEVERITY_META, VERDICT_META } from './types';

const STORAGE_KEY = 'reforma_saved_critiques_v1';

export function buildCritiqueMarkdown(
  result: CritiqueResult,
  meta?: { repoOrProject?: string; diplomaContext?: string; round?: number }
): string {
  const lines: string[] = [`# ${result.title}`, ''];

  const metaParts = [
    meta?.repoOrProject ? `Proyecto: ${meta.repoOrProject}` : null,
    meta?.diplomaContext ? `Diploma: ${meta.diplomaContext}` : null,
    meta?.round ? `Ronda: ${meta.round}` : null,
    `Veredicto: ${VERDICT_META[result.verdict].label}`,
  ].filter(Boolean);

  if (metaParts.length > 0) {
    lines.push(metaParts.join(' · '), '');
  }

  lines.push('## Diagnóstico', '', result.verdictSummary, '');

  if (result.whatWorks.length > 0) {
    lines.push('## Qué sí funciona', '', ...result.whatWorks.map((w) => `- ${w}`), '');
  }

  if (result.findings.length > 0) {
    lines.push('## Hallazgos y correcciones', '');
    for (const f of result.findings) {
      lines.push(
        `### [${PILLAR_LABEL[f.pillar]} · ${SEVERITY_META[f.severity].label}] ${f.title}`,
        '',
        `- **Problema:** ${f.issue}`,
        `- **Corrección:** ${f.recommendation}`,
        `- **Criterio que demuestra:** ${f.diplomaTakeaway}`,
        ''
      );
    }
  }

  if (result.removeOrAvoid.length > 0) {
    lines.push('## Qué descartar de la propuesta', '', ...result.removeOrAvoid.map((r) => `- ${r}`), '');
  }

  if (result.diplomaDefenseNotes.length > 0) {
    lines.push(
      '## Criterio para defender tu diploma',
      '',
      ...result.diplomaDefenseNotes.map((n) => `- ${n}`),
      ''
    );
  }

  if (result.verificationChecklist.length > 0) {
    lines.push(
      '## Checklist antes de hacer merge',
      '',
      ...result.verificationChecklist.map((c) => `- [ ] ${c}`),
      ''
    );
  }

  lines.push(
    '## Contra-prompt para la IA de GitHub',
    '',
    '```markdown',
    result.githubFollowUpPrompt.trim(),
    '```',
    ''
  );

  return lines.join('\n').trim();
}

export function buildHistoryExportMarkdown(items: SavedCritique[]): string {
  const header = [
    '# Registro de críticas técnicas — Reforma',
    '',
    `Exportado el ${formatDateShort(new Date().toISOString())} · ${items.length} ${
      items.length === 1 ? 'revisión' : 'revisiones'
    }`,
    '',
    '---',
    '',
  ];

  const blocks = items.map((item) =>
    [
      buildCritiqueMarkdown(item.result, {
        repoOrProject: item.input.repoOrProject,
        diplomaContext: item.input.diplomaContext,
        round: item.round,
      }),
      '',
      `Estado: ${item.status} · Actualizada: ${formatDateShort(item.updatedAt)}`,
      '',
      '---',
      '',
    ].join('\n')
  );

  return [...header, ...blocks].join('\n');
}

export function slugify(text: string): string {
  return (
    text
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 64) || 'critica-tecnica'
  );
}

export function downloadMarkdownFile(filename: string, content: string): void {
  const safeName = filename.endsWith('.md') ? filename : `${filename}.md`;
  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = safeName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function formatDateShort(iso: string): string {
  try {
    return new Intl.DateTimeFormat('es-ES', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date(iso));
  } catch {
    return iso;
  }
}

export function generateId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `crit_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
}

export function loadSavedCritiques(): SavedCritique[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as SavedCritique[]) : [];
  } catch {
    return [];
  }
}

export function persistSavedCritiques(items: SavedCritique[]): void {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // Ignore quota errors
  }
}
