import { useCallback, useEffect, useMemo } from 'react'
import type { CourseLevel, CourseModule, Lesson, LessonStep } from '../data/types'
import { EN_CURRICULUM } from './content/en/curriculum'
import { type Locale, useLocaleStore } from './locale'
import type {
  CurriculumTranslation,
  EdgeTranslation,
  LessonTranslation,
  NodeTranslation,
  StepTranslation,
} from './contentTypes'

/**
 * Traducciones del CONTENIDO (lecciones). Viven aparte del español, en
 * `src/i18n/content/<idioma>/lessons/<id-de-la-lección>.ts`, como «capa» sobre la lección
 * original: solo llevan textos; diagramas, simulador y misiones se comparten.
 * Cualquier campo, paso o nodo que falte se muestra en español (fallback), así una lección
 * reescrita en español nunca se rompe en inglés: solo vuelve a mostrar el texto nuevo en español.
 * Se cargan bajo demanda (import dinámico) para que quien estudia en español no las descargue.
 */
const LESSON_LOADERS: Record<Exclude<Locale, 'es'>, Record<string, () => Promise<{ default: LessonTranslation }>>> = {
  en: import.meta.glob<{ default: LessonTranslation }>('./content/en/lessons/*.ts'),
}

const CURRICULUM: Record<Exclude<Locale, 'es'>, CurriculumTranslation> = {
  en: EN_CURRICULUM,
}

function lessonIdFromPath(path: string): string {
  return path.split('/').pop()!.replace(/\.ts$/, '')
}

const loaded: Record<string, Record<string, LessonTranslation>> = {}
const loading: Partial<Record<Locale, Promise<void>>> = {}

/** Ids de lecciones con traducción disponible en ese idioma (aunque aún no se hayan descargado). */
export function hasLessonTranslation(locale: Locale, lessonId: string): boolean {
  if (locale === 'es') return true
  return Object.keys(LESSON_LOADERS[locale]).some((p) => lessonIdFromPath(p) === lessonId)
}

/** Descarga (una vez) todas las traducciones de lecciones del idioma y avisa a la interfaz. */
export function ensureLessonTranslations(locale: Locale): Promise<void> {
  if (locale === 'es') return Promise.resolve()
  const pending = loading[locale]
  if (pending) return pending
  const promise = Promise.all(
    Object.entries(LESSON_LOADERS[locale]).map(async ([path, load]) => {
      const mod = await load()
      loaded[locale] ??= {}
      loaded[locale][lessonIdFromPath(path)] = mod.default
    }),
  ).then(() => useLocaleStore.getState().bumpContentVersion())
  loading[locale] = promise
  return promise
}

function pick<T>(translated: T | undefined, original: T): T {
  return translated === undefined || translated === '' ? original : translated
}

/** Reemplaza elemento a elemento; si la traducción tiene otro largo, se queda el original. */
function pickList(translated: string[] | undefined, original: string[]): string[] {
  return translated && translated.length === original.length ? translated : original
}

function localizeStep(step: LessonStep, tr: StepTranslation | undefined): LessonStep {
  if (!tr) return step
  return {
    ...step,
    shortTitle: pick(tr.shortTitle, step.shortTitle),
    title: pick(tr.title, step.title),
    paragraphs: pickList(tr.paragraphs, step.paragraphs),
    callout: step.callout && {
      ...step.callout,
      title: pick(tr.callout?.title, step.callout.title),
      text: pick(tr.callout?.text, step.callout.text),
    },
    whatChanged: step.whatChanged?.map((item, i) => ({ ...item, text: pick(tr.whatChanged?.[i], item.text) })),
    recapTable: step.recapTable && {
      headers: pickList(tr.recapTable?.headers, step.recapTable.headers),
      rows:
        tr.recapTable?.rows && tr.recapTable.rows.length === step.recapTable.rows.length
          ? step.recapTable.rows.map((row, i) => pickList(tr.recapTable!.rows![i], row))
          : step.recapTable.rows,
    },
    diagramNote: pick(tr.diagramNote, step.diagramNote),
    why: pick(tr.why, step.why),
    whenNotToUse: pick(tr.whenNotToUse, step.whenNotToUse),
    commonMistake: pick(tr.commonMistake, step.commonMistake),
    infoCard: step.infoCard && {
      title: pick(tr.infoCard?.title, step.infoCard.title),
      rows: step.infoCard.rows.map((row, i) => ({
        ...row,
        label: pick(tr.infoCard?.rows?.[i]?.label, row.label),
        value: pick(tr.infoCard?.rows?.[i]?.value, row.value),
      })),
    },
    nodes: step.nodes.map((node) => {
      const common = tr.allNodes?.[node.id]
      const own = tr.nodes?.[node.id]
      if (!common && !own) return node
      // Lo del paso gana sobre lo común de la lección, campo a campo
      const n: NodeTranslation = {
        ...common,
        ...own,
        inspector: { ...common?.inspector, ...own?.inspector },
      }
      return {
        ...node,
        label: pick(n.label, node.label),
        sublabel: pick(n.sublabel, node.sublabel),
        badge: pick(n.badge, node.badge),
        inspector: node.inspector && {
          role: pick(n.inspector?.role, node.inspector.role),
          analogy: pick(n.inspector?.analogy, node.inspector.analogy),
          samplePayload: pick(n.inspector?.samplePayload, node.inspector.samplePayload),
        },
      }
    }),
    edges: step.edges.map((edge) => {
      const common = tr.allEdges?.[edge.id]
      const own = tr.edges?.[edge.id]
      if (!common && !own) return edge
      const e: EdgeTranslation = { ...common, ...own }
      return { ...edge, label: pick(e.label, edge.label), payloadPreview: pick(e.payloadPreview, edge.payloadPreview) }
    }),
    hudPills: step.hudPills.map((pill, i) => ({
      ...pill,
      label: pick(tr.hudPills?.[i]?.label, pill.label),
      value: pick(tr.hudPills?.[i]?.value, pill.value),
    })),
  }
}

