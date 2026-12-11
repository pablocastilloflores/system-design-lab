import type { ChoreographyHop, DiagramEdge, DiagramNode } from '../data/types'

export type WhiteboardItemId =
  | 'client'
  | 'dns'
  | 'cdn'
  | 'lb'
  | 'auth'
  | 'api-1'
  | 'api-2'
  | 'cache'
  | 'queue'
  | 'llm'
  | 'db-primary'
  | 'db-replica'
  | 'otel'

export type ProjectStage = 'mvp' | 'growth' | 'scale'

export interface WhiteboardPolicies {
  rateLimit: boolean
  idempotencyKey: boolean
  circuitBreaker: boolean
  multiAZ: boolean
}

export interface AuditFinding {
  id: string
  severity: 'critical' | 'warning' | 'pass'
  title: string
  detail: string
}

export interface AuditReport {
  stage: ProjectStage
  score: number
  grade: 'Adecuado a la etapa' | 'Mejorable' | 'Desalineado / Riesgo'
  estimatedMonthlyUsd: number
  complexity: 'Baja' | 'Media' | 'Alta'
  teamRecommendation: string
  overEngineeringCount: number
  findings: AuditFinding[]
  criticalCount: number
  warningCount: number
  passCount: number
}

export interface PaletteItem {
  id: WhiteboardItemId
  kind: DiagramNode['kind']
  label: string
  sublabel: string
  layer: 'edge' | 'compute' | 'data' | 'ops'
  monthlyUsd: number
  complexityPoints: number
}

export const STAGE_META: Record<
  ProjectStage,
  { label: string; subtitle: string; targetBudgetUsd: number }
> = {
  mvp: {
    label: 'MVP / Día 1',
    subtitle: '< 500 usuarios · 1–2 devs · Prioridad: velocidad y costo bajo (≤ $120/m)',
    targetBudgetUsd: 120,
  },
  growth: {
    label: 'Crecimiento',
    subtitle: '10k–50k usuarios · 4–8 devs · Prioridad: eliminar cuellos de botella reales',
    targetBudgetUsd: 420,
  },
  scale: {
    label: 'Alta Escala',
    subtitle: '1M+ usuarios · SLA 99.99% · Equipo SRE · Cero SPOF obligatorio',
    targetBudgetUsd: 1200,
  },
}

export const WHITEBOARD_PALETTE: PaletteItem[] = [
  { id: 'client', kind: 'client', label: 'Clientes', sublabel: 'Web / App / CLI', layer: 'edge', monthlyUsd: 0, complexityPoints: 0 },
  { id: 'dns', kind: 'dns', label: 'DNS', sublabel: 'Resolución IP', layer: 'edge', monthlyUsd: 5, complexityPoints: 0 },
  { id: 'cdn', kind: 'cdn', label: 'CDN / Edge', sublabel: 'Estáticos + caché', layer: 'edge', monthlyUsd: 25, complexityPoints: 1 },
  { id: 'lb', kind: 'lb', label: 'Load Balancer', sublabel: 'L7 + Health checks', layer: 'edge', monthlyUsd: 30, complexityPoints: 1 },
  { id: 'auth', kind: 'api', label: 'Auth OAuth/JWT', sublabel: 'Zero-trust + RBAC', layer: 'compute', monthlyUsd: 15, complexityPoints: 1 },
  { id: 'api-1', kind: 'api', label: 'API Nodo 1', sublabel: 'Stateless AZ-a', layer: 'compute', monthlyUsd: 25, complexityPoints: 1 },
  { id: 'api-2', kind: 'api', label: 'API Nodo 2', sublabel: 'Stateless AZ-b', layer: 'compute', monthlyUsd: 25, complexityPoints: 1 },
  { id: 'cache', kind: 'cache', label: 'Redis Caché', sublabel: 'Lecturas < 2 ms', layer: 'data', monthlyUsd: 45, complexityPoints: 2 },
  { id: 'queue', kind: 'queue', label: 'Cola / Kafka', sublabel: 'Asíncrono + DLQ', layer: 'data', monthlyUsd: 65, complexityPoints: 3 },
  { id: 'llm', kind: 'llm', label: 'Motor RAG / LLM', sublabel: 'ACL + FinOps', layer: 'compute', monthlyUsd: 110, complexityPoints: 3 },
  { id: 'db-primary', kind: 'db', label: 'BD Primaria', sublabel: 'Escrituras ACID', layer: 'data', monthlyUsd: 35, complexityPoints: 1 },
  { id: 'db-replica', kind: 'db', label: 'Réplica BD', sublabel: 'Lecturas + Failover', layer: 'data', monthlyUsd: 70, complexityPoints: 2 },
  { id: 'otel', kind: 'otel', label: 'OpenTelemetry', sublabel: 'Trazas + p95 + alertas', layer: 'ops', monthlyUsd: 20, complexityPoints: 1 },
]

