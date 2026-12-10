import type { ChoreographyHop, DiagramEdge, DiagramNode, SemanticTone } from './types'
import { DEFAULT_SIM_PARAMS, type SimParams, type SimResult } from '../engine/simulator'
import auditsSeguridad from './auditsTemas/seguridad'
import auditsKubernetes from './auditsTemas/kubernetes'
import auditsIacGitops from './auditsTemas/iac-gitops'
import auditsAgentesIa from './auditsTemas/agentes-ia'
import auditsStreaming from './auditsTemas/streaming'
import auditsMultiRegion from './auditsTemas/multi-region'
import auditsObservabilidad from './auditsTemas/observabilidad'
import auditsEstructuras from './auditsTemas/estructuras-probabilisticas'
import auditsEstimacion from './auditsTemas/estimacion'
import auditsNewsql from './auditsTemas/newsql'
import auditsPrivacidad from './auditsTemas/privacidad'

export type PracticeLever =
  | 'qps'
  | 'replicas'
  | 'cacheEnabled'
  | 'nodeFailure'
  | 'protocol'
  | 'multiAz'
  | 'stampedeProtection'
  | 'readYourWrites'
  | 'outboxEnabled'
  | 'loadShedding'
  | 'presignedUploads'
  | 'dlqEnabled'
  | 'indexOptimized'
  | 'tokenBudgetEnabled'

/** Etiquetas compartidas de las palancas del simulador (Práctica y misiones de lección). */
export const LEVER_META: Record<
  Exclude<PracticeLever, 'qps' | 'replicas' | 'protocol'>,
  { label: string; desc: string; danger?: boolean }
> = {
  cacheEnabled: {
    label: 'Caché Redis',
    desc: 'Guarda lecturas/sesiones en RAM (~2 ms)',
  },
  nodeFailure: {
    label: 'Fallo / Caída inyectada',
    desc: 'Simula nodo o zona caída en vivo',
    danger: true,
  },
  multiAz: {
    label: 'Arquitectura Multi-AZ',
    desc: 'Reparte réplicas y BD en varias zonas aisladas',
  },
  stampedeProtection: {
    label: 'Protección Stampede',
    desc: 'Agrupa misses por clave (coalescing) + TTL escalonado',
  },
  readYourWrites: {
    label: 'Read-Your-Writes',
    desc: 'Enruta lecturas tras escritura al líder / LSN confirmado',
  },
  outboxEnabled: {
    label: 'Transactional Outbox',
    desc: 'Guarda pedido + evento en la misma TX SQL + relay CDC',
  },
  loadShedding: {
    label: 'Load Shedding',
    desc: 'Rechaza tráfico secundario temprano para salvar Pagos',
  },
  presignedUploads: {
    label: 'URL Prefirmada S3/R2',
    desc: 'Subida directa a Object Storage sin pasar bytes por la API',
  },
  dlqEnabled: {
    label: 'DLQ + Política inteligente',
    desc: 'Aísla fallos deterministas y no reintenta HTTP 400',
  },
  indexOptimized: {
    label: 'Índice Compuesto B-Tree',
    desc: '(tenant_id, status) + transacciones cortas MVCC',
  },
  tokenBudgetEnabled: {
    label: 'Cuota Tokens + Caché ACL',
    desc: 'Presupuesto por organización y caché aislada por tenant',
  },
}

export interface PracticeTopology {
  nodes: DiagramNode[]
  edges: DiagramEdge[]
  sequence: ChoreographyHop[]
  hudPills: Array<{ label: string; value: string; tone?: SemanticTone }>
  diagramNote: string
}

export interface PracticeChallenge {
  id: string
  number: number
  title: string
  category: string
  difficulty: 'Principiante' | 'Intermedio' | 'Avanzado'
  scenario: string
  constraint: string
  predictionQuestion: string
  predictionOptions: string[]
  correctPredictionIndex: number
  predictionExplanation: string
  tradeoffNote: string
  newRiskNote: string
  levers: PracticeLever[]
  initialParams: SimParams
  /** One guaranteed valid solution patch (also verified by integrity.test.ts) */
  solutionHintPatch: Partial<SimParams>
  check: (params: SimParams, res: SimResult) => { passed: boolean; feedback: string }
  buildTopology: (params: SimParams, res: SimResult) => PracticeTopology
}

export interface AiAuditCase {
  id: string
  number: number
  title: string
  difficulty: 'Principiante' | 'Intermedio' | 'Avanzado'
  context: string
  aiCode: string
  question: string
  options: string[]
  correctIndex: number
  whyItFails: string
  correctFix: string
  verificationProof: string
}

export const AI_REVIEW_CHECKLIST: string[] = [
  '¿Qué invariante de negocio protege (ej. nunca vender el mismo asiento dos veces)?',
  '¿Dónde abre y termina exactamente la transacción de base de datos?',
  '¿Qué pasa si la misma petición o evento llega 2 veces (idempotencia)?',
  '¿Puede otro usuario o empresa leer este recurso o su respuesta cacheada (aislamiento)?',
  '¿Qué consulta SQL genera y qué índice real usa en EXPLAIN (ANALYZE, BUFFERS)?',
  '¿Tiene timeout/cancelación si el cliente cierra la conexión antes de terminar?',
  '¿Qué límite de cuota (QPS, bytes, tokens) y costo FinOps tiene bajo un pico?',
  '¿Cómo se detecta el fallo en métricas/trazas y cómo se restaura sin perder datos?',
]

function makeBasePills(_params: SimParams, res: SimResult): PracticeTopology['hudPills'] {
  return [
    {
      label: 'p95 Latencia',
      value: res.bottleneck === 'outage' ? 'CAÍDO' : `${res.p95LatencyMs} ms`,
      tone: res.p95LatencyMs >= 400 || res.bottleneck === 'outage' ? 'coral' : res.p95LatencyMs >= 160 ? 'amber' : 'olive',
    },
    {
      label: 'CPU API',
      value: `${res.apiCpuPct}%`,
      tone: res.apiCpuPct >= 85 ? 'coral' : res.apiCpuPct >= 65 ? 'amber' : 'blue',
    },
    {
      label: 'CPU BD',
      value: `${res.dbCpuPct}%`,
      tone: res.dbCpuPct >= 85 ? 'coral' : res.dbCpuPct >= 65 ? 'amber' : 'lavender',
    },
    {
      label: 'Errores',
      value: `${res.errorRatePct}%`,
      tone: res.errorRatePct > 0 ? 'coral' : 'olive',
    },
    {
      label: 'FinOps (sup.)',
      value: `$${res.monthlyCostUsd}/m`,
      tone: res.monthlyCostUsd > 900 ? 'amber' : 'neutral',
    },
  ]
}