export function localizeLesson(lesson: Lesson, tr: LessonTranslation | undefined): Lesson {
  if (!tr) return lesson
  return {
    ...lesson,
    title: pick(tr.title, lesson.title),
    summary: pick(tr.summary, lesson.summary),
    youWillLearn: pickList(tr.youWillLearn, lesson.youWillLearn),
    mission: lesson.mission && {
      ...lesson.mission,
      title: pick(tr.mission?.title, lesson.mission.title),
      goalText: pick(tr.mission?.goalText, lesson.mission.goalText),
      hint: pick(tr.mission?.hint, lesson.mission.hint),
    },
    steps: lesson.steps.map((step) =>
      localizeStep(step, { allNodes: tr.nodes, allEdges: tr.edges, ...tr.steps?.[step.id] }),
    ),
    references: lesson.references?.map((ref, i) => ({
      ...ref,
      title: pick(tr.references?.[i]?.title, ref.title),
      note: pick(tr.references?.[i]?.note, ref.note),
    })),
  }
}

const cache = new WeakMap<Lesson, { key: string; value: Lesson }>()

/**
 * Hook para mostrar lecciones en el idioma elegido: `const localize = useLessonLocalizer()`
 * y luego `localize(lesson)`. Devuelve la misma lección si no hay traducción.
 */
export function useLessonLocalizer(): (lesson: Lesson) => Lesson {
  const locale = useLocaleStore((s) => s.locale)
  const version = useLocaleStore((s) => s.contentVersion)

  useEffect(() => {
    void ensureLessonTranslations(locale)
  }, [locale])

  return useCallback(
    (lesson: Lesson) => {
      if (locale === 'es') return lesson
      const tr = loaded[locale]?.[lesson.id]
      if (!tr) return lesson
      const key = `${locale}:${version}`
      const hit = cache.get(lesson)
      if (hit && hit.key === key) return hit.value
      const value = localizeLesson(lesson, tr)
      cache.set(lesson, { key, value })
      return value
    },
    [locale, version],
  )
}

/** Niveles y módulos del curso en el idioma elegido (fallback al español campo a campo). */
export function useLocalizedCurriculum(): {
  level: (level: CourseLevel) => CourseLevel
  module: (mod: CourseModule) => CourseModule
} {
  const locale = useLocaleStore((s) => s.locale)
  return useMemo(() => {
    if (locale === 'es') return { level: (l) => l, module: (m) => m }
    const tr = CURRICULUM[locale]
    return {
      level: (level) => {
        const l = tr.levels[level.id]
        if (!l) return level
        return {
          ...level,
          badge: pick(l.badge, level.badge),
          title: pick(l.title, level.title),
          subtitle: pick(l.subtitle, level.subtitle),
          recommendedNote: pick(l.recommendedNote, level.recommendedNote),
        }
      },
      module: (mod) => {
        const m = tr.modules[mod.id]
        if (!m) return mod
        return { ...mod, title: pick(m.title, mod.title), shortDesc: pick(m.shortDesc, mod.shortDesc) }
      },
    }
  }, [locale])
}