export function auditWhiteboard(
  activeIds: WhiteboardItemId[],
  policies: WhiteboardPolicies,
  stage: ProjectStage = 'scale',
): AuditReport {
  const has = (id: WhiteboardItemId) => activeIds.includes(id)
  const findings: AuditFinding[] = []
  let score = 100
  let overEngineeringCount = 0

  const activeItems = WHITEBOARD_PALETTE.filter((item) => has(item.id))
  const nodesCost = activeItems.reduce((sum, item) => sum + item.monthlyUsd, 0)
  const multiAzCost = policies.multiAZ ? Math.round(nodesCost * 0.45) + 45 : 0
  const estimatedMonthlyUsd = nodesCost + multiAzCost

  const rawComplexity =
    activeItems.reduce((sum, item) => sum + item.complexityPoints, 0) +
    (policies.multiAZ ? 3 : 0) +
    (policies.circuitBreaker ? 1 : 0)

  const complexity: AuditReport['complexity'] =
    rawComplexity <= 5 ? 'Baja' : rawComplexity <= 11 ? 'Media' : 'Alta'
  const teamRecommendation =
    complexity === 'Baja'
      ? '1–2 devs (fácil de operar)'
      : complexity === 'Media'
        ? '3–6 devs (operación moderada)'
        : '6+ devs / SRE dedicado'

  const apiCount = (has('api-1') ? 1 : 0) + (has('api-2') ? 1 : 0)

  if (!has('client') || apiCount === 0) {
    findings.push({
      id: 'missing-core',
      severity: 'critical',
      title: 'Topología incompleta',
      detail: 'Añade al menos Clientes y un API Server para formar una ruta de petición válida.',
    })
    score -= 35
  }

  // --- Reglas específicas para MVP (premia simplicidad + seguridad básica, alerta sobreingeniería YAGNI) ---
  if (stage === 'mvp') {
    if (has('api-1') && has('db-primary')) {
      findings.push({
        id: 'mvp-core-ok',
        severity: 'pass',
        title: 'Núcleo simple ideal para Día 1',
        detail: 'Un monolito modular + PostgreSQL cubre miles de peticiones diarias con baja complejidad operativa.',
      })
    }

    const heavyExtras: string[] = []
    if (has('queue')) heavyExtras.push('Cola / Kafka')
    if (has('db-replica')) heavyExtras.push('Réplica BD')
    if (policies.multiAZ) heavyExtras.push('Multi-AZ')
    if (has('api-2') && has('lb')) heavyExtras.push('Clúster multi-API + LB')

    if (heavyExtras.length > 0) {
      overEngineeringCount += heavyExtras.length
      findings.push({
        id: 'yagni-overengineering',
        severity: 'warning',
        title: 'Sobreingeniería prematura (YAGNI) para un MVP',
        detail: `Activaste ${heavyExtras.join(', ')} para < 500 usuarios. Añade costo (~$${estimatedMonthlyUsd}/m) y complejidad antes de validar el producto.`,
      })
      score -= Math.min(36, heavyExtras.length * 12)
    } else {
      findings.push({
        id: 'mvp-lean-ok',
        severity: 'pass',
        title: 'Sin sobreingeniería prematura',
        detail: 'Evitas piezas distribuidas innecesarias en el Día 1 y mantienes el presupuesto bajo control.',
      })
    }

    if (!has('auth')) {
      findings.push({
        id: 'no-auth',
        severity: 'warning',
        title: 'Agrega autenticación desde el Día 1',
        detail: 'Incluso en un MVP conviene proteger endpoints y datos de usuario con Auth (OAuth/JWT).',
      })
      score -= 10
    } else {
      findings.push({
        id: 'has-auth',
        severity: 'pass',
        title: 'Seguridad base cubierta',
        detail: 'Auth protege rutas y evita fugas de datos desde el lanzamiento.',
      })
    }

    if (!policies.rateLimit) {
      findings.push({
        id: 'no-ratelimit',
        severity: 'warning',
        title: 'Rate Limit básico recomendado',
        detail: 'Un límite sencillo por IP cuesta $0 y protege tu MVP contra bots o bucles accidentales.',
      })
      score -= 8
    }

    if (estimatedMonthlyUsd > STAGE_META.mvp.targetBudgetUsd) {
      overEngineeringCount += 1
      findings.push({
        id: 'budget-exceeded',
        severity: 'warning',
        title: `Costo elevado para MVP (~$${estimatedMonthlyUsd}/mes)`,
        detail: `Supera la referencia sugerida de ≤ $${STAGE_META.mvp.targetBudgetUsd}/mes. Evalúa quitar piezas hasta que las métricas lo exijan.`,
      })
      score -= 12
    }
  } else {
    // --- Reglas para Crecimiento y Alta Escala ---
    const requireNoSpof = stage === 'scale'

    // 1. SPOF en cómputo
    if (apiCount === 1 || (apiCount >= 2 && !has('lb'))) {
      findings.push({
        id: 'spof-api',
        severity: requireNoSpof ? 'critical' : 'warning',
        title: 'SPOF en la capa de aplicación',
        detail:
          apiCount === 1
            ? 'Un solo API Server cae por completo si reinicias o despliegas. Añade API Nodo 2 y Load Balancer.'
            : 'Tienes 2 APIs pero ningún Load Balancer para repartir tráfico y detectar nodos caídos.',
      })
      score -= requireNoSpof ? 22 : 12
    } else if (apiCount >= 2 && has('lb')) {
      findings.push({
        id: 'ha-api',
        severity: 'pass',
        title: 'Cómputo redundante sin SPOF',
        detail: 'Load Balancer repartiendo tráfico entre múltiples nodos API stateless.',
      })
    }

    // 2. SPOF en Base de Datos
    if (has('db-primary') && !has('db-replica') && !policies.multiAZ) {
      findings.push({
        id: 'spof-db',
        severity: requireNoSpof ? 'critical' : 'warning',
        title: 'SPOF en Base de Datos',
        detail: 'Una sola BD primaria sin Réplica ni Multi-AZ detiene toda la app si falla el disco o la zona.',
      })
      score -= requireNoSpof ? 20 : 10
    } else if (has('db-primary') && (has('db-replica') || policies.multiAZ)) {
      findings.push({
        id: 'ha-db',
        severity: 'pass',
        title: 'Datos con alta disponibilidad',
        detail: 'BD primaria respaldada por réplica de lectura / despliegue Multi-AZ.',
      })
    }

    // 3. Backpressure / Rate Limiting
    if (!policies.rateLimit) {
      findings.push({
        id: 'no-ratelimit',
        severity: 'warning',
        title: 'Sin Rate Limiting ni Backpressure',
        detail: 'Un pico de tráfico o bot abusivo puede saturar CPU y colapsar el sistema en cascada.',
      })
      score -= 12
    } else {
      findings.push({
        id: 'has-ratelimit',
        severity: 'pass',
        title: 'Protección contra picos activa',
        detail: 'Rate Limiting y Load Shedding protegen la capacidad ante ráfagas.',
      })
    }

    // 4. Idempotencia
    if ((has('queue') || has('db-primary')) && !policies.idempotencyKey) {
      findings.push({
        id: 'no-idempotency',
        severity: 'warning',
        title: 'Falta Idempotency-Key en escrituras',
        detail: 'Los reintentos de red o de workers en cola pueden duplicar pagos, pedidos o mensajes.',
      })
      score -= 10
    } else if (policies.idempotencyKey) {
      findings.push({
        id: 'has-idempotency',
        severity: 'pass',
        title: 'Escrituras idempotentes',
        detail: 'Reintentos seguros sin duplicar efectos secundarios.',
      })
    }

    // 5. Caché
    if (has('db-primary') && !has('cache')) {
      findings.push({
        id: 'no-cache',
        severity: 'warning',
        title: 'Sin capa de caché (Redis)',
        detail: 'Todas las lecturas repetidas golpean directamente el disco de la BD Primaria.',
      })
      score -= 8
    } else if (has('cache')) {
      findings.push({
        id: 'has-cache',
        severity: 'pass',
        title: 'Lecturas aceleradas con Redis',
        detail: 'Descarga lecturas calientes y protege la latencia p95 de la base de datos.',
      })
    }

    // 6. Circuit Breaker
    if ((has('llm') || has('queue')) && !policies.circuitBreaker) {
      findings.push({
        id: 'no-cb',
        severity: 'warning',
        title: 'Sin Circuit Breaker ante dependencias lentas',
        detail: 'Si el Motor LLM o un servicio externo se degrada, los hilos de la API quedarán bloqueados.',
      })
      score -= 10
    } else if (policies.circuitBreaker) {
      findings.push({
        id: 'has-cb',
        severity: 'pass',
        title: 'Aislamiento de fallos (Circuit Breaker)',
        detail: 'Corta dependencias degradadas rápido y evita fallos en cascada.',
      })
    }

    // 7. Seguridad & Observabilidad
    if (!has('auth')) {
      findings.push({
        id: 'no-auth',
        severity: 'warning',
        title: 'Sin frontera de autenticación (OAuth/JWT)',
        detail: 'Expone endpoints y datos (especialmente RAG/BD) sin control de acceso ni menor privilegio.',
      })
      score -= 8
    }
    if (!has('otel')) {
      findings.push({
        id: 'no-otel',
        severity: 'warning',
        title: 'Sistema a ciegas sin OpenTelemetry',
        detail: 'Sin métricas p95, trazas distribuidas ni alertas no podrás diagnosticar incidentes en producción.',
      })
      score -= 8
    } else {
      findings.push({
        id: 'has-otel',
        severity: 'pass',
        title: 'Observabilidad distribuida activa',
        detail: 'OpenTelemetry recolecta trazas, latencia p95 y tasas de error en tiempo real.',
      })
    }
  }

  const clamped = Math.max(0, Math.min(100, score))
  const criticalCount = findings.filter((f) => f.severity === 'critical').length
  const warningCount = findings.filter((f) => f.severity === 'warning').length
  const passCount = findings.filter((f) => f.severity === 'pass').length
  const grade: AuditReport['grade'] =
    clamped >= 85 && criticalCount === 0
      ? 'Adecuado a la etapa'
      : clamped >= 55
        ? 'Mejorable'
        : 'Desalineado / Riesgo'

  return {
    stage,
    score: clamped,
    grade,
    estimatedMonthlyUsd,
    complexity,
    teamRecommendation,
    overEngineeringCount,
    findings,
    criticalCount,
    warningCount,
    passCount,
  }
}

