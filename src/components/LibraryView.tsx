import { useState } from 'react';
import { ArrowUpRight, Download, Search, Trash2 } from 'lucide-react';
import { REVIEW_STATUS_OPTIONS, VERDICT_META } from '../types';
import type { ReviewStatus, SavedCritique, VerdictType } from '../types';
import {
  buildCritiqueMarkdown,
  buildHistoryExportMarkdown,
  downloadMarkdownFile,
  formatDateShort,
  slugify,
} from '../utils';

interface LibraryViewProps {
  items: SavedCritique[];
  onOpen: (item: SavedCritique) => void;
  onStatusChange: (id: string, status: ReviewStatus) => void;
  onDelete: (id: string) => void;
  onGoAudit: () => void;
}

export function LibraryView({
  items,
  onOpen,
  onStatusChange,
  onDelete,
  onGoAudit,
}: LibraryViewProps) {
  const [query, setQuery] = useState('');
  const [verdictFilter, setVerdictFilter] = useState<'all' | VerdictType>('all');

  const normalizedQuery = query.trim().toLowerCase();

  const filtered = items.filter((item) => {
    if (verdictFilter !== 'all' && item.result.verdict !== verdictFilter) return false;
    if (!normalizedQuery) return true;

    const haystack = [
      item.result.title,
      item.input.repoOrProject,
      item.input.diplomaContext,
      item.result.verdictSummary,
    ]
      .join(' ')
      .toLowerCase();
    return haystack.includes(normalizedQuery);
  });

  function handleExportAll() {
    if (filtered.length === 0) return;
    downloadMarkdownFile('historial-criticas-github.md', buildHistoryExportMarkdown(filtered));
  }

  function handleDownloadOne(item: SavedCritique) {
    const md = buildCritiqueMarkdown(item.result, {
      repoOrProject: item.input.repoOrProject,
      diplomaContext: item.input.diplomaContext,
      round: item.round,
    });
    downloadMarkdownFile(`${slugify(item.result.title)}-ronda-${item.round}.md`, md);
  }

  return (
    <div className="max-w-[1440px] mx-auto px-5 sm:px-8 py-10">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#0F172A] [text-wrap:balance]">
            Historial de revisiones
          </h1>
          <p className="mt-2 text-[15px] leading-relaxed text-[#475569]">
            Conserva la evidencia de cada ronda de crítica por repositorio y diploma en este
            navegador para mostrar tu evolución técnica.
          </p>
        </div>

        {items.length > 0 && (
          <button
            type="button"
            onClick={handleExportAll}
            disabled={filtered.length === 0}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#0F172A] bg-white border border-[#CBD2DC] hover:bg-[#F8FAFC] disabled:opacity-50 rounded-lg whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Download className="w-4 h-4" aria-hidden="true" />
            <span className="tabular-nums">Exportar todo ({filtered.length})</span>
          </button>
        )}
      </div>

      {items.length === 0 ? (
        <div className="mt-10 bg-white border border-[#E2E6EC] rounded-xl px-6 py-16 text-center">
          <h2 className="font-display text-xl font-semibold text-[#0F172A]">
            Todavía no hay críticas guardadas
          </h2>
          <p className="mt-2 text-sm text-[#475569] max-w-md mx-auto">
            Audita una propuesta de la IA de GitHub y haz clic en «Guardar» para registrar las
            rondas de mejora de tus diplomas.
          </p>
          <button
            type="button"
            onClick={onGoAudit}
            className="mt-6 px-5 py-2.5 text-sm font-medium text-white bg-[#1D4ED8] hover:bg-[#1E40AF] rounded-lg transition-colors cursor-pointer"
          >
            Ir a auditar
          </button>
        </div>
      ) : (
        <>
          <div className="mt-8 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="relative w-full lg:max-w-sm">
              <Search
                className="w-4 h-4 text-[#94A3B8] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Buscar por repositorio, diploma o hallazgo…"
                className="w-full pl-9 pr-3.5 py-2 text-sm bg-white border border-[#CBD2DC] rounded-lg text-[#0F172A] placeholder:text-[#94A3B8] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8]"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-[#EAECEF] rounded-lg">
              {(
                [
                  { id: 'all', label: 'Todos' },
                  { id: 'replantear', label: 'Replantear' },
                  { id: 'ajustar', label: 'Ajustar' },
                  { id: 'listo', label: 'Sólido' },
                ] as const
              ).map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setVerdictFilter(opt.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md whitespace-nowrap cursor-pointer ${
                    verdictFilter === opt.id
                      ? 'bg-white text-[#0F172A] shadow-sm'
                      : 'text-[#475569] hover:text-[#0F172A]'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>

          <div className="mt-6 bg-white border border-[#E2E6EC] rounded-xl overflow-x-auto">
            {filtered.length === 0 ? (
              <div className="px-6 py-12 text-center text-sm text-[#64748B]">
                No hay revisiones que coincidan con el filtro actual.
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[780px]">
                <thead>
                  <tr className="border-b border-[#E2E6EC] text-xs font-medium text-[#64748B]">
                    <th className="py-3 px-5">Revisión</th>
                    <th className="py-3 px-4">Repositorio</th>
                    <th className="py-3 px-4">Veredicto</th>
                    <th className="py-3 px-4">Estado</th>
                    <th className="py-3 px-4 text-right">Fecha</th>
                    <th className="py-3 px-5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E2E6EC] text-sm">
                  {filtered.map((item) => (
                    <tr key={item.id} className="hover:bg-[#F8FAFC] transition-colors">
                      <td className="py-3.5 px-5 max-w-md">
                        <button
                          type="button"
                          onClick={() => onOpen(item)}
                          className="text-left font-medium text-[#0F172A] hover:text-[#1D4ED8] transition-colors cursor-pointer line-clamp-1"
                        >
                          {item.result.title}
                        </button>
                        <p className="text-xs text-[#64748B] mt-0.5 tabular-nums line-clamp-1">
                          Ronda {item.round} · {item.result.findings.length}{' '}
                          {item.result.findings.length === 1 ? 'hallazgo' : 'hallazgos'}
                          {item.input.diplomaContext ? ` · ${item.input.diplomaContext}` : ''}
                        </p>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-xs text-[#475569] whitespace-nowrap">
                        {item.input.repoOrProject || '—'}
                      </td>
                      <td className="py-3.5 px-4 text-xs text-[#475569] whitespace-nowrap">
                        {VERDICT_META[item.result.verdict].label}
                      </td>
                      <td className="py-3.5 px-4 whitespace-nowrap">
                        <select
                          aria-label={`Estado de ${item.result.title}`}
                          value={item.status}
                          onChange={(e) => onStatusChange(item.id, e.target.value as ReviewStatus)}
                          className="px-2.5 py-1 text-xs font-medium bg-[#F8FAFC] border border-[#E2E6EC] rounded-md text-[#0F172A] focus:outline-none focus:ring-2 focus:ring-[#1D4ED8]/20 focus:border-[#1D4ED8] cursor-pointer"
                        >
                          {REVIEW_STATUS_OPTIONS.map((status) => (
                            <option key={status} value={status}>
                              {status}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="py-3.5 px-4 text-right text-xs text-[#64748B] tabular-nums whitespace-nowrap">
                        {formatDateShort(item.updatedAt)}
                      </td>
                      <td className="py-3.5 px-5">
                        <div className="flex items-center justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => onOpen(item)}
                            title="Abrir revisión"
                            aria-label="Abrir revisión"
                            className="p-2 text-[#475569] hover:text-[#1D4ED8] hover:bg-[#EFF6FF] rounded-md transition-colors cursor-pointer"
                          >
                            <ArrowUpRight className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadOne(item)}
                            title="Exportar Markdown"
                            aria-label="Exportar Markdown"
                            className="p-2 text-[#475569] hover:text-[#0F172A] hover:bg-[#F1F3F6] rounded-md transition-colors cursor-pointer"
                          >
                            <Download className="w-4 h-4" aria-hidden="true" />
                          </button>
                          <button
                            type="button"
                            onClick={() => onDelete(item.id)}
                            title="Eliminar revisión"
                            aria-label="Eliminar revisión"
                            className="p-2 text-[#475569] hover:text-[#B91C1C] hover:bg-[#FEE2E2] rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 className="w-4 h-4" aria-hidden="true" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}
    </div>
  );
}
