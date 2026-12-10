import * as Slider from '@radix-ui/react-slider'
import * as Switch from '@radix-ui/react-switch'
import { Activity, AlertTriangle, CheckCircle2, RotateCcw, Sliders, Zap } from 'lucide-react'
import { LEVER_META, type PracticeLever } from '../data/challenges'
import type { ProtocolType, SimParams, SimResult } from '../engine/simulator'
import { tSource, useT } from '../i18n'

interface WhatIfPanelProps {
  params: SimParams
  result: SimResult
  onChange: (patch: Partial<SimParams>) => void
  onReset: () => void
  /** Palancas propias del tema de la lección (Outbox, DLQ, Load Shedding...). */
  extraLevers?: PracticeLever[]
  /** Nombre y descripción que la misión da a una palanca (si la representa con otro sentido). */
  leverLabels?: Partial<Record<PracticeLever, { label: string; desc: string }>>
}

type ToggleLever = keyof typeof LEVER_META
const BASE_TOGGLES: ToggleLever[] = ['cacheEnabled', 'nodeFailure']

const PROTOCOLS: ProtocolType[] = ['REST', 'gRPC', 'GraphQL', 'WebSocket']

export function WhatIfPanel({ params, result, onChange, onReset, extraLevers = [], leverLabels = {} }: WhatIfPanelProps) {
  const t = useT()
  const topicToggles = extraLevers.filter(
    (l): l is ToggleLever => l in LEVER_META && !BASE_TOGGLES.includes(l as ToggleLever),
  )
  const statusColor =
    result.health === 'critical'
      ? 'border-[var(--coral-border)] bg-[var(--coral-soft)] text-[var(--coral)]'
      : result.health === 'degraded'
        ? 'border-[var(--amber-border)] bg-[var(--amber-soft)] text-[var(--amber)]'
        : 'border-[var(--olive-border)] bg-[var(--olive-soft)] text-[var(--olive)]'

  return (
    <section
      aria-label={t('Simulador interactivo What-If')}
      className="cq-panel rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 space-y-4"
    >
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sliders className="h-4 w-4 text-[var(--olive)]" />
          <h3 className="text-xs font-mono-tech uppercase tracking-wider font-semibold text-[var(--text-primary)]">
            {t('Simulador en vivo «What-If»')}
          </h3>
          <span className="rounded-full border border-[var(--olive-border)] bg-[var(--olive-soft)] px-2 py-0.5 text-[10px] font-mono-tech text-[var(--olive)]">
            {t('Controles reales')}
          </span>
        </div>

        <button
          type="button"
          onClick={onReset}
          className="inline-flex items-center gap-1 rounded-md border border-[var(--border-subtle)] px-2 py-1 text-[11px] font-mono-tech text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:border-[var(--border-strong)] cursor-pointer"
        >
          <RotateCcw className="h-3 w-3" />
          {t('Restablecer')}
        </button>
      </div>

      {/* Live Telemetry Metrics Row (Container Query responsive) */}
      <div className="cq-metrics-grid">
        <MetricPill
          label={t('Latencia p95')}
          value={result.bottleneck === 'outage' ? t('CAÍDO') : `${result.p95LatencyMs} ms`}
          tone={result.p95LatencyMs >= 400 || result.bottleneck === 'outage' ? 'coral' : result.p95LatencyMs >= 160 ? 'amber' : 'olive'}
        />
        <MetricPill
          label={t('CPU API')}
          value={`${result.apiCpuPct}%`}
          tone={result.apiCpuPct >= 85 ? 'coral' : result.apiCpuPct >= 65 ? 'amber' : 'blue'}
        />
        <MetricPill
          label={t('CPU Base Datos')}
          value={`${result.dbCpuPct}%`}
          tone={result.dbCpuPct >= 85 ? 'coral' : result.dbCpuPct >= 65 ? 'amber' : 'lavender'}
        />
        <MetricPill
          label={t('Cache Hit')}
          value={params.cacheEnabled ? `${result.cacheHitRatePct}%` : 'OFF'}
          tone={params.cacheEnabled ? 'olive' : 'neutral'}
        />
        <MetricPill
          label={t('Tasa Errores')}
          value={`${result.errorRatePct}%`}
          tone={result.errorRatePct > 0 ? 'coral' : 'olive'}
        />
      </div>

      {/* Controls Grid (Container Query responsive) */}
      <div className="cq-controls-grid pt-1">
        {/* QPS Slider */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)]">{t('Tráfico entrante (QPS)')}</span>
            <span className="font-mono-tech font-semibold text-[var(--amber)]">
              {params.qps.toLocaleString()} req/s
            </span>
          </div>
          <Slider.Root
            value={[params.qps]}
            min={50}
            max={4000}
            step={50}
            onValueChange={([v]) => onChange({ qps: v })}
            aria-label={t('Tráfico entrante en peticiones por segundo')}
            className="relative flex h-5 w-full touch-none select-none items-center"
          >
            <Slider.Track className="relative h-1.5 w-full grow rounded-full bg-[var(--border-subtle)]">
              <Slider.Range className="absolute h-full rounded-full bg-[var(--amber)]" />
            </Slider.Track>
            <Slider.Thumb className="block h-4 w-4 rounded-full border-2 border-[var(--amber)] bg-[var(--bg-elevated)] shadow cursor-grab focus:outline-none focus:ring-2 focus:ring-[var(--amber)]" />
          </Slider.Root>
        </div>

        {/* Replicas Slider */}
        <div className="space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="text-[var(--text-secondary)]">{t('Servidores API (Réplicas)')}</span>
            <span className="font-mono-tech font-semibold text-[var(--blue)]">
              {t('{healthy} / {total} sanos', { healthy: result.healthyReplicas, total: params.replicas })}
            </span>
          </div>
          <Slider.Root
            value={[params.replicas]}
            min={1}
            max={6}
            step={1}
            onValueChange={([v]) => onChange({ replicas: v })}
            aria-label={t('Número de servidores API')}
            className="relative flex h-5 w-full touch-none select-none items-center"
          >
            <Slider.Track className="relative h-1.5 w-full grow rounded-full bg-[var(--border-subtle)]">
              <Slider.Range className="absolute h-full rounded-full bg-[var(--blue)]" />
            </Slider.Track>
            <Slider.Thumb className="block h-4 w-4 rounded-full border-2 border-[var(--blue)] bg-[var(--bg-elevated)] shadow cursor-grab focus:outline-none focus:ring-2 focus:ring-[var(--blue)]" />
          </Slider.Root>
        </div>

        {/* Toggles Row: Cache + Fault Injection */}
        <div className="flex flex-wrap items-center gap-4">
          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
            <Switch.Root
              checked={params.cacheEnabled}
              onCheckedChange={(checked) => onChange({ cacheEnabled: checked })}
              className="relative h-5 w-9 rounded-full border border-[var(--border-strong)] bg-[var(--bg-stage)] data-[state=checked]:bg-[var(--olive)] transition-colors cursor-pointer"
            >
              <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-[var(--text-primary)] data-[state=checked]:bg-[#181613] transition-transform data-[state=checked]:translate-x-[18px]" />
            </Switch.Root>
            <span>{t('Caché Redis')} {params.cacheEnabled ? `(TTL ${params.cacheTtlSec}s)` : '(OFF)'}</span>
          </label>

          <label className="inline-flex items-center gap-2 text-xs text-[var(--text-primary)] cursor-pointer">
            <Switch.Root
              checked={params.nodeFailure}
              onCheckedChange={(checked) => onChange({ nodeFailure: checked })}
              className="relative h-5 w-9 rounded-full border border-[var(--border-strong)] bg-[var(--bg-stage)] data-[state=checked]:bg-[var(--coral)] transition-colors cursor-pointer"
            >
              <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-[var(--text-primary)] data-[state=checked]:bg-[#181613] transition-transform data-[state=checked]:translate-x-[18px]" />
            </Switch.Root>
            <span className={params.nodeFailure ? 'text-[var(--coral)] font-medium' : ''}>
              {t('Inyectar caída de 1 nodo')}
            </span>
          </label>
        </div>

        {/* Palancas propias del tema de la lección */}
        {topicToggles.length > 0 && (
          <div className="space-y-1.5">
            <div className="text-xs text-[var(--text-secondary)]">{t('Técnicas de esta lección:')}</div>
            <div className="flex flex-wrap items-start gap-x-4 gap-y-2">
              {topicToggles.map((lever) => (
                <label
                  key={lever}
                  className="inline-flex items-start gap-2 text-xs text-[var(--text-primary)] cursor-pointer max-w-[260px]"
                >
                  <Switch.Root
                    checked={!!params[lever]}
                    onCheckedChange={(checked) => onChange({ [lever]: checked } as Partial<SimParams>)}
                    className="relative mt-0.5 h-5 w-9 shrink-0 rounded-full border border-[var(--border-strong)] bg-[var(--bg-stage)] data-[state=checked]:bg-[var(--olive)] transition-colors cursor-pointer"
                  >
                    <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-[var(--text-primary)] data-[state=checked]:bg-[#181613] transition-transform data-[state=checked]:translate-x-[18px]" />
                  </Switch.Root>
                  <span>
                    <span className="font-medium">{t((leverLabels[lever] ?? LEVER_META[lever]).label)}</span>
                    <span className="block text-[10px] text-[var(--text-muted)]">
                      {t((leverLabels[lever] ?? LEVER_META[lever]).desc)}
                    </span>
                  </span>
                </label>
              ))}
            </div>
          </div>
        )}

        {/* Protocol Switcher (never overflows card border at any width) */}
        <div className="space-y-1.5 min-w-0">
          <div className="text-xs text-[var(--text-secondary)]">{t('Protocolo:')}</div>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-1">
            {PROTOCOLS.map((proto) => (
              <button
                key={proto}
                type="button"
                onClick={() => onChange({ protocol: proto })}
                className={`rounded-md px-2 py-1 text-[11px] font-mono-tech text-center truncate transition-colors cursor-pointer ${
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
      </div>

      {/* Dynamic "Qué cambió y por qué" Card */}
      <div className={`rounded-lg border p-3 text-xs space-y-1 ${statusColor}`}>
        <div className="flex items-center gap-1.5 font-semibold">
          {result.health === 'critical' ? (
            <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
          ) : result.health === 'degraded' ? (
            <Activity className="h-3.5 w-3.5 shrink-0" />
          ) : (
            <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
          )}
          <span>{t('Qué cambió y por qué:')} {tSource(t, result.insight.texts.title)}</span>
        </div>
        <p className="text-[var(--text-primary)]/90 leading-relaxed">{tSource(t, result.insight.texts.summary)} {tSource(t, result.insight.texts.reason)}</p>
        <p className="inline-flex items-center gap-1 text-[var(--text-secondary)] pt-0.5">
          <Zap className="h-3 w-3 text-[var(--amber)] shrink-0" />
          <span>
            <strong className="text-[var(--text-primary)]">{t('Prueba esto:')}</strong>{' '}
            {tSource(t, result.insight.texts.tip)}
          </span>
        </p>
      </div>
    </section>
  )
}

function MetricPill({
  label,
  value,
  tone,
}: {
  label: string
  value: string
  tone: 'olive' | 'amber' | 'coral' | 'blue' | 'lavender' | 'neutral'
}) {
  const toneText =
    tone === 'coral'
      ? 'text-[var(--coral)]'
      : tone === 'amber'
        ? 'text-[var(--amber)]'
        : tone === 'olive'
          ? 'text-[var(--olive)]'
          : tone === 'blue'
            ? 'text-[var(--blue)]'
            : tone === 'lavender'
              ? 'text-[var(--lavender)]'
              : 'text-[var(--text-secondary)]'

  return (
    <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-stage)] px-2.5 py-2">
      <div className="text-[10px] font-mono-tech uppercase tracking-wide text-[var(--text-muted)]">
        {label}
      </div>
      <div className={`text-sm font-mono-tech font-bold mt-0.5 ${toneText}`}>{value}</div>
    </div>
  )
}
