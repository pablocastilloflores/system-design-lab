import * as Slider from '@radix-ui/react-slider'
import * as Switch from '@radix-ui/react-switch'
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ClipboardCheck,
  HelpCircle,
  RotateCcw,
  ShieldAlert,
  Sliders,
  Sparkles,
  Target,
  Trophy,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { useAppStore } from '../store/useAppStore'
import {
  AI_AUDIT_CASES,
  AI_REVIEW_CHECKLIST,
  LEVER_META,
  PRACTICE_CHALLENGES,
  type PracticeLever,
} from '../data/challenges'
import { type ProtocolType, type SimParams, runSimulation } from '../engine/simulator'
import { msg, useT } from '../i18n'
import { ContentLanguageNotice } from './ContentLanguageNotice'
import { IsometricCanvas } from './IsometricCanvas'

const STORAGE_KEY_SIM = 'system-design-practice-solved-v2'
const STORAGE_KEY_AI = 'system-design-ai-audit-solved-v1'
const PROTOCOLS: ProtocolType[] = ['REST', 'gRPC', 'GraphQL', 'WebSocket']

const TOGGLE_META = LEVER_META

function loadSolved(key: string): string[] {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as string[]) : []
  } catch {
    return []
  }
}

function saveSolved(key: string, list: string[]) {
  try {
    localStorage.setItem(key, JSON.stringify(list))
  } catch {
    // ignore storage restrictions
  }
}

/** Si se llega desde una lección ("Practica esto"), abre directamente ese reto o auditoría. */
function readInitialFocus(): { mode: 'sim' | 'ai'; simId: string; auditId: string } {
  const focus = useAppStore.getState().practiceFocusId
  const isAudit = !!focus && AI_AUDIT_CASES.some((a) => a.id === focus)
  const isSim = !!focus && PRACTICE_CHALLENGES.some((c) => c.id === focus)
  return {
    mode: isAudit ? 'ai' : 'sim',
    simId: isSim ? focus! : PRACTICE_CHALLENGES[0].id,
    auditId: isAudit ? focus! : AI_AUDIT_CASES[0].id,
  }
}

