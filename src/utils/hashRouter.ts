import { getAvailableLessons } from '../data/curriculum'
import type { AppView } from '../store/useAppStore'

export interface ParsedHashRoute {
  view: AppView
  lessonId?: string
  stepIndex?: number
}

export function parseHashRoute(hash: string): ParsedHashRoute | null {
  const cleaned = hash.replace(/^#\/?/, '').trim()
  if (!cleaned) return { view: 'roadmap' }

  const parts = cleaned.split('/').filter(Boolean)
  const first = parts[0]

  if (first === 'mapa') return { view: 'roadmap' }
  if (first === 'practica') return { view: 'practice' }
  if (first === 'laboratorio') return { view: 'lab' }
  if (first === 'referencia' || first === 'chuletas') return { view: 'cheatsheets' }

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
): string {
  if (view === 'roadmap') return '#/mapa'
  if (view === 'practice') return '#/practica'
  if (view === 'lab') return '#/laboratorio'
  if (view === 'cheatsheets') return '#/referencia'
  return `#/${lessonId}/${stepIndex + 1}`
}
