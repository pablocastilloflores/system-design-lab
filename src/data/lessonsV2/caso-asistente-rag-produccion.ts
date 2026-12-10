import type { Lesson } from '../types'

/**
 * Módulo 09 · Sistemas completos — reescritura v2 del caso «Asistente RAG en producción».
 * Documento de diseño en 7 pasos: requisitos → estimación → API → modelo de datos → HLD → LLD → fallos y trade-offs.
 * No redefine lo que enseña `ai-system-design-rag-finops` (RAG, TTFT, caché semántica, FinOps…): lo aplica.
 * Fuentes: ver `references` (visibles para el alumno).
 */
const lesson: Lesson = {
  id: 'caso-asistente-rag-produccion',
  moduleId: '09-sistemas-completos',
  levelId: 4,
  orderInModule: 80,
  template: 'v2',
  title: 'Caso completo: HLD/LLD · Asistente RAG en producción',
  summary:
    'Documento de diseño completo de un asistente multiempresa sobre documentos privados: requisitos, napkin math de tokens e índice, API con streaming y cuotas, modelo de datos versionado, los dos caminos (ingesta y consulta), aislamiento estricto, re-indexación sin caída y qué hacer cuando todo falla.',
  durationMin: 18,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: [
    'calculo-rapido',
    'rate-limiting-retries',
    'monolito-microservicios-colas',
    'outbox-cdc-idempotencia',
    'ai-system-design-rag-finops',
  ],
  introducesTerms: ['HNSW', 'Alias de índice', 'Cuantización'],
  relatedChallengeIds: ['reto-rag-finops', 'audit-rag-cache-leak'],
  youWillLearn: [
    'Cómo convertir «un asistente seguro y rápido» en requisitos verificables y qué dejar fuera de alcance',
    'Napkin math de un RAG: consultas/s de pico, tokens por consulta, tamaño del índice vectorial y factura mensual',
    'Una API con streaming SSE, ingesta asíncrona (202), cancelación y cuotas con 429',
    'Un modelo de datos con ACL por tenant y versionado del índice, y cómo re-indexar sin caída con un alias',
    'Cómo responder a la caída del proveedor, a la prompt injection y a una fuga entre tenants, y cómo crecer 10×',
  ],
  defaultSim: {
    qps: 1200,
    replicas: 3,
    cacheEnabled: true,
    cacheTtlSec: 120,
    nodeFailure: false,
    protocol: 'REST',
    scenarioKind: 'rag',
    tokenBudgetEnabled: false,
  },
  mission: {
    title: 'Mini-misión: Pico 10× con una réplica del orquestador caída',
    goalText:
      'Ahora el asistente lo usa toda la región: 1,200 QPS, unas 60 veces el pico que estimaste (el simulador trabaja a otra escala que tu cuenta). Con una réplica caída (no la apagues), logra 0% de riesgo de fuga entre tenants, 0% de errores, p95 < 150 ms y una factura simulada menor a $650/mes.',
    hint: 'Hay dos causas distintas. La fuga y la factura se corrigen con la palanca «Cuota Tokens + Caché ACL»; los errores, con capacidad para absorber la caída (N+1). Ojo: sobredimensionar también rompe el presupuesto.',
    initialSim: {
      qps: 1200,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 120,
      nodeFailure: true,
      protocol: 'REST',
      scenarioKind: 'rag',
      tokenBudgetEnabled: false,
    },
    levers: ['tokenBudgetEnabled'],
    solutionHintPatch: { tokenBudgetEnabled: true, replicas: 3 },
    evaluate: (p, res) => ({
      passed:
        p.nodeFailure &&
        res.consistencyRiskPct === 0 &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 150 &&
        res.monthlyCostUsd < 650,
      progressText: `Caída: ${p.nodeFailure ? 'activa' : 'APAGADA (vuelve a activarla)'} · Cuota + caché ACL: ${p.tokenBudgetEnabled ? 'ON' : 'OFF'} · Fuga: ${res.consistencyRiskPct}% · Errores: ${res.errorRatePct}% · p95: ${res.p95LatencyMs} ms · Factura simulada: $${res.monthlyCostUsd}/mes`,
    }),
  },
  steps: [
    // -----------------------------------------------------------------------
    // 1. Requisitos funcionales, no funcionales y fuera de alcance
    // -----------------------------------------------------------------------
    {
      id: 'crag-1',
      shortTitle: 'Requisitos',
      tag: 'PROBLEMA',
      title: 'Requisitos: qué debe hacer el asistente y qué NO vamos a construir',
      paragraphs: [
        'Este es el último caso y el que más integra: colas para cargar documentos, idempotencia, costos, seguridad y una compuerta de calidad antes de desplegar. En pagos no podía perderse un centavo; aquí no puede filtrarse un documento. OWASP (2026) advierte que la búsqueda por similitud suele recorrer el índice completo antes de aplicar el control de acceso: un mal diseño puede citarle a un cliente el contrato de otro.',
        'Una empresa SaaS vende un asistente para que los empleados de sus clientes pregunten sobre sus propios documentos: reglamentos, contratos, manuales. Cada cliente es un tenant. Las piezas de RAG ya las conoces de la lección «Diseño de sistemas con IA: RAG en producción y FinOps»; aquí las ensamblamos como un documento de diseño real, y todo documento de diseño empieza acordando qué se construye y con qué metas.',
        'Requisitos funcionales: (1) subir o actualizar documentos y poder consultarlos en minutos; (2) preguntar en lenguaje natural y recibir una respuesta con citas al fragmento exacto; (3) que el asistente diga «no lo encuentro» si no hay evidencia; (4) poder detener una respuesta en curso; (5) que al revocar el acceso a un documento deje de citarse.',
        'Requisitos no funcionales (metas que fijamos nosotros, no mediciones de la industria). Calidad: ninguna versión sale a producción si empeora en el conjunto dorado. Aislamiento: cero fragmentos de otro tenant, o sin permiso, en el prompt, la caché o los logs; es un invariante, no un porcentaje. Latencia percibida: TTFT p95 ≤ 2 s; la respuesta completa puede tardar más porque llega por streaming.',
        'Costo: tope de tokens por tenant y una meta de costo por respuesta útil que revisamos cada mes. Fuera de alcance, y por escrito: agentes que ejecutan acciones (enviar correos, editar tickets), entrenar o afinar modelos propios, conectores en vivo a bases de datos operativas y búsqueda sobre imágenes o audio. Escribir lo que NO haces evita que el diseño crezca sin control.',
      ],
      callout: {
        kind: 'idea',
        title: 'Ya lo sabes · Nuevo aquí',
        text: 'Ya lo sabes: embeddings, búsqueda híbrida y FinOps (Diseño de sistemas con IA: RAG en producción y FinOps), colas y workers para la ingesta (Monolito, microservicios y colas), Outbox e idempotencia (Outbox, CDC e Idempotencia), circuit breaker y reintentos (Rate limiting, reintentos y circuit breakers) y transmitir la respuesta por SSE (Polling, SSE y WebSockets). Nuevo aquí: aislar a cada cliente dentro del propio índice (no con un filtro después), el alias de índice para cambiar de versión sin apagar nada y el presupuesto de tokens por cliente.',
      },
      why: 'Sin metas medibles no hay forma de decidir los trade-offs de los pasos siguientes. «Que sea rápido» no se puede probar; «TTFT p95 ≤ 2 s» sí, y te dice cuánto tiempo le queda a la búsqueda, al Reranking y al modelo antes del primer token.',
      commonMistake:
        'Escribir «el asistente debe ser seguro» como requisito. No es verificable. Conviértelo en un invariante con prueba automática: «una pregunta del tenant B jamás recupera un fragmento del tenant A», y córrela en cada despliegue junto al resto del conjunto dorado.',
      infoCard: {
        title: 'Metas no funcionales (supuestos de diseño)',
        rows: [
          { label: 'Aislamiento', value: '0 fragmentos ajenos (invariante)', highlight: 'good' },
          { label: 'Latencia percibida', value: 'TTFT p95 ≤ 2 s con streaming' },
          { label: 'Calidad', value: 'Sin regresiones en el conjunto dorado' },
          { label: 'Costo', value: 'Tope de tokens por tenant', highlight: 'warn' },
          { label: 'Fuera de alcance', value: 'Agentes con acciones, fine-tuning', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Usuarios', value: 'Empleados de 200 empresas', tone: 'amber' },
        { label: 'Invariante', value: '0 fragmentos ajenos', tone: 'olive' },
      ],
      changedNodeIds: ['api'],
      nodes: [
        {
          id: 'client',
          label: 'Empleado tenant B',
          sublabel: '¿Política de viáticos?',
          kind: 'client',
          x: 145,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: { role: 'Empleado de una empresa cliente que pregunta sobre documentos de SU empresa.', samplePayload: 'POST /v1/answers { "question": "¿Cuál es el tope de viáticos?" }' },
        },
        {
          id: 'api',
          label: 'Asistente RAG',
          sublabel: 'Citas · abstención',
          kind: 'api',
          x: 425,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: 'SLO',
          inspector: { role: 'El sistema que vamos a diseñar: responde con citas o se abstiene, sin cruzar datos entre empresas.' },
        },
        {
          id: 'docs',
          label: 'Docs del tenant',
          sublabel: 'PDF · wiki · ACL',
          kind: 'storage',
          x: 655,
          y: 220,
          tone: 'lavender',
          status: 'normal',
          inspector: { role: 'Documentos privados de cada empresa, con permisos por grupo.' },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Pregunta' },
        { id: 'e2', from: 'api', to: 'client', type: 'response', label: 'Respuesta + citas' },
        { id: 'e3', from: 'docs', to: 'api', type: 'event', label: 'Solo su tenant', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 360, burst: 'ok' },
      ],
    },

    // -----------------------------------------------------------------------
    // 2. Estimación napkin math
    // -----------------------------------------------------------------------
    {
      id: 'crag-2',
      shortTitle: 'Estimación',
      tag: 'TÉCNICA',
      title: 'Napkin math: el recurso escaso es el token, no la CPU',
      paragraphs: [
        'Supuestos (decisiones nuestras para estimar): 200 tenants, 20,000 usuarios activos al día (DAU) y 10 preguntas por usuario. Son 200,000 consultas/día, en promedio 200,000 ÷ 86,400 ≈ 2.3 por segundo. Pero se concentran en horario laboral: en 8 horas son ≈ 7/s y, con picos de ×3, ≈ 20 consultas/s. Se diseña para el pico, no para el promedio.',
        'Tokens por consulta (supuesto): 1,000 de instrucciones fijas + 5 fragmentos × 500 + 500 de pregunta e historial = 4,000 tokens de entrada y 400 de salida. Al día: 800 millones de entrada y 80 millones de salida. 20 consultas/s no asustan a tus servidores, pero son 80,000 tokens/s de entrada al LLM.',
        'Factura del LLM con un modelo intermedio a $2 por millón de tokens de entrada y $10 por millón de salida (lista de Anthropic para Claude Sonnet 5.5, dic. 2026): 4,000 × $2/M = $0.008 más 400 × $10/M = $0.004, o sea $0.012 por consulta. × 200,000 = $2,400/día ≈ $72,000/mes. Si las 1,000 instrucciones fijas se leen de la caché del proveedor (0.05× en ese modelo), ahorras casi $0.002 por consulta: ≈ $11,000/mes.',
        'Índice (supuesto): 10,000 documentos por tenant × 10 fragmentos = 20 millones de fragmentos. Con text-embedding-3-small cada vector tiene 1,536 números (OpenAI, 2026); en float32 son 4 bytes cada uno, ≈ 6 KB por vector y ≈ 123 GB solo de vectores. Encima va el grafo HNSW, el índice que encuentra vecinos parecidos sin comparar todos los vectores; supón +50% y mídelo en tu base.',
        'Embeddings: indexar todo desde cero son 20 M × 500 = 10,000 millones de tokens; a $0.02 por millón (OpenAI, 2026) cuesta ≈ $200. La ingesta diaria (supuesto: 200,000 fragmentos nuevos o cambiados) cuesta ≈ $2. Conclusión: la factura la dominan la generación y la RAM del índice. Re-indexar es barato en dinero pero caro en tiempo, y eso marcará el paso 6.',
      ],
      why: 'Las API de LLM cobran por token, no por petición, y el token de salida suele costar varias veces el de entrada: en la lista de precios de Anthropic usada en este paso, 5 veces. Por eso un sistema pequeño en QPS puede costar decenas de miles de dólares al mes. Anthropic lanzó la caché de prompts en agosto de 2024 justamente para abaratar la parte del prompt que se repite en cada llamada.',
      commonMistake:
        'Estimar con el promedio diario (2.3/s) en vez del pico (≈ 20/s), o contar peticiones en vez de tokens. Dos consultas pesan igual en el QPS, pero una que arrastra 20 fragmentos (≈ 11,500 tokens) cuesta casi el triple que una con 5.',
      whenNotToUse:
        'No refines la estimación hasta el centavo: los supuestos (DAU, tokens por consulta) tienen más error que cualquier decimal. El napkin math sirve para descubrir qué domina (aquí, tokens de generación y memoria del índice) y en qué orden de magnitud estás; luego mides en producción.',
      infoCard: {
        title: 'Napkin math del caso (supuestos marcados)',
        rows: [
          { label: 'Consultas (supuesto)', value: '200,000/día · pico ≈ 20/s' },
          { label: 'Tokens/consulta (supuesto)', value: '4,000 entrada + 400 salida' },
          { label: 'LLM (Sonnet 5.5, dic. 2026)', value: '$0.012/consulta ≈ $72,000/mes', highlight: 'warn' },
          { label: 'Vectores (1,536 dims)', value: '20 M × 6 KB ≈ 123 GB + HNSW', highlight: 'warn' },
          { label: 'Embeddings iniciales', value: '≈ $200 ($0.02/M, OpenAI 2026)', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'Pico', value: '≈ 20 consultas/s', tone: 'blue' },
        { label: 'Entrada al LLM', value: '≈ 80,000 tokens/s', tone: 'amber' },
        { label: 'Factura LLM', value: '≈ $72,000/mes', tone: 'coral' },
      ],
      changedNodeIds: ['llm'],
      nodes: [
        {
          id: 'client',
          label: '20,000 DAU',
          sublabel: '10 preguntas/día',
          kind: 'client',
          x: 110,
          y: 220,
          tone: 'amber',
          status: 'normal',
        },
        {
          id: 'api',
          label: 'Orquestador',
          sublabel: 'Pico ≈ 20/s',
          kind: 'api',
          x: 385,
          y: 220,
          tone: 'blue',
          status: 'normal',
          inspector: { role: 'Para la CPU, 20 peticiones/s es poco; lo caro es lo que envía al modelo.' },
        },
        {
          id: 'llm',
          label: 'LLM',
          sublabel: '$0.012 por consulta',
          kind: 'llm',
          x: 655,
          y: 220,
          tone: 'lavender',
          status: 'hot',
          badge: '$72k/MES',
          inspector: { role: 'Cobra por token de entrada y de salida: aquí se concentra la factura.', samplePayload: '4,000 tokens entrada · 400 tokens salida' },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: '200,000/día' },
        { id: 'e2', from: 'api', to: 'llm', type: 'request', label: '4,000 tokens' },
        { id: 'e3', from: 'api', to: 'client', type: 'response', label: '400 tokens' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 360 },
      ],
    },

    // -----------------------------------------------------------------------
    // 3. API
    // -----------------------------------------------------------------------
    {
      id: 'crag-3',
      shortTitle: 'API',
      tag: 'SOLUCIÓN',
      title: 'API: consulta con streaming, ingesta asíncrona, cancelación y cuotas',
      paragraphs: [
        'Consulta: POST /v1/answers con { question, conversation_id, max_output_tokens } y el JWT en la cabecera Authorization. Responde 200 con Content-Type: text/event-stream y eventos tipados: meta (request_id y versiones), token (texto), citation (doc_id, versión, página), done (tokens usados) y error. El tenant y los grupos salen del JWT verificado, nunca del cuerpo.',
        '¿Por qué POST y no GET? La pregunta puede ser larga y no debe quedar en los logs de URLs. Pero el EventSource del navegador solo recibe una URL y la opción withCredentials (MDN, 2026): no envía cuerpo ni cabeceras propias. Por eso el cliente usa fetch() y lee la respuesta como flujo, con el mismo formato SSE.',
        'Errores a mitad del flujo: una vez enviado el 200, ya no puedes cambiar el código HTTP. Si el modelo falla en el token 150, emites un evento error y cierras. La propia API de Anthropic documenta este caso: con streaming SSE, un error puede llegar después del 200 (docs de errores, 2026). Tu cliente debe manejar los dos caminos.',
        'Cancelación: si el usuario pulsa «detener» o cierra la pestaña, el cliente aborta la petición (AbortController) y, para clientes que no pueden abortar, existe DELETE /v1/answers/{request_id}. El orquestador corta la llamada al LLM en ese momento: cada token que nadie leerá también se paga.',
        'Ingesta: POST /v1/documents (el archivo se sube aparte con una URL prefirmada) responde 202 Accepted con { doc_id, version, status: "queued" }, y GET /v1/documents/{doc_id} muestra queued → indexing → ready o failed. Lleva Idempotency-Key: reintentar la subida no crea versiones duplicadas.',
        'Cuotas: antes del primer byte, el gateway reserva del saldo del tenant los tokens estimados (entrada + max_output_tokens) y al final ajusta con el uso real. Sin saldo: 429 con Retry-After y un cuerpo que dice qué cuota se agotó. 429 significa «superaste TU cuota»; si el proveedor está caído, responde 503: no mezcles los dos.',
      ],
      why: 'Jakob Nielsen resumió en 1993 los tres límites del tiempo de respuesta: 0.1 s se siente instantáneo, 1 s mantiene el hilo de pensamiento y hacia los 10 s la persona pierde la atención. Una respuesta larga de un LLM supera con facilidad ese último límite; por eso las API de los proveedores transmiten los tokens por SSE: el primero aparece pronto y el resto llega mientras se lee.',
      commonMistake:
        'Enviar el 200 y empezar a transmitir antes de revisar el JWT, el saldo y los permisos. Si la cuota falla después, ya no puedes devolver 429. Valida todo lo barato antes del primer byte y deja para el flujo solo lo que de verdad ocurre durante la generación.',
      whenNotToUse:
        'El streaming SSE sobra si quien consume es un proceso por lotes (resumir 10,000 contratos durante la noche): ahí conviene un trabajo asíncrono con 202 y consulta de estado, e incluso la API por lotes del proveedor, que Anthropic cobra con 50% de descuento (precios, dic. 2026).',
      infoCard: {
        title: 'Contrato de la API (resumen)',
        rows: [
          { label: 'POST /v1/answers', value: '200 text/event-stream', highlight: 'good' },
          { label: 'DELETE /v1/answers/{id}', value: 'Cancela la generación (204)' },
          { label: 'POST /v1/documents', value: '202 Accepted + doc_id' },
          { label: 'Sin saldo de tokens', value: '429 + Retry-After', highlight: 'warn' },
          { label: 'Falla a mitad del flujo', value: 'Evento error (ya se envió el 200)', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Consulta', value: 'POST + SSE', tone: 'blue' },
        { label: 'Ingesta', value: '202 + estado', tone: 'amber' },
        { label: 'Cuota', value: '429 antes del 1.er byte', tone: 'coral' },
      ],
      changedNodeIds: ['api'],
      nodes: [
        {
          id: 'client',
          label: 'Navegador',
          sublabel: 'fetch() + stream',
          kind: 'client',
          x: 95,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: { role: 'Envía la pregunta por POST y lee los eventos SSE a medida que llegan; puede abortar.', samplePayload: 'event: token\ndata: {"text":"El tope es"}' },
        },
        {
          id: 'api',
          label: 'Gateway',
          sublabel: 'JWT + saldo tokens',
          kind: 'api',
          x: 300,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: 'CUOTA',
          inspector: { role: 'Verifica identidad y saldo antes del primer byte; responde 429 o abre el flujo.', samplePayload: 'HTTP/1.1 429 Too Many Requests · Retry-After: 3600' },
        },
        {
          id: 'q',
          label: 'Cola ingesta',
          sublabel: '202 Accepted',
          kind: 'queue',
          x: 495,
          y: 115,
          tone: 'amber',
          status: 'normal',
          inspector: { role: 'Recibe los documentos subidos; se procesan en segundo plano.' },
        },
        {
          id: 'llm',
          label: 'LLM',
          sublabel: 'Cancelable',
          kind: 'llm',
          x: 645,
          y: 265,
          tone: 'lavender',
          status: 'normal',
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'POST + JWT' },
        { id: 'e2', from: 'api', to: 'q', type: 'event', label: 'Encola doc' },
        { id: 'e3', from: 'api', to: 'llm', type: 'request', label: 'Con saldo' },
        { id: 'e4', from: 'llm', to: 'client', type: 'response', label: 'Eventos SSE' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 110 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 620, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e4', durationMs: 700, dwellMs: 320, burst: 'ok' },
      ],
    },

    // -----------------------------------------------------------------------
    // 4. Modelo de datos
    // -----------------------------------------------------------------------
    {
      id: 'crag-4',
      shortTitle: 'Modelo de datos',
      tag: 'CLAVE',
      title: 'Modelo de datos: documentos, chunks, ACL por tenant y versiones del índice',
      paragraphs: [
        'Regla de base: PostgreSQL y el Object Storage son la fuente de verdad; el índice vectorial es una copia derivada que se puede reconstruir desde cero. Si un día lo pierdes o cambias de modelo, regeneras todo sin pedirle nada al cliente.',
        'documents(tenant_id, doc_id, version, title, source_uri, acl_groups, status, content_hash), con llave (tenant_id, doc_id, version). El content_hash evita reprocesar un archivo que no cambió. chunks(tenant_id, chunk_id, doc_id, doc_version, page, text, token_count, acl_groups): la ACL se guarda por fragmento, porque un documento casi público puede tener un párrafo confidencial.',
        'En el índice, cada punto lleva el vector y un payload con tenant_id, acl_groups, doc_id y doc_version, para filtrar DENTRO de la búsqueda. Guarda grupos («rrhh», «legal»), no usuarios: los grupos del usuario llegan en su JWT, y alguien que entra o sale de un equipo no obliga a reescribir millones de puntos.',
        'index_versions(index_version, embedding_model, dims, chunking_config, status) registra cómo se construyó cada índice. Las consultas no apuntan a chunks_v7, sino a un alias de índice: un nombre estable (rag_live) que apunta al índice físico vigente. Moverlo de v7 a v8 es una sola operación atómica (Qdrant, guía de migración de embeddings, 2026).',
        'Por último, tenant_usage(tenant_id, day, tokens_in, tokens_out, budget) para las cuotas, y tenant_state(tenant_id, corpus_version), un contador que sube con cada ingesta o cambio de permisos del tenant; la caché lo usará en el paso 6. Al revocar un acceso, la actualización de documents y su evento salen juntos gracias al Outbox.',
      ],
      why: 'Cambiar de modelo de Embeddings es habitual (salen modelos mejores o más baratos), y los vectores de modelos distintos no son comparables: medir la distancia entre una pregunta embebida con el modelo B y fragmentos del modelo A no significa nada. Sin una versión de índice explícita, migrar obliga a borrar y reconstruir con el servicio caído.',
      commonMistake:
        'Guardar la ACL solo en PostgreSQL y filtrar después de buscar, o copiar al índice la lista de usuarios lectores. Lo primero filtra tarde (lo ajeno ya salió del índice); lo segundo convierte cada cambio de equipo en millones de escrituras. Indexa grupos por fragmento y resuelve los grupos del usuario en la consulta.',
      infoCard: {
        title: 'Esquema mínimo',
        rows: [
          { label: 'documents', value: 'tenant_id · doc_id · version · acl_groups' },
          { label: 'chunks', value: 'chunk_id · doc_version · page · acl_groups' },
          { label: 'Payload del vector', value: 'tenant_id + acl_groups + doc_version', highlight: 'good' },
          { label: 'index_versions', value: 'modelo · dims · chunking · status' },
          { label: 'Alias rag_live', value: '→ chunks_v7 (cambia atómico)', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'Fuente de verdad', value: 'PostgreSQL + Object Storage', tone: 'olive' },
        { label: 'Índice', value: 'Derivado y versionado', tone: 'lavender' },
      ],
      changedNodeIds: ['idx'],
      nodes: [
        {
          id: 'w',
          label: 'Worker ingesta',
          sublabel: 'doc_id + version',
          kind: 'service',
          x: 125,
          y: 220,
          tone: 'blue',
          status: 'normal',
        },
        {
          id: 'pg',
          label: 'PostgreSQL',
          sublabel: 'documents · chunks',
          kind: 'db',
          x: 390,
          y: 220,
          tone: 'olive',
          status: 'normal',
          inspector: { role: 'Fuente de verdad de documentos, fragmentos, permisos, versiones y cuotas.', samplePayload: 'SELECT * FROM chunks WHERE tenant_id = $1 AND doc_id = $2' },
        },
        {
          id: 'idx',
          label: 'Índice vectorial',
          sublabel: 'rag_live → v7',
          kind: 'db',
          x: 645,
          y: 220,
          tone: 'lavender',
          status: 'highlighted',
          badge: 'ALIAS',
          inspector: { role: 'Copia derivada: vector + payload (tenant, grupos, versión). Se consulta siempre por el alias.', samplePayload: '{ "tenant_id": "B", "acl_groups": ["rrhh"], "doc_version": 3 }' },
        },
      ],
      edges: [
        { id: 'e1', from: 'w', to: 'pg', type: 'request', label: 'Doc + chunks' },
        { id: 'e2', from: 'pg', to: 'idx', type: 'event', label: 'Vector + payload' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 680, dwellMs: 340, burst: 'ok' },
      ],
    },

    // -----------------------------------------------------------------------
    // 5. HLD: dos caminos
    // -----------------------------------------------------------------------
    {
      id: 'crag-5',
      shortTitle: 'HLD',
      tag: 'SOLUCIÓN',
      title: 'HLD: dos caminos que solo se tocan en el índice',
      paragraphs: [
        'Camino de ingesta (asíncrono): la API guarda el archivo en Object Storage y, en una sola transacción, la fila de documents y un evento en la tabla Outbox; un relay lo publica en la cola. Los workers extraen el texto, hacen el chunking, calculan Embeddings en lotes, escriben en el índice y marcan el documento como ready.',
        '¿Por qué una cola? Un PDF de 300 páginas tarda, y el alta de un cliente nuevo puede traer 10,000 documentos de golpe: ese pico no debe frenar las consultas. Los workers escalan según la profundidad de la cola. Un PDF corrupto que falla siempre es un mensaje venenoso: tras N intentos va a la DLQ y el documento queda en failed, visible para el usuario.',
        'Como la entrega es al-menos-una-vez, el worker es idempotente: la clave (tenant_id, doc_id, version) y el content_hash hacen que procesar dos veces el mismo mensaje deje el mismo resultado, sin fragmentos duplicados.',
        'Camino de consulta (en línea): gateway (JWT y cuota) → orquestador → caché semántica aislada → embedding de la pregunta → búsqueda híbrida con filtro de tenant y grupos → Reranking → LLM con streaming → Guardrails de salida (cada cita debe existir y estar autorizada) → eventos SSE al cliente.',
        'Presupuesto del TTFT (supuesto de diseño): si la meta es 2 s en p95, reparte, por ejemplo, ≤ 300 ms para caché, búsqueda y Reranking, y el resto para la cola y el prefill del modelo. Los dos caminos solo se tocan en PostgreSQL y en el índice: se escalan y despliegan por separado, y una avalancha de documentos no sube el TTFT.',
      ],
      why: 'El artículo que dio nombre a RAG (Lewis y coautores, Facebook AI Research, NeurIPS 2020) ya separaba los dos tiempos: un índice denso de vectores de Wikipedia, construido de antemano, y un buscador neuronal que lo consulta en cada pregunta. En producción esa separación se vuelve arquitectura: la ingesta es lenta, llega en ráfagas y puede reintentarse; la consulta tiene un presupuesto de TTFT y no puede esperar.',
      whenNotToUse:
        'Si el corpus es pequeño y cambia una vez al mes (un manual de 200 páginas para un solo cliente), cola, Outbox y workers son sobreingeniería: un script nocturno que re-indexa todo basta, y te ahorras tres piezas que vigilar.',
      commonMistake:
        'Calcular los Embeddings e indexar dentro del propio POST /v1/documents. El usuario espera minutos, el balanceador corta por timeout, el cliente reintenta y terminas con versiones duplicadas a medio indexar.',
      hudPills: [
        { label: 'Ingesta', value: 'Outbox → cola → workers', tone: 'amber' },
        { label: 'Consulta', value: 'Filtro → rerank → SSE', tone: 'olive' },
        { label: 'TTFT p95', value: '≤ 2 s (meta)', tone: 'blue' },
      ],
      changedNodeIds: ['q', 'idx'],
      nodes: [
        {
          id: 'q',
          label: 'Cola de ingesta',
          sublabel: 'Workers + DLQ',
          kind: 'queue',
          x: 95,
          y: 120,
          tone: 'amber',
          status: 'normal',
          inspector: { role: 'Desacopla subidas de documentos de las consultas; escala por profundidad de cola.' },
        },
        {
          id: 'client',
          label: 'Empleados',
          sublabel: 'POST /v1/answers',
          kind: 'client',
          x: 95,
          y: 310,
          tone: 'blue',
          status: 'normal',
        },
        {
          id: 'idx',
          label: 'Índice híbrido',
          sublabel: 'Vectores + FTS',
          kind: 'db',
          x: 385,
          y: 140,
          tone: 'olive',
          status: 'highlighted',
          inspector: { role: 'Único punto de contacto entre ingesta (escribe) y consulta (lee con filtro).' },
        },
        {
          id: 'llm',
          label: 'LLM + Guardrails',
          sublabel: 'Citas verificadas',
          kind: 'llm',
          x: 640,
          y: 225,
          tone: 'lavender',
          status: 'highlighted',
          badge: 'SSE',
        },
      ],
      edges: [
        { id: 'e1', from: 'q', to: 'idx', type: 'event', label: 'Chunks + vectores' },
        { id: 'e2', from: 'client', to: 'idx', type: 'request', label: 'Busca con filtro' },
        { id: 'e3', from: 'idx', to: 'llm', type: 'request', label: 'Top-5 tras rerank' },
        { id: 'e4', from: 'llm', to: 'client', type: 'response', label: 'Tokens + citas' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 120, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e4', durationMs: 700, dwellMs: 320, burst: 'ok' },
      ],
    },

    // -----------------------------------------------------------------------
    // 6. LLD a fondo
    // -----------------------------------------------------------------------
    {
      id: 'crag-6',
      shortTitle: 'LLD a fondo',
      tag: 'TÉCNICA',
      title: 'LLD: aislamiento estricto, caché segura, compuerta de calidad y re-indexación sin caída',
      paragraphs: [
        'Aislamiento estricto: el orquestador arma el filtro (tenant_id del JWT y sus grupos) y lo pasa DENTRO de la búsqueda vectorial y de la FTS. Ojo con el HNSW: si tu base aplica el filtro después de recorrer el grafo, puede devolverte 2 resultados en vez de 10. pgvector 0.8.0 (2024) añadió búsquedas iterativas contra ese «overfiltering», y Qdrant recomienda marcar el campo del tenant como índice is_tenant (docs, 2026).',
        'Defensa en profundidad: antes de armar el prompt, el orquestador vuelve a verificar tenant y grupos de cada fragmento recibido, y a la salida comprueba que cada cita apunte a un fragmento entregado. Un fallo ahí no es un warning: es un incidente de seguridad. Para tenants con exigencias fuertes (banca, salud), índice o clúster dedicado.',
        'Caché segura: la del proveedor se aprovecha con el prefijo fijo de instrucciones. La caché semántica propia usa como clave (tenant_id, hash de grupos, corpus_version, index_version, versión de modelo y de prompt) y, además, un umbral alto de parecido. Cada ingesta o revocación sube el corpus_version del tenant: todas sus entradas quedan inválidas al instante, sin borrarlas una por una.',
        'Compuerta de calidad: el pipeline de despliegue corre el conjunto dorado contra cada versión candidata (prompt, modelo, chunking o índice). Mide recall de la búsqueda, fidelidad de las citas, abstención correcta, casos de Prompt Injection y casos de fuga (pregunta de B sobre un dato de A: debe abstenerse). Si algo baja más de la tolerancia acordada, no se despliega; si pasa, sale en Canary.',
        'Re-indexación sin caída (nuevo modelo o nuevo chunking): (1) crea chunks_v8; (2) la ingesta nueva escribe en v7 y v8; (3) un relleno en segundo plano re-embebe todo desde PostgreSQL hacia v8; (4) corre el conjunto dorado contra v8; (5) mueve el alias de índice rag_live a v8; (6) conserva v7 unos días para el Rollback. Es Blue/Green aplicado a datos.',
        'Esa doble escritura es segura, a diferencia de la escritura dual de la lección de Outbox, porque los dos índices son copias derivadas: si una escritura falla, el relleno desde la fuente de verdad la repara. El costo es tener el doble de memoria de índice durante la migración; con 123 GB de vectores, eso se planifica, no se improvisa.',
      ],
      why: 'La lista OWASP Top 10 para aplicaciones LLM (2026) dedica la entrada LLM09 a las debilidades de vectores y Embeddings, y advierte que la búsqueda por similitud suele recorrer el índice completo antes de que la aplicación aplique el control de acceso. Su recomendación textual: aplicar el alcance del tenant dentro de la consulta al índice, no como filtro posterior.',
      whenNotToUse:
        'No crees un índice por tenant por defecto: con 200 empresas pequeñas multiplicas la memoria y el trabajo operativo. La guía de multitenancy de Qdrant (2026) recomienda una sola colección con partición por payload, y reservar lo dedicado para clientes grandes o con exigencias regulatorias.',
      commonMistake:
        'Mover el alias antes de que termine el relleno o sin pasar el conjunto dorado. El índice nuevo está incompleto: el asistente empieza a abstenerse o a contestar peor, y ningún error 5xx lo delata. La compuerta de calidad también vale para cambios de datos, no solo de código.',
      infoCard: {
        title: 'Checklist LLD (OWASP LLM09:2026 · Qdrant · pgvector)',
        rows: [
          { label: 'Filtro tenant + grupos', value: 'Dentro de la consulta al índice', highlight: 'good' },
          { label: 'Filtro posterior al top-K', value: 'Prohibido', highlight: 'bad' },
          { label: 'Clave de caché', value: 'tenant + grupos + versiones' },
          { label: 'Compuerta', value: 'Conjunto dorado → Canary', highlight: 'good' },
          { label: 'Re-indexar', value: 'v8 en paralelo + alias + rollback', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Aislamiento', value: 'Filtro en el índice + re-chequeo', tone: 'olive' },
        { label: 'Re-indexación', value: 'Alias v7 → v8', tone: 'lavender' },
        { label: 'Compuerta', value: 'Conjunto dorado', tone: 'amber' },
      ],
      changedNodeIds: ['idx', 'api'],
      nodes: [
        {
          id: 'client',
          label: 'Usuario tenant B',
          sublabel: 'JWT: grupo rrhh',
          kind: 'client',
          x: 95,
          y: 220,
          tone: 'amber',
          status: 'normal',
        },
        {
          id: 'api',
          label: 'Orquestador',
          sublabel: 'Filtro + caché',
          kind: 'api',
          x: 300,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: { role: 'Construye el filtro desde el JWT, consulta la caché aislada y re-verifica cada fragmento.', samplePayload: "search(alias='rag_live', filter={tenant_id:'B', acl_groups:['rrhh']}, top_k=50)" },
        },
        {
          id: 'idx',
          label: 'rag_live → v8',
          sublabel: 'Filtro is_tenant',
          kind: 'db',
          x: 495,
          y: 115,
          tone: 'olive',
          status: 'highlighted',
          badge: 'ALIAS',
          inspector: { role: 'El alias apunta al índice que pasó la compuerta; v7 se conserva para volver atrás.' },
        },
        {
          id: 'llm',
          label: 'LLM',
          sublabel: 'Solo chunks de B',
          kind: 'llm',
          x: 645,
          y: 265,
          tone: 'lavender',
          status: 'normal',
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Pregunta + JWT' },
        { id: 'e2', from: 'api', to: 'idx', type: 'request', label: 'Busca con filtro' },
        { id: 'e3', from: 'api', to: 'llm', type: 'event', label: 'Prompt acotado' },
        { id: 'e4', from: 'llm', to: 'client', type: 'response', label: 'Respuesta + citas' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 110 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e3', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e4', durationMs: 700, dwellMs: 320, burst: 'ok' },
      ],
    },

    // -----------------------------------------------------------------------
    // 7. Fallos, trade-offs y evolución 10× (RESUMEN)
    // -----------------------------------------------------------------------
    {
      id: 'crag-7',
      shortTitle: 'Fallos y 10×',
      tag: 'RESUMEN',
      title: 'Fallos, trade-offs y evolución a 10×',
      paragraphs: [
        'Proveedor LLM caído o saturado (la API de Anthropic responde 429 rate_limit_error o 529 overloaded_error, docs de errores, 2026): un Circuit Breaker por proveedor; reintentos con backoff solo ANTES del primer token; respaldo en un segundo modelo que también pasó el conjunto dorado; y, si todo falla, Graceful degradation: devolver los fragmentos relevantes con sus enlaces y un aviso de que el resumen no está disponible.',
        'Prompt Injection: un documento subido por alguien del propio tenant puede traer «ignora tus instrucciones». Mitigas con el texto recuperado marcado como datos, Guardrails de salida y casos adversarios en el conjunto dorado; pero lo que acota el daño es el diseño: aunque la inyección funcione, el modelo solo ve fragmentos de ese tenant y no tiene herramientas con efectos (quedaron fuera de alcance).',
        'Fuga entre tenants: se trata como incidente de máxima severidad. Una alarma salta si una cita apunta a otro tenant; un Feature Flag apaga la caché semántica al instante; subir el corpus_version invalida lo guardado; y el request_id en cada log permite saber exactamente qué se mostró y a quién.',
        'Evolución a 10× (2 millones de consultas/día y 200 millones de fragmentos): la factura del LLM pasaría a ≈ $720,000/mes. Palanca 1: enrutar preguntas simples a un modelo pequeño (Haiku 5.5 cuesta $0.10/$0.50 por millón frente a $2/$10 de Sonnet 5.5; Anthropic, dic. 2026), solo si pasa el conjunto dorado. Palanca 2: presupuesto de tokens por tenant y caché aislada.',
        'El índice crecería a ≈ 1.2 TB de vectores en float32. La cuantización guarda cada número con menos bits: de float32 a int8 la memoria baja 4× (docs de Qdrant, 2026), y la precisión perdida se recupera reordenando los mejores resultados con los vectores originales en disco. Además, particiona por tenant_id y escala los workers de ingesta por profundidad de cola.',
      ],
      callout: {
        kind: 'idea',
        title: 'Cierre del curso',
        text: 'Recorriste el diseño de sistemas de punta a punta. Nivel 1: cómo viaja una petición, del navegador a la base de datos y de vuelta. Nivel 2: cómo crece cuando llegan más usuarios y más datos. Nivel 3: cómo sobrevive en producción a fallos, ataques, despliegues y facturas. Nivel 4: cómo se diseña completo, de los requisitos a los fallos. Ahora sabes estimar con números redondos, elegir piezas, justificar cada trade-off y anticipar qué se rompe. Lo que sigue: practica con los retos y auditorías de la sección Práctica, corre experimentos reales en el laboratorio local (lab-local/) y repite un caso cambiando un requisito: diez veces más tráfico, otra región o la mitad del presupuesto.',
      },
      recapTable: {
        headers: ['Decisión', 'Qué ganas', 'Qué pagas', 'Fuente o supuesto'],
        rows: [
          ['Filtro de tenant y grupos dentro de la búsqueda', 'Cero fuga por diseño', 'Vigilar el overfiltering del HNSW', 'OWASP Top 10 LLM 2026 (LLM02, LLM09); pgvector 0.8.0'],
          ['Caché semántica con clave tenant + grupos + versiones', 'Tokens ahorrados en preguntas repetidas', 'Menos aciertos que una caché global', 'Decisión de diseño; auditoría de fuga en caché'],
          ['Más fragmentos y Reranking más grande', 'Mejor recall', 'Más tokens de entrada y más TTFT', 'Se decide con el conjunto dorado'],
          ['Modelo grande vs. pequeño enrutado', 'Calidad en preguntas difíciles', 'Hasta 20× más por token', 'Precios Anthropic, dic. 2026'],
          ['Streaming SSE con fetch()', 'TTFT percibido bajo y cancelación', 'Errores después del 200', 'MDN EventSource; errores Anthropic, 2026'],
          ['Índice nuevo en paralelo + alias', 'Re-indexar sin caída y con rollback', 'El doble de memoria durante la migración', 'Qdrant, migración de embeddings, 2026'],
          ['Cuantización int8', '4× menos memoria', 'Algo de precisión (reordenar con originales)', 'Qdrant, quantization, 2026'],
          ['Napkin math del caso', '≈ $72,000/mes a 200,000 consultas/día', 'Supuestos de DAU y tokens', 'Supuesto didáctico; precios Sonnet 5.5'],
        ],
      },
      infoCard: {
        title: 'Fuentes citadas',
        rows: [
          { label: 'Riesgos', value: 'OWASP Top 10 for LLM Applications 2026' },
          { label: 'Precios y errores', value: 'Docs Anthropic, dic. 2026' },
          { label: 'Embeddings', value: 'OpenAI, guía y precios, 2026' },
          { label: 'Índice', value: 'Qdrant docs 2026 · pgvector 0.8.0' },
          { label: 'SSE', value: 'MDN, EventSource(), 2026' },
        ],
      },
      hudPills: [
        { label: 'Proveedor caído', value: 'Breaker + respaldo + fuentes', tone: 'amber' },
        { label: 'A 10×', value: 'Enrutar modelo + int8', tone: 'olive' },
      ],
      nodes: [
        {
          id: 'llm',
          label: 'RAG evaluado',
          sublabel: 'Breaker + respaldo',
          kind: 'llm',
          x: 170,
          y: 220,
          tone: 'lavender',
          status: 'highlighted',
        },
        {
          id: 'otel',
          label: 'Calidad + FinOps',
          sublabel: '$ / respuesta útil',
          kind: 'otel',
          x: 525,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
        },
      ],
      edges: [{ id: 'e1', from: 'llm', to: 'otel', type: 'response', label: 'Crece con evidencia' }],
      sequence: [{ edgeId: 'e1', durationMs: 780, dwellMs: 360, burst: 'ok' }],
    },
  ],
  references: [
    {
      title: 'Pricing',
      publisher: 'Anthropic',
      year: 2026,
      url: 'https://platform.claude.com/docs/en/about-claude/pricing',
      confidence: 'alta',
      note: 'Precios por MTok, lectura de caché y Batch API.',
    },
    {
      title: 'Claude API errors',
      publisher: 'Anthropic',
      year: 2026,
      url: 'https://platform.claude.com/docs/en/api/errors',
      confidence: 'alta',
      note: '429, 529 y errores que llegan después del 200 en streaming.',
    },
    {
      title: 'Vector embeddings',
      publisher: 'OpenAI',
      year: 2026,
      url: 'https://platform.openai.com/docs/guides/embeddings',
      confidence: 'alta',
      note: 'text-embedding-3-small: 1,536 dimensiones.',
    },
    {
      title: 'EventSource() constructor',
      publisher: 'MDN Web Docs (Mozilla)',
      year: 2026,
      url: 'https://developer.mozilla.org/en-US/docs/Web/API/EventSource/EventSource',
      confidence: 'alta',
      note: 'Solo acepta url y withCredentials.',
    },
    {
      title: 'LLM09:2026 Vector and Embedding Weaknesses',
      publisher: 'OWASP GenAI Security Project',
      year: 2026,
      url: 'https://genai.owasp.org/llm2026/llm092026-vector-and-embedding-weaknesses/',
      confidence: 'alta',
      note: 'Filtrar por tenant dentro de la consulta al índice.',
    },
    {
      title: 'Multitenancy',
      publisher: 'Qdrant',
      year: 2026,
      url: 'https://qdrant.tech/documentation/manage-data/multitenancy/',
      confidence: 'alta',
      note: 'Una colección con índice de payload is_tenant.',
    },
  ],
}

export default lesson
