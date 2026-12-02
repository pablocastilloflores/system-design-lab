#!/usr/bin/env node
/**
 * Experimento 03: Generador de carga HTTP y ficha de benchmark reproducible
 * Sigue la Sección 3.2 del currículo System Design 2025–2026:
 * registra fecha, máquina, versión, carga ofrecida vs completada, errores y p50/p95/p99.
 *
 * Uso (cero dependencias externas, Node 20+):
 *   node lab-local/scripts/load-bench.mjs --self-test
 *   node lab-local/scripts/load-bench.mjs --url=http://localhost:5173/ --requests=200 --concurrency=20
 */

import http from 'node:http'
import os from 'node:os'
import { performance } from 'node:perf_hooks'

function parseArgs(argv) {
  const opts = {
    url: '',
    requests: 120,
    warmup: 20,
    concurrency: 12,
    selfTest: false,
  }
  for (const arg of argv) {
    if (arg === '--self-test') opts.selfTest = true
    else if (arg.startsWith('--url=')) opts.url = arg.slice('--url='.length)
    else if (arg.startsWith('--requests=')) opts.requests = Math.max(10, Number(arg.split('=')[1]) || 120)
    else if (arg.startsWith('--warmup=')) opts.warmup = Math.max(0, Number(arg.split('=')[1]) || 20)
    else if (arg.startsWith('--concurrency=')) opts.concurrency = Math.max(1, Number(arg.split('=')[1]) || 12)
  }
  return opts
}

function percentile(sorted, p) {
  if (sorted.length === 0) return 0
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1)
  return Number(sorted[idx].toFixed(2))
}

async function runBatch(url, count, concurrency) {
  const latencies = []
  let completed = 0
  let errors = 0
  let cursor = 0

  async function worker() {
    while (cursor < count) {
      const myIdx = cursor++
      if (myIdx >= count) break
      const t0 = performance.now()
      try {
        const res = await fetch(url)
        await res.arrayBuffer()
        const dt = performance.now() - t0
        if (res.ok) {
          completed += 1
          latencies.push(dt)
        } else {
          errors += 1
        }
      } catch {
        errors += 1
      }
    }
  }

  const tStart = performance.now()
  await Promise.all(Array.from({ length: Math.min(concurrency, count) }, () => worker()))
  const durationMs = performance.now() - tStart
  latencies.sort((a, b) => a - b)

  return {
    offered: count,
    completed,
    errors,
    durationMs: Number(durationMs.toFixed(1)),
    rps: Number(((completed / Math.max(1, durationMs)) * 1000).toFixed(1)),
    errorRatePct: Number(((errors / Math.max(1, count)) * 100).toFixed(2)),
    p50Ms: percentile(latencies, 50),
    p95Ms: percentile(latencies, 95),
    p99Ms: percentile(latencies, 99),
    maxMs: latencies.length ? Number(latencies[latencies.length - 1].toFixed(2)) : 0,
  }
}

async function startSelfTestServer() {
  const server = http.createServer((_req, res) => {
    // Simula un endpoint rápido con cola ocasional (5% tarda ~25ms)
    const jitter = Math.random() < 0.05 ? 25 : 2
    setTimeout(() => {
      res.writeHead(200, { 'Content-Type': 'application/json' })
      res.end(JSON.stringify({ ok: true, ts: Date.now() }))
    }, jitter)
  })
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
  const address = server.address()
  return { server, url: `http://127.0.0.1:${address.port}/health` }
}

const opts = parseArgs(process.argv.slice(2))
let tempServer = null
let targetUrl = opts.url

if (opts.selfTest || !targetUrl) {
  const started = await startSelfTestServer()
  tempServer = started.server
  targetUrl = started.url
}

try {
  if (opts.warmup > 0) {
    await runBatch(targetUrl, opts.warmup, Math.min(opts.concurrency, opts.warmup))
  }

  const metrics = await runBatch(targetUrl, opts.requests, opts.concurrency)
  const cpus = os.cpus()

  const benchmarkRecord = {
    tipo_dato: 'medición_local_reproducible',
    fecha_iso: new Date().toISOString(),
    software: {
      runtime: `Node.js ${process.version}`,
      os: `${os.platform()} ${os.release()} (${os.arch()})`,
    },
    hardware: {
      cpu: (cpus[0]?.model ?? 'desconocido').trim(),
      nucleos: cpus.length,
      ram_gb: Number((os.totalmem() / 1024 ** 3).toFixed(1)),
    },
    escenario: {
      url: targetUrl,
      modo: opts.selfTest || !opts.url ? 'self-test local loopback' : 'endpoint objetivo',
      calentamiento_reqs: opts.warmup,
      concurrencia: opts.concurrency,
    },
    resultados: {
      carga_ofrecida: metrics.offered,
      carga_completada: metrics.completed,
      errores: metrics.errors,
      tasa_errores_pct: metrics.errorRatePct,
      duracion_ms: metrics.durationMs,
      throughput_rps: metrics.rps,
      latencia_ms: {
        p50: metrics.p50Ms,
        p95: metrics.p95Ms,
        p99: metrics.p99Ms,
        max: metrics.maxMs,
      },
    },
  }

  console.log('\n=== Ficha de Benchmark Reproducible (Sección 3.2) ===')
  console.log(JSON.stringify(benchmarkRecord, null, 2))
} finally {
  if (tempServer) {
    tempServer.close()
  }
}
