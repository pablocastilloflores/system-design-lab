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
]
