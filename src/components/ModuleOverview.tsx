import {
  ArrowRight,
  BookOpen,
  CheckCircle2,
  Clock,
  Layers,
  Lock,
  Maximize2,
  PanelLeftClose,
  PanelLeftOpen,
  Play,
  Sparkles,
  Star,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { COURSE_LEVELS, LESSONS, getModuleById } from '../data/curriculum'
import { useAppStore } from '../store/useAppStore'

interface ModuleOverviewProps {
  moduleId: string
}

export function ModuleOverview({ moduleId }: ModuleOverviewProps) {
  const completedLessons = useAppStore((s) => s.completedLessons)
  const favoriteLessonIds = useAppStore((s) => s.favoriteLessonIds)
  const focusMode = useAppStore((s) => s.focusMode)
  const toggleFocusMode = useAppStore((s) => s.toggleFocusMode)
  const toggleFavoriteLesson = useAppStore((s) => s.toggleFavoriteLesson)
  const openLesson = useAppStore((s) => s.openLesson)

  const [lightboxOpen, setLightboxOpen] = useState(false)
  const dialogRef = useRef<HTMLDialogElement | null>(null)

  useEffect(() => {
    const dialog = dialogRef.current
    if (!dialog) return
    if (lightboxOpen) {
      if (!dialog.open) dialog.showModal()
    } else if (dialog.open) {
      dialog.close()
    }
  }, [lightboxOpen])

  const mod = getModuleById(moduleId)
  if (!mod) return null

  const level = COURSE_LEVELS.find((l) => l.id === mod.levelId)
  const modLessons = LESSONS.filter((l) => l.moduleId === mod.id)
  const availableInMod = modLessons.filter((l) => l.available)
  const doneInMod = availableInMod.filter((l) => completedLessons.includes(l.id)).length
  const progressPct = availableInMod.length
    ? Math.round((doneInMod / availableInMod.length) * 100)
    : 0
  const totalMinutes = availableInMod.reduce((acc, l) => acc + l.durationMin, 0)
  const nextLesson =
    availableInMod.find((l) => !completedLessons.includes(l.id)) ?? availableInMod[0]

  return (
    <main className="flex-1 min-w-0 lg:overflow-y-auto p-4 lg:p-6">
      <div className="mx-auto w-full max-w-[1440px] space-y-6">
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
          </div>
        </div>

        {/* Split-Hero Editorial Card: 40% Overview + 60% Crisp 1:1 Diorama Stage (always above the fold) */}
        <section className="overflow-hidden rounded-2xl border border-[var(--border-strong)] bg-[var(--bg-surface)] shadow-sm grid grid-cols-1 xl:grid-cols-[minmax(340px,40%)_1fr]">
          {/* Left Editorial Column */}
          <div className="p-6 lg:p-7 flex flex-col justify-between gap-6 border-b xl:border-b-0 xl:border-r border-[var(--border-subtle)]">
            <div className="space-y-3">
              <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--olive-border)] bg-[var(--olive-soft)] px-2.5 py-0.5 text-[11px] font-mono-tech font-semibold text-[var(--olive)]">
                <Sparkles className="h-3 w-3" />
                MÓDULO {mod.number} · VISIÓN GENERAL
              </div>

              <h1 className="font-display text-2xl lg:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
                {mod.title}
              </h1>

              <p className="text-sm sm:text-[15px] text-[var(--text-secondary)] leading-relaxed">
                {mod.shortDesc}
              </p>

              {level && (
                <p className="text-xs sm:text-sm text-[var(--text-muted)] leading-relaxed pt-1 border-t border-[var(--border-subtle)]">
                  {level.subtitle}
                </p>
              )}
            </div>

            <div className="space-y-4">
              {/* Module Progress Bar */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-mono-tech">
                  <span className="text-[var(--text-muted)] uppercase tracking-wider">
                    Avance del módulo
                  </span>
                  <span className="font-semibold text-[var(--olive)]">{progressPct}%</span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
                  <div
                    className="h-full rounded-full bg-[var(--olive)] transition-all duration-300"
                    style={{ width: `${progressPct}%` }}
                  />
                </div>
              </div>

              {nextLesson && (
                <button
                  type="button"
                  onClick={() => openLesson(nextLesson.id, undefined, nextLesson.defaultSim)}
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl border border-[var(--olive-border)] bg-[var(--olive)] px-5 py-2.5 text-sm font-semibold text-[#181613] hover:brightness-110 transition-all cursor-pointer"
                >
                  <Play className="h-4 w-4 fill-current" />
                  {doneInMod > 0 ? 'Continuar módulo' : 'Empezar primera lección'}
                </button>
              )}
            </div>
          </div>

          {/* Right Diorama Stage (appears first on mobile for immediate visual impact) */}
          <div className="landscape-compact-diorama order-first xl:order-last relative group bg-[#ebe5da] flex items-center justify-center overflow-hidden min-h-[220px] max-h-[470px]">
            <img
              src={`/assets/dioramas/${mod.id}.webp`}
              alt={`Diorama 3D del Módulo ${mod.number}: ${mod.title}`}
              className="w-full h-full object-cover object-center transition-transform duration-500 group-hover:scale-[1.015]"
            />
            <button
              type="button"
              onClick={() => setLightboxOpen(true)}
              aria-label="Ampliar diorama en pantalla completa"
              className="absolute bottom-3 right-3 inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]/90 backdrop-blur-xs px-2.5 py-1.5 text-[11px] font-mono-tech font-medium text-[var(--text-primary)] shadow-sm opacity-90 hover:opacity-100 hover:border-[var(--olive)] transition-all cursor-pointer"
            >
              <Maximize2 className="h-3.5 w-3.5 text-[var(--olive)]" />
              Ampliar diorama
            </button>
          </div>
        </section>

        {/* Lessons Inside This Module (visible above the fold!) */}
        <section className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              Lecciones de este módulo ({modLessons.length})
            </h2>
            <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
              Haz clic en una lección para abrir su simulación interactiva
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {modLessons.map((lesson, idx) => {
              const isDone = completedLessons.includes(lesson.id)
              const isFav = favoriteLessonIds.includes(lesson.id)
              return (
                <div
                  key={lesson.id}
                  className={`flex w-full items-start justify-between gap-2 rounded-xl border p-4 text-left transition-all ${
                    lesson.available
                      ? 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--olive)] hover:shadow-xs'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/50 opacity-60'
                  }`}
                >
                  <button
                    type="button"
                    disabled={!lesson.available}
                    onClick={() => {
                      if (!lesson.available) return
                      openLesson(lesson.id, undefined, lesson.defaultSim)
                    }}
                    className={`min-w-0 flex-1 space-y-1.5 text-left ${
                      lesson.available ? 'cursor-pointer' : 'cursor-not-allowed'
                    }`}
                  >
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
                  </button>
                  <div className="flex flex-col items-center gap-2 shrink-0 pt-0.5 text-[var(--text-muted)]">
                    {lesson.available && (
                      <button
                        type="button"
                        onClick={() => toggleFavoriteLesson(lesson.id)}
                        aria-label={isFav ? 'Quitar de favoritas' : 'Guardar en favoritas'}
                        title={isFav ? 'Quitar de favoritas' : 'Guardar en favoritas'}
                        className={`p-1 rounded-md transition-colors cursor-pointer ${
                          isFav
                            ? 'text-[var(--amber)] bg-[var(--amber-soft)]'
                            : 'text-[var(--text-muted)] hover:text-[var(--amber)] hover:bg-[var(--bg-elevated)]'
                        }`}
                      >
                        <Star className={`h-3.5 w-3.5 ${isFav ? 'fill-current' : ''}`} />
                      </button>
                    )}
                    {lesson.available ? (
                      <ArrowRight className="h-4 w-4" />
                    ) : (
                      <Lock className="h-4 w-4" />
                    )}
                  </div>
                </div>
              )
            })}
          </div>
        </section>
      </div>

      {/* Native <dialog> Lightbox for inspecting the full diorama at native resolution */}
      <dialog
        ref={dialogRef}
        onClose={() => setLightboxOpen(false)}
        onClick={(e) => {
          if (e.target === dialogRef.current) setLightboxOpen(false)
        }}
        className="m-auto max-w-[92vw] max-h-[90vh] rounded-2xl border border-[var(--border-strong)] bg-[#ebe5da] p-0 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-xs overflow-hidden"
      >
        <div className="relative">
          <img
            src={`/assets/dioramas/${mod.id}.webp`}
            alt={`Diorama 3D ampliado del Módulo ${mod.number}: ${mod.title}`}
            className="block max-w-[90vw] max-h-[84vh] w-auto h-auto object-contain"
          />
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            aria-label="Cerrar vista ampliada"
            className="absolute top-3 right-3 inline-flex items-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 px-2.5 py-1.5 text-xs font-mono-tech text-[var(--text-primary)] shadow-md hover:border-[var(--olive)] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            Cerrar
          </button>
        </div>
      </dialog>
    </main>
  )
}
