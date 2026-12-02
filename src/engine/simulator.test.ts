import { describe, expect, it } from 'vitest'
import { runSimulation, type SimulationParams } from './simulator'

const baseParams: SimulationParams = {
  qps: 400,
  replicas: 2,
  cacheEnabled: false,
  cacheTtlSec: 60,
  nodeFailure: false,
  protocol: 'REST',
}

describe('What-If Simulation Engine', () => {
  it('stays healthy under moderate load with 2 replicas', () => {
    const result = runSimulation(baseParams)
    expect(result.health).toBe('healthy')
    expect(result.errorRatePct).toBe(0)
    expect(result.healthyReplicas).toBe(2)
    expect(result.p95LatencyMs).toBeGreaterThan(result.p50LatencyMs)
  })

  it('causes a 100% outage when the only replica fails', () => {
    const result = runSimulation({
      ...baseParams,
      replicas: 1,
      nodeFailure: true,
    })
    expect(result.bottleneck).toBe('outage')
    expect(result.health).toBe('critical')
    expect(result.errorRatePct).toBe(100)
    expect(result.healthyReplicas).toBe(0)
  })

  it('absorbs a node failure when replicas >= 2', () => {
    const result = runSimulation({
      ...baseParams,
      replicas: 3,
      nodeFailure: true,
    })
    expect(result.healthyReplicas).toBe(2)
    expect(result.errorRatePct).toBe(0)
    expect(result.bottleneck).not.toBe('outage')
  })

  it('dramatically reduces DB CPU and p95 latency when cache is enabled under heavy load', () => {
    const heavyNoCache = runSimulation({
      ...baseParams,
      qps: 1100,
      replicas: 3,
      cacheEnabled: false,
    })
    const heavyWithCache = runSimulation({
      ...baseParams,
      qps: 1100,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 120,
    })

    expect(heavyNoCache.bottleneck).toBe('database')
    expect(heavyWithCache.dbCpuPct).toBeLessThan(heavyNoCache.dbCpuPct)
    expect(heavyWithCache.p95LatencyMs).toBeLessThan(heavyNoCache.p95LatencyMs)
    expect(heavyWithCache.cacheHitRatePct).toBeGreaterThan(60)
  })

  it('gives gRPC lower latency and API CPU than REST at the same QPS', () => {
    const rest = runSimulation({ ...baseParams, qps: 800, protocol: 'REST' })
    const grpc = runSimulation({ ...baseParams, qps: 800, protocol: 'gRPC' })

    expect(grpc.p95LatencyMs).toBeLessThan(rest.p95LatencyMs)
    expect(grpc.apiCpuPct).toBeLessThan(rest.apiCpuPct)
  })
})
