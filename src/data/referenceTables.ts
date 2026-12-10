import refSeguridad from './referenciaTemas/seguridad'
import refKubernetes from './referenciaTemas/kubernetes'
import refIacGitops from './referenciaTemas/iac-gitops'
import refAgentesIa from './referenciaTemas/agentes-ia'
import refStreaming from './referenciaTemas/streaming'
import refConsenso from './referenciaTemas/consenso'
import refRecuperacion from './referenciaTemas/recuperacion-desastres'
import refSlo from './referenciaTemas/slo'
import refEstructuras from './referenciaTemas/estructuras-probabilisticas'
import refCasos from './referenciaTemas/casos'

export interface ReferenceRow {
  term: string
  brief?: string
  cells: string[]
}

export interface ReferenceSection {
  id: string
  category: string
  title: string
  subtitle?: string
  useRichTextInFirstCol?: boolean
  headers: string[]
  rows: ReferenceRow[]
}

const BASE_SECTIONS: ReferenceSection[] = [
  {
    id: 'protocolos',
    category: 'Comunicación y Red Moderna',
    title: '1. Protocolos: REST vs. GraphQL vs. gRPC vs. SSE vs. WebSockets vs. HTTP/3',
    subtitle:
      'Fuentes: RFC 9110 (2022), especificación de GraphQL (sept. 2025), documentación de gRPC (2026), RFC 6455 (2011), estándar HTML de WHATWG para SSE (2026) y RFC 9114 (2022).',
    headers: ['Protocolo', 'Formato / Transporte', 'Ideal para', 'Trade-off real'],
    rows: [
      {
        term: 'REST',
        brief: 'Estilo estándar de API web usando URLs y verbos HTTP (GET, POST, PUT, DELETE).',
        cells: [
          'JSON sobre HTTP/1.1–3',
          'APIs públicas, CRUD clásico, caché HTTP',
          'Puede requerir varios viajes o enviar campos extra',
        ],
      },
      {
        term: 'GraphQL',
        brief: 'Lenguaje de consultas donde el cliente pide exactamente los campos que necesita.',
        cells: [
          'JSON con query declarativa',
          'Apps móviles y dashboards con vistas variadas',
          'Más complejo de cachear y proteger contra queries pesadas',
        ],
      },
      {
        term: 'gRPC',
        brief: 'Protocolo de llamadas remotas en binario compacto para comunicar servidores internos.',
        cells: [
          'Protobuf binario (HTTP/2)',
          'Microservicios internos de alto volumen',
          'Exige contratos .proto; menor soporte directo en navegador',
        ],
      },
      {
        term: 'SSE',
        brief: 'Server-Sent Events: canal HTTP de una sola vía donde el servidor empuja actualizaciones.',
        cells: [
          'text/event-stream (1 vía)',
          'Streaming de tokens LLM, alertas en vivo',
          'Solo servidor → cliente; vigilar proxies e intermediarios',
        ],
      },
      {
        term: 'WebSockets',
        brief: 'Conexión abierta y bidireccional continua entre navegador y servidor.',
        cells: [
          'Frames full-duplex',
          'Chats, juegos, edición colaborativa',
          'Debes programar reconexión, cursores y límites de buffer',
        ],
      },
      {
        term: 'HTTP/3 (QUIC)',
        brief: 'Versión moderna de HTTP sobre UDP que evita bloqueos y soporta cambios de red móvil.',
        cells: [
          'Flujos aislados sobre UDP',
          'Clientes móviles cambiando Wi-Fi ↔ 4G',
          'No acelera SQL lento; mantener siempre fallback HTTP/2',
        ],
      },
    ],
  },
  {
    id: 'almacenamiento',
    category: 'Datos y Concurrencia',
    title: '2. SQL por defecto y las 4 Familias NoSQL + Concurrencia',
    subtitle:
      'Fuentes: documentación de PostgreSQL 19 (2026) y Kleppmann y Riccomini, Designing Data-Intensive Applications, 2.ª ed. (2026).',
    headers: ['Motor / Familia', 'Explicación sencilla', 'Caso ideal'],
    rows: [
      {
        term: 'SQL (PostgreSQL)',
        brief: 'Base de datos relacional en tablas con filas, columnas y relaciones estrictas.',
        cells: [
          'Tablas con esquema, JOINs, ACID y MVCC',
          'Opción por defecto para la mayoría de productos: pedidos, pagos, reservas, inventario',
        ],
      },
      {
        term: 'Clave–Valor (Redis / DynamoDB)',
        brief: 'Almacén tipo diccionario donde buscas un valor directo usando una clave única.',
        cells: [
          'Casillero numerado en RAM o SSD',
          'Caché con TTL, sesiones compartidas, contadores de rate limit',
        ],
      },
      {
        term: 'Documentos (MongoDB)',
        brief: 'Base de datos que guarda objetos JSON completos en lugar de tablas rígidas.',
        cells: [
          'Expedientes JSON con campos variables',
          'Catálogos heterogéneos y agregados flexibles',
        ],
      },
      {
        term: 'Columnas Anchas (Cassandra / Scylla)',
        brief: 'BD distribuida donde cada fila agrupa miles de columnas ordenadas para escritura masiva.',
        cells: [
          'Archivadores por clave de partición',
          'Chats masivos, telemetría y alto volumen de escritura',
        ],
      },
      {
        term: 'Grafos (Neo4j)',
        brief: 'Base de datos enfocada en entidades (nodos) y las conexiones entre ellas (aristas).',
        cells: [
          'Nodos y relaciones de primer nivel',
          'Amigos de amigos, rutas, detección de fraude',
        ],
      },
      {
        term: 'Concurrencia (2 compradores, 1 asiento)',
        brief: 'Control de accesos simultáneos para que dos usuarios no modifiquen el mismo dato a la vez.',
        cells: [
          'UPDATE condicional o SELECT FOR UPDATE',
          'Jamás separar SELECT y UPDATE ni esperar pagos con TX abierta',
        ],
      },
    ],
  },
  {
    id: 'cache-cdn-objetos',
    category: 'Escalado, Caché y Media',
    title: '3. Caché, CDN, Object Storage y Búsqueda Textual',
    subtitle:
      'Fuentes: documentación de Redis (evicción), Cloudflare (purga), Amazon S3 (URL prefirmadas) y PostgreSQL 19 (búsqueda de texto), consultadas en 2026, y RFC 9111 (2022).',
    headers: ['Patrón / Capa', 'Cómo funciona en simple', 'Riesgo que debes controlar'],
    rows: [
      {
        term: 'Cache-Aside + TTL',
        brief: 'Caché bajo demanda (la app consulta caché y luego BD) + TTL (tiempo de caducidad).',
        cells: [
          'Lee caché; si falta, consulta BD y guarda con vencimiento',
          'Cache Stampede al caducar clave popular (usa coalescing + jitter)',
        ],
      },
      {
        term: 'Write-Through vs. Write-Back',
        brief: 'Estrategias de escritura: actualizar caché y BD juntos vs. guardar primero en caché.',
        cells: [
          'Escribe en ambos a la vez vs. caché primero y BD luego',
          'Write-Back arriesga pérdida o desorden si la caché cae',
        ],
      },
      {
        term: 'LRU vs. LFU',
        brief: 'Reglas de limpieza de memoria: borra lo menos reciente (LRU) o menos usado (LFU).',
        cells: [
          'Expulsa lo menos reciente vs. menos frecuente al llenar RAM',
          'Son políticas de capacidad, distintas de invalidar por cambio',
        ],
      },
      {
        term: 'CDN + Cache-Busting',
        brief: 'Red global de copias cercanas al usuario + nombres con hash para forzar recargas.',
        cells: [
          'Copias geográficas + nombre con hash (app.3f9a.js)',
          'Purga urgente si publicas algo indebido',
        ],
      },
      {
        term: 'Object Storage + URL Prefirmada',
        brief: 'Almacén de archivos en la nube (S3/R2) + enlace temporal seguro para subir o bajar directo.',
        cells: [
          'Subida directa del navegador a S3/R2; metadatos en SQL',
          'La URL puede reusarse hasta caducar; no loguear completa',
        ],
      },
      {
        term: 'Índice Invertido (FTS / OpenSearch)',
        brief: 'Estructura de búsqueda de texto completo (FTS) que mapea cada palabra a sus documentos.',
        cells: [
          'Palabra → lista de documentos',
          'Empieza en PostgreSQL FTS; otro motor exige sincronizar',
        ],
      },
    ],
  },
  {
    id: 'fiabilidad-observabilidad',
    category: 'Fiabilidad, Observabilidad y Seguridad 2026',
    title: '4. Producción: Fiabilidad, OpenTelemetry y Seguridad Moderna',
    subtitle:
      'Fuentes: microservices.io y Debezium sobre outbox (2026), Amazon Builders’ Library (2019), Google SRE Workbook (2018), OWASP Password Storage Cheat Sheet (2026) y RFC 9700 (2025).',
    headers: ['Mecanismo', 'Qué resuelve', 'Regla práctica verificada'],
    rows: [
      {
        term: 'Outbox + CDC + Idempotencia',
        brief: 'Buzón de eventos en BD · lector de cambios de BD · repetir sin duplicar efectos.',
        cells: [
          'Escritura dual BD + cola sin perder eventos',
          'Guardar cambio y outbox en la misma TX; consumidor idempotente',
        ],
      },
      {
        term: 'DLQ + Backoff/Jitter',
        brief: 'Cola de mensajes fallidos · espera creciente entre reintentos con azar aleatorio.',
        cells: [
          'Mensajes dañados y tormentas de reintentos',
          'NUNCA reintentar HTTP 400/403; SÍ 503/timeout y SQLSTATE 40001',
        ],
      },
      {
        term: 'Load Shedding + Circuit Breaker',
        brief: 'Descartar tráfico secundario bajo saturación · fusible que corta llamadas a servicios caídos.',
        cells: [
          'Picos extremos y caídas en cascada',
          'Descartar analíticas primero para salvar Pagos; servir fallback',
        ],
      },
      {
        term: 'OpenTelemetry (RED / USE / SLO)',
        brief: 'Estándar de observabilidad · métricas de servicio/recursos y metas de fiabilidad.',
        cells: [
          'Depurar con trazas, métricas y logs con trace_id',
          'Alertar por consumo rápido de Error Budget; evitar alta cardinalidad',
        ],
      },
      {
        term: 'Argon2id (OWASP 2026)',
        brief: 'Algoritmo moderno recomendado por OWASP para guardar contraseñas en hash seguro.',
        cells: [
          'Robo de tabla de contraseñas',
          'Preferido: 19 MiB, t=2, p=1; bcrypt solo legado (72 bytes máx.)',
        ],
      },
      {
        term: 'Cookie HttpOnly + OIDC/PKCE + Passkeys',
        brief: 'Cookie inaccesible a JS · login estándar seguro · acceso sin contraseña ligado al dominio.',
        cells: [
          'Secuestro de sesión y phishing',
          'Cookie es transporte, JWT es formato; + Secure, SameSite, CSRF y RBAC/ABAC en servidor',
        ],
      },
    ],
  },
  {
    id: 'ai-finops',
    category: 'Diseño de sistemas con IA y FinOps',
    title: '5. RAG en Producción y Economía Cloud (FinOps)',
    subtitle:
      'Fuentes: Lewis y otros, RAG (NeurIPS, 2020), OWASP Top 10 para aplicaciones LLM (2026), documentación de prompt caching de Anthropic (2026) y FinOps Foundation (2026).',
    headers: ['Bloque', 'Regla clave', 'Trampa costosa o insegura'],
    rows: [
      {
        term: 'Recuperación Híbrida + Reranking',
        brief: 'Buscar por texto exacto y significado (vectores) y reordenar los mejores fragmentos.',
        cells: [
          'Combina palabras clave + vectores y reordena Top-K',
          'Confiar solo en vectores sin evaluar recall ni fidelidad',
        ],
      },
      {
        term: 'Aislamiento ACL en RAG',
        brief: 'Lista de permisos por usuario/empresa aplicada antes de mostrar documentos al modelo IA.',
        cells: [
          'Filtrar tenant_id y permisos ANTES del LLM',
          'Compartir caché semántica entre empresas (fuga de datos)',
        ],
      },
      {
        term: 'Prefix/KV Cache vs. Semántica',
        brief: 'Reusar cálculos del inicio idéntico del prompt vs. reusar respuestas a preguntas parecidas.',
        cells: [
          'Reutiliza prefijo idéntico vs. preguntas parecidas',
          'Confundirlas o no versionar la caché al actualizar documentos',
        ],
      },
      {
        term: 'Cuotas de Tokens + SSE',
        brief: 'Límites de texto procesado por el LLM + envío progresivo de la respuesta por streaming.',
        cells: [
          'Presupuestar tokens + cancelar si desconecta cliente',
          'Limitar solo QPS: a igual precio por token, 1 prompt de 20,000 tokens cuesta 100× uno de 200 (20,000 / 200)',
        ],
      },
      {
        term: 'FinOps real',
        brief: 'Disciplina de medir y controlar el costo real en la nube por cada operación útil.',
        cells: [
          'Medir $/1,000 ops útiles, egress y $/respuesta RAG válida',
          'Ignorar egress de S3, N+1 en BD o logs sin retención',
        ],
      },
    ],
  },
  {
    id: 'benchmarks-verificados',
    category: 'Benchmarks con Fuente y Año',
    title: '6. Referencias de Latencia Verificadas (sin inventar leyes universales)',
    subtitle:
      'Cada cifra conserva su contexto, fuente real y nivel de confianza. Una cifra aislada nunca reemplaza medir tu propio sistema.',
    headers: ['Operación', 'Cifra publicable', 'Fuente y año', 'Cómo interpretarla'],
    rows: [
      {
        term: 'RAM DDR5 (acceso)',
        brief: 'Lectura directa en la memoria principal volátil del servidor.',
        cells: [
          'Ejemplos de 44 y 49 ns',
          'PassMark (act. nov 2026) · Conf. Media',
          'Agregado por hardware; depende de placa/CPU, no es rango universal',
        ],
      },
      {
        term: 'SSD NVMe empresarial (PM9D3a)',
        brief: 'Disco de estado sólido de alta velocidad conectado directo al bus PCIe.',
        cells: [
          '65 µs lectura aleatoria',
          'Lenovo Press (may 2026) · Conf. Media',
          'Especificación del disco, NO el p99 de una transacción API completa',
        ],
      },
      {
        term: 'Red dentro de 1 AZ',
        brief: 'Comunicación entre servidores dentro de una misma Zona de Disponibilidad (centro de datos).',
        cells: [
          '< 1 ms RTT típico',
          'AWS Architecture (2021) · Conf. Media',
          'Referencia oficial anterior a 2024; útil como orden de magnitud',
        ],
      },
      {
        term: 'Red entre AZ (misma región)',
        brief: 'Viaje de red entre dos centros de datos físicos separados dentro de la misma ciudad/región.',
        cells: [
          'Milisegundos de un dígito',
          'AWS Multi-Region (2025) · Conf. Alta',
          'Orientación de diseño; depende de la pareja de zonas',
        ],
      },
      {
        term: 'Intercontinental (US East → UK South)',
        brief: 'Latencia física por distancia geográfica viajando por fibra óptica submarina.',
        cells: [
          '78 ms RTT (p50)',
          'Azure Network Latency (jul 2026) · Conf. Alta',
          'Backbone entre regiones; East US → Japan East mide 162 ms p50',
        ],
      },
      {
        term: 'HTTP/3 vs. no HTTP/3 (conexión)',
        brief: 'Tiempo de negociación inicial (handshake) al abrir una conexión segura con el servidor.',
        cells: [
          'p50: 130 vs. 174 ms · p95: 579 vs. 695 ms',
          'Cloudflare (mar 2024) · Conf. Alta',
          'Estudio de establecimiento de conexión; no acelera SQL del backend',
        ],
      },
      {
        term: 'LLM TTFT (32k tokens, Llama-3.1-8B)',
        brief: 'Tiempo hasta el primer token (TTFT) al procesar un contexto largo de ~32 mil tokens.',
        cells: [
          '4.83 s sin prefix cache · 0.17 s con caché',
          'Google Model Garden (2025/2026) · Conf. Media',
          'Caso publicado concreto; con >100k tokens el prefill puede tardar decenas de segundos',
        ],
      },
    ],
  },
  {
    id: 'seis-mitos',
    category: 'Criterio Experto',
    title: '7. Seis Mitos Frecuentes de System Design vs. Realidad',
    subtitle:
      'Fuentes: M. Fowler, «Monolith First» (2015); Gilbert y Lynch (2002) y Brewer (IEEE Computer, 2012) sobre CAP; Google SRE (2016) y Confluent (2017) sobre exactly-once.',
    useRichTextInFirstCol: true,
    headers: ['Mito popular', 'Realidad en producción'],
    rows: [
      {
        term: '«Necesitas microservicios desde el día 1»',
        cells: [
          'Falso: empiezan costando coordinación y despliegues. Un monolito modular bien probado suele ganar al inicio.',
        ],
      },
      {
        term: '«NoSQL siempre escala mejor que SQL»',
        cells: [
          'Falso: depende de índices, partición y patrón de acceso. SQL se replica/distribuye y NoSQL también sufre hot shards.',
        ],
      },
      {
        term: '«100% de disponibilidad es alcanzable»',
        cells: [
          'Falso: un SLA contractual no elimina fallos físicos. Usa SLO realistas (p. ej. 99.9 %) y Error Budget.',
        ],
      },
      {
        term: '«CAP significa elegir 2 de 3 para toda la BD»',
        cells: [
          'Falso: el trade-off relevante ocurre durante particiones de red y se decide por operación, no por marca de BD.',
        ],
      },
      {
        term: '«Una cola exactly-once evita cobros dobles»',
        cells: [
          'Falso: esa garantía es interna al broker; un efecto externo SIEMPRE exige Idempotencia y estado coordinado.',
        ],
      },
      {
        term: '«Caché, HTTP/3 o vectores siempre aceleran»',
        cells: [
          'Falso: caché añade estampidas, HTTP/3 no arregla SQL sin índice y vectores no garantizan relevancia. Mide primero.',
        ],
      },
    ],
  },
  {
    id: 'rubrica-100',
    category: 'Evaluación y Revisión IA',
    title: '8. Rúbrica de Diseño (100 pts): qué evalúa un arquitecto real',
    subtitle:
      'Rúbrica propia del curso (2026), no un estándar de la industria: un diseño simple que cumple sus invariantes supera a uno lleno de cajas «modernas» que pierde datos o dinero.',
    headers: ['Dimensión', 'Peso', 'Evidencia concreta exigida'],
    rows: [
      {
        term: 'Requisitos y supuestos',
        brief: '¿Cuánto tráfico real habrá y qué operación no puede fallar?',
        cells: ['15 pts', 'Carga estimada, operación crítica y SLO explícitos'],
      },
      {
        term: 'Corrección y concurrencia',
        brief: '¿Los datos se mantienen íntegros si 100 usuarios actúan al mismo tiempo?',
        cells: ['25 pts', 'Invariante claro y pruebas adversarias (ej. 100 compras a 1 asiento)'],
      },
      {
        term: 'Fiabilidad y recuperación',
        brief: '¿Qué pasa si se cae una dependencia y cómo vuelve el sistema a la normalidad?',
        cells: ['20 pts', 'Fallo parcial inyectado, reintentos seguros y restauración probada'],
      },
      {
        term: 'Medición y diagnóstico',
        brief: '¿Cómo demuestras con datos reales dónde está el cuello de botella?',
        cells: ['15 pts', 'EXPLAIN (ANALYZE, BUFFERS), trazas con spans y percentiles p95/p99'],
      },
      {
        term: 'Seguridad y privacidad',
        brief: '¿Quién puede ver o modificar cada dato y cómo proteges secretos?',
        cells: ['15 pts', 'Autorización en servidor (RBAC/ABAC), secretos fuera de Git y aislamiento'],
      },
      {
        term: 'Costos y comunicación',
        brief: '¿Cuánto cuesta operarlo y por qué descartaste otras opciones?',
        cells: ['10 pts', 'Estimación FinOps auditable y alternativa descartada con motivo'],
      },
    ],
  },
]

/** Tablas base + las de temas 2025–2026, cada una en su archivo de referenciaTemas/. */
export const REFERENCE_SECTIONS: ReferenceSection[] = [
  ...BASE_SECTIONS,
  refSeguridad,
  refKubernetes,
  refIacGitops,
  refAgentesIa,
  refStreaming,
  refConsenso,
  refRecuperacion,
  refSlo,
  refEstructuras,
  refCasos,
]
