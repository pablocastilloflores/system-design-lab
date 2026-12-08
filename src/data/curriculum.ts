import { V2_LESSONS } from './lessonsV2'
import type { CourseLevel, CourseModule, Lesson } from './types'

export const COURSE_LEVELS: CourseLevel[] = [
  {
    id: 1,
    badge: 'Nivel 1 · Base',
    title: 'Fundamentos y Comunicación',
    subtitle:
      'Entiende en términos sencillos cómo viaja una petición desde cualquier cliente (web, app móvil, CLI u otro servicio) hasta la base de datos y cómo conversan los servicios entre sí.',
    recommendedNote: 'Ideal para empezar en 4.º semestre',
    moduleIds: ['01-fundamentos', '02-comunicacion'],
  },
  {
    id: 2,
    badge: 'Nivel 2 · Escala y Datos',
    title: 'Escalado y Almacenamiento',
    subtitle:
      'Aprende a soportar miles de usuarios con balanceadores, caché, CDN, índices SQL/NoSQL, replicación, sharding y consenso.',
    recommendedNote: 'Prioriza Balanceo, Caché y SQL/NoSQL',
    moduleIds: ['03-escalado', '04-almacenamiento'],
  },
  {
    id: 3,
    badge: 'Nivel 3 · Producción',
    title: 'Fiabilidad, Arquitectura, Seguridad y CI/CD',
    subtitle:
      'Protege tu sistema contra picos de tráfico, fallos en cascada, caídas de región, ataques de autenticación y despliegues riesgosos, y coordina varios servicios sin perder datos.',
    recommendedNote: 'Enfócate en Seguridad y CI/CD primero',
    moduleIds: ['05-fiabilidad', '07-seguridad', '06-arquitectura', '08-despliegue'],
  },
  {
    id: 4,
    badge: 'Nivel 4 · Sistemas Completos',
    title: 'HLD, LLD y 8 Casos Reales',
    subtitle:
      'Combina todas las piezas para diseñar desde cero: Acortador de URLs, Chat en tiempo real, Reservas (2 compradores, 1 asiento), News Feed, Asistente RAG, Notificaciones, Pagos con Ledger y Búsqueda por proximidad.',
    recommendedNote: 'Para cuando domines los Niveles 1 a 3',
    moduleIds: ['09-sistemas-completos'],
  },
]

