export type ProtocolType = 'REST' | 'gRPC' | 'GraphQL' | 'WebSocket'

export type ScenarioKind =
  | 'general'
  | 'stampede'
  | 'lag'
  | 'hotshard'
  | 'retries'
  | 'dlq'
  | 'shedding'
  | 'locks'
  | 'outbox'
  | 'uploads'
  | 'mobile'
  | 'rag'

export interface SimulationParams {
  qps: number
  replicas: number
  cacheEnabled: boolean
  cacheTtlSec: number
  nodeFailure: boolean
  nodeDown?: boolean
  protocol: ProtocolType
  readRatio?: number
  baseNetworkMs?: number
  // Advanced 2025-2026 architectural levers (optional, default safe)
  scenarioKind?: ScenarioKind
  multiAz?: boolean
  stampedeProtection?: boolean
  readYourWrites?: boolean
  outboxEnabled?: boolean
  loadShedding?: boolean
  presignedUploads?: boolean
  dlqEnabled?: boolean
  indexOptimized?: boolean
  tokenBudgetEnabled?: boolean
}

export type SimParams = SimulationParams

export const DEFAULT_SIM_PARAMS: SimulationParams = {
  qps: 450,
  replicas: 2,
  cacheEnabled: false,
  cacheTtlSec: 60,
  nodeFailure: false,
  protocol: 'REST',
  readRatio: 0.85,
  baseNetworkMs: 18,
}

export type BottleneckType = 'none' | 'api' | 'database' | 'network' | 'outage'
export type SystemHealth = 'healthy' | 'degraded' | 'critical'

/**
 * Texto fuente (español) con variables {nombre}: la interfaz lo traduce con t(source, vars)
 * (ver src/i18n). Las variables de texto también pasan por t(), así se traducen etiquetas.
 */
export interface InsightText {
  source: string
  vars?: Record<string, string | number>
}

export interface WhatChangedInsight {
  title: string
  summary: string
  reason: string
  tip: string
  deltaLatencyMs?: number
  /** Los mismos textos sin rellenar, para traducirlos en la interfaz. */
  texts: { title: InsightText; summary: InsightText; reason: InsightText; tip: InsightText }
}

function fillText({ source, vars }: InsightText): string {
  if (!vars) return source
  return source.replace(/\{(\w+)\}/g, (whole, name: string) => (name in vars ? String(vars[name]) : whole))
}

/** Arma un insight a partir de textos fuente: los campos string quedan en español como siempre. */
function makeInsight(
  texts: WhatChangedInsight['texts'],
  deltaLatencyMs?: number,
): WhatChangedInsight {
  return {
    title: fillText(texts.title),
    summary: fillText(texts.summary),
    reason: fillText(texts.reason),
    tip: fillText(texts.tip),
    deltaLatencyMs,
    texts,
  }
}

export interface SimulationResult {
  p50LatencyMs: number
  p95LatencyMs: number
  apiCpuPct: number
  dbCpuPct: number
  cacheHitRatePct: number
  errorRatePct: number
  healthyReplicas: number
  totalReplicas: number
  dbQps: number
  /** Didactic FinOps monthly estimate in USD (clearly labeled as pedagogical assumption) */
  monthlyCostUsd: number
  /** Stale-read or data-loss percentage for replication-lag / dual-write scenarios */
  consistencyRiskPct: number
  bottleneck: BottleneckType
  health: SystemHealth
  insight: WhatChangedInsight
}

export type SimResult = SimulationResult

const PROTOCOL_PROFILE: Record<
  ProtocolType,
  { overheadMs: number; cpuFactor: number; label: string }
> = {
  REST: { overheadMs: 12, cpuFactor: 1.0, label: 'REST (HTTP/JSON)' },
  gRPC: { overheadMs: 4, cpuFactor: 0.72, label: 'gRPC (HTTP/2 binario)' },
  GraphQL: { overheadMs: 16, cpuFactor: 1.18, label: 'GraphQL (consultas flexibles)' },
  WebSocket: { overheadMs: 2, cpuFactor: 0.65, label: 'WebSocket (conexión persistente)' },
}

