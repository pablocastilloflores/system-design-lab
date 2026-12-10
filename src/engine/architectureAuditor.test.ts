import { describe, expect, it } from 'vitest'
import { auditWhiteboard, buildWhiteboardDiagram } from './architectureAuditor'

describe('Whiteboard Architecture Auditor', () => {
  it('flags SPOFs and low score for a naive single-node MVP', () => {
    const report = auditWhiteboard(['client', 'api-1', 'db-primary'], {
      rateLimit: false,
      idempotencyKey: false,
      circuitBreaker: false,
      multiAZ: false,
    })
    expect(report.criticalCount).toBeGreaterThanOrEqual(2)
    expect(report.grade).toBe('Frágil (SPOF)')
    expect(report.findings.some((f) => f.id === 'spof-api')).toBe(true)
    expect(report.findings.some((f) => f.id === 'spof-db')).toBe(true)
  })

  it('awards 100/100 Producción Senior when all resilience layers and policies are enabled', () => {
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
    const report = auditWhiteboard([...nodes], policies)
    expect(report.criticalCount).toBe(0)
    expect(report.score).toBe(100)
    expect(report.grade).toBe('Producción Senior')

    const diagram = buildWhiteboardDiagram([...nodes], policies)
    expect(diagram.nodes.length).toBe(nodes.length)
    expect(diagram.edges.length).toBeGreaterThan(5)
  })
})
