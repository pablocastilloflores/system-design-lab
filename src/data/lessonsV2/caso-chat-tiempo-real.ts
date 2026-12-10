import type { Lesson } from '../types'

/**
 * Módulo 09 · Sistemas Completos — reescritura v2 (7 pasos) del caso «Chat en Tiempo Real».
 * Conserva de la versión anterior: 5,000 envíos/s y 25,000 entregas/s (ahora derivados con supuestos),
 * pasarelas WebSocket con buffer acotado, persistir antes del ACK, client_message_id para deduplicar,
 * orden por conversación, reconexión por cursor, presencia con TTL, adjuntos por Object Storage + CDN
 * y el caso real de Discord (partición por canal y período).
 *
 * Fuentes: ver `references` (visibles para el alumno).
 * Todas las cifras de usuarios, tamaños, conexiones por pasarela e intervalos de latido son SUPUESTOS de enunciado.
 */
const lesson: Lesson = {
  id: 'caso-chat-tiempo-real',
  moduleId: '09-sistemas-completos',
  levelId: 4,
  orderInModule: 40,
  template: 'v2',
  title: 'Caso completo: HLD/LLD · Chat en tiempo real',
  summary:
    'Diseña un chat tipo WhatsApp o Discord en 7 pasos: requisitos, estimación, protocolo de mensajes, almacenamiento particionado, HLD con pasarelas WebSocket y el LLD de lo difícil: orden por conversación, deduplicación, entrega offline y presencia.',
  durationMin: 24,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: [
    'calculo-rapido',
    'websockets-y-tiempo-real',
    'sql-vs-nosql-indices',
    'replicacion-sharding-cap',
    'consenso-quorum-lider',
    'rate-limiting-retries',
    'outbox-cdc-idempotencia',
    'diseno-acortador-urls',
    'caso-news-feed-timeline',
  ],
  introducesTerms: ['Presencia', 'Heartbeat', 'Cursor de sincronización'],
  relatedChallengeIds: ['reto-chat-movil', 'reto-transactional-outbox'],
  youWillLearn: [
    'Cómo estimar un chat: mensajes, entregas, almacenamiento, conexiones abiertas y latidos de presencia',
    'Cómo diseñar el protocolo de mensajes WebSocket con ACK tras persistir y client_msg_id idempotente',
    'Por qué los mensajes se particionan por conversación y período (el caso Discord)',
    'Cómo garantizar orden por conversación con un único escritor y números de secuencia',
    'Cómo entregar a dispositivos desconectados con push + cursor de sincronización, y mantener la presencia con TTL',
  ],
  defaultSim: {
    scenarioKind: 'outbox',
    qps: 1200,
    replicas: 3,
    cacheEnabled: true,
    cacheTtlSec: 60,
    nodeFailure: true,
    protocol: 'REST',
    outboxEnabled: false,
  },
  mission: {
    title: 'Mini-misión: Ningún aviso perdido aunque la instancia muera',
    goalText:
      'Una instancia muere justo después de guardar cada mensaje y antes de avisar a los destinatarios. Mantén la caída activa, usa el protocolo adecuado para tiempo real y logra 0% de mensajes sin aviso, 0% de errores y p95 < 60 ms.',
    hint: 'Apagar la caída no vale. Cambia el polling REST por un canal persistente (WebSocket) y guarda el aviso en la misma escritura del mensaje (Outbox) para que un relay lo publique aunque el proceso muera.',
    initialSim: {
      scenarioKind: 'outbox',
      qps: 1200,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: true,
      protocol: 'REST',
      outboxEnabled: false,
    },
    levers: ['outboxEnabled'],
    solutionHintPatch: { protocol: 'WebSocket', outboxEnabled: true },
    evaluate: (p, res) => ({
      passed:
        p.nodeFailure &&
        p.protocol === 'WebSocket' &&
        Boolean(p.outboxEnabled) &&
        res.consistencyRiskPct === 0 &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 60,
      progressText: `Caída: ${p.nodeFailure ? 'activa' : 'apagada (debe seguir activa)'} · ${p.protocol} · Outbox: ${p.outboxEnabled ? 'ON' : 'OFF'} · Sin aviso: ${res.consistencyRiskPct}% · Errores: ${res.errorRatePct}% · p95: ${res.p95LatencyMs} ms (meta < 60)`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'chat-1',
      shortTitle: 'Requisitos',
      tag: 'PROBLEMA',
      title: 'Requisitos: qué promete un chat y qué queda fuera',
      paragraphs: [
        'Los tres casos anteriores vivían de leer mucho. Aquí lo difícil es entregar: cada mensaje debe llegar una vez, en orden y aunque el destinatario no esté conectado. Y las conexiones no se cierran: en enero de 2012, WhatsApp contó en su blog que ya sostenía más de 2 millones de conexiones abiertas en una sola máquina. Diseñarás un chat de ese estilo (conversaciones 1 a 1 y grupos de hasta 500 miembros, supuesto del enunciado) con los mismos 7 pasos.',
        'Funcionales: (1) enviar y recibir texto en tiempo real; (2) estados del mensaje: enviado, entregado y leído; (3) historial sincronizado en varios dispositivos; (4) presencia: «en línea» o «visto por última vez»; (5) notificación al móvil si el destinatario no está conectado.',
        'No funcionales: entrega en vivo en menos de un segundo en condiciones normales; ningún mensaje se pierde después de confirmarlo al emisor; orden correcto dentro de cada conversación; y el servicio debe aguantar que una pasarela se caiga sin que la gente note más que una reconexión.',
        'Fuera de alcance: cifrado de punta a punta (merece su propio diseño), llamadas de voz y video, búsqueda en el historial y moderación de contenido. Los adjuntos sí existen, pero viajan por Object Storage + CDN, nunca por el canal de mensajes.',
      ],
      callout: {
        kind: 'idea',
        title: 'Ya lo sabes · Nuevo aquí',
        text: 'Ya lo sabes: mantener una conexión abierta con WebSocket (Polling, SSE y WebSockets), dejar que un solo líder ordene las escrituras (Consenso, quórum y elección de líder), reintentar con backoff (Rate limiting, reintentos y circuit breakers), no perder ni duplicar eventos (Outbox, CDC e Idempotencia) y elegir entre empujar a todos o leer al abrir (News feed). Nuevo aquí: un único escritor por conversación que numera cada mensaje (seq), el cursor de sincronización para ponerse al día tras desconectarse y la presencia («en línea» gracias a latidos periódicos).',
      },
      why: 'En un chat, los usuarios perdonan un mensaje que tarda un segundo, pero no uno que desaparece o aparece dos veces. Por eso «ningún mensaje se pierde tras el ACK» y «orden por conversación» son los requisitos que guían todo lo demás.',
      commonMistake:
        'Prometer «orden global» de todos los mensajes del sistema. Nadie lo necesita, y exigirlo obliga a pasar todo por un único punto. Lo que el usuario percibe es el orden dentro de cada conversación: ese es el que hay que garantizar.',
      hudPills: [
        { label: 'Garantía clave', value: 'Nada se pierde tras el ACK', tone: 'olive' },
        { label: 'Orden', value: 'Por conversación', tone: 'blue' },
        { label: 'Fuera', value: 'Cifrado E2E, llamadas', tone: 'neutral' },
      ],
      diagramNote: 'Dos destinos posibles para cada mensaje: un dispositivo conectado o una notificación al móvil',
      changedNodeIds: ['chat'],
      nodes: [
        { id: 'a', label: 'Ana', sublabel: 'En línea', kind: 'client', x: 115, y: 120, tone: 'amber', status: 'normal' },
        {
          id: 'chat',
          label: 'Servicio de chat',
          sublabel: 'Caja negra por ahora',
          kind: 'ws',
          x: 400,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Recibe el mensaje, lo guarda y lo entrega a cada miembro conectado o le avisa por notificación.',
            analogy: 'Una oficina de correos que además toca el timbre si estás en casa y te deja aviso si no.',
          },
        },
        { id: 'b', label: 'Beto', sublabel: 'Conectado', kind: 'client', x: 665, y: 120, tone: 'amber', status: 'normal' },
        { id: 'push', label: 'Notificación', sublabel: 'Si está desconectado', kind: 'service', x: 665, y: 330, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'a', to: 'chat', type: 'request', label: '«hola»' },
        { id: 'e2', from: 'chat', to: 'b', type: 'event', label: 'Entrega en vivo' },
        { id: 'e3', from: 'chat', to: 'push', type: 'event', label: 'Si no está', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'chat-2',
      shortTitle: 'Estimación',
      tag: 'TÉCNICA',
      title: 'Estimación rápida: mensajes, entregas, disco y conexiones abiertas',
      paragraphs: [
        'Método de «Estimación rápida»: 1 día ≈ 10⁵ s y pico ≈ promedio × 3. SUPUESTOS del enunciado: 10 millones de usuarios activos al día (DAU), 50 mensajes enviados por usuario al día y 5 destinatarios por mensaje en promedio (mezcla de chats 1 a 1 y grupos).',
        'Envíos: 10⁷ × 50 = 5×10⁸ mensajes/día ÷ 10⁵ = 5,000 por segundo, unos 15,000 en pico. Entregas: × 5 destinatarios = 25,000 por segundo, unas 75,000 en pico. Al revés que en el acortador, aquí escribir es lo caro: cada mensaje se guarda y se reparte varias veces.',
        'Almacenamiento: supón 200 bytes por mensaje (texto + metadatos). 5×10⁸ × 200 B = 100 GB al día ≈ 36 TB al año, antes de copiar cada dato en 3 réplicas. No cabe con holgura en un solo PostgreSQL: necesitarás repartir los mensajes entre muchos nodos.',
        'Conexiones: si en el pico el 20% de los DAU está conectado (supuesto), son 2 millones de WebSockets abiertos. Si una pasarela sostiene 50,000 (supuesto que debes validar con una prueba de carga), necesitas unas 40, más margen. Salida: 75,000 entregas/s × 300 B ≈ 22 MB/s.',
        'El dato sorpresa: si cada conexión envía una señal de «sigo vivo» cada 30 s (supuesto), son 2×10⁶ ÷ 30 ≈ 67,000 señales por segundo. ¡Más que los mensajes! La presencia tiene que ser baratísima de mantener; lo verás en el LLD.',
      ],
      why: 'Sostener muchas conexiones abiertas fue un problema con nombre propio: en 1999 Dan Kegel lo llamó «el problema C10K», atender 10,000 clientes a la vez en un solo servidor. En enero de 2012, WhatsApp contó en su blog que ya sostenía más de 2 millones de conexiones TCP en una máquina con Erlang y FreeBSD, tras mucho ajuste. Por eso las conexiones y sus latidos se estiman aparte: no se deducen de los mensajes.',
      infoCard: {
        title: 'Napkin math (todo son supuestos)',
        rows: [
          { label: 'Envíos', value: '5,000/s (pico 15,000)' },
          { label: 'Entregas', value: '25,000/s (pico 75,000)', highlight: 'warn' },
          { label: 'Disco', value: '≈ 36 TB/año sin réplicas', highlight: 'bad' },
          { label: 'Conexiones pico', value: '≈ 2 M → ~40 pasarelas', highlight: 'warn' },
        ],
      },
      commonMistake:
        'Calcular solo los mensajes y olvidar las conexiones abiertas y las señales de presencia. En un sistema en tiempo real, mantener millones de conexiones vivas suele costar más que mover los mensajes.',
      hudPills: [
        { label: 'Entregas pico', value: '≈ 75,000/s', tone: 'coral' },
        { label: 'Disco', value: '≈ 36 TB/año', tone: 'amber' },
        { label: 'Señales de vida', value: '≈ 67,000/s', tone: 'lavender' },
      ],
      diagramNote: 'Tres cargas distintas: conexiones en las pasarelas, señales de vida en Redis y mensajes en disco',
      changedNodeIds: ['ws', 'redis'],
      nodes: [
        { id: 'client', label: '10 M DAU', sublabel: 'Supuesto', kind: 'client', x: 110, y: 220, tone: 'amber', status: 'normal' },
        { id: 'ws', label: 'Pasarelas WS', sublabel: '≈ 2 M conexiones', kind: 'ws', x: 370, y: 220, tone: 'blue', status: 'highlighted' },
        { id: 'redis', label: 'Redis', sublabel: '≈ 67k señales/s', kind: 'cache', x: 640, y: 115, tone: 'olive', status: 'highlighted' },
        { id: 'db', label: 'BD mensajes', sublabel: '≈ 100 GB/día', kind: 'db', x: 640, y: 325, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'ws', type: 'request', label: '15k envíos/s' },
        { id: 'e2', from: 'ws', to: 'redis', type: 'event', label: 'Sigo vivo' },
        { id: 'e3', from: 'ws', to: 'db', type: 'request', label: 'Guardar' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok', parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'chat-3',
      shortTitle: 'Protocolo',
      tag: 'TÉCNICA',
      title: 'API: mensajes por WebSocket, historial por HTTP y un id que hace idempotente el envío',
      paragraphs: [
        'El tiempo real va por WebSocket con mensajes JSON pequeños. El cliente envía { type: "send", conv: "c42", client_msg_id: "7f3a…", body: "hola" }. El servidor responde { type: "ack", client_msg_id: "7f3a…", seq: 1043 } SOLO después de guardar el mensaje: ese ACK es el primer check gris.',
        'El servidor empuja { type: "msg", conv: "c42", seq: 1043, from: "ana", body: "hola" } a cada destinatario conectado. El dispositivo responde { type: "delivered", conv: "c42", up_to_seq: 1043 } y, al abrir la conversación, { type: "read", up_to_seq: 1043 }: así se pintan los dos checks grises y luego los azules, la convención de WhatsApp.',
        'Idempotencia: el cliente genera client_msg_id (un UUID) UNA vez por mensaje y lo repite en cada reintento. Si la red se corta entre el guardado y el ACK, el reintento trae el mismo id y el servidor devuelve el ACK original en vez de guardar un duplicado.',
        'Errores: { type: "error", code: "NOT_MEMBER" | "RATE_LIMITED" | "TOO_LARGE" }, con el client_msg_id afectado. Por HTTP van el historial, GET /v1/conversations/c42/messages?after_seq=1040&limit=100, y los adjuntos: POST /v1/attachments devuelve una URL prefirmada para subir el archivo directo al almacenamiento.',
      ],
      why: 'Un ACK que sale antes de guardar miente: si el servidor cae justo después, el emisor cree que el mensaje existe y nunca lo reenvía. Atar el ACK a la escritura durable convierte el check gris en una promesa que el sistema sí puede cumplir.',
      whenNotToUse:
        'No metas el historial ni los adjuntos por el WebSocket. Descargar 100 mensajes antiguos o subir un video de 50 MB por la misma conexión bloquea la entrega en vivo de esa conexión y ocupa memoria de la pasarela; HTTP, con caché y CDN, lo hace mejor.',
      hudPills: [
        { label: 'ACK', value: 'Solo tras guardar (✓)', tone: 'olive' },
        { label: 'Reintento', value: 'Mismo client_msg_id', tone: 'blue' },
        { label: 'Historial', value: 'HTTP ?after_seq=', tone: 'lavender' },
      ],
      diagramNote: 'Lo urgente (enviar y confirmar) va por WebSocket; lo pesado (historial y archivos) va por HTTP',
      changedNodeIds: ['ws', 'api'],
      nodes: [
        { id: 'client', label: 'App de Ana', sublabel: 'Genera client_msg_id', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'ws',
          label: 'Pasarela WS',
          sublabel: 'send · ack · msg',
          kind: 'ws',
          x: 420,
          y: 115,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Mantiene la conexión abierta y traduce mensajes JSON en llamadas al servicio de mensajes.',
            samplePayload: '→ {"type":"send","conv":"c42","client_msg_id":"7f3a","body":"hola"}  ← {"type":"ack","seq":1043}',
          },
        },
        { id: 'api', label: 'API HTTP', sublabel: 'Historial y adjuntos', kind: 'api', x: 420, y: 330, tone: 'lavender', status: 'highlighted' },
        { id: 'storage', label: 'Object Storage', sublabel: 'Fotos y videos', kind: 'storage', x: 680, y: 330, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'ws', type: 'request', label: 'send' },
        { id: 'e2', from: 'ws', to: 'client', type: 'response', label: 'ack seq' },
        { id: 'e3', from: 'client', to: 'api', type: 'request', label: 'after_seq' },
        { id: 'e4', from: 'api', to: 'storage', type: 'request', label: 'URL prefirmada' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e4', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'chat-4',
      shortTitle: 'Datos',
      tag: 'CLAVE',
      title: 'Modelo de datos: mensajes particionados por conversación y período',
      paragraphs: [
        'Tabla messages con clave de partición (conversation_id, bucket) y, dentro, filas ordenadas por seq. Columnas: seq, sender_id, client_msg_id, body, created_at. El bucket es una ventana de tiempo: así una conversación de años no se vuelve una sola partición gigante.',
        'Es exactamente lo que publicó Discord en 2017: clave ((channel_id, bucket), message_id) en Cassandra, con buckets de unos 10 días. La consulta típica, «los últimos 50 mensajes de c42», lee una sola partición de forma contigua: no hay JOIN ni búsqueda dispersa.',
        'Por qué una BD NoSQL de columnas anchas (Cassandra, ScyllaDB): el tráfico es casi solo de escritura y en orden, son decenas de TB al año y el acceso siempre es por conversación. Se reparte entre nodos agregando máquinas, y escribir al final de una partición es barato.',
        'Lo pequeño y relacional sigue en PostgreSQL: conversations y members (¿Ana pertenece a c42?), y device_cursors(user, device, conversation) con el último seq entregado y el último leído. La presencia y el registro de sesiones (qué pasarela atiende a cada dispositivo) viven en Redis con TTL, porque es dato efímero.',
      ],
      why: 'Discord explicó en 2017 que pasó de MongoDB a Cassandra cuando los mensajes dejaron de caber en RAM y las lecturas se volvieron impredecibles; en 2023 contó la migración a ScyllaDB, que redujo el clúster de 177 a 72 nodos. El patrón de partición por canal y período se mantuvo en ambos.',
      whenNotToUse:
        'Si tu chat es interno de una empresa con unos pocos GB al año, PostgreSQL con un índice (conversation_id, seq) es más simple, tiene transacciones y lo conoce todo el equipo. Cambia a una BD de columnas anchas cuando la estimación de disco o de escrituras lo exija, no antes.',
      hudPills: [
        { label: 'Partición', value: '(conversation_id, bucket)', tone: 'lavender' },
        { label: 'Orden interno', value: 'seq', tone: 'blue' },
        { label: 'Efímero', value: 'Presencia y sesiones en Redis', tone: 'olive' },
      ],
      diagramNote: 'Cada dato en el almacén que encaja con su forma: mensajes particionados, miembros relacionales, presencia efímera',
      changedNodeIds: ['db'],
      nodes: [
        { id: 'svc', label: 'Servicio Mensajes', sublabel: 'Escribe y consulta', kind: 'service', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'db',
          label: 'messages',
          sublabel: '(conv, bucket) → seq',
          kind: 'db',
          x: 400,
          y: 100,
          tone: 'lavender',
          status: 'highlighted',
          badge: 'PARTICIONADA',
          inspector: {
            role: 'Guarda los mensajes de cada conversación juntos y en orden, repartidos entre muchos nodos.',
            analogy: 'Un archivador con un cajón por conversación y una carpeta por cada 10 días.',
            samplePayload: 'SELECT * FROM messages WHERE conversation_id = c42 AND bucket = 2031 ORDER BY seq DESC LIMIT 50',
          },
        },
        { id: 'pg', label: 'PostgreSQL', sublabel: 'members · cursores', kind: 'db', x: 400, y: 340, tone: 'blue', status: 'normal' },
        { id: 'redis', label: 'Redis', sublabel: 'Presencia · sesiones', kind: 'cache', x: 680, y: 220, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'svc', to: 'db', type: 'request', label: 'INSERT seq' },
        { id: 'e2', from: 'svc', to: 'pg', type: 'request', label: '¿Es miembro?' },
        { id: 'e3', from: 'svc', to: 'redis', type: 'request', label: '¿Sesión?' },
      ],
      sequence: [
        { edgeId: 'e2', durationMs: 600, dwellMs: 140 },
        { edgeId: 'e1', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'chat-5',
      shortTitle: 'HLD',
      tag: 'SOLUCIÓN',
      title: 'HLD: pasarelas, servicio de mensajes y el recorrido de un «hola»',
      paragraphs: [
        'Cajas: clientes ↔ pasarelas WebSocket (con estado: cada una sostiene miles de conexiones) → servicio de mensajes (sin estado de conexión) → BD de mensajes + Outbox → canal de distribución (Redis Pub/Sub) → pasarela del destinatario. Aparte: API HTTP de historial, worker de notificaciones push y Object Storage + CDN para adjuntos.',
        'Recorrido: (1) Ana envía «hola» por su pasarela; (2) el servicio comprueba que es miembro, descarta si es un reintento, asigna seq = 1043 y guarda el mensaje junto con su evento de Outbox; (3) responde el ACK (✓); (4) consulta en Redis en qué pasarela está cada dispositivo de Beto y publica en el canal de esa pasarela.',
        '(5) La pasarela de Beto le empuja el mensaje; (6) el dispositivo responde «delivered» y Ana ve ✓✓. Si Beto no tiene sesión, el relay del Outbox entrega el evento al worker de notificaciones, que avisa por APNs o FCM (los servicios de push de Apple y Google).',
        'Separar pasarelas y servicio de mensajes es clave: las pasarelas guardan conexiones (estado difícil de mover) y escalan por número de conexiones; el servicio escala por mensajes por segundo y puede reiniciarse sin cortar a nadie.',
      ],
      why: 'Slack describió en 2023 esta misma división (Slack Engineering, «Real-time Messaging»): Gateway Servers que guardan los WebSockets y suscripciones de cada usuario, desplegados en varias regiones para quedar cerca de él, y Channel Servers que reparten los mensajes de cada canal, asignados con hash consistente. Separarlos permite escalar cada capa por su propio límite: conexiones en una, mensajes por segundo en la otra.',
      whenNotToUse:
        'Para una app pequeña, un único servidor WebSocket que guarda en PostgreSQL y reparte en memoria a las conexiones locales es suficiente. El canal de distribución entre pasarelas solo hace falta cuando los dos usuarios pueden estar conectados a máquinas distintas.',
      hudPills: [
        { label: 'Con estado', value: 'Pasarelas (conexiones)', tone: 'amber' },
        { label: 'Sin estado', value: 'Servicio de mensajes', tone: 'blue' },
        { label: 'Si no hay sesión', value: 'Outbox → push', tone: 'lavender' },
      ],
      diagramNote: 'Recorrido de un mensaje: guardar primero, confirmar después y luego repartir',
      changedNodeIds: ['svc', 'bus'],
      simPreset: { scenarioKind: 'outbox', protocol: 'WebSocket', nodeFailure: false },
      nodes: [
        { id: 'a', label: 'Ana', sublabel: 'WebSocket abierto', kind: 'client', x: 95, y: 220, tone: 'amber', status: 'normal' },
        { id: 'gw', label: 'Pasarela WS', sublabel: 'Buffer acotado', kind: 'ws', x: 265, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'svc',
          label: 'Servicio Mensajes',
          sublabel: 'Valida · seq · guarda',
          kind: 'service',
          x: 450,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Valida membresía, deduplica, asigna el número de secuencia y guarda antes de confirmar.',
            samplePayload: 'c42 · seq 1043 · client_msg_id 7f3a → INSERT + outbox',
          },
        },
        { id: 'bus', label: 'Redis Pub/Sub', sublabel: 'Canal por pasarela', kind: 'cache', x: 660, y: 110, tone: 'olive', status: 'highlighted' },
        { id: 'db', label: 'BD + Outbox', sublabel: 'Fuente de verdad', kind: 'db', x: 660, y: 330, tone: 'lavender', status: 'normal', badge: 'OUTBOX' },
      ],
      edges: [
        { id: 'e1', from: 'a', to: 'gw', type: 'request', label: 'send' },
        { id: 'e2', from: 'gw', to: 'svc', type: 'request' },
        { id: 'e3', from: 'svc', to: 'db', type: 'request', label: 'Guarda 1.º' },
        { id: 'e4', from: 'gw', to: 'a', type: 'response', label: 'ACK ✓' },
        { id: 'e5', from: 'svc', to: 'bus', type: 'event', label: 'Publica', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 560, dwellMs: 110 },
        { edgeId: 'e2', durationMs: 560, dwellMs: 110 },
        { edgeId: 'e3', durationMs: 600, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e4', durationMs: 600, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e5', durationMs: 600, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'chat-6',
      shortTitle: 'LLD: orden y entrega',
      tag: 'TÉCNICA',
      title: 'LLD a fondo: orden, deduplicación, entrega offline y presencia',
      paragraphs: [
        'Orden: un único escritor por conversación. Con hash consistente sobre conversation_id, todos los mensajes de c42 llegan a la misma instancia del servicio, que asigna seq = 1, 2, 3… sin carreras. El cliente ordena por seq, nunca por la hora de su teléfono: los relojes de los móviles se adelantan y se atrasan.',
        'Si la instancia dueña cae, otra toma la conversación con un Lease y un número de turno (fencing token), como en la lección de consenso: el lease por sí solo no basta, porque un dueño «zombi» que despierta tarde aún cree tenerlo; el número de turno hace que la BD rechace sus escrituras. La nueva dueña lee el último seq guardado y sigue desde ahí. Si un cliente recibe 1041 y luego 1043, sabe que le falta 1042 y lo pide por HTTP.',
        'Deduplicación: el dueño de la conversación guarda (sender_id, client_msg_id) → seq con restricción de unicidad, durante una ventana de 24 h (supuesto: el tiempo máximo que un cliente reintenta). Si llega un reintento, devuelve el ACK con el seq original y no escribe otra fila.',
        'Entrega offline: el mensaje ya está guardado, así que nada se pierde. Cada dispositivo conserva su cursor de sincronización: el último seq recibido por conversación. Al reconectar lo envía, y el servidor le devuelve lo que falta por HTTP en tandas de 100. Es el mismo mecanismo que repara huecos.',
        'Por eso Redis Pub/Sub sirve aunque su documentación diga que entrega «como mucho una vez»: si la pasarela está desconectada en ese instante, el mensaje se pierde para ella. Es aceptable solo porque Pub/Sub es el camino rápido, no la fuente de verdad: la BD + el cursor recuperan cualquier hueco.',
        'Clientes lentos: cada conexión tiene un buffer acotado (supuesto: 1,000 mensajes). Si se llena, la pasarela cierra esa conexión en lugar de acumular RAM; el cliente se reconecta y se pone al día con su cursor. Es Backpressure aplicado a una sola conexión.',
        'Presencia: cada cliente envía un Heartbeat cada 30 s y la pasarela renueva presence:beto en Redis con TTL de 90 s. Si dejan de llegar latidos, la clave caduca y Beto pasa a «desconectado» sin que nadie lo borre. WebSocket ya trae Ping/Pong (RFC 6455), pero el JavaScript del navegador no los ve; por eso las apps envían su propio latido.',
        'Como la presencia ya suma ≈ 67,000 señales/s, no la difundas a todos tus contactos en cada cambio: envíala solo a quien tiene abierta una conversación contigo y acepta que tarde unos segundos. Un «en línea» viejo por 30 s molesta poco; un mensaje perdido, mucho.',
      ],
      infoCard: {
        title: '4 decisiones LLD',
        rows: [
          { label: 'Orden', value: '1 escritor por conversación + seq', highlight: 'good' },
          { label: 'Duplicados', value: 'UNIQUE (sender, client_msg_id)', highlight: 'good' },
          { label: 'Offline', value: 'Push + cursor de sincronización' },
          { label: 'Presencia', value: 'Latido + TTL, difusión perezosa', highlight: 'warn' },
        ],
      },
      why: 'Discord eligió en 2017 IDs Snowflake como clave de orden porque created_at no servía: dos mensajes pueden tener exactamente la misma hora de creación. Un número asignado por un único escritor resuelve los empates y, además, revela los huecos.',
      commonMistake:
        'Ordenar por la hora que manda el teléfono, o confiar en que Pub/Sub entrega todo. Un reloj mal puesto reordena la conversación y una pasarela que parpadea pierde mensajes en silencio. Ordena por seq del servidor y recupera siempre con el cursor.',
      hudPills: [
        { label: 'Orden', value: 'seq por conversación', tone: 'blue' },
        { label: 'Prueba clave', value: 'Corte antes del ACK → 1 sola fila', tone: 'olive' },
        { label: 'Presencia', value: 'Latido 30 s · TTL 90 s', tone: 'lavender' },
      ],
      diagramNote: 'El reintento trae el mismo client_msg_id: el dueño de c42 devuelve el ACK original sin escribir otra fila',
      changedNodeIds: ['svc', 'redis'],
      nodes: [
        { id: 'client', label: 'Móvil reconecta', sublabel: 'Mismo client_msg_id', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal', badge: 'cursor 1041' },
        {
          id: 'svc',
          label: 'Dueño de c42',
          sublabel: 'Asigna seq',
          kind: 'service',
          x: 400,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Único escritor de la conversación: numera, deduplica y entrega lo que falta desde el cursor.',
            analogy: 'El único cajero que entrega turnos numerados en una fila: nunca hay dos con el mismo número.',
            samplePayload: '(ana, 7f3a) ya existe → ack seq 1043 · faltan 1042–1043 para el cursor 1041',
          },
        },
        { id: 'db', label: 'messages', sublabel: 'UNIQUE (sender, id)', kind: 'db', x: 665, y: 110, tone: 'olive', status: 'normal', badge: 'IDEMPOTENTE' },
        {
          id: 'redis',
          label: 'Redis',
          sublabel: 'presence TTL 90 s',
          kind: 'cache',
          x: 665,
          y: 330,
          tone: 'lavender',
          status: 'highlighted',
          inspector: {
            role: 'Cada latido renueva la clave de presencia; si dejan de llegar, caduca sola.',
            samplePayload: 'SET presence:beto gw-17 EX 90',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'svc', type: 'request', label: 'Reintento' },
        { id: 'e2', from: 'svc', to: 'db', type: 'request', label: '¿Ya existe?' },
        { id: 'e3', from: 'svc', to: 'client', type: 'response', label: 'ACK original' },
        { id: 'e4', from: 'svc', to: 'redis', type: 'event', label: 'Latido', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 240, burst: 'ok' },
        { edgeId: 'e4', durationMs: 600, dwellMs: 300 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'chat-7',
      shortTitle: 'Fallos y 10×',
      tag: 'RESUMEN',
      title: 'Fallos, trade-offs y cómo crecer a 10×',
      paragraphs: [
        'Cae una pasarela: sus 50,000 conexiones (supuesto) se reconectan a la vez y pueden tumbar a las demás. Los clientes reintentan con backoff y jitter, el balanceador los reparte entre las pasarelas sanas y cada uno se pone al día con su cursor. Nada se pierde, porque lo no entregado ya estaba guardado.',
        'La instancia muere después de guardar y antes de avisar: sin Outbox, Beto (desconectado) nunca recibe la notificación. Con el aviso escrito en la misma operación que el mensaje, un relay lo publica al volver. Y como puede publicarlo dos veces, el worker de notificaciones deduplica por seq.',
        'Grupo muy activo: todos sus mensajes caen en la misma partición y en el mismo escritor. Discord (2023) describe ese problema de particiones calientes y lo atacó con servicios intermedios que agrupan peticiones idénticas y enrutan por id de canal. Los grupos enormes (miles de miembros) piden el remedio de las celebridades del caso del news feed: que cada miembro lea el canal al abrirlo (fanout-on-read) en lugar de empujar a todos.',
        'A 10× (supuesto: 100 M DAU, ≈ 20 M conexiones): cientos de pasarelas, Redis con Sharded Pub/Sub (disponible desde Redis 7.0) o Kafka particionado por conversación, más nodos en la BD de mensajes y varias regiones, cada conversación con una región «hogar» que hace de único escritor.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes entregar mensajes una vez, en orden y sin perderlos aunque se caiga una pieza. Lo que falta abre el bloque de no equivocarse: cuando 100 personas pulsan a la vez por el mismo asiento de un concierto, entregar bien no basta; hay que garantizar que solo una se lo lleva, aunque un servidor muera a mitad de la compra o el pago llegue tarde.',
      },
      whenNotToUse:
        'No empieces con multirregión ni con Kafka. Para miles de usuarios, una pasarela WebSocket, un PostgreSQL y un Redis bastan; agrega piezas cuando la estimación o las métricas (conexiones por pasarela, latencia de entrega, tamaño de partición) lo pidan.',
      recapTable: {
        headers: ['Decisión', 'Elegimos', 'Trade-off', 'Fuente / supuesto'],
        rows: [
          ['Transporte', 'WebSocket para vivo; HTTP para historial y adjuntos', 'Conexiones con estado que hay que operar', 'RFC 6455 (2011)'],
          ['ACK', 'Solo tras guardar', 'Algunos ms más de latencia a cambio de no perder mensajes', 'Requisito del caso'],
          ['Orden', '1 escritor por conversación + seq', 'Un grupo muy activo concentra carga', 'Discord (2017): orden por ID, no por created_at'],
          ['Duplicados', 'client_msg_id único (ventana de 24 h)', 'Hay que guardar ids recientes', 'Supuesto de ventana de reintento'],
          ['Almacenamiento', 'Partición (conversación, período) en columnas anchas', 'Sin JOIN ni transacciones amplias', 'Discord (2017, 2023): Cassandra → ScyllaDB'],
          ['Distribución', 'Redis Pub/Sub + cursor', 'Entrega como mucho una vez: el cursor repara', 'Documentación de Redis Pub/Sub'],
          ['Offline', 'Outbox → worker de push + sincronización', 'Push puede duplicar: deduplicar por seq', 'Lección de Outbox e idempotencia'],
          ['Presencia', 'Latido 30 s + TTL 90 s, difusión perezosa', '«En línea» puede ir unos segundos atrasado', 'Supuestos de intervalo'],
        ],
      },
      hudPills: [
        { label: 'Si cae una pasarela', value: 'Backoff + jitter + cursor', tone: 'coral' },
        { label: 'Aviso offline', value: 'Outbox (misión)', tone: 'olive' },
      ],
      diagramNote: 'Una pasarela cae: los clientes se reconectan a otra con su cursor y recuperan lo que faltaba de la BD',
      simPreset: { scenarioKind: 'outbox', protocol: 'WebSocket', nodeFailure: true, outboxEnabled: true },
      nodes: [
        { id: 'clients', label: 'Clientes', sublabel: 'Backoff + jitter', kind: 'client', x: 100, y: 220, tone: 'amber', status: 'normal' },
        { id: 'gwDown', label: 'Pasarela 17', sublabel: 'Caída', kind: 'ws', x: 360, y: 110, tone: 'coral', status: 'down' },
        { id: 'gwNew', label: 'Pasarela 18', sublabel: 'Recibe reconexiones', kind: 'ws', x: 360, y: 330, tone: 'blue', status: 'highlighted' },
        { id: 'db', label: 'BD + Outbox', sublabel: 'Nada se perdió', kind: 'db', x: 650, y: 330, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'clients', to: 'gwDown', type: 'error', label: 'Conexión rota', dashed: true },
        { id: 'e2', from: 'clients', to: 'gwNew', type: 'request', label: 'Reconecta' },
        { id: 'e3', from: 'gwNew', to: 'db', type: 'request', label: 'Desde el cursor' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
  ],
  references: [
    {
      title: 'How Discord Stores Billions of Messages',
      publisher: 'Discord',
      year: 2017,
      url: 'https://discord.com/blog/how-discord-stores-billions-of-messages',
      confidence: 'media',
      note: 'Clave (canal, bucket) y orden por ID Snowflake.',
    },
    {
      title: 'How Discord Stores Trillions of Messages',
      publisher: 'Discord',
      year: 2023,
      url: 'https://discord.com/blog/how-discord-stores-trillions-of-messages',
      confidence: 'media',
      note: 'Migración a ScyllaDB (177 → 72 nodos) y particiones calientes.',
    },
    {
      title: 'Redis Pub/Sub',
      publisher: 'Redis',
      year: 2026,
      url: 'https://redis.io/docs/latest/develop/pubsub/',
      confidence: 'alta',
      note: 'Entrega «como mucho una vez»; Sharded Pub/Sub desde Redis 7.0.',
    },
    {
      title: 'RFC 6455: The WebSocket Protocol',
      publisher: 'IETF',
      year: 2011,
      url: 'https://datatracker.ietf.org/doc/html/rfc6455',
      confidence: 'alta',
      note: 'Frames de control Ping y Pong.',
    },
  ],
}

export default lesson
