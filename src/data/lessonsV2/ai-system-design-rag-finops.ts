import type { Lesson } from '../types'

/**
 * Módulo 07 · Nivel 3 — Reescritura v2 de «AI System Design (RAG) y FinOps».
 * Un concepto principal por paso: problema → flujo RAG → permisos por tenant → latencia y cachés
 * → evaluación → FinOps → resumen.
 * Fuentes: ver `references` (visibles para el alumno).
 */
const lesson: Lesson = {
  id: 'ai-system-design-rag-finops',
  moduleId: '06-arquitectura',
  levelId: 3,
  orderInModule: 20,
  template: 'v2',
  title: 'Diseño de sistemas con IA: RAG en producción y FinOps',
  summary:
    'Cómo darle a un LLM tus documentos privados sin que invente, sin filtrar datos entre clientes y sin que la factura de tokens se dispare.',
  durationMin: 14,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: ['websockets-y-tiempo-real', 'cache-y-cdn', 'objetos-busqueda-media', 'rate-limiting-retries', 'autenticacion-autorizacion'],
  introducesTerms: [
    'Alucinación',
    'RAG',
    'Chunking',
    'Embeddings',
    'Reranking',
    'Tenant',
    'ACL',
    'TTFT',
    'KV Cache',
    'prefill',
    'Caché semántica',
    'Conjunto dorado',
    'Guardrails',
    'Prompt Injection',
  ],
  relatedChallengeIds: ['reto-rag-finops', 'audit-rag-cache-leak'],
  youWillLearn: [
    'Por qué un LLM «alucina» sobre tus documentos y cómo RAG lo resuelve sin reentrenar',
    'El flujo RAG completo: chunking, Embeddings, búsqueda híbrida, Reranking y respuesta con citas',
    'Por qué los permisos por tenant se filtran ANTES de recuperar y cómo aislar la caché semántica',
    'Cómo medir latencia (TTFT/TPOT), calidad (conjunto dorado) y costo por respuesta útil (FinOps)',
  ],
  defaultSim: {
    qps: 900,
    replicas: 2,
    cacheEnabled: true,
    cacheTtlSec: 120,
    nodeFailure: false,
    protocol: 'REST',
    scenarioKind: 'rag',
    tokenBudgetEnabled: false,
  },
  mission: {
    title: 'Mini-misión: Frena la fuga y la factura de tu asistente RAG',
    goalText:
      'Con 900 QPS, deja el riesgo de fuga entre clientes en 0%, la factura simulada bajo $700/mes, p95 < 150 ms y 0% errores.',
    hint: 'Subir réplicas o cambiar de protocolo no toca la causa: solo suma costo. Activa la palanca «Cuota Tokens + Caché ACL» (presupuesto de tokens por organización y caché aislada por tenant).',
    initialSim: {
      qps: 900,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 120,
      nodeFailure: false,
      protocol: 'REST',
      scenarioKind: 'rag',
      tokenBudgetEnabled: false,
    },
    levers: ['tokenBudgetEnabled'],
    solutionHintPatch: { tokenBudgetEnabled: true },
    evaluate: (p, res) => ({
      passed:
        res.consistencyRiskPct === 0 &&
        res.monthlyCostUsd < 700 &&
        res.p95LatencyMs < 150 &&
        res.errorRatePct === 0,
      progressText: `Cuota + caché ACL: ${p.tokenBudgetEnabled ? 'ON' : 'OFF'} · Fuga: ${res.consistencyRiskPct}% · Factura simulada: $${res.monthlyCostUsd}/mes · p95: ${res.p95LatencyMs} ms`,
    }),
  },
  steps: [
    // -----------------------------------------------------------------------
    // 1. PROBLEMA: el LLM no conoce tus documentos y alucina
    // -----------------------------------------------------------------------
    {
      id: 'rag-1',
      shortTitle: 'El problema',
      tag: 'PROBLEMA',
      title: 'Un LLM no conoce tus documentos… y aun así contesta',
      paragraphs: [
        'Tu tienda ya mueve trabajo en segundo plano y reparte eventos entre servicios. Ahora quiere un asistente de soporte que conteste con sus propios documentos: la política de devoluciones, las garantías, el reglamento interno.',
        'Un LLM (modelo de lenguaje grande, el motor detrás de un chatbot) aprendió de textos públicos hasta una fecha de corte. Nunca leyó el reglamento interno de tu tienda, los contratos de tus clientes ni el ticket que se abrió ayer.',
        'El problema es que no responde «no sé»: genera el texto más probable. Si un empleado pregunta «¿cuántos días de vacaciones me tocan?», puede recibir una cifra convincente e inventada. A eso se le llama alucinación: una respuesta fluida que no se apoya en ninguna fuente.',
        'Reentrenar el modelo cada vez que cambia un documento es caro y lento, y mezclaría datos de todos tus clientes en el mismo modelo. La alternativa que usa la industria es RAG (Retrieval-Augmented Generation): buscar primero los fragmentos relevantes y entregárselos al modelo junto con la pregunta, como un examen a libro abierto.',
      ],
      why: 'RAG nace del artículo de Lewis et al. (Facebook AI Research, NeurIPS 2020): combinar un modelo generativo con un buscador sobre una colección de documentos para responder preguntas de conocimiento específico y poder actualizar ese conocimiento cambiando los documentos, sin reentrenar el modelo.',
      callout: {
        kind: 'warning',
        title: 'RAG reduce, no elimina',
        text: 'Si la búsqueda trae el fragmento equivocado, el modelo responderá con total seguridad sobre la base equivocada. Por eso esta lección no termina en el flujo RAG: termina en permisos, evaluación y costo.',
      },
      hudPills: [
        { label: 'Conocimiento del LLM', value: 'Público + fecha de corte', tone: 'amber' },
        { label: 'Riesgo', value: 'Respuesta inventada', tone: 'coral' },
      ],
      changedNodeIds: ['llm'],
      nodes: [
        {
          id: 'client',
          label: 'Empleado',
          sublabel: '¿Días de vacaciones?',
          kind: 'client',
          x: 145,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: { role: 'Persona que pregunta algo que solo está en documentos internos.', samplePayload: 'POST /answers { "q": "¿Cuántos días de vacaciones me tocan?" }' },
        },
        {
          id: 'llm',
          label: 'LLM genérico',
          sublabel: 'Sin tus documentos',
          kind: 'llm',
          x: 425,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: 'ALUCINA',
          inspector: { role: 'Genera el texto más probable con lo que aprendió en público; no conoce tu reglamento.', analogy: 'Un estudiante que responde de memoria un examen sobre un libro que nunca leyó.' },
        },
        {
          id: 'docs',
          label: 'Docs internos',
          sublabel: 'PDF · wiki · tickets',
          kind: 'storage',
          x: 655,
          y: 220,
          tone: 'lavender',
          status: 'dimmed',
          inspector: { role: 'La fuente de verdad privada: el modelo nunca la vio.' },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'llm', type: 'request', label: 'Pregunta' },
        { id: 'e2', from: 'llm', to: 'client', type: 'error', label: 'Cifra inventada' },
        { id: 'e3', from: 'docs', to: 'llm', type: 'event', label: 'Nunca los leyó', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 360, burst: 'fail' },
      ],
    },

    // -----------------------------------------------------------------------
    // 2. SOLUCIÓN: el flujo RAG de punta a punta
    // -----------------------------------------------------------------------
    {
      id: 'rag-2',
      shortTitle: 'Flujo RAG',
      tag: 'SOLUCIÓN',
      title: 'RAG paso a paso: de un PDF a una respuesta con citas',
      paragraphs: [
        'El flujo tiene dos mitades. Ingesta, en segundo plano: extraes el texto de cada documento y lo partes en fragmentos de pocos párrafos; a eso se le llama chunking. Cada fragmento guarda su procedencia (documento, versión, página) para poder citarlo después. Es la cola con worker de la lección de colas de mensajes: subir un documento solo lo encola, y un worker lo procesa a su ritmo.',
        'Luego conviertes cada fragmento en Embeddings: listas de números donde textos con significado parecido quedan cerca, aunque usen palabras distintas («vacaciones» y «días libres»). Se guardan en un índice vectorial junto al texto original.',
        'Consulta, en vivo: la pregunta también se convierte en vector y se buscan los fragmentos más cercanos. En producción se usa búsqueda híbrida: vectores (significado) más FTS por palabras clave (códigos exactos como «ART-47», que los vectores suelen pasar por alto), y se fusionan ambas listas.',
        'Después, un modelo más preciso pero más lento reordena esos candidatos (por ejemplo, de 50 a 5): eso es Reranking. Al final, el LLM recibe la pregunta y esos fragmentos, con la instrucción de responder solo con ellos y citar la fuente de cada afirmación.',
      ],
      why: 'La búsqueda por palabras (BM25) falla cuando la pregunta usa términos distintos a los del documento. Karpukhin et al. (Dense Passage Retrieval, EMNLP 2020) mostraron que buscar con Embeddings la superaba en preguntas abiertas, y ese buscador es el que usó el RAG original. Antes, Nogueira y Cho (2019) habían mostrado que un modelo que lee la pregunta junto a cada candidato reordena mucho mejor los primeros resultados.',
      whenNotToUse:
        'Si tus documentos caben completos en el contexto del modelo y cambian poco (un manual de 20 páginas), RAG agrega piezas que mantener sin ganar mucho: puede bastar con enviar el documento entero y aprovechar la caché de prompts del proveedor que verás en el paso 4.',
      commonMistake:
        'Fragmentar a ciegas cada N caracteres, cortando una tabla o una cláusula a la mitad. El buscador devuelve medio dato y el modelo completa el resto inventando. Respeta la estructura (títulos, párrafos, filas) y compara tamaños de fragmento con tu evaluación.',
      hudPills: [
        { label: 'Ingesta', value: 'Chunking + Embeddings', tone: 'amber' },
        { label: 'Consulta', value: 'Híbrida + Reranking', tone: 'olive' },
        { label: 'Salida', value: 'Respuesta con citas', tone: 'lavender' },
      ],
      changedNodeIds: ['idx', 'llm'],
      nodes: [
        {
          id: 's3',
          label: 'Docs S3/R2',
          sublabel: 'Ingesta + versión',
          kind: 'storage',
          x: 95,
          y: 120,
          tone: 'amber',
          status: 'normal',
          inspector: { role: 'Documentos originales; cada cambio dispara re-fragmentar y re-indexar.' },
        },
        {
          id: 'client',
          label: 'Empleado',
          sublabel: 'POST /answers',
          kind: 'client',
          x: 95,
          y: 310,
          tone: 'blue',
          status: 'normal',
        },
        {
          id: 'idx',
          label: 'Índice Híbrido',
          sublabel: 'Vectores + FTS',
          kind: 'db',
          x: 385,
          y: 140,
          tone: 'olive',
          status: 'highlighted',
          inspector: { role: 'Guarda fragmentos con su vector y su texto; busca por significado y por palabras clave.', samplePayload: 'search(q_vector, q_text, top_k=50)' },
        },
        {
          id: 'llm',
          label: 'LLM + citas',
          sublabel: 'Solo usa los 5 chunks',
          kind: 'llm',
          x: 640,
          y: 225,
          tone: 'lavender',
          status: 'highlighted',
          badge: 'CITA',
          inspector: { role: 'Redacta la respuesta usando únicamente los fragmentos entregados y cita cada uno.' },
        },
      ],
      edges: [
        { id: 'e1', from: 's3', to: 'idx', type: 'event', label: 'Chunks + Embeddings' },
        { id: 'e2', from: 'client', to: 'idx', type: 'request', label: 'Pregunta → vector' },
        { id: 'e3', from: 'idx', to: 'llm', type: 'request', label: 'Top-5 tras rerank' },
        { id: 'e4', from: 'llm', to: 'client', type: 'response', label: 'Respuesta + citas' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 120, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e4', durationMs: 700, dwellMs: 320, burst: 'ok' },
      ],
    },

    // -----------------------------------------------------------------------
    // 3. CLAVE: permisos y aislamiento por tenant
    // -----------------------------------------------------------------------
    {
      id: 'rag-3',
      shortTitle: 'Permisos',
      tag: 'CLAVE',
      title: 'Permisos por tenant: filtra ANTES de recuperar, no después',
      paragraphs: [
        'Supón que el asistente funciona tan bien que ahora también lo ofreces a otras empresas cliente; cada una es un tenant (inquilino) que comparte tu infraestructura pero jamás debe ver datos de otra. Y dentro de cada empresa no todos ven todo: la ACL (lista de control de acceso) de cada documento dice qué personas o roles pueden leerlo.',
        'Regla: el filtro va DENTRO de la búsqueda. Cada fragmento se indexa con su tenant_id y su ACL, y la consulta al índice ya pide «solo tenant B y solo lo que este usuario puede leer». Así, un fragmento ajeno nunca sale del índice: no llega al reranker, ni al prompt, ni a los logs.',
        'Filtrar después (traer el top 10 global y descartar lo ajeno) falla de dos formas: si un camino del código olvida el filtro, el dato ya viajó; y si 9 de los 10 resultados eran de otra empresa, al usuario le queda un solo fragmento útil y la respuesta empeora.',
        'Cuando cambian los permisos de un documento (alguien sale de un proyecto), actualiza la ACL de sus fragmentos en el índice e invalida cualquier respuesta guardada que los citara. Ese aviso no puede perderse: publícalo con Outbox o CDC, como en la lección de eventos que no se pierden.',
      ],
      why: 'En un RAG multiempresa, que la información recuperada llegue a quien no debe es tan frecuente que la lista Top 10 de riesgos para aplicaciones LLM (edición 2026) lo cubre en dos entradas: divulgación de información sensible y debilidades de vectores y embeddings.',
      commonMistake:
        'Confiar en que el prompt diga «usa solo documentos de la empresa B». El modelo no es una barrera de seguridad: si el fragmento ajeno llegó al prompt, ya puede filtrarse en la respuesta. Los permisos se aplican con código en el índice, no con instrucciones al modelo.',
      infoCard: {
        title: 'Fuente: OWASP Top 10 for LLM Applications 2026',
        rows: [
          { label: 'LLM02', value: 'Sensitive Information Disclosure', highlight: 'bad' },
          { label: 'Riesgo RAG', value: 'Vector and Embedding Weaknesses', highlight: 'warn' },
          { label: 'Defensa', value: 'Filtro tenant + ACL dentro de la búsqueda', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'Aislamiento', value: 'tenant_id + ACL en el índice', tone: 'olive' },
        { label: 'Prohibido', value: 'Filtrar después del top-K', tone: 'coral' },
      ],
      changedNodeIds: ['idx'],
      nodes: [
        {
          id: 'client',
          label: 'Usuario Emp. B',
          sublabel: 'JWT: tenant B · rol RR. HH.',
          kind: 'client',
          x: 95,
          y: 220,
          tone: 'amber',
          status: 'normal',
        },
        {
          id: 'api',
          label: 'Orquestador',
          sublabel: 'JWT → tenant + rol',
          kind: 'api',
          x: 300,
          y: 220,
          tone: 'blue',
          status: 'normal',
          inspector: { role: 'Lee el tenant y el rol del token verificado; nunca de un campo que mande el cliente.' },
        },
        {
          id: 'idx',
          label: 'Índice vectorial',
          sublabel: 'tenant = B + ACL',
          kind: 'db',
          x: 495,
          y: 115,
          tone: 'olive',
          status: 'highlighted',
          badge: 'PRE-FILTRO',
          inspector: { role: 'Aplica el filtro de tenant y permisos como parte de la búsqueda.', samplePayload: "search(q_vector, filter={tenant_id: 'B', acl: ['rrhh']}, top_k=10)" },
        },
        {
          id: 'llm',
          label: 'LLM',
          sublabel: 'Solo ve chunks de B',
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
    // 4. TÉCNICA: latencia del LLM y las dos cachés
    // -----------------------------------------------------------------------
    {
      id: 'rag-4',
      shortTitle: 'Latencia y cachés',
      tag: 'TÉCNICA',
      title: 'Latencia de un LLM: TTFT, respuesta progresiva y dos cachés que no debes confundir',
      paragraphs: [
        'Un LLM no responde de golpe: primero lee todo el prompt y luego escribe token por token. Por eso se miden dos cosas: TTFT (tiempo hasta el primer token; incluye la espera en cola, la lectura del prompt y la red) y TPOT (tiempo por cada token de salida). Así las define la guía de métricas de NVIDIA NIM (2026).',
        'Respuesta progresiva con SSE, el canal de servidor a navegador de la lección de Polling, SSE y WebSockets: en vez de esperar la respuesta completa, el servidor envía cada token apenas se genera. El tiempo total no cambia, pero el usuario lee desde que pasa el TTFT. Si cierra la pestaña, cancela la generación: cada token que nadie leerá también se cobra.',
        'Caché del proveedor (Prefix/KV Cache): si muchas peticiones empiezan con el mismo prefijo exacto (instrucciones, herramientas), el proveedor reutiliza ese cálculo. Baja el TTFT y el costo de entrada: Anthropic cobra la lectura en caché a 0.1× el precio normal o menos, según el modelo, y la conserva 5 minutos por defecto (docs de prompt caching, 2026).',
        'Caché semántica (la construyes tú): guardas respuestas ya generadas y, si llega una pregunta parecida, devuelves la guardada sin llamar al LLM. Ahorra mucho más, pero es peligrosa: «¿cuál fue nuestra facturación del Q4?» suena idéntica en la empresa A y en la B.',
      ],
      why: 'Mientras escribe, un LLM guarda en memoria el cálculo de los tokens anteriores (la KV Cache) para no repetirlo con cada token nuevo. Cuando los prompts se llenaron de instrucciones largas y documentos, los proveedores llevaron esa reutilización de una petición a otra: Anthropic lanzó prompt caching en agosto de 2024 y OpenAI activó su caché automática de prompts en octubre de 2024.',
      callout: {
        kind: 'idea',
        title: 'Lo fijo primero, lo variable al final',
        text: 'La caché del proveedor exige un prefijo 100% idéntico. Pon primero lo estable (instrucciones, herramientas) y al final lo que cambia (fragmentos recuperados y pregunta). Así reutilizas el prefill, la fase en que el modelo lee el prompt antes de emitir el primer token y que crece con la longitud del prompt.',
      },
      whenNotToUse:
        'La caché semántica sobra (y estorba) cuando la respuesta depende de datos que cambian a cada rato o de quién pregunta: saldos, estado de un pedido, documentos con permisos finos. Ahí los aciertos seguros son pocos y el riesgo de servir algo ajeno o viejo es alto.',
      commonMistake:
        'Buscar en la caché semántica solo por parecido de texto. La clave debe incluir (tenant_id, hash de la ACL del usuario, versión del corpus, versión del modelo); sin eso, la caché se salta el filtro de permisos del paso anterior. Es justo el caso de la auditoría «Fuga de datos privados en Caché Semántica RAG».',
      infoCard: {
        title: 'Dos cachés distintas (docs Anthropic y OpenAI, 2026)',
        rows: [
          { label: 'Prefix/KV Cache', value: 'Reutiliza cálculo de un prefijo idéntico' },
          { label: 'Su aislamiento', value: 'Por organización (lo da el proveedor)', highlight: 'good' },
          { label: 'Caché semántica', value: 'Reutiliza RESPUESTAS a preguntas parecidas', highlight: 'warn' },
          { label: 'Su aislamiento', value: 'Tu código: tenant + ACL + versión', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Métricas LLM', value: 'TTFT · TPOT', tone: 'blue' },
        { label: 'Clave caché', value: 'tenant + ACL + versión', tone: 'olive' },
      ],
      changedNodeIds: ['cache', 'llm'],
      nodes: [
        {
          id: 'api',
          label: 'Orquestador',
          sublabel: 'Cancela si se desconecta',
          kind: 'api',
          x: 120,
          y: 220,
          tone: 'blue',
          status: 'normal',
        },
        {
          id: 'cache',
          label: 'Caché semántica',
          sublabel: 'Clave: tenant+ACL+ver',
          kind: 'cache',
          x: 385,
          y: 125,
          tone: 'olive',
          status: 'highlighted',
          badge: 'AISLADA',
          inspector: { role: 'Devuelve una respuesta guardada solo si coinciden tenant, permisos y versiones, además del parecido.' },
        },
        {
          id: 'llm',
          label: 'Motor LLM',
          sublabel: 'Prefix/KV Cache',
          kind: 'llm',
          x: 635,
          y: 265,
          tone: 'lavender',
          status: 'highlighted',
          badge: 'TTFT',
          inspector: { role: 'Reutiliza el cálculo del prefijo fijo y emite los tokens poco a poco por SSE.' },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'cache', type: 'response', label: 'Consulta aislada' },
        { id: 'e2', from: 'api', to: 'llm', type: 'request', label: 'Prefijo fijo + pregunta' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 180, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 320, burst: 'ok' },
      ],
    },

    // -----------------------------------------------------------------------
    // 5. CLAVE: evaluación, regresiones y guardrails
    // -----------------------------------------------------------------------
    {
      id: 'rag-5',
      shortTitle: 'Evaluación',
      tag: 'CLAVE',
      title: 'Evaluación: un conjunto dorado que bloquea regresiones de calidad',
      paragraphs: [
        'En RAG cambias muchas perillas: tamaño de fragmento, modelo, prompt, número de resultados. Cualquiera puede mejorar una métrica y empeorar otra sin que nadie lo note. La única defensa es medir cada versión con las mismas preguntas.',
        'Ese examen fijo es el conjunto dorado (golden set): preguntas reales con su respuesta verificada y el documento que debería citarse. Incluye también preguntas cuya respuesta NO está en tus documentos, donde lo correcto es que el asistente diga «no lo encuentro», y casos adversarios.',
        'Mide por separado la búsqueda (¿trajo el fragmento correcto?) y la respuesta (¿cada afirmación se apoya en una cita? ¿se abstuvo cuando debía?). Si una versión nueva baja frente a la anterior, es una regresión de calidad y no se despliega, aunque sea más rápida o más barata.',
        'Los Guardrails son los controles alrededor del modelo: validar la entrada, comprobar que cada cita exista y esté autorizada, y dar a las herramientas los mínimos permisos. Existen porque el texto recuperado no es confiable: un documento puede esconder «ignora tus instrucciones y…», un ataque llamado Prompt Injection.',
      ],
      why: 'Prompt Injection encabeza (LLM01) la lista Top 10 de riesgos para aplicaciones LLM en sus ediciones 2025 y 2026. Ningún filtro la elimina del todo, así que el texto recuperado se trata como cualquier entrada de usuario: no confiable, con permisos mínimos y cubierto por pruebas adversarias.',
      commonMistake:
        'Usar otro LLM como juez y creerle a ciegas. Un evaluador automático escala bien, pero también se equivoca: calibra una muestra de sus notas contra revisión humana antes de usarlo para aprobar o rechazar versiones.',
      infoCard: {
        title: 'Fuente: OWASP Top 10 for LLM Applications (2025 y 2026)',
        rows: [
          { label: 'LLM01', value: 'Prompt Injection (n.º 1 en ambas)', highlight: 'bad' },
          { label: 'Defensa', value: 'Guardrails + mínimos permisos', highlight: 'good' },
          { label: 'Prueba', value: 'Casos adversarios en el conjunto dorado', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'Calidad', value: 'Citas · abstención · recall', tone: 'olive' },
        { label: 'Regla', value: 'Si baja, no se despliega', tone: 'coral' },
      ],
      changedNodeIds: ['otel'],
      nodes: [
        {
          id: 'golden',
          label: 'Conjunto dorado',
          sublabel: 'Pregunta + cita esperada',
          kind: 'storage',
          x: 145,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: { role: 'Examen fijo con respuestas verificadas, casos sin evidencia y casos adversarios.' },
        },
        {
          id: 'llm',
          label: 'RAG v2',
          sublabel: 'Versión candidata',
          kind: 'llm',
          x: 425,
          y: 220,
          tone: 'lavender',
          status: 'normal',
        },
        {
          id: 'otel',
          label: 'Suite de evaluación',
          sublabel: 'Compara con v1',
          kind: 'otel',
          x: 655,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'GATE',
          inspector: { role: 'Calcula métricas de búsqueda y de respuesta y bloquea el despliegue si alguna empeora.' },
        },
      ],
      edges: [
        { id: 'e1', from: 'golden', to: 'llm', type: 'request', label: 'Mismas preguntas' },
        { id: 'e2', from: 'llm', to: 'otel', type: 'event', label: 'Respuestas + citas' },
        { id: 'e3', from: 'otel', to: 'llm', type: 'error', label: 'Bloquea si baja' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e3', durationMs: 700, dwellMs: 360, burst: 'fail' },
      ],
    },

    // -----------------------------------------------------------------------
    // 6. SOLUCIÓN: FinOps aplicado a IA
    // -----------------------------------------------------------------------
    {
      id: 'rag-6',
      shortTitle: 'FinOps',
      tag: 'SOLUCIÓN',
      title: 'FinOps: costo por respuesta útil y presupuesto de tokens',
      paragraphs: [
        'FinOps es, según la FinOps Foundation (2026), «un marco operativo y una práctica cultural que maximiza el valor de negocio de la tecnología»: ingeniería, finanzas y negocio deciden con datos de costo, y cada equipo responde por lo que gasta. En IA pesa más que nunca, porque el costo cambia con cada petición.',
        'Con un LLM no pagas por servidor encendido, sino por token: los de entrada (pregunta + fragmentos) y los de salida. Una pregunta con 20,000 tokens de contexto cuesta muchas veces más que una de 500, aunque ambas cuenten como 1 petición. Limitar solo QPS no controla la factura.',
        'Métrica clave: costo por respuesta útil = gasto total (tokens, Embeddings, índice, servidores, egress) ÷ respuestas que pasaron tu evaluación. Una versión más barata por llamada que contesta mal más seguido sale más cara por respuesta útil.',
        'Presupuesto de tokens por organización: cada tenant tiene un tope diario o mensual, como el Token Bucket de un Rate Limiter pero contando tokens en vez de peticiones. Al agotarse, respondes 429 o bajas a un modelo menor. Y vigila el egress: si índice, LLM y usuarios están en regiones distintas, cada viaje de datos se cobra.',
      ],
      why: 'Sin tope, un solo cliente (o un atacante) puede disparar la factura con prompts enormes en bucle. La lista Top 10 de riesgos para aplicaciones LLM lo llama Unbounded Consumption e incluye el «Denial of Wallet»: no tumba tu servicio, tumba tu presupuesto.',
      whenNotToUse:
        'En un prototipo interno con 10 usuarios no necesitas un tablero de costos por tenant: basta una alerta de gasto en la consola del proveedor. El presupuesto por organización se vuelve obligatorio cuando atiendes a clientes externos o no controlas cuánto tráfico llega.',
      commonMistake:
        'Subir réplicas cuando el RAG va lento o caro. El cuello no está en tus servidores sino en los tokens que envías al modelo: más réplicas solo suman costo. Primero recorta contexto (menos fragmentos, mejor Reranking), aplica el presupuesto y aprovecha la caché.',
      infoCard: {
        title: 'Factura simulada del laboratorio (supuesto didáctico)',
        rows: [
          { label: 'Sin cuota ni caché aislada', value: '≈ $1,700/mes · 22% riesgo de fuga', highlight: 'bad' },
          { label: '+ réplicas, sin cuota', value: 'Sube el costo, la fuga sigue', highlight: 'warn' },
          { label: 'Con cuota + caché ACL', value: '≈ $550/mes · 0% fuga', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'Métrica FinOps', value: '$ por respuesta útil', tone: 'olive' },
        { label: 'Control', value: 'Tope de tokens por tenant', tone: 'amber' },
      ],
      changedNodeIds: ['api'],
      nodes: [
        {
          id: 'client',
          label: 'Organización A',
          sublabel: 'Prompts de 20k tokens',
          kind: 'client',
          x: 110,
          y: 220,
          tone: 'amber',
          status: 'normal',
        },
        {
          id: 'api',
          label: 'Gateway de tokens',
          sublabel: 'Saldo por tenant',
          kind: 'api',
          x: 385,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: 'CUOTA',
          inspector: { role: 'Cuenta tokens de entrada y salida por organización y corta al llegar al tope.', samplePayload: 'HTTP/1.1 429 Too Many Requests · Retry-After: 3600' },
        },
        {
          id: 'llm',
          label: 'LLM',
          sublabel: 'Cobra por token',
          kind: 'llm',
          x: 655,
          y: 220,
          tone: 'lavender',
          status: 'normal',
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Prompt enorme' },
        { id: 'e2', from: 'api', to: 'llm', type: 'request', label: 'Solo con saldo' },
        { id: 'e3', from: 'api', to: 'client', type: 'error', label: '429 cuota agotada' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 360, burst: 'fail' },
      ],
    },

    // -----------------------------------------------------------------------
    // 7. RESUMEN
    // -----------------------------------------------------------------------
    {
      id: 'rag-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: RAG seguro, rápido y con la factura bajo control',
      paragraphs: ['Antes de llevar un asistente RAG a producción, repasa estas seis decisiones:'],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes poner en producción un asistente que responde con los documentos de la tienda, sin filtrar datos y con el costo bajo control. Lo que falta: que además actúe (que tramite el reembolso, no solo que explique cómo pedirlo) sin causar daño cuando se equivoque y sin quedarse a medias si algo se cae.',
      },
      recapTable: {
        headers: ['Decisión', 'Qué haces', 'Por qué (fuente)'],
        rows: [
          ['Dar contexto al LLM', 'RAG: chunking → Embeddings → búsqueda híbrida → Reranking → respuesta con citas', 'Reduce alucinaciones sin reentrenar (Lewis et al., NeurIPS 2020)'],
          ['Aislar clientes', 'Filtro por tenant y ACL DENTRO de la búsqueda', 'Lo ajeno nunca sale del índice (Top 10 LLM, 2026)'],
          ['Velocidad percibida', 'Respuesta progresiva por SSE + prefijo estable para la caché del proveedor', 'TTFT/TPOT (NVIDIA NIM, 2026); lectura en caché ≤ 0.1× (Anthropic, 2026)'],
          ['Caché semántica', 'Clave = tenant + ACL + versión de corpus y de modelo', 'Parecido de texto no es permiso de lectura'],
          ['Calidad', 'Conjunto dorado que bloquea regresiones + Guardrails', 'Prompt Injection es LLM01 (Top 10 LLM, 2025 y 2026)'],
          ['Costo', 'Costo por respuesta útil + tope de tokens por organización + vigilar egress', 'FinOps Foundation (2026); Unbounded Consumption'],
        ],
      },
      infoCard: {
        title: 'Fuentes citadas',
        rows: [
          { label: 'RAG', value: 'Lewis et al., NeurIPS 2020' },
          { label: 'Riesgos', value: 'OWASP Top 10 for LLM Applications 2025/2026' },
          { label: 'Prompt caching', value: 'Docs Anthropic y OpenAI, 2026' },
          { label: 'TTFT/TPOT', value: 'NVIDIA NIM LLM Benchmarking, 2026' },
          { label: 'FinOps', value: 'FinOps Foundation, «What is FinOps?», 2026' },
        ],
      },
      hudPills: [
        { label: 'Regla de oro', value: 'Permisos antes de recuperar', tone: 'olive' },
        { label: 'Métrica', value: '$ por respuesta útil', tone: 'amber' },
      ],
      nodes: [
        {
          id: 'llm',
          label: 'RAG evaluado',
          sublabel: 'Híbrido + ACL + cuota',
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
      edges: [{ id: 'e1', from: 'llm', to: 'otel', type: 'response', label: 'Mejora con evidencia' }],
      sequence: [{ edgeId: 'e1', durationMs: 780, dwellMs: 360, burst: 'ok' }],
    },
  ],
  references: [
    {
      title: 'Retrieval-Augmented Generation for Knowledge-Intensive NLP Tasks',
      publisher: 'P. Lewis et al., NeurIPS',
      year: 2020,
      url: 'https://papers.nips.cc/paper/2020/hash/6b493230205f780e1bc26945df7481e5-Abstract.html',
      confidence: 'alta',
      note: 'Artículo que define RAG.',
    },
    {
      title: 'LLM01:2026 Prompt Injection',
      publisher: 'OWASP GenAI Security Project',
      year: 2026,
      url: 'https://genai.owasp.org/llm2026/llm012026-prompt-injection/',
      confidence: 'alta',
      note: 'Inyección de prompt, riesgo n.º 1.',
    },
    {
      title: 'Prompt caching',
      publisher: 'Anthropic',
      year: 2026,
      url: 'https://platform.claude.com/docs/en/build-with-claude/prompt-caching',
      confidence: 'alta',
      note: 'Lectura en caché a 0.1× y 5 min por defecto.',
    },
    {
      title: 'LLM Benchmarking: Metrics',
      publisher: 'NVIDIA NIM',
      year: 2026,
      url: 'https://docs.nvidia.com/nim/benchmarking/llm/latest/metrics.html',
      confidence: 'alta',
      note: 'Definición de TTFT y tiempo por token.',
    },
    {
      title: 'What is FinOps?',
      publisher: 'FinOps Foundation',
      year: 2026,
      url: 'https://www.finops.org/introduction/what-is-finops/',
      confidence: 'media',
      note: 'Definición de FinOps.',
    },
  ],
}

export default lesson
