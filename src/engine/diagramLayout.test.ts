import { describe, expect, it } from 'vitest'
import { PRACTICE_CHALLENGES } from '../data/challenges'
import { getAvailableLessons } from '../data/curriculum'
import { type Rect, rectsOverlap, solveDiagramLayout } from './diagramLayout'
import { runSimulation } from './simulator'

describe('Isometric Diagram AABB Anti-Collision Layout Engine', () => {
  it('places bidirectional edges on strictly opposite sides (POST /pedidos vs 201 Created regression)', () => {
    const restLesson = getAvailableLessons().find((l) => l.id === 'rest-y-http')
    expect(restLesson).toBeDefined()
    const step1 = restLesson!.steps[0]
    const layout = solveDiagramLayout(step1.nodes, step1.edges)

    const reqEdge = layout.edges.find((e) => e.edge.id === 'e1')
    const resEdge = layout.edges.find((e) => e.edge.id === 'e3')
    expect(reqEdge?.labelBox).not.toBeNull()
    expect(resEdge?.labelBox).not.toBeNull()

    // One must be above the horizontal axis and the other below (opposite sides)
    expect(reqEdge!.control.y).not.toBe(resEdge!.control.y)
    const midY = step1.nodes[0].y
    expect((reqEdge!.control.y - midY) * (resEdge!.control.y - midY)).toBeLessThan(0)
    expect(rectsOverlap(reqEdge!.labelBox!, resEdge!.labelBox!, 2)).toBe(false)
  })

  it('guarantees ZERO overlapping edge labels, node badges, captions, or node bodies across ALL 23 lesson steps', () => {
    const lessons = getAvailableLessons()
    expect(lessons.length).toBeGreaterThanOrEqual(23)

    let checkedSteps = 0
    for (const lesson of lessons) {
      expect(lesson.steps.length).toBeGreaterThan(0)
      for (const step of lesson.steps) {
        checkedSteps += 1
        // Verify both static layout AND live What-If dynamic CPU/HIT badge layout
        const liveBadges: Record<string, string> = {}
        for (const n of step.nodes) {
          if (n.kind === 'api' || n.kind === 'service') liveBadges[n.id] = 'CPU 94%'
          else if (n.kind === 'db') liveBadges[n.id] = 'CPU 88%'
          else if (n.kind === 'cache') liveBadges[n.id] = 'HIT 82%'
        }

        for (const mode of [
          { name: 'static', layout: solveDiagramLayout(step.nodes, step.edges) },
          { name: 'what-if', layout: solveDiagramLayout(step.nodes, step.edges, liveBadges) },
        ]) {
          const layout = mode.layout
          const placedLabels: Array<{ id: string; box: Rect }> = []
          const fixedBodies: Array<{ id: string; box: Rect }> = []

          for (const rn of layout.nodes) {
            fixedBodies.push({ id: `body:${rn.node.id}`, box: rn.bodyBox })
            fixedBodies.push({ id: `cap:${rn.node.id}`, box: rn.captionBox })
            if (rn.badgeBox) {
              placedLabels.push({ id: `badge:${rn.node.id}`, box: rn.badgeBox })
            }
          }

          for (const re of layout.edges) {
            if (re.labelBox) {
              placedLabels.push({ id: `edge:${re.edge.id}`, box: re.labelBox })
            }
          }

          for (let i = 0; i < placedLabels.length; i++) {
            for (let j = i + 1; j < placedLabels.length; j++) {
              const a = placedLabels[i]
              const b = placedLabels[j]
              expect(
                rectsOverlap(a.box, b.box, 1),
                `Overlap (${mode.name}) in ${lesson.id}/${step.id} between ${a.id} and ${b.id}`,
              ).toBe(false)
            }

            for (const body of fixedBodies) {
              expect(
                rectsOverlap(placedLabels[i].box, body.box, 1),
                `Overlap (${mode.name}) in ${lesson.id}/${step.id} between ${placedLabels[i].id} and ${body.id}`,
              ).toBe(false)
            }
          }
        }
      }
    }
    expect(checkedSteps).toBeGreaterThanOrEqual(85)
  })

  it('guarantees ZERO overlapping labels or badges across ALL 12 Practice 3D topologies (initial + solved)', () => {
    expect(PRACTICE_CHALLENGES.length).toBe(12)
    for (const challenge of PRACTICE_CHALLENGES) {
      const states = [
        { name: 'initial', params: challenge.initialParams },
        { name: 'solved', params: { ...challenge.initialParams, ...challenge.solutionHintPatch } },
      ]

      for (const st of states) {
        const res = runSimulation(st.params)
        const topo = challenge.buildTopology(st.params, res)
        const layout = solveDiagramLayout(topo.nodes, topo.edges)

        const placedLabels: Array<{ id: string; box: Rect }> = []
        const fixedBodies: Array<{ id: string; box: Rect }> = []

        for (const rn of layout.nodes) {
          fixedBodies.push({ id: `body:${rn.node.id}`, box: rn.bodyBox })
          fixedBodies.push({ id: `cap:${rn.node.id}`, box: rn.captionBox })
          if (rn.badgeBox) placedLabels.push({ id: `badge:${rn.node.id}`, box: rn.badgeBox })
        }
        for (const re of layout.edges) {
          if (re.labelBox) placedLabels.push({ id: `edge:${re.edge.id}`, box: re.labelBox })
        }

        for (let i = 0; i < placedLabels.length; i++) {
          for (let j = i + 1; j < placedLabels.length; j++) {
            expect(
              rectsOverlap(placedLabels[i].box, placedLabels[j].box, 1),
              `Overlap (${st.name}) in ${challenge.id} between ${placedLabels[i].id} and ${placedLabels[j].id}`,
            ).toBe(false)
          }
          for (const body of fixedBodies) {
            expect(
              rectsOverlap(placedLabels[i].box, body.box, 1),
              `Overlap (${st.name}) in ${challenge.id} between ${placedLabels[i].id} and ${body.id}`,
            ).toBe(false)
          }
        }
      }
    }
  })
})
