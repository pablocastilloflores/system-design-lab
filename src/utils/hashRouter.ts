import { COURSE_MODULES, getAvailableLessons } from '../data/curriculum'
import type { AppView } from '../store/useAppStore'

export interface ParsedHashRoute {
  view: AppView
  moduleId?: string
  lessonId?: string
  stepIndex?: number
}

export function parseHashRoute(hash: string): ParsedHashRoute | null {
  const cleaned = hash.replace(/^#\/?/, '').trim()
  if (!cleaned) return { view: 'roadmap' }

  const parts = cleaned.split('/').filter(Boolean)
  const first = parts[0]

  if (first === 'presentacion' || first === 'inicio') return { view: 'presentation' }
  if (first === 'mapa') return { view: 'roadmap' }
  if (first === 'practica') return { view: 'practice' }
  if (first === 'laboratorio') return { view: 'lab' }
  if (first === 'referencia' || first === 'chuletas') return { view: 'cheatsheets' }

  if (first === 'modulo' && parts[1]) {
    const matchedMod = COURSE_MODULES.find((m) => m.id === parts[1])
    if (matchedMod) return { view: 'learn', moduleId: matchedMod.id }
  }

  const available = getAvailableLessons()
  const matched = available.find((l) => l.id === first)
  if (matched) {
    const rawStep = parts[1] ? Number.parseInt(parts[1], 10) : 1
    const stepIndex = Number.isFinite(rawStep)
      ? Math.max(0, Math.min(matched.steps.length - 1, rawStep - 1))
      : 0
    return { view: 'learn', lessonId: matched.id, stepIndex }
  }

  return null
}

export function buildHashRoute(
  view: AppView,
  lessonId: string,
  stepIndex: number,
  moduleId?: string | null,
): string {
  if (view === 'presentation') return '#/presentacion'
  if (view === 'roadmap') return '#/mapa'
  if (view === 'practice') return '#/practica'
  if (view === 'lab') return '#/laboratorio'
  if (view === 'cheatsheets') return '#/referencia'
  if (moduleId) return `#/modulo/${moduleId}`
  return `#/${lessonId}/${stepIndex + 1}`
}
