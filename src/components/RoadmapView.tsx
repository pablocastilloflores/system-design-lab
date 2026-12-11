import {
  ArrowRight,
  CheckCircle2,
  Clock,
  Download,
  Lock,
  Play,
  RotateCcw,
  Sparkles,
  Star,
  Upload,
} from 'lucide-react'
import { useRef, useState } from 'react'
import {
  COURSE_LEVELS,
  COURSE_MODULES,
  LESSONS,
  getAvailableLessons,
  getLessonById,
} from '../data/curriculum'
import { useLessonLocalizer, useLocalizedCurriculum, useT } from '../i18n'
import { useAppStore } from '../store/useAppStore'

interface RoadmapViewProps {
  onOpenTrailer?: () => void
}

export function RoadmapView({ onOpenTrailer }: RoadmapViewProps) {
  const completedLessons = useAppStore((s) => s.completedLessons)
  const completedSteps = useAppStore((s) => s.completedSteps)
  const favoriteLessonIds = useAppStore((s) => s.favoriteLessonIds)
  const lastStepByLesson = useAppStore((s) => s.lastStepByLesson)
  const activeLessonId = useAppStore((s) => s.activeLessonId)
  const setView = useAppStore((s) => s.setView)
  const openModule = useAppStore((s) => s.openModule)
  const openLesson = useAppStore((s) => s.openLesson)
  const toggleFavoriteLesson = useAppStore((s) => s.toggleFavoriteLesson)
  const importProgress = useAppStore((s) => s.importProgress)

  const t = useT()
  const localize = useLessonLocalizer()
  const curriculum = useLocalizedCurriculum()

  const [favoritesOnly, setFavoritesOnly] = useState(false)
  const [backupNotice, setBackupNotice] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement | null>(null)

  const available = getAvailableLessons()
  const completedCount = completedLessons.filter((id) =>
    available.some((l) => l.id === id),
  ).length
  const resumeLesson = available.some((l) => l.id === activeLessonId)
    ? localize(getLessonById(activeLessonId))
    : null
  const hasResumeState =
    !!resumeLesson &&
    (Object.keys(lastStepByLesson).length > 0 || completedCount > 0)
  const resumeStep = resumeLesson ? (lastStepByLesson[resumeLesson.id] ?? 0) : 0

  const handleExportProgress = () => {
    const payload = {
      version: 1,
      exportedAt: new Date().toISOString(),
      completedLessons,
      completedSteps,
      favoriteLessonIds,
      lastStepByLesson,
    }
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'system-design-lab-progreso.json'
    a.click()
    URL.revokeObjectURL(url)
    setBackupNotice(t('Progreso exportado (.json)'))
  }

  const handleImportFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    e.target.value = ''
    if (!file) return
    try {
      const text = await file.text()
      const parsed = JSON.parse(text) as Record<string, unknown>
      importProgress({
        completedLessons: Array.isArray(parsed.completedLessons)
          ? (parsed.completedLessons as string[])
          : undefined,
        completedSteps:
          parsed.completedSteps && typeof parsed.completedSteps === 'object'
            ? (parsed.completedSteps as Record<string, number[]>)
            : undefined,
        favoriteLessonIds: Array.isArray(parsed.favoriteLessonIds)
          ? (parsed.favoriteLessonIds as string[])
          : undefined,
        lastStepByLesson:
          parsed.lastStepByLesson && typeof parsed.lastStepByLesson === 'object'
            ? (parsed.lastStepByLesson as Record<string, number>)
            : undefined,
      })
      setBackupNotice(t('Progreso y favoritos restaurados'))
    } catch {
      setBackupNotice(t('Archivo JSON no válido'))
    }
  }

  return (
    <main className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[1640px] px-4 py-6 lg:px-8 space-y-7">
        {/* Hero Banner: 3-column desktop grid (Copy | Hero Trailer Video | Compact Progress) */}
        <section className="iso-grid-bg rounded-2xl border border-[var(--border-strong)] p-5 lg:p-7 grid grid-cols-1 lg:grid-cols-[minmax(320px,1fr)_minmax(340px,1.2fr)] xl:grid-cols-[minmax(360px,1.05fr)_minmax(420px,1.35fr)_268px] items-center gap-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-1.5 rounded-full border border-[var(--olive-border)] bg-[var(--olive-soft)] px-3 py-1 text-xs font-mono-tech text-[var(--olive)]">
              <Sparkles className="h-3.5 w-3.5" />
              {t('{levels} Niveles · {lessons} Lecciones Animadas · 12 Retos 3D · Lab Local $0', {
                levels: COURSE_LEVELS.length,
                lessons: available.length,
              })}
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-[var(--text-primary)]">
              {t('Aprende Diseño de Sistemas viendo cómo respira la arquitectura')}
            </h1>
            <p className="text-sm sm:text-base text-[var(--text-secondary)] leading-relaxed">
              {t(
                '4 niveles progresivos y 9 módulos explicados en términos sencillos, con diagramas isométricos animados paso a paso y un simulador en vivo para probar qué pasa cuando sube el tráfico o cae un servidor.',
              )}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <button
                type="button"
                onClick={() => openModule('01-fundamentos')}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--olive-border)] bg-[var(--olive)] px-4 py-2.5 text-sm font-semibold text-[#181613] hover:brightness-110 transition-all cursor-pointer"
              >
                <Play className="h-4 w-4 fill-current" />
                {t('Empezar Módulo 1')}
              </button>

              <button
                type="button"
                onClick={() => setView('presentation')}
                className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-mono-tech font-semibold text-[var(--text-primary)] hover:border-[var(--olive)] transition-colors cursor-pointer"
              >
                <Sparkles className="h-3.5 w-3.5 text-[var(--olive)]" />
                Presentación 2.5D
              </button>

              {hasResumeState && resumeLesson && (
                <button
                  type="button"
                  onClick={() =>
                    openLesson(resumeLesson.id, resumeStep, resumeLesson.defaultSim)
                  }
                  className="inline-flex items-center gap-2 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-mono-tech text-[var(--text-primary)] hover:border-[var(--olive)] transition-colors cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5 text-[var(--olive)]" />
                  {t('Continuar: {title} (Paso {n})', { title: resumeLesson.title, n: resumeStep + 1 })}
                </button>
              )}

              {favoriteLessonIds.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFavoritesOnly((prev) => !prev)}
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2.5 text-xs font-mono-tech transition-colors cursor-pointer ${
                    favoritesOnly
                      ? 'border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber)] font-semibold'
                      : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  <Star className={`h-3.5 w-3.5 ${favoritesOnly ? 'fill-current' : ''}`} />
                  {t('Favoritas ({n})', { n: favoriteLessonIds.length })}
                </button>
              )}
            </div>
          </div>

          {/* Center Column: Large Hero Trailer Preview */}
          {onOpenTrailer && (
            <button
              type="button"
              onClick={onOpenTrailer}
              aria-label="Ver tráiler de System Design Lab con sonido (46 segundos)"
              className="group relative aspect-video w-full overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[#14120e] text-left shadow-md hover:border-[var(--olive)] transition-all cursor-pointer"
            >
              <video
                autoPlay
                muted
                loop
                playsInline
                poster="/media/poster.webp"
                className="h-full w-full object-cover opacity-90 group-hover:scale-[1.03] group-hover:opacity-100 transition-all duration-300"
              >
                <source src="/media/hero-loop.webm" type="video/webm" />
              </video>
              <div className="absolute inset-0 bg-gradient-to-t from-black/75 via-black/15 to-transparent" />
              <div className="absolute inset-0 flex items-center justify-center">
                <span className="inline-flex h-14 w-14 items-center justify-center rounded-full border border-white/30 bg-[var(--olive)] text-[#181613] shadow-xl group-hover:scale-110 transition-transform">
                  <Play className="h-6 w-6 fill-current ml-0.5" />
                </span>
              </div>
              <div className="absolute inset-x-3.5 bottom-3 flex items-center justify-between gap-2">
                <span className="font-mono-tech text-xs font-bold text-[#fbf7ef]">
                  Ver tráiler con sonido
                </span>
                <span className="rounded-full bg-black/65 border border-white/20 px-2.5 py-0.5 font-mono-tech text-[10.5px] text-[#ece5d8]">
                  0:46
                </span>
              </div>
            </button>
          )}

          {/* Right Column: Compact Progress Summary Card */}
          <div className="lg:col-span-2 xl:col-span-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 p-4 space-y-3 h-full flex flex-col justify-between">
            <div className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              {t('Tu progreso actual')}
            </div>
            <div className="flex items-baseline justify-between">
              <span className="font-display text-3xl font-bold text-[var(--olive)]">
                {completedCount}
                <span className="text-base font-normal text-[var(--text-muted)]">
                  /{available.length}
                </span>
              </span>
              <span className="font-mono-tech text-xs text-[var(--text-secondary)]">
                {t('lecciones completadas')}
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
              {t('Tu avance y favoritas se guardan en este navegador (sin cuenta, 100% gratis).')}
            </p>
            <div className="flex items-center gap-2 pt-1 border-t border-[var(--border-subtle)]">
              <button
                type="button"
                onClick={handleExportProgress}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-[10.5px] font-mono-tech text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--olive)] cursor-pointer"
              >
                <Download className="h-3 w-3" />
                {t('Exportar')}
              </button>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-[10.5px] font-mono-tech text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--olive)] cursor-pointer"
              >
                <Upload className="h-3 w-3" />
                {t('Importar')}
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="application/json"
                onChange={handleImportFile}
                className="hidden"
                aria-label={t('Importar archivo de progreso JSON')}
              />
            </div>
            {backupNotice && (
              <div className="text-[10.5px] font-mono-tech text-[var(--olive)]">
                {backupNotice}
              </div>
            )}
          </div>
        </section>

        {/* 4 Progressive Levels */}
        <div className="space-y-6">
          {COURSE_LEVELS.map((sourceLevel) => {
            const level = curriculum.level(sourceLevel)
            const levelModules = COURSE_MODULES.filter((m) => m.levelId === level.id).map(curriculum.module)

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

                <div
                  className={`grid gap-4 ${
                    levelModules.length === 1
                      ? 'grid-cols-1'
                      : levelModules.length >= 4
                        ? 'grid-cols-1 md:grid-cols-2 2xl:grid-cols-4'
                        : 'grid-cols-1 md:grid-cols-2'
                  }`}
                >
                  {levelModules.map((mod) => {
                    const modLessons = LESSONS.filter((l) => l.moduleId === mod.id)
                      .filter((l) => !favoritesOnly || favoriteLessonIds.includes(l.id))
                      .map(localize)
                    if (favoritesOnly && modLessons.length === 0) return null
                    const isSingleFlagship = levelModules.length === 1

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
                              src={`/assets/dioramas/${mod.id}.webp`}
                              alt={t('Diorama 3D del Módulo {n}: {title}', { n: mod.number, title: mod.title })}
                              loading="lazy"
                              className={`w-full object-cover object-center group-hover:scale-[1.015] transition-transform duration-300 ${
                                isSingleFlagship ? 'aspect-[21/6] max-h-[280px]' : 'aspect-[16/7]'
                              }`}
                            />
                          </div>
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <div className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                                {t('MÓDULO {n}', { n: mod.number })}
                              </div>
                              <h3 className="font-display text-base font-bold text-[var(--text-primary)] group-hover:text-[var(--olive)] transition-colors">
                                {mod.title}
                              </h3>
                              <p className="text-xs text-[var(--text-secondary)] mt-0.5">
                                {mod.shortDesc}
                              </p>
                            </div>
                          </div>
                        </button>

                        <div
                          className={
                            isSingleFlagship
                              ? 'grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-2.5'
                              : 'space-y-2'
                          }
                        >
                          {modLessons.map((lesson) => {
                            const isDone = completedLessons.includes(lesson.id)
                            const isFav = favoriteLessonIds.includes(lesson.id)
                            return (
                              <div
                                key={lesson.id}
                                className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-all ${
                                  lesson.available
                                    ? 'border-[var(--border-strong)] bg-[var(--bg-surface)] hover:border-[var(--olive)]'
                                    : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]/45 opacity-65'
                                }`}
                              >
                                <button
                                  type="button"
                                  disabled={!lesson.available}
                                  onClick={() => {
                                    if (!lesson.available) return
                                    openLesson(lesson.id, undefined, lesson.defaultSim)
                                  }}
                                  className={`min-w-0 flex-1 space-y-1 text-left ${
                                    lesson.available ? 'cursor-pointer' : 'cursor-not-allowed'
                                  }`}
                                >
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
                                    <span>{t('{n} pasos 3D', { n: lesson.steps.length })}</span>
                                    <span>·</span>
                                    <span>{t(lesson.difficulty)}</span>
                                    {lesson.mission && (
                                      <>
                                        <span>·</span>
                                        <span className="text-[var(--olive)]">{t('Mini-misión')}</span>
                                      </>
                                    )}
                                    {!lesson.available && lesson.releaseTag && (
                                      <>
                                        <span>·</span>
                                        <span className="text-[var(--amber)]">{lesson.releaseTag}</span>
                                      </>
                                    )}
                                  </div>
                                </button>

                                <div className="flex items-center gap-1.5 shrink-0">
                                  {lesson.available && (
                                    <button
                                      type="button"
                                      onClick={() => toggleFavoriteLesson(lesson.id)}
                                      aria-label={isFav ? t('Quitar de favoritas') : t('Guardar en favoritas')}
                                      title={isFav ? t('Quitar de favoritas') : t('Guardar en favoritas')}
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
                                    <ArrowRight className="h-4 w-4 text-[var(--olive)] shrink-0" />
                                  ) : (
                                    <Lock className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                                  )}
                                </div>
                              </div>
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
