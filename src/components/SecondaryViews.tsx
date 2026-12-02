import { Search } from 'lucide-react'
import { useMemo, useState } from 'react'

interface CheatSection {
  id: string
  category: string
  title: string
  subtitle?: string
  headers: string[]
  rows: string[][]
}

const CHEAT_SECTIONS: CheatSection[] = [
  {
    id: 'protocolos',
    category: 'Comunicación y Red Moderna',
    title: '1. Protocolos: REST vs. GraphQL vs. gRPC vs. SSE vs. WebSockets vs. HTTP/3',
    headers: ['Protocolo', 'Formato / Transporte', 'Ideal para', 'Trade-off real'],
    rows: [
      ['REST', 'JSON sobre HTTP/1.1–3', 'APIs públicas, CRUD clásico, caché HTTP', 'Puede requerir varios viajes o enviar campos extra'],
      ['GraphQL', 'JSON con query declarativa', 'Apps móviles y dashboards con vistas variadas', 'Más complejo de cachear y proteger contra queries pesadas'],
      ['gRPC', 'Protobuf binario (HTTP/2)', 'Microservicios internos de alto volumen', 'Exige contratos .proto; menor soporte directo en navegador'],
      ['SSE', 'text/event-stream (1 vía)', 'Streaming de tokens LLM, alertas en vivo', 'Solo servidor → cliente; vigilar proxies e intermediarios'],
      ['WebSockets', 'Frames full-duplex', 'Chats, juegos, edición colaborativa', 'Debes programar reconexión, cursores y límites de buffer'],
      ['HTTP/3 (QUIC)', 'Flujos aislados sobre UDP', 'Clientes móviles cambiando Wi-Fi ↔ 4G', 'No acelera SQL lento; mantener siempre fallback HTTP/2'],
    ],
  },
  {
    id: 'almacenamiento',
    category: 'Datos y Concurrencia',
    title: '2. SQL por defecto y las 4 Familias NoSQL + Concurrencia',
    headers: ['Motor / Familia', 'Explicación sencilla', 'Caso ideal'],
    rows: [
      ['SQL (PostgreSQL)', 'Tablas con esquema, JOINs, ACID y MVCC', '85% de productos: pedidos, pagos, reservas, inventario'],
      ['Clave–Valor (Redis / DynamoDB)', 'Casillero numerado en RAM o SSD', 'Caché con TTL, sesiones compartidas, contadores de rate limit'],
      ['Documentos (MongoDB)', 'Expedientes JSON con campos variables', 'Catálogos heterogéneos y agregados flexibles'],
      ['Columnas Anchas (Cassandra / Scylla)', 'Archivadores por clave de partición', 'Chats masivos, telemetría y alto volumen de escritura'],
      ['Grafos (Neo4j)', 'Nodos y relaciones de primer nivel', 'Amigos de amigos, rutas, detección de fraude'],
      ['Concurrencia (2 buyers, 1 seat)', 'UPDATE condicional o SELECT FOR UPDATE', 'Jamás separar SELECT y UPDATE ni esperar pagos con TX abierta'],
    ],
  },
  {
    id: 'cache-cdn-objetos',
    category: 'Escalado, Caché y Media',
    title: '3. Caché, CDN, Object Storage y Búsqueda Textual',
    headers: ['Patrón / Capa', 'Cómo funciona en simple', 'Riesgo que debes controlar'],
    rows: [
      ['Cache-Aside + TTL', 'Lee caché; si falta, consulta BD y guarda con vencimiento', 'Cache Stampede al caducar clave popular (usa coalescing + jitter)'],
      ['Write-Through vs. Write-Back', 'Escribe en ambos a la vez vs. caché primero y BD luego', 'Write-Back arriesga pérdida o desorden si la caché cae'],
      ['LRU vs. LFU', 'Expulsa lo menos reciente vs. menos frecuente al llenar RAM', 'Son políticas de capacidad, distintas de invalidar por cambio'],
      ['CDN + Cache-Busting', 'Copias geográficas + nombre con hash (app.3f9a.js)', 'Purga urgente si publicas algo indebido'],
      ['Object Storage + URL Prefirmada', 'Subida directa del navegador a S3/R2; metadatos en SQL', 'La URL puede reusarse hasta caducar; no loguear completa'],
      ['Índice Invertido (FTS / OpenSearch)', 'Palabra → lista de documentos', 'Empieza en PostgreSQL FTS; otro motor exige sincronizar'],
    ],
  },
  {
    id: 'fiabilidad-observabilidad',
    category: 'Fiabilidad, Observabilidad y Seguridad 2026',
    title: '4. Producción: Fiabilidad, OpenTelemetry y Seguridad Moderna',
    headers: ['Mecanismo', 'Qué resuelve', 'Regla práctica verificada'],
    rows: [
      ['Outbox + CDC + Idempotencia', 'Escritura dual BD + cola sin perder eventos', 'Guardar cambio y outbox en la misma TX; consumidor idempotente'],
      ['DLQ + Backoff/Jitter', 'Mensajes dañados y tormentas de reintentos', 'NUNCA reintentar HTTP 400/403; SÍ 503/timeout y SQLSTATE 40001'],
      ['Load Shedding + Circuit Breaker', 'Picos extremos y caídas en cascada', 'Descartar analíticas primero para salvar Pagos; servir fallback'],
      ['OpenTelemetry (RED / USE / SLO)', 'Depurar con trazas, métricas y logs con trace_id', 'Alertar por consumo rápido de Error Budget; evitar alta cardinalidad'],
      ['Argon2id (OWASP 2026)', 'Robo de tabla de contraseñas', 'Preferido: 19 MiB, t=2, p=1; bcrypt solo legado (72 bytes máx.)'],
      ['Cookie HttpOnly + OIDC/PKCE + Passkeys', 'Secuestro de sesión y phishing', 'Cookie es transporte, JWT es formato; + Secure, SameSite, CSRF y RBAC/ABAC en servidor'],
    ],
  },
  {
    id: 'ai-finops',
    category: 'AI System Design y FinOps',
    title: '5. RAG en Producción y Economía Cloud (FinOps)',
    headers: ['Bloque', 'Regla clave', 'Trampa costosa o insegura'],
    rows: [
      ['Recuperación Híbrida + Reranking', 'Combina palabras clave + vectores y reordena Top-K', 'Confiar solo en vectores sin evaluar recall ni fidelidad'],
      ['Aislamiento ACL en RAG', 'Filtrar tenant_id y permisos ANTES del LLM', 'Compartir caché semántica entre empresas (fuga de datos)'],
      ['Prefix/KV Cache vs. Semántica', 'Reutiliza prefijo idéntico vs. preguntas parecidas', 'Confundirlas o no versionar la caché al actualizar documentos'],
      ['Cuotas de Tokens + SSE', 'Presupuestar tokens + cancelar si desconecta cliente', 'Limitar solo QPS (1 prompt de 20k tokens cuesta 100× más)'],
      ['FinOps real', 'Medir $/1,000 ops útiles, egress y $/respuesta RAG válida', 'Ignorar egress de S3, N+1 en BD o logs sin retención'],
    ],
  },
  {
    id: 'benchmarks-verificados',
    category: 'Benchmarks con Fuente y Año',
    title: '6. Referencias de Latencia Verificadas (sin inventar leyes universales)',
    subtitle: 'Cada cifra conserva su contexto, fuente real y nivel de confianza. Una cifra aislada nunca reemplaza medir tu propio sistema.',
    headers: ['Operación', 'Cifra publicable', 'Fuente y año', 'Cómo interpretarla'],
    rows: [
      ['RAM DDR5 (acceso)', 'Ejemplos de 44 y 49 ns', 'PassMark (act. nov 2026) · Conf. Media', 'Agregado por hardware; depende de placa/CPU, no es rango universal'],
      ['SSD NVMe empresarial (PM9D3a)', '65 µs lectura aleatoria', 'Lenovo Press (may 2026) · Conf. Media', 'Especificación del disco, NO el p99 de una transacción API completa'],
      ['Red dentro de 1 AZ', '< 1 ms RTT típico', 'AWS Architecture (2021) · Conf. Media', 'Referencia oficial anterior a 2024; útil como orden de magnitud'],
      ['Red entre AZ (misma región)', 'Milisegundos de un dígito', 'AWS Multi-Region (2025) · Conf. Alta', 'Orientación de diseño; depende de la pareja de zonas'],
      ['Intercontinental (US East → UK South)', '78 ms RTT (p50)', 'Azure Network Latency (jul 2026) · Conf. Alta', 'Backbone entre regiones; East US → Japan East mide 162 ms p50'],
      ['HTTP/3 vs. no HTTP/3 (conexión)', 'p50: 130 vs. 174 ms · p95: 579 vs. 695 ms', 'Cloudflare (mar 2024) · Conf. Alta', 'Estudio de establecimiento de conexión; no acelera SQL del backend'],
      ['LLM TTFT (32k tokens, Llama-3.1-8B)', '4.83 s sin prefix cache · 0.17 s con caché', 'Google Model Garden (2025/2026) · Conf. Media', 'Caso publicado concreto; con >100k tokens el prefill puede tardar decenas de segundos'],
    ],
  },
  {
    id: 'seis-mitos',
    category: 'Criterio Experto',
    title: '7. Seis Mitos Frecuentes de System Design vs. Realidad',
    headers: ['Mito popular', 'Realidad en producción'],
    rows: [
      ['«Necesitas microservicios desde el día 1»', 'Falso: empiezan costando coordinación y despliegues. Un monolito modular bien probado suele ganar al inicio.'],
      ['«NoSQL siempre escala mejor que SQL»', 'Falso: depende de índices, partición y patrón de acceso. SQL se replica/distribuye y NoSQL también sufre hot shards.'],
      ['«100% de disponibilidad es alcanzable»', 'Falso: un SLA contractual no elimina fallos físicos. Usa SLO realistas (99.9%) y Error Budgets.'],
      ['«CAP significa elegir 2 de 3 para toda la BD»', 'Falso: el trade-off relevante ocurre durante particiones de red y se decide por operación, no por marca de BD.'],
      ['«Una cola exactly-once evita cobros dobles»', 'Falso: esa garantía es interna al broker; un efecto externo SIEMPRE exige idempotencia y estado coordinado.'],
      ['«Caché, HTTP/3 o vectores siempre aceleran»', 'Falso: caché añade estampidas, HTTP/3 no arregla SQL sin índice y vectores no garantizan relevancia. Mide primero.'],
    ],
  },
  {
    id: 'rubrica-100',
    category: 'Evaluación y Revisión IA',
    title: '8. Rúbrica de Diseño (100 pts) — Qué evalúa un arquitecto real',
    subtitle: 'Un diseño simple que cumple sus invariantes siempre supera a uno lleno de cajas "modernas" que pierde datos o dinero.',
    headers: ['Dimensión', 'Peso', 'Evidencia concreta exigida'],
    rows: [
      ['Requisitos y supuestos', '15 pts', 'Carga estimada, operación crítica y SLO explícitos'],
      ['Corrección y concurrencia', '25 pts', 'Invariantes claros y pruebas adversarias (ej. 100 compras a 1 asiento)'],
      ['Fiabilidad y recuperación', '20 pts', 'Fallo parcial inyectado, reintentos seguros y restauración probada'],
      ['Medición y diagnóstico', '15 pts', 'EXPLAIN (ANALYZE, BUFFERS), trazas con spans y percentiles p95/p99'],
      ['Seguridad y privacidad', '15 pts', 'Autorización en servidor (RBAC/ABAC), secretos fuera de Git y aislamiento'],
      ['Costos y comunicación', '10 pts', 'Estimación FinOps auditable y alternativa descartada con motivo'],
    ],
  },
]