const SINGLE_API_CAPACITY_QPS = 650
const SINGLE_DB_CAPACITY_QPS = 950

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

function queueingDelayMs(utilization: number, serviceMs: number): number {
  const safeUtil = clamp(utilization, 0, 0.995)
  if (safeUtil < 0.6) {
    return serviceMs * (1 + safeUtil * 0.45)
  }
  const pressure = (safeUtil - 0.6) / 0.4
  return serviceMs * (1.27 + Math.pow(pressure, 2.4) * 14)
}

export function runSimulation(
  params: SimulationParams,
  baseline?: SimulationResult
): SimulationResult {
  const readRatio = clamp(params.readRatio ?? 0.85, 0.1, 0.98)
  const baseNetworkMs = params.baseNetworkMs ?? 16
  const totalReplicas = Math.max(1, Math.round(params.replicas))
  const healthyReplicas = params.nodeFailure ? Math.max(0, totalReplicas - 1) : totalReplicas
  const profile = PROTOCOL_PROFILE[params.protocol]

  if (healthyReplicas === 0) {
    const outageResult: SimulationResult = {
      p50LatencyMs: 0,
      p95LatencyMs: 0,
      apiCpuPct: 0,
      dbCpuPct: 0,
      cacheHitRatePct: 0,
      errorRatePct: 100,
      healthyReplicas: 0,
      totalReplicas,
      dbQps: 0,
      monthlyCostUsd: totalReplicas * 45 + 90,
      consistencyRiskPct: 0,
      bottleneck: 'outage',
      health: 'critical',
      insight: makeInsight({
        title: { source: 'Caída total del servicio (Punto único de fallo)' },
        summary: { source: 'El único servidor API se cayó y el 100% de las peticiones fallan.' },
        reason: {
          source:
            'Con 1 sola réplica no existe redundancia: cualquier fallo de hardware o despliegue deja a todos los usuarios sin respuesta.',
        },
        tip: { source: 'Sube las réplicas al menos a 2 para que el balanceador redirija el tráfico al nodo sano.' },
      }),
    }
    return outageResult
  }

  const kind: ScenarioKind = params.scenarioKind ?? 'general'

  // Cache hit rate scales logarithmically with TTL for read traffic
  const ttlNorm = clamp(Math.log10(Math.max(5, params.cacheTtlSec)) / Math.log10(600), 0.2, 1)
  let cacheHitFraction = params.cacheEnabled ? clamp(readRatio * (0.58 + 0.38 * ttlNorm), 0, 0.95) : 0

  // Scenario-specific realistic pressure modifiers (pedagogical model)
  let extraDbPressure = 1
  let extraApiPressure = 1
  let extraLatencyMs = 0
  let extraErrorPct = 0
  let consistencyRiskPct = 0
  let extraCostUsd = 0

  if (kind === 'stampede') {
    if (!params.stampedeProtection) {
      // Thundering herd when hot key expires: cache hit collapses during expiry bursts
      cacheHitFraction *= 0.25
      extraDbPressure = 1.9
      extraLatencyMs += 240
    } else {
      cacheHitFraction = Math.min(0.96, cacheHitFraction + 0.08)
    }
  } else if (kind === 'lag') {
    if (!params.readYourWrites) {
      consistencyRiskPct = 38
      extraLatencyMs += 15
    } else {
      consistencyRiskPct = 0
      extraLatencyMs += 8
    }
  } else if (kind === 'hotshard') {
    if (!params.cacheEnabled) {
      extraDbPressure = 1.85
    } else {
      extraDbPressure = 0.85
    }
  } else if (kind === 'retries') {
    // Retrying permanent HTTP 400s multiplies API + DB load unless stopped
    if (!params.dlqEnabled) {
      extraApiPressure = 1.7
      extraDbPressure = 1.45
      extraErrorPct += 18
    }
  } else if (kind === 'dlq') {
    if (!params.dlqEnabled) {
      extraApiPressure = 1.6
      extraErrorPct += 24
      extraLatencyMs += 220
    }
  } else if (kind === 'shedding') {
    if (!params.loadShedding) {
      extraApiPressure = 1.65
      extraDbPressure = 1.55
      extraErrorPct += 16
      extraLatencyMs += 260
    } else {
      // Load shedding drops low-priority traffic early, protecting critical checkout
      extraApiPressure = 0.58
      extraDbPressure = 0.52
    }
  } else if (kind === 'locks') {
    if (!params.indexOptimized) {
      extraDbPressure = 2.1
      extraLatencyMs += 320
      extraErrorPct += 11
    } else {
      extraDbPressure = 0.45
    }
  } else if (kind === 'outbox') {
    if (!params.outboxEnabled && params.nodeFailure) {
      consistencyRiskPct = 14
      extraErrorPct += 8
    }
  } else if (kind === 'uploads') {
    if (!params.presignedUploads) {
      extraApiPressure = 2.2
      extraLatencyMs += 290
      extraCostUsd += 420
    } else {
      extraApiPressure = 0.45
      extraCostUsd += 55
    }
  } else if (kind === 'rag') {
    if (!params.tokenBudgetEnabled) {
      extraApiPressure = 1.65
      extraLatencyMs += 410
      extraCostUsd += 1450
      consistencyRiskPct = 22 // cross-tenant semantic cache leak risk
    } else {
      extraApiPressure = 0.72
      extraCostUsd += 260
      consistencyRiskPct = 0
    }
  }

  // Multi-AZ check when nodeFailure simulates AZ loss in multi-AZ scenarios
  if (params.nodeFailure && params.multiAz === false) {
    extraErrorPct += 12
    consistencyRiskPct = Math.max(consistencyRiskPct, 18)
  }

  const cacheHitRatePct = Math.round(cacheHitFraction * 100)
  const dbQps = Math.round(params.qps * (1 - cacheHitFraction) * extraDbPressure)

  // Compute utilization
  const apiLoadPerReplica = (params.qps * profile.cpuFactor * extraApiPressure) / healthyReplicas
  const apiUtil = apiLoadPerReplica / SINGLE_API_CAPACITY_QPS
  const dbUtil = dbQps / SINGLE_DB_CAPACITY_QPS

  const apiCpuPct = Math.round(clamp(apiUtil * 100, 3, 100))
  const dbCpuPct = Math.round(clamp(dbUtil * 100, 2, 100))

  // Latency model
  const apiServiceMs = queueingDelayMs(apiUtil, 8 * profile.cpuFactor)
  const cacheLookupMs = params.cacheEnabled ? 2.5 : 0
  const dbServiceMs = queueingDelayMs(dbUtil, 28)

  const avgBackendMs =
    params.cacheEnabled
      ? cacheHitFraction * cacheLookupMs + (1 - cacheHitFraction) * (cacheLookupMs + dbServiceMs)
      : dbServiceMs

  const p50LatencyMs = Math.round(
    baseNetworkMs + profile.overheadMs + apiServiceMs + avgBackendMs + extraLatencyMs * 0.45,
  )

  // Tail latency (p95) amplifies queueing pressure and cache misses
  const tailMultiplier =
    1.35 +
    (dbUtil > 0.7 ? (dbUtil - 0.7) * 3.2 : 0) +
    (apiUtil > 0.7 ? (apiUtil - 0.7) * 2.5 : 0) +
    (params.cacheEnabled ? 0.15 : 0.3)

  const p95LatencyMs = Math.round(
    baseNetworkMs * 1.25 +
      profile.overheadMs +
      (apiServiceMs + avgBackendMs) * tailMultiplier +
      extraLatencyMs,
  )

  // Error rate rises when API or DB saturates past 90%
  const apiOverflow = Math.max(0, apiUtil - 0.9)
  const dbOverflow = Math.max(0, dbUtil - 0.9)
  const errorRatePct = Number(
    clamp((apiOverflow * 42 + dbOverflow * 55) * 100 + extraErrorPct, 0, 99.5).toFixed(1),
  )

  // Didactic FinOps monthly cost estimate (USD/mes — supuesto pedagógico transparente)
  const monthlyCostUsd = Math.round(
    totalReplicas * 45 +
      (params.cacheEnabled ? 55 : 0) +
      (params.multiAz ? 95 : 0) +
      90 +
      (params.qps / 100) * 6 +
      extraCostUsd,
  )

  // Identify primary bottleneck
  let bottleneck: BottleneckType = 'none'
  if (dbUtil >= 0.8 && dbUtil >= apiUtil) {
    bottleneck = 'database'
  } else if (apiUtil >= 0.8) {
    bottleneck = 'api'
  } else if (p95LatencyMs > 180) {
    bottleneck = 'network'
  }

  let health: SystemHealth = 'healthy'
  if (
    errorRatePct >= 5 ||
    p95LatencyMs >= 450 ||
    apiCpuPct >= 95 ||
    dbCpuPct >= 95 ||
    consistencyRiskPct >= 15
  ) {
    health = 'critical'
  } else if (
    errorRatePct > 0 ||
    p95LatencyMs >= 160 ||
    apiCpuPct >= 75 ||
    dbCpuPct >= 75 ||
    consistencyRiskPct > 0
  ) {
    health = 'degraded'
  }

  const deltaLatencyMs = baseline ? p95LatencyMs - baseline.p95LatencyMs : undefined
  const insight = buildInsight({
    params,
    p95LatencyMs,
    apiCpuPct,
    dbCpuPct,
    cacheHitRatePct,
    errorRatePct,
    healthyReplicas,
    bottleneck,
    health,
    profileLabel: profile.label,
    deltaLatencyMs,
  })

  return {
    p50LatencyMs,
    p95LatencyMs,
    apiCpuPct,
    dbCpuPct,
    cacheHitRatePct,
    errorRatePct,
    healthyReplicas,
    totalReplicas,
    dbQps,
    monthlyCostUsd,
    consistencyRiskPct,
    bottleneck,
    health,
    insight,
  }
}

