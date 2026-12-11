import * as Switch from '@radix-ui/react-switch'
import {
  AlertTriangle,
  CheckCircle2,
  Plus,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import {
  WHITEBOARD_PALETTE,
  type WhiteboardItemId,
  type WhiteboardPolicies,
  auditWhiteboard,
  buildWhiteboardDiagram,
} from '../engine/architectureAuditor'
import { IsometricCanvas } from './IsometricCanvas'

const TEMPLATES: Array<{
  id: string
  name: string
  desc: string
  nodes: WhiteboardItemId[]
  policies: WhiteboardPolicies
}> = [
  {
    id: 'spof',
    name: 'MVP con SPOF (para corregir)',
    desc: '1 API + 1 BD sin caché, sin auth ni observabilidad',
    nodes: ['client', 'api-1', 'db-primary'],
    policies: { rateLimit: false, idempotencyKey: false, circuitBreaker: false, multiAZ: false },
  },
  {
    id: 'senior',
    name: 'Arquitectura Senior 100/100',
    desc: 'Sin SPOF, caché, Auth, OTel y políticas completas',
    nodes: ['client', 'cdn', 'lb', 'auth', 'api-1', 'api-2', 'cache', 'queue', 'db-primary', 'db-replica', 'otel'],
    policies: { rateLimit: true, idempotencyKey: true, circuitBreaker: true, multiAZ: true },
  },
  {
    id: 'blank',
    name: 'Lienzo desde cero',
    desc: 'Solo Clientes: añade tus piezas una por una',
    nodes: ['client'],
    policies: { rateLimit: false, idempotencyKey: false, circuitBreaker: false, multiAZ: false },
  },
]

export function WhiteboardAuditorTab() {
  const [activeIds, setActiveIds] = useState<WhiteboardItemId[]>(TEMPLATES[0].nodes)
  const [policies, setPolicies] = useState<WhiteboardPolicies>(TEMPLATES[0].policies)
  const [isPlaying, setIsPlaying] = useState(true)
  const [replayCounter, setReplayCounter] = useState(0)

  const toggleNode = (id: WhiteboardItemId) => {
    setActiveIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    )
    setReplayCounter((c) => c + 1)
  }

  const togglePolicy = (key: keyof WhiteboardPolicies) => {
    setPolicies((prev) => ({ ...prev, [key]: !prev[key] }))
  }

  const applyTemplate = (tpl: (typeof TEMPLATES)[number]) => {
    setActiveIds(tpl.nodes)
    setPolicies(tpl.policies)
    setReplayCounter((c) => c + 1)
  }

  const report = useMemo(() => auditWhiteboard(activeIds, policies), [activeIds, policies])
  const diagram = useMemo(() => buildWhiteboardDiagram(activeIds, policies), [activeIds, policies])

  const gradeTone =
    report.grade === 'Producción Senior'
      ? 'border-[var(--olive-border)] bg-[var(--olive-soft)] text-[var(--olive)]'
      : report.grade === 'Escala Media'
        ? 'border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber)]'
        : 'border-[var(--coral-border)] bg-[var(--coral-soft)] text-[var(--coral)]'

  return (
    <div className="grid grid-cols-1 xl:grid-cols-[310px_1fr] 2xl:grid-cols-[290px_1fr_360px] gap-5 items-start">
      {/* Left Palette & Policies */}
      <div className="space-y-4">
        <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <span className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)]">
              Plantillas de inicio
            </span>
            <button
              type="button"
              onClick={() => applyTemplate(TEMPLATES[2])}
              className="inline-flex items-center gap-1 text-[11px] font-mono-tech text-[var(--text-muted)] hover:text-[var(--coral)] cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Limpiar
            </button>
          </div>
          <div className="space-y-1.5">
            {TEMPLATES.map((tpl) => (
              <button
                key={tpl.id}
                type="button"
                onClick={() => applyTemplate(tpl)}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-stage)] px-3 py-2 text-left hover:border-[var(--olive)] transition-colors cursor-pointer"
              >
                <div className="text-xs font-semibold text-[var(--text-primary)]">{tpl.name}</div>
                <div className="text-[11px] text-[var(--text-secondary)]">{tpl.desc}</div>
              </button>
            ))}
          </div>
        </div>

        {/* Component Palette */}
        <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 space-y-3">
          <div className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Piezas en el lienzo ({activeIds.length}/{WHITEBOARD_PALETTE.length})
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-1 gap-1.5">
            {WHITEBOARD_PALETTE.map((item) => {
              const active = activeIds.includes(item.id)
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => toggleNode(item.id)}
                  className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-left text-xs transition-colors cursor-pointer ${
                    active
                      ? 'border-[var(--olive-border)] bg-[var(--olive-soft)] text-[var(--text-primary)] font-medium'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-stage)]/60 text-[var(--text-secondary)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="truncate">{item.label}</div>
                    <div className="text-[10px] font-mono-tech text-[var(--text-muted)] truncate">
                      {item.sublabel}
                    </div>
                  </div>
                  {active ? (
                    <Trash2 className="h-3.5 w-3.5 text-[var(--olive)] shrink-0" />
                  ) : (
                    <Plus className="h-3.5 w-3.5 text-[var(--text-muted)] shrink-0" />
                  )}
                </button>
              )
            })}
          </div>
        </div>

        {/* Senior Resilience Policies */}
        <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 space-y-2.5">
          <div className="font-mono-tech text-[11px] font-bold uppercase tracking-wider text-[var(--text-primary)]">
            Políticas de Resiliencia
          </div>
          {(
            [
              ['rateLimit', 'Rate Limiting / Backpressure'],
              ['idempotencyKey', 'Idempotency-Key en escrituras'],
              ['circuitBreaker', 'Circuit Breaker + Timeouts'],
              ['multiAZ', 'Despliegue Multi-AZ'],
            ] as Array<[keyof WhiteboardPolicies, string]>
          ).map(([key, label]) => (
            <div key={key} className="flex items-center justify-between gap-2 text-xs">
              <span className="text-[var(--text-secondary)]">{label}</span>
              <Switch.Root
                checked={policies[key]}
                onCheckedChange={() => togglePolicy(key)}
                className="relative h-5 w-9 rounded-full border border-[var(--border-strong)] bg-[var(--bg-stage)] data-[state=checked]:bg-[var(--olive)] cursor-pointer transition-colors"
              >
                <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-[#faf6ee] shadow-xs transition-transform data-[state=checked]:translate-x-[18px]" />
              </Switch.Root>
            </div>
          ))}
        </div>
      </div>

      {/* Center Stage */}
      <div className="space-y-4 min-w-0">
        <IsometricCanvas
          stepKey={`wb-${activeIds.join('-')}-${policies.rateLimit}-${policies.multiAZ}`}
          nodes={diagram.nodes}
          edges={diagram.edges}
          sequence={diagram.sequence}
          hudPills={[
            {
              label: 'Puntuación Senior',
              value: `${report.score} / 100`,
              tone: report.score >= 85 ? 'olive' : report.score >= 55 ? 'amber' : 'coral',
            },
            {
              label: 'SPOF Críticos',
              value: String(report.criticalCount),
              tone: report.criticalCount === 0 ? 'olive' : 'coral',
            },
            {
              label: 'Diagnóstico',
              value: report.grade,
              tone: report.score >= 85 ? 'olive' : report.score >= 55 ? 'amber' : 'coral',
            },
          ]}
          diagramNote="Añade o quita piezas a la izquierda para ver cómo cambia el veredicto del auditor de arquitectura en tiempo real."
          isPlaying={isPlaying}
          replayCounter={replayCounter}
          onTogglePlay={() => setIsPlaying((p) => !p)}
          onReplay={() => setReplayCounter((c) => c + 1)}
          className="min-h-[420px] 2xl:min-h-[540px]"
        />
      </div>

      {/* Right Real-Time SPOF Auditor Report (sits beside canvas on 2xl, below on smaller screens) */}
      <section className="xl:col-span-2 2xl:col-span-1 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 space-y-3 min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[var(--border-subtle)] pb-3">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-[var(--olive)]" />
            <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
              Auditoría Automática (SPOF)
            </h2>
          </div>
          <span className={`rounded-full border px-3 py-0.5 font-mono-tech text-xs font-bold ${gradeTone}`}>
            {report.score}/100 · {report.grade}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 2xl:grid-cols-1 gap-2.5">
          {report.findings.map((f) => (
            <div
              key={f.id}
              className={`rounded-lg border p-3 text-xs space-y-1 ${
                f.severity === 'critical'
                  ? 'border-[var(--coral-border)] bg-[var(--coral-soft)]/70'
                  : f.severity === 'warning'
                    ? 'border-[var(--amber-border)] bg-[var(--amber-soft)]/60'
                    : 'border-[var(--olive-border)] bg-[var(--olive-soft)]/50'
              }`}
            >
              <div className="flex items-center gap-1.5 font-semibold text-[var(--text-primary)]">
                {f.severity === 'critical' ? (
                  <ShieldAlert className="h-3.5 w-3.5 text-[var(--coral)] shrink-0" />
                ) : f.severity === 'warning' ? (
                  <AlertTriangle className="h-3.5 w-3.5 text-[var(--amber)] shrink-0" />
                ) : (
                  <ShieldCheck className="h-3.5 w-3.5 text-[var(--olive)] shrink-0" />
                )}
                <span>{f.title}</span>
              </div>
              <p className="text-[11px] text-[var(--text-secondary)] leading-relaxed">{f.detail}</p>
            </div>
          ))}
        </div>

        {report.score === 100 && report.criticalCount === 0 && (
          <div className="flex items-center gap-2 rounded-lg border border-[var(--olive-border)] bg-[var(--olive-soft)] px-3 py-2 text-xs font-medium text-[var(--olive)]">
            <CheckCircle2 className="h-4 w-4 shrink-0" />
            Arquitectura lista para producción: cero puntos únicos de fallo (SPOF) y controles Senior completos.
          </div>
        )}
      </section>
    </div>
  )
}