/** Builds clean isometric coordinates + directed edges + choreography for the user's custom topology */
export function buildWhiteboardDiagram(
  activeIds: WhiteboardItemId[],
  policies: WhiteboardPolicies,
): { nodes: DiagramNode[]; edges: DiagramEdge[]; sequence: ChoreographyHop[] } {
  const has = (id: WhiteboardItemId) => activeIds.includes(id)
  const nodes: DiagramNode[] = []
  const edges: DiagramEdge[] = []
  const sequence: ChoreographyHop[] = []

  const coords: Record<WhiteboardItemId, { x: number; y: number; tone: DiagramNode['tone'] }> = {
    client: { x: 85, y: 215, tone: 'amber' },
    dns: { x: 205, y: 80, tone: 'blue' },
    cdn: { x: 215, y: 345, tone: 'olive' },
    lb: { x: 265, y: 215, tone: 'blue' },
    auth: { x: 425, y: 80, tone: 'olive' },
    'api-1': { x: 445, y: 195, tone: 'amber' },
    'api-2': { x: 445, y: 330, tone: 'amber' },
    cache: { x: 645, y: 90, tone: 'olive' },
    queue: { x: 645, y: 350, tone: 'lavender' },
    llm: { x: 815, y: 90, tone: 'lavender' },
    'db-primary': { x: 815, y: 215, tone: 'lavender' },
    'db-replica': { x: 815, y: 345, tone: 'blue' },
    otel: { x: 545, y: 50, tone: 'blue' },
  }

  for (const item of WHITEBOARD_PALETTE) {
    if (!has(item.id)) continue
    const pos = coords[item.id]
    const isSingleApiSpoff = item.id === 'api-1' && !has('api-2')
    const isSingleDbSpoff = item.id === 'db-primary' && !has('db-replica') && !policies.multiAZ
    nodes.push({
      id: item.id,
      kind: item.kind,
      label: item.label,
      sublabel: item.sublabel,
      x: pos.x,
      y: pos.y,
      tone: pos.tone,
      status: isSingleApiSpoff || isSingleDbSpoff ? 'hot' : 'normal',
      badge:
        item.id === 'lb' && policies.rateLimit
          ? 'Rate Limit'
          : item.id === 'db-primary' && policies.multiAZ
            ? 'Multi-AZ'
            : undefined,
    })
  }

  const pushEdge = (
    id: string,
    from: WhiteboardItemId,
    to: WhiteboardItemId,
    label: string,
    type: DiagramEdge['type'] = 'request',
    parallelWithPrev = false,
  ) => {
    if (!has(from) || !has(to)) return
    edges.push({ id, from, to, label, type, dashed: type === 'event' })
    sequence.push({
      edgeId: id,
      durationMs: 650,
      dwellMs: 220,
      burst: type === 'error' ? 'fail' : 'ok',
      parallelWithPrev,
    })
  }

  if (has('dns')) pushEdge('w-c-dns', 'client', 'dns', 'DNS', 'request')
  if (has('cdn')) pushEdge('w-c-cdn', 'client', 'cdn', 'Estáticos', 'response', true)

  const entry: WhiteboardItemId | null = has('lb')
    ? 'lb'
    : has('api-1')
      ? 'api-1'
      : has('api-2')
        ? 'api-2'
        : null
  if (entry) pushEdge('w-c-entry', 'client', entry, policies.rateLimit ? 'HTTPS · RL' : 'HTTPS', 'request')

  if (has('lb')) {
    if (has('api-1')) pushEdge('w-lb-a1', 'lb', 'api-1', '50%', 'request')
    if (has('api-2')) pushEdge('w-lb-a2', 'lb', 'api-2', '50%', 'request', true)
  }

  const primaryApi: WhiteboardItemId | null = has('api-1') ? 'api-1' : has('api-2') ? 'api-2' : null
  if (primaryApi) {
    if (has('auth')) pushEdge('w-a-auth', primaryApi, 'auth', 'JWT', 'event')
    if (has('cache')) pushEdge('w-a-cache', primaryApi, 'cache', 'Redis', 'response')
    if (has('db-primary')) {
      pushEdge(
        'w-a-db',
        primaryApi,
        'db-primary',
        policies.idempotencyKey ? 'SQL · Idemp.' : 'SQL',
        'request',
        has('cache'),
      )
    }
    if (has('queue')) pushEdge('w-a-q', primaryApi, 'queue', 'Async', 'event', true)
    if (has('llm')) {
      pushEdge(
        'w-a-llm',
        primaryApi,
        'llm',
        policies.circuitBreaker ? 'RAG · CB' : 'RAG',
        'event',
        true,
      )
    }
    if (has('otel')) pushEdge('w-a-otel', primaryApi, 'otel', 'OTel', 'event', true)
  }

  if (has('db-primary') && has('db-replica')) {
    pushEdge('w-db-rep', 'db-primary', 'db-replica', 'Réplica', 'response', true)
  }

  return { nodes, edges, sequence }
}
