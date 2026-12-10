import { V2_LESSONS } from './lessonsV2'
import type { CourseLevel, CourseModule, Lesson } from './types'

export const COURSE_LEVELS: CourseLevel[] = [
  {
    id: 1,
    badge: 'Nivel 1 · Base',
    title: 'Fundamentos y Comunicación',
    subtitle:
      'Entiende en términos sencillos cómo viaja una petición desde cualquier cliente (web, app móvil, CLI u otro servicio) hasta la base de datos y cómo conversan los servicios entre sí.',
    recommendedNote: 'Ideal para empezar desde cero',
    moduleIds: ['01-fundamentos', '02-comunicacion'],
  },
  {
    id: 2,
    badge: 'Nivel 2 · Escala y Datos',
    title: 'Escalado y Almacenamiento',
    subtitle:
      'Aprende qué hacer cuando un solo servidor ya no alcanza: repartir el trabajo, recordar respuestas para no repetirlas y guardar los datos en varias máquinas sin que se contradigan.',
    recommendedNote: 'Prioriza Balanceo, Caché y SQL/NoSQL',
    moduleIds: ['03-escalado', '04-almacenamiento'],
  },
  {
    id: 3,
    badge: 'Nivel 3 · Producción',
    title: 'Fiabilidad, seguridad, arquitectura y despliegue',
    subtitle:
      'Haz que tu sistema sobreviva en producción: picos de tráfico, caídas, ataques y cambios de código, y coordina varios servicios sin perder datos.',
    recommendedNote: 'Empieza por Rate limiting y Observabilidad: lo demás se apoya en ellas',
    moduleIds: ['05-fiabilidad', '07-seguridad', '06-arquitectura', '08-despliegue'],
  },
  {
    id: 4,
    badge: 'Nivel 4 · Sistemas completos',
    title: 'Diseño completo: 8 casos reales',
    subtitle:
      'Junta todas las piezas para diseñar desde cero, primero a vista de pájaro (HLD) y luego en detalle (LLD): acortador de enlaces, feed, búsqueda por cercanía, chat, reservas, notificaciones, pagos y, para cerrar, un asistente con IA.',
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
    shortDesc: 'Qué pasa cuando tocas un botón, cómo se mide la lentitud y cómo estimar a ojo cuánto aguanta un sistema.',
    color: 'amber',
    recommended4thSem: true,
  },
  {
    id: '02-comunicacion',
    number: '02',
    levelId: 1,
    title: 'Comunicación',
    shortDesc: 'Cómo se hablan el cliente y el servidor, cómo avisar al instante, cómo cambiar una API sin romper a nadie y cómo acercar el contenido al usuario.',
    color: 'blue',
    recommended4thSem: true,
  },
  {
    id: '03-escalado',
    number: '03',
    levelId: 2,
    title: 'Escalado',
    shortDesc: 'Repartir el tráfico entre varios servidores y guardar respuestas a mano para no repetir trabajo.',
    color: 'olive',
    recommended4thSem: true,
  },
  {
    id: '04-almacenamiento',
    number: '04',
    levelId: 2,
    title: 'Almacenamiento',
    shortDesc: 'Dónde guardar los datos, cómo encontrarlos rápido y cómo mantener varias copias de acuerdo.',
    color: 'lavender',
    recommended4thSem: true,
  },
  {
    id: '05-fiabilidad',
    number: '05',
    levelId: 3,
    title: 'Fiabilidad',
    shortDesc: 'Aguantar picos y fallos sin caerse, ver qué pasa por dentro y recuperarse si se pierde una región entera.',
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
    shortDesc: 'Saber quién entra y qué puede hacer, defenderte de los ataques más comunes y cuidar los datos personales.',
    color: 'olive',
    recommended4thSem: true,
  },
  {
    id: '06-arquitectura',
    number: '07',
    levelId: 3,
    title: 'Arquitectura',
    shortDesc: 'Cuándo partir una aplicación en servicios, cómo se avisan entre ellos sin perder nada y cómo encajar la IA en el sistema.',
    color: 'blue',
    recommended4thSem: false,
  },
  {
    id: '08-despliegue',
    number: '08',
    levelId: 3,
    title: 'Despliegue',
    shortDesc: 'Llevar código a producción sin miedo, empaquetarlo, describir la infraestructura como código y vigilar lo que cuesta.',
    color: 'amber',
    recommended4thSem: true,
  },
  {
    id: '09-sistemas-completos',
    number: '09',
    levelId: 4,
    title: 'Sistemas completos',
    shortDesc: 'Ocho productos reales diseñados de punta a punta con todo lo aprendido.',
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
