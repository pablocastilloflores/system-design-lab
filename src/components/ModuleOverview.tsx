import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Layers,
  Lock,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Sparkles,
} from 'lucide-react'
import { COURSE_LEVELS, LESSONS, getModuleById } from '../data/curriculum'
import { useAppStore } from '../store/useAppStore'

interface ModuleOverviewProps {
  moduleId: string
}

export function ModuleOverview({ moduleId }: ModuleOverviewProps) {
  const completedLessons = useAppStore((s) => s.completedLessons)
  const focusMode = useAppStore((s) => s.focusMode)
  const toggleFocusMode = useAppStore((s) => s.toggleFocusMode)
  const openLesson = useAppStore((s) => s.openLesson)

  const mod = getModuleById(moduleId)
  if (!mod) return null

  const level = COURSE_LEVELS.find((l) => l.id === mod.levelId)
  const modLessons = LESSONS.filter((l) => l.moduleId === mod.id)
  const availableInMod = modLessons.filter((l) => l.available)
  const doneInMod = availableInMod.filter((l) => completedLessons.includes(l.id)).length
  const totalMinutes = availableInMod.reduce((acc, l) => acc + l.durationMin, 0)
  const nextLesson =
    availableInMod.find((l) => !completedLessons.includes(l.id)) ?? availableInMod[0]

  return (
    <main className="flex-1 min-w-0 lg:overflow-y-auto p-4 lg:p-6">
      <div className="mx-auto max-w-5xl space-y-6">
        {/* Top Breadcrumb + Focus Toggle */}
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-mono-tech text-xs text-[var(--text-muted)]">
            <button
              type="button"
              onClick={toggleFocusMode}
              title={focusMode ? 'Mostrar índice del curso' : 'Modo enfoque (ocultar barra lateral)'}
              aria-label={focusMode ? 'Mostrar índice del curso' : 'Modo enfoque'}
              className="hidden lg:inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--olive)] cursor-pointer"
            >
              {focusMode ? (
                <>
                  <PanelLeftOpen className="h-3.5 w-3.5 text-[var(--olive)]" />
                  Temario
                </>
              ) : (
                <>
                  <PanelLeftClose className="h-3.5 w-3.5" />
                  Enfoque
                </>
              )}
            </button>
            <span>
              {level ? level.badge : `Nivel ${mod.levelId}`} /{' '}
              <span className="text-[var(--text-secondary)]">Módulo {mod.number}</span>
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tech">
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2.5 py-0.5 text-[var(--amber)]">
              <Clock className="h-3 w-3" />
              {totalMinutes} min totales
            </span>
            <span className="inline-flex items-center gap-1 rounded-full border border-[var(--olive-border)] bg-[var(--olive-soft)] px-2.5 py-0.5 text-[var(--olive)]">
              <BookOpen className="h-3 w-3" />
              {doneInMod}/{availableInMod.length} completadas
            </span>
            {mod.recommended4thSem && (
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--lavender-border)] bg-[var(--lavender-soft)] px-2.5 py-0.5 text-[var(--lavender)]">
                4.º semestre
              </span>
            )}
          </div>
        </div>

        {/* Hero 3D Diorama + Module Overview */}
        <section className="overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-sm">
          <div className="relative bg-[#faf6ee] border-b border-[var(--border-subtle)]">
            <img
              src={`/assets/dioramas/${mod.id}.jpg`}
              alt={`Diorama 3D del Módulo ${mod.number}: ${mod.title}`}
              className="w-full max-h-[420px] object-contain mx-auto bg-[#faf6ee]"
            />
          </div>

          <div className="p-5 lg:p-6 space-y-4">
            <div className="flex flex-col md:flex-row md:items-start md:justify-between gap-4">
              <div className="space-y-2 max-w-2xl">
                <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--olive-border)] bg-[var(--olive-soft)] px-2.5 py-0.5 text-[11px] font-mono-tech font-semibold text-[var(--olive)]">
                  <Sparkles className="h-3 w-3" />
                  MÓDULO {mod.number} · PORTADA VISUAL
                </div>
                <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                  {mod.title}
                </h1>
                <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
                  {mod.shortDesc}
                </p>
                {level && (
                  <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed">
                    {level.subtitle}
                  </p>
                )}
              </div>

              {nextLesson && (
                <button
                  type="button"
                  onClick={() => openLesson(nextLesson.id, 0, nextLesson.defaultSim)}
                  className="shrink-0 inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--olive-border)] bg-[var(--olive)] px-4 py-2.5 text-sm font-semibold text-[#181613] hover:brightness-110 transition-all cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {doneInMod > 0 ? 'Continuar módulo' : 'Empezar primera lección'}
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Lessons Inside This Module */}
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              Lecciones de este módulo ({modLessons.length})
            </h2>
            <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
              Haz clic en una lección para abrir su simulación interactiva
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {modLessons.map((lesson, idx) => {
              const isDone = completedLessons.includes(lesson.id)
              return (
                <button
                  key={lesson.id}
                  type="button"
                  disabled={!lesson.available}
                  onClick={() => {
                    if (!lesson.available) return
                    openLesson(lesson.id, 0, lesson.defaultSim)
                  }}
                  className={`flex w-full items-start justify-between gap-3 rounded-xl border p-4 text-left transition-all ${
                    lesson.available
                      ? 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--olive)] hover:shadow-xs cursor-pointer'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 opacity-60 cursor-not-allowed'
                  }`}
                >
                  <div className="min-w-0 space-y-1.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-tech text-[11px] font-bold text-[var(--text-muted)]">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-sm font-semibold text-[var(--text-primary)] truncate">
                        {lesson.title}
                      </span>
                      {isDone && (
                        <CheckCircle2 className="h-4 w-4 text-[var(--olive)] shrink-0" />
                      )}
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] line-clamp-2 leading-relaxed">
                      {lesson.summary}
                    </p>
                    <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] font-mono-tech text-[var(--text-muted)]">
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {lesson.durationMin} min
                      </span>
                      <span>·</span>
                      <span className="inline-flex items-center gap-1">
                        <Layers className="h-3 w-3" />
                        {lesson.steps.length} pasos 3D
                      </span>
                      <span>·</span>
                      <span>{lesson.difficulty}</span>
                    </div>
                  </div>
                  <div className="shrink-0 pt-0.5 text-[var(--text-muted)]">
                    {lesson.available ? (
                      <ArrowRight className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                  </div>
                </button>
              )
            })}
          </div>
        </section>
      </div>
    </main>
  )
}
