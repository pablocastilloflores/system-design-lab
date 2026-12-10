/**
 * Forma de una traducción de contenido. Todo es opcional: lo que falte se muestra en español.
 * Los pasos, nodos y aristas se identifican por su `id`; las listas (párrafos, filas, píldoras)
 * se emparejan por posición y solo se aplican si tienen el mismo largo que el original.
 */
export interface NodeTranslation {
  label?: string
  sublabel?: string
  badge?: string
  inspector?: { role?: string; analogy?: string; samplePayload?: string }
}

export interface EdgeTranslation {
  label?: string
  payloadPreview?: string
}

export interface StepTranslation {
  shortTitle?: string
  title?: string
  paragraphs?: string[]
  callout?: { title?: string; text?: string }
  whatChanged?: string[]
  recapTable?: { headers?: string[]; rows?: string[][] }
  diagramNote?: string
  why?: string
  whenNotToUse?: string
  commonMistake?: string
  infoCard?: { title?: string; rows?: Array<{ label?: string; value?: string } | undefined> }
  /** Textos de nodos solo para este paso (ganan sobre `LessonTranslation.nodes`). */
  nodes?: Record<string, NodeTranslation>
  edges?: Record<string, EdgeTranslation>
  hudPills?: Array<{ label?: string; value?: string } | undefined>
  /** Uso interno: nodos y aristas comunes a toda la lección. */
  allNodes?: Record<string, NodeTranslation>
  allEdges?: Record<string, EdgeTranslation>
}

export interface LessonTranslation {
  title?: string
  summary?: string
  youWillLearn?: string[]
  mission?: { title?: string; goalText?: string; hint?: string }
  /** Por id de paso. */
  steps?: Record<string, StepTranslation>
  /** Textos de nodos que se repiten en todos los pasos (por id de nodo). */
  nodes?: Record<string, NodeTranslation>
  edges?: Record<string, EdgeTranslation>
  /** Por posición, igual que `lesson.references`. */
  references?: Array<{ title?: string; note?: string } | undefined>
}

export interface CurriculumTranslation {
  levels: Record<number, { badge?: string; title?: string; subtitle?: string; recommendedNote?: string }>
  modules: Record<string, { title?: string; shortDesc?: string }>
}
