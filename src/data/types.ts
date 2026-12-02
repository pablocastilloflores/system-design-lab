import type { SimParams, SimResult } from '../engine/simulator'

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
}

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
  defaultSim: Partial<SimParams>
  mission?: LessonMission
  steps: LessonStep[]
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