export const PRACTICE_CHALLENGES: PracticeChallenge[] = [
  // 1. Caída de AZ + Sesiones (Multi-AZ + Caché compartida + Réplicas)
  {
    id: 'reto-az-sesiones',
    number: 1,
    title: '1. Sobrevive a la caída de una Zona (AZ) sin perder sesiones',
    category: 'Escalado y Multi-AZ',
    difficulty: 'Principiante',
    scenario:
      'Tu app recibe 1,350 req/s y se cae una Zona de Disponibilidad completa. Ahora hay errores 503 y los usuarios pierden su sesión porque vivía en una sola zona.',
    constraint:
      'Mantén la caída activa, activa Multi-AZ + Caché compartida (Redis) y logra 0% errores con p95 < 110 ms.',
    predictionQuestion:
      'Antes de tocar controles: si solo agregas más servidores web en la misma zona, ¿qué sigue fallando?',
    predictionOptions: [
      'Nada, más servidores web resuelven cualquier caída de zona.',
      'Si cae toda esa zona y las sesiones no están replicadas en otra AZ, todo cae igual.',
      'El navegador guarda automáticamente la base de datos en cookies.',
    ],
    correctPredictionIndex: 1,
    predictionExplanation:
      'Exacto: escalar servidores dentro de la misma zona no protege contra un corte de luz/red de esa AZ. Necesitas Multi-AZ + almacén compartido de sesiones.',
    tradeoffNote:
      'Trade-off: Multi-AZ suma ~1–3 ms entre zonas y mayor costo mensual, pero evita que una falla física tumbe tu negocio.',
    newRiskNote:
      'Nuevo riesgo a vigilar: latencia entre zonas si tu API hace demasiadas consultas chismosas (N+1) a la BD en otra AZ.',
    levers: ['replicas', 'cacheEnabled', 'multiAz', 'nodeFailure'],
    initialParams: {
      ...DEFAULT_SIM_PARAMS,
      scenarioKind: 'general',
      qps: 1350,
      replicas: 2,
      cacheEnabled: false,
      cacheTtlSec: 120,
      nodeFailure: true,
      multiAz: false,
      protocol: 'REST',
    },
    solutionHintPatch: { replicas: 4, cacheEnabled: true, multiAz: true, nodeFailure: true },
    check: (p, res) => ({
      passed:
        p.nodeFailure &&
        Boolean(p.multiAz) &&
        p.cacheEnabled &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 110,
      feedback: `Multi-AZ: ${p.multiAz ? 'ON' : 'OFF'} · Réplicas sanas: ${res.healthyReplicas} · p95: ${res.p95LatencyMs} ms · Errores: ${res.errorRatePct}%`,
    }),
    buildTopology: (p, res) => {
      const healthy = Boolean(p.multiAz) && res.errorRatePct === 0
      const nodes: DiagramNode[] = [
        { id: 'users', label: 'Usuarios', sublabel: `${p.qps} QPS`, kind: 'client', x: 95, y: 215, tone: 'amber' },
        { id: 'lb', label: 'Balanceador L7', sublabel: 'Health checks', kind: 'lb', x: 265, y: 215, tone: 'olive' },
        {
          id: 'api1',
          label: 'AZ-A · API',
          sublabel: p.nodeFailure ? 'Zona caída' : 'Activa',
          kind: 'api',
          x: 485,
          y: 115,
          tone: p.nodeFailure ? 'coral' : 'blue',
          status: p.nodeFailure ? 'down' : 'normal',
          badge: p.nodeFailure ? 'CAÍDA ×' : `CPU ${res.apiCpuPct}%`,
        },
        {
          id: 'api2',
          label: p.multiAz ? 'AZ-B · API' : 'AZ-A · Resp.',
          sublabel: `${res.healthyReplicas} sanas`,
          kind: 'api',
          x: 485,
          y: 315,
          tone: res.apiCpuPct >= 85 ? 'coral' : 'blue',
          status: res.apiCpuPct >= 85 ? 'hot' : 'highlighted',
          badge: `CPU ${res.apiCpuPct}%`,
        },
        {
          id: 'redis',
          label: 'Redis Sesiones',
          sublabel: p.cacheEnabled ? 'Estado compartido' : 'Apagado',
          kind: 'cache',
          x: 715,
          y: 115,
          tone: p.cacheEnabled ? 'olive' : 'neutral',
          status: p.cacheEnabled ? 'highlighted' : 'dimmed',
          badge: p.cacheEnabled ? `HIT ${res.cacheHitRatePct}%` : 'OFF',
        },
        {
          id: 'db',
          label: 'PostgreSQL',
          sublabel: p.multiAz ? 'Multi-AZ' : '1 sola AZ',
          kind: 'db',
          x: 715,
          y: 325,
          tone: res.dbCpuPct >= 85 ? 'coral' : 'lavender',
          status: res.dbCpuPct >= 85 ? 'hot' : 'normal',
          badge: `CPU ${res.dbCpuPct}%`,
        },
      ]
      const edges: DiagramEdge[] = [
        { id: 'e1', from: 'users', to: 'lb', type: 'request', label: `${p.qps} req/s` },
        { id: 'e2', from: 'lb', to: 'api1', type: 'error', label: 'AZ caída', dashed: true },
        { id: 'e3', from: 'lb', to: 'api2', type: healthy ? 'response' : 'request', label: healthy ? 'Failover OK' : 'Sobrecarga' },
        { id: 'e4', from: 'api2', to: 'redis', type: p.cacheEnabled ? 'response' : 'event', label: p.cacheEnabled ? 'Sesión OK' : 'Sin Redis', dashed: !p.cacheEnabled },
        { id: 'e5', from: 'api2', to: 'db', type: res.dbCpuPct >= 85 ? 'error' : 'request', label: `${res.dbQps} QPS` },
      ]
      return {
        nodes,
        edges,
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 550, dwellMs: 100, burst: 'fail' },
          { edgeId: 'e3', durationMs: 650, dwellMs: 140, burst: healthy ? 'ok' : 'none', parallelWithPrev: true },
          { edgeId: 'e4', durationMs: 600, dwellMs: 120, burst: p.cacheEnabled ? 'ok' : 'none' },
          { edgeId: 'e5', durationMs: 650, dwellMs: 280, burst: res.dbCpuPct >= 85 ? 'fail' : 'ok' },
        ],
        hudPills: makeBasePills(p, res),
        diagramNote: healthy
          ? 'Failover Multi-AZ limpio: sesiones intactas en Redis y 0% errores.'
          : 'Zona caída impactando sesiones y saturando nodos restantes.',
      }
    },
  },

  // 2. Cache Stampede (Estampida al expirar clave popular)
  {
    id: 'reto-cache-stampede',
    number: 2,
    title: '2. Frena una Estampida de Caché (Cache Stampede)',
    category: 'Caché y CDN',
    difficulty: 'Principiante',
    scenario:
      'Tu página principal recibe 1,400 req/s leyendo la misma clave en Redis. Cada 60 segundos la clave caduca y cientos de peticiones golpean la BD al mismo milisegundo.',
    constraint:
      'Mantén Caché Redis ON, activa Protección Stampede (agrupación por clave + TTL escalonado) y baja CPU BD < 45% y p95 < 85 ms.',
    predictionQuestion:
      'Si solo duplicas la RAM de Redis sin agrupar solicitudes al expirar la clave, ¿qué ocurre al segundo 60?',
    predictionOptions: [
      'La estampida sigue ocurriendo porque el problema es la expiración simultánea, no falta de RAM.',
      'Más RAM impide que las claves expiren.',
      'La base de datos se vuelve igual de rápida que Redis.',
    ],
    correctPredictionIndex: 0,
    predictionExplanation:
      'Correcto: la estampida pasa porque la clave vence a la vez para todos los clientes. Agrupar solicitudes (request coalescing) + jitter en TTL evita que la BD colapse.',
    tradeoffNote:
      'Trade-off: una petición refresca la clave mientras las demás esperan unos milisegundos o reciben copia ligeramente vieja (stale-while-revalidate).',
    newRiskNote:
      'Nuevo riesgo: si el nodo que posee el lock de refresco se cuelga sin timeout corto, las demás peticiones esperan demasiado.',
    levers: ['cacheEnabled', 'stampedeProtection', 'replicas'],
    initialParams: {
      ...DEFAULT_SIM_PARAMS,
      scenarioKind: 'stampede',
      qps: 1400,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 60,
      stampedeProtection: false,
      nodeFailure: false,
      protocol: 'REST',
    },
    solutionHintPatch: { cacheEnabled: true, stampedeProtection: true, replicas: 3 },
    check: (p, res) => ({
      passed:
        p.cacheEnabled &&
        Boolean(p.stampedeProtection) &&
        res.dbCpuPct < 45 &&
        res.p95LatencyMs < 85 &&
        res.errorRatePct === 0,
      feedback: `Protección Stampede: ${p.stampedeProtection ? 'ON' : 'OFF'} · CPU BD: ${res.dbCpuPct}% (meta < 45%) · p95: ${res.p95LatencyMs} ms`,
    }),
    buildTopology: (p, res) => {
      const safe = Boolean(p.stampedeProtection) && p.cacheEnabled
      return {
        nodes: [
          { id: 'users', label: 'Usuarios', sublabel: 'Clave portada', kind: 'client', x: 95, y: 215, tone: 'amber' },
          { id: 'api', label: 'API Cluster', sublabel: `${p.replicas} réplicas`, kind: 'api', x: 295, y: 215, tone: 'blue', badge: `CPU ${res.apiCpuPct}%` },
          {
            id: 'redis',
            label: 'Redis Caché',
            sublabel: safe ? 'Lock + Jitter TTL' : '¡TTL expira a la vez!',
            kind: 'cache',
            x: 495,
            y: 120,
            tone: safe ? 'olive' : 'coral',
            status: safe ? 'highlighted' : 'hot',
            badge: `HIT ${res.cacheHitRatePct}%`,
          },
          {
            id: 'db',
            label: 'PostgreSQL',
            sublabel: safe ? '1 solo refresco' : '¡Avalancha de misses!',
            kind: 'db',
            x: 640,
            y: 265,
            tone: res.dbCpuPct >= 80 ? 'coral' : 'lavender',
            status: res.dbCpuPct >= 80 ? 'hot' : 'normal',
            badge: `CPU ${res.dbCpuPct}%`,
          },
        ],
        edges: [
          { id: 'e1', from: 'users', to: 'api', type: 'request', label: 'GET /portada' },
          { id: 'e2', from: 'api', to: 'redis', type: safe ? 'response' : 'error', label: safe ? 'Coalescing OK' : 'Miss masivo' },
          { id: 'e3', from: 'api', to: 'db', type: safe ? 'event' : 'error', label: safe ? '1 refresh' : 'Avalancha SQL', dashed: safe },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 650, dwellMs: 160, burst: safe ? 'ok' : 'fail' },
          { edgeId: 'e3', durationMs: 700, dwellMs: 280, burst: safe ? 'ok' : 'fail' },
        ],
        hudPills: makeBasePills(p, res),
        diagramNote: safe
          ? 'Estampida neutralizada: solo 1 petición regenera la clave mientras las demás comparten respuesta.'
          : 'Sin protección: al vencer el TTL, cientos de peticiones inundan la base de datos a la vez.',
      }
    },
  },

  // 3. Replication Lag + Read-Your-Writes
  {
    id: 'reto-replication-lag',
    number: 3,
    title: '3. Corrige lecturas fantasmas por Replication Lag (8 s)',
    category: 'Replicación y Consistencia',
    difficulty: 'Principiante',
    scenario:
      'Un estudiante cambia su dirección de envío y recarga la página 1 segundo después: sigue viendo la dirección vieja porque la réplica de lectura va 8 segundos atrasada.',
    constraint:
      'Activa Read-Your-Writes (leer del líder tras escribir) y mantén p95 < 110 ms con 0% de riesgo de lecturas obsoletas.',
    predictionQuestion:
      '¿Qué solución falla cuando el retraso de la réplica varía entre 1 s y 12 s?',
    predictionOptions: [
      'Poner un sleep(2 segundos) en el frontend y cruzar los dedos.',
      'Leer del primario (o de una réplica que ya alcanzó ese LSN) justo después de escribir.',
      'Mostrar una confirmación con la versión que devolvió la escritura.',
    ],
    correctPredictionIndex: 0,
    predictionExplanation:
      'Exacto: un sleep fijo nunca garantiza consistencia bajo retrasos variables. Read-Your-Writes dirige tus lecturas recientes al primario o verifica la posición de replicación.',
    tradeoffNote:
      'Trade-off: las lecturas inmediatas del autor cargan un poco más al primario, mientras el resto de lectores siguen usando réplicas.',
    newRiskNote:
      'Nuevo riesgo: si todos los usuarios escriben cada segundo, dirigir todo al primario puede convertirlo de nuevo en cuello de botella.',
    levers: ['readYourWrites', 'cacheEnabled', 'replicas'],
    initialParams: {
      ...DEFAULT_SIM_PARAMS,
      scenarioKind: 'lag',
      qps: 900,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 60,
      readYourWrites: false,
      nodeFailure: false,
      protocol: 'REST',
    },
    solutionHintPatch: { readYourWrites: true, cacheEnabled: true, replicas: 2 },
    check: (p, res) => ({
      passed: Boolean(p.readYourWrites) && res.consistencyRiskPct === 0 && res.p95LatencyMs < 110,
      feedback: `Read-Your-Writes: ${p.readYourWrites ? 'ON' : 'OFF'} · Lecturas obsoletas: ${res.consistencyRiskPct}% · p95: ${res.p95LatencyMs} ms`,
    }),
    buildTopology: (p, res) => {
      const ok = Boolean(p.readYourWrites)
      return {
        nodes: [
          { id: 'client', label: 'Usuario', sublabel: 'Actualiza perfil', kind: 'client', x: 95, y: 215, tone: 'amber' },
          { id: 'api', label: 'API Perfil', sublabel: ok ? 'Enruta al líder' : 'Lee réplica vieja', kind: 'api', x: 310, y: 215, tone: 'blue', badge: ok ? 'RYW ON' : 'LAG 8s' },
          { id: 'primary', label: 'BD Líder', sublabel: 'Dato nuevo v2', kind: 'db', x: 565, y: 120, tone: 'olive', status: ok ? 'highlighted' : 'normal', badge: 'v2 ACTUAL' },
          {
            id: 'replica',
            label: 'BD Réplica',
            sublabel: 'Atraso 8 s (v1)',
            kind: 'db',
            x: 565,
            y: 300,
            tone: ok ? 'lavender' : 'coral',
            status: ok ? 'dimmed' : 'hot',
            badge: ok ? 'Otras lecturas' : 'v1 VIEJO',
          },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'PUT + GET /perfil' },
          { id: 'e2', from: 'api', to: 'primary', type: ok ? 'response' : 'request', label: ok ? 'Escribe y lee v2' : 'Solo PUT v2' },
          { id: 'e3', from: 'primary', to: 'replica', type: 'event', label: 'Async lag 8s', dashed: true },
          { id: 'e4', from: 'api', to: 'replica', type: ok ? 'event' : 'error', label: ok ? 'Otros usuarios' : 'Devuelve v1 viejo', dashed: ok },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 680, dwellMs: 160, burst: 'ok' },
          { edgeId: 'e3', durationMs: 900, dwellMs: 120, parallelWithPrev: true },
          { edgeId: 'e4', durationMs: 700, dwellMs: 280, burst: ok ? 'ok' : 'fail' },
        ],
        hudPills: [
          ...makeBasePills(p, res).slice(0, 3),
          { label: 'Lectura vieja', value: `${res.consistencyRiskPct}%`, tone: res.consistencyRiskPct > 0 ? 'coral' : 'olive' },
        ],
        diagramNote: ok
          ? 'Read-Your-Writes activo: tras escribir, el usuario lee directo del líder (dato v2 garantizado).'
          : 'Error de consistencia: la réplica tarda 8 s y le muestra al usuario su dirección anterior.',
      }
    },
  },

  // 4. Hot Shard / Clave viral
  {
    id: 'reto-hot-shard',
    number: 4,
    title: '4. Desahoga un Shard Caliente (70% tráfico en 1 clave)',
    category: 'Sharding y Hashing',
    difficulty: 'Intermedio',
    scenario:
      'Un canal viral concentra el 70% de las consultas sobre un solo shard de tu base de datos. Aunque tienes 10 shards con Consistent Hashing, ese único shard arde al 100%.',
    constraint:
      'Activa Caché frente al shard caliente, optimiza protocolo a gRPC y logra CPU BD < 65% con 0% errores.',
    predictionQuestion:
      'Si añades 20 nodos virtuales extra en tu anillo de Consistent Hashing, ¿se divide esa única clave viral entre varios shards?',
    predictionOptions: [
      'Sí, los nodos virtuales parten una misma clave en pedazos iguales.',
      'No: una clave individual siempre cae en un solo shard; necesitas caché o subparticionar la clave.',
      'Solo si cambias de SQL a MongoDB.',
    ],
    correctPredictionIndex: 1,
    predictionExplanation:
      'Clave de examen: Consistent Hashing + nodos virtuales reparten *muchas claves distintas* parejo, pero **no** parten una sola clave caliente. Para eso usas caché de lectura o subparticionado (salting/bucket temporal).',
    tradeoffNote:
      'Trade-off: cachear lecturas del canal viral + subparticionar escrituras alivia el shard, a costa de lecturas agregadas más complejas.',
    newRiskNote:
      'Nuevo riesgo: si subparticionas una clave en 10 buckets, ahora leer el historial completo exige consultar y mezclar los 10 buckets.',
    levers: ['cacheEnabled', 'protocol', 'replicas'],
    initialParams: {
      ...DEFAULT_SIM_PARAMS,
      scenarioKind: 'hotshard',
      qps: 1500,
      replicas: 2,
      cacheEnabled: false,
      cacheTtlSec: 90,
      nodeFailure: false,
      protocol: 'REST',
    },
    solutionHintPatch: { cacheEnabled: true, protocol: 'gRPC', replicas: 3 },
    check: (p, res) => ({
      passed: p.cacheEnabled && p.protocol === 'gRPC' && res.dbCpuPct < 65 && res.errorRatePct === 0,
      feedback: `Caché: ${p.cacheEnabled ? 'ON' : 'OFF'} · Protocolo: ${p.protocol} · CPU Shard Caliente: ${res.dbCpuPct}%`,
    }),
    buildTopology: (p, res) => {
      const ok = p.cacheEnabled && res.dbCpuPct < 65
      return {
        nodes: [
          { id: 'crowd', label: 'Usuarios', sublabel: '70% en #canal-viral', kind: 'client', x: 95, y: 215, tone: 'amber' },
          { id: 'api', label: 'Router Shards', sublabel: p.protocol, kind: 'api', x: 290, y: 215, tone: 'blue', badge: `CPU ${res.apiCpuPct}%` },
          { id: 'cache', label: 'Redis Hot-Key', sublabel: p.cacheEnabled ? 'Absorbe lecturas' : 'Apagado', kind: 'cache', x: 485, y: 110, tone: p.cacheEnabled ? 'olive' : 'neutral', status: p.cacheEnabled ? 'highlighted' : 'dimmed', badge: p.cacheEnabled ? `HIT ${res.cacheHitRatePct}%` : 'OFF' },
          { id: 'shardHot', label: 'Shard #3', sublabel: ok ? 'Estable' : '¡70% tráfico aquí!', kind: 'db', x: 635, y: 215, tone: ok ? 'olive' : 'coral', status: ok ? 'normal' : 'hot', badge: `CPU ${res.dbCpuPct}%` },
          { id: 'shardCold', label: 'Shards #1–#10', sublabel: 'Carga baja 30%', kind: 'db', x: 485, y: 325, tone: 'lavender', status: 'dimmed' },
        ],
        edges: [
          { id: 'e1', from: 'crowd', to: 'api', type: 'request', label: `${p.qps} QPS` },
          { id: 'e2', from: 'api', to: 'cache', type: p.cacheEnabled ? 'response' : 'event', label: p.cacheEnabled ? 'Hit RAM' : 'Sin caché', dashed: !p.cacheEnabled },
          { id: 'e3', from: 'api', to: 'shardHot', type: ok ? 'request' : 'error', label: ok ? 'Solo misses' : 'Hot key 70%' },
          { id: 'e4', from: 'api', to: 'shardCold', type: 'event', label: 'Resto 30%', dashed: true },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 600, dwellMs: 140, burst: p.cacheEnabled ? 'ok' : 'none' },
          { edgeId: 'e3', durationMs: 700, dwellMs: 260, burst: ok ? 'ok' : 'fail' },
        ],
        hudPills: makeBasePills(p, res),
        diagramNote: ok
          ? 'Shard caliente protegido con Redis + gRPC binario.'
          : 'Hot Shard: añadir más nodos virtuales no divide una única clave viral.',
      }
    },
  },

  // 5. Tormenta de Reintentos (HTTP 400 vs 503 / SQLSTATE 40001)
  {
    id: 'reto-reintentos-400',
    number: 5,
    title: '5. Detén una tormenta de reintentos (HTTP 400 vs. 503)',
    category: 'Fiabilidad',
    difficulty: 'Intermedio',
    scenario:
      'El 20% de peticiones trae datos inválidos (HTTP 400), pero un cliente mal programado las reintenta 5 veces seguidas sin parar, multiplicando la carga y tirando tu API.',
    constraint:
      'Activa Política Inteligente (no reintentar 400; backoff+jitter solo en 503/timeout o SQLSTATE 40001) + Caché y logra 0% errores de sobrecarga y CPU API < 65%.',
    predictionQuestion:
      '¿Cuál de estos códigos SÍ debe reintentarse automáticamente con backoff + jitter?',
    predictionOptions: [
      'HTTP 400 (JSON inválido del usuario).',
      'HTTP 503 (servidor ocupado temporal) o SQLSTATE 40001 (conflicto de serialización en PostgreSQL).',
      'HTTP 403 (usuario sin permisos).',
    ],
    correctPredictionIndex: 1,
    predictionExplanation:
      'Exacto: nunca reintentes un HTTP 400 ni un 403 (fallará igual 100 veces). Solo reintenta fallos transitorios (503, timeouts si es idempotente) o un SQLSTATE 40001 en transacciones Serializable.',
    tradeoffNote:
      'Trade-off: dejar de reintentar 4xx falla rápido al cliente, pero salva la capacidad de todo el clúster.',
    newRiskNote:
      'Nuevo riesgo: si haces backoff sin jitter (azar), todos los clientes reintentan al mismo segundo formando olas sincronizadas.',
    levers: ['dlqEnabled', 'cacheEnabled', 'protocol', 'replicas'],
    initialParams: {
      ...DEFAULT_SIM_PARAMS,
      scenarioKind: 'retries',
      qps: 1100,
      replicas: 2,
      cacheEnabled: false,
      cacheTtlSec: 90,
      dlqEnabled: false,
      nodeFailure: false,
      protocol: 'REST',
    },
    solutionHintPatch: { dlqEnabled: true, cacheEnabled: true, protocol: 'gRPC', replicas: 2 },
    check: (p, res) => ({
      passed:
        Boolean(p.dlqEnabled) &&
        res.apiCpuPct < 65 &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 110,
      feedback: `Filtro 4xx + Backoff/Jitter: ${p.dlqEnabled ? 'ON' : 'OFF'} · CPU API: ${res.apiCpuPct}% · Errores: ${res.errorRatePct}%`,
    }),
    buildTopology: (p, res) => {
      const ok = Boolean(p.dlqEnabled)
      return {
        nodes: [
          { id: 'client', label: 'Clientes SDK', sublabel: ok ? 'Falla rápido en 400' : '¡Reintenta 5× todo!', kind: 'client', x: 95, y: 215, tone: ok ? 'amber' : 'coral', status: ok ? 'normal' : 'hot' },
          { id: 'gw', label: 'API Gateway', sublabel: ok ? 'Backoff + Jitter' : 'Sin límite retry', kind: 'lb', x: 310, y: 215, tone: ok ? 'olive' : 'coral', badge: ok ? '400 = STOP' : '×5 TORMENTA' },
          { id: 'api', label: 'API Pagos', sublabel: `${p.replicas} réplicas · ${p.protocol}`, kind: 'api', x: 520, y: 140, tone: res.apiCpuPct >= 75 ? 'coral' : 'blue', badge: `CPU ${res.apiCpuPct}%` },
          { id: 'db', label: 'PostgreSQL', sublabel: 'SQLSTATE 40001 OK', kind: 'db', x: 645, y: 295, tone: res.dbCpuPct >= 80 ? 'coral' : 'lavender', badge: `CPU ${res.dbCpuPct}%` },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'gw', type: ok ? 'request' : 'error', label: ok ? '1 intento válido' : '5× retry en 400' },
          { id: 'e2', from: 'gw', to: 'api', type: ok ? 'response' : 'error', label: ok ? 'Tráfico limpio' : 'Saturación' },
          { id: 'e3', from: 'api', to: 'db', type: res.dbCpuPct >= 80 ? 'error' : 'request', label: `${res.dbQps} QPS` },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 620, dwellMs: 120, burst: ok ? 'none' : 'fail' },
          { edgeId: 'e2', durationMs: 650, dwellMs: 150, burst: ok ? 'ok' : 'fail' },
          { edgeId: 'e3', durationMs: 680, dwellMs: 260, burst: res.dbCpuPct >= 80 ? 'fail' : 'ok' },
        ],
        hudPills: makeBasePills(p, res),
        diagramNote: ok
          ? 'Tormenta frenada: HTTP 400 se devuelve una sola vez; solo errores transitorios usan backoff + jitter.'
          : 'Los reintentos ciegos sobre HTTP 400 multiplican la carga 5× y ahogan la API.',
      }
    },
  },

  // 6. Mensaje envenenado en Cola (DLQ + Orden)
  {
    id: 'reto-dlq-cola',
    number: 6,
    title: '6. Aísla un mensaje dañado con Dead-Letter Queue (DLQ)',
    category: 'Trabajo Asíncrono',
    difficulty: 'Intermedio',
    scenario:
      'Llega un mensaje con un esquema viejo que siempre falla al procesarse. El worker lo reintenta infinitamente y bloquea la cola entera de 1,200 tareas/s.',
    constraint:
      'Activa DLQ (máx. 3 intentos + bandeja de incidencias) y logra 0% errores en el flujo principal y p95 < 110 ms.',
    predictionQuestion:
      'Una vez que los mensajes rotos pasan a la DLQ, ¿qué error típico NUNCA debes cometer?',
    predictionOptions: [
      'Configurar una alarma y revisar por qué fallaron antes de corregir el bug.',
      'Reinyectar toda la DLQ a ciegas sin arreglar la causa ni verificar si rompe el orden de un pedido.',
      'Garantizar idempotencia en el consumidor antes de reprocesar.',
    ],
    correctPredictionIndex: 1,
    predictionExplanation:
      'Exacto: reinyectar una DLQ sin corregir el bug vuelve a tumbar la cola, y además puede aplicar un evento viejo *después* de uno más reciente si no validas versión/orden.',
    tradeoffNote:
      'Trade-off: sacar el mensaje roto destraba el 99.9% de pedidos sanos, pero requiere un proceso operativo (alarma + revisión) para ese mensaje.',
    newRiskNote:
      'Nuevo riesgo: si nadie monitorea la DLQ, los incidentes se acumulan en silencio durante semanas.',
    levers: ['dlqEnabled', 'replicas', 'cacheEnabled'],
    initialParams: {
      ...DEFAULT_SIM_PARAMS,
      scenarioKind: 'dlq',
      qps: 1200,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 90,
      dlqEnabled: false,
      nodeFailure: false,
      protocol: 'REST',
    },
    solutionHintPatch: { dlqEnabled: true, replicas: 3, cacheEnabled: true },
    check: (p, res) => ({
      passed: Boolean(p.dlqEnabled) && res.errorRatePct === 0 && res.p95LatencyMs < 110,
      feedback: `DLQ: ${p.dlqEnabled ? 'Activa (máx 3 intentos)' : 'OFF (bucle infinito)'} · Errores: ${res.errorRatePct}% · p95: ${res.p95LatencyMs} ms`,
    }),
    buildTopology: (p, res) => {
      const ok = Boolean(p.dlqEnabled)
      return {
        nodes: [
          { id: 'api', label: 'API Pedidos', sublabel: 'Responde 202', kind: 'api', x: 95, y: 215, tone: 'blue' },
          { id: 'queue', label: 'Cola Principal', sublabel: ok ? 'Flujo libre' : '¡Atascada!', kind: 'queue', x: 295, y: 215, tone: ok ? 'olive' : 'coral', status: ok ? 'normal' : 'hot' },
          { id: 'worker', label: 'Workers', sublabel: `${p.replicas} consumidores`, kind: 'service', x: 495, y: 145, tone: ok ? 'blue' : 'coral', badge: `CPU ${res.apiCpuPct}%` },
          { id: 'dlq', label: 'Dead-Letter Queue', sublabel: ok ? 'Aísla tras 3 fallos' : 'No configurada', kind: 'queue', x: 645, y: 295, tone: ok ? 'amber' : 'neutral', status: ok ? 'highlighted' : 'dimmed', badge: ok ? 'DLQ + Alerta' : 'OFF' },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'queue', type: 'event', label: 'Publica evento' },
          { id: 'e2', from: 'queue', to: 'worker', type: ok ? 'response' : 'error', label: ok ? 'Procesa OK' : 'Bucle infinito' },
          { id: 'e3', from: 'worker', to: 'dlq', type: ok ? 'event' : 'error', label: ok ? 'Tras 3 fallos → DLQ' : 'Sin salida', dashed: !ok },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 600, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 650, dwellMs: 160, burst: ok ? 'ok' : 'fail' },
          { edgeId: 'e3', durationMs: 700, dwellMs: 260, burst: ok ? 'ok' : 'fail' },
        ],
        hudPills: makeBasePills(p, res),
        diagramNote: ok
          ? 'DLQ activa: el mensaje con esquema roto se aparta tras 3 intentos y el resto fluye sin bloqueo.'
          : 'Sin DLQ: un único mensaje dañado bloquea a los workers en reintentos infinitos.',
      }
    },
  },

  // 7. Load Shedding bajo sobrecarga extrema (Proteger Pagos vs Recomendaciones)
  {
    id: 'reto-load-shedding',
    number: 7,
    title: '7. Protege el Checkout bajo pico extremo (Load Shedding)',
    category: 'Fiabilidad y Sobrecarga',
    difficulty: 'Intermedio',
    scenario:
      'Llega un pico brutal de 2,400 req/s (tráfico de ofertas). Tus servidores solo aguantan una fracción: si intentas atender analíticas y recomendaciones igual que Pagos, se cae TODO.',
    constraint:
      'Activa Load Shedding (rechazo temprano de tráfico no crítico) + Caché y logra 0% errores críticos con p95 < 115 ms.',
    predictionQuestion:
      'Cuando llegan el doble de peticiones de las que caben en tu sistema, ¿qué suele EMPEORAR la caída?',
    predictionOptions: [
      'Rechazar temprano analíticas/recomendaciones para reservar capacidad al checkout.',
      'Poner una cola ilimitada y subir todos los timeouts a 60 segundos.',
      'Servir una versión degradada o caché ligeramente vieja en páginas secundarias.',
    ],
    correctPredictionIndex: 1,
    predictionExplanation:
      'Exacto: colas sin límite y timeouts enormes acumulan memoria y hacen trabajar al servidor en peticiones cuyos usuarios ya cerraron la pestaña.',
    tradeoffNote:
      'Trade-off: algunos usuarios ven "Recomendaciones no disponibles" temporalmente, pero el 100% de los pagos se completan sin caerse.',
    newRiskNote:
      'Nuevo riesgo: priorizar mal las rutas y rechazar por error webhooks de pago o login.',
    levers: ['loadShedding', 'cacheEnabled', 'replicas', 'protocol'],
    initialParams: {
      ...DEFAULT_SIM_PARAMS,
      scenarioKind: 'shedding',
      qps: 2400,
      replicas: 3,
      cacheEnabled: false,
      cacheTtlSec: 120,
      loadShedding: false,
      nodeFailure: false,
      protocol: 'REST',
    },
    solutionHintPatch: { loadShedding: true, cacheEnabled: true, replicas: 4, protocol: 'gRPC' },
    check: (p, res) => ({
      passed:
        Boolean(p.loadShedding) &&
        p.cacheEnabled &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 115,
      feedback: `Load Shedding: ${p.loadShedding ? 'ON (Pagos protegidos)' : 'OFF'} · p95: ${res.p95LatencyMs} ms · Errores críticos: ${res.errorRatePct}%`,
    }),
    buildTopology: (p, res) => {
      const ok = Boolean(p.loadShedding) && res.errorRatePct === 0
      return {
        nodes: [
          { id: 'crowd', label: 'Pico 2,400 QPS', sublabel: 'Pagos + Analítica', kind: 'client', x: 95, y: 215, tone: 'amber' },
          { id: 'gw', label: 'Gateway Prioridad', sublabel: ok ? 'Rechaza baja prio' : 'Deja pasar todo', kind: 'lb', x: 300, y: 215, tone: ok ? 'olive' : 'coral', badge: ok ? 'SHEDDING ON' : 'SATURADO' },
          { id: 'checkout', label: 'API Checkout', sublabel: `${p.replicas} réplicas · Crítico`, kind: 'api', x: 520, y: 120, tone: ok ? 'olive' : 'coral', status: ok ? 'highlighted' : 'hot', badge: `CPU ${res.apiCpuPct}%` },
          { id: 'recs', label: 'Recomendaciones', sublabel: ok ? 'Degradado (503 rápido)' : 'Robando CPU', kind: 'service', x: 520, y: 310, tone: ok ? 'neutral' : 'coral', status: ok ? 'dimmed' : 'hot' },
          { id: 'db', label: 'BD Pagos', sublabel: p.cacheEnabled ? '+ Redis' : 'Sin caché', kind: 'db', x: 675, y: 120, tone: res.dbCpuPct >= 80 ? 'coral' : 'lavender', badge: `CPU ${res.dbCpuPct}%` },
        ],
        edges: [
          { id: 'e1', from: 'crowd', to: 'gw', type: 'request', label: 'Pico masivo' },
          { id: 'e2', from: 'gw', to: 'checkout', type: ok ? 'response' : 'error', label: ok ? 'Prio 1: Pagos OK' : 'Colapsado' },
          { id: 'e3', from: 'gw', to: 'recs', type: ok ? 'event' : 'error', label: ok ? 'Descartado rápido' : 'Compite por CPU', dashed: ok },
          { id: 'e4', from: 'checkout', to: 'db', type: res.dbCpuPct >= 80 ? 'error' : 'response', label: `${res.dbQps} QPS` },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 600, dwellMs: 110 },
          { edgeId: 'e2', durationMs: 650, dwellMs: 140, burst: ok ? 'ok' : 'fail' },
          { edgeId: 'e3', durationMs: 550, dwellMs: 100, parallelWithPrev: true },
          { edgeId: 'e4', durationMs: 650, dwellMs: 250, burst: res.dbCpuPct >= 80 ? 'fail' : 'ok' },
        ],
        hudPills: makeBasePills(p, res),
        diagramNote: ok
          ? 'Degradación elegante: se descartan recomendaciones para mantener el 100% de pagos sanos.'
          : 'Sin Load Shedding: las consultas secundarias compiten con Pagos y tumban toda la tienda.',
      }
    },
  },

  // 8. Bloqueos en UPDATE masivo (Índice compuesto + MVCC)
  {
    id: 'reto-indice-bloqueos',
    number: 8,
    title: '8. Elimina esperas de bloqueo con Índice Compuesto',
    category: 'Bases de Datos y Concurrencia',
    difficulty: 'Intermedio',
    scenario:
      'Tu consulta UPDATE ... WHERE tenant_id=? AND status=? recorre millones de filas sin índice: las transacciones tardan muchísimo, mantienen bloqueos abiertos y disparan el p95.',
    constraint:
      'Activa Índice Compuesto (tenant_id, status) + Transacción corta y logra CPU BD < 55%, 0% errores y p95 < 110 ms.',
    predictionQuestion:
      'En PostgreSQL (que usa MVCC), ¿un SELECT secuencial bloquea todas las escrituras de la tabla?',
    predictionOptions: [
      'Sí, cualquier SELECT bloquea toda la tabla completa.',
      'No: gracias a MVCC las lecturas no bloquean escrituras, pero un UPDATE sin índice tarda más sosteniendo bloqueos de fila.',
      'Solo los índices B-Tree bloquean tablas.',
    ],
    correctPredictionIndex: 1,
    predictionExplanation:
      'Matiz de experto (PostgreSQL 18): MVCC permite leer versiones consistentes sin bloquear escrituras, pero un UPDATE lento sin índice sostiene locks durante mucho más tiempo y provoca colas.',
    tradeoffNote:
      'Trade-off: cada índice acelera filtros y acorta bloqueos, pero ocupa disco y hace cada INSERT/UPDATE un poco más costoso.',
    newRiskNote:
      'Nuevo riesgo: crear el índice sin `CREATE INDEX CONCURRENTLY` en producción sí bloquearía escrituras mientras se construye.',
    levers: ['indexOptimized', 'cacheEnabled', 'replicas'],
    initialParams: {
      ...DEFAULT_SIM_PARAMS,
      scenarioKind: 'locks',
      qps: 950,
      replicas: 2,
      cacheEnabled: false,
      cacheTtlSec: 60,
      indexOptimized: false,
      nodeFailure: false,
      protocol: 'REST',
    },
    solutionHintPatch: { indexOptimized: true, cacheEnabled: true, replicas: 2 },
    check: (p, res) => ({
      passed:
        Boolean(p.indexOptimized) &&
        res.dbCpuPct < 55 &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 110,
      feedback: `Índice (tenant_id, status): ${p.indexOptimized ? 'ACTIVO (3 saltos)' : 'SIN ÍNDICE (Full Scan)'} · CPU BD: ${res.dbCpuPct}% · p95: ${res.p95LatencyMs} ms`,
    }),
    buildTopology: (p, res) => {
      const ok = Boolean(p.indexOptimized)
      return {
        nodes: [
          { id: 'api', label: 'API Pedidos', sublabel: 'UPDATE transacción', kind: 'api', x: 115, y: 215, tone: 'blue', badge: `CPU ${res.apiCpuPct}%` },
          {
            id: 'idx',
            label: 'Índice B-Tree',
            sublabel: ok ? '(tenant_id, status)' : 'Desactivado',
            kind: 'cache',
            x: 360,
            y: 120,
            tone: ok ? 'olive' : 'neutral',
            status: ok ? 'highlighted' : 'dimmed',
            badge: ok ? '3 saltos' : 'OFF',
          },
          {
            id: 'pages',
            label: 'Páginas 8 KB',
            sublabel: ok ? 'Lock corto en 1 fila' : '¡Escaneo + Locks largos!',
            kind: 'pages',
            x: 565,
            y: 255,
            tone: ok ? 'lavender' : 'coral',
            status: ok ? 'normal' : 'hot',
            badge: `CPU BD ${res.dbCpuPct}%`,
          },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'idx', type: ok ? 'response' : 'event', label: ok ? 'EXPLAIN: Index Scan' : 'Sin índice', dashed: !ok },
          { id: 'e2', from: 'idx', to: 'pages', type: ok ? 'response' : 'event', label: ok ? 'Puntero directo' : 'Omitido', dashed: !ok },
          { id: 'e3', from: 'api', to: 'pages', type: ok ? 'event' : 'error', label: ok ? 'Solo si >30% tabla' : 'Seq Scan 1M filas', dashed: ok },
        ],
        sequence: ok
          ? [
              { edgeId: 'e1', durationMs: 650, dwellMs: 140, burst: 'ok' },
              { edgeId: 'e2', durationMs: 650, dwellMs: 280, burst: 'ok' },
            ]
          : [{ edgeId: 'e3', durationMs: 950, dwellMs: 320, burst: 'fail' }],
        hudPills: makeBasePills(p, res),
        diagramNote: ok
          ? 'Índice compuesto activo: pocos saltos B-Tree y bloqueos de fila ultracortos.'
          : 'Sin índice: el UPDATE escanea millones de filas y retiene bloqueos demasiado tiempo.',
      }
    },
  },

  // 9. Caída tras COMMIT (Transactional Outbox)
  {
    id: 'reto-transactional-outbox',
    number: 9,
    title: '9. Cero eventos perdidos al caer tras COMMIT (Outbox)',
    category: 'Consistencia y Eventos',
    difficulty: 'Intermedio',
    scenario:
      'El servicio guarda el pedido en PostgreSQL (COMMIT OK), pero el proceso muere 2 ms después antes de publicar el evento en la cola. ¡El cliente pagó pero nunca salió su envío!',
    constraint:
      'Mantén la caída activa, activa Transactional Outbox y logra 0% eventos perdidos y 0% errores.',
    predictionQuestion:
      '¿Un bloque try/catch con dos escrituras separadas (1º PostgreSQL, 2º Kafka/RabbitMQ) garantiza que nunca se pierdan eventos?',
    predictionOptions: [
      'Sí, try/catch hace atómicas ambas bases de datos.',
      'No: si el proceso muere entre el COMMIT y el publish, la escritura dual pierde el evento. Necesitas Outbox.',
      'Solo si usas async/await.',
    ],
    correctPredictionIndex: 1,
    predictionExplanation:
      'Exacto: el patrón Transactional Outbox guarda el pedido Y la fila del evento en la **misma transacción SQL**, y un publicador aparte la envía a la cola con consumidores idempotentes.',
    tradeoffNote:
      'Trade-off: el publicador Outbox puede entregar un evento dos veces si se reinicia, así que el consumidor SIEMPRE debe ser idempotente.',
    newRiskNote:
      'Nuevo riesgo: si la tabla `outbox` crece sin limpieza/archivado, ralentiza la base de datos.',
    levers: ['outboxEnabled', 'nodeFailure', 'replicas', 'cacheEnabled'],
    initialParams: {
      ...DEFAULT_SIM_PARAMS,
      scenarioKind: 'outbox',
      qps: 850,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 60,
      outboxEnabled: false,
      nodeFailure: true,
      protocol: 'REST',
    },
    solutionHintPatch: { outboxEnabled: true, nodeFailure: true, replicas: 3, cacheEnabled: true },
    check: (p, res) => ({
      passed:
        p.nodeFailure &&
        Boolean(p.outboxEnabled) &&
        res.consistencyRiskPct === 0 &&
        res.errorRatePct === 0,
      feedback: `Outbox: ${p.outboxEnabled ? 'ON (misma TX)' : 'OFF (escritura dual)'} · Eventos perdidos: ${res.consistencyRiskPct}% · Errores: ${res.errorRatePct}%`,
    }),
    buildTopology: (p, res) => {
      const ok = Boolean(p.outboxEnabled)
      return {
        nodes: [
          { id: 'api', label: 'API Pedidos', sublabel: p.nodeFailure ? 'Cae tras COMMIT' : 'Normal', kind: 'api', x: 95, y: 215, tone: ok ? 'blue' : 'coral', status: ok ? 'normal' : 'hot' },
          { id: 'db', label: 'PostgreSQL', sublabel: ok ? 'Pedido + Outbox (1 TX)' : 'Solo Pedido', kind: 'db', x: 355, y: 95, tone: 'olive', status: ok ? 'highlighted' : 'normal', badge: ok ? '1 TX ATÓMICA' : 'DUAL WRITE' },
          { id: 'relay', label: 'Publicador CDC', sublabel: ok ? 'Lee tabla outbox' : 'Inactivo', kind: 'service', x: 355, y: 340, tone: ok ? 'blue' : 'neutral', status: ok ? 'normal' : 'dimmed' },
          { id: 'queue', label: 'Cola Envíos', sublabel: ok ? '0% perdidos + Idemp.' : '¡Eventos perdidos!', kind: 'queue', x: 635, y: 215, tone: ok ? 'olive' : 'coral', status: ok ? 'highlighted' : 'hot', badge: `Pérdida ${res.consistencyRiskPct}%` },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'db', type: 'request', label: ok ? 'TX: Pedido+Outbox' : 'COMMIT Pedido' },
          { id: 'e2', from: 'api', to: 'queue', type: 'error', label: 'Muere al enviar', dashed: ok },
          { id: 'e3', from: 'db', to: 'relay', type: 'event', label: ok ? 'CDC / Polling' : 'OFF', dashed: !ok },
          { id: 'e4', from: 'relay', to: 'queue', type: ok ? 'response' : 'event', label: ok ? 'Entrega segura' : 'Sin relay', dashed: !ok },
        ],
        sequence: ok
          ? [
              { edgeId: 'e1', durationMs: 650, dwellMs: 140, burst: 'ok' },
              { edgeId: 'e3', durationMs: 620, dwellMs: 120 },
              { edgeId: 'e4', durationMs: 650, dwellMs: 280, burst: 'ok' },
            ]
          : [
              { edgeId: 'e1', durationMs: 650, dwellMs: 140, burst: 'ok' },
              { edgeId: 'e2', durationMs: 700, dwellMs: 280, burst: 'fail' },
            ],
        hudPills: [
          ...makeBasePills(p, res).slice(0, 3),
          { label: 'Eventos perdidos', value: `${res.consistencyRiskPct}%`, tone: res.consistencyRiskPct > 0 ? 'coral' : 'olive' },
        ],
        diagramNote: ok
          ? 'Transactional Outbox activo: aunque el proceso muera, el evento queda en la misma TX y se publica al recuperarse.'
          : 'Escritura dual rota: la caída tras COMMIT deja pedidos cobrados sin evento de envío.',
      }
    },
  },

  // 10. 200 subidas/s de 50 MB (URL Prefirmada + Object Storage)
  {
    id: 'reto-presigned-uploads',
    number: 10,
    title: '10. Descarga tu API de subidas de 50 MB (URL Prefirmada)',
    category: 'Object Storage y Media',
    difficulty: 'Intermedio',
    scenario:
      'Los usuarios suben videos y PDFs de 50 MB pasando TODOS los bytes por tu servidor API. La red y la CPU de la API colapsan y la factura de transferencia se dispara.',
    constraint:
      'Activa URL Prefirmada (subida directa a Object Storage S3/R2) y logra CPU API < 50%, p95 < 110 ms y costo FinOps < $450/mes.',
    predictionQuestion:
      'Si un usuario filtra una URL prefirmada con vigencia de 10 minutos, ¿deja de funcionar automáticamente tras el primer uso?',
    predictionOptions: [
      'Sí, siempre es de un solo uso automático.',
      'No: una URL prefirmada puede reutilizarse hasta caducar; usa vigencia breve, permisos mínimos y nunca la loguees completa.',
      'Solo funciona desde el mismo Wi-Fi.',
    ],
    correctPredictionIndex: 1,
    predictionExplanation:
      'Dato clave oficial de AWS S3: las URLs prefirmadas NO son de un solo uso automático. Usa caducidad corta, valida tamaño/tipo real tras subir y jamás las escribas en logs.',
    tradeoffNote:
      'Trade-off: liberas el 99% del ancho de banda de tu API, a cambio de añadir una etapa asíncrona de verificación de tipo/tamaño/checksum del archivo subido.',
    newRiskNote:
      'Nuevo riesgo: sin política de limpieza (lifecycle), las subidas incompletas multiparte acumulan costo oculto de almacenamiento.',
    levers: ['presignedUploads', 'cacheEnabled', 'replicas'],
    initialParams: {
      ...DEFAULT_SIM_PARAMS,
      scenarioKind: 'uploads',
      qps: 700,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 120,
      presignedUploads: false,
      nodeFailure: false,
      protocol: 'REST',
    },
    solutionHintPatch: { presignedUploads: true, cacheEnabled: true, replicas: 2 },
    check: (p, res) => ({
      passed:
        Boolean(p.presignedUploads) &&
        res.apiCpuPct < 50 &&
        res.p95LatencyMs < 110 &&
        res.monthlyCostUsd < 450,
      feedback: `URL Prefirmada: ${p.presignedUploads ? 'ON (Directo a S3/R2)' : 'OFF (Bytes por API)'} · CPU API: ${res.apiCpuPct}% · FinOps: $${res.monthlyCostUsd}/m`,
    }),
    buildTopology: (p, res) => {
      const ok = Boolean(p.presignedUploads)
      return {
        nodes: [
          { id: 'client', label: 'Cliente', sublabel: 'Video 50 MB', kind: 'client', x: 95, y: 215, tone: 'amber' },
          { id: 'api', label: 'Servidor API', sublabel: ok ? 'Solo emite llave' : '¡Sube 50 MB aquí!', kind: 'api', x: 355, y: 80, tone: ok ? 'olive' : 'coral', status: ok ? 'normal' : 'hot', badge: `CPU ${res.apiCpuPct}%` },
          { id: 'storage', label: 'Object Storage', sublabel: 'S3 / R2 + CDN', kind: 'cdn', x: 625, y: 215, tone: 'blue', status: ok ? 'highlighted' : 'normal', badge: ok ? 'Directo OK' : 'Proxy lento' },
          { id: 'db', label: 'PostgreSQL', sublabel: 'Solo metadatos', kind: 'db', x: 355, y: 350, tone: 'lavender', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: ok ? 'request' : 'error', label: ok ? '1. Pide URL firmada' : 'POST 50 MB por API' },
          { id: 'e2', from: 'api', to: 'storage', type: ok ? 'event' : 'error', label: ok ? 'Webhook verificación' : 'Reenvía 50 MB', dashed: ok },
          { id: 'e3', from: 'client', to: 'storage', type: ok ? 'response' : 'event', label: ok ? '2. PUT directo S3' : 'Sin URL firmada', dashed: !ok },
          { id: 'e4', from: 'api', to: 'db', type: 'event', label: 'Guarda clave/ACL', dashed: true },
        ],
        sequence: ok
          ? [
              { edgeId: 'e1', durationMs: 550, dwellMs: 110, burst: 'ok' },
              { edgeId: 'e3', durationMs: 750, dwellMs: 180, burst: 'ok' },
              { edgeId: 'e4', durationMs: 580, dwellMs: 220, burst: 'ok', parallelWithPrev: true },
            ]
          : [
              { edgeId: 'e1', durationMs: 850, dwellMs: 140, burst: 'fail' },
              { edgeId: 'e2', durationMs: 900, dwellMs: 260, burst: 'fail' },
            ],
        hudPills: makeBasePills(p, res),
        diagramNote: ok
          ? 'Arquitectura limpia: la API solo autoriza la llave temporal y el cliente sube 50 MB directo a S3/R2.'
          : 'Cuello de botella grave: pasar archivos grandes por la API satura CPU, RAM y multiplica la factura de red.',
      }
    },
  },

  // 11. Móviles 4G/Wi-Fi + Chat tiempo real (WebSocket + Cursores)
  {
    id: 'reto-chat-movil',
    number: 11,
    title: '11. Chat móvil en tiempo real con p95 < 55 ms',
    category: 'Red Moderna y Tiempo Real',
    difficulty: 'Intermedio',
    scenario:
      '10,000 clientes móviles en 4G/Wi-Fi hacen polling REST cada segundo para su chat. Los mensajes se retrasan y las réplicas desperdician CPU abriendo y cerrando peticiones.',
    constraint:
      'Cambia al protocolo correcto (WebSocket), mantén Caché de presencia activa y logra p95 < 55 ms con 0% errores.',
    predictionQuestion:
      'Al usar WebSockets en un chat real, ¿qué problema NUEVO debes resolver que HTTP/3 o WebSocket NO arreglan solos?',
    predictionOptions: [
      'Nada, WebSocket guarda el historial en disco automáticamente.',
      'Reconexión al cambiar de Wi-Fi a 4G, deduplicación por client_message_id y límites de buffer para clientes lentos.',
      'WebSocket impide usar HTTPS/TLS.',
    ],
    correctPredictionIndex: 1,
    predictionExplanation:
      'Correcto: un canal abierto no te regala persistencia ni orden. Debes usar cursores para reanudar tras desconexión, ACK tras guardar en BD y expulsar buffers lentos.',
    tradeoffNote:
      'Trade-off: latencia ultrabaja (< 55 ms) en ambos sentidos, a cambio de administrar conexiones persistentes con estado en las pasarelas.',
    newRiskNote:
      'Nuevo riesgo: un cliente con red muy lenta que no drena mensajes puede disparar la RAM de la pasarela si no acotas su buffer.',
    levers: ['protocol', 'cacheEnabled', 'replicas'],
    initialParams: {
      ...DEFAULT_SIM_PARAMS,
      scenarioKind: 'mobile',
      qps: 1150,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'REST',
    },
    solutionHintPatch: { protocol: 'WebSocket', cacheEnabled: true, replicas: 3 },
    check: (p, res) => ({
      passed: p.protocol === 'WebSocket' && res.p95LatencyMs < 55 && res.errorRatePct === 0,
      feedback: `Protocolo: ${p.protocol} · p95: ${res.p95LatencyMs} ms (meta < 55 ms) · CPU API: ${res.apiCpuPct}%`,
    }),
    buildTopology: (p, res) => {
      const ok = p.protocol === 'WebSocket' && res.p95LatencyMs < 55
      return {
        nodes: [
          { id: 'mobile', label: 'App Móvil', sublabel: '4G ↔ Wi-Fi', kind: 'client', x: 95, y: 215, tone: 'amber' },
          { id: 'ws', label: ok ? 'Gateway WebSocket' : 'API Polling REST', sublabel: ok ? 'Full-duplex + cursor' : 'Polling cada 1s', kind: 'ws', x: 325, y: 215, tone: ok ? 'olive' : 'coral', status: ok ? 'highlighted' : 'hot', badge: `p95 ${res.p95LatencyMs} ms` },
          { id: 'redis', label: 'Redis Presencia', sublabel: 'TTL + Pub/Sub', kind: 'cache', x: 565, y: 120, tone: p.cacheEnabled ? 'olive' : 'neutral', badge: p.cacheEnabled ? `HIT ${res.cacheHitRatePct}%` : 'OFF' },
          { id: 'db', label: 'Historial Chat', sublabel: 'Partición por canal', kind: 'db', x: 565, y: 300, tone: 'lavender', badge: `CPU ${res.dbCpuPct}%` },
        ],
        edges: [
          { id: 'e1', from: 'mobile', to: 'ws', type: ok ? 'request' : 'error', label: ok ? 'Frame WS' : 'GET polling' },
          { id: 'e2', from: 'ws', to: 'mobile', type: ok ? 'response' : 'event', label: ok ? 'Push < 55 ms' : 'Espera turno' },
          { id: 'e3', from: 'ws', to: 'redis', type: 'event', label: 'Fanout canal', dashed: !p.cacheEnabled },
          { id: 'e4', from: 'ws', to: 'db', type: 'request', label: 'ACK guardado' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 560, dwellMs: 100 },
          { edgeId: 'e4', durationMs: 580, dwellMs: 120, burst: 'ok' },
          { edgeId: 'e3', durationMs: 540, dwellMs: 100, parallelWithPrev: true },
          { edgeId: 'e2', durationMs: 560, dwellMs: 260, burst: ok ? 'ok' : 'fail' },
        ],
        hudPills: makeBasePills(p, res),
        diagramNote: ok
          ? 'Canal WebSocket activo: mensajes empujados al instante con cursores de reconexión y presencia en Redis.'
          : 'Con REST polling desperdicias CPU y las respuestas se sienten lentas en móvil.',
      }
    },
  },

  // 12. Asistente RAG en Producción (Cuota de Tokens + Aislamiento Tenant + FinOps)
  {
    id: 'reto-rag-finops',
    number: 12,
    title: '12. Controla costo y seguridad de un Asistente RAG',
    category: 'Diseño de sistemas con IA y FinOps',
    difficulty: 'Avanzado',
    scenario:
      'Tu asistente RAG corporativo recibe prompts de hasta 20,000 tokens sin límite de gasto y además comparte la caché semántica entre empresas distintas (¡riesgo de fuga de documentos privados!).',
    constraint:
      'Activa Cuota de Tokens + Caché aislada por tenant/permisos, usa gRPC interno y baja FinOps < $700/mes con 0% riesgo de fuga y p95 < 160 ms.',
    predictionQuestion:
      'En un RAG multi-empresa, ¿por qué limitar solo QPS y usar una caché semántica global es un fallo crítico?',
    predictionOptions: [
      'Porque 1 sola pregunta de 20k tokens cuesta 100× más que una corta, y la caché compartida puede filtrar datos privados a otro cliente.',
      'Porque los LLMs no soportan HTTPS.',
      'Porque las bases vectoriales no necesitan filtros.',
    ],
    correctPredictionIndex: 0,
    predictionExplanation:
      'Regla de oro en AI System Design: controla **tokens + concurrencia** (no solo QPS), filtra permisos ACL *antes* de recuperar documentos y aísla siempre la clave de caché por organización, permisos y versión del corpus.',
    tradeoffNote:
      'Trade-off: aislar caché por tenant reduce ligeramente los aciertos globales, pero garantiza 0% contaminación entre clientes y gasto predecible.',
    newRiskNote:
      'Nuevo riesgo: un prompt malicioso dentro de un documento recuperado (prompt injection) sigue requiriendo guardrails y herramientas con mínimos privilegios.',
    levers: ['tokenBudgetEnabled', 'cacheEnabled', 'protocol', 'replicas'],
    initialParams: {
      ...DEFAULT_SIM_PARAMS,
      scenarioKind: 'rag',
      qps: 900,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 120,
      tokenBudgetEnabled: false,
      nodeFailure: false,
      protocol: 'REST',
    },
    solutionHintPatch: { tokenBudgetEnabled: true, cacheEnabled: true, protocol: 'gRPC', replicas: 3 },
    check: (p, res) => ({
      passed:
        Boolean(p.tokenBudgetEnabled) &&
        p.cacheEnabled &&
        p.protocol === 'gRPC' &&
        res.consistencyRiskPct === 0 &&
        res.monthlyCostUsd < 700 &&
        res.p95LatencyMs < 160,
      feedback: `Cuota Tokens + ACL: ${p.tokenBudgetEnabled ? 'ON (Aislado)' : 'OFF (Fuga + Sin tope)'} · Riesgo fuga: ${res.consistencyRiskPct}% · FinOps: $${res.monthlyCostUsd}/m`,
    }),
    buildTopology: (p, res) => {
      const ok = Boolean(p.tokenBudgetEnabled) && res.consistencyRiskPct === 0
      return {
        nodes: [
          { id: 'client', label: 'Empresas A/B', sublabel: 'SSE streaming', kind: 'client', x: 90, y: 215, tone: 'amber' },
          { id: 'gw', label: 'Cuota Tokens', sublabel: ok ? 'Budget + ACL OK' : '¡Solo QPS, sin tope!', kind: 'lb', x: 265, y: 215, tone: ok ? 'olive' : 'coral', status: ok ? 'highlighted' : 'hot', badge: ok ? `$${res.monthlyCostUsd}/m` : `$${res.monthlyCostUsd}/m` },
          { id: 'cache', label: 'Caché + ACL', sublabel: ok ? 'Aislada por tenant' : '¡Fuga entre clientes!', kind: 'cache', x: 495, y: 105, tone: ok ? 'olive' : 'coral', status: ok ? 'normal' : 'hot', badge: ok ? 'Fuga 0%' : `Fuga ${res.consistencyRiskPct}%` },
          { id: 'rag', label: 'Orquestador RAG', sublabel: `Híbrido + ${p.protocol}`, kind: 'api', x: 495, y: 335, tone: 'blue', badge: `CPU ${res.apiCpuPct}%` },
          { id: 'llm', label: 'Cola LLM + Index', sublabel: ok ? 'Guardrails + Eval' : 'Prompts 20k libres', kind: 'service', x: 705, y: 215, tone: ok ? 'lavender' : 'coral', status: ok ? 'highlighted' : 'hot' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'gw', type: 'request', label: 'Pregunta + JWT' },
          { id: 'e2', from: 'gw', to: 'cache', type: ok ? 'response' : 'error', label: ok ? 'Key = tenant+ver' : 'Caché global insegura' },
          { id: 'e3', from: 'gw', to: 'rag', type: 'request', label: ok ? 'Filtro ACL 1.º' : 'Sin cuota tokens' },
          { id: 'e4', from: 'rag', to: 'llm', type: ok ? 'response' : 'error', label: ok ? 'Contexto acotado' : 'Gasto explosivo' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 560, dwellMs: 110 },
          { edgeId: 'e2', durationMs: 560, dwellMs: 120, burst: ok ? 'ok' : 'fail' },
          { edgeId: 'e3', durationMs: 600, dwellMs: 120, parallelWithPrev: true },
          { edgeId: 'e4', durationMs: 680, dwellMs: 260, burst: ok ? 'ok' : 'fail' },
        ],
        hudPills: [
          ...makeBasePills(p, res).slice(0, 2),
          { label: 'Riesgo Fuga', value: `${res.consistencyRiskPct}%`, tone: res.consistencyRiskPct > 0 ? 'coral' : 'olive' },
          { label: 'FinOps (sup.)', value: `$${res.monthlyCostUsd}/m`, tone: res.monthlyCostUsd < 700 ? 'olive' : 'coral' },
        ],
        diagramNote: ok
          ? 'RAG seguro y sostenible: permisos filtrados antes del LLM, caché aislada por empresa y presupuesto de tokens.'
          : 'Riesgo crítico: prompts sin tope explotan la factura y la caché compartida filtra documentos privados.',
      }
    },
  },
]

