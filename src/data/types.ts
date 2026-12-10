import type { SimParams, SimResult } from '../engine/simulator'
import type { PracticeLever } from './challenges'

export type DiagramNodeKind =
  | 'client'
  | 'dns'
  | 'lb'
  | 'api'
  | 'cache'
  | 'db'
  | 'pages'
  | 'btree'
  | 'ring'
  | 'storage'
  | 'llm'
  | 'otel'
  | 'queue'
  | 'ws'
  | 'cdn'
  | 'service'

export type SemanticTone = 'olive' | 'amber' | 'lavender' | 'blue' | 'coral' | 'neutral'

export interface NodeInspectorInfo {
  role: string // 1-sentence plain Spanish description
  analogy?: string // Everyday analogy
  samplePayload?: string // e.g. "GET /api/menu HTTP/2" or "SELECT * FROM platos"
}

export interface DiagramNode {
  id: string
  label: string
  sublabel?: string
  kind: DiagramNodeKind
  x: number
  y: number
  tone: SemanticTone
  status?: 'normal' | 'highlighted' | 'dimmed' | 'down' | 'hot'
  badge?: string
  inspector?: NodeInspectorInfo
}

export interface DiagramEdge {
  id: string
  from: string
  to: string
  type: 'request' | 'response' | 'event' | 'error'
  label?: string
  dashed?: boolean
  packetCount?: number
  payloadPreview?: string
}

export interface ChoreographyHop {
  edgeId: string
  durationMs?: number
  dwellMs?: number
  burst?: 'ok' | 'fail' | 'none'
  parallelWithPrev?: boolean
}

export type StepTag = 'CONTEXTO' | 'PROBLEMA' | 'SOLUCIÓN' | 'TÉCNICA' | 'CLAVE' | 'RESUMEN'

export interface StageInfoCard {
  title: string
  rows: Array<{
    label: string
    value: string
    highlight?: 'good' | 'warn' | 'bad'
  }>
}

export interface LessonStep {
  id: string
  shortTitle: string
  tag: StepTag
  title: string
  paragraphs: string[]
  callout?: {
    kind: 'idea' | 'warning'
    title: string
    text: string
  }
  whatChanged?: Array<{
    type: '+' | '-'
    text: string
  }>
  recapTable?: {
    headers: string[]
    rows: string[][]
  }
  diagramNote?: string
  /** Trasfondo: qué problema real (o histórico) obligó a inventar esta técnica. */
  why?: string
  /** Límite honesto: cuándo esta técnica sobra o empeora el sistema. */
  whenNotToUse?: string
  /** Error típico de estudiantes / equipos junior al aplicarla. */
  commonMistake?: string
  infoCard?: StageInfoCard
  changedNodeIds?: string[]
  nodes: DiagramNode[]
  edges: DiagramEdge[]
  sequence?: ChoreographyHop[]
  hudPills: Array<{
    label: string
    value: string
    tone?: SemanticTone
  }>
  simPreset?: Partial<SimParams>
}

export interface LessonMission {
  title: string
  goalText: string
  hint: string
  initialSim: Partial<SimParams>
  evaluate: (params: SimParams, result: SimResult) => {
    passed: boolean
    progressText: string
  }
  /** Palancas extra del tema (Outbox, DLQ, Load Shedding...) que se muestran en el simulador What-If. */
  levers?: PracticeLever[]
  /**
   * Nombre y descripción propios de una palanca en esta misión, cuando el simulador usa una palanca
   * genérica para representar la técnica de la lección (p. ej. el índice como filtro de Bloom).
   */
  leverLabels?: Partial<Record<PracticeLever, { label: string; desc: string }>>
  /** Un parche de controles reales que resuelve la misión (lo verifica integrity.test.ts). */
  solutionHintPatch?: Partial<SimParams>
}

/** Nivel de confianza de una fuente (regla 2 de contexto.md: fuente, año y confianza). */
export type ReferenceConfidence = 'alta' | 'media' | 'baja'

/** Fuente citada por una lección; se muestra al alumno en la sección «Fuentes». */
export interface LessonReference {
  /** Título del documento, capítulo o página. */
  title: string
  /** Autor, organización o editorial (p. ej. «PostgreSQL Global Development Group», «O'Reilly»). */
  publisher: string
  /** Año de publicación o de la versión citada. */
  year: number
  /** Enlace https clicable y verificado. */
  url: string
  /**
   * alta: documentación oficial, estándar, RFC o artículo revisado por pares.
   * media: blog técnico de un proveedor, libro o informe de la industria.
   * baja: dato anecdótico, encuesta pequeña o cifra difícil de reproducir.
   */
  confidence: ReferenceConfidence
  /** Qué respalda la fuente en la lección (una frase corta). */
  note?: string
}

/** Plantilla pedagógica: 'v2' activa las reglas estrictas de profundidad en integrity.test.ts. */
export type LessonTemplate = 'v1' | 'v2'

export interface Lesson {
  id: string
  moduleId: string
  levelId: number
  title: string
  summary: string
  durationMin: number
  difficulty: 'Principiante' | 'Intermedio' | 'Avanzado'
  recommended4thSem: boolean
  available: boolean
  releaseTag?: string
  youWillLearn: string[]
  /** Posición dentro del módulo (menor = antes). Sin valor se respeta el orden del archivo. */
  orderInModule?: number
  template?: LessonTemplate
  /** Lecciones que conviene haber visto antes (ids). Deben aparecer antes en el recorrido. */
  prerequisites?: string[]
  /** Claves de GLOSSARY que esta lección enseña por primera vez. */
  introducesTerms?: string[]
  /** Retos de Práctica o Auditorías IA donde se aplica lo aprendido. */
  relatedChallengeIds?: string[]
  defaultSim: Partial<SimParams>
  mission?: LessonMission
  steps: LessonStep[]
  /** Fuentes verificadas de la lección (≥ 2 enlaces https; lo exige curriculumDepth.test.ts). */
  references?: LessonReference[]
}

export interface CourseModule {
  id: string
  number: string
  levelId: number
  title: string
  shortDesc: string
  color: SemanticTone
  recommended4thSem: boolean
}

export interface CourseLevel {
  id: number
  badge: string
  title: string
  subtitle: string
  recommendedNote?: string
  moduleIds: string[]
}