export const COURSE_MODULES: CourseModule[] = [
  {
    id: '01-fundamentos',
    number: '01',
    levelId: 1,
    title: 'Fundamentos',
    shortDesc: 'Viaje de una petición, latencia p95 y estimaciones rápidas.',
    color: 'amber',
    recommended4thSem: true,
  },
  {
    id: '02-comunicacion',
    number: '02',
    levelId: 1,
    title: 'Comunicación',
    shortDesc: 'REST, gRPC, GraphQL, WebSockets, API Gateway y versionado, HTTP/3 (QUIC) y Edge.',
    color: 'blue',
    recommended4thSem: true,
  },
  {
    id: '03-escalado',
    number: '03',
    levelId: 2,
    title: 'Escalado',
    shortDesc: 'Balanceo de carga, servicios sin estado, caché y CDN.',
    color: 'olive',
    recommended4thSem: true,
  },
  {
    id: '04-almacenamiento',
    number: '04',
    levelId: 2,
    title: 'Almacenamiento',
    shortDesc: 'SQL, 4 NoSQL, B-Tree frente a LSM, concurrencia, sharding, modelos de consistencia, consenso (Quórum, Raft), relojes lógicos, NewSQL, Object Storage, FTS y estructuras probabilísticas (Bloom, HyperLogLog).',
    color: 'lavender',
    recommended4thSem: true,
  },
  {
    id: '05-fiabilidad',
    number: '05',
    levelId: 3,
    title: 'Fiabilidad',
    shortDesc: 'Rate limiting, reintentos, Circuit Breaker, Load Shedding, bulkheads, Multi-región/DR (RPO, RTO), OpenTelemetry y chaos engineering.',
    color: 'coral',
    recommended4thSem: false,
  },
  // Seguridad va antes que Arquitectura: RAG y agentes usan OAuth, RBAC y menor privilegio.
  // Los ids conservan su prefijo histórico; el número visible es el de `number`.
  {
    id: '07-seguridad',
    number: '06',
    levelId: 3,
    title: 'Seguridad',
    shortDesc: 'Argon2id, OAuth/OIDC + PKCE, RBAC/ABAC, mTLS, OWASP Top 10:2025, SBOM/SLSA, post-cuántica, privacidad (RGPD), crypto-shredding y el Reglamento de IA de la UE.',
    color: 'olive',
    recommended4thSem: true,
  },
  {
    id: '06-arquitectura',
    number: '07',
    levelId: 3,
    title: 'Arquitectura',
    shortDesc: 'Monolito modular, colas, Outbox/CDC, Sagas, streaming con Kafka y OLAP, RAG, FinOps y agentes de IA con MCP.',
    color: 'blue',
    recommended4thSem: false,
  },
  {
    id: '08-despliegue',
    number: '08',
    levelId: 3,
    title: 'Despliegue',
    shortDesc: 'CI/CD, Blue/Green, Canary, contenedores y Kubernetes, IaC, GitOps, Serverless y costo y energía (FinOps, carbon-aware).',
    color: 'amber',
    recommended4thSem: true,
  },
  {
    id: '09-sistemas-completos',
    number: '09',
    levelId: 4,
    title: 'Sistemas Completos',
    shortDesc: '8 casos HLD+LLD: URLs, Chat, Reservas, Feed, RAG, Notificaciones, Pagos con Ledger y Proximidad con Geohash.',
    color: 'lavender',
    recommended4thSem: false,
  },
]

/** Todas las lecciones son v2 y viven en src/data/lessonsV2 (una por archivo). */
const LESSONS_IN_FILE_ORDER: Lesson[] = []

/**
 * Recorrido oficial del curso: por módulo (orden de COURSE_MODULES) y, dentro del módulo,
 * por `orderInModule`. Sin valor explícito, cada lección vale 10, 20, 30... según su orden de
 * archivo dentro de su módulo, así una lección nueva con `orderInModule: 15` se inserta entre
 * la 1.ª y la 2.ª sin mover bloques gigantes entre archivos.
 */
function buildCourseOrder(lessons: Lesson[]): Lesson[] {
  const seenPerModule: Record<string, number> = {}
  const ranked = lessons.map((lesson, fileIdx) => {
    seenPerModule[lesson.moduleId] = (seenPerModule[lesson.moduleId] ?? 0) + 1
    return {
      lesson,
      fileIdx,
      moduleIdx: COURSE_MODULES.findIndex((m) => m.id === lesson.moduleId),
      order: lesson.orderInModule ?? seenPerModule[lesson.moduleId] * 10,
    }
  })
  ranked.sort((a, b) => a.moduleIdx - b.moduleIdx || a.order - b.order || a.fileIdx - b.fileIdx)
  return ranked.map((r) => r.lesson)
}

/** Aplica las lecciones v2: reemplaza por id (misma posición) o agrega las nuevas al final del archivo. */
function applyV2(base: Lesson[], v2: Lesson[]): Lesson[] {
  const byId = new Map(v2.map((l) => [l.id, l]))
  const replaced = base.map((l) => byId.get(l.id) ?? l)
  const baseIds = new Set(base.map((l) => l.id))
  return [...replaced, ...v2.filter((l) => !baseIds.has(l.id))]
}

export const LESSONS: Lesson[] = buildCourseOrder(applyV2(LESSONS_IN_FILE_ORDER, V2_LESSONS))

export function getLessonById(id: string): Lesson {
  return LESSONS.find((l) => l.id === id) ?? LESSONS[0]
}

export function getModuleById(id: string): CourseModule | undefined {
  return COURSE_MODULES.find((m) => m.id === id)
}

export function getAvailableLessons(): Lesson[] {
  return LESSONS.filter((l) => l.available)
}