function buildInsight(ctx: {
  params: SimulationParams
  p95LatencyMs: number
  apiCpuPct: number
  dbCpuPct: number
  cacheHitRatePct: number
  errorRatePct: number
  healthyReplicas: number
  bottleneck: BottleneckType
  health: SystemHealth
  profileLabel: string
  deltaLatencyMs?: number
}): WhatChangedInsight {
  const { params, p95LatencyMs, apiCpuPct, dbCpuPct, cacheHitRatePct, errorRatePct, healthyReplicas, bottleneck, profileLabel, deltaLatencyMs } = ctx

  if (bottleneck === 'database') {
    return makeInsight(
      {
        title: { source: 'Cuello de botella en la Base de Datos' },
        summary:
          errorRatePct > 0
            ? {
                source: 'La BD está al {db}% de CPU y dispara la latencia p95 a {p95} ms con {err}% de errores.',
                vars: { db: dbCpuPct, p95: p95LatencyMs, err: errorRatePct },
              }
            : {
                source: 'La BD está al {db}% de CPU y dispara la latencia p95 a {p95} ms.',
                vars: { db: dbCpuPct, p95: p95LatencyMs },
              },
        reason: params.cacheEnabled
          ? {
              source:
                'Aunque la caché absorbe {hit}% de las lecturas, las peticiones restantes superan la capacidad de una sola BD.',
              vars: { hit: cacheHitRatePct },
            }
          : { source: 'Sin caché activa, casi todas las consultas llegan directo al disco/CPU de la base de datos.' },
        tip: params.cacheEnabled
          ? {
              source:
                'Aumenta el TTL de caché o reduce el tráfico QPS; en Nivel 2 veremos réplicas de lectura y sharding.',
            }
          : {
              source:
                'Activa la caché (Redis) para responder lecturas repetidas en ~2 ms sin tocar la base de datos.',
            },
      },
      deltaLatencyMs,
    )
  }

  if (bottleneck === 'api') {
    return makeInsight(
      {
        title: { source: 'Servidores API saturados' },
        summary: {
          source: 'Cada réplica activa ({replicas}) corre al {api}% de CPU con latencia p95 de {p95} ms.',
          vars: { replicas: healthyReplicas, api: apiCpuPct, p95: p95LatencyMs },
        },
        reason: params.nodeFailure
          ? {
              source:
                'Al caerse un servidor, las {replicas} réplicas restantes tuvieron que absorber todo el tráfico de {qps} QPS.',
              vars: { replicas: healthyReplicas, qps: params.qps },
            }
          : {
              source:
                'El tráfico actual ({qps} QPS) con {profile} supera la capacidad cómoda de tus servidores API.',
              vars: { qps: params.qps, profile: profileLabel },
            },
        tip: {
          source:
            'Agrega más réplicas detrás del balanceador de carga o cambia a un protocolo más ligero como gRPC.',
        },
      },
      deltaLatencyMs,
    )
  }

  if (params.nodeFailure) {
    return makeInsight(
      {
        title: { source: 'Fallo de nodo absorbido sin caída' },
        summary: {
          source:
            'Un servidor se cayó, pero las {replicas} réplicas sanas mantienen el servicio vivo ({p95} ms p95).',
          vars: { replicas: healthyReplicas, p95: p95LatencyMs },
        },
        reason: {
          source:
            'Al tener varias réplicas sin estado detrás de un balanceador de carga, el tráfico se redirige automáticamente.',
        },
        tip: {
          source:
            'Observa cómo sube la CPU de las réplicas restantes: siempre diseña con margen (N+1) para tolerar caídas.',
        },
      },
      deltaLatencyMs,
    )
  }

  if (params.cacheEnabled && cacheHitRatePct >= 65) {
    return makeInsight(
      {
        title: { source: 'Caché protegiendo la BD ({hit}% de aciertos)', vars: { hit: cacheHitRatePct } },
        summary: {
          source: 'Latencia p95 en {p95} ms con solo {db}% de CPU en la base de datos.',
          vars: { p95: p95LatencyMs, db: dbCpuPct },
        },
        reason: {
          source:
            'La memoria RAM responde la mayoría de lecturas en milisegundos, evitando consultas repetidas a disco.',
        },
        tip: { source: 'Prueba apagar la caché o subir los QPS para ver en vivo cuándo colapsa la base de datos.' },
      },
      deltaLatencyMs,
    )
  }

  return makeInsight(
    {
      title: { source: 'Sistema estable y con margen' },
      summary: {
        source: 'Operando con {profile} a {p95} ms (p95), API al {api}% y BD al {db}%.',
        vars: { profile: profileLabel, p95: p95LatencyMs, api: apiCpuPct, db: dbCpuPct },
      },
      reason:
        healthyReplicas === 1
          ? {
              source: 'El tráfico de {qps} QPS está bien distribuido entre {replicas} servidor sin formar colas largas.',
              vars: { qps: params.qps, replicas: healthyReplicas },
            }
          : {
              source:
                'El tráfico de {qps} QPS está bien distribuido entre {replicas} servidores sin formar colas largas.',
              vars: { qps: params.qps, replicas: healthyReplicas },
            },
      tip: {
        source:
          'Experimenta subiendo los QPS, cambiando el protocolo o inyectando una caída de nodo para observar la reacción.',
      },
    },
    deltaLatencyMs,
  )
}
