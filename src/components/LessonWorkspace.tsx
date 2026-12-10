import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Ban,
  BookOpen,
  Bug,
  CheckCircle2,
  CircleHelp,
  Dumbbell,
  Clock,
  ExternalLink,
  Layers,
  Library,
  PanelLeftClose,
  PanelLeftOpen,
  Sliders,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react'
import { type ReactNode, useEffect, useMemo } from 'react'
import { AI_AUDIT_CASES, PRACTICE_CHALLENGES } from '../data/challenges'
import {
  getAvailableLessons,
  getLessonById,
  getModuleById,
} from '../data/curriculum'
import type { ReferenceConfidence, StepTag } from '../data/types'
import { DEFAULT_SIM_PARAMS, runSimulation } from '../engine/simulator'
import {
  hasLessonTranslation,
  msg,
  useLessonLocalizer,
  useLocale,
  useLocalizedCurriculum,
  useT,
} from '../i18n'
import { useAppStore } from '../store/useAppStore'
import { shouldIgnoreLessonShortcut } from '../utils/keyboard'
import { ContentLanguageNotice } from './ContentLanguageNotice'
import { CourseSidebar } from './CourseSidebar'
import { IsometricCanvas } from './IsometricCanvas'
import { RichText } from './RichText'
import { WhatIfPanel } from './WhatIfPanel'

const TAG_STYLE: Record<StepTag, string> = {
  CONTEXTO: 'border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber)]',
  PROBLEMA: 'border-[var(--coral-border)] bg-[var(--coral-soft)] text-[var(--coral)]',
  SOLUCIÓN: 'border-[var(--olive-border)] bg-[var(--olive-soft)] text-[var(--olive)]',
  TÉCNICA: 'border-[var(--blue-border)] bg-[var(--blue-soft)] text-[var(--blue)]',
  CLAVE: 'border-[var(--lavender-border)] bg-[var(--lavender-soft)] text-[var(--lavender)]',
  RESUMEN: 'border-[var(--olive-border)] bg-[var(--olive-soft)] text-[var(--olive)]',
}

