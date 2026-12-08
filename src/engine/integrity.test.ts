import { describe, expect, it } from 'vitest'
import { AI_AUDIT_CASES, PRACTICE_CHALLENGES } from '../data/challenges'
import { COURSE_LEVELS, getAvailableLessons } from '../data/curriculum'
import { GLOSSARY_KEYS } from '../data/glossary'
import { REFERENCE_SECTIONS } from '../data/referenceTables'
import { DEFAULT_SIM_PARAMS, type ProtocolType, runSimulation } from './simulator'
import { buildHashRoute, parseHashRoute } from '../utils/hashRouter'
import { shouldIgnoreLessonShortcut } from '../utils/keyboard'
import { getRenderedTheme } from '../utils/theme'

describe('Lauren Layer-2 Project Integrity & Regression Suite', () => {
  it('defaults to light theme when no color-scheme override is stored', () => {
    expect(getRenderedTheme()).toBe('light')
  })

  it('round-trips hash routes for every available lesson and step', () => {
    const lessons = getAvailableLessons()
    expect(lessons.length).toBeGreaterThanOrEqual(28)
    expect(GLOSSARY_KEYS.length).toBeGreaterThanOrEqual(70)

    for (const lesson of lessons) {
      lesson.steps.forEach((_step, idx) => {
        const hash = buildHashRoute('learn', lesson.id, idx)
        const parsed = parseHashRoute(hash)
        expect(parsed).toEqual({
          view: 'learn',
          lessonId: lesson.id,
          stepIndex: idx,
        })
      })
    }

    expect(parseHashRoute('#/mapa')).toEqual({ view: 'roadmap' })
    expect(parseHashRoute('#/practica')).toEqual({ view: 'practice' })
    expect(parseHashRoute('#/laboratorio')).toEqual({ view: 'lab' })
    expect(parseHashRoute('#/referencia')).toEqual({ view: 'cheatsheets' })
    expect(parseHashRoute('#/chuletas')).toEqual({ view: 'cheatsheets' })
    expect(buildHashRoute('cheatsheets', '', 0)).toBe('#/referencia')
  })

  it('validates all 18 Reference tables have aligned columns and beginner definitions', () => {
    expect(REFERENCE_SECTIONS.length).toBe(18)
    for (const sec of REFERENCE_SECTIONS) {
      expect(sec.rows.length, `${sec.id} must have rows`).toBeGreaterThanOrEqual(5)
      for (const row of sec.rows) {
        expect(
          row.cells.length,
          `${sec.id}/${row.term} cell count must match headers - 1`,
        ).toBe(sec.headers.length - 1)
        if (!sec.useRichTextInFirstCol) {
          expect(
            row.brief?.trim().length ?? 0,
            `${sec.id}/${row.term} must include a beginner brief definition`,
          ).toBeGreaterThanOrEqual(15)
        }
      }
    }
  })

  it('protects Radix sliders, form fields, and focused buttons from global lesson shortcuts', () => {
    expect(shouldIgnoreLessonShortcut({ tagName: 'INPUT' }, 'ArrowRight')).toBe(true)
    expect(shouldIgnoreLessonShortcut({ tagName: 'TEXTAREA' }, 'r')).toBe(true)
    expect(shouldIgnoreLessonShortcut({ tagName: 'DIV', isContentEditable: true }, ' ')).toBe(true)
    expect(
      shouldIgnoreLessonShortcut(
        { tagName: 'SPAN', getAttribute: (n) => (n === 'role' ? 'slider' : null) },
        'ArrowLeft',
      ),
    ).toBe(true)
    expect(
      shouldIgnoreLessonShortcut(
        { tagName: 'SPAN', closest: (s) => (s === '[role="slider"]' ? {} : null) },
        'ArrowRight',
      ),
    ).toBe(true)
    expect(shouldIgnoreLessonShortcut({ tagName: 'BUTTON' }, ' ')).toBe(true)
    expect(shouldIgnoreLessonShortcut({ tagName: 'BUTTON' }, 'ArrowRight')).toBe(false)
    expect(shouldIgnoreLessonShortcut({ tagName: 'DIV' }, 'ArrowRight')).toBe(false)
    expect(shouldIgnoreLessonShortcut(null, ' ')).toBe(false)
  })

  it('validates 4th-semester roadmap filter and entry lesson route', () => {
    const recommended = getAvailableLessons().filter((l) => l.recommended4thSem)
    expect(recommended.length).toBeGreaterThanOrEqual(4)
    const coveredLevels = new Set(recommended.map((l) => l.levelId))
    expect(coveredLevels.size).toBeGreaterThanOrEqual(2)
    expect(COURSE_LEVELS.length).toBe(4)
    expect(parseHashRoute('#/como-viaja-una-peticion/1')).toEqual({
      view: 'learn',
      lessonId: 'como-viaja-una-peticion',
      stepIndex: 0,
    })
  })

  it('guarantees every available lesson has complete pedagogical structure and valid choreography edges', () => {
    for (const lesson of getAvailableLessons()) {
      expect(lesson.steps.length, `${lesson.id} must have >= 3 steps`).toBeGreaterThanOrEqual(3)
      expect(lesson.youWillLearn.length, `${lesson.id} needs learning objectives`).toBeGreaterThanOrEqual(3)
      expect(lesson.mission, `${lesson.id} needs an active-recall mini-mission`).toBeDefined()

      for (const step of lesson.steps) {
        expect(step.paragraphs.length, `${lesson.id}/${step.id} needs prose`).toBeGreaterThanOrEqual(1)
        expect(step.hudPills.length, `${lesson.id}/${step.id} needs HUD pills`).toBeGreaterThanOrEqual(1)
        expect(step.nodes.length, `${lesson.id}/${step.id} needs diagram nodes`).toBeGreaterThanOrEqual(2)

        const nodeIds = new Set(step.nodes.map((n) => n.id))
        const edgeIds = new Set(step.edges.map((e) => e.id))

        for (const edge of step.edges) {
          expect(nodeIds.has(edge.from), `${lesson.id}/${step.id} missing edge.from ${edge.from}`).toBe(true)
          expect(nodeIds.has(edge.to), `${lesson.id}/${step.id} missing edge.to ${edge.to}`).toBe(true)
        }

        if (step.sequence) {
          for (const hop of step.sequence) {
            expect(edgeIds.has(hop.edgeId), `${lesson.id}/${step.id} sequence references unknown edge ${hop.edgeId}`).toBe(true)
          }
        }
      }
    }
  })

  it('proves every lesson mini-mission starts unsolved and is genuinely solvable via real controls', () => {
    const protocols: ProtocolType[] = ['REST', 'gRPC', 'GraphQL', 'WebSocket']
    const qpsGrid = [300, 500, 900, 1100, 1300, 1500, 2000]
    const replicaGrid = [1, 2, 3, 4, 6]

    for (const lesson of getAvailableLessons()) {
      const mission = lesson.mission!
      const startParams = { ...DEFAULT_SIM_PARAMS, ...mission.initialSim }
      const startRes = runSimulation(startParams)
      expect(
        mission.evaluate(startParams, startRes).passed,
        `${lesson.id} mini-mission must start unsolved (false)`,
      ).toBe(false)

      // Misiones con palancas del tema: el parche declarado debe resolverla y cada palanca debe ser NECESARIA
      if (mission.solutionHintPatch) {
        const allowed = new Set<string>(['qps', 'replicas', 'cacheEnabled', 'cacheTtlSec', 'nodeFailure', 'protocol', ...(mission.levers ?? [])])
        for (const key of Object.keys(mission.solutionHintPatch)) {
          expect(allowed.has(key), `${lesson.id} solutionHintPatch uses control "${key}" not shown in the UI`).toBe(true)
        }
        const solved = { ...startParams, ...mission.solutionHintPatch }
        expect(
          mission.evaluate(solved, runSimulation(solved)).passed,
          `${lesson.id} mini-mission MUST be solvable with its solutionHintPatch`,
        ).toBe(true)
        for (const lever of mission.levers ?? []) {
          const withoutLever = { ...solved, [lever]: false }
          expect(
            mission.evaluate(withoutLever, runSimulation(withoutLever)).passed,
            `${lesson.id} topic lever "${lever}" must be necessary to pass the mission`,
          ).toBe(false)
        }
        continue
      }

      // Search user-accessible control space to prove a valid solution exists
      let solvable = false
      outer: for (const cacheEnabled of [false, true]) {
        for (const nodeFailure of [false, true]) {
          for (const protocol of protocols) {
            for (const replicas of replicaGrid) {
              for (const qps of [startParams.qps, ...qpsGrid]) {
                const candidate = {
                  ...startParams,
                  qps,
                  replicas,
                  cacheEnabled,
                  nodeFailure,
                  protocol,
                }
                const res = runSimulation(candidate)
                if (mission.evaluate(candidate, res).passed) {
                  solvable = true
                  break outer
                }
              }
            }
          }
        }
      }

      expect(solvable, `${lesson.id} mini-mission MUST be solvable with real UI controls`).toBe(true)
    }
  })

  it('proves all 12 Practice challenges start unsolved, are provably solvable, and AI Audit cases are valid', () => {
    expect(PRACTICE_CHALLENGES.length).toBe(12)
    expect(AI_AUDIT_CASES.length).toBe(20)

    for (const challenge of PRACTICE_CHALLENGES) {
      const startRes = runSimulation(challenge.initialParams)
      expect(
        challenge.check(challenge.initialParams, startRes).passed,
        `${challenge.id} must start unsolved`,
      ).toBe(false)

      expect(challenge.predictionOptions.length).toBeGreaterThanOrEqual(3)
      expect(challenge.correctPredictionIndex).toBeGreaterThanOrEqual(0)
      expect(challenge.correctPredictionIndex).toBeLessThan(challenge.predictionOptions.length)

      const solvedParams = {
        ...challenge.initialParams,
        ...challenge.solutionHintPatch,
      }
      const solvedRes = runSimulation(solvedParams)
      expect(
        challenge.check(solvedParams, solvedRes).passed,
        `${challenge.id} MUST be solvable with its real UI control patch`,
      ).toBe(true)
    }

    for (const audit of AI_AUDIT_CASES) {
      expect(audit.options.length).toBeGreaterThanOrEqual(3)
      expect(audit.correctIndex).toBeGreaterThanOrEqual(0)
      expect(audit.correctIndex).toBeLessThan(audit.options.length)
      expect(audit.aiCode.trim().length).toBeGreaterThan(20)
    }
  })
})