const BASE_AUDIT_CASES: AiAuditCase[] = [
  {
    id: 'audit-asiento-carrera',
    number: 1,
    title: '1. Compra de entradas: 2 compradores, 1 asiento',
    difficulty: 'Principiante',
    context: 'Un modelo IA generó este endpoint para reservar el último asiento de un concierto:',
    aiCode: `async function reserveSeat(eventId, seatId, userId) {
  const seat = await db.query(
    'SELECT state FROM seats WHERE event_id=$1 AND seat_id=$2', [eventId, seatId]
  );
  if (seat.state !== 'AVAILABLE') throw new Error('Ocupado');
  // ⚠️ Pausa de red o llamada al proveedor de pagos aquí...
  await db.query(
    'UPDATE seats SET state=$1, owner_id=$2 WHERE event_id=$3 AND seat_id=$4',
    ['SOLD', userId, eventId, seatId]
  );
  return { ok: true };
}`,
    question: '¿Qué invariante rompe este código cuando 2 compradores pulsan "Comprar" al mismo milisegundo?',
    options: [
      'No tiene ningún fallo porque el `if` verifica `AVAILABLE` antes del `UPDATE`.',
      'Condición de carrera (TOCTOU): ambos leen `AVAILABLE` a la vez y ambos ejecutan `UPDATE`, vendiendo el mismo asiento dos veces.',
      'Solo falla si falta un índice en `owner_id`.',
    ],
    correctIndex: 1,
    whyItFails:
      'Separar "leer libre" y "escribir vendido" sin atomicidad ni lock permite que dos peticiones pasen el `if` al mismo tiempo. Además, nunca se espera un pago externo con una transacción abierta.',
    correctFix:
      'Usar una operación condicional atómica `UPDATE seats SET state=\'HELD\', hold_id=$h WHERE event_id=$1 AND seat_id=$2 AND state=\'AVAILABLE\' RETURNING *` (o `SELECT ... FOR UPDATE` en transacción corta) y conciliar el pago con idempotencia.',
    verificationProof:
      'Prueba adversaria: lanzar 100 peticiones concurrentes contra el mismo `(event_id, seat_id)` y verificar con `assert` que exactamente 1 obtiene `HELD` y 99 reciben `409 Conflict`.',
  },
  {
    id: 'audit-dual-write',
    number: 2,
    title: '2. Pedido guardado pero correo/envío perdido',
    difficulty: 'Intermedio',
    context: 'La IA propuso publicar en la cola justo después del `COMMIT` de PostgreSQL:',
    aiCode: `async function createOrder(order) {
  await db.query('BEGIN');
  await db.query('INSERT INTO orders(...) VALUES (...)', [order]);
  await db.query('COMMIT');
  // ⚡ Si el servidor se reinicia justo aquí, el evento desaparece
  await messageQueue.publish('order.created', { orderId: order.id });
}`,
    question: '¿Cuál es el fallo de fiabilidad oculto en esta implementación?',
    options: [
      'Escritura dual no atómica: si el proceso cae tras el `COMMIT`, el pedido existe pero el evento nunca llega a la cola.',
      'El orden de parámetros en `BEGIN` es inválido.',
      'Basta con envolver `publish` en un `try/catch` para hacerlo 100% seguro.',
    ],
    correctIndex: 0,
    whyItFails:
      'PostgreSQL y el broker de mensajes son sistemas separados: un `try/catch` no evita un corte de energía o OOM kill justo después del `COMMIT`.',
    correctFix:
      'Patrón **Transactional Outbox**: insertar el pedido y la fila del evento en `outbox_events` dentro de la **misma transacción SQL**, y dejar que un publicador CDC/polling envíe los eventos a consumidores idempotentes.',
    verificationProof:
      'Prueba de caos: inyectar fallo justo después de `COMMIT` y confirmar que el evento aparece igualmente en la cola tras reiniciar el publicador, sin efectos duplicados.',
  },
  {
    id: 'audit-rag-cache-leak',
    number: 3,
    title: '3. Fuga de datos privados en Caché Semántica RAG',
    difficulty: 'Avanzado',
    context: 'La IA agregó caché semántica para ahorrar dinero en un asistente RAG multi-empresa:',
    aiCode: `async function answerQuestion(user, question) {
  const cached = await semanticCache.findSimilar(question, { threshold: 0.92 });
  if (cached) return cached.answer; // ⚠️ Sin tenantId ni permisos!

  const docs = await vectorDb.search(question, { tenantId: user.tenantId });
  const answer = await llm.generate(question, docs);
  await semanticCache.save(question, answer);
  return answer;
}`,
    question: '¿Por qué este código es un incidente crítico de seguridad en producción?',
    options: [
      'Porque el umbral `0.92` es demasiado alto.',
      'Porque la búsqueda en caché semántica no filtra por `tenantId`, permisos ACL ni versión del corpus: Empresa B puede recibir respuestas generadas con contratos confidenciales de Empresa A.',
      'Porque el LLM debería ejecutarse dentro de PostgreSQL.',
    ],
    correctIndex: 1,
    whyItFails:
      'La similitud de texto ("¿Cuál fue nuestra facturación Q4?") es casi idéntica entre empresas distintas. Compartir la caché semántica salta por completo el filtro de permisos de `vectorDb`.',
    correctFix:
      'Particionar obligatoriamente la clave de caché por `(tenantId, role/aclHash, corpusVersion, modelVersion)` y validar que los documentos citados sigan autorizados.',
    verificationProof:
      'Prueba de aislamiento: Empresa A (con permiso) y Empresa B (sin permiso) hacen la misma pregunta en secuencia; verificar filtración 0% tanto en contexto como en caché.',
  },
  {
    id: 'audit-retry-400',
    number: 4,
    title: '4. Cliente IA que provoca su propio DDoS interno',
    difficulty: 'Principiante',
    context: 'La IA creó un helper de red "resiliente" para llamar a la API de pagos:',
    aiCode: `async function callPayments(payload) {
  for (let i = 0; i < 6; i++) {
    const res = await fetch('/api/pay', { method: 'POST', body: JSON.stringify(payload) });
    if (res.ok) return res.json();
    await sleep(1000); // Reintenta TODO (400, 403, 500) sin clave de idempotencia
  }
}`,
    question: '¿Qué dos errores graves combinó la IA en estas 6 líneas?',
    options: [
      'Reintenta errores permanentes (400/403) con espera fija sin jitter Y además reintenta un `POST` de pago sin clave de idempotencia ni timeout.',
      'Usa `JSON.stringify` en vez de XML.',
      'El bucle debería ser de 20 intentos para mayor seguridad.',
    ],
    correctIndex: 0,
    whyItFails:
      'Reintentar un `400` solo quema CPU; esperar `1000 ms` fijos sincroniza a miles de clientes (thundering herd); y reintentar un `POST /api/pay` tras un timeout sin `Idempotency-Key` puede cobrarle dos veces al cliente.',
    correctFix:
      'Añadir `AbortSignal.timeout()`, enviar `Idempotency-Key` estable, reintentar SOLO fallos transitorios (`503`/timeout de red, respetando `Retry-After` en `429`) y aplicar backoff exponencial + jitter.',
    verificationProof:
      'Simular respuesta `400` (debe hacer exactamente 1 intento) y timeout tras procesar pago (el reintento con la misma `Idempotency-Key` debe devolver el pago original sin duplicarlo).',
  },
  {
    id: 'audit-auth-frontend',
    number: 5,
    title: '5. Autorización "invisible" y contraseñas con SHA-256',
    difficulty: 'Principiante',
    context: 'La IA entregó el login y el botón de borrado de facturas:',
    aiCode: `// Backend login:
const hash = crypto.createHash('sha256').update(password).digest('hex');

// Frontend React:
{user.role === 'admin' && <button onClick={() => fetch('/api/invoices/42', { method: 'DELETE' })}>Borrar</button>}
// Backend DELETE /api/invoices/:id -> ejecuta DELETE directo sin revisar user.role`,
    question: '¿Cuáles son las dos brechas de seguridad que debes rechazar en code review?',
    options: [
      'Usar SHA-256 simple (demasiado rápido para fuerza bruta) en vez de Argon2id, y confiar en ocultar el botón en frontend en vez de autorizar en el servidor.',
      'Usar el método HTTP `DELETE` en lugar de `GET`.',
      'No escribir el hash en `localStorage`.',
    ],
    correctIndex: 0,
    whyItFails:
      'OWASP prohíbe SHA-256 plano para contraseñas (una GPU prueba miles de millones por segundo). Y ocultar un botón en React no impide que cualquiera llame `DELETE /api/invoices/42` con `curl`.',
    correctFix:
      'Hashear contraseñas con **Argon2id** (mín. OWASP: 19 MiB, t=2, p=1) y aplicar autorización RBAC/ABAC con **denegación por defecto en el servidor** antes de tocar la BD.',
    verificationProof:
      'Prueba automatizada: llamar `DELETE /api/invoices/42` con token de rol `student` debe devolver `403 Forbidden` y dejar la factura intacta en la BD.',
  },
  {
    id: 'audit-vacuously-true-test',
    number: 6,
    title: '6. Test generado por IA que pasa en verde sin probar nada (Vacuously true)',
    difficulty: 'Intermedio',
    context: 'La IA escribió una prueba automática para verificar que ningún asiento se vendió dos veces:',
    aiCode: `test('no hay asientos duplicados en reservas', async () => {
  const reservations = await fetchReservationsForEvent('evt-inexistente'); // devuelve []
  for (const r of reservations) {
    expect(r.count).toBe(1);
  }
}); // Resultado en CI: ✓ PASS (0 ms)`,
    question: '¿Por qué este test en verde es un peligro silencioso en producción?',
    options: [
      'Porque el bucle `for` nunca se ejecuta cuando `reservations` viene vacío (`[]`), haciendo que la aserción sea "vacuously true" (pasa sin verificar ningún dato real).',
      'Porque Vitest no soporta bucles `for...of`.',
      'Porque debería usar `console.log` en lugar de `expect`.',
    ],
    correctIndex: 0,
    whyItFails:
      'En lógica formal, "para todo elemento en un conjunto vacío se cumple P" siempre es verdadero (*vacuously true*). Si la consulta falla o el ID del evento está mal escrito y devuelve `[]`, el test pasa en verde y oculta bugs graves de concurrencia.',
    correctFix:
      'Exigir siempre precondiciones explícitas antes de iterar: `expect(reservations.length).toBeGreaterThan(0)` y afirmar el conteo exacto de aserciones esperadas.',
    verificationProof:
      'Romper intencionalmente el filtro del evento para que devuelva `[]` y confirmar que el test ahora FALLA (rojo) en vez de pasar en verde silenciosamente.',
  },
]

/** Auditorías base + las de temas 2025–2026 (seguridad, Kubernetes, IaC/GitOps, agentes IA), cada tema en su archivo. */
export const AI_AUDIT_CASES: AiAuditCase[] = [
  ...BASE_AUDIT_CASES,
  ...auditsSeguridad,
  ...auditsKubernetes,
  ...auditsIacGitops,
  ...auditsAgentesIa,
  ...auditsStreaming,
  ...auditsMultiRegion,
  ...auditsObservabilidad,
  ...auditsEstructuras,
  ...auditsEstimacion,
  ...auditsNewsql,
  ...auditsPrivacidad,
]