export function PracticeView() {
  const t = useT()
  const [initialFocus] = useState(readInitialFocus)
  const clearPracticeFocus = useAppStore((s) => s.clearPracticeFocus)
  useEffect(() => {
    clearPracticeFocus()
  }, [clearPracticeFocus])

  const [mode, setMode] = useState<'sim' | 'ai'>(initialFocus.mode)
  const [activeId, setActiveId] = useState(initialFocus.simId)
  const [solvedSimIds, setSolvedSimIds] = useState<string[]>(() => loadSolved(STORAGE_KEY_SIM))
  const [solvedAiIds, setSolvedAiIds] = useState<string[]>(() => loadSolved(STORAGE_KEY_AI))

  const [isPlaying, setIsPlaying] = useState(true)
  const [replayCounter, setReplayCounter] = useState(0)

  const challenge =
    PRACTICE_CHALLENGES.find((c) => c.id === activeId) ?? PRACTICE_CHALLENGES[0]
  const [params, setParams] = useState<SimParams>(challenge.initialParams)
  const [selectedPrediction, setSelectedPrediction] = useState<number | null>(null)

  // AI Audit state
  const [activeAuditId, setActiveAuditId] = useState(initialFocus.auditId)
  const [auditSelection, setAuditSelection] = useState<number | null>(null)

  const baselineResult = useMemo(
    () => runSimulation(challenge.initialParams),
    [challenge.initialParams],
  )
  const result = useMemo(
    () => runSimulation(params, baselineResult),
    [params, baselineResult],
  )
  const evaluation = useMemo(() => challenge.check(params, result), [challenge, params, result])
  const topology = useMemo(() => challenge.buildTopology(params, result), [challenge, params, result])

  const selectChallenge = (id: string) => {
    const next = PRACTICE_CHALLENGES.find((c) => c.id === id) ?? PRACTICE_CHALLENGES[0]
    setActiveId(next.id)
    setParams(next.initialParams)
    setSelectedPrediction(null)
    setReplayCounter((c) => c + 1)
    setIsPlaying(true)
  }

  const updateParams = (patch: Partial<SimParams>) => {
    const nextParams = { ...params, ...patch }
    setParams(nextParams)
    const nextRes = runSimulation(nextParams, baselineResult)
    if (challenge.check(nextParams, nextRes).passed && !solvedSimIds.includes(challenge.id)) {
      const nextSolved = [...solvedSimIds, challenge.id]
      setSolvedSimIds(nextSolved)
      saveSolved(STORAGE_KEY_SIM, nextSolved)
    }
  }

  const auditCase = AI_AUDIT_CASES.find((a) => a.id === activeAuditId) ?? AI_AUDIT_CASES[0]
  const handleSelectAuditAnswer = (idx: number) => {
    setAuditSelection(idx)
    if (idx === auditCase.correctIndex && !solvedAiIds.includes(auditCase.id)) {
      const nextSolved = [...solvedAiIds, auditCase.id]
      setSolvedAiIds(nextSolved)
      saveSolved(STORAGE_KEY_AI, nextSolved)
    }
  }

  const latencyDelta = result.p95LatencyMs - baselineResult.p95LatencyMs
  const costDelta = result.monthlyCostUsd - baselineResult.monthlyCostUsd

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[1720px] px-4 py-5 lg:px-7 space-y-5">
        {/* Top Header + Mode Tabs */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 font-mono-tech text-xs uppercase text-[var(--olive)]">
              <Trophy className="h-3.5 w-3.5" />
              {t('Práctica Interactiva 3D · Banco de Escenarios 2025–2026')}
            </div>
            <h1 className="font-display text-2xl lg:text-3xl font-bold text-[var(--text-primary)]">
              {t('Predice el fallo, arregla la arquitectura y valida el trade-off')}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              role="tablist"
              aria-label={t('Modo de práctica')}
              className="inline-flex rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'sim'}
                onClick={() => setMode('sim')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono-tech font-semibold cursor-pointer transition-colors ${
                  mode === 'sim'
                    ? 'bg-[var(--olive-soft)] text-[var(--olive)] border border-[var(--olive-border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                <Sliders className="h-3.5 w-3.5" />
                {t('Simulador 3D ({solved}/{total})', { solved: solvedSimIds.length, total: PRACTICE_CHALLENGES.length })}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === 'ai'}
                onClick={() => setMode('ai')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono-tech font-semibold cursor-pointer transition-colors ${
                  mode === 'ai'
                    ? 'bg-[var(--lavender-soft)] text-[var(--lavender)] border border-[var(--lavender-border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                <Bot className="h-3.5 w-3.5" />
                {t('Audita Código IA ({solved}/{total})', { solved: solvedAiIds.length, total: AI_AUDIT_CASES.length })}
              </button>
            </div>
          </div>
        </div>

        <ContentLanguageNotice
          text={msg('Los retos y las auditorías todavía están en español. Su traducción llegará en una próxima versión.')}
        />

        {mode === 'sim' ? (
          <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-5 items-start">
            {/* Left Challenge Selector (12 Scenarios) */}
            <div className="space-y-1.5 lg:max-h-[calc(100vh-180px)] lg:overflow-y-auto lg:pr-1">
              {PRACTICE_CHALLENGES.map((c) => {
                const isSelected = c.id === challenge.id
                const isSolved = solvedSimIds.includes(c.id)
                return (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => selectChallenge(c.id)}
                    className={`w-full rounded-xl border p-3 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[var(--olive-border)] bg-[var(--olive-soft)] shadow-xs'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)] truncate">
                        {t(c.difficulty)} · {c.category}
                      </span>
                      {isSolved && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-mono-tech font-bold text-[var(--olive)] shrink-0">
                          <CheckCircle2 className="h-3 w-3" />
                          OK
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                      {c.title}
                    </div>
                  </button>
                )
              })}
            </div>

            {/* Right Interactive 3D Practice Workspace */}
            <div className="space-y-4 min-w-0">
              {/* Header & Status Banner */}
              <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 lg:p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="inline-flex items-center gap-1 rounded-full border border-[var(--amber-border)] bg-[var(--amber-soft)] px-2.5 py-0.5 text-[10px] font-mono-tech font-semibold text-[var(--amber)]">
                        <Target className="h-3 w-3" />
                        {t(challenge.difficulty)}
                      </span>
                      <span className="font-mono-tech text-[11px] text-[var(--text-muted)]">
                        {challenge.category}
                      </span>
                    </div>
                    <h2 className="font-display text-lg lg:text-xl font-bold text-[var(--text-primary)]">
                      {challenge.title}
                    </h2>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setParams(challenge.initialParams)
                      setReplayCounter((c) => c + 1)
                    }}
                    className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-mono-tech text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    {t('Reiniciar')}
                  </button>
                </div>

                <p className="text-sm text-[var(--text-secondary)] leading-relaxed">
                  {challenge.scenario}
                </p>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-stage)] px-3.5 py-2 text-xs text-[var(--text-primary)]">
                  <strong className="font-mono-tech uppercase text-[var(--amber)]">Meta: </strong>
                  {challenge.constraint}
                </div>

                {/* 2xl Side-by-Side Workbench: Giant 3D Canvas left | Prediction + Sliders + Eval right */}
                <div className="grid grid-cols-1 2xl:grid-cols-[1fr_410px] gap-4 items-start">
                  <div className="space-y-3 min-w-0">
                    {/* Live 3D Isometric Topology reacting to EVERY change! */}
                    <IsometricCanvas
                      stepKey={`practice-${challenge.id}`}
                      nodes={topology.nodes}
                      edges={topology.edges}
                      sequence={topology.sequence}
                      hudPills={topology.hudPills}
                      diagramNote={topology.diagramNote}
                      isPlaying={isPlaying}
                      replayCounter={replayCounter}
                      onTogglePlay={() => setIsPlaying((p) => !p)}
                      onReplay={() => {
                        setReplayCounter((c) => c + 1)
                        setIsPlaying(true)
                      }}
                      stageHeightClass="h-[340px] sm:h-[385px] lg:h-[420px] 2xl:h-[490px]"
                    />

                    {/* Before vs After Telemetry Comparison Strip */}
                    <div className="cq-panel rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-3 space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[10px] font-mono-tech uppercase tracking-wider text-[var(--text-muted)]">
                        <span>{t('Comparativa en vivo · Antes vs. Después')}</span>
                        <span>{t('Cifras = supuestos pedagógicos del simulador')}</span>
                      </div>
                      <div className="cq-metrics-grid">
                        <ComparePill
                          label={t('p95 Latencia')}
                          before={`${baselineResult.p95LatencyMs} ms`}
                          now={result.bottleneck === 'outage' ? t('CAÍDO') : `${result.p95LatencyMs} ms`}
                          delta={latencyDelta === 0 ? t('igual') : `${latencyDelta > 0 ? '+' : ''}${latencyDelta} ms`}
                          good={latencyDelta < 0 || result.p95LatencyMs < 110}
                        />
                        <ComparePill
                          label={t('CPU API')}
                          before={`${baselineResult.apiCpuPct}%`}
                          now={`${result.apiCpuPct}%`}
                          delta={`${result.apiCpuPct - baselineResult.apiCpuPct >= 0 ? '+' : ''}${result.apiCpuPct - baselineResult.apiCpuPct}%`}
                          good={result.apiCpuPct < 70}
                        />
                        <ComparePill
                          label={t('CPU BD')}
                          before={`${baselineResult.dbCpuPct}%`}
                          now={`${result.dbCpuPct}%`}
                          delta={`${result.dbCpuPct - baselineResult.dbCpuPct >= 0 ? '+' : ''}${result.dbCpuPct - baselineResult.dbCpuPct}%`}
                          good={result.dbCpuPct < 65}
                        />
                        <ComparePill
                          label={t('Errores')}
                          before={`${baselineResult.errorRatePct}%`}
                          now={`${result.errorRatePct}%`}
                          delta={result.errorRatePct === 0 ? t('0% limpio') : t('activo')}
                          good={result.errorRatePct === 0}
                        />
                        <ComparePill
                          label={t('FinOps est.')}
                          before={`$${baselineResult.monthlyCostUsd}/m`}
                          now={`$${result.monthlyCostUsd}/m`}
                          delta={costDelta === 0 ? t('igual') : `${costDelta > 0 ? '+' : ''}$${costDelta}`}
                          good={costDelta <= 120}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="space-y-3 min-w-0">
                    {/* Step 1: Active-Recall Prediction Prompt (Alfieri / Roediger evidence-based cycle) */}
                <div className="rounded-xl border border-[var(--lavender-border)] bg-[var(--lavender-soft)]/55 p-3.5 space-y-2.5">
                  <div className="flex items-center gap-1.5 font-mono-tech text-[11px] uppercase font-bold text-[var(--lavender)]">
                    <HelpCircle className="h-3.5 w-3.5" />
                    {t('Paso 1 · Predice antes de mover controles')}
                  </div>
                  <p className="text-xs font-medium text-[var(--text-primary)]">
                    {challenge.predictionQuestion}
                  </p>
                  <div className="grid grid-cols-1 gap-1.5">
                    {challenge.predictionOptions.map((opt, idx) => {
                      const picked = selectedPrediction === idx
                      const isCorrect = idx === challenge.correctPredictionIndex
                      const showResult = selectedPrediction !== null
                      return (
                        <button
                          key={idx}
                          type="button"
                          onClick={() => setSelectedPrediction(idx)}
                          className={`rounded-lg border px-3 py-2 text-left text-xs transition-colors cursor-pointer ${
                            showResult && isCorrect
                              ? 'border-[var(--olive-border)] bg-[var(--olive-soft)] text-[var(--text-primary)] font-semibold'
                              : picked && !isCorrect
                                ? 'border-[var(--coral-border)] bg-[var(--coral-soft)] text-[var(--text-primary)]'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                          }`}
                        >
                          {opt}
                        </button>
                      )
                    })}
                  </div>
                  {selectedPrediction !== null && (
                    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs text-[var(--text-primary)] leading-relaxed">
                      <strong
                        className={
                          selectedPrediction === challenge.correctPredictionIndex
                            ? 'text-[var(--olive)]'
                            : 'text-[var(--amber)]'
                        }
                      >
                        {selectedPrediction === challenge.correctPredictionIndex
                          ? t('¡Predicción acertada!')
                          : t('Pista clave:')}{' '}
                      </strong>
                      {challenge.predictionExplanation}
                    </div>
                  )}
                </div>

                {/* Step 2: Focused Scenario Controls */}
                <div className="cq-panel rounded-xl border border-[var(--border-strong)] bg-[var(--bg-elevated)] p-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 font-mono-tech text-xs uppercase font-semibold text-[var(--text-primary)]">
                      <Sliders className="h-3.5 w-3.5 text-[var(--olive)]" />
                      {t('Paso 2 · Aplica el cambio mínimo y observa el diagrama 3D')}
                    </div>
                    <span className="font-mono-tech text-[10px] text-[var(--text-muted)]">
                      {t('Solo controles relevantes al escenario')}
                    </span>
                  </div>

                  <div className="cq-controls-grid">
                    {challenge.levers.includes('replicas') && (
                      <div className="space-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3">
                        <div className="flex items-center justify-between text-xs">
                          <span className="text-[var(--text-secondary)]">{t('Servidores API (Réplicas)')}</span>
                          <span className="font-mono-tech font-bold text-[var(--blue)]">
                            {t('{healthy} / {total} sanos', { healthy: result.healthyReplicas, total: params.replicas })}
                          </span>
                        </div>
                        <Slider.Root
                          value={[params.replicas]}
                          min={1}
                          max={6}
                          step={1}
                          onValueChange={([v]) => updateParams({ replicas: v })}
                          aria-label={t('Número de servidores API')}
                          className="relative flex h-5 w-full touch-none select-none items-center"
                        >
                          <Slider.Track className="relative h-1.5 w-full grow rounded-full bg-[var(--border-subtle)]">
                            <Slider.Range className="absolute h-full rounded-full bg-[var(--blue)]" />
                          </Slider.Track>
                          <Slider.Thumb className="block h-4 w-4 rounded-full border-2 border-[var(--blue)] bg-[var(--bg-elevated)] shadow cursor-grab" />
                        </Slider.Root>
                      </div>
                    )}

                    {challenge.levers.includes('protocol') && (
                      <div className="space-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3 min-w-0">
                        <div className="text-xs text-[var(--text-secondary)]">{t('Protocolo de red:')}</div>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-1">
                          {PROTOCOLS.map((proto) => (
                            <button
                              key={proto}
                              type="button"
                              onClick={() => updateParams({ protocol: proto })}
                              className={`rounded-md px-2 py-1 text-[11px] font-mono-tech text-center truncate cursor-pointer ${
                                params.protocol === proto
                                  ? 'bg-[var(--olive-soft)] text-[var(--olive)] border border-[var(--olive-border)] font-semibold'
                                  : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                              }`}
                            >
                              {proto}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {challenge.levers
                      .filter(
                        (l): l is Exclude<PracticeLever, 'qps' | 'replicas' | 'protocol'> =>
                          l !== 'qps' && l !== 'replicas' && l !== 'protocol',
                      )
                      .map((lever) => {
                        const meta = TOGGLE_META[lever]
                        const checked = Boolean(params[lever])
                        return (
                          <label
                            key={lever}
                            className={`flex items-center justify-between gap-3 rounded-lg border p-3 cursor-pointer transition-colors ${
                              checked
                                ? meta.danger
                                  ? 'border-[var(--coral-border)] bg-[var(--coral-soft)]/50'
                                  : 'border-[var(--olive-border)] bg-[var(--olive-soft)]/45'
                                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)]'
                            }`}
                          >
                            <div className="min-w-0">
                              <div className="text-xs font-semibold text-[var(--text-primary)]">
                                {t(meta.label)}
                              </div>
                              <div className="text-[11px] text-[var(--text-secondary)] leading-snug">
                                {t(meta.desc)}
                              </div>
                            </div>
                            <Switch.Root
                              checked={checked}
                              onCheckedChange={(val) => updateParams({ [lever]: val })}
                              className={`relative h-5 w-9 shrink-0 rounded-full border border-[var(--border-strong)] bg-[var(--bg-stage)] transition-colors cursor-pointer ${
                                meta.danger
                                  ? 'data-[state=checked]:bg-[var(--coral)]'
                                  : 'data-[state=checked]:bg-[var(--olive)]'
                              }`}
                            >
                              <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-[var(--text-primary)] data-[state=checked]:bg-[#181613] transition-transform data-[state=checked]:translate-x-[18px]" />
                            </Switch.Root>
                          </label>
                        )
                      })}
                  </div>
                </div>

                {/* Live Evaluation & Trade-off / New Risk Banner */}
                <div
                  className={`rounded-xl border p-3.5 text-xs space-y-1.5 ${
                    evaluation.passed
                      ? 'border-[var(--olive-border)] bg-[var(--olive-soft)]'
                      : 'border-[var(--border-strong)] bg-[var(--bg-elevated)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 font-mono-tech font-bold">
                    <span className="inline-flex items-center gap-1.5">
                      {evaluation.passed ? (
                        <>
                          <Trophy className="h-4 w-4 text-[var(--olive)]" />
                          <span className="text-[var(--olive)]">{t('¡ESCENARIO SUPERADO!')}</span>
                        </>
                      ) : (
                        <>
                          <Sparkles className="h-4 w-4 text-[var(--amber)]" />
                          <span className="text-[var(--text-primary)]">{t('Diagnóstico en vivo')}</span>
                        </>
                      )}
                    </span>
                    {!evaluation.passed && (
                      <button
                        type="button"
                        onClick={() => updateParams(challenge.solutionHintPatch)}
                        className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-0.5 text-[10px] font-normal text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {t('Aplicar pista')}
                      </button>
                    )}
                  </div>
                  <div className="font-mono-tech text-[var(--text-secondary)]">{evaluation.feedback}</div>
                  {evaluation.passed && (
                    <div className="space-y-1 pt-2 mt-1 border-t border-[var(--olive-border)] text-[var(--text-primary)] leading-relaxed">
                      <p>{challenge.tradeoffNote}</p>
                      <p className="flex items-start gap-1.5 text-[var(--amber)]">
                        <AlertTriangle className="h-3.5 w-3.5 mt-0.5 shrink-0" />
                        <span className="text-[var(--text-primary)]">{challenge.newRiskNote}</span>
                      </p>
                    </div>
                  )}
                </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        ) : (
          /* Mode 2: Audita Código Generado por IA + 8-Point Checklist */
          <div className="grid grid-cols-1 lg:grid-cols-[290px_1fr] gap-5 items-start">
            <div className="space-y-2">
              {AI_AUDIT_CASES.map((a) => {
                const isSelected = a.id === auditCase.id
                const isSolved = solvedAiIds.includes(a.id)
                return (
                  <button
                    key={a.id}
                    type="button"
                    onClick={() => {
                      setActiveAuditId(a.id)
                      setAuditSelection(null)
                    }}
                    className={`w-full rounded-xl border p-3.5 text-left transition-all cursor-pointer ${
                      isSelected
                        ? 'border-[var(--lavender-border)] bg-[var(--lavender-soft)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
                        {t(a.difficulty)}
                      </span>
                      {isSolved && (
                        <span className="inline-flex items-center gap-0.5 text-[10px] font-mono-tech font-bold text-[var(--olive)]">
                          <CheckCircle2 className="h-3 w-3" />
                          {t('Auditado')}
                        </span>
                      )}
                    </div>
                    <div className="text-xs font-semibold text-[var(--text-primary)] leading-snug">
                      {a.title}
                    </div>
                  </button>
                )
              })}

              {/* 8-Point AI Code Review Checklist */}
              <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-3.5 space-y-2 mt-4">
                <div className="flex items-center gap-1.5 font-mono-tech text-[10px] uppercase font-bold text-[var(--olive)]">
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  {t('Checklist · 8 preguntas al revisar IA')}
                </div>
                <ol className="space-y-1.5 text-[11px] text-[var(--text-secondary)] list-decimal pl-4">
                  {AI_REVIEW_CHECKLIST.map((q, i) => (
                    <li key={i} className="leading-snug">
                      {q}
                    </li>
                  ))}
                </ol>
              </div>
            </div>

            <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs font-mono-tech uppercase text-[var(--lavender)]">
                <ShieldAlert className="h-4 w-4" />
                {t('Auditoría de código generado por IA · Caso {n}/{total}', {
                  n: auditCase.number,
                  total: AI_AUDIT_CASES.length,
                })}
              </div>
              <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                {auditCase.title}
              </h2>
              <p className="text-sm text-[var(--text-secondary)]">{auditCase.context}</p>

              <pre className="overflow-x-auto rounded-xl border border-[var(--border-strong)] bg-[var(--bg-stage)] p-4 font-mono-tech text-xs text-[var(--text-primary)] leading-relaxed">
                <code>{auditCase.aiCode}</code>
              </pre>

              <div className="space-y-2">
                <div className="text-sm font-semibold text-[var(--text-primary)]">
                  {auditCase.question}
                </div>
                <div className="space-y-2">
                  {auditCase.options.map((opt, idx) => {
                    const picked = auditSelection === idx
                    const isRight = idx === auditCase.correctIndex
                    const revealed = auditSelection !== null
                    return (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => handleSelectAuditAnswer(idx)}
                        className={`w-full rounded-xl border p-3 text-left text-xs transition-colors cursor-pointer ${
                          revealed && isRight
                            ? 'border-[var(--olive-border)] bg-[var(--olive-soft)] text-[var(--text-primary)] font-semibold'
                            : picked && !isRight
                              ? 'border-[var(--coral-border)] bg-[var(--coral-soft)] text-[var(--text-primary)]'
                              : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                        }`}
                      >
                        {opt}
                      </button>
                    )
                  })}
                </div>
              </div>

              {auditSelection !== null && (
                <div className="rounded-xl border border-[var(--olive-border)] bg-[var(--olive-soft)]/50 p-4 space-y-2 text-xs leading-relaxed">
                  <div className="font-mono-tech font-bold uppercase text-[var(--olive)]">
                    {auditSelection === auditCase.correctIndex
                      ? t('¡Bug detectado antes de llegar a producción!')
                      : t('Revisa este detalle crítico:')}
                  </div>
                  <p className="text-[var(--text-primary)]">
                    <strong>{t('Por qué falla:')}</strong> {auditCase.whyItFails}
                  </p>
                  <p className="text-[var(--text-primary)]">
                    <strong>{t('Corrección recomendada:')}</strong> {auditCase.correctFix}
                  </p>
                  <p className="text-[var(--text-secondary)] border-t border-[var(--olive-border)] pt-2">
                    <strong className="text-[var(--text-primary)]">{t('Prueba empírica obligatoria:')}</strong>{' '}
                    {auditCase.verificationProof}
                  </p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function ComparePill({
  label,
  before,
  now,
  delta,
  good,
}: {
  label: string
  before: string
  now: string
  delta: string
  good: boolean
}) {
  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-2 space-y-0.5">
      <div className="text-[10px] font-mono-tech uppercase text-[var(--text-muted)]">{label}</div>
      <div className="flex items-baseline gap-1.5 font-mono-tech">
        <span className="text-[10px] line-through text-[var(--text-muted)]">{before}</span>
        <span className={`text-xs font-bold ${good ? 'text-[var(--olive)]' : 'text-[var(--coral)]'}`}>
          {now}
        </span>
      </div>
      <div className={`text-[10px] font-mono-tech ${good ? 'text-[var(--olive)]' : 'text-[var(--amber)]'}`}>
        {delta}
      </div>
    </div>
  )
}
