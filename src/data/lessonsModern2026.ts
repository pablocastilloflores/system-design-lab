import type { Lesson } from './types'

export const MODERN_2026_LESSONS: Lesson[] = [
  // =========================================================================
  // 1. RED MODERNA: HTTP/3 (QUIC) Y EDGE COMPUTING (Módulo 02, Nivel 1)
  // =========================================================================
  {
    id: 'red-moderna-http3-edge',
    moduleId: '02-comunicacion',
    levelId: 1,
    title: 'Red Moderna: HTTP/3 (QUIC) y Edge Computing',
    summary:
      'Cómo HTTP/3 sobre QUIC reduce bloqueos en redes móviles y cuándo ejecutar lógica cerca del usuario (Edge) ayuda o no.',
    durationMin: 8,
    difficulty: 'Intermedio',
    recommended4thSem: true,
    available: true,
    relatedChallengeIds: ['reto-chat-movil'],
    youWillLearn: [
      'Por qué HTTP/2 puede atascar varios flujos sobre TCP cuando se pierde 1 paquete',
      'Cómo QUIC (HTTP/3) separa flujos y sobrevive al cambio de Wi-Fi a 4G',
      'Por qué Edge Computing no elimina la distancia si tu base de datos sigue lejos',
    ],
    defaultSim: {
      qps: 900,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 90,
      nodeFailure: false,
      protocol: 'gRPC',
    },
    mission: {
      title: 'Mini-misión: Reduce la latencia móvil debajo de 70 ms',
      goalText: 'Con 1,100 QPS, logra latencia p95 menor a 70 ms y 0% de errores optimizando protocolo y caché.',
      hint: 'Activa Caché Redis y prueba cambiar el protocolo a gRPC o WebSocket.',
      initialSim: { qps: 1100, replicas: 2, cacheEnabled: false, cacheTtlSec: 90, nodeFailure: false, protocol: 'REST' },
      evaluate: (_params, res) => ({
        passed: res.p95LatencyMs < 70 && res.errorRatePct === 0,
        progressText: `p95: ${res.p95LatencyMs} ms (meta < 70 ms) · Errores: ${res.errorRatePct}%`,
      }),
    },
    steps: [
      {
        id: 'h3-1',
        shortTitle: 'HTTP/2 vs HTTP/3',
        tag: 'TÉCNICA',
        title: 'QUIC (HTTP/3): carriles independientes para redes móviles',
        paragraphs: [
          'HTTP/2 multiplexa varias peticiones sobre una sola conexión TCP, pero si se pierde 1 paquete en 4G, TCP frena TODOS los flujos hasta retransmitirlo (head-of-line blocking).',
          'HTTP/3 corre sobre QUIC (UDP): cada flujo tiene su propio carril y mantiene la conexión al pasar de Wi-Fi a datos móviles. En mediciones de Cloudflare (2024), el establecimiento bajó en mediana de 174 ms a 130 ms —aunque NO es magia universal: no acelera una consulta SQL lenta.',
        ],
        infoCard: {
          title: 'Estudio Cloudflare 2024 (conexión)',
          rows: [
            { label: 'Sin HTTP/3 (p50)', value: '174 ms' },
            { label: 'Con HTTP/3 (p50)', value: '130 ms', highlight: 'good' },
            { label: 'p95 (sin vs. con)', value: '695 vs. 579 ms', highlight: 'good' },
          ],
        },
        hudPills: [
          { label: 'Transporte', value: 'QUIC sobre UDP', tone: 'olive' },
          { label: 'Ventaja real', value: 'Wi-Fi ↔ 4G + menos bloqueos', tone: 'blue' },
        ],
        changedNodeIds: ['edge'],
        nodes: [
          { id: 'mobile', label: 'App Móvil', sublabel: 'Cambia Wi-Fi ↔ 4G', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
          { id: 'edge', label: 'Proxy HTTP/3', sublabel: 'QUIC · flujos aislados', kind: 'cdn', x: 385, y: 220, tone: 'olive', status: 'highlighted', badge: 'HTTP/3' },
          { id: 'api', label: 'Backend API', sublabel: 'Fallback HTTP/2', kind: 'api', x: 645, y: 220, tone: 'blue', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'mobile', to: 'edge', type: 'request', label: 'QUIC 0-RTT' },
          { id: 'e2', from: 'edge', to: 'api', type: 'request', label: 'Origen interno' },
          { id: 'e3', from: 'edge', to: 'mobile', type: 'response', label: 'Sin freno global' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 620, dwellMs: 140 },
          { edgeId: 'e3', durationMs: 620, dwellMs: 340, burst: 'ok' },
        ],
      },
      {
        id: 'h3-2',
        shortTitle: 'Edge Computing',
        tag: 'CLAVE',
        title: 'Edge Computing: atender en la sucursal sin olvidar dónde está la sede',
        paragraphs: [
          'Ejecutar código en el Edge (cerca del usuario en Lima) es como abrir una sucursal de barrio: validar un token, redirigir o servir caché toma ~15 ms.',
          'Pero cuidado con el mito: si tu función Edge hace 3 consultas SQL ida y vuelta hasta una base de datos en Estados Unidos (78–162 ms RTT intercontinental), la sucursal termina siendo más lenta que atender junto a la BD.',
        ],
        callout: {
          kind: 'warning',
          title: 'Regla de cercanía de datos',
          text: 'Pon en el Edge lo que NO necesita ir 5 veces a la BD central (auth, caché, rate limit, redirecciones). Si dependes de múltiples escrituras SQL, mantén el cómputo junto a la base de datos.',
        },
        hudPills: [
          { label: 'Ideal en Edge', value: 'Caché, Auth, Redirects', tone: 'olive' },
          { label: 'Trampa típica', value: 'Múltiples viajes SQL remotos', tone: 'coral' },
        ],
        changedNodeIds: ['edge', 'db'],
        nodes: [
          { id: 'client', label: 'Usuario Lima', sublabel: '15 ms al Edge', kind: 'client', x: 100, y: 220, tone: 'amber', status: 'normal' },
          { id: 'edge', label: 'Worker Edge', sublabel: 'Sucursal local', kind: 'cdn', x: 350, y: 220, tone: 'olive', status: 'highlighted' },
          { id: 'db', label: 'BD Central USA', sublabel: 'Lejos (~130 ms RTT)', kind: 'db', x: 635, y: 220, tone: 'coral', status: 'hot', badge: 'RTT ALTO' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'edge', type: 'response', label: '15 ms local' },
          { id: 'e2', from: 'edge', to: 'db', type: 'error', label: 'Si hace 3 SQL = +390 ms', dashed: true },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 140, burst: 'ok' },
          { edgeId: 'e2', durationMs: 850, dwellMs: 360, burst: 'fail' },
        ],
      },
      {
        id: 'h3-3',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: 'Cuándo usar HTTP/3, SSE, WebSockets y Edge',
        paragraphs: ['Elige cada pieza de red según el patrón real de tráfico y siempre con fallback medido:'],
        recapTable: {
          headers: ['Tecnología', 'Cuándo brilla', 'Compromiso real'],
          rows: [
            ['HTTP/3 (QUIC)', 'Móviles con pérdida de paquetes y cambio de red', 'Soporte UDP variable; siempre mantener fallback HTTP/2'],
            ['SSE', 'Streaming 1 vía (tokens LLM, alertas)', 'Cliente envía por HTTP separado; vigilar proxies'],
            ['WebSocket', 'Chat y colaboración bidireccional', 'Debes programar reconexión, cursores y límites de buffer'],
            ['Edge', 'Caché, redirecciones, validación rápida', 'No arregla consultas chismosas a una BD en otro continente'],
          ],
        },
        hudPills: [{ label: 'Criterio', value: 'Medir antes de asumir velocidad', tone: 'olive' }],
        nodes: [
          { id: 'client', label: 'Cliente', sublabel: 'HTTP/3 + Fallback', kind: 'client', x: 155, y: 220, tone: 'amber', status: 'normal' },
          { id: 'edge', label: 'Edge + Origen', sublabel: 'Datos cerca del cómputo', kind: 'cdn', x: 530, y: 220, tone: 'olive', status: 'highlighted' },
        ],
        edges: [{ id: 'e1', from: 'client', to: 'edge', type: 'response', label: 'Red optimizada' }],
        sequence: [{ edgeId: 'e1', durationMs: 780, dwellMs: 360, burst: 'ok' }],
      },
    ],
  },

  // =========================================================================
  // 2. OBJECT STORAGE, URLs PREFIRMADAS Y BÚSQUEDA (Módulo 04, Nivel 2)
  // =========================================================================
  {
    id: 'objetos-busqueda-media',
    moduleId: '04-almacenamiento',
    levelId: 2,
    title: 'Object Storage, URLs Prefirmadas y Búsqueda Textual',
    summary:
      'Separa archivos grandes en S3/R2 con llaves temporales (URLs prefirmadas) y entiende cómo funciona un Índice Invertido para buscar texto.',
    durationMin: 9,
    difficulty: 'Intermedio',
    recommended4thSem: true,
    available: true,
    relatedChallengeIds: ['reto-presigned-uploads'],
    youWillLearn: [
      'Por qué los archivos subidos van a Object Storage (S3/R2) y sus metadatos a PostgreSQL',
      'Cómo funciona el flujo seguro de URL prefirmada (y por qué NO es de un solo uso automático)',
      'Cómo un Índice Invertido acelera búsquedas textuales (PostgreSQL FTS vs. OpenSearch)',
    ],
    defaultSim: {
      qps: 950,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 120,
      nodeFailure: false,
      protocol: 'REST',
    },
    mission: {
      title: 'Mini-misión: Descarga tu API para servir metadatos rápidos',
      goalText: 'Con 1,200 QPS, baja CPU API debajo de 55% y p95 debajo de 80 ms con 0% errores.',
      hint: 'Activa Caché Redis y sube a 3 réplicas API.',
      initialSim: { qps: 1200, replicas: 2, cacheEnabled: false, cacheTtlSec: 90, nodeFailure: false, protocol: 'REST' },
      evaluate: (_params, res) => ({
        passed: res.apiCpuPct < 55 && res.p95LatencyMs < 80 && res.errorRatePct === 0,
        progressText: `CPU API: ${res.apiCpuPct}% (meta < 55%) · p95: ${res.p95LatencyMs} ms`,
      }),
    },
    steps: [
      {
        id: 'obj-1',
        shortTitle: 'URL Prefirmada',
        tag: 'SOLUCIÓN',
        title: 'Sube archivos de 50 MB directo a S3/R2 sin ahogar tu API',
        paragraphs: [
          'Nunca guardes fotos, PDFs o videos en el disco local de tu servidor API ni los hagas pasar por su RAM. Separa siempre: bytes en Object Storage (S3/R2) y metadatos (dueño, permisos, estado) en PostgreSQL.',
          'Flujo seguro: (1) Tu API autentica y entrega una URL prefirmada con vencimiento corto; (2) el navegador sube directo al bucket; (3) una cola verifica tipo real, tamaño y checksum antes de publicarlo por CDN.',
        ],
        callout: {
          kind: 'warning',
          title: 'Detalle de seguridad (AWS S3)',
          text: 'Una URL prefirmada puede reutilizarse hasta que caduque (no es automáticamente de un solo uso). Usa tiempos cortos, permisos mínimos y jamás imprimas la URL completa en tus logs.',
        },
        hudPills: [
          { label: 'Bytes por API', value: '0 MB (directo a S3/R2)', tone: 'olive' },
          { label: 'Metadatos', value: 'Claves y ACL en PostgreSQL', tone: 'lavender' },
        ],
        changedNodeIds: ['s3'],
        nodes: [
          { id: 'client', label: 'Navegador', sublabel: 'Archivo 50 MB', kind: 'client', x: 100, y: 220, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'API Auth', sublabel: 'Emite llave 5 min', kind: 'api', x: 350, y: 110, tone: 'blue', status: 'normal' },
          { id: 's3', label: 'Object Storage', sublabel: 'S3 / R2 + CDN', kind: 'storage', x: 615, y: 220, tone: 'olive', status: 'highlighted', badge: 'DIRECT PUT' },
          { id: 'db', label: 'PostgreSQL', sublabel: 'Dueño + estado', kind: 'db', x: 350, y: 325, tone: 'lavender', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: '1. Pide URL' },
          { id: 'e2', from: 'client', to: 's3', type: 'response', label: '2. PUT 50 MB directo' },
          { id: 'e3', from: 'api', to: 'db', type: 'event', label: 'Guarda metadata', dashed: true },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 600, dwellMs: 120, burst: 'ok' },
          { edgeId: 'e2', durationMs: 780, dwellMs: 260, burst: 'ok' },
          { edgeId: 'e3', durationMs: 600, dwellMs: 200, parallelWithPrev: true },
        ],
      },
      {
        id: 'obj-2',
        shortTitle: 'Índice Invertido',
        tag: 'TÉCNICA',
        title: 'Búsqueda de texto: cómo funciona un Índice Invertido',
        paragraphs: [
          'Un B-Tree busca valores exactos (`email = ...`), pero falla si buscas palabras dentro de párrafos (`LIKE "%latencia%"` escanea toda la tabla).',
          'Un Índice Invertido es como el glosario al final de una enciclopedia: guarda cada palabra normalizada apuntando a la lista de documentos donde aparece (`"redis" → [Doc 3, Doc 19, Doc 44]`). Empieza con PostgreSQL Full-Text Search (FTS) y salta a Elasticsearch/OpenSearch solo cuando necesites relevancia avanzada, facetas masivas o escala independiente.',
        ],
        hudPills: [
          { label: '1.ª opción simple', value: 'PostgreSQL FTS (0 sync extra)', tone: 'olive' },
          { label: 'Escala dedicada', value: 'OpenSearch / Elasticsearch', tone: 'blue' },
        ],
        changedNodeIds: ['search'],
        nodes: [
          { id: 'api', label: 'API Buscador', sublabel: 'q="latencia p95"', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
          { id: 'search', label: 'Índice Invertido', sublabel: 'palabra → [doc_ids]', kind: 'cache', x: 390, y: 155, tone: 'olive', status: 'highlighted', badge: 'FTS / OS' },
          { id: 'db', label: 'BD Fuente', sublabel: 'Sync vía Outbox', kind: 'db', x: 645, y: 265, tone: 'lavender', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'search', type: 'request', label: 'Busca tokens' },
          { id: 'e2', from: 'search', to: 'api', type: 'response', label: 'Ranking docs' },
          { id: 'e3', from: 'db', to: 'search', type: 'event', label: 'Indexación async', dashed: true },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 620, dwellMs: 140 },
          { edgeId: 'e2', durationMs: 620, dwellMs: 320, burst: 'ok' },
          { edgeId: 'e3', durationMs: 700, dwellMs: 180, parallelWithPrev: true },
        ],
      },
      {
        id: 'obj-3',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: 'Cuándo separar almacenamiento y motores de búsqueda',
        paragraphs: ['Mantén tu stack simple al inicio y añade infraestructura solo cuando una medición lo exija:'],
        recapTable: {
          headers: ['Necesidad', 'Arranca con', 'Cuándo escalar'],
          rows: [
            ['Imágenes, PDFs, videos', 'Object Storage (S3/R2) + URL prefirmada + CDN', 'Video VOD: cola de transcodificación a calidades + segmentos'],
            ['Búsqueda textual', 'PostgreSQL FTS (tsvector + índice GIN)', 'OpenSearch si necesitas sinónimos, facetas o búsqueda a gran escala'],
            ['Costos S3 (FinOps)', 'Medir almacenamiento + requests + egress', 'Limpiar subidas multiparte incompletas automáticamente'],
          ],
        },
        hudPills: [{ label: 'Principio', value: 'Separar bytes de metadatos', tone: 'olive' }],
        nodes: [
          { id: 's3', label: 'Object Storage', sublabel: 'Bytes + CDN', kind: 'storage', x: 175, y: 220, tone: 'olive', status: 'highlighted' },
          { id: 'db', label: 'PostgreSQL', sublabel: 'Metadatos + FTS', kind: 'db', x: 525, y: 220, tone: 'lavender', status: 'normal' },
        ],
        edges: [{ id: 'e1', from: 'db', to: 's3', type: 'response', label: 'Referencia por clave' }],
        sequence: [{ edgeId: 'e1', durationMs: 780, dwellMs: 360, burst: 'ok' }],
      },
    ],
  },

  // =========================================================================
  // 3. OBSERVABILIDAD: OPENTELEMETRY, RED/USE, SLO Y ERROR BUDGET (Mód. 05)
  // =========================================================================
  {
    id: 'observabilidad-opentelemetry',
    moduleId: '05-fiabilidad',
    levelId: 3,
    title: 'Observabilidad: OpenTelemetry, RED/USE y Error Budgets',
    summary:
      'Deja de depurar a ciegas: une métricas, trazas distribuidas y logs estructurados con objetivos medibles (SLO) desde el primer servicio.',
    durationMin: 9,
    difficulty: 'Intermedio',
    recommended4thSem: true,
    available: true,
    relatedChallengeIds: ['reto-load-shedding'],
    youWillLearn: [
      'Qué hace OpenTelemetry (estándar abierto de telemetría, no una BD) y sus 3 señales estables',
      'Cómo se complementan RED (salud del usuario) y USE (salud del hardware)',
      'Cómo calcular un Error Budget (ej. 99.9% de 1M = 1,000 errores) para decidir prioridades',
    ],
    defaultSim: {
      qps: 1000,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 90,
      nodeFailure: false,
      protocol: 'REST',
    },
    mission: {
      title: 'Mini-misión: Cumple tu SLO de p95 < 90 ms y 0% errores',
      goalText: 'Con 1,350 QPS, diagnostica el cuello de botella y baja p95 debajo de 90 ms con 0% errores.',
      hint: 'Activa Caché Redis y sube a 3 réplicas para eliminar la saturación.',
      initialSim: { qps: 1350, replicas: 2, cacheEnabled: false, cacheTtlSec: 90, nodeFailure: false, protocol: 'REST' },
      evaluate: (_params, res) => ({
        passed: res.p95LatencyMs < 90 && res.errorRatePct === 0,
        progressText: `SLI actual → p95: ${res.p95LatencyMs} ms · Errores: ${res.errorRatePct}%`,
      }),
    },
    steps: [
      {
        id: 'obs-1',
        shortTitle: '3 Señales OTel',
        tag: 'CONTEXTO',
        title: 'OpenTelemetry: Métricas, Trazas (Spans) y Logs correlacionados',
        paragraphs: [
          'OpenTelemetry no es una base de datos ni un panel: es el conector estándar abierto para que cualquier servicio emita telemetría sin atarte a un proveedor. Sus 3 señales clave son Métricas (números), Trazas (el viaje completo con cada tramo llamado `span`) y Logs estructurados con `trace_id` (los perfiles siguen en Alpha en 2026).',
          'Cuando un usuario reporta lentitud, el `trace_id` te muestra en segundos si el retraso ocurrió en el balanceador, en una llamada externa o en un query SQL concreto.',
        ],
        hudPills: [
          { label: 'Estándar', value: 'OpenTelemetry (Vendor-neutral)', tone: 'olive' },
          { label: 'Correlación', value: 'trace_id en logs + spans', tone: 'blue' },
        ],
        changedNodeIds: ['otel'],
        nodes: [
          { id: 'api', label: 'Servicio API', sublabel: 'Span #1 · trace_id', kind: 'api', x: 115, y: 145, tone: 'blue', status: 'normal' },
          { id: 'db', label: 'PostgreSQL', sublabel: 'Span #2 · 85 ms SQL', kind: 'db', x: 115, y: 315, tone: 'lavender', status: 'normal' },
          { id: 'otel', label: 'OTel Collector', sublabel: 'Métricas + Trazas + Logs', kind: 'otel', x: 405, y: 220, tone: 'olive', status: 'highlighted', badge: 'OTEL' },
          { id: 'dash', label: 'Panel SRE', sublabel: 'Alertas por SLO', kind: 'service', x: 655, y: 220, tone: 'amber', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'otel', type: 'event', label: 'Logs + Spans' },
          { id: 'e2', from: 'db', to: 'otel', type: 'event', label: 'Métricas USE' },
          { id: 'e3', from: 'otel', to: 'dash', type: 'response', label: 'Tablero vivo' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
          { edgeId: 'e2', durationMs: 650, dwellMs: 140, parallelWithPrev: true },
          { edgeId: 'e3', durationMs: 680, dwellMs: 360, burst: 'ok' },
        ],
      },
      {
        id: 'obs-2',
        shortTitle: 'RED, USE y SLO',
        tag: 'CLAVE',
        title: 'RED + USE + Error Budget: alerta por dolor real del usuario',
        paragraphs: [
          'El método RED mira tu servicio desde el usuario: Rate (peticiones/s), Errors y Duration (p95/p99). El método USE (Brendan Gregg) mira tus máquinas: Utilization, Saturation (filas de espera) y Errors.',
          'Con un SLO de 99.9% sobre 1,000,000 de peticiones en 4 semanas, tu Error Budget es de 1,000 errores. Si quemas ese margen rápido, congelas nuevas funciones y priorizas estabilidad —y jamás alertas por cada pico inofensivo de CPU.',
        ],
        infoCard: {
          title: 'Ejemplo de Error Budget (Google SRE)',
          rows: [
            { label: 'SLO objetivo', value: '99.9% en 28 días' },
            { label: 'Tráfico total', value: '1,000,000 peticiones' },
            { label: 'Margen permitido', value: '1,000 errores máx.', highlight: 'good' },
          ],
        },
        hudPills: [
          { label: 'RED', value: 'Rate · Errors · Duration', tone: 'blue' },
          { label: 'USE', value: 'Util · Saturation · Errors', tone: 'amber' },
        ],
        changedNodeIds: ['otel'],
        nodes: [
          { id: 'users', label: 'Usuarios', sublabel: 'Métrica RED (SLI)', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
          { id: 'otel', label: 'Monitor SLO', sublabel: 'Error Budget: 99.9%', kind: 'otel', x: 405, y: 220, tone: 'olive', status: 'highlighted', badge: 'BURN RATE' },
          { id: 'api', label: 'Infraestructura', sublabel: 'Métrica USE', kind: 'api', x: 650, y: 220, tone: 'blue', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'users', to: 'otel', type: 'request', label: 'p99 + errores' },
          { id: 'e2', from: 'api', to: 'otel', type: 'event', label: 'CPU + colas' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 700, dwellMs: 220, burst: 'ok' },
          { edgeId: 'e2', durationMs: 700, dwellMs: 220, burst: 'ok', parallelWithPrev: true },
        ],
      },
      {
        id: 'obs-3',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: 'Reglas de higiene en Observabilidad (y ahorro FinOps)',
        paragraphs: ['Instrumentar sin control también genera incidentes y facturas enormes:'],
        recapTable: {
          headers: ['Buena práctica', 'Qué evita'],
          rows: [
            ['Nunca loguear contraseñas, tokens ni URLs prefirmadas', 'Fugas de seguridad en logs centralizados'],
            ['Evitar etiquetas de alta cardinalidad (ej. user_id en métricas)', 'Explosión de series y factura de telemetría'],
            ['Alertar por consumo rápido de Error Budget (burn rate)', 'Fatiga de alertas falsas a las 3 AM'],
          ],
        },
        hudPills: [{ label: 'Regla', value: 'Sin secretos ni alta cardinalidad', tone: 'olive' }],
        nodes: [
          { id: 'api', label: 'Servicio', sublabel: 'Logs limpios JSON', kind: 'api', x: 170, y: 220, tone: 'blue', status: 'normal' },
          { id: 'otel', label: 'OTel + SLO', sublabel: 'Diagnóstico en minutos', kind: 'otel', x: 525, y: 220, tone: 'olive', status: 'highlighted' },
        ],
        edges: [{ id: 'e1', from: 'api', to: 'otel', type: 'response', label: 'Telemetría acotada' }],
        sequence: [{ edgeId: 'e1', durationMs: 780, dwellMs: 360, burst: 'ok' }],
      },
    ],
  },

  // =========================================================================
  // 4. AI SYSTEM DESIGN (RAG) Y FINOPS (Módulo 06, Nivel 3)
  // =========================================================================
  {
    id: 'ai-system-design-rag-finops',
    moduleId: '06-arquitectura',
    levelId: 3,
    title: 'AI System Design (RAG en Producción) y FinOps',
    summary:
      'Diseña sistemas de IA que no filtren datos ni quiebren tu presupuesto: ingesta, búsqueda híbrida, SSE, caché aislada, evaluación y costo real.',
    durationMin: 11,
    difficulty: 'Avanzado',
    recommended4thSem: false,
    available: true,
    relatedChallengeIds: ['reto-rag-finops', 'audit-rag-cache-leak'],
    youWillLearn: [
      'Las 3 fases de un RAG serio: Ingesta, Inferencia (híbrida + reranking) y Evaluación continua',
      'La diferencia entre Caché Semántica (aislada por permisos) y Prefix/KV Cache',
      'Cómo aplicar FinOps: costo por respuesta válida, límites por tokens y control de egress',
    ],
    defaultSim: {
      qps: 750,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 120,
      nodeFailure: false,
      protocol: 'gRPC',
    },
    mission: {
      title: 'Mini-misión: Controla latencia y costo en tu API de IA',
      goalText: 'Con 1,000 QPS, mantén CPU API < 55%, p95 < 85 ms y 0% errores usando caché y protocolo binario.',
      hint: 'Activa Caché Redis, selecciona gRPC y ajusta réplicas a 3+.',
      initialSim: { qps: 1000, replicas: 2, cacheEnabled: false, cacheTtlSec: 120, nodeFailure: false, protocol: 'REST' },
      evaluate: (p, res) => ({
        passed: p.cacheEnabled && p.protocol === 'gRPC' && res.apiCpuPct < 55 && res.p95LatencyMs < 85,
        progressText: `Protocolo: ${p.protocol} · CPU API: ${res.apiCpuPct}% · p95: ${res.p95LatencyMs} ms`,
      }),
    },
    steps: [
      {
        id: 'rag-1',
        shortTitle: 'Pipeline RAG',
        tag: 'SOLUCIÓN',
        title: 'RAG en producción: examen con carpeta abierta y permisos',
        paragraphs: [
          'RAG (Retrieval-Augmented Generation) recupera fragmentos relevantes de tus documentos antes de llamar al LLM. No elimina las alucinaciones por magia: depende de una buena ingesta (extraer, fragmentar, versionar y conservar ACL) y recuperación híbrida (palabras clave + vectores + reranking).',
          'Regla de seguridad crítica: filtra SIEMPRE por `tenant_id` y permisos ACL **antes** de entregar fragmentos al modelo, y trata el texto recuperado como dato no confiable (defensa contra prompt injection).',
        ],
        hudPills: [
          { label: 'Búsqueda', value: 'Híbrida (Texto + Vectores)', tone: 'olive' },
          { label: 'Seguridad', value: 'Filtro ACL antes del LLM', tone: 'coral' },
        ],
        changedNodeIds: ['llm'],
        nodes: [
          { id: 'client', label: 'Usuario', sublabel: 'Recibe tokens SSE', kind: 'client', x: 95, y: 220, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'Orquestador', sublabel: 'Cuota tokens + ACL', kind: 'api', x: 300, y: 220, tone: 'blue', status: 'normal' },
          { id: 'idx', label: 'Índice Híbrido', sublabel: 'FTS + Vectores + Rerank', kind: 'db', x: 495, y: 115, tone: 'olive', status: 'highlighted' },
          { id: 'llm', label: 'Cola LLM', sublabel: 'Guardrails + SSE', kind: 'llm', x: 645, y: 265, tone: 'lavender', status: 'highlighted', badge: 'TTFT' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Pregunta + JWT' },
          { id: 'e2', from: 'api', to: 'idx', type: 'request', label: 'Busca con ACL' },
          { id: 'e3', from: 'api', to: 'llm', type: 'event', label: 'Prompt acotado' },
          { id: 'e4', from: 'llm', to: 'client', type: 'response', label: 'Stream SSE' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 600, dwellMs: 110 },
          { edgeId: 'e2', durationMs: 620, dwellMs: 140, burst: 'ok' },
          { edgeId: 'e3', durationMs: 620, dwellMs: 140 },
          { edgeId: 'e4', durationMs: 700, dwellMs: 320, burst: 'ok' },
        ],
      },
      {
        id: 'rag-2',
        shortTitle: 'Caché IA y Eval',
        tag: 'CLAVE',
        title: 'Prefix/KV Cache vs. Caché Semántica y Evaluación real',
        paragraphs: [
          'No confundas dos cachés distintas: (1) Prefix/KV Cache reutiliza cálculos cuando el inicio del prompt es idéntico (en un notebook publicado de Google Model Garden con 32k tokens en Llama-3.1-8B, el TTFT bajó de 4.83 s a 0.17 s); (2) Caché Semántica reutiliza respuestas a preguntas parecidas —pero exige aislar por cliente, permisos y versión del corpus.',
          'Evalúa cada versión con un conjunto fijo de preguntas verificadas, casos sin evidencia (donde el modelo DEBE abstenerse) y pruebas adversarias. Un evaluador LLM no es verdad absoluta: calibra siempre una muestra humana.',
        ],
        infoCard: {
          title: 'Prefix Cache (Google Model Garden, 32k)',
          rows: [
            { label: 'Sin prefix cache', value: '4.83 s TTFT', highlight: 'warn' },
            { label: 'Con prefix cache', value: '0.17 s TTFT', highlight: 'good' },
            { label: 'Nota de rigor', value: 'Caso específico Llama-3.1-8B' },
          ],
        },
        hudPills: [
          { label: 'Métricas IA', value: 'TTFT · TPOT · Fidelidad', tone: 'blue' },
          { label: 'Aislamiento', value: 'Key = tenant + acl + ver', tone: 'olive' },
        ],
        changedNodeIds: ['cache', 'llm'],
        nodes: [
          { id: 'api', label: 'RAG API', sublabel: 'Cancela si desconecta', kind: 'api', x: 120, y: 220, tone: 'blue', status: 'normal' },
          { id: 'cache', label: 'Caché Aislada', sublabel: 'Tenant + versión', kind: 'cache', x: 385, y: 125, tone: 'olive', status: 'highlighted', badge: '0% FUGA' },
          { id: 'llm', label: 'Motor LLM', sublabel: 'Prefix/KV Cache', kind: 'llm', x: 635, y: 265, tone: 'lavender', status: 'highlighted' },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'cache', type: 'response', label: 'Consulta aislada' },
          { id: 'e2', from: 'api', to: 'llm', type: 'request', label: 'Inferencia + eval' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 180, burst: 'ok' },
          { edgeId: 'e2', durationMs: 700, dwellMs: 320, burst: 'ok' },
        ],
      },
      {
        id: 'rag-3',
        shortTitle: 'FinOps',
        tag: 'RESUMEN',
        title: 'FinOps: diseña siempre con una factura en la mesa',
        paragraphs: [
          'Un buen arquitecto mide **costo por 1,000 operaciones útiles** y **costo por respuesta RAG aprobada**, no solo el precio de una máquina virtual:',
        ],
        recapTable: {
          headers: ['Fuga típica de dinero', 'Cómo controlarla desde el diseño'],
          rows: [
            ['Egress (salida de datos)', 'Servir media vía CDN y evitar viajes entre regiones innecesarios'],
            ['IA sin presupuesto', 'Cuota por tokens (no solo QPS), cancelar generación si cierra el cliente y usar el modelo mínimo suficiente'],
            ['Consultas N+1 / sin índice', 'Medir con EXPLAIN y evitar escalar VMs para tapar SQL lento'],
            ['Telemetría infinita', 'Acotar retención de logs y prohibir etiquetas de alta cardinalidad'],
          ],
        },
        hudPills: [{ label: 'Métrica FinOps', value: 'Costo por operación útil', tone: 'olive' }],
        nodes: [
          { id: 'api', label: 'Arquitectura', sublabel: 'Cuotas + Caché + CDN', kind: 'api', x: 165, y: 220, tone: 'blue', status: 'normal' },
          { id: 'otel', label: 'Tablero FinOps', sublabel: '$/1k ops · $/RAG OK', kind: 'otel', x: 525, y: 220, tone: 'olive', status: 'highlighted' },
        ],
        edges: [{ id: 'e1', from: 'api', to: 'otel', type: 'response', label: 'Costo medido' }],
        sequence: [{ edgeId: 'e1', durationMs: 780, dwellMs: 360, burst: 'ok' }],
      },
    ],
  },

  // =========================================================================
  // 5. CASO COMPLETO HLD/LLD #2: CHAT EN TIEMPO REAL (Módulo 09, Nivel 4)
  // =========================================================================
  {
    id: 'caso-chat-tiempo-real',
    moduleId: '09-sistemas-completos',
    levelId: 4,
    title: 'Caso Completo: HLD/LLD · Chat en Tiempo Real',
    summary:
      'Diseña un chat para miles de mensajes/s: pasarelas WebSocket, partición por canal, deduplicación, ACKs claros y clientes lentos.',
    durationMin: 11,
    difficulty: 'Avanzado',
    recommended4thSem: false,
    available: true,
    relatedChallengeIds: ['reto-chat-movil'],
    youWillLearn: [
      'Cómo separar pasarelas WebSocket, persistencia durable + outbox y presencia con TTL',
      'Por qué debes distinguir ACK "guardado" de "entregado" y "leído" (LLD)',
      'Cómo manejar reconexiones por cursor y expulsar buffers de clientes lentos',
    ],
    defaultSim: {
      qps: 1200,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'WebSocket',
    },
    mission: {
      title: 'Mini-misión: Entrega de mensajes debajo de 55 ms',
      goalText: 'Con 1,200 QPS, usa WebSocket y caché para lograr p95 < 55 ms y 0% errores.',
      hint: 'Cambia el protocolo a WebSocket, enciende Redis y asegura 3+ réplicas.',
      initialSim: { qps: 1200, replicas: 2, cacheEnabled: false, cacheTtlSec: 60, nodeFailure: false, protocol: 'REST' },
      evaluate: (p, res) => ({
        passed: p.protocol === 'WebSocket' && res.p95LatencyMs < 55 && res.errorRatePct === 0,
        progressText: `Protocolo: ${p.protocol} · p95: ${res.p95LatencyMs} ms (meta < 55 ms)`,
      }),
    },
    steps: [
      {
        id: 'chat-1',
        shortTitle: 'HLD Chat',
        tag: 'CONTEXTO',
        title: 'HLD: Pasarelas WebSocket + Persistencia + Distribución',
        paragraphs: [
          'Escenario didáctico: 5,000 mensajes enviados/s y 25,000 entregas/s (ratio 5:1). El cuello real no es solo guardar texto, sino distribuir a grupos muy activos y proteger memoria ante clientes lentos.',
          'Arquitectura: clientes ↔ Pasarelas WebSocket → Servicio de Mensajes → Almacenamiento durable particionado por canal + Outbox → Distribución a pasarelas. Presencia vive en Redis con TTL, historial se carga por HTTP y archivos pesados van por Object Storage + CDN.',
        ],
        hudPills: [
          { label: 'Carga propuesta', value: '5k envíos / 25k entregas/s', tone: 'amber' },
          { label: 'Adjuntos', value: 'S3/R2 + CDN (no por WS)', tone: 'olive' },
        ],
        changedNodeIds: ['ws', 'db'],
        nodes: [
          { id: 'c1', label: 'App Chat', sublabel: 'WebSocket abierto', kind: 'client', x: 95, y: 220, tone: 'amber', status: 'normal' },
          { id: 'ws', label: 'Pasarela WS', sublabel: 'Buffer acotado', kind: 'ws', x: 295, y: 220, tone: 'blue', status: 'highlighted' },
          { id: 'redis', label: 'Redis Pub/Sub', sublabel: 'Presencia + Fanout', kind: 'cache', x: 515, y: 115, tone: 'olive', status: 'normal' },
          { id: 'db', label: 'BD Mensajes', sublabel: 'Partición por canal', kind: 'db', x: 555, y: 310, tone: 'lavender', status: 'highlighted', badge: 'OUTBOX' },
        ],
        edges: [
          { id: 'e1', from: 'c1', to: 'ws', type: 'request', label: 'Envía msg + id' },
          { id: 'e2', from: 'ws', to: 'db', type: 'request', label: 'Persiste 1.º' },
          { id: 'e3', from: 'ws', to: 'redis', type: 'event', label: 'Distribuye grupo' },
          { id: 'e4', from: 'ws', to: 'c1', type: 'response', label: 'ACK guardado' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 560, dwellMs: 110 },
          { edgeId: 'e2', durationMs: 600, dwellMs: 140, burst: 'ok' },
          { edgeId: 'e3', durationMs: 580, dwellMs: 120, parallelWithPrev: true },
          { edgeId: 'e4', durationMs: 560, dwellMs: 320, burst: 'ok' },
        ],
      },
      {
        id: 'chat-2',
        shortTitle: 'LLD y Orden',
        tag: 'TÉCNICA',
        title: 'LLD: Deduplicación, Orden por conversación y Cursores',
        paragraphs: [
          'Esquema clave: `messages(conversation_id, message_id, sender_id, client_message_id, sequence, body)`. La unicidad de `(conversation_id, sender_id, client_message_id)` evita duplicados si el móvil se desconecta justo antes de recibir el ACK y reintenta.',
          'Promete orden **por conversación** (no orden global imposible), emite ACK "aceptado" solo tras persistir y limita el buffer por conexión: si un cliente lento se atrasa, desconéctalo y que recupere por historial usando un cursor.',
        ],
        infoCard: {
          title: '3 Decisiones LLD críticas',
          rows: [
            { label: 'Deduplicación', value: 'Unique client_message_id', highlight: 'good' },
            { label: 'Orden', value: 'Por conversación (sequence)' },
            { label: 'Cliente lento', value: 'Expulsar + recuperar cursor', highlight: 'warn' },
          ],
        },
        hudPills: [
          { label: 'Prueba clave', value: 'Corte antes de ACK → 0 duplicados', tone: 'olive' },
        ],
        changedNodeIds: ['db'],
        nodes: [
          { id: 'c1', label: 'Móvil Reconecta', sublabel: 'Reenvía mismo client_id', kind: 'client', x: 135, y: 220, tone: 'amber', status: 'normal' },
          { id: 'ws', label: 'Servicio Chat', sublabel: 'Deduplica + cursor', kind: 'api', x: 395, y: 220, tone: 'blue', status: 'highlighted' },
          { id: 'db', label: 'Tabla messages', sublabel: '1 sola fila guardada', kind: 'db', x: 645, y: 220, tone: 'olive', status: 'highlighted', badge: 'IDEMPOTENTE' },
        ],
        edges: [
          { id: 'e1', from: 'c1', to: 'ws', type: 'request', label: 'Retry client_msg_id' },
          { id: 'e2', from: 'ws', to: 'db', type: 'response', label: 'Sin duplicar' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
          { edgeId: 'e2', durationMs: 650, dwellMs: 360, burst: 'ok' },
        ],
      },
      {
        id: 'chat-3',
        shortTitle: 'Trade-offs',
        tag: 'RESUMEN',
        title: 'Trade-off principal y prueba de aceptación del Chat',
        paragraphs: ['Resume cómo defenderías este diseño en una entrevista o revisión técnica:'],
        recapTable: {
          headers: ['Aspecto', 'Decisión', 'Por qué'],
          rows: [
            ['Trade-off central', 'Entrega inmediata vs. durabilidad/costo', 'Guardar antes de emitir ACK garantiza no perder mensajes'],
            ['Archivos e historial', 'HTTP + S3/R2 + CDN', 'No saturar las pasarelas WebSocket con megabytes'],
            ['Prueba de aceptación', 'Cortar conexión entre INSERT y ACK', 'Al reintentar aparece 1 solo mensaje y recupera desde cursor'],
          ],
        },
        hudPills: [{ label: 'Caso real citado', value: 'Discord: partición por canal/período', tone: 'blue' }],
        nodes: [
          { id: 'ws', label: 'WebSocket', sublabel: 'Tiempo real', kind: 'ws', x: 175, y: 220, tone: 'olive', status: 'highlighted' },
          { id: 'db', label: 'Historial Durable', sublabel: 'Cursor + Idempotencia', kind: 'db', x: 525, y: 220, tone: 'lavender', status: 'normal' },
        ],
        edges: [{ id: 'e1', from: 'ws', to: 'db', type: 'response', label: 'Contrato ACK claro' }],
        sequence: [{ edgeId: 'e1', durationMs: 780, dwellMs: 360, burst: 'ok' }],
      },
    ],
  },

  // =========================================================================
  // 6. CASO COMPLETO HLD/LLD #3: RESERVAS (2 COMPRADORES, 1 ASIENTO)
  // =========================================================================
  {
    id: 'caso-reservas-asiento',
    moduleId: '09-sistemas-completos',
    levelId: 4,
    title: 'Caso Completo: HLD/LLD · Reservas (2 Compradores, 1 Asiento)',
    summary:
      'Garantiza que jamás se venda dos veces el mismo asiento bajo miles de intentos simultáneos usando estados atómicos, Outbox y conciliación.',
    durationMin: 10,
    difficulty: 'Avanzado',
    recommended4thSem: true,
    available: true,
    relatedChallengeIds: ['audit-asiento-carrera', 'reto-transactional-outbox'],
    youWillLearn: [
      'Por qué añadir más servidores API no resuelve la contención sobre el mismo asiento',
      'Máquina de estados AVAILABLE → HELD → SOLD con UPDATE condicional atómico',
      'Cómo integrar pasarela de pagos externa con Outbox, idempotencia y conciliación',
    ],
    defaultSim: {
      qps: 1200,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 30,
      nodeFailure: false,
      protocol: 'REST',
    },
    mission: {
      title: 'Mini-misión: Absorbe 1,500 QPS de consultas de asientos sin caer',
      goalText: 'Cachea el mapa de disponibilidad (no la venta final) y logra p95 < 85 ms y 0% errores.',
      hint: 'Enciende Caché Redis y sube a 3+ réplicas API.',
      initialSim: { qps: 1500, replicas: 2, cacheEnabled: false, cacheTtlSec: 30, nodeFailure: false, protocol: 'REST' },
      evaluate: (p, res) => ({
        passed: p.cacheEnabled && res.p95LatencyMs < 85 && res.errorRatePct === 0,
        progressText: `Caché mapa: ${p.cacheEnabled ? 'ON' : 'OFF'} · p95: ${res.p95LatencyMs} ms`,
      }),
    },
    steps: [
      {
        id: 'res-1',
        shortTitle: 'HLD Reservas',
        tag: 'CONTEXTO',
        title: 'HLD: Cachea el mapa, NUNCA la decisión final de venta',
        paragraphs: [
          'Escenario didáctico: 20,000 consultas del mapa de asientos/s y 2,000 intentos de compra/s. Invariante absoluto: **máximo 1 venta válida por `(event_id, seat_id)`**.',
          'CDN/Redis puede servir el mapa aproximado de asientos libres, pero la reserva real va SIEMPRE a PostgreSQL primario (Multi-AZ). Los pagos externos se coordinan vía Outbox + webhook autenticado e idempotente.',
        ],
        hudPills: [
          { label: 'Invariante', value: '0% doble venta', tone: 'olive' },
          { label: 'Cuello real', value: 'Contención en la misma fila', tone: 'coral' },
        ],
        changedNodeIds: ['db'],
        nodes: [
          { id: 'crowd', label: '100 Compradores', sublabel: 'Quieren asiento #14', kind: 'client', x: 95, y: 220, tone: 'amber', status: 'normal' },
          { id: 'gw', label: 'Sala Espera + RL', sublabel: 'Frena bots', kind: 'lb', x: 295, y: 220, tone: 'olive', status: 'normal' },
          { id: 'api', label: 'API Reservas', sublabel: 'UPDATE atómico', kind: 'api', x: 495, y: 120, tone: 'blue', status: 'highlighted' },
          { id: 'db', label: 'PostgreSQL Multi-AZ', sublabel: 'PK (event_id, seat_id)', kind: 'db', x: 650, y: 270, tone: 'olive', status: 'highlighted', badge: 'ACID' },
        ],
        edges: [
          { id: 'e1', from: 'crowd', to: 'gw', type: 'request', label: 'POST /hold #14' },
          { id: 'e2', from: 'gw', to: 'api', type: 'request', label: 'Tráfico controlado' },
          { id: 'e3', from: 'api', to: 'db', type: 'response', label: '1 gana · 99 → 409' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 580, dwellMs: 110 },
          { edgeId: 'e2', durationMs: 580, dwellMs: 120 },
          { edgeId: 'e3', durationMs: 680, dwellMs: 340, burst: 'ok' },
        ],
      },
      {
        id: 'res-2',
        shortTitle: 'LLD Atómico',
        tag: 'SOLUCIÓN',
        title: 'LLD: AVAILABLE → HELD → SOLD + Conciliación de pago',
        paragraphs: [
          'En vez de leer y luego actualizar, ejecuta una sola sentencia atómica: `UPDATE seats SET state=\'HELD\', hold_id=:h, expires_at=NOW()+\'10m\' WHERE event_id=:e AND seat_id=:s AND state=\'AVAILABLE\' RETURNING *`. Solo quien recibe la fila obtuvo el hold; los demás reciben `409 Conflict`.',
          'Registra pedido y evento en `outbox` en la misma transacción. Si el webhook de pago llega tarde cuando el hold ya expiró y el asiento pasó a otro cliente, aplica política explícita de **reembolso/conciliación automática**: jamás sobrescribas un asiento ya asignado.',
        ],
        infoCard: {
          title: 'Máquina de estados del asiento',
          rows: [
            { label: 'AVAILABLE → HELD', value: 'UPDATE condicional + TTL 10m', highlight: 'good' },
            { label: 'HELD → SOLD', value: 'Webhook pago + verifica hold_id' },
            { label: 'Pago tardío', value: 'Reembolso/conciliación (nunca 2 dueños)', highlight: 'warn' },
          ],
        },
        hudPills: [
          { label: 'Prueba adversaria', value: '100 compras simultáneas → 1 ganador', tone: 'olive' },
        ],
        changedNodeIds: ['db', 'queue'],
        nodes: [
          { id: 'api', label: 'API Reservas', sublabel: '1 TX: Hold + Outbox', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
          { id: 'db', label: 'PostgreSQL', sublabel: 'AVAILABLE→HELD→SOLD', kind: 'db', x: 385, y: 140, tone: 'olive', status: 'highlighted', badge: '1 GANADOR' },
          { id: 'queue', label: 'Worker Pagos', sublabel: 'Idempotency-Key', kind: 'queue', x: 640, y: 260, tone: 'amber', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'db', type: 'response', label: 'UPDATE RETURNING' },
          { id: 'e2', from: 'db', to: 'queue', type: 'event', label: 'Outbox seguro' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 680, dwellMs: 180, burst: 'ok' },
          { edgeId: 'e2', durationMs: 680, dwellMs: 340, burst: 'ok' },
        ],
      },
      {
        id: 'res-3',
        shortTitle: 'Trade-offs',
        tag: 'RESUMEN',
        title: 'Trade-off: preferir rechazar antes que vender dos veces',
        paragraphs: ['La corrección de inventario manda sobre aceptar todas las compras durante un fallo de red:'],
        recapTable: {
          headers: ['Decisión', 'Alternativa descartada', 'Motivo'],
          rows: [
            ['CP en compra de asiento', 'Aceptar compras offline (AP)', 'Una doble venta cuesta mucho más que un 503 breve'],
            ['Transacción ultracorta + Outbox', 'Mantener TX abierta llamando a Stripe', 'Un proveedor lento agotaría el pool de conexiones SQL'],
            ['UPDATE condicional o FOR UPDATE', 'SELECT y luego UPDATE en código', 'Elimina condición de carrera bajo concurrencia real'],
          ],
        },
        hudPills: [{ label: 'Prioridad', value: 'Corrección > Disponibilidad en venta', tone: 'olive' }],
        nodes: [
          { id: 'api', label: 'Reservas', sublabel: 'Sin carreras', kind: 'api', x: 170, y: 220, tone: 'blue', status: 'normal' },
          { id: 'db', label: 'Inventario Exacto', sublabel: '0% doble venta', kind: 'db', x: 525, y: 220, tone: 'olive', status: 'highlighted' },
        ],
        edges: [{ id: 'e1', from: 'api', to: 'db', type: 'response', label: 'Invariante protegido' }],
        sequence: [{ edgeId: 'e1', durationMs: 780, dwellMs: 360, burst: 'ok' }],
      },
    ],
  },

  // =========================================================================
  // 7. CASO COMPLETO HLD/LLD #4: NEWS FEED / TIMELINE (Módulo 09, Nivel 4)
  // =========================================================================
  {
    id: 'caso-news-feed-timeline',
    moduleId: '09-sistemas-completos',
    levelId: 4,
    title: 'Caso Completo: HLD/LLD · News Feed / Timeline',
    summary:
      'Resuelve el problema de las celebridades con millones de seguidores: Fanout híbrido, paginación por cursor y borrados que no resucitan.',
    durationMin: 10,
    difficulty: 'Avanzado',
    recommended4thSem: false,
    available: true,
    relatedChallengeIds: ['reto-hot-shard'],
    youWillLearn: [
      'La diferencia entre Fanout-on-Write, Fanout-on-Read y el enfoque Híbrido',
      'Por qué usar paginación por cursor en vez de OFFSET en feeds vivos',
      'Cómo evitar exponer posts privados o resucitar publicaciones borradas en reintentos',
    ],
    defaultSim: {
      qps: 1800,
      replicas: 4,
      cacheEnabled: true,
      cacheTtlSec: 120,
      nodeFailure: false,
      protocol: 'gRPC',
    },
    mission: {
      title: 'Mini-misión: Sirve 2,000 lecturas de Feed/s en < 95 ms',
      goalText: 'Mantén 2,000 QPS con 0% errores y p95 menor a 95 ms usando caché precalculada.',
      hint: 'Enciende Caché Redis, sube réplicas a 4 y prueba gRPC.',
      initialSim: { qps: 2000, replicas: 2, cacheEnabled: false, cacheTtlSec: 120, nodeFailure: false, protocol: 'REST' },
      evaluate: (p, res) => ({
        passed: p.qps >= 2000 && p.cacheEnabled && res.p95LatencyMs < 95 && res.errorRatePct === 0,
        progressText: `p95: ${res.p95LatencyMs} ms (meta < 95 ms) · Cache Hit: ${res.cacheHitRatePct}%`,
      }),
    },
    steps: [
      {
        id: 'feed-1',
        shortTitle: 'Fanout Híbrido',
        tag: 'SOLUCIÓN',
        title: 'HLD: El problema de la celebridad y el Fanout Híbrido',
        paragraphs: [
          'Escenario didáctico: 100,000 aperturas de feed/s y 1,000 publicaciones/s (ratio 100:1). Si precalculas el feed al publicar (Fanout-on-Write), leer es rapidísimo —pero si una celebridad con 5 millones de seguidores publica una foto, disparas 5 millones de escrituras de golpe.',
          'Solución híbrida (inspirada en materialización de DDIA): precalcula vía Outbox + workers los timelines de autores normales en Redis, y mezcla **al leer** (Fanout-on-Read) los posts recientes de las celebridades que sigues.',
        ],
        hudPills: [
          { label: 'Autores normales', value: 'Fanout-on-Write (precalculado)', tone: 'olive' },
          { label: 'Celebridades', value: 'Fanout-on-Read (mezcla al leer)', tone: 'amber' },
        ],
        changedNodeIds: ['cache', 'queue'],
        nodes: [
          { id: 'author', label: 'Publicación', sublabel: 'Normal vs. Celebridad', kind: 'client', x: 95, y: 220, tone: 'amber', status: 'normal' },
          { id: 'db', label: 'BD Posts + Outbox', sublabel: 'Fuente de verdad', kind: 'db', x: 300, y: 220, tone: 'lavender', status: 'normal' },
          { id: 'queue', label: 'Workers Fanout', sublabel: 'Solo autores normales', kind: 'queue', x: 500, y: 115, tone: 'blue', status: 'highlighted' },
          { id: 'cache', label: 'Redis Timelines', sublabel: '+ Mezcla celebridades', kind: 'cache', x: 655, y: 265, tone: 'olive', status: 'highlighted', badge: 'HÍBRIDO' },
        ],
        edges: [
          { id: 'e1', from: 'author', to: 'db', type: 'request', label: 'POST /posts' },
          { id: 'e2', from: 'db', to: 'queue', type: 'event', label: 'Outbox fanout' },
          { id: 'e3', from: 'queue', to: 'cache', type: 'response', label: 'Materializa feeds' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 600, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 620, dwellMs: 140 },
          { edgeId: 'e3', durationMs: 660, dwellMs: 340, burst: 'ok' },
        ],
      },
      {
        id: 'feed-2',
        shortTitle: 'LLD Cursor y ACL',
        tag: 'TÉCNICA',
        title: 'LLD: Paginación por Cursor y borrados que no resucitan',
        paragraphs: [
          'Nunca pagines un feed vivo con `OFFSET 100`: mientras bajas la pantalla entran posts nuevos y verás elementos repetidos o saltados. Usa un **cursor estable** `(ranking_key, post_id)` y unicidad `(user_id, post_id)` en las entradas del timeline.',
          'Además, guarda `version` y `state` en cada post: si un worker lento reintenta un evento viejo de creación después de que el autor borró o hizo privado el post, la versión impide resucitarlo y el servicio verifica permisos actuales antes de responder.',
        ],
        hudPills: [
          { label: 'Paginación', value: 'Cursor (ranking_key, post_id)', tone: 'olive' },
          { label: 'Privacidad', value: 'Verificar ACL actual al leer', tone: 'coral' },
        ],
        changedNodeIds: ['api'],
        nodes: [
          { id: 'client', label: 'Lector', sublabel: 'GET /feed?cursor=...', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'Feed Service', sublabel: 'Mezcla + Filtra ACL', kind: 'api', x: 390, y: 220, tone: 'blue', status: 'highlighted', badge: 'CURSOR' },
          { id: 'cache', label: 'Timeline + Ver.', sublabel: 'Sin posts borrados', kind: 'cache', x: 645, y: 220, tone: 'olive', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Cursor estable' },
          { id: 'e2', from: 'api', to: 'cache', type: 'response', label: 'Candidatos filtrados' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
          { edgeId: 'e2', durationMs: 650, dwellMs: 340, burst: 'ok' },
        ],
      },
      {
        id: 'feed-3',
        shortTitle: 'Trade-offs',
        tag: 'RESUMEN',
        title: 'Trade-off: frescura del ranking vs. costo de escritura',
        paragraphs: ['Aceptamos segundos de retraso en el ranking, jamás mostrar contenido privado revocado:'],
        recapTable: {
          headers: ['Estrategia', 'Lectura', 'Escritura', 'Ideal para'],
          rows: [
            ['Fanout-on-Write', 'Ultrarrápida (RAM)', 'Costosa en celebridades', 'Cuentas normales'],
            ['Fanout-on-Read', 'Más trabajo al leer', 'Muy barata al escribir', 'Celebridades (millones de fans)'],
            ['Híbrido', 'Rápida y predecible', 'Controlada', 'Redes sociales reales'],
          ],
        },
        hudPills: [{ label: 'Invariante', value: '0% exposición de contenido revocado', tone: 'olive' }],
        nodes: [
          { id: 'queue', label: 'Fanout Híbrido', sublabel: 'Outbox + Idempotente', kind: 'queue', x: 170, y: 220, tone: 'blue', status: 'normal' },
          { id: 'cache', label: 'Feed Rápido', sublabel: 'Cursor + Filtro ACL', kind: 'cache', x: 525, y: 220, tone: 'olive', status: 'highlighted' },
        ],
        edges: [{ id: 'e1', from: 'queue', to: 'cache', type: 'response', label: 'Lectura estable' }],
        sequence: [{ edgeId: 'e1', durationMs: 780, dwellMs: 360, burst: 'ok' }],
      },
    ],
  },

  // =========================================================================
  // 8. CASO COMPLETO HLD/LLD #5: ASISTENTE RAG EN PRODUCCIÓN (Módulo 09)
  // =========================================================================
  {
    id: 'caso-asistente-rag-produccion',
    moduleId: '09-sistemas-completos',
    levelId: 4,
    title: 'Caso Completo: HLD/LLD · Asistente RAG en Producción',
    summary:
      'Arquitectura completa de un asistente corporativo con documentos privados: ingesta versionada, búsqueda híbrida, cuota de tokens, SSE y evaluación.',
    durationMin: 11,
    difficulty: 'Avanzado',
    recommended4thSem: false,
    available: true,
    relatedChallengeIds: ['reto-rag-finops', 'audit-rag-cache-leak'],
    youWillLearn: [
      'Cómo diseñar por separado el pipeline de Ingesta documental y el de Consulta en vivo',
      'Esquema LLD multi-tenant (`tenant_id, doc_id, version, acl`) con 0% fuga en caché',
      'Cómo medir calidad (citas, fidelidad, abstención) y costo por respuesta aceptada',
    ],
    defaultSim: {
      qps: 800,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 120,
      nodeFailure: false,
      protocol: 'gRPC',
    },
    mission: {
      title: 'Mini-misión: Estabiliza el orquestador RAG bajo carga',
      goalText: 'Mantén 1,100 QPS con CPU API < 55%, p95 < 85 ms y 0% errores.',
      hint: 'Usa caché aislada + gRPC interno + 3 réplicas.',
      initialSim: { qps: 1100, replicas: 2, cacheEnabled: false, cacheTtlSec: 120, nodeFailure: false, protocol: 'REST' },
      evaluate: (p, res) => ({
        passed: p.cacheEnabled && p.protocol === 'gRPC' && res.apiCpuPct < 55 && res.p95LatencyMs < 85,
        progressText: `Protocolo: ${p.protocol} · CPU API: ${res.apiCpuPct}% · p95: ${res.p95LatencyMs} ms`,
      }),
    },
    steps: [
      {
        id: 'crag-1',
        shortTitle: 'HLD Ingesta + Query',
        tag: 'CONTEXTO',
        title: 'HLD: Dos caminos claros — Ingesta asíncrona y Consulta con SSE',
        paragraphs: [
          'Escenario didáctico: 50 preguntas/s y 1 documento nuevo/s (cada documento genera múltiples fragmentos y embeddings). El cuello principal son los **tokens, la cola del modelo y la calidad de recuperación**.',
          'Ingesta: Object Storage → Cola → Extracción y chunking → Embeddings → Índice Híbrido con permisos/versiones. Consulta: Auth + cuota de tokens → Recuperación autorizada → Reranking → Cola acotada LLM → Guardrails → Streaming SSE.',
        ],
        hudPills: [
          { label: 'Cuello principal', value: 'Tokens + Cola LLM + Recall', tone: 'amber' },
          { label: 'Streaming', value: 'SSE con cancelación', tone: 'olive' },
        ],
        changedNodeIds: ['s3', 'llm'],
        nodes: [
          { id: 's3', label: 'Docs S3/R2', sublabel: 'Ingesta + ACL', kind: 'storage', x: 95, y: 120, tone: 'amber', status: 'normal' },
          { id: 'client', label: 'Empresas A/B', sublabel: 'POST /answers (SSE)', kind: 'client', x: 95, y: 310, tone: 'blue', status: 'normal' },
          { id: 'idx', label: 'Índice Híbrido', sublabel: 'Tenant + Version', kind: 'db', x: 385, y: 140, tone: 'olive', status: 'highlighted' },
          { id: 'llm', label: 'Cola LLM + Eval', sublabel: 'Guardrails + Presupuesto', kind: 'llm', x: 640, y: 225, tone: 'lavender', status: 'highlighted', badge: 'SSE OK' },
        ],
        edges: [
          { id: 'e1', from: 's3', to: 'idx', type: 'event', label: 'Chunks + Embeddings' },
          { id: 'e2', from: 'client', to: 'idx', type: 'request', label: 'Busca solo su ACL' },
          { id: 'e3', from: 'idx', to: 'llm', type: 'request', label: 'Top-K reranked' },
          { id: 'e4', from: 'llm', to: 'client', type: 'response', label: 'Tokens SSE + citas' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 620, dwellMs: 120, parallelWithPrev: true },
          { edgeId: 'e3', durationMs: 620, dwellMs: 140 },
          { edgeId: 'e4', durationMs: 700, dwellMs: 320, burst: 'ok' },
        ],
      },
      {
        id: 'crag-2',
        shortTitle: 'LLD Multi-Tenant',
        tag: 'SOLUCIÓN',
        title: 'LLD: Aislamiento estricto y rechazo de regresiones de calidad',
        paragraphs: [
          'Tablas clave: `documents(tenant_id, doc_id, version, acl, state)` y fragmentos con procedencia exacta para citar fuentes. Al revocar acceso a un documento, invalida sus fragmentos y entradas de caché.',
          'Endpoint `POST /answers` recibe `request_id`, presupuesto máximo de tokens y soporta cancelación si el usuario cierra la pestaña. La clave de caché SIEMPRE incluye `(tenant_id, acl_hash, corpus_version, model_version)`: la similitud de texto nunca basta para reutilizar una respuesta.',
        ],
        infoCard: {
          title: 'Prueba de aceptación multi-tenant',
          rows: [
            { label: 'Empresa A (con ACL)', value: 'Responde con cita exacta', highlight: 'good' },
            { label: 'Empresa B (sin ACL)', value: 'Se abstiene (0% fuga)', highlight: 'good' },
            { label: 'Caché compartida', value: 'PROHIBIDA sin tenant+ACL', highlight: 'bad' },
          ],
        },
        hudPills: [
          { label: 'Aislamiento', value: '0% fuga contexto/caché', tone: 'olive' },
          { label: 'Regla Eval', value: 'No subir velocidad perdiendo precisión', tone: 'amber' },
        ],
        changedNodeIds: ['cache'],
        nodes: [
          { id: 'api', label: 'RAG Gateway', sublabel: 'request_id + budget', kind: 'api', x: 125, y: 220, tone: 'blue', status: 'normal' },
          { id: 'cache', label: 'Caché Tenant', sublabel: 'Key = tenant+acl+ver', kind: 'cache', x: 390, y: 220, tone: 'olive', status: 'highlighted', badge: 'AISLADA' },
          { id: 'otel', label: 'Suite Eval', sublabel: 'Recall · Citas · $/OK', kind: 'otel', x: 645, y: 220, tone: 'lavender', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'cache', type: 'response', label: 'Aislamiento OK' },
          { id: 'e2', from: 'cache', to: 'otel', type: 'event', label: 'Audita calidad/costo' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 160, burst: 'ok' },
          { edgeId: 'e2', durationMs: 680, dwellMs: 340, burst: 'ok' },
        ],
      },
      {
        id: 'crag-3',
        shortTitle: 'Trade-offs',
        tag: 'RESUMEN',
        title: 'Trade-off: calidad y seguridad frente a latencia y factura',
        paragraphs: ['Rechaza cualquier cambio que acelere respuestas a costa de filtrar datos o inventar citas:'],
        recapTable: {
          headers: ['Palanca', 'Qué mejora', 'Qué cuesta'],
          rows: [
            ['Búsqueda híbrida + Reranking', 'Mejor relevancia y menos alucinación', '+30–80 ms antes del LLM'],
            ['Caché aislada por tenant/ver', '0% contaminación entre clientes', 'Menor hit rate que caché global insegura'],
            ['RAG clásico vs. Agentes', 'Simplicidad, velocidad y costo predecible', 'Menos iteración automática; evaluar antes de sumar agentes'],
          ],
        },
        hudPills: [{ label: 'Regla', value: 'Evaluar antes de añadir agentes', tone: 'olive' }],
        nodes: [
          { id: 'llm', label: 'RAG Evaluado', sublabel: 'Híbrido + ACL + Cuota', kind: 'llm', x: 170, y: 220, tone: 'lavender', status: 'highlighted' },
          { id: 'otel', label: 'Calidad + FinOps', sublabel: '$/respuesta válida', kind: 'otel', x: 525, y: 220, tone: 'olive', status: 'highlighted' },
        ],
        edges: [{ id: 'e1', from: 'llm', to: 'otel', type: 'response', label: 'Mejora con evidencia' }],
        sequence: [{ edgeId: 'e1', durationMs: 780, dwellMs: 360, burst: 'ok' }],
      },
    ],
  },
]
