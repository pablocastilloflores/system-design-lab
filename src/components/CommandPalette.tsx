import { ArrowRight, Lock, Search, X } from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { LESSONS, getModuleById } from '../data/curriculum'
import { useLessonLocalizer, useLocalizedCurriculum, useT } from '../i18n'
import { useAppStore } from '../store/useAppStore'

interface CommandPaletteProps {
  open: boolean
  onClose: () => void
}

interface SearchHit {
  id: string
  lessonId: string
  stepIndex: number
  title: string
  subtitle: string
  moduleLabel: string
  available: boolean
  releaseTag?: string
  defaultSim?: Record<string, unknown>
}

export function CommandPalette({ open, onClose }: CommandPaletteProps) {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const [query, setQuery] = useState('')
  const [selectedIndex, setSelectedIndex] = useState(0)
  const openLesson = useAppStore((s) => s.openLesson)
  const t = useT()
  const localize = useLessonLocalizer()
  const curriculum = useLocalizedCurriculum()

  // Open/close via native showModal() so dialog sits in top layer with focus trap & Esc handling
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    if (open) {
      if (!dialog.open) {
        dialog.showModal()
      }
      requestAnimationFrame(() => inputRef.current?.focus())
    } else if (dialog.open) {
      dialog.close()
    }
  }, [open])

  // Sync React state when closed natively (Esc, closedby="any", or form method="dialog")
  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return

    const handleClose = () => {
      setQuery('')
      setSelectedIndex(0)
      onClose()
    }
    dialog.addEventListener('close', handleClose)

    // Mandatory fallback for browsers without closedby support (e.g. Safari)
    const handleBackdropClick = (event: MouseEvent) => {
      if (event.target !== dialog) return
      const rect = dialog.getBoundingClientRect()
      const isDialogContent =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width
      if (!isDialogContent) {
        dialog.close()
      }
    }

    if (!('closedBy' in HTMLDialogElement.prototype)) {
      dialog.addEventListener('click', handleBackdropClick)
    }

    return () => {
      dialog.removeEventListener('close', handleClose)
      if (!('closedBy' in HTMLDialogElement.prototype)) {
        dialog.removeEventListener('click', handleBackdropClick)
      }
    }
  }, [onClose])

  const allHits = useMemo<SearchHit[]>(() => {
    const list: SearchHit[] = []
    for (const sourceLesson of LESSONS) {
      const lesson = localize(sourceLesson)
      const sourceMod = getModuleById(lesson.moduleId)
      const mod = sourceMod && curriculum.module(sourceMod)
      const moduleLabel = mod ? `${mod.number} · ${mod.title}` : t('Curso')
      list.push({
        id: `lesson-${lesson.id}`,
        lessonId: lesson.id,
        stepIndex: 0,
        title: lesson.title,
        subtitle: lesson.summary,
        moduleLabel,
        available: lesson.available,
        releaseTag: lesson.releaseTag,
      })

      for (let i = 0; i < lesson.steps.length; i++) {
        const s = lesson.steps[i]
        list.push({
          id: `step-${lesson.id}-${i}`,
          lessonId: lesson.id,
          stepIndex: i,
          title: `${s.title}`,
          subtitle: `${lesson.title} · ${t('Paso {n} de {total}', { n: i + 1, total: lesson.steps.length })}`,
          moduleLabel,
          available: lesson.available,
        })
      }
    }
    return list
  }, [localize, curriculum, t])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) {
      return allHits.filter((h) => h.id.startsWith('lesson-')).slice(0, 12)
    }
    return allHits
      .filter(
        (h) =>
          h.title.toLowerCase().includes(q) ||
          h.subtitle.toLowerCase().includes(q) ||
          h.moduleLabel.toLowerCase().includes(q),
      )
      .slice(0, 14)
  }, [query, allHits])

  const selectHit = (hit: SearchHit) => {
    if (!hit.available) return
    const lesson = LESSONS.find((l) => l.id === hit.lessonId)
    openLesson(hit.lessonId, hit.stepIndex, lesson?.defaultSim)
    dialogRef.current?.close()
  }

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSelectedIndex((prev) => Math.min(filtered.length - 1, prev + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSelectedIndex((prev) => Math.max(0, prev - 1))
    } else if (e.key === 'Enter' && filtered[selectedIndex]) {
      e.preventDefault()
      selectHit(filtered[selectedIndex])
    }
  }

  const totalSteps = LESSONS.reduce((acc, l) => acc + l.steps.length, 0)

  return (
    <dialog
      ref={dialogRef}
      {...({ closedby: 'any' } as Record<string, string>)}
      aria-labelledby="cmd-palette-title"
      className="cmd-dialog"
    >
      <div className="flex flex-col max-h-[76vh]">
        {/* Search Input Header */}
        <div className="flex items-center gap-2.5 border-b border-[var(--border-subtle)] px-4 py-3">
          <Search className="h-4 w-4 text-[var(--text-muted)] shrink-0" />
          <label htmlFor="cmd-search-input" id="cmd-palette-title" className="sr-only">
            {t('Buscar lecciones y conceptos')}
          </label>
          <input
            ref={inputRef}
            id="cmd-search-input"
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value)
              setSelectedIndex(0)
            }}
            onKeyDown={handleKeyDown}
            placeholder={t('Busca DNS, p95, caché, gRPC, WebSockets, SQL…')}
            className="flex-1 bg-transparent text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none"
          />
          <button
            type="button"
            onClick={() => dialogRef.current?.close()}
            aria-label={t('Cerrar buscador')}
            className="inline-flex h-7 w-7 items-center justify-center rounded-md border border-[var(--border-subtle)] text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Results List */}
        <div className="flex-1 overflow-y-auto p-2 space-y-1">
          {filtered.length === 0 ? (
            <div className="px-4 py-8 text-center text-xs text-[var(--text-muted)]">
              {t('No se encontraron lecciones o pasos para «{query}».', { query })}
            </div>
          ) : (
            filtered.map((hit, idx) => {
              const isSelected = idx === selectedIndex
              return (
                <button
                  key={hit.id}
                  type="button"
                  disabled={!hit.available}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  onClick={() => selectHit(hit)}
                  className={`flex w-full items-center justify-between gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${
                    !hit.available
                      ? 'opacity-55 cursor-not-allowed'
                      : isSelected
                        ? 'bg-[var(--olive-soft)] border border-[var(--olive-border)] cursor-pointer'
                        : 'hover:bg-[var(--bg-elevated)] border border-transparent cursor-pointer'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-[var(--text-primary)] truncate">
                        {hit.title}
                      </span>
                      <span className="shrink-0 rounded bg-[var(--bg-stage)] px-1.5 py-0.5 text-[10px] font-mono-tech text-[var(--text-muted)]">
                        {hit.moduleLabel}
                      </span>
                    </div>
                    <p className="text-[11px] text-[var(--text-secondary)] truncate mt-0.5">
                      {hit.subtitle}
                    </p>
                  </div>

                  {!hit.available ? (
                    <span className="inline-flex items-center gap-1 shrink-0 text-[10px] font-mono-tech text-[var(--text-muted)]">
                      <Lock className="h-3 w-3" />
                      {hit.releaseTag}
                    </span>
                  ) : (
                    <ArrowRight className="h-3.5 w-3.5 shrink-0 text-[var(--olive)]" />
                  )}
                </button>
              )
            })
          )}
        </div>

        {/* Footer hints */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--border-subtle)] bg-[var(--bg-stage)] px-4 py-2 text-[10px] font-mono-tech text-[var(--text-muted)]">
          <div className="flex items-center gap-3">
            <span>{t('↑↓ mover')}</span>
            <span>{t('↵ abrir')}</span>
            <span>{t('esc cerrar')}</span>
          </div>
          <span>
            {t('{lessons} lecciones · {steps} pasos animados activos', {
              lessons: LESSONS.length,
              steps: totalSteps,
            })}
          </span>
        </div>
      </div>
    </dialog>
  )
}
