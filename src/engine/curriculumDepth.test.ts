import { describe, expect, it } from 'vitest'
import { AI_AUDIT_CASES, PRACTICE_CHALLENGES } from '../data/challenges'
import { COURSE_MODULES, LESSONS, getAvailableLessons } from '../data/curriculum'
import { GLOSSARY, GLOSSARY_ALIASES, GLOSSARY_CANONICAL_KEYS, GLOSSARY_DUPLICATES } from '../data/glossary'
import type { Lesson, LessonStep } from '../data/types'

/**
 * Contratos de PROFUNDIDAD pedagógica (complementan integrity.test.ts, que valida estructura).
 * Objetivo: que ningún concepto se use antes de enseñarse, que los módulos no prometan temas
 * que no cubren y que las lecciones con plantilla v2 expliquen el porqué, el cuándo no y el error típico.
 */

const ESCAPE = (k: string) => k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/** Formas (clave + alias) con las que un concepto canónico puede aparecer en la prosa. */
function formsOf(canonical: string): string[] {
  return [canonical, ...Object.entries(GLOSSARY_ALIASES).filter(([, k]) => k === canonical).map(([a]) => a)]
}

function mentions(text: string, canonical: string): boolean {
  return formsOf(canonical).some((form) => new RegExp(`\\b${ESCAPE(form)}\\b`).test(text))
}

function stepProse(step: LessonStep): string {
  return [
    step.title,
    ...step.paragraphs,
    step.callout?.text ?? '',
    step.why ?? '',
    step.whenNotToUse ?? '',
    step.commonMistake ?? '',
    ...(step.recapTable?.rows.flat() ?? []),
  ].join('\n')
}

function lessonProse(lesson: Lesson): string {
  return lesson.steps.map(stepProse).join('\n')
}

const ALL_PRACTICE_IDS = new Set([...PRACTICE_CHALLENGES.map((c) => c.id), ...AI_AUDIT_CASES.map((a) => a.id)])

