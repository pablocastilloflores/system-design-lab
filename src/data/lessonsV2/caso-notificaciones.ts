import type { Lesson } from '../types'

/**
 * Módulo 09 · Caso completo HLD/LLD — Sistema de notificaciones (push, email, SMS). Caso NUEVO (ronda 5).
 * Siete pasos de documento de diseño: requisitos, estimación, API, modelo de datos, HLD, LLD a fondo, fallos y 10×.
 * Construye sobre `rate-limiting-retries`, `monolito-microservicios-colas`, `outbox-cdc-idempotencia` y
 * `caso-chat-tiempo-real` (que delega el aviso offline a un worker de notificaciones): no los repite, los aplica.
 * Fuentes: ver `references` (visibles para el alumno).
 * SUPUESTOS didácticos (no mediciones): 50 M de cuentas, 10 M de usuarios activos/día, 1.5 dispositivos por persona,
 * 2 transaccionales por usuario activo/día, campaña de 20 M en 1 h, ~300 bytes por fila de entrega, 0.01 USD por
 * segmento SMS, 1 M de SMS/día, código 2FA válido 5 min, límites de marketing (3/día, 1/h), lapso de agregación de 15 min.
 */
const lesson: Lesson = {
  id: 'caso-notificaciones',
  moduleId: '09-sistemas-completos',
  levelId: 4,
  orderInModule: 60,
  template: 'v2',
  title: 'Caso completo: HLD/LLD · Sistema de notificaciones (push, email, SMS)',
  summary:
    'Un documento de diseño completo para avisar a millones de personas por push, correo y SMS sin mandar dos veces el mismo aviso ni despertar a nadie de madrugada: requisitos e invariantes, estimación, API con Idempotency-Key, modelo de datos, colas separadas por prioridad, y a fondo la deduplicación, los límites por usuario y por proveedor, los reintentos con DLQ, los tokens muertos, la agregación y las horas de silencio.',
  durationMin: 18,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: [
    'rate-limiting-retries',
    'monolito-microservicios-colas',
    'outbox-cdc-idempotencia',
    'streaming-procesamiento-eventos',
    'caso-chat-tiempo-real',
  ],
  introducesTerms: ['Notificación transaccional', 'Horas de silencio', 'Token de dispositivo', 'Servicio push'],
  relatedChallengeIds: ['reto-dlq-cola', 'reto-reintentos-400', 'reto-load-shedding', 'audit-retry-400'],
  youWillLearn: [
    'Cómo escribir requisitos e invariantes de un sistema de avisos: nunca duplicar un transaccional, nunca molestar de noche salvo lo crítico',
    'Por qué una campaña masiva no puede compartir cola con un código 2FA, y cómo lo demuestra la estimación',
    'Cómo diseñar la API con Idempotency-Key estable, registro de dispositivos y preferencias con zona horaria',
    'Cómo hablar con APNs, FCM, correo y SMS: límites, códigos de error, reintentos, DLQ y limpieza de tokens',
    'Cómo agrupar avisos, respetar las horas de silencio y hacer failover de SMS sin duplicar ni disparar el costo',
  ],
  defaultSim: {
    scenarioKind: 'dlq',
    qps: 1500,
    replicas: 5,
    cacheEnabled: true,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'REST',
    dlqEnabled: true,
  },
  mission: {
    title: 'Mini-misión: Proveedor caído y tokens muertos en plena campaña',
    goalText:
      'Salen 1,500 avisos/s, un worker de envío se cayó y miles de tokens muertos se reintentan sin fin. Mantén la caída activa y logra 0% de errores y p95 < 100 ms.',
    hint: 'Un 410 Unregistered no se arregla reintentando: tras N intentos el mensaje debe salir a la DLQ (y el token, borrarse). Con un worker menos, además necesitas margen de réplicas.',
    initialSim: {
      scenarioKind: 'dlq',
      qps: 1500,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: true,
      protocol: 'REST',
      dlqEnabled: false,
    },
    levers: ['dlqEnabled'],
    solutionHintPatch: { dlqEnabled: true, replicas: 5 },
    evaluate: (p, res) => ({
      passed:
        p.nodeFailure &&
        p.qps >= 1500 &&
        Boolean(p.dlqEnabled) &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 100,
      progressText: `Caída: ${p.nodeFailure ? 'activa' : 'apagada (debe seguir activa)'} · DLQ: ${p.dlqEnabled ? 'ON' : 'OFF'} · Workers: ${p.replicas} · Errores: ${res.errorRatePct}% · p95: ${res.p95LatencyMs} ms`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'not-1',
      shortTitle: 'Requisitos',
      tag: 'PROBLEMA',
      title: 'Requisitos e invariantes: un código 2FA atrapado detrás de 20 millones de cupones',
      paragraphs: [
        'En reservas aprendiste a no vender dos veces; ahora toca no avisar dos veces, ni tarde, ni a deshoras. Imagina esto (supuesto del caso): marketing lanza una campaña de cupones a 20 millones de personas y, en ese mismo minuto, alguien pide su código para iniciar sesión. Si los dos avisos esperan en la misma cola, el código llega cuando la persona ya se rindió.',
        'Diseñamos el servicio de notificaciones de una tienda en línea: un solo lugar al que cualquier equipo (pagos, pedidos, seguridad, marketing) le pide «avísale a este usuario». Canales: push a iPhone y Android, correo y SMS. Funcionales: (1) enviar un aviso a un usuario por los canales que correspondan; (2) lanzar campañas a millones; (3) respetar las preferencias de cada persona; (4) consultar qué pasó con cada envío.',
        'No todos los avisos pesan igual. Una notificación transaccional nace de algo que la persona hizo o que le pasó a su cuenta: el código para iniciar sesión, «tu pedido salió», «cambiaron tu contraseña». Se espera en segundos. Una campaña de marketing («20% de descuento») puede esperar minutos u horas, y si nunca llega, nadie se queja.',
        'No funcionales: un código de verificación (2FA) debe salir hacia el proveedor en menos de 2 segundos aunque haya una campaña enorme en curso (objetivo de producto, supuesto); nada se pierde si un servidor muere; y se respetan las horas de silencio de cada persona en SU zona horaria: de noche no suena el teléfono, salvo por avisos críticos como el 2FA o una alerta de fraude.',
        'Dos invariantes guían el diseño: (1) nunca dos veces la misma notificación transaccional al mismo usuario por el mismo canal, aunque el productor reintente o un worker muera a mitad; (2) nunca un aviso en horas de silencio, salvo los marcados como críticos. Y una regla de base: quien se dio de baja del marketing no lo vuelve a recibir.',
        'Queda FUERA de alcance: decidir a quién va una campaña (segmentación), redactar los textos, la bandeja de avisos dentro de la app y, sobre todo, entregar el aviso al teléfono: eso lo hacen Apple, Google y los proveedores de correo y SMS. Nosotros decidimos qué se envía, a quién, cuándo y por dónde.',
      ],
      callout: {
        kind: 'idea',
        title: 'Ya lo sabes · Nuevo aquí',
        text: 'Ya lo sabes: colas y workers (Monolito, microservicios y colas), reintentos con backoff y circuit breaker (Rate limiting, reintentos y circuit breakers), claves de idempotencia y Outbox (Outbox, CDC e Idempotencia), procesar flujos de eventos (Streaming y procesamiento de eventos) y avisar a quien no está conectado (Chat en tiempo real). Nuevo aquí: colas separadas por prioridad, la deduplicación justo antes de enviar (porque la cola puede repetir) y las horas de silencio en la zona horaria de cada persona.',
      },
      why: 'Cuando cada equipo manda sus propios avisos, la persona recibe el mismo correo tres veces, nadie respeta sus preferencias y una campaña frena los códigos de acceso. Además, los proveedores exigen disciplina: desde el 1 de febrero de 2024, Gmail pide a quien envía más de 5,000 correos diarios SPF, DKIM y DMARC, baja con un clic en el marketing y una tasa de spam menor a 0.30% (Google, 2024).',
      infoCard: {
        title: 'Documento de diseño · Sección 1',
        rows: [
          { label: 'Funcional', value: 'Enviar · Campañas · Preferencias · Estado' },
          { label: 'No funcional', value: '2FA < 2 s (supuesto) · Sin pérdidas' },
          { label: 'Invariante 1', value: '≤ 1 transaccional por (aviso, canal)', highlight: 'good' },
          { label: 'Invariante 2', value: 'Silencio salvo críticos', highlight: 'good' },
          { label: 'Fuera de alcance', value: 'Segmentar · Redactar · Entregar al teléfono', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Duplicados', value: '0 transaccionales', tone: 'olive' },
        { label: 'Silencio', value: 'Salvo críticos', tone: 'lavender' },
      ],
      diagramNote: 'Muchos productores, una sola puerta: las reglas deciden qué sale, cuándo y por qué canal',
      changedNodeIds: ['notif'],
      nodes: [
        {
          id: 'producers',
          label: 'Equipos internos',
          sublabel: 'Pagos · Pedidos · Mkt',
          kind: 'client',
          x: 95,
          y: 220,
          tone: 'amber',
          status: 'hot',
          inspector: {
            role: 'Servicios que necesitan avisar algo a un usuario; ninguno habla directo con APNs, FCM o el proveedor de SMS.',
            analogy: 'Las oficinas de una empresa que dejan sus cartas en la sala de correo en vez de ir cada una al correo postal.',
            samplePayload: 'POST /v1/notifications {"user_id":"u-77","type":"login_otp","priority":"critical"}',
          },
        },
        { id: 'notif', label: 'Notificaciones', sublabel: 'Una sola puerta', kind: 'lb', x: 295, y: 220, tone: 'olive', status: 'highlighted', badge: 'REGLAS' },
        { id: 'urgent', label: 'Código 2FA', sublabel: 'Crítico: ya', kind: 'api', x: 495, y: 120, tone: 'coral', status: 'normal' },
        { id: 'bulk', label: 'Campaña', sublabel: '20 M de cupones', kind: 'db', x: 650, y: 270, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'producers', to: 'notif', type: 'request', label: 'Avísale a u-77' },
        { id: 'e2', from: 'notif', to: 'urgent', type: 'request', label: 'Sale primero' },
        { id: 'e3', from: 'notif', to: 'bulk', type: 'event', label: 'Puede esperar' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 580, dwellMs: 110 },
        { edgeId: 'e2', durationMs: 560, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e3', durationMs: 700, dwellMs: 320 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'not-2',
      shortTitle: 'Estimación',
      tag: 'TÉCNICA',
      title: 'Napkin math: la campaña es 10 veces el pico transaccional',
      paragraphs: [
        'Método de la lección de estimación rápida: supuestos explícitos, 1 día ≈ 100,000 s y pico ≈ 3× el promedio. Todas las cargas de este paso son SUPUESTOS didácticos, no mediciones: 50 millones de cuentas, 10 millones de usuarios activos al día y, en promedio, 1.5 dispositivos con la app por persona.',
        'Transaccionales: 2 por usuario activo al día → 20 millones/día ≈ 200/s de promedio y ~600/s en el pico. Marketing: una campaña a 20 millones de personas que debe salir en 1 hora → 20,000,000 ÷ 3,600 s ≈ 5,600/s. Casi 10 veces el pico transaccional: si comparten cola, el código de verificación espera detrás de millones de cupones.',
        'Cada aviso push se multiplica por los dispositivos de la persona (×1.5), y uno que va por push y correo genera dos entregas. El registro de entregas recibe del orden de 50 millones de filas al día; a ~300 bytes por fila son ~15 GB/día y ~1.4 TB si guardas 90 días. Es un registro que solo crece: conviene particionarlo por día y borrar particiones viejas enteras.',
        'El SMS es el canal caro: Twilio cobra por segmento, y un segmento lleva 160 caracteres GSM-7, o solo 70 si el texto trae un emoji o cualquier carácter fuera de ese alfabeto (documentación de Twilio, 2026). Con un precio supuesto de 0.01 USD por segmento, 1 millón de códigos al día son ~10,000 USD diarios; un emoji en la plantilla puede duplicar la cuenta.',
        'El tamaño importa poco en volumen, pero pone un techo al contenido: APNs rechaza payloads de más de 4 KB (4,096 bytes) y FCM también da error por encima de 4,096 bytes (Apple y Firebase, 2026). Un aviso lleva el título, el texto y un id; el detalle (la foto del producto, el pedido completo) lo trae la app después.',
      ],
      why: 'Los avisos programados crean picos que el promedio diario esconde: Firebase documenta que FCM recibe más del doble de tráfico en los primeros 30 segundos a 2 minutos de cada hora, porque muchos sistemas envían en punto, y recomienda evitar esos minutos y subir el ritmo de forma gradual (Firebase, «Best practices when sending FCM messages at scale», 2026). Estimar la campaña aparte evita que tape a lo urgente.',
      commonMistake:
        'Dimensionar con el promedio diario de avisos. El tráfico de notificaciones llega a ráfagas: una campaña programada a las 10:00, el resumen diario que sale a todos a la misma hora, un partido que termina. Dimensiona las colas de marketing para drenar la campaña en el plazo prometido y las transaccionales para su pico, por separado.',
      infoCard: {
        title: 'Supuestos → consecuencias',
        rows: [
          { label: 'Transaccionales', value: '~600/s en pico (supuesto)' },
          { label: 'Campaña', value: '~5,600/s durante 1 h', highlight: 'bad' },
          { label: 'Entregas', value: '~15 GB/día → particionar', highlight: 'warn' },
          { label: 'SMS', value: '~10,000 USD/día (supuesto)', highlight: 'bad' },
          { label: 'Payload', value: '≤ 4,096 bytes (APNs, FCM)' },
        ],
      },
      hudPills: [
        { label: 'Transaccional', value: '~600/s pico', tone: 'olive' },
        { label: 'Campaña', value: '~5,600/s', tone: 'coral' },
        { label: 'Entregas', value: '~15 GB/día', tone: 'amber' },
      ],
      diagramNote: 'Dos flujos de naturaleza distinta: pocos avisos urgentes y una ráfaga enorme que puede esperar',
      changedNodeIds: ['bulk'],
      nodes: [
        { id: 'producers', label: 'Productores', sublabel: '10 M activos/día', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'notif', label: 'Notificaciones', sublabel: 'Clasifica', kind: 'api', x: 390, y: 220, tone: 'blue', status: 'normal' },
        { id: 'tx', label: 'Transaccional', sublabel: '~600/s pico', kind: 'cache', x: 645, y: 120, tone: 'olive', status: 'normal' },
        { id: 'bulk', label: 'Marketing', sublabel: '~5,600/s × 1 h', kind: 'db', x: 645, y: 320, tone: 'coral', status: 'hot', badge: '10× PICO' },
      ],
      edges: [
        { id: 'e1', from: 'producers', to: 'notif', type: 'request', label: 'Avisos' },
        { id: 'e2', from: 'notif', to: 'tx', type: 'response', label: 'Pocos, urgentes' },
        { id: 'e3', from: 'notif', to: 'bulk', type: 'request', label: 'Muchos, sin prisa' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'not-3',
      shortTitle: 'API',
      tag: 'TÉCNICA',
      title: 'API: 202 «recibido», una clave estable y la dirección de cada teléfono',
      paragraphs: [
        'POST /v1/notifications lo llaman los demás servicios, nunca la app: {user_id, type: "order_shipped", template_id, data, priority: "critical" | "transactional" | "marketing"} con la cabecera Idempotency-Key. Responde 202 Accepted con {notification_id}: «recibido», no «entregado». La entrega real ocurre después, en segundo plano.',
        'La clave sale del hecho de negocio, no del reintento: "order-8812:shipped" o "login-55:otp". Si el servicio de pedidos repite la llamada tras un timeout, recibe el mismo notification_id y no se crea un segundo aviso. Reutilizar la clave con otro cuerpo responde 422, y repetirla mientras la primera sigue en curso, 409, como viste en la lección REST y HTTP.',
        'POST /v1/devices lo llama la app al arrancar: {platform: "ios" | "android", token, app_version}. Ese token de dispositivo es la dirección que Apple o Google le dieron a esa instalación de la app; la operación es un upsert que actualiza last_seen_at. DELETE /v1/devices/{token} al cerrar sesión, para que el teléfono de otra persona no reciba tus avisos.',
        'GET y PUT /v1/users/{id}/preferences: qué categorías quiere por qué canal (pedidos por push y correo, ofertas solo por correo) y su franja de silencio con zona horaria: {"start": "22:00", "end": "08:00", "tz": "America/Bogota"}. GET /v1/notifications/{id} devuelve el estado por canal: QUEUED, SENT, FAILED, SUPPRESSED (bloqueado por preferencia) o EXPIRED.',
        'Los proveedores responden por webhook: el de SMS avisa si el mensaje se entregó o falló, y el de correo informa rebotes y quejas de spam. Como todo webhook, llegan duplicados y desordenados: se guardan por id del evento y se procesan de forma idempotente.',
      ],
      why: 'RFC 9110 (2022) define el 202 Accepted como una respuesta intencionalmente evasiva: dice que la petición se aceptó para procesarla, no que terminó, y HTTP no ofrece forma de reenviar después el resultado final. Es exactamente lo que puede prometer un sistema cuyos proveedores entregan con mejor esfuerzo. Y la clave estable, derivada del hecho de negocio, existe porque los productores reintentan tras cada timeout.',
      whenNotToUse:
        'No expongas POST /v1/notifications a las apps ni al navegador: cualquiera podría mandarle avisos a cualquiera. Solo lo llaman servicios internos autenticados. Y no prometas «entregado» en la respuesta: Apple describe APNs como un servicio de mejor esfuerzo que puede guardar, agrupar, retrasar o incluso no entregar un aviso (Apple, 2026).',
      commonMistake:
        'Generar un UUID nuevo como Idempotency-Key en cada reintento. Así cada reintento parece una petición distinta y la persona recibe el aviso dos veces. La clave tiene que ser estable: derivada del evento que causa el aviso (pedido + tipo de aviso), no del intento.',
      infoCard: {
        title: 'Contrato de la API',
        rows: [
          { label: 'POST /notifications', value: '202 · 409 · 422 · 429', highlight: 'good' },
          { label: 'POST /devices', value: 'Upsert del token + last_seen_at' },
          { label: 'PUT /preferences', value: 'Canal × categoría + franja + tz' },
          { label: 'GET /notifications/{id}', value: 'Estado por canal' },
        ],
      },
      hudPills: [
        { label: 'Respuesta', value: '202 (recibido)', tone: 'blue' },
        { label: 'Reintento seguro', value: 'Idempotency-Key', tone: 'olive' },
      ],
      diagramNote: 'Pedidos reintenta con la misma clave; la app registra su token; el aviso real sale después',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'orders', label: 'Servicio Pedidos', sublabel: 'Reintenta con la clave', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'API Notificaciones',
          sublabel: 'Contrato explícito',
          kind: 'api',
          x: 390,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: 'IDEMPOTENTE',
          inspector: {
            role: 'Recibe avisos de otros servicios, registra dispositivos y guarda preferencias; responde 202 y entrega después.',
            analogy: 'La sala de correo: te da un número de envío al recibir la carta, y si vuelves con la misma carta te repite el mismo número.',
            samplePayload: 'POST /v1/notifications · Idempotency-Key: order-8812:shipped → 202 {"notification_id":"n-5521"}',
          },
        },
        { id: 'db', label: 'PostgreSQL', sublabel: 'UNIQUE por clave', kind: 'db', x: 645, y: 120, tone: 'olive', status: 'normal' },
        { id: 'app', label: 'App móvil', sublabel: 'POST /devices', kind: 'service', x: 645, y: 320, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'orders', to: 'api', type: 'request', label: 'POST + Key' },
        { id: 'e2', from: 'api', to: 'db', type: 'request', label: 'INSERT único' },
        { id: 'e3', from: 'app', to: 'api', type: 'event', label: 'Registra token' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'not-4',
      shortTitle: 'Modelo de datos',
      tag: 'CLAVE',
      title: 'Modelo de datos: plantillas versionadas, preferencias, tokens y un registro de entregas',
      paragraphs: [
        'templates(template_id, version, channel, locale, subject, body, category): cada versión es inmutable. Al crear el aviso se guardan la versión usada y el texto ya renderizado. Así un reintento manda exactamente el mismo texto, y un código 2FA reenviado es el mismo código, no uno nuevo que invalide al anterior.',
        'preferences(user_id, category, channel, enabled) con PK (user_id, category, channel), y en users la franja de silencio con su zona horaria IANA ("America/Mexico_City"), nunca un desfase fijo como «UTC−6», que se rompe con el horario de verano. Las preferencias se leen en cada aviso: van en Redis con Cache-Aside y se borran de la caché al cambiar.',
        'device_tokens(token PK, user_id, platform, app_id, updated_at, last_seen_at): una persona tiene varios teléfonos, así que son N filas por usuario. El token es TEXT sin largo fijo, porque Apple pide no suponer su tamaño, y la marca de tiempo no es opcional: Firebase recomienda guardarla con cada token para detectar los viejos (Apple y Firebase, 2026).',
        'notifications(notification_id, producer, idempotency_key, user_id, type, priority, template_version, rendered, expires_at) con UNIQUE (producer, idempotency_key). deliveries(notification_id, channel, target, provider, provider_message_id, status, attempts, last_error) con PK (notification_id, channel, target): una fila por cada destino.',
        '¿Dónde vive cada cosa? Preferencias, tokens y plantillas son pocos y relacionales: PostgreSQL. El registro de entregas crece ~15 GB por día (paso 2) y casi nunca se actualiza: una tabla particionada por día, o un almacén de columnas anchas como Cassandra con clave de partición user_id para responder «¿qué le mandamos a esta persona?».',
      ],
      why: 'Apple advierte que el token de dispositivo no es permanente: APNs emite uno nuevo cuando la persona restaura el teléfono desde una copia, instala la app en otro equipo o reinstala el sistema; por eso pide no guardarlo en el teléfono, pedirlo en cada arranque y preparar el servidor para varios tokens por persona (Apple, «Registering your app with APNs», 2026). De ahí la tabla 1:N con marca de tiempo.',
      commonMistake:
        'Una sola columna push_token en users. El segundo teléfono pisa al primero, la tablet deja de recibir avisos y, cuando un token muere, no sabes cuál borrar. Los tokens son una relación 1:N con su propia marca de tiempo.',
      infoCard: {
        title: 'Tablas y su porqué',
        rows: [
          { label: 'templates', value: 'Versión inmutable + texto renderizado' },
          { label: 'preferences', value: 'PK (user, categoría, canal) + tz IANA' },
          { label: 'device_tokens', value: 'N por usuario + updated_at', highlight: 'good' },
          { label: 'notifications', value: 'UNIQUE (producer, idempotency_key)', highlight: 'good' },
          { label: 'deliveries', value: 'Partición por día · ~15 GB/día', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Fuente de verdad', value: 'PostgreSQL', tone: 'olive' },
        { label: 'Registro', value: 'Particionado por día', tone: 'amber' },
      ],
      diagramNote: 'Lo pequeño y relacional en PostgreSQL; el registro de entregas, que solo crece, aparte y particionado',
      changedNodeIds: ['db'],
      nodes: [
        { id: 'api', label: 'API Notificaciones', sublabel: 'Sin estado', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'db',
          label: 'PostgreSQL',
          sublabel: 'Tokens · Preferencias',
          kind: 'db',
          x: 390,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'N TOKENS/USUARIO',
          inspector: {
            role: 'Guarda plantillas, preferencias, tokens y avisos; las restricciones UNIQUE frenan los duplicados.',
            analogy: 'La libreta de direcciones de la sala de correo: cada persona puede tener varias, y cada una con la fecha en que se confirmó.',
            samplePayload: "('a1b2…', 'u-77', 'ios', 'com.tienda.app', '2026-12-01', '2026-12-07')",
          },
        },
        { id: 'cache', label: 'Redis', sublabel: 'Preferencias (copia)', kind: 'cache', x: 645, y: 120, tone: 'amber', status: 'normal' },
        { id: 'log', label: 'deliveries', sublabel: 'Partición por día', kind: 'db', x: 645, y: 320, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'INSERT aviso' },
        { id: 'e2', from: 'db', to: 'cache', type: 'event', label: 'Cache-Aside', dashed: true },
        { id: 'e3', from: 'db', to: 'log', type: 'event', label: 'Una fila/destino' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e2', durationMs: 620, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 620, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'not-5',
      shortTitle: 'HLD',
      tag: 'SOLUCIÓN',
      title: 'HLD: enrutador, colas por prioridad y canal, y un worker por proveedor',
      paragraphs: [
        'Cajas: (1) API de notificaciones: valida, deduplica y guarda el aviso con su evento de Outbox en una transacción; (2) enrutador: lee preferencias y franja de silencio, aplica límites por usuario, renderiza y elige canales; (3) colas separadas por prioridad y por canal; (4) workers por proveedor; (5) los proveedores externos.',
        'Para el push no hablas con el teléfono: hablas con el servicio push del fabricante, APNs en iPhone y FCM en Android, que mantiene la conexión con cada equipo. El worker de APNs usa conexiones HTTP/2 de larga vida con api.push.apple.com y muchos envíos por conexión; el de FCM, la API HTTP v1 con un token OAuth 2.0 de vida corta (Apple y Firebase, 2026).',
        'La regla de oro: transaccional y marketing NO comparten colas ni workers. Hay una cola crítica (2FA, fraude), una transaccional y una de marketing por canal, cada una con sus workers y su parte de la cuota del proveedor. Si la campaña de 5,600 avisos/s se atasca, la cola crítica sigue vacía y el código sale en milisegundos.',
        'En correo la separación llega hasta la reputación: el marketing sale desde otro remitente y otra IP que las alertas de cuenta, como recomienda Google (2024). Así, si una campaña acumula quejas de spam, tus códigos de verificación no terminan en la carpeta de spam.',
        'Recorrido de un código 2FA: el servicio de login llama a la API con su clave; la API guarda el aviso y su evento en la misma transacción; el relay lo publica en la cola crítica; el enrutador ve «crítico» (ignora la franja de silencio) y elige push; el worker de APNs lo envía con apns-priority 10 y registra el resultado en deliveries.',
      ],
      why: 'Un sistema de avisos mezcla dos tráficos: pocos mensajes urgentes y ráfagas enormes que pueden esperar. Con una sola cola en orden de llegada, el urgente hereda la espera del masivo. Es la misma idea de prioridades del Load Shedding, pero en vez de descartar lo secundario, lo apartas a su propia cola con sus propios workers.',
      callout: {
        kind: 'warning',
        title: 'apns-priority no reemplaza tus colas',
        text: 'Con apns-priority 10 Apple intenta entregar de inmediato; con 5, según el ahorro de energía del teléfono, y puede agrupar avisos (Apple, 2026). Úsalo bien, pero tu prioridad real se decide antes: si el 2FA quedó en la cola del marketing, ninguna cabecera lo rescata.',
      },
      hudPills: [
        { label: 'Crítica', value: 'Cola propia', tone: 'coral' },
        { label: 'Marketing', value: 'Cola + IP propias', tone: 'lavender' },
        { label: 'Push', value: 'APNs · FCM', tone: 'blue' },
      ],
      diagramNote: 'El enrutador separa por prioridad: la cola crítica nunca espera detrás de la campaña',
      changedNodeIds: ['router', 'critical'],
      simPreset: { scenarioKind: 'dlq', qps: 1500, replicas: 5, cacheEnabled: true, dlqEnabled: true, nodeFailure: false },
      nodes: [
        { id: 'login', label: 'Servicio Login', sublabel: 'Pide 2FA', kind: 'client', x: 95, y: 215, tone: 'amber', status: 'normal' },
        {
          id: 'router',
          label: 'Enrutador',
          sublabel: 'Reglas + canales',
          kind: 'lb',
          x: 290,
          y: 215,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Aplica preferencias, franja de silencio y límites; renderiza la plantilla y elige cola y canal.',
            analogy: 'El clasificador de la sala de correo: lo urgente va a la mensajería exprés, la publicidad a la saca del día.',
          },
        },
        { id: 'critical', label: 'Cola crítica', sublabel: '2FA · fraude', kind: 'queue', x: 485, y: 110, tone: 'coral', status: 'highlighted', badge: 'VACÍA' },
        { id: 'apns', label: 'Worker APNs', sublabel: 'HTTP/2', kind: 'service', x: 635, y: 215, tone: 'blue', status: 'normal' },
        { id: 'mkt', label: 'Cola marketing', sublabel: '20 M en espera', kind: 'queue', x: 485, y: 325, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'login', to: 'router', type: 'request', label: 'OTP crítico' },
        { id: 'e2', from: 'router', to: 'critical', type: 'event', label: 'Prioridad 0' },
        { id: 'e3', from: 'critical', to: 'apns', type: 'request', label: 'priority 10' },
        { id: 'e4', from: 'router', to: 'mkt', type: 'event', label: 'Campaña', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 580, dwellMs: 120 },
        { edgeId: 'e4', durationMs: 580, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 560, dwellMs: 120, burst: 'ok' },
        { edgeId: 'e3', durationMs: 620, dwellMs: 320, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'not-6',
      shortTitle: 'LLD a fondo',
      tag: 'TÉCNICA',
      title: 'LLD: deduplicar, limitar, reintentar, limpiar tokens, agrupar y callar de noche',
      paragraphs: [
        'Cada aviso pasa por la misma tubería, en este orden: deduplicar → preferencias y bajas → franja de silencio → límite por usuario → renderizar → encolar por canal → enviar → registrar. El orden importa: si renderizas antes de deduplicar, gastas CPU en duplicados; si aplicas el límite antes de las preferencias, gastas cupo en avisos que nunca saldrían.',
        'Deduplicación en dos capas. En la entrada, la UNIQUE (producer, idempotency_key) frena el segundo POST. En la salida, antes de llamar al proveedor, el worker toma en Redis la clave {notification_id}:{canal}:{destino} con SET NX y un lease de 60 s, y al recibir 200 la marca como enviada por 48 h. Si la clave ya está tomada o enviada, descarta el mensaje y confirma.',
        'Si el worker muere antes de enviar, el lease vence y otro lo reintenta. Queda un hueco honesto: APNs acepta y el worker muere antes de marcar; la cola reentrega (at-least-once) y el aviso sale otra vez. Para push, el seguro final es apns-collapse-id = notification_id (máx. 64 bytes): Apple lo define para fusionar en uno el mismo aviso enviado varias veces (2026).',
        'El último filtro vive en el cliente: la app recibe notification_id en el payload y descarta lo que ya mostró. Por eso el dedup está en el servidor (evita gastar y molestar) y en el cliente (atrapa lo que se escapó). La entrega exactamente una vez de punta a punta no existe; al-menos-una-vez más un efecto idempotente, sí.',
        'Límite por usuario: un Token Bucket en Redis por (user_id, categoría). Supuesto de producto: máximo 3 push de marketing al día y 1 por hora. Las transaccionales no se limitan por negocio, pero llevan un tope alto (por ejemplo, 20 por hora) que solo salta ante un bug: un bucle que manda 500 veces «tu pedido salió» es un incidente, no un pico.',
        'Límite por proveedor: FCM da por defecto 600,000 mensajes por minuto por proyecto y, en Android, hasta 240 por minuto y 5,000 por hora a un mismo dispositivo (Firebase, 2026); APNs responde 429 TooManyRequests si insistes con el mismo token. Cada pool de workers lleva su propio Token Bucket por debajo de esas cuotas, repartido entre prioridades.',
        'Reintentos: clasifica cada respuesta. Lo transitorio se reintenta con backoff exponencial y jitter: los 5xx (Apple sugiere esperar 15 minutos), y UNAVAILABLE o INTERNAL de FCM, respetando Retry-After; ante QUOTA_EXCEEDED, FCM pide esperar al menos 1 minuto la primera vez. Lo permanente no se reintenta: BadDeviceToken, PayloadTooLarge, Unregistered o un INVALID_ARGUMENT (Apple y Firebase, 2026).',
        'Tras N intentos el mensaje va a la DLQ con alerta, nunca a un bucle infinito. Y cada aviso caduca: un código 2FA vence en 5 minutos (supuesto), así que reintentarlo en el minuto 7 no sirve; se marca EXPIRED. Esa caducidad viaja también en apns-expiration, para que APNs no lo guarde y lo entregue cuando ya no vale.',
        'Tokens muertos: APNs responde 410 (Unregistered o ExpiredToken) con un timestamp de cuándo dejó de valer; FCM, UNREGISTERED (404). Borra el token solo si tu updated_at es anterior a ese timestamp: la app pudo registrarlo de nuevo después. Un job diario poda además los que llevan más de un mes sin actividad, el umbral por defecto de FCM (2026).',
        'Agregación: los avisos de baja prioridad («a Ana le gustó tu foto») no salen uno por uno. Se acumulan por usuario durante un lapso, por ejemplo 15 minutos (supuesto), y sale uno solo: «Ana y 12 personas más reaccionaron». El correo semanal es lo mismo a escala de días. Menos interrupciones, menos costo y menos gente que desactiva tus avisos.',
        'Franja de silencio: el enrutador convierte la hora actual a la zona de la persona; si cae dentro y el aviso no es crítico, no lo descarta: lo reprograma con deliver_at = fin de la franja. Para que no salgan millones a las 08:00 en punto, suma un jitter de unos minutos. Una oferta que vence antes de esa hora se marca EXPIRED.',
      ],
      why: 'El exceso de avisos se volvió tan visible que los sistemas operativos intervinieron: iOS 15 (2021) agregó un resumen que junta los avisos no urgentes y los entrega a horas programadas, como por la mañana y por la tarde, mientras lo urgente llega al instante (MacRumors, 2021, sobre la WWDC). Si tu servicio no agrupa, no limita ni respeta la noche, el teléfono o la persona lo harán por ti, con menos cuidado.',
      callout: {
        kind: 'idea',
        title: 'Nada sensible en el payload',
        text: 'Apple pide no incluir datos sensibles del cliente en el payload, o cifrarlos y descifrarlos en el teléfono (2026). Para «tu pedido salió» basta el id del pedido: la app trae el detalle por la API autenticada. El aviso puede verse en la pantalla bloqueada.',
      },
      commonMistake:
        'Guardar la franja de silencio en UTC o con un desfase fijo. Con horario de verano, «22:00–08:00» se corre una hora dos veces al año y los avisos suenan a las 7:00. Y ojo con las franjas que cruzan la medianoche: 22:00–08:00 significa «hora ≥ 22 o hora < 8», no «entre 22 y 8».',
      infoCard: {
        title: 'Respuesta del proveedor → acción',
        rows: [
          { label: '200', value: 'Marcar SENT en Redis y deliveries', highlight: 'good' },
          { label: '429 / QUOTA_EXCEEDED', value: 'Esperar (≥ 1 min en FCM) + backoff', highlight: 'warn' },
          { label: '5xx / UNAVAILABLE', value: 'Backoff + jitter; luego DLQ', highlight: 'warn' },
          { label: '410 / UNREGISTERED', value: 'No reintentar · borrar token', highlight: 'bad' },
          { label: 'Vencido', value: 'EXPIRED, no se envía tarde' },
        ],
      },
      hudPills: [
        { label: 'Dedup', value: 'UNIQUE + SET NX + collapse-id', tone: 'olive' },
        { label: 'Permanente', value: 'Sin reintento', tone: 'coral' },
        { label: 'Noche', value: 'Reprogramar, no descartar', tone: 'lavender' },
      ],
      diagramNote: 'El worker consulta Redis antes de enviar; un 410 borra el token y lo que falla N veces cae en la DLQ',
      changedNodeIds: ['worker', 'dlq'],
      nodes: [
        { id: 'queue', label: 'Cola push-ios', sublabel: 'At-least-once', kind: 'queue', x: 115, y: 220, tone: 'lavender', status: 'normal' },
        {
          id: 'worker',
          label: 'Worker APNs',
          sublabel: 'Dedup + reintentos',
          kind: 'service',
          x: 390,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: 'SET NX',
          inspector: {
            role: 'Toma el aviso, reserva su clave en Redis, llama a APNs y decide según la respuesta: marcar, reintentar, borrar el token o mandar a la DLQ.',
            analogy: 'El mensajero que antes de salir anota en la pizarra «este paquete lo llevo yo», para que nadie más salga con el mismo.',
            samplePayload: 'SET n-5521:push:a1b2… SENDING NX EX 60 → OK · APNs → 410 Unregistered',
          },
        },
        { id: 'apns', label: 'APNs', sublabel: '200 · 410 · 429 · 5xx', kind: 'cdn', x: 645, y: 120, tone: 'amber', status: 'normal' },
        { id: 'dlq', label: 'DLQ', sublabel: 'Tras N intentos', kind: 'queue', x: 645, y: 320, tone: 'coral', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'queue', to: 'worker', type: 'event', label: 'Aviso n-5521' },
        { id: 'e2', from: 'worker', to: 'apns', type: 'request', label: 'collapse-id' },
        { id: 'e3', from: 'apns', to: 'worker', type: 'error', label: '410 → borrar' },
        { id: 'e4', from: 'worker', to: 'dlq', type: 'event', label: '5xx × N' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 180 },
        { edgeId: 'e3', durationMs: 620, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e4', durationMs: 650, dwellMs: 300, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'not-7',
      shortTitle: 'Fallos y 10×',
      tag: 'RESUMEN',
      title: 'Fallos, trade-offs y evolución a 10×: callar a tiempo es mejor que duplicar',
      paragraphs: [
        'Si APNs falla o se pone lento, el circuit breaker del worker de APNs se abre, la cola push-ios crece y nada se pierde; Android, correo y SMS siguen funcionando. Al cerrarse, los workers drenan primero la cola crítica. Los avisos que vencieron mientras tanto quedan EXPIRED: no llegan tarde y fuera de contexto.',
        'SMS con dos proveedores: si el principal devuelve errores o su circuito se abre, el worker cambia al secundario. El riesgo es duplicar, porque un timeout no dice si el SMS salió. Regla: failover inmediato solo ante un error explícito; ante un timeout, primero consulta el estado del mensaje o espera su webhook. Y como el texto se guardó renderizado, un duplicado repite el mismo código.',
        'El costo manda en el orden de canales. Para avisos críticos el enrutador escala: push primero y, si en 2 minutos (supuesto) la app no confirmó que lo mostró, SMS. El marketing nunca va por SMS por defecto. Y cuida la plantilla: un emoji pasa el texto a UCS-2 y lo parte en segmentos de 67 caracteres, que se cobran uno por uno (Twilio, 2026).',
        'Evolución a 10× (supuesto: 500 millones de cuentas y campañas de 200 millones): particiona colas y registro de entregas por user_id para repartir carga sin perder el orden por persona; escala cada pool de workers por la longitud de su cola; programa las campañas por zona horaria, para que lleguen de día sin un pico mundial; y reparte el dedup de Redis con sharding.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes priorizar, deduplicar y callar a tiempo un tráfico enorme de avisos. Lo que falta es el caso donde un error no se perdona: el dinero. Cobrar dos veces, perder un centavo o no saber explicar por qué un saldo vale lo que vale. Ahí cada movimiento tendrá que dejar rastro y las cuentas tendrán que cuadrar siempre.',
      },
      recapTable: {
        headers: ['Decisión', 'Alternativa descartada', 'Motivo', 'Fuente'],
        rows: [
          ['Colas y workers separados por prioridad', 'Una sola cola para todo', 'Una campaña de ~5,600/s no puede retrasar un 2FA', 'Supuestos del paso 2'],
          ['Remitente e IP propios para marketing', 'Mismo remitente para todo', 'Las quejas de spam de una campaña no deben hundir las alertas', 'Google, «Email sender guidelines» (2024)'],
          ['Idempotency-Key del hecho de negocio', 'UUID nuevo por intento', 'Un reintento del productor no crea otro aviso', 'Lección de Outbox e idempotencia'],
          ['SET NX + lease antes de enviar', 'Confiar en que la cola no duplica', 'La cola es al-menos-una-vez', 'Diseño del caso'],
          ['apns-collapse-id = notification_id', 'Aceptar el duplicado en pantalla', 'Fusiona el mismo aviso enviado varias veces (máx. 64 bytes)', 'Apple, «Sending notification requests to APNs» (2026)'],
          ['No reintentar 410 / UNREGISTERED; borrar token', 'Reintentar todo error', 'Son errores finales; reintentarlos solo gasta cuota', 'Apple y Firebase, códigos de error (2026)'],
          ['Backoff + jitter; ≥ 1 min ante QUOTA_EXCEEDED', 'Reintento inmediato', 'Respeta Retry-After y la cuota de 600k/min por proyecto', 'Firebase, «FCM Error Codes» y «Throttling and Quotas» (2026)'],
          ['Tokens con marca de tiempo y poda mensual', 'Una columna push_token', 'Varios teléfonos por persona; «stale» tras un mes', 'Firebase, «Best practices for FCM registration management» (2026)'],
          ['Zona horaria IANA + reprogramar con jitter', 'UTC fijo o descartar de noche', 'Horario de verano y pico de las 08:00', 'Diseño del caso'],
          ['Push antes que SMS; failover solo ante error explícito', 'SMS siempre o failover por timeout', 'Se cobra por segmento y un timeout puede ser un envío exitoso', 'Twilio, «SMS character limit» (2026)'],
        ],
      },
      hudPills: [
        { label: 'Prioridad', value: 'No duplicar > llegar', tone: 'olive' },
        { label: 'A 10×', value: 'Particionar por user_id', tone: 'blue' },
      ],
      diagramNote: 'El proveedor principal de SMS falla con un error explícito: el worker cambia al secundario sin duplicar',
      changedNodeIds: ['smsA', 'smsB'],
      simPreset: { scenarioKind: 'dlq', qps: 1500, replicas: 5, cacheEnabled: true, dlqEnabled: true, nodeFailure: true },
      nodes: [
        { id: 'queue', label: 'Cola crítica', sublabel: 'SMS de respaldo', kind: 'queue', x: 115, y: 220, tone: 'coral', status: 'normal' },
        { id: 'worker', label: 'Worker SMS', sublabel: 'Circuit breaker', kind: 'service', x: 390, y: 220, tone: 'blue', status: 'highlighted' },
        { id: 'smsA', label: 'Proveedor SMS A', sublabel: '503 explícito', kind: 'cdn', x: 645, y: 120, tone: 'amber', status: 'down' },
        { id: 'smsB', label: 'Proveedor SMS B', sublabel: 'Failover', kind: 'cdn', x: 645, y: 320, tone: 'olive', status: 'highlighted', badge: 'MISMO TEXTO' },
      ],
      edges: [
        { id: 'e1', from: 'queue', to: 'worker', type: 'event', label: 'OTP n-5521' },
        { id: 'e2', from: 'worker', to: 'smsA', type: 'error', label: 'Circuito abierto' },
        { id: 'e3', from: 'worker', to: 'smsB', type: 'request', label: 'Mismo código' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'ok' },
      ],
    },
  ],
  references: [
    {
      title: 'Sending notification requests to APNs',
      publisher: 'Apple Developer',
      year: 2026,
      url: 'https://developer.apple.com/documentation/usernotifications/sending-notification-requests-to-apns',
      confidence: 'alta',
      note: 'Payload máx. 4 KB, prioridades, collapse-id y entrega best-effort.',
    },
    {
      title: 'Handling notification responses from APNs',
      publisher: 'Apple Developer',
      year: 2026,
      url: 'https://developer.apple.com/documentation/usernotifications/handling-notification-responses-from-apns',
      confidence: 'alta',
      note: '410 = token inactivo; qué errores no reintentar.',
    },
    {
      title: 'FCM Error Codes',
      publisher: 'Firebase (Google)',
      year: 2026,
      url: 'https://firebase.google.com/docs/cloud-messaging/error-codes',
      confidence: 'alta',
      note: 'UNREGISTERED, QUOTA_EXCEEDED y backoff con jitter.',
    },
    {
      title: 'FCM Throttling and Quotas',
      publisher: 'Firebase (Google)',
      year: 2026,
      url: 'https://firebase.google.com/docs/cloud-messaging/throttling-and-quotas',
      confidence: 'alta',
      note: '600k mensajes/min por proyecto y límites por dispositivo.',
    },
    {
      title: 'How long can a message be?',
      publisher: 'Twilio',
      year: 2026,
      url: 'https://www.twilio.com/docs/glossary/what-sms-character-limit',
      confidence: 'alta',
      note: '160 caracteres GSM-7, 70 en UCS-2 y cobro por segmento.',
    },
    {
      title: 'Email sender guidelines',
      publisher: 'Google Workspace Admin Help',
      year: 2024,
      url: 'https://support.google.com/a/answer/81126',
      confidence: 'alta',
      note: 'Más de 5,000 correos/día: SPF, DKIM, DMARC y baja con un clic.',
    },
  ],
}

export default lesson
