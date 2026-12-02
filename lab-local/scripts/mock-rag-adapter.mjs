#!/usr/bin/env node
/**
 * Experimento 04: Adaptador RAG + LLM simulado a $0 (sin API keys ni cobros)
 * Basado en las Secciones 2.5, 4.5 y 6.3 del currículo System Design 2025–2026.
 *
 * Demuestra empíricamente 3 invariantes críticos de AI System Design:
 * 1. Aislamiento por organización (ACL filtrado ANTES de construir el contexto del LLM).
 * 2. Clave de caché semántica/respuesta aislada por (tenantId + acl + corpusVersion).
 * 3. Presupuesto por tokens (reserva previa y rechazo HTTP 429 si excede cuota).
 *
 * Uso:
 *   node lab-local/scripts/mock-rag-adapter.mjs
 */

const CORPUS_VERSION = 'v2026.12'
const MODEL_VERSION = 'mock-llm-local-8b'

const DOCUMENTS = [
  {
    id: 'doc-1',
    tenantId: 'org-alpha',
    acl: 'finance',
    text: 'Política salarial confidencial Alpha: bono anual de 18% aprobado para ingeniería.',
  },
  {
    id: 'doc-2',
    tenantId: 'org-alpha',
    acl: 'public',
    text: 'Horario de soporte Alpha: lunes a viernes de 08:00 a 18:00 hora Lima.',
  },
  {
    id: 'doc-3',
    tenantId: 'org-beta',
    acl: 'public',
    text: 'Política salarial Beta: revisión semestral sujeta a metas de equipo.',
  },
]

const responseCache = new Map()
const tenantTokenBudgets = new Map([
  ['org-alpha', { limit: 1500, used: 0 }],
  ['org-beta', { limit: 1500, used: 0 }],
])

function estimateTokens(text) {
  return Math.max(1, Math.ceil(text.length / 4))
}

function buildCacheKey({ tenantId, roles, query }) {
  const aclKey = [...roles].sort().join(',')
  const norm = query.trim().toLowerCase().replace(/\s+/g, ' ')
  return `${tenantId}|${aclKey}|${CORPUS_VERSION}|${MODEL_VERSION}|${norm}`
}

function retrieveAuthorizedDocs({ tenantId, roles, query }) {
  const terms = query.toLowerCase().split(/\W+/).filter((w) => w.length > 3)
  return DOCUMENTS.filter((doc) => {
    // INVARIANTE 1: Filtrar tenant y permisos ANTES de recuperar o pasar contexto al modelo
    const sameTenant = doc.tenantId === tenantId
    const hasAccess = doc.acl === 'public' || roles.includes(doc.acl)
    if (!sameTenant || !hasAccess) return false
    return terms.some((t) => doc.text.toLowerCase().includes(t))
  })
}

function askRag({ tenantId, roles, query, maxOutputTokens = 250 }) {
  const budget = tenantTokenBudgets.get(tenantId)
  const key = buildCacheKey({ tenantId, roles, query })

  if (responseCache.has(key)) {
    return {
      status: 200,
      cacheHit: true,
      ttftMs: 12,
      tokensUsed: 0,
      ...responseCache.get(key),
    }
  }

  const docs = retrieveAuthorizedDocs({ tenantId, roles, query })
  const contextText = docs.map((d) => `[${d.id}] ${d.text}`).join('\n')
  const reservedTokens = estimateTokens(query) + estimateTokens(contextText) + maxOutputTokens

  // INVARIANTE 3: Reservar presupuesto por tokens (no solo QPS)
  if (!budget || budget.used + reservedTokens > budget.limit) {
    return {
      status: 429,
      cacheHit: false,
      error: `Presupuesto de tokens agotado para ${tenantId} (usados=${budget?.used ?? 0}, requeridos=${reservedTokens}, límite=${budget?.limit ?? 0})`,
    }
  }

  const actualOutputTokens = docs.length > 0 ? 60 : 24
  const actualTotal = estimateTokens(query) + estimateTokens(contextText) + actualOutputTokens
  budget.used += actualTotal

  const payload = {
    answer:
      docs.length > 0
        ? `Respuesta fundamentada en ${docs.map((d) => d.id).join(', ')}: ${docs[0].text}`
        : 'Abstención segura: no existe documentación autorizada en tu organización para responder.',
    citations: docs.map((d) => d.id),
  }

  responseCache.set(key, payload)

  return {
    status: 200,
    cacheHit: false,
    ttftMs: docs.length > 0 ? 185 : 95,
    tokensUsed: actualTotal,
    ...payload,
  }
}

console.log('\n=== Adaptador RAG Local ($0) — Prueba de Aislamiento, Caché y Presupuesto ===\n')

const q = '¿Cuál es la política salarial?'

const r1 = askRag({ tenantId: 'org-alpha', roles: ['finance'], query: q })
console.log('1) org-alpha (rol finance) pregunta:', q)
console.log('   ->', r1)

const r2 = askRag({ tenantId: 'org-alpha', roles: ['public'], query: q })
console.log('\n2) org-alpha (sin rol finance) hace la MISMA pregunta (debe evitar caché de finance):')
console.log('   ->', r2)

const r3 = askRag({ tenantId: 'org-beta', roles: ['finance'], query: q })
console.log('\n3) org-beta pregunta exactamente lo mismo (cero contaminación entre organizaciones):')
console.log('   ->', r3)

const r4 = askRag({ tenantId: 'org-beta', roles: ['finance'], query: q })
console.log('\n4) org-beta repite la consulta (HIT en caché aislada, 0 tokens extra):')
console.log('   ->', r4)

const r5 = askRag({ tenantId: 'org-beta', roles: ['finance'], query: 'Resumen gigante', maxOutputTokens: 2000 })
console.log('\n5) org-beta intenta exceder presupuesto de tokens (rechazo controlado HTTP 429):')
console.log('   ->', r5)

const isolated =
  r1.citations.includes('doc-1') &&
  !r2.citations.includes('doc-1') &&
  !r3.citations.includes('doc-1') &&
  r3.citations.includes('doc-3') &&
  r4.cacheHit === true &&
  r5.status === 429

console.log(`\nResultado de invariantes RAG ($0): ${isolated ? 'PASS (0 filtraciones)' : 'FAIL'}\n`)
if (!isolated) process.exitCode = 1
