import { ArrowRight, CheckCircle2, Clock, GraduationCap, Lock, Play, Sparkles } from 'lucide-react'
import { COURSE_LEVELS, COURSE_MODULES, LESSONS, getAvailableLessons } from '../data/curriculum'
import { useAppStore } from '../store/useAppStore'

export function RoadmapView() {
  const completedLessons = useAppStore((s) => s.completedLessons)
  const semesterFocusOnly = useAppStore((s) => s.semesterFocusOnly)
  const setSemesterFocusOnly = useAppStore((s) => s.setSemesterFocusOnly)
  const openModule = useAppStore((s) => s.openModule)
  const openLesson = useAppStore((s) => s.openLesson)

  const available = getAvailableLessons()
  const completedCount = completedLessons.filter((id) =>
    available.some((l) => l.id === id),
  ).length

  return (
    <main className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-6xl px-4 py-7 lg:px-8 space-y-8">
        {/* Hero Banner */}
        <section className="iso-grid-bg rounded-2xl border border-[var(--border-strong)] p-6 lg:p-8 flex flex-col lg:flex-row lg:items-center lg:justify-between gap-6">
          <div className="space-y-3 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--olive-border)] bg-[var(--olive-soft)] px-3 py-1 text-xs font-mono-tech text-[var(--olive)]">
              <Sparkles className="h-3.5 w-3.5" />
              {COURSE_LEVELS.length} Niveles · {available.length} Lecciones Animadas · 12 Retos 3D · Lab Local $0
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              Aprende Diseño de Sistemas viendo cómo respira la arquitectura
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              4 niveles progresivos y 9 módulos explicados en términos sencillos, con diagramas
              isométricos animados paso a paso y un simulador en vivo para probar qué pasa cuando
              sube el tráfico o cae un servidor.
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => openLesson('como-viaja-una-peticion', 0, LESSONS[0].defaultSim)}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--olive-border)] bg-[var(--olive)] px-4 py-2.5 text-sm font-semibold text-[#181613] hover:brightness-110 transition-all cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                Empezar Lección 1
              </button>

              <button
                type="button"
                onClick={() => setSemesterFocusOnly(!semesterFocusOnly)}
                className={`inline-flex items-center gap-2 rounded-xl border px-3.5 py-2.5 text-xs font-mono-tech transition-colors cursor-pointer ${
                  semesterFocusOnly
                    ? 'border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber)] font-semibold'
                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                <GraduationCap className="h-4 w-4" />
                {semesterFocusOnly ? 'Filtro 4.º semestre: ACTIVO' : 'Resaltar ruta 4.º semestre'}
              </button>
            </div>
          </div>

          {/* Progress Summary Card */}
          <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 p-4 min-w-[230px] space-y-3">
            <div className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              Tu progreso actual
            </div>
            <div className="flex items-baseline justify-between">
              <span className="font-display text-3xl font-bold text-[var(--olive)]">
                {completedCount}
                <span className="text-base font-normal text-[var(--text-muted)]">
                  /{available.length}
                </span>
              </span>
              <span className="font-mono-tech text-xs text-[var(--text-secondary)]">
                Nivel 1 listo
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[var(--border-subtle)]">
              <div
                className="h-full rounded-full bg-[var(--olive)] transition-all duration-300"
                style={{
                  width: `${available.length ? Math.round((completedCount / available.length) * 100) : 0}%`,
                }}
              />
            </div>
            <p className="text-[11px] text-[var(--text-muted)]">
              Tu avance se guarda automáticamente en este navegador (sin cuenta, 100% gratis).
            </p>
          </div>
        </section>

        {/* 4 Progressive Levels */}
        <div className="space-y-6">
          {COURSE_LEVELS.map((level) => {
            const levelModules = COURSE_MODULES.filter((m) => m.levelId === level.id)

            return (
              <section
                key={level.id}
                className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border-subtle)] pb-3.5">
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="rounded-md border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2 py-0.5 text-[11px] font-mono-tech font-bold text-[var(--amber)]">
                        {level.badge}
                      </span>
                      {level.recommendedNote && (
                        <span className="text-xs text-[var(--text-muted)]">
                          · {level.recommendedNote}
                        </span>
                      )}
                    </div>
                    <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                      {level.title}
                    </h2>
                    <p className="text-xs sm:text-sm text-[var(--text-secondary)] max-w-3xl">
                      {level.subtitle}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {levelModules.map((mod) => {
                    const modLessons = LESSONS.filter((l) => l.moduleId === mod.id).filter(
                      (l) => !semesterFocusOnly || l.recommended4thSem,
                    )
                    if (semesterFocusOnly && modLessons.length === 0) return null

                    return (
                      <div
                        key={mod.id}
                        className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)]/70 p-4 space-y-3"
                      >
                        <button
                          type="button"
                          onClick={() => openModule(mod.id)}
                          className="group block w-full text-left space-y-3 cursor-pointer"
                        >
                          <div className="relative overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[#faf6ee] group-hover:border-[var(--olive)] transition-colors">
                            <img
                              src={`/assets/dioramas/${mod.id}.jpg`}
                              alt={`Diorama 3D del Módulo ${mod.number}: ${mod.title}`}
                              loading="lazy"
                              className="w-full aspect-[16/7] object-cover object-center group-hover:scale-[1.015] transition-transform duration-300"
                            />
                          </div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                                MÓDULO {mod.number}
                              </div>
                              <h3 className="font-display text-base font-bold text-[var(--text-primary)] group-hover:text-[var(--olive)] transition-colors">
                                {mod.title}
                              </h3>
                              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                                {mod.shortDesc}
                              </p>
                            </div>
                            {mod.recommended4thSem && (
                              <span className="shrink-0 rounded-full border border-[var(--olive-border)] bg-[var(--olive-soft)] px-2 py-0.5 text-[10px] font-mono-tech text-[var(--olive)]">
                                4.º sem
                              </span>
                            )}
                          </div>
                        </button>

                        <div className="space-y-2">
                          {modLessons.map((lesson) => {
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
                                className={`flex w-full items-center justify-between gap-3 rounded-lg border px-3 py-2.5 text-left transition-all ${
                                  lesson.available
                                    ? 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--olive)] cursor-pointer'
                                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/45 opacity-65 cursor-not-allowed'
                                }`}
                              >
                                <div className="min-w-0 space-y-1">
                                  <div className="flex items-center gap-2">
                                    <span className="text-xs sm:text-sm font-semibold text-[var(--text-primary)] truncate">
                                      {lesson.title}
                                    </span>
                                    {isDone && (
                                      <CheckCircle2 className="h-3.5 w-3.5 text-[var(--olive)] shrink-0" />
                                    )}
                                  </div>
                                  <p className="text-[11px] text-[var(--text-secondary)] line-clamp-1">
                                    {lesson.summary}
                                  </p>
                                  <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10.5px] font-mono-tech text-[var(--text-muted)]">
                                    <span className="inline-flex items-center gap-1">
                                      <Clock className="h-3 w-3" />
                                      {lesson.durationMin} min
                                    </span>
                                    <span>·</span>
                                    <span>{lesson.steps.length} pasos 3D</span>
                                    <span>·</span>
                                    <span>{lesson.difficulty}</span>
                                    {lesson.mission && (
                                      <>
                                        <span>·</span>
                                        <span className="text-[var(--olive)]">Mini-misión</span>
                                      </>
                                    )}
                                    {!lesson.available && lesson.releaseTag && (
                                      <>
                                        <span>·</span>
                                        <span className="text-[var(--amber)]">{lesson.releaseTag}</span>
                                      </>
                                    )}
                                  </div>
                                </div>

                                {lesson.available ? (
                                  <ArrowRight className="h-4 w-4 text-[var(--olive)] shrink-0" />
                                ) : (
                                  <Lock className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                                )}
                              </button>
                            )
                          })}
                        </div>
                      </div>
                    )
                  })}
                </div>
              </section>
            )
          })}
        </div>
      </div>
    </main>
  )
}
