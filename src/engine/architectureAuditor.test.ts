import { describe, expect, it } from 'vitest'
import { auditWhiteboard, buildWhiteboardDiagram } from './architectureAuditor'

describe('Whiteboard Architecture Auditor', () => {
  it('flags SPOFs and low score for a naive single-node MVP under scale stage', () => {
    const report = auditWhiteboard(
      ['client', 'api-1', 'db-primary'],
      {
        rateLimit: false,
        idempotencyKey: false,
        circuitBreaker: false,
        multiAZ: false,
      },
      'scale',
    )
    expect(report.criticalCount).toBeGreaterThanOrEqual(2)
    expect(report.grade).toBe('Desalineado / Riesgo')
    expect(report.findings.some((f) => f.id === 'spof-api')).toBe(true)
    expect(report.findings.some((f) => f.id === 'spof-db')).toBe(true)
  })

  it('rewards lean architecture in MVP stage and warns on premature over-engineering', () => {
    const leanMvp = auditWhiteboard(
      ['client', 'auth', 'api-1', 'db-primary'],
      { rateLimit: true, idempotencyKey: false, circuitBreaker: false, multiAZ: false },
      'mvp',
    )
    expect(leanMvp.score).toBe(100)
    expect(leanMvp.complexity).toBe('Baja')
    expect(leanMvp.overEngineeringCount).toBe(0)

    const bloatedMvp = auditWhiteboard(
      ['client', 'lb', 'api-1', 'api-2', 'queue', 'db-primary', 'db-replica'],
      { rateLimit: true, idempotencyKey: true, circuitBreaker: true, multiAZ: true },
      'mvp',
    )
    expect(bloatedMvp.overEngineeringCount).toBeGreaterThan(0)
    expect(bloatedMvp.findings.some((f) => f.id === 'yagni-overengineering')).toBe(true)
  })

  it('awards 100/100 in scale stage when all resilience layers and policies are enabled', () => {
    const nodes = [
      'client',
      'cdn',
      'lb',
      'auth',
      'api-1',
      'api-2',
      'cache',
      'queue',
      'db-primary',
      'db-replica',
      'otel',
    ] as const
    const policies = {
      rateLimit: true,
      idempotencyKey: true,
      circuitBreaker: true,
      multiAZ: true,
    }
    const report = auditWhiteboard([...nodes], policies, 'scale')
    expect(report.criticalCount).toBe(0)
    expect(report.score).toBe(100)
    expect(report.grade).toBe('Adecuado a la etapa')
    expect(report.estimatedMonthlyUsd).toBeGreaterThan(300)

    const diagram = buildWhiteboardDiagram([...nodes], policies)
    expect(diagram.nodes.length).toBe(nodes.length)
    expect(diagram.edges.length).toBeGreaterThan(5)
  })
})
