import { BookOpenText, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { REFERENCE_SECTIONS } from '../data/referenceTables'
import { msg, useT } from '../i18n'
import { ContentLanguageNotice } from './ContentLanguageNotice'
import { RichText } from './RichText'

export function ReferenceView() {
  const [query, setQuery] = useState('')
  const [showDefinitions, setShowDefinitions] = useState(true)
  const t = useT()

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return REFERENCE_SECTIONS
    return REFERENCE_SECTIONS.map((sec) => ({
      ...sec,
      rows: sec.rows.filter(
        (row) =>
          sec.title.toLowerCase().includes(q) ||
          sec.category.toLowerCase().includes(q) ||
          row.term.toLowerCase().includes(q) ||
          (row.brief?.toLowerCase().includes(q) ?? false) ||
          row.cells.some((cell) => cell.toLowerCase().includes(q)),
      ),
    })).filter((sec) => sec.rows.length > 0)
  }, [query])

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[1680px] px-4 py-7 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono-tech text-xs uppercase text-[var(--olive)]">
              {t('Referencia State of the Art 2025–2026 · {n} Guías Rápidas', { n: REFERENCE_SECTIONS.length })}
            </span>
            <h1 className="font-display text-2xl lg:text-3xl font-bold text-[var(--text-primary)]">
              {t('Referencia Rápida, Benchmarks Verificados y Mitos')}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {t(
                'Tablas directas con definiciones claras, fuentes reales y contexto para elegir arquitecturas, justificar trade-offs y auditar código generado por IA.',
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={() => setShowDefinitions((prev) => !prev)}
              aria-pressed={showDefinitions}
              title={t('Mostrar u ocultar las definiciones breves en la primera columna')}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors cursor-pointer ${
                showDefinitions
                  ? 'border-[var(--olive-border)] bg-[var(--olive-soft)] text-[var(--olive)]'
                  : 'border-[var(--border-strong)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <BookOpenText className="h-3.5 w-3.5 shrink-0" />
              <span>{showDefinitions ? t('Definiciones: Sí') : t('Definiciones: No')}</span>
            </button>

            <div className="relative flex-1 sm:flex-initial sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('Filtrar (Argon2id, contraseñas, RAG…)')}
                className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-8 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--olive)]"
              />
            </div>
          </div>
        </div>

        <ContentLanguageNotice
          text={msg('Las tablas de referencia todavía están en español. Su traducción llegará en una próxima versión.')}
        />

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
            {t('No se encontraron filas para «{query}».', { query })}
          </div>
        ) : (
          <div className="grid grid-cols-1 xl:grid-cols-[240px_1fr] gap-6 items-start">
            {/* Sticky Quick Table of Contents for Wide Screens */}
            <aside
              aria-label={t('Índice de guías rápidas')}
              className="hidden xl:block sticky top-5 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-2 max-h-[calc(100vh-140px)] overflow-y-auto"
            >
              <div className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)] px-1">
                {t('Guías ({n})', { n: filtered.length })}
              </div>
              <nav className="space-y-1">
                {filtered.map((sec) => (
                  <button
                    key={sec.id}
                    type="button"
                    onClick={() => {
                      document
                        .getElementById(`ref-${sec.id}`)
                        ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                    }}
                    className="block w-full rounded-lg px-2 py-1.5 text-left text-xs text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--olive)] transition-colors cursor-pointer"
                  >
                    <div className="font-mono-tech text-[9.5px] uppercase text-[var(--text-muted)] truncate">
                      {sec.category}
                    </div>
                    <div className="font-medium truncate">{sec.title}</div>
                  </button>
                ))}
              </nav>
            </aside>

            <div className="space-y-5 min-w-0">
              {filtered.map((sec) => (
                <section
                  key={sec.id}
                  id={`ref-${sec.id}`}
                  className="scroll-mt-5 overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
                >
                <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-stage)] px-4 py-3 space-y-0.5">
                  <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--olive)]">
                    {sec.category}
                  </div>
                  <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                    {sec.title}
                  </h2>
                  {sec.subtitle && (
                    <p className="text-xs text-[var(--text-secondary)]">{sec.subtitle}</p>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[var(--bg-stage)]/60 font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
                      <tr>
                        {sec.headers.map((h) => (
                          <th key={h} className="px-4 py-2.5 border-b border-[var(--border-subtle)]">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {sec.rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-[var(--bg-stage)]/40">
                          <td className="px-4 py-2.5 align-top leading-relaxed min-w-[210px] max-w-[300px]">
                            <div className="font-mono-tech font-semibold text-[var(--text-primary)]">
                              {sec.useRichTextInFirstCol ? (
                                <RichText text={row.term} />
                              ) : (
                                row.term
                              )}
                            </div>
                            {showDefinitions && row.brief && (
                              <p className="mt-1 text-[11px] font-normal leading-snug text-[var(--text-muted)]">
                                {row.brief}
                              </p>
                            )}
                          </td>
                          {row.cells.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className="px-4 py-2.5 align-top leading-relaxed text-[var(--text-secondary)]"
                            >
                              <RichText text={cell} />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

export const CheatsheetsView = ReferenceView
