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
  score: number
  grade: 'Producción Senior' | 'Escala Media' | 'Frágil (SPOF)'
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
}

export const WHITEBOARD_PALETTE: PaletteItem[] = [
  { id: 'client', kind: 'client', label: 'Clientes', sublabel: 'Web / App / CLI', layer: 'edge' },
  { id: 'dns', kind: 'dns', label: 'DNS', sublabel: 'Resolución IP', layer: 'edge' },
  { id: 'cdn', kind: 'cdn', label: 'CDN / Edge', sublabel: 'Estáticos + caché', layer: 'edge' },
  { id: 'lb', kind: 'lb', label: 'Load Balancer', sublabel: 'L7 + Health checks', layer: 'edge' },
  { id: 'auth', kind: 'api', label: 'Auth OAuth/JWT', sublabel: 'Zero-trust + RBAC', layer: 'compute' },
  { id: 'api-1', kind: 'api', label: 'API Nodo 1', sublabel: 'Stateless AZ-a', layer: 'compute' },
  { id: 'api-2', kind: 'api', label: 'API Nodo 2', sublabel: 'Stateless AZ-b', layer: 'compute' },
  { id: 'cache', kind: 'cache', label: 'Redis Caché', sublabel: 'Lecturas < 2 ms', layer: 'data' },
  { id: 'queue', kind: 'queue', label: 'Cola / Kafka', sublabel: 'Asíncrono + DLQ', layer: 'data' },
  { id: 'llm', kind: 'llm', label: 'Motor RAG / LLM', sublabel: 'ACL + FinOps', layer: 'compute' },
  { id: 'db-primary', kind: 'db', label: 'BD Primaria', sublabel: 'Escrituras ACID', layer: 'data' },
  { id: 'db-replica', kind: 'db', label: 'Réplica BD', sublabel: 'Lecturas + Failover', layer: 'data' },
  { id: 'otel', kind: 'otel', label: 'OpenTelemetry', sublabel: 'Trazas + p95 + alertas', layer: 'ops' },
]

export function auditWhiteboard(
  activeIds: WhiteboardItemId[],
  policies: WhiteboardPolicies,
): AuditReport {
  const has = (id: WhiteboardItemId) => activeIds.includes(id)
  const findings: AuditFinding[] = []
  let score = 100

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

  // 1. SPOF en cómputo
  if (apiCount === 1 || (apiCount >= 2 && !has('lb'))) {
    findings.push({
      id: 'spof-api',
      severity: 'critical',
      title: 'SPOF en la capa de aplicación',
      detail:
        apiCount === 1
          ? 'Un solo API Server cae por completo si reinicias o despliegas. Añade API Nodo 2 y Load Balancer.'
          : 'Tienes 2 APIs pero ningún Load Balancer para repartir tráfico y detectar nodos caídos.',
    })
    score -= 22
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
      severity: 'critical',
      title: 'SPOF en Base de Datos',
      detail: 'Una sola BD primaria sin Réplica ni Multi-AZ detiene toda la app si falla el disco o la zona.',
    })
    score -= 20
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

  // 5. Caché / CDN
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

  // 6. Circuit Breaker (especialmente crítico con LLM/RAG o múltiples dependencias)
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

  // 7. Seguridad (Auth) & Observabilidad (OTel)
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

  const clamped = Math.max(0, Math.min(100, score))
  const criticalCount = findings.filter((f) => f.severity === 'critical').length
  const warningCount = findings.filter((f) => f.severity === 'warning').length
  const passCount = findings.filter((f) => f.severity === 'pass').length
  const grade: AuditReport['grade'] =
    clamped >= 85 && criticalCount === 0
      ? 'Producción Senior'
      : clamped >= 55
        ? 'Escala Media'
        : 'Frágil (SPOF)'

  return { score: clamped, grade, findings, criticalCount, warningCount, passCount }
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
