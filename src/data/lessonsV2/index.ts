import type { Lesson } from '../types'

/**
 * Lecciones con plantilla v2: un archivo por lección (`<lesson-id>.ts`, `export default` un Lesson).
 * - Si el id coincide con una lección existente, la REEMPLAZA en su misma posición.
 * - Si el id es nuevo, se agrega y se ubica dentro de su módulo con `orderInModule`.
 * Un archivo por lección evita conflictos cuando varias personas (o agentes) editan en paralelo.
 */
const modules = import.meta.glob<{ default: Lesson }>('./*.ts', { eager: true })

export const V2_LESSONS: Lesson[] = Object.entries(modules)
  .filter(([path]) => !path.endsWith('/index.ts'))
  .sort(([a], [b]) => a.localeCompare(b))
  .map(([, mod]) => mod.default)