export function LessonWorkspace() {
  const activeLessonId = useAppStore((s) => s.activeLessonId)
  const activeStepIndex = useAppStore((s) => s.activeStepIndex)
  const isPlaying = useAppStore((s) => s.isPlaying)
  const replayCounter = useAppStore((s) => s.replayCounter)
  const showWhatIf = useAppStore((s) => s.showWhatIf)
  const focusMode = useAppStore((s) => s.focusMode)
  const completedSteps = useAppStore((s) => s.completedSteps)
  const simParams = useAppStore((s) => s.simParams)

  const setStepIndex = useAppStore((s) => s.setStepIndex)
  const openLesson = useAppStore((s) => s.openLesson)
  const openPractice = useAppStore((s) => s.openPractice)
  const togglePlay = useAppStore((s) => s.togglePlay)
  const triggerReplay = useAppStore((s) => s.triggerReplay)
  const toggleWhatIf = useAppStore((s) => s.toggleWhatIf)
  const toggleFocusMode = useAppStore((s) => s.toggleFocusMode)
  const updateSimParams = useAppStore((s) => s.updateSimParams)
  const resetSimParams = useAppStore((s) => s.resetSimParams)

  const t = useT()
  const locale = useLocale()
  const localize = useLessonLocalizer()
  const curriculum = useLocalizedCurriculum()

  const lesson = localize(getLessonById(activeLessonId))
  const sourceMod = getModuleById(lesson.moduleId)
  const mod = sourceMod && curriculum.module(sourceMod)
  const safeIndex = Math.min(activeStepIndex, Math.max(0, lesson.steps.length - 1))
  const step = lesson.steps[safeIndex]

  const availableLessons = getAvailableLessons()
  const currentLessonIdx = availableLessons.findIndex((l) => l.id === lesson.id)
  const nextLesson =
    currentLessonIdx >= 0 && currentLessonIdx < availableLessons.length - 1
      ? localize(availableLessons[currentLessonIdx + 1])
      : null

  const prerequisiteLessons = (lesson.prerequisites ?? [])
    .map((id) => availableLessons.find((l) => l.id === id))
    .filter((l): l is NonNullable<typeof l> => !!l)
    .map(localize)
  const relatedPractice = (lesson.relatedChallengeIds ?? [])
    .map((id) => {
      const sim = PRACTICE_CHALLENGES.find((c) => c.id === id)
      if (sim) return { id, title: sim.title, kind: 'sim' as const }
      const audit = AI_AUDIT_CASES.find((a) => a.id === id)
      if (audit) return { id, title: audit.title, kind: 'audit' as const }
      return null
    })
    .filter((x): x is NonNullable<typeof x> => !!x)

  const simResult = useMemo(() => runSimulation(simParams), [simParams])

  const missionEval = useMemo(() => {
    if (!lesson.mission) return null
    return lesson.mission.evaluate(simParams, simResult)
  }, [lesson.mission, simParams, simResult])

  // Apply step's simPreset automatically when navigating to a step with one
  useEffect(() => {
    if (step?.simPreset) {
      updateSimParams(step.simPreset)
    }
  }, [step?.id, step?.simPreset, updateSimParams])

  // Keyboard shortcuts: ← → step, R replay, Space pause/play
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null
      if (e.metaKey || e.ctrlKey || e.altKey) return
      if (shouldIgnoreLessonShortcut(target, e.key)) return

      if (e.key === 'ArrowRight' && safeIndex < lesson.steps.length - 1) {
        e.preventDefault()
        setStepIndex(safeIndex + 1, lesson.steps.length)
      } else if (e.key === 'ArrowLeft' && safeIndex > 0) {
        e.preventDefault()
        setStepIndex(safeIndex - 1, lesson.steps.length)
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault()
        triggerReplay()
      } else if (e.key === ' ') {
        e.preventDefault()
        togglePlay()
      }
    }

    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [safeIndex, lesson.steps.length, setStepIndex, triggerReplay, togglePlay])

  if (!step) return null

  const visitedStepIndices = completedSteps[lesson.id] ?? [0]
  const progressRatio = visitedStepIndices.length / Math.max(1, lesson.steps.length)
  const isFinalStep = safeIndex === lesson.steps.length - 1
  const isPilotModule = lesson.moduleId === '01-fundamentos'
  const pilotVisualState: 'down' | 'hot' | 'normal' =
    simResult.bottleneck === 'outage' || simResult.errorRatePct >= 20
      ? 'down'
      : simResult.health !== 'healthy' || simResult.apiCpuPct >= 75 || simResult.dbCpuPct >= 75
        ? 'hot'
        : 'normal'
  const pilotSpriteSrc =
    pilotVisualState === 'down'
      ? '/assets/piloto/api-down.jpg'
      : pilotVisualState === 'hot'
        ? '/assets/piloto/api-hot.jpg'
        : '/assets/piloto/api-normal.jpg'

  const handleLaunchMission = () => {
    if (!lesson.mission) return
    resetSimParams({ ...DEFAULT_SIM_PARAMS, ...lesson.mission.initialSim })
    if (!showWhatIf) toggleWhatIf()
  }

  return (
    <div className="flex flex-1 lg:min-h-0 flex-col lg:flex-row">
      {/* Column 1: Left Course Tree (Desktop, collapsible via 1-click Focus Mode) */}
      {!focusMode && (
        <div className="hidden lg:flex">
          <CourseSidebar />
        </div>
      )}

      {/* Column 2: Center Interactive Simulation Stage (claims maximum vertical space!) */}
      <main className="flex-none lg:flex-1 min-w-0 lg:overflow-y-auto flex flex-col p-3.5 lg:p-4 gap-3">
        {/* Lesson Header */}
        <div className="space-y-1 shrink-0">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 font-mono-tech text-xs text-[var(--text-muted)]">
              <button
                type="button"
                onClick={toggleFocusMode}
                title={focusMode ? t('Mostrar índice del curso') : t('Modo enfoque (ocultar barra lateral)')}
                aria-label={focusMode ? t('Mostrar índice del curso') : t('Modo enfoque')}
                className="hidden lg:inline-flex items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] px-2 py-0.5 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--olive)] cursor-pointer"
              >
                {focusMode ? (
                  <>
                    <PanelLeftOpen className="h-3.5 w-3.5 text-[var(--olive)]" />
                    {t('Temario')}
                  </>
                ) : (
                  <>
                    <PanelLeftClose className="h-3.5 w-3.5" />
                    {t('Enfoque')}
                  </>
                )}
              </button>
              <span>
                {mod ? `${mod.number}. ${mod.title}` : t('Curso')} /{' '}
                <span className="text-[var(--text-secondary)]">
                  {t('Nivel {n} · Lección interactiva', { n: lesson.levelId })}
                </span>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tech">
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2.5 py-0.5 text-[var(--amber)]">
                <Clock className="h-3 w-3" />
                {lesson.durationMin} min
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--olive-border)] bg-[var(--olive-soft)] px-2.5 py-0.5 text-[var(--olive)]">
                {t(lesson.difficulty)}
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-[var(--lavender-border)] bg-[var(--lavender-soft)] px-2.5 py-0.5 text-[var(--lavender)]">
                <Layers className="h-3 w-3" />
                {t('{n} pasos', { n: lesson.steps.length })}
              </span>

              <button
                type="button"
                onClick={toggleWhatIf}
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-0.5 text-[11px] font-mono-tech font-semibold transition-colors cursor-pointer ${
                  showWhatIf
                    ? 'border-[var(--olive-border)] bg-[var(--olive)] text-[#fcf9f2]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] hover:border-[var(--olive)]'
                }`}
              >
                <Sliders className="h-3 w-3" />
                {showWhatIf ? t('Simulador activo') : t('Abrir Simulador What-If')}
              </button>
            </div>
          </div>

          <h1 className="font-display text-2xl lg:text-[26px] font-bold tracking-tight text-[var(--text-primary)]">
            {lesson.title}
          </h1>
          <p className="text-sm text-[var(--text-secondary)] max-w-3xl leading-relaxed">
            <RichText text={lesson.summary} />
          </p>
          {!hasLessonTranslation(locale, lesson.id) && (
            <ContentLanguageNotice
              className="max-w-3xl mt-1.5"
              text={msg('Esta lección todavía no está traducida: se muestra en español. La interfaz ya está en inglés.')}
            />
          )}
        </div>

        {/* 60fps Isometric 3D Canvas with Integrated Stage HUD (fills maximum viewport height!) */}
        <IsometricCanvas
          stepKey={`${lesson.id}-${step.id}`}
          nodes={step.nodes}
          edges={step.edges}
          sequence={step.sequence}
          changedNodeIds={step.changedNodeIds}
          hudPills={step.hudPills}
          diagramNote={step.diagramNote}
          isPlaying={isPlaying}
          replayCounter={replayCounter}
          onTogglePlay={togglePlay}
          onReplay={triggerReplay}
          simResult={simResult}
          showLiveMetrics={showWhatIf}
          className={showWhatIf ? 'shrink-0' : 'flex-1 min-h-[360px]'}
          stageHeightClass={
            showWhatIf
              ? 'h-[330px] sm:h-[375px] lg:h-[400px]'
              : 'flex-1 min-h-[270px] sm:min-h-[300px]'
          }
        />

        {/* Docked Live What-If Control Strip (compact & non-intrusive) */}
        {showWhatIf && (
          <WhatIfPanel
            params={simParams}
            result={simResult}
            onChange={updateSimParams}
            onReset={() => resetSimParams({ ...DEFAULT_SIM_PARAMS, ...lesson.defaultSim })}
            extraLevers={lesson.mission?.levers}
          />
        )}

        {/* Clean Connected-Track Horizontal Stepper ("En esta lección") */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-3 space-y-2.5">
          <div className="flex items-center justify-between text-[11px] font-mono-tech">
            <span className="uppercase tracking-wider text-[var(--text-secondary)]">
              {t('En esta lección')}
            </span>
            <span className="text-[var(--text-muted)]">
              {t('Paso {n} de {total}', { n: safeIndex + 1, total: lesson.steps.length })}
            </span>
          </div>

          <div className="relative flex items-start justify-between gap-1 pt-1 pb-0.5">
            {/* Subtle connecting track line behind numbered circles */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-5 right-5 top-[15px] h-[1.5px] bg-[var(--border-strong)]/60"
            />
            {lesson.steps.map((s, idx) => {
              const isCurrent = idx === safeIndex
              const isVisited = visitedStepIndices.includes(idx)
              return (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setStepIndex(idx, lesson.steps.length)}
                  className="relative z-10 flex min-w-0 flex-1 flex-col items-center gap-1.5 px-0.5 text-center group cursor-pointer bg-transparent border-0"
                >
                  <span
                    className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-mono-tech font-bold border transition-all ${
                      isCurrent
                        ? 'bg-[var(--olive)] text-[#fcf9f2] border-[var(--olive)] shadow-xs scale-105'
                        : isVisited
                          ? 'bg-[var(--bg-elevated)] text-[var(--olive)] border-[var(--olive-border)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)] border-[var(--border-strong)] group-hover:border-[var(--text-primary)]'
                    }`}
                  >
                    {idx + 1}
                  </span>
                  <span
                    className={`w-full text-[10.5px] leading-tight truncate ${
                      isCurrent
                        ? 'font-semibold text-[var(--text-primary)]'
                        : 'text-[var(--text-muted)] group-hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {s.shortTitle}
                  </span>
                </button>
              )
            })}
          </div>
        </div>
      </main>

      {/* Column 3: Right Narrative, Glossary & Mini-Mission Panel */}
      <aside className="w-full lg:w-[365px] xl:w-[395px] shrink-0 border-t lg:border-t-0 lg:border-l border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-col justify-between overflow-y-auto">
        <div key={`${lesson.id}-${step.id}`} className="anim-step-enter p-4 lg:p-5 space-y-4">
          {/* Step header + tag */}
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[11px] uppercase tracking-wider text-[var(--text-muted)]">
              {t('Paso {n} / {total}', { n: safeIndex + 1, total: lesson.steps.length })}
            </span>
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[10px] font-mono-tech font-semibold ${TAG_STYLE[step.tag]}`}
            >
              {t(step.tag)}
            </span>
          </div>

          <h2 className="font-display text-lg font-bold leading-snug text-[var(--text-primary)]">
            {step.title}
          </h2>

          {/* Requisitos previos (solo en el primer paso) */}
          {safeIndex === 0 && prerequisiteLessons.length > 0 && (
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className="inline-flex items-center gap-1 font-mono-tech uppercase text-[var(--text-muted)]">
                <BookOpen className="h-3 w-3" />
                {t('Antes conviene ver:')}
              </span>
              {prerequisiteLessons.map((pre) => (
                <button
                  key={pre.id}
                  type="button"
                  onClick={() => openLesson(pre.id, 0, pre.defaultSim)}
                  className="rounded-full border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-0.5 text-[var(--text-primary)] hover:border-[var(--amber)] cursor-pointer"
                >
                  {pre.title}
                </button>
              ))}
            </div>
          )}

          {/* Plain-language paragraphs with inline Glossary tooltips */}
          <div className="space-y-3 text-sm leading-relaxed text-[var(--text-secondary)]">
            {step.paragraphs.map((p, idx) => (
              <p key={idx}>
                <RichText text={p} />
              </p>
            ))}
          </div>

          {/* Callout box: Idea Clave or ¡Cuidado! */}
          {step.callout && (
            <div
              className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                step.callout.kind === 'warning'
                  ? 'border-[var(--coral-border)] bg-[var(--coral-soft)]'
                  : 'border-[var(--lavender-border)] bg-[var(--lavender-soft)]'
              }`}
            >
              <div
                className={`flex items-center gap-1.5 font-mono-tech uppercase tracking-wider font-semibold ${
                  step.callout.kind === 'warning' ? 'text-[var(--coral)]' : 'text-[var(--lavender)]'
                }`}
              >
                {step.callout.kind === 'warning' ? (
                  <AlertTriangle className="h-3.5 w-3.5" />
                ) : (
                  <Sparkles className="h-3.5 w-3.5" />
                )}
                {step.callout.title}
              </div>
              <p className="text-[var(--text-primary)] leading-relaxed">
                <RichText text={step.callout.text} />
              </p>
            </div>
          )}

          {/* Trasfondo pedagógico: por qué existe, cuándo NO usarlo y el error típico */}
          {(step.why || step.whenNotToUse || step.commonMistake) && (
            <div className="space-y-2">
              {step.why && (
                <DepthNote icon={<CircleHelp className="h-3.5 w-3.5" />} title={t('¿Por qué existe?')} tone="blue" text={step.why} />
              )}
              {step.whenNotToUse && (
                <DepthNote icon={<Ban className="h-3.5 w-3.5" />} title={t('Cuándo NO usarlo')} tone="amber" text={step.whenNotToUse} />
              )}
              {step.commonMistake && (
                <DepthNote icon={<Bug className="h-3.5 w-3.5" />} title={t('Error común')} tone="coral" text={step.commonMistake} />
              )}
            </div>
          )}

          {/* Editorial Formula / Benchmark Info Card (docked cleanly in narrative panel — NEVER covers 3D nodes!) */}
          {step.infoCard && (
            <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-3.5 shadow-[0_2px_0_var(--svg-pill-shadow)] space-y-2">
              <div className="font-mono-tech text-[10px] font-bold uppercase tracking-wider text-[var(--amber)]">
                {step.infoCard.title}
              </div>
              <div className="space-y-1">
                {step.infoCard.rows.map((r, i) => {
                  const rowTone =
                    r.highlight === 'good'
                      ? 'rounded bg-[var(--olive-soft)] px-2 py-1 text-[var(--olive)] font-bold'
                      : r.highlight === 'warn'
                        ? 'rounded bg-[var(--amber-soft)] px-2 py-1 text-[var(--amber)] font-bold'
                        : r.highlight === 'bad'
                          ? 'rounded bg-[var(--coral-soft)] px-2 py-1 text-[var(--coral)] font-bold'
                          : 'px-1 py-0.5 text-[var(--text-primary)]'
                  return (
                    <div
                      key={i}
                      className={`flex items-center justify-between gap-2 font-mono-tech text-[11px] ${rowTone}`}
                    >
                      <span className="text-[var(--text-secondary)]">{r.label}</span>
                      <span>{r.value}</span>
                    </div>
                  )
                })}
              </div>
            </div>
          )}

          {/* Active Components Breakdown (eliminates wasted white space on concise steps with useful plain-Spanish context) */}
          {!step.recapTable && !step.infoCard && !(step.whatChanged && step.whatChanged.length > 0) && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)]/80 p-3.5 space-y-2">
              <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                {t('Piezas activas en este paso')}
              </div>
              <ul className="space-y-2">
                {step.nodes
                  .filter((n) => n.status !== 'dimmed')
                  .map((n) => (
                    <li
                      key={n.id}
                      className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 text-xs space-y-0.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono-tech font-semibold text-[var(--text-primary)]">
                          {n.label}
                        </span>
                        {n.sublabel && (
                          <span className="text-[10px] font-mono-tech text-[var(--text-muted)]">
                            {n.sublabel}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                        {n.inspector?.role ??
                          (n.kind === 'client'
                            ? t('Envía las peticiones desde el dispositivo del usuario y muestra la respuesta.')
                            : n.kind === 'db'
                              ? t('Guarda y consulta los datos permanentes de la aplicación.')
                              : n.kind === 'cache'
                                ? t('Responde datos frecuentes desde memoria RAM en milisegundos.')
                                : n.kind === 'lb'
                                  ? t('Reparte el tráfico entrante entre los servidores sanos.')
                                  : t('Procesa la lógica del sistema y coordina la respuesta.'))}
                      </p>
                      {n.inspector?.samplePayload && (
                        <div className="font-mono-tech text-[10px] text-[var(--blue)] pt-0.5 break-all">
                          {n.inspector.samplePayload}
                        </div>
                      )}
                    </li>
                  ))}
              </ul>
            </div>
          )}

          {/* WHAT CHANGED diff block */}
          {step.whatChanged && step.whatChanged.length > 0 && (
            <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-3 space-y-2">
              <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                {t('Qué cambió en la arquitectura')}
              </div>
              <ul className="space-y-1.5 text-xs">
                {step.whatChanged.map((item, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span
                      className={`font-mono-tech font-bold shrink-0 ${
                        item.type === '+' ? 'text-[var(--olive)]' : 'text-[var(--coral)]'
                      }`}
                    >
                      {item.type}
                    </span>
                    <span className="text-[var(--text-primary)]">{item.text}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Recap Comparison Table */}
          {/* Tablas de 4+ columnas: en el panel lateral (~350 px) se apilan como tarjetas para no desplazarse en horizontal */}
          {step.recapTable && step.recapTable.headers.length > 3 && (
            <div className="space-y-2" role="list" aria-label={t('Tabla resumen')}>
              {step.recapTable.rows.map((row, rIdx) => (
                <div
                  key={rIdx}
                  role="listitem"
                  className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-2.5 text-xs"
                >
                  <div className="font-mono-tech font-semibold text-[var(--text-primary)] break-words">
                    {row[0]}
                  </div>
                  <dl className="mt-1.5 space-y-1">
                    {row.slice(1).map((cell, cIdx) => (
                      <div key={cIdx}>
                        <dt className="font-mono-tech text-[10px] uppercase text-[var(--lavender)]">
                          {step.recapTable!.headers[cIdx + 1]}
                        </dt>
                        <dd className="text-[var(--text-secondary)] leading-snug break-words">{cell}</dd>
                      </div>
                    ))}
                  </dl>
                </div>
              ))}
            </div>
          )}

          {step.recapTable && step.recapTable.headers.length <= 3 && (
            <div className="overflow-x-auto rounded-xl border border-[var(--border-subtle)]">
              <table className="w-full text-left text-xs">
                <thead className="bg-[var(--bg-stage)] font-mono-tech text-[10px] uppercase text-[var(--lavender)]">
                  <tr>
                    {step.recapTable.headers.map((h) => (
                      <th key={h} className="px-2.5 py-2 border-b border-[var(--border-subtle)]">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {step.recapTable.rows.map((row, rIdx) => (
                    <tr key={rIdx} className="bg-[var(--bg-surface)]">
                      {row.map((cell, cIdx) => (
                        <td
                          key={cIdx}
                          className={`px-2.5 py-2 align-top ${
                            cIdx === 0
                              ? 'font-mono-tech font-semibold text-[var(--text-primary)]'
                              : 'text-[var(--text-secondary)]'
                          }`}
                        >
                          {cell}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Piloto Estilo B: Maqueta 3D Viva en 3 estados (Normal / Saturado / Caído) */}
          {isPilotModule && (showWhatIf || isFinalStep) && (
            <div
              className={`rounded-xl border p-3 space-y-2.5 transition-colors ${
                pilotVisualState === 'down'
                  ? 'border-[var(--coral-border)] bg-[var(--coral-soft)]'
                  : pilotVisualState === 'hot'
                    ? 'border-[var(--amber-border)] bg-[var(--amber-soft)]'
                    : 'border-[var(--olive-border)] bg-[var(--olive-soft)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono-tech text-[10px] uppercase tracking-wider font-bold text-[var(--text-primary)]">
                  {t('Maqueta 3D Viva · Estilo B')}
                </span>
                <span
                  className={`rounded-full px-2 py-0.5 text-[10px] font-mono-tech font-bold ${
                    pilotVisualState === 'down'
                      ? 'bg-[var(--coral)] text-[#fcf9f2]'
                      : pilotVisualState === 'hot'
                        ? 'bg-[var(--amber)] text-[#fcf9f2]'
                        : 'bg-[var(--olive)] text-[#fcf9f2]'
                  }`}
                >
                  {pilotVisualState === 'down'
                    ? t('CAÍDO · RESCATE')
                    : pilotVisualState === 'hot'
                      ? t('SATURADO')
                      : t('ÓPTIMO')}
                </span>
              </div>

              <div className="flex items-center gap-3">
                <div className="h-24 w-24 shrink-0 overflow-hidden rounded-lg border border-[var(--border-strong)] bg-[#faf6ee] shadow-xs">
                  <img
                    src={pilotSpriteSrc}
                    alt={t('Servidor API en estado {state}', { state: pilotVisualState })}
                    className="h-full w-full object-cover transition-all duration-300"
                  />
                </div>
                <div className="space-y-1 text-xs min-w-0">
                  <div className="font-semibold text-[var(--text-primary)]">
                    {pilotVisualState === 'down'
                      ? t('El nodo colapsó bajo el fallo')
                      : pilotVisualState === 'hot'
                        ? t('Sobrecalentamiento por carga alta')
                        : t('Infraestructura estabilizada')}
                  </div>
                  <p className="text-[11px] text-[var(--text-secondary)] leading-snug">
                    {pilotVisualState === 'down'
                      ? t('Añade réplicas o quita la caída para devolver energía al rack.')
                      : pilotVisualState === 'hot'
                        ? t('Enciende la caché Redis o escala réplicas para enfriar el sistema.')
                        : t('p95 fluido, 0% errores y carga equilibrada.')}
                  </p>
                  <div className="font-mono-tech text-[10.5px] text-[var(--text-muted)]">
                    {t('p95 {p95} ms · API {api}% · BD {db}%', {
                      p95: simResult.p95LatencyMs,
                      api: simResult.apiCpuPct,
                      db: simResult.dbCpuPct,
                    })}
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Diorama de portada del módulo activo (revelación progresiva en Paso 1) */}
          {mod && safeIndex === 0 && !showWhatIf && (
            <details
              open
              className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] overflow-hidden"
            >
              <summary className="cursor-pointer px-3 py-2 text-[11px] font-mono-tech uppercase tracking-wider text-[var(--olive)] flex items-center justify-between">
                <span>{t('Diorama 3D · Módulo {n}', { n: mod.number })}</span>
                <span className="text-[10px] text-[var(--text-muted)]">{t('Maqueta')}</span>
              </summary>
              <div className="border-t border-[var(--border-subtle)] bg-[#faf6ee]">
                <img
                  src={`/assets/dioramas/${mod.id}.jpg`}
                  alt={t('Diorama 3D del Módulo {n}: {title}', { n: mod.number, title: mod.title })}
                  loading="lazy"
                  className="w-full aspect-[16/9] object-cover"
                />
              </div>
            </details>
          )}

          {/* Active-Recall Mini-Mission on Final Step */}
          {isFinalStep && lesson.mission && missionEval && (
            <div
              className={`rounded-xl border p-3.5 text-xs space-y-2 ${
                missionEval.passed
                  ? 'border-[var(--olive-border)] bg-[var(--olive-soft)]'
                  : 'border-[var(--amber-border)] bg-[var(--amber-soft)]'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  className={`inline-flex items-center gap-1.5 font-mono-tech uppercase font-bold ${
                    missionEval.passed ? 'text-[var(--olive)]' : 'text-[var(--amber)]'
                  }`}
                >
                  {missionEval.passed ? (
                    <Trophy className="h-3.5 w-3.5" />
                  ) : (
                    <Target className="h-3.5 w-3.5" />
                  )}
                  {missionEval.passed ? t('¡Mini-misión completada!') : lesson.mission.title}
                </span>
              </div>
              <p className="text-[var(--text-primary)] leading-relaxed">
                {lesson.mission.goalText}
              </p>
              <div className="font-mono-tech text-[11px] text-[var(--text-secondary)]">
                {missionEval.progressText}
              </div>
              {!missionEval.passed && (
                <button
                  type="button"
                  onClick={handleLaunchMission}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--amber-border)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-[11px] font-mono-tech font-semibold text-[var(--text-primary)] hover:border-[var(--amber)] cursor-pointer"
                >
                  <Sliders className="h-3 w-3 text-[var(--amber)]" />
                  {t('Cargar escenario en el simulador')}
                </button>
              )}
            </div>
          )}

          {/* Puente lección → práctica: aplicar lo aprendido en un reto o auditoría real */}
          {isFinalStep && relatedPractice.length > 0 && (
            <div className="rounded-xl border border-[var(--blue-border)] bg-[var(--blue-soft)] p-3.5 text-xs space-y-2">
              <div className="flex items-center gap-1.5 font-mono-tech uppercase font-bold text-[var(--blue)]">
                <Dumbbell className="h-3.5 w-3.5" />
                {t('Practica esto')}
              </div>
              <div className="flex flex-col gap-1.5">
                {relatedPractice.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => openPractice(item.id)}
                    className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-left text-[var(--text-primary)] hover:border-[var(--blue)] cursor-pointer"
                  >
                    <span>
                      <span className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)] mr-1.5">
                        {item.kind === 'audit' ? t('Auditoría IA') : t('Reto')}
                      </span>
                      {item.title}
                    </span>
                    <ArrowRight className="h-3 w-3 shrink-0 text-[var(--blue)]" />
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Fuentes verificadas de la lección (regla 2: fuente, año y confianza), plegadas para no distraer */}
          {lesson.references && lesson.references.length > 0 && (
            <details
              open={isFinalStep}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 text-xs"
            >
              <summary className="flex cursor-pointer items-center gap-1.5 font-mono-tech uppercase tracking-wider font-semibold text-[var(--text-secondary)]">
                <Library className="h-3.5 w-3.5" aria-hidden="true" />
                {t('Fuentes de esta lección ({n})', { n: lesson.references.length })}
              </summary>
              <ol className="mt-2.5 space-y-2 list-decimal pl-4">
                {lesson.references.map((ref) => (
                  <li key={ref.url} className="text-[var(--text-secondary)] leading-relaxed">
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-[var(--blue)] underline decoration-dotted underline-offset-2 hover:decoration-solid"
                    >
                      {ref.title}
                      <ExternalLink className="ml-1 inline h-3 w-3 align-[-2px]" aria-hidden="true" />
                      <span className="sr-only"> {t('(se abre en una pestaña nueva)')}</span>
                    </a>
                    <span className="text-[var(--text-muted)]">
                      {' '}
                      · {ref.publisher}, {ref.year} ·{' '}
                    </span>
                    <span
                      className={`font-mono-tech text-[10px] uppercase ${CONFIDENCE_STYLE[ref.confidence]}`}
                      title={t('Confianza de la fuente')}
                    >
                      {t('confianza {level}', { level: t(ref.confidence) })}
                    </span>
                    {ref.note && <div className="text-[var(--text-muted)]">{ref.note}</div>}
                  </li>
                ))}
              </ol>
            </details>
          )}

          {/* Next Lesson CTA on final step */}
          {isFinalStep && nextLesson && (
            <button
              type="button"
              onClick={() => openLesson(nextLesson.id, 0, nextLesson.defaultSim)}
              className="flex w-full items-center justify-between rounded-xl border border-[var(--olive-border)] bg-[var(--olive-soft)] p-3 text-left hover:brightness-105 transition-all cursor-pointer"
            >
              <div>
                <div className="text-[10px] font-mono-tech uppercase text-[var(--olive)]">
                  {t('Siguiente lección')}
                </div>
                <div className="text-sm font-semibold text-[var(--text-primary)] mt-0.5">
                  {nextLesson.title}
                </div>
              </div>
              <ArrowRight className="h-4 w-4 text-[var(--olive)] shrink-0" />
            </button>
          )}
        </div>

        {/* Sticky Footer on Mobile + Desktop Nav & Checklist */}
        <div className="sticky bottom-0 lg:static border-t border-[var(--border-subtle)] p-4 space-y-4 bg-[var(--bg-surface)]/95 lg:bg-[var(--bg-stage)]/40 backdrop-blur-xs">
          <div className="space-y-2">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={safeIndex === 0}
                onClick={() => setStepIndex(safeIndex - 1, lesson.steps.length)}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] disabled:opacity-40 disabled:cursor-not-allowed hover:border-[var(--text-secondary)] cursor-pointer"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                {t('Atrás')}
              </button>

              <button
                type="button"
                disabled={isFinalStep}
                onClick={() => setStepIndex(safeIndex + 1, lesson.steps.length)}
                className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--olive-border)] bg-[var(--olive-soft)] px-3 py-2 text-xs font-semibold text-[var(--olive)] disabled:opacity-40 disabled:cursor-not-allowed hover:brightness-105 cursor-pointer"
              >
                {!isFinalStep
                  ? t('Siguiente: {title}', { title: lesson.steps[safeIndex + 1].shortTitle })
                  : t('Lección completada')}
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>

            <div className="flex items-center justify-center gap-3 text-[10px] font-mono-tech text-[var(--text-muted)]">
              <span>{t('← → paso')}</span>
              <span>{t('R repetir')}</span>
              <span>{t('Space pausar')}</span>
            </div>
          </div>

          {/* You'll learn auto-checking list */}
          <div className="hidden sm:block rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 space-y-2">
            <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
              {t('Qué aprenderás')}
            </div>
            <ul className="space-y-1.5">
              {lesson.youWillLearn.map((item, idx) => {
                const threshold = (idx + 1) / lesson.youWillLearn.length
                const checked = progressRatio >= threshold
                return (
                  <li key={idx} className="flex items-start gap-2 text-xs">
                    <CheckCircle2
                      className={`h-3.5 w-3.5 mt-0.5 shrink-0 transition-colors ${
                        checked ? 'text-[var(--olive)]' : 'text-[var(--border-strong)]'
                      }`}
                    />
                    <span
                      className={
                        checked ? 'text-[var(--text-primary)]' : 'text-[var(--text-secondary)]'
                      }
                    >
                      {item}
                    </span>
                  </li>
                )
              })}
            </ul>
          </div>
        </div>
      </aside>
    </div>
  )
}

const CONFIDENCE_STYLE: Record<ReferenceConfidence, string> = {
  alta: 'text-[var(--olive)]',
  media: 'text-[var(--amber)]',
  baja: 'text-[var(--coral)]',
}

const DEPTH_TONE: Record<'blue' | 'amber' | 'coral', { box: string; title: string }> = {
  blue: { box: 'border-[var(--blue-border)] bg-[var(--blue-soft)]', title: 'text-[var(--blue)]' },
  amber: { box: 'border-[var(--amber-border)] bg-[var(--amber-soft)]', title: 'text-[var(--amber)]' },
  coral: { box: 'border-[var(--coral-border)] bg-[var(--coral-soft)]', title: 'text-[var(--coral)]' },
}

function DepthNote({
  icon,
  title,
  tone,
  text,
}: {
  icon: ReactNode
  title: string
  tone: 'blue' | 'amber' | 'coral'
  text: string
}) {
  const style = DEPTH_TONE[tone]
  return (
    <div className={`rounded-xl border p-3 text-xs space-y-1 ${style.box}`}>
      <div className={`flex items-center gap-1.5 font-mono-tech uppercase tracking-wider font-semibold ${style.title}`}>
        {icon}
        {title}
      </div>
      <p className="text-[var(--text-primary)] leading-relaxed">
        <RichText text={text} />
      </p>
    </div>
  )
}
