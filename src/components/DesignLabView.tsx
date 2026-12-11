import * as Slider from '@radix-ui/react-slider'
import * as Switch from '@radix-ui/react-switch'
import {
  Activity,
  AlertTriangle,
  Check,
  CheckCircle2,
  ClipboardCopy,
  Container,
  Flame,
  FlaskConical,
  Plus,
  RotateCcw,
  ShieldCheck,
  Terminal,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import type { ChoreographyHop, DiagramEdge, DiagramNode } from '../data/types'
import { DEFAULT_SIM_PARAMS, type ProtocolType, runSimulation } from '../engine/simulator'
import { msg, tSource, useT } from '../i18n'
import { IsometricCanvas } from './IsometricCanvas'
import { WhiteboardAuditorTab } from './WhiteboardAuditorTab'

interface LabConfig {
  cdn: boolean
  lb: boolean
  cache: boolean
  queue: boolean
  readReplica: boolean
  replicas: number
  qps: number
  nodeFailure: boolean
  protocol: ProtocolType
}

const DEFAULT_LAB: LabConfig = {
  cdn: false,
  lb: true,
  cache: false,
  queue: false,
  readReplica: false,
  replicas: 2,
  qps: 1200,
  nodeFailure: false,
  protocol: 'REST',
}

const PRESETS: Array<{ name: string; desc: string; config: LabConfig }> = [
  {
    name: msg('MVP Básico'),
    desc: msg('1 API + PostgreSQL sin caché'),
    config: { cdn: false, lb: false, cache: false, queue: false, readReplica: false, replicas: 1, qps: 1100, nodeFailure: false, protocol: 'REST' },
  },
  {
    name: msg('Web Escala Media'),
    desc: msg('CDN + LB + 3 APIs + Redis'),
    config: { cdn: true, lb: true, cache: true, queue: false, readReplica: false, replicas: 3, qps: 1800, nodeFailure: false, protocol: 'REST' },
  },
  {
    name: msg('Alta Escala Resiliente'),
    desc: msg('Todo activo + gRPC + Réplica BD'),
    config: { cdn: true, lb: true, cache: true, queue: true, readReplica: true, replicas: 4, qps: 2800, nodeFailure: true, protocol: 'gRPC' },
  },
]

const LOCAL_LAB_EXPERIMENTS = [
  {
    id: 'race-seat',
    badge: msg('Solo Node 20+ · $0'),
    title: msg('1. Carrera de concurrencia: 100 compradores vs. 1 asiento'),
    goal: msg('Comprueba cómo SELECT → pausa → UPDATE provoca doble venta masiva, mientras que UPDATE ... WHERE state = AVAILABLE RETURNING garantiza exactamente 1 ganador y 99 conflictos HTTP 409.'),
    command: 'node lab-local/scripts/race-seat-test.mjs',
    dockerAlt: 'node lab-local/scripts/race-seat-test.mjs --mode=postgres',
    verify: msg('Invariante: ganadores === 1 y conflictos === 99.'),
  },
  {
    id: 'load-bench',
    badge: msg('Solo Node 20+ · Sección 3.2'),
    title: msg('2. Benchmark HTTP reproducible con ficha auditable'),
    goal: msg('Mide carga ofrecida vs. completada, tasa de errores y latencias p50/p95/p99 imprimiendo fecha, CPU, RAM y versión de runtime junto a cada número.'),
    command: 'node lab-local/scripts/load-bench.mjs --self-test --requests=120 --concurrency=12',
    dockerAlt: 'node lab-local/scripts/load-bench.mjs --url=http://localhost:5173/ --requests=200 --concurrency=20',
    verify: msg('Genera JSON etiquetado como "medición_local_reproducible" (nunca un supuesto sin contexto).'),
  },
  {
    id: 'mock-rag',
    badge: msg('Solo Node 20+ · Sin API keys'),
    title: msg('3. Adaptador RAG + ACL + Presupuesto de tokens ($0)'),
    goal: msg('Demuestra filtrado de permisos por organización antes del LLM, clave de caché aislada (tenant + roles + versión) y rechazo HTTP 429 al agotar el presupuesto de tokens.'),
    command: 'node lab-local/scripts/mock-rag-adapter.mjs',
    verify: msg('Invariante: 0 filtraciones entre org-alpha y org-beta + HIT en caché aislada + 429 controlado.'),
  },
  {
    id: 'pg18-explain',
    badge: msg('Docker ($0) · PostgreSQL 18'),
    title: msg('4. EXPLAIN (ANALYZE, BUFFERS), Índice Compuesto y PG 18 Skip Scan'),
    goal: msg('Carga 200,000 pedidos sintéticos, mide Seq Scan vs. Index Scan con buffers reales, prueba una consulta poco selectiva y comprueba el skip scan de PostgreSQL 18.'),
    command: 'docker exec -i sdlab-postgres psql -U sdlab -d sdlab < lab-local/sql/01-indices-explain.sql',
    verify: msg('Compara "Shared Hit/Read Buffers" y "Execution Time" antes y después del índice.'),
  },
]

const BENCHMARK_METADATA_FIELDS = [
  msg('Fecha ISO + commit/versión'),
  msg('CPU, núcleos, RAM y disco'),
  msg('Carga ofrecida vs. completada'),
  msg('Calentamiento (warmup) y concurrencia'),
  msg('Tasa de errores + p50, p95, p99'),
  msg('Etiqueta: medición vs. supuesto'),
]

export function DesignLabView() {
  const t = useT()
  const [labTab, setLabTab] = useState<'sandbox' | 'whiteboard' | 'local'>('sandbox')
  const [copiedId, setCopiedId] = useState<string | null>(null)
  const [cfg, setCfg] = useState<LabConfig>(DEFAULT_LAB)
  const [isPlaying, setIsPlaying] = useState(true)
  const [replayCounter, setReplayCounter] = useState(0)

  const copyCommand = async (id: string, cmd: string) => {
    try {
      await navigator.clipboard.writeText(cmd)
      setCopiedId(id)
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800)
    } catch {
      // ignore clipboard permission issues in restricted contexts
    }
  }

  const patch = (p: Partial<LabConfig>) => setCfg((prev) => ({ ...prev, ...p }))

  // Compute live simulation reflecting custom topology bonuses (CDN cuts static overhead, Read Replica doubles DB headroom, Queue relieves async writes)
  const simResult = useMemo(() => {
    const effectiveQps = Math.round(cfg.qps * (cfg.cdn ? 0.8 : 1) * (cfg.queue ? 0.92 : 1))
    const effectiveReplicas = cfg.lb ? cfg.replicas : 1
    const baseRes = runSimulation({
      ...DEFAULT_SIM_PARAMS,
      qps: effectiveQps,
      replicas: effectiveReplicas,
      cacheEnabled: cfg.cache,
      cacheTtlSec: 120,
      nodeFailure: cfg.nodeFailure,
      protocol: cfg.protocol,
      baseNetworkMs: cfg.cdn ? 12 : 22,
      readRatio: cfg.readReplica ? 0.92 : 0.84,
    })

    if (cfg.readReplica && baseRes.dbCpuPct > 20) {
      const relievedDb = Math.max(12, Math.round(baseRes.dbCpuPct * 0.58))
      return {
        ...baseRes,
        dbCpuPct: relievedDb,
        p95LatencyMs: Math.max(22, Math.round(baseRes.p95LatencyMs * 0.85)),
      }
    }
    return baseRes
  }, [cfg])

  // Build custom 3D isometric topology dynamically from active blocks!
  const { nodes, edges, sequence } = useMemo(() => {
    const ns: DiagramNode[] = [
      {
        id: 'client',
        label: t('Clientes'),
        sublabel: `${cfg.qps.toLocaleString()} req/s`,
        kind: 'client',
        x: 95,
        y: 225,
        tone: 'amber',
        status: 'normal',
      },
    ]
    const es: DiagramEdge[] = []
    const seq: ChoreographyHop[] = []

    let entryId = 'api'

    if (cfg.cdn) {
      ns.push({
        id: 'cdn',
        label: 'CDN Edge',
        sublabel: t('−20% estáticos'),
        kind: 'cdn',
        x: 245,
        y: 115,
        tone: 'olive',
        status: 'highlighted',
      })
      es.push({ id: 'e-c-cdn', from: 'client', to: 'cdn', type: 'response', label: t('Estáticos') })
      seq.push({ edgeId: 'e-c-cdn', durationMs: 620, dwellMs: 140, burst: 'ok' })
    }

    if (cfg.lb) {
      entryId = 'lb'
      ns.push({
        id: 'lb',
        label: t('Balanceador'),
        sublabel: t('Reparte a ×{n}', { n: cfg.replicas }),
        kind: 'lb',
        x: 265,
        y: 235,
        tone: 'olive',
        status: 'normal',
      })
      es.push({ id: 'e-c-lb', from: 'client', to: 'lb', type: 'request', label: cfg.protocol })
      es.push({ id: 'e-lb-api', from: 'lb', to: 'api', type: 'request' })
      seq.push({ edgeId: 'e-c-lb', durationMs: 620, dwellMs: 110, parallelWithPrev: cfg.cdn })
      seq.push({ edgeId: 'e-lb-api', durationMs: 620, dwellMs: 140 })
    } else {
      es.push({ id: 'e-c-api', from: 'client', to: 'api', type: 'request', label: cfg.protocol })
      seq.push({ edgeId: 'e-c-api', durationMs: 700, dwellMs: 160, parallelWithPrev: cfg.cdn })
    }

    ns.push({
      id: 'api',
      label: cfg.lb ? t('Pool API (×{n})', { n: cfg.replicas }) : t('1 Servidor API'),
      sublabel: cfg.nodeFailure ? t('{n} sanos', { n: simResult.healthyReplicas }) : t('Lógica negocio'),
      kind: 'api',
      x: 445,
      y: 230,
      tone: 'blue',
      status: simResult.bottleneck === 'outage' ? 'down' : simResult.apiCpuPct >= 82 ? 'hot' : 'normal',
    })

    if (cfg.cache) {
      ns.push({
        id: 'cache',
        label: t('Caché Redis'),
        sublabel: 'RAM · 2 ms',
        kind: 'cache',
        x: 635,
        y: 105,
        tone: 'olive',
        status: 'highlighted',
      })
      es.push({ id: 'e-api-cache', from: 'api', to: 'cache', type: 'response', label: t('HIT RAM') })
      seq.push({ edgeId: 'e-api-cache', durationMs: 580, dwellMs: 180, burst: 'ok' })
    }

    ns.push({
      id: 'db',
      label: cfg.readReplica ? t('BD Líder + Réplica') : 'PostgreSQL',
      sublabel: cfg.readReplica ? t('Lecturas repartidas') : t('BD única'),
      kind: 'db',
      x: 650,
      y: 245,
      tone: 'lavender',
      status: simResult.dbCpuPct >= 82 ? 'hot' : 'normal',
    })
    es.push({
      id: 'e-api-db',
      from: 'api',
      to: 'db',
      type: simResult.dbCpuPct >= 85 ? 'error' : 'request',
      label: cfg.cache ? t('Solo misses') : t('100% SQL'),
      dashed: cfg.cache,
    })
    seq.push({
      edgeId: 'e-api-db',
      durationMs: 680,
      dwellMs: 220,
      burst: simResult.dbCpuPct >= 85 ? 'fail' : 'ok',
      parallelWithPrev: cfg.cache,
    })

    if (cfg.queue) {
      ns.push({
        id: 'queue',
        label: t('Cola Async'),
        sublabel: t('Tareas lentas'),
        kind: 'queue',
        x: 615,
        y: 365,
        tone: 'lavender',
        status: 'normal',
      })
      es.push({ id: 'e-api-q', from: 'api', to: 'queue', type: 'event', label: t('Async'), dashed: true })
      seq.push({ edgeId: 'e-api-q', durationMs: 640, dwellMs: 200, parallelWithPrev: true })
    }

    // Return response to client
    es.push({
      id: 'e-ret',
      from: entryId === 'lb' ? 'lb' : 'api',
      to: 'client',
      type: simResult.errorRatePct > 0 ? 'error' : 'response',
      label: simResult.errorRatePct > 0 ? t('{n}% err', { n: simResult.errorRatePct }) : `${simResult.p95LatencyMs} ms`,
    })
    seq.push({
      edgeId: 'e-ret',
      durationMs: 680,
      dwellMs: 360,
      burst: simResult.errorRatePct > 0 ? 'fail' : 'ok',
    })

    return { nodes: ns, edges: es, sequence: seq }
  }, [cfg, simResult, t])

  const monthlyCostUnits =
    (cfg.lb ? cfg.replicas : 1) * 25 +
    (cfg.lb ? 18 : 0) +
    (cfg.cache ? 30 : 0) +
    (cfg.cdn ? 15 : 0) +
    (cfg.queue ? 15 : 0) +
    (cfg.readReplica ? 45 : 0) +
    40

  const sandboxComplexityPoints =
    (cfg.lb ? 1 : 0) +
    (cfg.cache ? 2 : 0) +
    (cfg.cdn ? 1 : 0) +
    (cfg.queue ? 2 : 0) +
    (cfg.readReplica ? 2 : 0) +
    (cfg.replicas > 2 ? 1 : 0)
  const sandboxComplexityLabel =
    sandboxComplexityPoints <= 2
      ? 'Baja (1–2 devs)'
      : sandboxComplexityPoints <= 5
        ? 'Media (3–6 devs)'
        : 'Alta (Equipo SRE)'
  const isOverProvisioned = cfg.qps <= 700 && monthlyCostUnits >= 155 && !cfg.nodeFailure

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto w-full max-w-[1720px] px-4 py-6 lg:px-7 space-y-5">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="inline-flex items-center gap-1.5 font-mono-tech text-xs uppercase text-[var(--olive)]">
              <FlaskConical className="h-3.5 w-3.5" />
              {t('Laboratorio Sandbox Interactivo')}
            </div>
            <h1 className="font-display text-2xl lg:text-3xl font-bold text-[var(--text-primary)]">
              {t('Diseña tu propia arquitectura y sométela a prueba de carga')}
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              {t(
                'Activa o quita bloques arquitectónicos, dispara el tráfico (QPS) e inyecta caídas para observar qué componente colapsa primero en 3D.',
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {/* Layer 1 (3D Sandbox) vs Layer 2 (Real Local Lab $0) Switcher */}
            <div className="inline-flex rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-1">
              <button
                type="button"
                onClick={() => setLabTab('sandbox')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono-tech font-semibold transition-colors cursor-pointer ${
                  labTab === 'sandbox'
                    ? 'bg-[var(--olive-soft)] text-[var(--olive)] border border-[var(--olive-border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                <FlaskConical className="h-3.5 w-3.5" />
                {t('Sandbox 3D (Simulación)')}
              </button>
              <button
                type="button"
                onClick={() => setLabTab('whiteboard')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono-tech font-semibold transition-colors cursor-pointer ${
                  labTab === 'whiteboard'
                    ? 'bg-[var(--lavender-soft)] text-[var(--lavender)] border border-[var(--lavender-border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {t('Whiteboard Libre (Auditor SPOF)')}
              </button>
              <button
                type="button"
                onClick={() => setLabTab('local')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-mono-tech font-semibold transition-colors cursor-pointer ${
                  labTab === 'local'
                    ? 'bg-[var(--blue-soft)] text-[var(--blue)] border border-[var(--blue-border)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)] border border-transparent'
                }`}
              >
                <Terminal className="h-3.5 w-3.5" />
                {t('Lab Local ($0 · Docker/Node)')}
              </button>
            </div>
          </div>
        </div>

        {labTab === 'whiteboard' ? (
          <WhiteboardAuditorTab />
        ) : labTab === 'sandbox' ? (
          <>
            <div className="flex flex-wrap gap-2">
              {PRESETS.map((pr) => (
                <button
                  key={pr.name}
                  type="button"
                  onClick={() => {
                    setCfg(pr.config)
                    setReplayCounter((c) => c + 1)
                  }}
                  className="rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-3 py-1.5 text-left hover:border-[var(--olive)] transition-colors cursor-pointer"
                >
                  <div className="text-xs font-mono-tech font-semibold text-[var(--text-primary)]">
                    {t(pr.name)}
                  </div>
                  <div className="text-[10px] text-[var(--text-muted)]">{t(pr.desc)}</div>
                </button>
              ))}
            </div>

            {/* Main 2-Column Sandbox Layout */}
            <div className="grid grid-cols-1 xl:grid-cols-[340px_1fr] gap-5 items-start">
          {/* Left Builder Toolbox */}
          <aside className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 space-y-4">
            <div className="flex items-center justify-between">
              <h2 className="font-mono-tech text-xs uppercase tracking-wider font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                <Plus className="h-3.5 w-3.5 text-[var(--olive)]" />
                {t('Bloques de tu arquitectura')}
              </h2>
              <button
                type="button"
                onClick={() => setCfg(DEFAULT_LAB)}
                className="inline-flex items-center gap-1 text-[11px] font-mono-tech text-[var(--text-muted)] hover:text-[var(--text-primary)] cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                {t('Reset')}
              </button>
            </div>

            {/* Architecture Block Switches */}
            <div className="space-y-2.5">
              <BlockToggle
                label={t('CDN Edge')}
                desc={t('Reduce ~20% de tráfico estático y baja latencia de red')}
                checked={cfg.cdn}
                onChange={(cdn) => patch({ cdn })}
              />
              <BlockToggle
                label={t('Balanceador de Carga')}
                desc={t('Permite escalar a múltiples réplicas API y tolerar caídas')}
                checked={cfg.lb}
                onChange={(lb) => patch({ lb })}
              />
              <BlockToggle
                label={t('Caché Redis (RAM)')}
                desc={t('Responde ~75% de lecturas en 2 ms protegiendo la BD')}
                checked={cfg.cache}
                onChange={(cache) => patch({ cache })}
              />
              <BlockToggle
                label={t('Réplica de Lectura BD')}
                desc={t('Reparte consultas SQL y alivia la CPU de la BD')}
                checked={cfg.readReplica}
                onChange={(readReplica) => patch({ readReplica })}
              />
              <BlockToggle
                label={t('Cola de Mensajes (Async)')}
                desc={t('Desacopla tareas pesadas (emails, PDFs, analítica)')}
                checked={cfg.queue}
                onChange={(queue) => patch({ queue })}
              />
            </div>

            <div className="border-t border-[var(--border-subtle)] pt-3 space-y-3">
              {/* QPS Load Slider */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">{t('Carga simulada (QPS)')}</span>
                  <span className="font-mono-tech font-bold text-[var(--amber)]">
                    {cfg.qps.toLocaleString()} req/s
                  </span>
                </div>
                <Slider.Root
                  value={[cfg.qps]}
                  min={200}
                  max={4000}
                  step={100}
                  onValueChange={([qps]) => patch({ qps })}
                  aria-label={t('Carga simulada QPS')}
                  className="relative flex h-5 w-full touch-none select-none items-center"
                >
                  <Slider.Track className="relative h-1.5 w-full grow rounded-full bg-[var(--border-subtle)]">
                    <Slider.Range className="absolute h-full rounded-full bg-[var(--amber)]" />
                  </Slider.Track>
                  <Slider.Thumb className="block h-4 w-4 rounded-full border-2 border-[var(--amber)] bg-[var(--bg-elevated)] shadow cursor-grab" />
                </Slider.Root>
              </div>

              {/* Replicas Slider */}
              <div className="space-y-1.5">
                <div className="flex justify-between text-xs">
                  <span className="text-[var(--text-secondary)]">{t('Réplicas API')}</span>
                  <span className="font-mono-tech font-bold text-[var(--blue)]">
                    {cfg.lb ? t('{n} servidores', { n: cfg.replicas }) : t('1 (activa LB para escalar)')}
                  </span>
                </div>
                <Slider.Root
                  value={[cfg.lb ? cfg.replicas : 1]}
                  min={1}
                  max={6}
                  step={1}
                  disabled={!cfg.lb}
                  onValueChange={([replicas]) => patch({ replicas })}
                  aria-label={t('Réplicas API')}
                  className="relative flex h-5 w-full touch-none select-none items-center disabled:opacity-40"
                >
                  <Slider.Track className="relative h-1.5 w-full grow rounded-full bg-[var(--border-subtle)]">
                    <Slider.Range className="absolute h-full rounded-full bg-[var(--blue)]" />
                  </Slider.Track>
                  <Slider.Thumb className="block h-4 w-4 rounded-full border-2 border-[var(--blue)] bg-[var(--bg-elevated)] shadow cursor-grab" />
                </Slider.Root>
              </div>

              {/* Node failure + Protocol */}
              <label className="flex items-center justify-between text-xs cursor-pointer pt-1">
                <span className={cfg.nodeFailure ? 'text-[var(--coral)] font-semibold' : 'text-[var(--text-primary)]'}>
                  {t('Inyectar caída de 1 nodo API')}
                </span>
                <Switch.Root
                  checked={cfg.nodeFailure}
                  onCheckedChange={(nodeFailure) => patch({ nodeFailure })}
                  className="relative h-5 w-9 rounded-full border border-[var(--border-strong)] bg-[var(--bg-stage)] data-[state=checked]:bg-[var(--coral)] transition-colors cursor-pointer"
                >
                  <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-[var(--text-primary)] data-[state=checked]:bg-[#fcf9f2] transition-transform data-[state=checked]:translate-x-[18px]" />
                </Switch.Root>
              </label>

              <div className="space-y-1.5 pt-1">
                <div className="text-xs text-[var(--text-secondary)]">{t('Protocolo')}</div>
                <div className="grid grid-cols-2 gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-stage)] p-1">
                  {(['REST', 'gRPC', 'GraphQL', 'WebSocket'] as const).map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => patch({ protocol: p })}
                      className={`rounded px-2 py-1 text-[11px] font-mono-tech text-center cursor-pointer ${
                        cfg.protocol === p
                          ? 'bg-[var(--olive-soft)] text-[var(--olive)] border border-[var(--olive-border)] font-bold'
                          : 'text-[var(--text-secondary)] border border-transparent hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
              </div>

              <button
                type="button"
                onClick={() => setReplayCounter((c) => c + 1)}
                className="w-full inline-flex items-center justify-center gap-2 rounded-lg border border-[var(--amber-border)] bg-[var(--amber)] px-3 py-2 text-xs font-mono-tech font-bold text-[#fcf9f2] hover:brightness-105 cursor-pointer"
              >
                <Flame className="h-3.5 w-3.5" />
                {t('Ejecutar prueba de carga ({qps} QPS)', { qps: cfg.qps.toLocaleString() })}
              </button>

              <div className="space-y-1.5 pt-1 border-t border-[var(--border-subtle)]">
                <div className="flex items-center justify-between text-[11px] font-mono-tech text-[var(--text-muted)]">
                  <span>{t('Costo estimado relativo')}</span>
                  <span className="font-bold text-[var(--text-primary)]">{t('${n}/mes sim.', { n: monthlyCostUnits })}</span>
                </div>
                <div className="flex items-center justify-between text-[11px] font-mono-tech text-[var(--text-muted)]">
                  <span>Complejidad operativa</span>
                  <span className="font-semibold text-[var(--text-primary)]">{sandboxComplexityLabel}</span>
                </div>
                {isOverProvisioned && (
                  <div className="rounded-lg border border-[var(--amber-border)] bg-[var(--amber-soft)]/70 px-2.5 py-2 text-[11px] text-[var(--text-primary)] leading-snug">
                    <strong className="font-mono-tech text-[var(--amber)]">Sobreingeniería (YAGNI): </strong>
                    Para {cfg.qps} req/s estás pagando ~${monthlyCostUnits}/m y operando complejidad{' '}
                    {sandboxComplexityLabel.toLowerCase()}. Un MVP simple cubre esta carga por ~$65/m.
                  </div>
                )}
              </div>
            </div>
          </aside>

          {/* Right Live 3D Isometric Sandbox Stage + Diagnosis */}
          <div className="space-y-4">
            <IsometricCanvas
              stepKey={`lab-${cfg.cdn}-${cfg.lb}-${cfg.cache}-${cfg.queue}-${cfg.readReplica}-${cfg.replicas}`}
              nodes={nodes}
              edges={edges}
              sequence={sequence}
              hudPills={[]}
              diagramNote={t('Topología viva en 3D · Haz clic en cualquier bloque para ver su rol')}
              isPlaying={isPlaying}
              replayCounter={replayCounter}
              onTogglePlay={() => setIsPlaying((p) => !p)}
              onReplay={() => setReplayCounter((c) => c + 1)}
              simResult={simResult}
              showLiveMetrics
            />

            {/* Architectural Diagnosis Card */}
            <div
              className={`rounded-xl border p-4 text-xs space-y-1.5 ${
                simResult.health === 'critical'
                  ? 'border-[var(--coral-border)] bg-[var(--coral-soft)]'
                  : simResult.health === 'degraded'
                    ? 'border-[var(--amber-border)] bg-[var(--amber-soft)]'
                    : 'border-[var(--olive-border)] bg-[var(--olive-soft)]'
              }`}
            >
              <div className="flex items-center gap-2 font-mono-tech uppercase font-bold text-[var(--text-primary)]">
                {simResult.health === 'critical' ? (
                  <AlertTriangle className="h-4 w-4 text-[var(--coral)]" />
                ) : simResult.health === 'degraded' ? (
                  <Activity className="h-4 w-4 text-[var(--amber)]" />
                ) : (
                  <CheckCircle2 className="h-4 w-4 text-[var(--olive)]" />
                )}
                {t('Diagnóstico de la prueba de carga:')} {tSource(t, simResult.insight.texts.title)}
              </div>
              <p className="text-sm text-[var(--text-primary)]">{tSource(t, simResult.insight.texts.summary)}</p>
              <p className="text-[var(--text-secondary)]">{tSource(t, simResult.insight.texts.reason)}</p>
              <p className="text-[var(--text-primary)] font-medium pt-0.5">
                {t('Siguiente ajuste recomendado:')} {tSource(t, simResult.insight.texts.tip)}
              </p>
            </div>
          </div>
        </div>
          </>
        ) : (
          <div className="space-y-5">
            {/* Two-layer honesty banner */}
            <div className="rounded-xl border border-[var(--blue-border)] bg-[var(--blue-soft)] p-4 text-sm text-[var(--text-primary)] space-y-1">
              <div className="font-mono-tech text-xs font-bold uppercase text-[var(--blue)]">
                {t('Capa 2 · Evidencia Real en tu Computadora ($0 · Sin cuentas cloud)')}
              </div>
              <p className="text-xs sm:text-sm text-[var(--text-secondary)]">
                {t('El Sandbox 3D usa un modelo conceptual para ver causa y efecto en segundos. Aquí en')}{' '}
                <code className="rounded bg-[var(--bg-elevated)] px-1.5 py-0.5 font-mono-tech text-[11px] text-[var(--text-primary)]">
                  lab-local/
                </code>{' '}
                {t(
                  'tienes experimentos reales con Node 20+ (cero instalaciones) y Docker opcional (PostgreSQL 18, Redis 7 y OpenTelemetry Collector) para medir tu propio hardware.',
                )}
              </p>
            </div>

            {/* Docker stack bar + Benchmark protocol */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-mono-tech text-xs uppercase font-bold text-[var(--text-primary)] flex items-center gap-1.5">
                    <Container className="h-4 w-4 text-[var(--blue)]" />
                    {t('Stack Docker Open Source ($0)')}
                  </h2>
                  <span className="rounded bg-[var(--bg-stage)] px-2 py-0.5 text-[10px] font-mono-tech text-[var(--text-muted)]">
                    PG 18 · Redis 7 · OTel
                  </span>
                </div>
                <p className="text-xs text-[var(--text-secondary)]">
                  {t(
                    'Levanta base de datos, caché y colector de trazas reales en local. Opcional: los experimentos 1, 2 y 3 funcionan solo con Node sin Docker.',
                  )}
                </p>
                <div className="space-y-2">
                  {[
                    { id: 'docker-up', label: t('Levantar'), cmd: 'docker compose -f lab-local/docker-compose.yml up -d' },
                    { id: 'docker-down', label: t('Limpiar'), cmd: 'docker compose -f lab-local/docker-compose.yml down -v' },
                  ].map((item) => (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-stage)] px-3 py-2"
                    >
                      <code className="text-[11px] font-mono-tech text-[var(--text-primary)] truncate">
                        {item.cmd}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyCommand(item.id, item.cmd)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-[10px] font-mono-tech text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {copiedId === item.id ? (
                          <>
                            <Check className="h-3 w-3 text-[var(--olive)]" />
                            {t('Copiado')}
                          </>
                        ) : (
                          <>
                            <ClipboardCopy className="h-3 w-3" />
                            {item.label}
                          </>
                        )}
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 space-y-3">
                <h2 className="font-mono-tech text-xs uppercase font-bold text-[var(--text-primary)]">
                  {t('Protocolo de Benchmark Honesto (Sección 3.2)')}
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  {t(
                    'Un número suelto sin contexto engaña. Cada medición guardada debe registrar estos 6 campos para ser reproducible y auditable:',
                  )}
                </p>
                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 text-xs text-[var(--text-primary)]">
                  {BENCHMARK_METADATA_FIELDS.map((field) => (
                    <li
                      key={field}
                      className="flex items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-[var(--olive)]" />
                      <span>{t(field)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            {/* 4 Runnable Experiments */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
              {LOCAL_LAB_EXPERIMENTS.map((exp) => (
                <article
                  key={exp.id}
                  className="rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <span className="inline-block rounded-full border border-[var(--olive-border)] bg-[var(--olive-soft)] px-2 py-0.5 text-[10px] font-mono-tech font-semibold text-[var(--olive)]">
                      {t(exp.badge)}
                    </span>
                    <h3 className="font-display text-base font-bold text-[var(--text-primary)]">
                      {t(exp.title)}
                    </h3>
                    <p className="text-xs text-[var(--text-secondary)] leading-relaxed">{t(exp.goal)}</p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-stage)] px-3 py-2">
                      <code className="text-[11px] font-mono-tech text-[var(--text-primary)] overflow-x-auto">
                        {exp.command}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyCommand(exp.id, exp.command)}
                        className="inline-flex shrink-0 items-center gap-1 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-2 py-1 text-[10px] font-mono-tech text-[var(--text-secondary)] hover:text-[var(--text-primary)] cursor-pointer"
                      >
                        {copiedId === exp.id ? (
                          <>
                            <Check className="h-3 w-3 text-[var(--olive)]" />
                            {t('Copiado')}
                          </>
                        ) : (
                          <>
                            <ClipboardCopy className="h-3 w-3" />
                            {t('Copiar')}
                          </>
                        )}
                      </button>
                    </div>

                    {exp.dockerAlt && (
                      <div className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5">
                        <code className="text-[10.5px] font-mono-tech text-[var(--text-secondary)] overflow-x-auto">
                          {exp.dockerAlt}
                        </code>
                        <button
                          type="button"
                          onClick={() => copyCommand(`${exp.id}-alt`, exp.dockerAlt)}
                          className="inline-flex shrink-0 items-center gap-1 text-[10px] font-mono-tech text-[var(--blue)] hover:underline cursor-pointer"
                        >
                          {copiedId === `${exp.id}-alt` ? t('Copiado ✓') : t('Copiar alt')}
                        </button>
                      </div>
                    )}

                    <div className="text-[11px] font-mono-tech text-[var(--olive)]">
                      ✓ {t(exp.verify)}
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  )
}

function BlockToggle({
  label,
  desc,
  checked,
  onChange,
}: {
  label: string
  desc: string
  checked: boolean
  onChange: (val: boolean) => void
}) {
  return (
    <label className="flex items-start justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-2.5 cursor-pointer hover:border-[var(--border-strong)] transition-colors">
      <div>
        <div className="text-xs font-semibold text-[var(--text-primary)]">{label}</div>
        <div className="text-[11px] text-[var(--text-muted)] leading-snug">{desc}</div>
      </div>
      <Switch.Root
        checked={checked}
        onCheckedChange={onChange}
        className="relative mt-0.5 h-5 w-9 shrink-0 rounded-full border border-[var(--border-strong)] bg-[var(--bg-stage)] data-[state=checked]:bg-[var(--olive)] transition-colors cursor-pointer"
      >
        <Switch.Thumb className="block h-3.5 w-3.5 translate-x-0.5 rounded-full bg-[var(--text-primary)] data-[state=checked]:bg-[#fcf9f2] transition-transform data-[state=checked]:translate-x-[18px]" />
      </Switch.Root>
    </label>
  )
}