describe('Profundidad pedagógica del currículo', () => {
  const lessons = getAvailableLessons()
  const orderOf = new Map(LESSONS.map((l, idx) => [l.id, idx]))

  it('recorre el curso módulo por módulo (el orden de LESSONS respeta COURSE_MODULES)', () => {
    const moduleIdx = LESSONS.map((l) => COURSE_MODULES.findIndex((m) => m.id === l.moduleId))
    expect(moduleIdx.every((v) => v >= 0), 'toda lección pertenece a un módulo existente').toBe(true)
    expect([...moduleIdx].sort((a, b) => a - b)).toEqual(moduleIdx)
    expect(new Set(LESSONS.map((l) => l.id)).size, 'ids de lección únicos').toBe(LESSONS.length)
  })

  it('el glosario no tiene claves ni alias duplicados y todo alias apunta a una clave real', () => {
    expect(GLOSSARY_DUPLICATES).toEqual([])
    for (const [alias, key] of Object.entries(GLOSSARY_ALIASES)) {
      expect(GLOSSARY[key], `alias "${alias}" apunta a "${key}", que no existe`).toBeDefined()
    }
  })

  it('cada término introducido existe en el glosario y lo introduce una sola lección', () => {
    const owner = new Map<string, string>()
    for (const lesson of lessons) {
      for (const term of lesson.introducesTerms ?? []) {
        expect(GLOSSARY_CANONICAL_KEYS, `${lesson.id} introduce "${term}" que no está en glossary.ts`).toContain(term)
        expect(owner.get(term), `"${term}" ya lo introduce ${owner.get(term)}`).toBeUndefined()
        owner.set(term, lesson.id)
        expect(mentions(lessonProse(lesson), term), `${lesson.id} declara "${term}" pero nunca lo explica en su prosa`).toBe(true)
      }
    }
  })

  it('ningún concepto se usa en la prosa antes de la lección que lo enseña', () => {
    for (const intro of lessons) {
      const introIdx = orderOf.get(intro.id)!
      for (const term of intro.introducesTerms ?? []) {
        for (const earlier of lessons.filter((l) => orderOf.get(l.id)! < introIdx)) {
          expect(
            mentions(lessonProse(earlier), term),
            `${earlier.id} usa "${term}" antes de que lo enseñe ${intro.id}: reordena, explica o enlaza`,
          ).toBe(false)
        }
      }
    }
  })

  it('los prerrequisitos existen y aparecen antes en el recorrido', () => {
    for (const lesson of lessons) {
      for (const pre of lesson.prerequisites ?? []) {
        expect(orderOf.has(pre), `${lesson.id} tiene prerrequisito inexistente ${pre}`).toBe(true)
        expect(orderOf.get(pre)!, `${lesson.id} depende de ${pre}, que aparece después`).toBeLessThan(orderOf.get(lesson.id)!)
      }
    }
  })

  it('los retos y auditorías relacionados existen', () => {
    for (const lesson of lessons) {
      for (const id of lesson.relatedChallengeIds ?? []) {
        expect(ALL_PRACTICE_IDS.has(id), `${lesson.id} enlaza a un reto inexistente ${id}`).toBe(true)
      }
    }
  })

  it('todo reto de Práctica y auditoría IA queda enlazado desde al menos una lección', () => {
    const linked = new Set(lessons.flatMap((l) => l.relatedChallengeIds ?? []))
    for (const id of ALL_PRACTICE_IDS) {
      expect(linked.has(id), `${id} no está enlazado desde ninguna lección`).toBe(true)
    }
  })

  it('la descripción de cada módulo solo promete conceptos que sus lecciones explican', () => {
    for (const mod of COURSE_MODULES) {
      const prose = lessons.filter((l) => l.moduleId === mod.id).map(lessonProse).join('\n')
      for (const key of GLOSSARY_CANONICAL_KEYS) {
        if (mentions(mod.shortDesc, key)) {
          expect(mentions(prose, key), `${mod.id} promete "${GLOSSARY[key].term}" pero ninguna de sus lecciones lo explica`).toBe(true)
        }
      }
    }
  })

  it('el recorrido de cada módulo tiene el orden pedagógico acordado', () => {
    const ids = (mod: string) => LESSONS.filter((l) => l.moduleId === mod).map((l) => l.id)
    // Orden relativo acordado (se pueden insertar lecciones nuevas entre medio sin romperlo)
    const inOrder = (mod: string, expected: string[]) => {
      const actual = ids(mod).filter((id) => expected.includes(id))
      expect(actual, `${mod} debe respetar el orden ${expected.join(' → ')}`).toEqual(expected)
    }
    inOrder('05-fiabilidad', [
      'rate-limiting-retries',
      'observabilidad-opentelemetry',
      'multi-region-recuperacion-desastres',
      'chaos-engineering-resiliencia',
    ])
    // Primero cómo guarda y encuentra datos UNA máquina; después, cuando una no alcanza.
    inOrder('04-almacenamiento', [
      'sql-vs-nosql-indices',
      'objetos-busqueda-media',
      'estructuras-probabilisticas',
      'replicacion-sharding-cap',
      'consenso-quorum-lider',
      'newsql-sql-distribuido',
    ])
    // Casos: leer mucho → entregar → no equivocarse → el que más integra (RAG) cierra el curso.
    inOrder('09-sistemas-completos', [
      'diseno-acortador-urls',
      'caso-news-feed-timeline',
      'caso-busqueda-proximidad',
      'caso-chat-tiempo-real',
      'caso-reservas-asiento',
      'caso-notificaciones',
      'caso-pagos-ledger',
      'caso-asistente-rag-produccion',
    ])
    inOrder('06-arquitectura', [
      'monolito-microservicios-colas',
      'outbox-cdc-idempotencia',
      'sagas-transacciones-distribuidas',
      'ai-system-design-rag-finops',
    ])
    expect(ids('09-sistemas-completos')[0]).toBe('diseno-acortador-urls')
  })

  it('cada lección muestra al menos 2 fuentes con enlace https, año y confianza (regla 2)', () => {
    const thisYear = new Date().getFullYear()
    for (const lesson of LESSONS) {
      const refs = lesson.references ?? []
      expect(refs.length, `${lesson.id} necesita >= 2 fuentes en references`).toBeGreaterThanOrEqual(2)
      expect(new Set(refs.map((r) => r.url)).size, `${lesson.id} repite una URL en references`).toBe(refs.length)
      for (const ref of refs) {
        expect(ref.url, `${lesson.id}: «${ref.title}» necesita una URL https`).toMatch(/^https:\/\/[^\s]+$/)
        expect(ref.title.trim().length, `${lesson.id}: fuente sin título`).toBeGreaterThan(0)
        expect(ref.publisher.trim().length, `${lesson.id}: «${ref.title}» sin autor o editorial`).toBeGreaterThan(0)
        expect(Number.isInteger(ref.year) && ref.year >= 1950 && ref.year <= thisYear + 1, `${lesson.id}: «${ref.title}» con año inválido`).toBe(true)
        expect(['alta', 'media', 'baja']).toContain(ref.confidence)
      }
    }
  })

  it('todas las lecciones del curso usan la plantilla v2 y declaran su orden en el módulo', () => {
    for (const lesson of LESSONS) {
      expect(lesson.template, `${lesson.id} debe usar la plantilla v2`).toBe('v2')
      expect(lesson.orderInModule, `${lesson.id} debe declarar orderInModule`).toBeDefined()
    }
  })

  describe('plantilla v2 (problema → porqué → mecanismo → límites → error típico → resumen)', () => {
    const v2 = lessons.filter((l) => l.template === 'v2')

    if (v2.length === 0) {
      it('aún no hay lecciones v2 (las reglas se activan al marcar template: v2)', () => {
        expect(v2).toEqual([])
      })
    }

    it.each(v2.map((l) => [l.id, l] as const))('%s cumple la plantilla v2', (_id, lesson) => {
      const minSteps = lesson.moduleId === '09-sistemas-completos' ? 7 : 5
      expect(lesson.steps.length, `${lesson.id} necesita >= ${minSteps} pasos`).toBeGreaterThanOrEqual(minSteps)
      expect(['CONTEXTO', 'PROBLEMA'], `${lesson.id} debe abrir con el problema o el contexto`).toContain(lesson.steps[0].tag)
      expect(lesson.steps.some((s) => s.tag === 'PROBLEMA'), `${lesson.id} necesita un paso PROBLEMA`).toBe(true)
      expect(lesson.steps.at(-1)!.tag, `${lesson.id} debe cerrar con RESUMEN`).toBe('RESUMEN')
      for (const step of lesson.steps.filter((s) => s.tag !== 'RESUMEN')) {
        expect(step.why, `${lesson.id}/${step.id} necesita explicar el porqué (why)`).toBeTruthy()
      }
      expect(lesson.steps.filter((s) => s.whenNotToUse).length, `${lesson.id} necesita whenNotToUse`).toBeGreaterThanOrEqual(1)
      expect(lesson.steps.filter((s) => s.commonMistake).length, `${lesson.id} necesita commonMistake`).toBeGreaterThanOrEqual(1)
      expect(lesson.introducesTerms?.length ?? 0, `${lesson.id} debe declarar introducesTerms`).toBeGreaterThanOrEqual(1)
      expect(lesson.relatedChallengeIds?.length ?? 0, `${lesson.id} debe enlazar un reto o auditoría`).toBeGreaterThanOrEqual(1)
      expect(lesson.prerequisites, `${lesson.id} debe declarar prerequisites (puede ser [])`).toBeDefined()

      // Anti-sobrecarga: como máximo 3 conceptos del glosario NUEVOS por paso (nuevos = no vistos antes en el curso)
      const seenBefore = new Set<string>()
      for (const earlier of lessons.filter((l) => orderOf.get(l.id)! < orderOf.get(lesson.id)!)) {
        const prose = lessonProse(earlier)
        for (const key of GLOSSARY_CANONICAL_KEYS) if (mentions(prose, key)) seenBefore.add(key)
      }
      for (const step of lesson.steps) {
        const prose = step.paragraphs.join('\n')
        const fresh = GLOSSARY_CANONICAL_KEYS.filter((k) => !seenBefore.has(k) && mentions(prose, k))
        expect(fresh.length, `${lesson.id}/${step.id} introduce demasiados conceptos a la vez: ${fresh.join(', ')}`).toBeLessThanOrEqual(3)
        fresh.forEach((k) => seenBefore.add(k))
        for (const p of step.paragraphs) {
          expect(p.length, `${lesson.id}/${step.id} tiene un párrafo demasiado denso (>520 caracteres)`).toBeLessThanOrEqual(520)
        }
      }
    })
  })
})
