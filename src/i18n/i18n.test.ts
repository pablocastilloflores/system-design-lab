import { describe, expect, it } from 'vitest'
import { LEVER_META } from '../data/challenges'
import { COURSE_LEVELS, COURSE_MODULES, LESSONS, getLessonById } from '../data/curriculum'
import type { StepTag } from '../data/types'
import { DEFAULT_SIM_PARAMS, runSimulation } from '../engine/simulator'
import { localizeLesson } from './content'
import { EN_CURRICULUM } from './content/en/curriculum'
import { EN } from './en'
import { translate } from './translate'

/** Código fuente de la app (sin tests ni traducciones de contenido), como texto. */
const SOURCE_FILES = import.meta.glob<string>(
  ['../**/*.{ts,tsx}', '!../**/*.test.ts', '!./*.ts', '!./content/**', '!../data/lessonsV2/**', '!../data/glossaryV2/**'],
  { query: '?raw', import: 'default', eager: true },
)

/** Textos fuente: t('…'), tNow('…'), msg('…') y `source: '…'` (diagnósticos del simulador). */
function extractSourceStrings(code: string): string[] {
  const found: string[] = []
  const pattern = /(?:\b(?:t|tNow|msg)\(\s*|\bsource:\s*)'((?:[^'\\\n]|\\.)*)'/g
  let match: RegExpExecArray | null
  while ((match = pattern.exec(code)) !== null) found.push(match[1].replace(/\\'/g, "'"))
  return found
}

function placeholders(text: string): string[] {
  return [...text.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort()
}

describe('i18n · interfaz en inglés', () => {
  const sources = new Map<string, string>()
  for (const [file, code] of Object.entries(SOURCE_FILES)) {
    for (const text of extractSourceStrings(code)) sources.set(text, file)
  }

  it('encuentra los textos marcados de la interfaz', () => {
    expect(sources.size).toBeGreaterThan(250)
  })

  it('cada t()/msg() del código tiene traducción al inglés', () => {
    const missing = [...sources.entries()]
      .filter(([text]) => !(text in EN))
      .map(([text, file]) => `${file}: ${text}`)
    expect(missing, `Faltan en src/i18n/en.ts:\n${missing.join('\n')}`).toEqual([])
  })

  it('las traducciones conservan las mismas variables {…} y no están vacías', () => {
    for (const [source, english] of Object.entries(EN)) {
      expect(english.trim().length, source).toBeGreaterThan(0)
      expect(placeholders(english), `Variables distintas en: ${source}`).toEqual(placeholders(source))
    }
  })

  it('traduce etiquetas que llegan desde datos (palancas, dificultad, etiquetas de paso, confianza)', () => {
    const dataLabels = [
      ...Object.values(LEVER_META).flatMap((m) => [m.label, m.desc]),
      'Principiante',
      'Intermedio',
      'Avanzado',
      ...(['CONTEXTO', 'PROBLEMA', 'SOLUCIÓN', 'TÉCNICA', 'CLAVE', 'RESUMEN'] satisfies StepTag[]),
      'alta',
      'media',
      'baja',
    ]
    const missing = dataLabels.filter((label) => !(label in EN))
    expect(missing).toEqual([])
  })

  it('traduce los diagnósticos del simulador sin cambiar el texto en español', () => {
    const scenarios = [
      DEFAULT_SIM_PARAMS,
      { ...DEFAULT_SIM_PARAMS, qps: 3800 },
      { ...DEFAULT_SIM_PARAMS, qps: 2000, replicas: 1, protocol: 'GraphQL' as const },
      { ...DEFAULT_SIM_PARAMS, nodeFailure: true, replicas: 3 },
      { ...DEFAULT_SIM_PARAMS, nodeFailure: true, replicas: 1 },
      { ...DEFAULT_SIM_PARAMS, cacheEnabled: true },
    ]
    for (const params of scenarios) {
      const { insight } = runSimulation(params)
      for (const key of ['title', 'summary', 'reason', 'tip'] as const) {
        const text = insight.texts[key]
        expect(translate('es', text.source, text.vars)).toBe(insight[key])
        expect(EN[text.source], text.source).toBeTruthy()
      }
    }
  })

  it('usa el español como respaldo y rellena variables', () => {
    expect(translate('en', 'Texto que no existe en el catálogo')).toBe('Texto que no existe en el catálogo')
    expect(translate('es', 'Paso {n} de {total}', { n: 2, total: 5 })).toBe('Paso 2 de 5')
    expect(translate('en', 'Paso {n} de {total}', { n: 2, total: 5 })).toBe('Step 2 of 5')
  })
})

describe('i18n · contenido traducido', () => {
  it('niveles y módulos traducidos existen en el curso', () => {
    const levelIds = new Set(COURSE_LEVELS.map((l) => l.id))
    const moduleIds = new Set(COURSE_MODULES.map((m) => m.id))
    for (const id of Object.keys(EN_CURRICULUM.levels)) expect(levelIds.has(Number(id)), `nivel ${id}`).toBe(true)
    for (const id of Object.keys(EN_CURRICULUM.modules)) expect(moduleIds.has(id), `módulo ${id}`).toBe(true)
  })

  const translations = import.meta.glob<{ default: import('./contentTypes').LessonTranslation }>(
    './content/en/lessons/*.ts',
    { eager: true },
  )

  it('cada traducción de lección corresponde a una lección del curso', () => {
    expect(Object.keys(translations).length).toBeGreaterThanOrEqual(1)
    for (const path of Object.keys(translations)) {
      const id = path.split('/').pop()!.replace(/\.ts$/, '')
      expect(LESSONS.some((l) => l.id === id), `No existe la lección ${id}`).toBe(true)
    }
  })

  it('aplicar una traducción cambia solo textos: misma estructura, diagramas y simulador', () => {
    for (const [path, mod] of Object.entries(translations)) {
      const id = path.split('/').pop()!.replace(/\.ts$/, '')
      const original = getLessonById(id)
      const english = localizeLesson(original, mod.default)
      expect(english.id).toBe(original.id)
      expect(english.title).not.toBe(original.title)
      expect(english.steps.map((s) => s.id)).toEqual(original.steps.map((s) => s.id))
      english.steps.forEach((step, i) => {
        const src = original.steps[i]
        expect(step.nodes.map((n) => [n.id, n.kind, n.x, n.y])).toEqual(src.nodes.map((n) => [n.id, n.kind, n.x, n.y]))
        expect(step.edges.map((e) => [e.id, e.from, e.to])).toEqual(src.edges.map((e) => [e.id, e.from, e.to]))
        expect(step.paragraphs.length).toBe(src.paragraphs.length)
        expect(step.sequence).toBe(src.sequence)
        expect(step.simPreset).toBe(src.simPreset)
      })
      expect(english.mission?.evaluate).toBe(original.mission?.evaluate)
      expect(english.defaultSim).toBe(original.defaultSim)
    }
  })

  it('los textos comunes de nodos se combinan con los del paso', () => {
    const original = getLessonById('como-viaja-una-peticion')
    const english = localizeLesson(original, {
      nodes: { client: { label: 'Client' } },
      steps: { [original.steps[0].id]: { nodes: { client: { sublabel: 'Only sublabel' } } } },
    })
    const client = english.steps[0].nodes.find((n) => n.id === 'client')!
    expect(client.label).toBe('Client')
    expect(client.sublabel).toBe('Only sublabel')
    expect(english.steps[1].nodes.find((n) => n.id === 'client')!.label).toBe('Client')
  })

  it('una traducción parcial deja el resto en español', () => {
    const original = getLessonById('como-viaja-una-peticion')
    const partial = localizeLesson(original, { title: 'Only the title' })
    expect(partial.title).toBe('Only the title')
    expect(partial.summary).toBe(original.summary)
    expect(partial.steps[0].paragraphs).toEqual(original.steps[0].paragraphs)
    const wrongLength = localizeLesson(original, {
      steps: { [original.steps[0].id]: { paragraphs: ['solo uno', 'y otro', 'y otro más', 'x', 'y', 'z', 'w'].slice(0, original.steps[0].paragraphs.length + 1) } },
    })
    expect(wrongLength.steps[0].paragraphs).toEqual(original.steps[0].paragraphs)
  })
})