export function CheatsheetsView() {
  const [query, setQuery] = useState('')

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return CHEAT_SECTIONS
    return CHEAT_SECTIONS.map((sec) => ({
      ...sec,
      rows: sec.rows.filter(
        (row) =>
          sec.title.toLowerCase().includes(q) ||
          sec.category.toLowerCase().includes(q) ||
          row.some((cell) => cell.toLowerCase().includes(q)),
      ),
    })).filter((sec) => sec.rows.length > 0)
  }, [query])

  return (
    <div className="flex-1 overflow-y-auto">
      <div className="mx-auto max-w-5xl px-4 py-8 lg:px-8 space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono-tech text-xs uppercase text-[var(--olive)]">
              Referencia State of the Art 2025–2026 · 8 Guías Rápidas
            </span>
            <h1 className="font-display text-2xl lg:text-3xl font-bold text-[var(--text-primary)]">
              Chuletas, Benchmarks Verificados y Mitos
            </h1>
            <p className="text-sm text-[var(--text-secondary)]">
              Tablas directas con fuentes y contexto real para elegir arquitecturas, justificar trade-offs y auditar código generado por IA.
            </p>
          </div>

          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-[var(--text-muted)]" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Filtrar (Argon2id, Outbox, RAG…)"
              className="w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-elevated)] pl-8 pr-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:outline-none focus:border-[var(--olive)]"
            />
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-8 text-center text-sm text-[var(--text-muted)]">
            No se encontraron filas para &ldquo;{query}&rdquo;.
          </div>
        ) : (
          <div className="space-y-5">
            {filtered.map((sec) => (
              <section
                key={sec.id}
                className="overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
              >
                <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-stage)] px-4 py-3 space-y-0.5">
                  <div className="font-mono-tech text-[10px] uppercase tracking-wider text-[var(--olive)]">
                    {sec.category}
                  </div>
                  <h2 className="font-display text-base font-bold text-[var(--text-primary)]">
                    {sec.title}
                  </h2>
                  {sec.subtitle && (
                    <p className="text-xs text-[var(--text-secondary)]">{sec.subtitle}</p>
                  )}
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-[var(--bg-stage)]/60 font-mono-tech text-[10px] uppercase text-[var(--text-muted)]">
                      <tr>
                        {sec.headers.map((h) => (
                          <th key={h} className="px-4 py-2.5 border-b border-[var(--border-subtle)]">
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[var(--border-subtle)]">
                      {sec.rows.map((row, idx) => (
                        <tr key={idx} className="hover:bg-[var(--bg-stage)]/40">
                          {row.map((cell, cIdx) => (
                            <td
                              key={cIdx}
                              className={`px-4 py-2.5 align-top leading-relaxed ${
                                cIdx === 0
                                  ? 'font-mono-tech font-semibold text-[var(--text-primary)]'
                                  : 'text-[var(--text-secondary)]'
                              }`}
                            >
                              {cell}
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
