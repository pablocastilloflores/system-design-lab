import type { Lesson } from '../types'

/**
 * Módulo 09 · Caso completo HLD/LLD — Reservas (2 compradores, 1 asiento). Reescritura v2 de la lección existente.
 * Siete pasos de documento de diseño: requisitos, estimación, API, modelo de datos, HLD, LLD a fondo, fallos y 10×.
 * Fuentes: ver `references` (visibles para el alumno).
 * Las cifras de carga del caso (50,000 asientos, 20,000 lecturas/s, 2,000 holds/s, 10 min de hold) son SUPUESTOS didácticos.
 */
const lesson: Lesson = {
  id: 'caso-reservas-asiento',
  moduleId: '09-sistemas-completos',
  levelId: 4,
  orderInModule: 50,
  template: 'v2',
  title: 'Caso completo: HLD/LLD · Reservas (2 compradores, 1 asiento)',
  summary:
    'Un documento de diseño completo para vender entradas numeradas sin vender jamás dos veces el mismo asiento: requisitos, estimación, API con Idempotency-Key, modelo de datos, HLD, la máquina de estados AVAILABLE → HELD → SOLD a fondo y cómo conciliar pagos tardíos con Outbox.',
  durationMin: 18,
  difficulty: 'Avanzado',
  recommended4thSem: true,
  available: true,
  prerequisites: [
    'calculo-rapido',
    'cache-y-cdn',
    'sql-vs-nosql-indices',
    'replicacion-sharding-cap',
    'rate-limiting-retries',
    'outbox-cdc-idempotencia',
  ],
  introducesTerms: ['Reserva temporal', 'Sala de espera virtual', 'Máquina de estados', 'Conciliación'],
  relatedChallengeIds: ['audit-asiento-carrera', 'reto-transactional-outbox', 'reto-load-shedding'],
  youWillLearn: [
    'Cómo escribir requisitos, invariante de negocio y alcance antes de dibujar cajas',
    'Por qué el pico de apertura (no el promedio) dimensiona el sistema, y por qué el problema es la contención y no el volumen',
    'Cómo diseñar la API de reservas con 409, 410, 429 e Idempotency-Key',
    'Máquina de estados AVAILABLE → HELD → SOLD con UPDATE condicional (optimista) o SELECT FOR UPDATE (pesimista)',
    'Cómo expirar holds sin temporizadores en memoria y conciliar un pago tardío con Outbox y reembolso idempotente',
  ],
  defaultSim: {
    scenarioKind: 'outbox',
    qps: 1500,
    replicas: 4,
    cacheEnabled: true,
    cacheTtlSec: 30,
    nodeFailure: false,
    protocol: 'REST',
    outboxEnabled: true,
  },
  mission: {
    title: 'Mini-misión: Pico de apertura con un servidor caído y cero entradas sin emitir',
    goalText:
      'Abre la venta a 1,500 QPS con un servidor caído. Mantén la caída activa, cachea el mapa y logra 0% de confirmaciones perdidas, 0% de errores y p95 < 120 ms.',
    hint: 'Las lecturas del mapa van a la caché (nunca la decisión de venta). La confirmación «pedido_confirmado» debe guardarse en la misma transacción que marca SOLD (Transactional Outbox). Y con una réplica menos, necesitas margen.',
    initialSim: {
      scenarioKind: 'outbox',
      qps: 1500,
      replicas: 2,
      cacheEnabled: false,
      cacheTtlSec: 30,
      nodeFailure: true,
      protocol: 'REST',
      outboxEnabled: false,
    },
    levers: ['outboxEnabled'],
    solutionHintPatch: { outboxEnabled: true, cacheEnabled: true, replicas: 4 },
    evaluate: (p, res) => ({
      passed:
        p.nodeFailure &&
        p.qps >= 1500 &&
        p.cacheEnabled &&
        Boolean(p.outboxEnabled) &&
        res.consistencyRiskPct === 0 &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 120,
      progressText: `Caída: ${p.nodeFailure ? 'activa' : 'apagada (debe seguir activa)'} · Caché mapa: ${p.cacheEnabled ? 'ON' : 'OFF'} · Outbox: ${p.outboxEnabled ? 'ON' : 'OFF'} · Confirmaciones perdidas: ${res.consistencyRiskPct}% · Errores: ${res.errorRatePct}% · p95: ${res.p95LatencyMs} ms`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'res-1',
      shortTitle: 'Requisitos',
      tag: 'PROBLEMA',
      title: 'Requisitos, invariante y alcance: 100 compradores quieren el asiento 14',
      paragraphs: [
        'El chat entregaba cada mensaje sin perderlo. Ahora empieza el bloque de no equivocarse, donde un error cuesta dinero. En la preventa de The Eras Tour (15 de noviembre de 2022), Ticketmaster recibió 3,500 millones de solicitudes, 4 veces su pico previo (Ticketmaster, 2022). Con esa multitud pulsando a la vez, la pregunta es simple y dura: ¿cómo evitas vender el mismo asiento dos veces?',
        'Diseñamos la venta de entradas de un concierto con asientos numerados. Requisitos funcionales: (1) ver el mapa de asientos de un evento; (2) apartar uno o varios asientos durante unos minutos mientras pagas; (3) pagar y recibir la entrada; (4) liberar el asiento si no pagas a tiempo. Ese apartado se llama reserva temporal (hold).',
        'Requisitos no funcionales: el mapa debe cargar rápido aunque cientos de miles de personas lo miren (puede ir unos segundos atrasado); apartar un asiento debe responder en menos de un segundo; y el sistema debe sobrevivir a la caída de una zona de disponibilidad. Ante la duda, preferimos rechazar una compra antes que vender mal.',
        'La invariante de negocio, la regla que nunca se rompe: como máximo una venta válida por (event_id, seat_id). Ni con 100 compradores pulsando a la vez, ni con un servidor que muere a mitad de la compra, ni con un pago que llega tarde. Todo el diseño gira alrededor de proteger esa frase.',
        'Queda FUERA de alcance: la reventa entre fans, los precios dinámicos, procesar la tarjeta (lo hace una pasarela de pagos externa), las recomendaciones y el dibujo del mapa. Decirlo en voz alta evita que el diseño crezca sin control y te deja tiempo para lo difícil.',
      ],
      callout: {
        kind: 'idea',
        title: 'Ya lo sabes · Nuevo aquí',
        text: 'Ya lo sabes: transacciones y bloqueos de fila (SQL vs. NoSQL, índices y transacciones), preferir consistencia antes que disponibilidad (Replicación, sharding y CAP), limitar el ritmo de entrada (Rate limiting, reintentos y circuit breakers), claves de idempotencia y Outbox (Outbox, CDC e Idempotencia) y la caché como pista que puede ir atrasada (Estrategias de caché y CDN). Nuevo aquí: una máquina de estados con vencimiento (el asiento apartado se libera solo), la sala de espera virtual para dosificar el pico y la conciliación con la pasarela de pagos.',
      },
      why: 'Las ventas de entradas concentran a millones de personas en el mismo minuto y sobre el mismo inventario. En la preventa de The Eras Tour (15 de noviembre de 2022), Ticketmaster recibió 3,500 millones de solicitudes al sistema, 4 veces su pico previo, y cerca del 15% de las interacciones tuvo problemas (Ticketmaster, 2022).',
      infoCard: {
        title: 'Documento de diseño · Sección 1',
        rows: [
          { label: 'Funcional', value: 'Mapa · Apartar · Pagar · Liberar' },
          { label: 'No funcional', value: 'Mapa rápido · Hold < 1 s · Multi-AZ' },
          { label: 'Invariante', value: '≤ 1 venta por (event_id, seat_id)', highlight: 'good' },
          { label: 'Fuera de alcance', value: 'Reventa · Precio dinámico · Cobro', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Invariante', value: '0% doble venta', tone: 'olive' },
        { label: 'Prioridad', value: 'Corrección > Disponibilidad', tone: 'coral' },
      ],
      diagramNote: 'Cien peticiones por el mismo asiento: solo una puede ganar, y las demás deben enterarse rápido',
      changedNodeIds: ['db'],
      nodes: [
        {
          id: 'crowd',
          label: '100 Compradores',
          sublabel: 'Quieren asiento #14',
          kind: 'client',
          x: 95,
          y: 220,
          tone: 'amber',
          status: 'hot',
          inspector: {
            role: 'Muchos clientes piden exactamente el mismo recurso en el mismo instante.',
            analogy: 'Cien personas lanzándose a la vez sobre la última silla de un juego de sillas musicales.',
            samplePayload: 'POST /events/42/holds {"seat_ids":["B-14"]}',
          },
        },
        { id: 'gw', label: 'Sala de espera', sublabel: 'Turnos + rate limit', kind: 'lb', x: 295, y: 220, tone: 'olive', status: 'normal' },
        { id: 'api', label: 'API Reservas', sublabel: 'Decide el ganador', kind: 'api', x: 495, y: 120, tone: 'blue', status: 'highlighted' },
        { id: 'db', label: 'PostgreSQL Multi-AZ', sublabel: 'PK (event_id, seat_id)', kind: 'db', x: 650, y: 270, tone: 'olive', status: 'highlighted', badge: 'INVARIANTE' },
      ],
      edges: [
        { id: 'e1', from: 'crowd', to: 'gw', type: 'request', label: 'POST /holds #14' },
        { id: 'e2', from: 'gw', to: 'api', type: 'request', label: 'Ritmo controlado' },
        { id: 'e3', from: 'api', to: 'db', type: 'response', label: '1 gana · 99 → 409' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 580, dwellMs: 110 },
        { edgeId: 'e2', durationMs: 580, dwellMs: 120 },
        { edgeId: 'e3', durationMs: 680, dwellMs: 340, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'res-2',
      shortTitle: 'Estimación',
      tag: 'TÉCNICA',
      title: 'Napkin math: el pico de apertura manda, y el problema es la contención',
      paragraphs: [
        'Aplica el método de la lección de estimación rápida: supuestos explícitos, 1 día ≈ 100,000 s y pico ≈ 3× el promedio. Aquí el promedio diario casi no importa: lo que define el diseño es el minuto en que abre la venta de un evento grande. Todos los números de este paso son supuestos didácticos, no mediciones.',
        'Supuestos: estadio de 50,000 asientos; 200,000 personas activas a la vez tras la sala de espera, cada una refresca el mapa cada 10 s → 20,000 lecturas del mapa por segundo. La sala de espera deja pasar 2,000 intentos de reserva por segundo. Lectura:escritura ≈ 10:1, y casi todo intento por un asiento popular perderá.',
        'Lecturas: 20,000/s ÷ ~455 QPS útiles por réplica de API (70 % de los ~650 en que satura el simulador, tabla de bolsillo) ≈ 44 servidores si todo llegara a la API y a la BD. Con el mapa en CDN/Redis y un TTL de 1–2 s, la BD solo ve los fallos de caché: unas pocas consultas por sección cada segundo. Escrituras: 2,000 UPDATE/s, cortos y cada uno sobre UNA fila por clave primaria.',
        'Disco: 50,000 filas × ~200 bytes ≈ 10 MB por evento. Con 2,000 eventos al año son ~20 GB, más pedidos y outbox: cabe holgado en un PostgreSQL primario con réplica. Conclusión: el problema NO es el volumen, sino la contención: miles de peticiones pelean por las mismas filas en el mismo segundo.',
      ],
      why: 'Dimensionar con el tráfico esperado y no con el pico real tiene historia: HealthCare.gov abrió el 1 de octubre de 2013 preparado para 50,000 a 60,000 visitantes simultáneos y, según Todd Park, director de tecnología del gobierno de EE. UU., recibió más de 250,000; «estos fallos fueron funciones del volumen», dijo (TPM, 2013). En una venta de entradas, además, ese pico cae sobre unas pocas filas.',
      commonMistake:
        'Dimensionar con el tráfico promedio del día. En venta de entradas el promedio engaña: casi todo ocurre en los primeros minutos tras abrir la venta. Dimensiona para el pico de apertura y decide de antemano qué tráfico se queda esperando fuera (la sala de espera) en vez de intentar atenderlo todo.',
      infoCard: {
        title: 'Supuestos → consecuencias',
        rows: [
          { label: 'Lecturas del mapa', value: '20,000/s → caché con TTL 1–2 s', highlight: 'good' },
          { label: 'Intentos de hold', value: '2,000/s → UPDATE por PK' },
          { label: 'Datos por evento', value: '~10 MB → 1 BD basta', highlight: 'good' },
          { label: 'Cuello real', value: 'Contención en la misma fila', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Lecturas', value: '20,000/s (supuesto)', tone: 'amber' },
        { label: 'Escrituras', value: '2,000/s (supuesto)', tone: 'blue' },
        { label: 'Datos', value: '~20 GB/año', tone: 'olive' },
      ],
      diagramNote: 'Diez lecturas por cada intento de compra: las lecturas van a la caché, los intentos a la BD',
      changedNodeIds: ['cache'],
      simPreset: { scenarioKind: 'outbox', qps: 1500, replicas: 4, cacheEnabled: true, nodeFailure: false },
      nodes: [
        { id: 'client', label: '200k personas', sublabel: 'Tras la sala de espera', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Reservas', sublabel: '~44 servidores sin caché', kind: 'api', x: 390, y: 220, tone: 'blue', status: 'normal' },
        { id: 'cache', label: 'CDN / Redis', sublabel: 'Mapa, TTL 1–2 s', kind: 'cache', x: 645, y: 120, tone: 'olive', status: 'highlighted', badge: '20k lect/s' },
        { id: 'db', label: 'PostgreSQL', sublabel: '~20 GB/año', kind: 'db', x: 645, y: 320, tone: 'lavender', status: 'normal', badge: '2k UPDATE/s' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: '10 lecturas : 1 hold' },
        { id: 'e2', from: 'api', to: 'cache', type: 'response', label: 'GET mapa' },
        { id: 'e3', from: 'api', to: 'db', type: 'request', label: 'POST /holds' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'res-3',
      shortTitle: 'API',
      tag: 'TÉCNICA',
      title: 'API: el mapa es una pista, el hold es la decisión',
      paragraphs: [
        'GET /events/{id}/seats?section=B devuelve el mapa. Es cacheable y puede ir 1–2 s atrasado, así que es solo una pista: que un asiento aparezca libre no garantiza que puedas tomarlo. La decisión real la toma el siguiente endpoint, siempre contra la base de datos.',
        'POST /events/{id}/holds con {seat_ids} y la cabecera Idempotency-Key responde 201 con {hold_id, expires_at}. Si algún asiento ya no está libre: 409 Conflict y ninguno queda apartado (todo o nada). Si la sala de espera o el rate limiter te frenan: 429 con Retry-After. Repetir la petición con la misma clave devuelve el mismo hold, no otro.',
        'POST /holds/{hold_id}/checkout crea el intento de pago en la pasarela y le pasa el hold_id como clave de idempotencia; si el hold ya venció responde 410 Gone. DELETE /holds/{hold_id} libera los asientos (204). GET /orders/{id} informa PENDING, CONFIRMED o REFUNDED, para que la app nunca tenga que adivinar.',
        'POST /webhooks/payments lo llama la pasarela, no el usuario: verifica la firma, guarda el evento y responde 2xx rápido; el trabajo pesado va después. Stripe documenta que reintenta los webhooks hasta 3 días con backoff exponencial y que no garantiza el orden (documentación de Stripe, 2026): llegarán duplicados y desordenados.',
      ],
      why: 'RFC 9110 (2022) define como idempotentes PUT, DELETE y los métodos seguros como GET, pero no POST: repetirlo puede crear dos recursos, y un cliente que pierde la respuesta no sabe si su primer intento funcionó. Por eso las API de pago añadieron una clave de idempotencia. Y por eso el mapa es solo una pista: toda caché llega tarde, así que la decisión se toma donde está el estado real.',
      callout: {
        kind: 'idea',
        title: 'Códigos para Idempotency-Key',
        text: 'Son los códigos que viste en la lección REST y HTTP: 400 si falta la clave, 422 si la reutilizas con otro cuerpo y 409 si la primera petición con esa clave todavía está en curso.',
      },
      whenNotToUse:
        'No exijas Idempotency-Key en GET ni en DELETE /holds/{id}: ya son idempotentes por definición (repetirlos deja el mismo estado), y en la API de Stripe la clave no tiene efecto en esos verbos. Úsala donde un reintento crearía algo dos veces: el hold y el pago.',
      infoCard: {
        title: 'Contrato de la API',
        rows: [
          { label: 'GET /seats', value: '200 · cacheable (pista)' },
          { label: 'POST /holds', value: '201 · 409 · 429 · 422', highlight: 'good' },
          { label: 'POST /checkout', value: '201 · 410 si venció', highlight: 'warn' },
          { label: 'POST /webhooks', value: 'Firma + 2xx rápido + dedupe' },
        ],
      },
      hudPills: [
        { label: 'Conflicto', value: '409 (todo o nada)', tone: 'coral' },
        { label: 'Reintento seguro', value: 'Idempotency-Key', tone: 'olive' },
      ],
      diagramNote: 'La app reintenta con la misma clave; la pasarela confirma por webhook, quizá dos veces y fuera de orden',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'App Comprador', sublabel: 'Reintenta con la clave', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'API Reservas',
          sublabel: 'Contrato explícito',
          kind: 'api',
          x: 390,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: 'IDEMPOTENTE',
          inspector: {
            role: 'Recibe holds, checkouts y webhooks; cada respuesta dice exactamente qué pasó.',
            analogy: 'La ventanilla de la boletería: te da un comprobante con número, y si vuelves con el mismo número te repite el mismo comprobante.',
            samplePayload: 'POST /events/42/holds · Idempotency-Key: 7f3a… → 201 {"hold_id":"h-91","expires_at":"…"}',
          },
        },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Decide el hold', kind: 'db', x: 645, y: 120, tone: 'olive', status: 'normal' },
        { id: 'pay', label: 'Pasarela de pagos', sublabel: 'Webhooks ×N', kind: 'service', x: 645, y: 320, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'POST /holds + Key' },
        { id: 'e2', from: 'api', to: 'db', type: 'request', label: 'UPDATE condicional' },
        { id: 'e3', from: 'pay', to: 'api', type: 'event', label: 'Webhook firmado' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'res-4',
      shortTitle: 'Modelo de datos',
      tag: 'CLAVE',
      title: 'Modelo de datos: la invariante escrita en el esquema',
      paragraphs: [
        'Tabla central: seats(event_id, seat_id, section, state, hold_id, hold_expires_at, order_id, version) con clave primaria (event_id, seat_id). La invariante queda escrita en el esquema: hay UNA fila por asiento y el estado vive en ella, así que «dos dueños para un asiento» ni siquiera se puede representar.',
        'Alrededor: holds(hold_id, user_id, event_id, expires_at, status), orders(order_id, hold_id UNIQUE, payment_intent_id UNIQUE, status), outbox_events y processed_webhooks(event_id PK). Las restricciones UNIQUE hacen el trabajo sucio: un segundo pedido para el mismo hold o un webhook repetido chocan contra la base de datos, no contra un if.',
        'Índices: la clave primaria cubre el UPDATE por asiento; un índice parcial sobre hold_expires_at WHERE state = \'HELD\' permite encontrar los holds vencidos sin recorrer la tabla; y (event_id, section, state) sirve para reconstruir el mapa de una sección cuando la caché falla.',
        '¿Por qué PostgreSQL? Necesitamos transacciones ACID, actualizaciones condicionales atómicas y restricciones UNIQUE, y los datos caben en un nodo (paso 2). Redis guarda solo copias desechables: el mapa cacheado y los turnos de la sala de espera. Si Redis lo pierde todo, nadie pierde su asiento; si lo pierde PostgreSQL, sí.',
      ],
      why: 'Validar la unicidad en el código parece suficiente hasta que llegan peticiones a la vez. Bailis y coautores (SIGMOD 2015) estudiaron 67 aplicaciones de Ruby on Rails y mostraron que sus validaciones de unicidad, que consultan antes de insertar, dejaban pasar duplicados cuando dos peticiones concurrentes pasaban la consulta. Por eso la invariante del asiento vive en el esquema, donde la propia BD la hace cumplir.',
      commonMistake:
        'Guardar el estado del asiento solo en Redis «porque es más rápido». Un failover de Redis o un TTL mal puesto puede devolver a AVAILABLE un asiento ya vendido. Redis acelera las lecturas; la verdad vive en la BD durable con sus restricciones.',
      whenNotToUse:
        'Una BD relacional no es la única opción: cualquier almacén con escrituras condicionales atómicas por clave protege la invariante de UNA fila. Pero si pedidos, pagos y asientos deben quedar consistentes entre sí, con varias restricciones UNIQUE, reinventarlas en NoSQL cuesta más de lo que ahorra.',
      infoCard: {
        title: 'Tablas y su porqué',
        rows: [
          { label: 'seats', value: 'PK (event_id, seat_id) + state', highlight: 'good' },
          { label: 'orders', value: 'hold_id UNIQUE · payment_intent_id UNIQUE' },
          { label: 'processed_webhooks', value: 'PK event_id (dedupe)' },
          { label: 'Redis', value: 'Solo copias desechables', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Fuente de verdad', value: 'PostgreSQL (ACID)', tone: 'olive' },
        { label: 'Copia rápida', value: 'Redis (desechable)', tone: 'amber' },
      ],
      diagramNote: 'Una fila por asiento en PostgreSQL; Redis solo sirve una copia del mapa',
      changedNodeIds: ['db'],
      nodes: [
        { id: 'api', label: 'API Reservas', sublabel: 'Sin estado', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'db',
          label: 'Tabla seats',
          sublabel: 'PK (event_id, seat_id)',
          kind: 'db',
          x: 390,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: '1 FILA = 1 ASIENTO',
          inspector: {
            role: 'Guarda el estado de cada asiento en una sola fila: la clave primaria impide duplicarlo.',
            analogy: 'Un casillero por asiento en la pared de la boletería: no cabe una segunda llave en el mismo casillero.',
            samplePayload: "(42, 'B-14', 'B', 'HELD', 'h-91', '20:10:00', NULL, 7)",
          },
        },
        { id: 'cache', label: 'Redis', sublabel: 'Mapa (copia)', kind: 'cache', x: 645, y: 120, tone: 'amber', status: 'normal' },
        { id: 'outbox', label: 'outbox_events', sublabel: 'Misma transacción', kind: 'db', x: 645, y: 320, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'UPDATE por PK' },
        { id: 'e2', from: 'db', to: 'cache', type: 'event', label: 'Refresca mapa', dashed: true },
        { id: 'e3', from: 'db', to: 'outbox', type: 'event', label: 'Evento en la TX' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e2', durationMs: 620, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 620, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'res-5',
      shortTitle: 'HLD',
      tag: 'SOLUCIÓN',
      title: 'HLD: sala de espera, caché para mirar y PostgreSQL para decidir',
      paragraphs: [
        'Componentes: CDN para estáticos; una sala de espera virtual, una cola delante del sitio que deja entrar a un ritmo fijo; la API de Reservas sin estado detrás de un balanceador; PostgreSQL primario Multi-AZ con réplica; Redis para el mapa; relay del Outbox, cola y workers que emiten entradas y correos; y la pasarela de pagos externa.',
        'Recorrido de una compra: (1) la persona espera su turno y entra con un token; (2) GET del mapa sale de la caché; (3) POST /holds llega a la API, que ejecuta un UPDATE condicional en PostgreSQL: 201 al ganador y 409 al resto; (4) el checkout crea el pago en la pasarela con el hold_id como clave de idempotencia.',
        '(5) La pasarela confirma con un webhook; en una transacción corta la API pasa los asientos a SOLD, crea el pedido y escribe «pedido_confirmado» en outbox_events; (6) el relay publica el evento y un worker idempotente emite la entrada y envía el correo. Ninguna transacción espera a la pasarela: solo tocan la BD.',
      ],
      why: 'Sin una sala de espera, todos llegan a la vez a la API y a la BD y el sistema falla para todos. La sala convierte un pico imposible en un flujo constante que puedes dimensionar con el paso 2; quienes esperan ven su posición en vez de un error. Es el mismo principio del rate limiting, aplicado a la entrada del sitio.',
      callout: {
        kind: 'warning',
        title: 'Cachea el mapa, nunca la decisión',
        text: 'La caché puede decir «el 14 parece libre». Solo el UPDATE condicional en PostgreSQL puede decir «el 14 es tuyo». Si alguna vez la API responde 201 leyendo de Redis, la invariante ya está rota.',
      },
      hudPills: [
        { label: 'Mirar', value: 'CDN / Redis', tone: 'amber' },
        { label: 'Decidir', value: 'PostgreSQL', tone: 'olive' },
        { label: 'Avisar', value: 'Outbox → workers', tone: 'blue' },
      ],
      diagramNote: 'La sala de espera dosifica; la API lee el mapa de Redis y decide en PostgreSQL',
      changedNodeIds: ['gw', 'db'],
      simPreset: { scenarioKind: 'outbox', qps: 1500, replicas: 4, cacheEnabled: true, outboxEnabled: true, nodeFailure: false },
      nodes: [
        { id: 'crowd', label: 'Compradores', sublabel: 'Con token de turno', kind: 'client', x: 95, y: 215, tone: 'amber', status: 'normal' },
        {
          id: 'gw',
          label: 'Sala de espera',
          sublabel: '2,000 entradas/s',
          kind: 'lb',
          x: 290,
          y: 215,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Entrega turnos y deja pasar a un ritmo fijo; el resto ve su posición en la fila.',
            analogy: 'El portero de un local lleno: deja entrar a uno cuando sale otro, y la fila de afuera sabe cuánto falta.',
          },
        },
        { id: 'api', label: 'API Reservas', sublabel: 'N réplicas sin estado', kind: 'api', x: 485, y: 110, tone: 'blue', status: 'normal' },
        { id: 'db', label: 'PostgreSQL Multi-AZ', sublabel: 'seats + outbox', kind: 'db', x: 635, y: 215, tone: 'olive', status: 'highlighted', badge: 'DECIDE' },
        { id: 'cache', label: 'Redis', sublabel: 'Mapa por sección', kind: 'cache', x: 485, y: 325, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'crowd', to: 'gw', type: 'request', label: 'Pide turno' },
        { id: 'e2', from: 'gw', to: 'api', type: 'request', label: 'Token válido' },
        { id: 'e3', from: 'api', to: 'db', type: 'request', label: 'Hold / SOLD' },
        { id: 'e4', from: 'gw', to: 'cache', type: 'response', label: 'GET mapa', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 580, dwellMs: 120 },
        { edgeId: 'e4', durationMs: 580, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e2', durationMs: 580, dwellMs: 120 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'res-6',
      shortTitle: 'LLD a fondo',
      tag: 'TÉCNICA',
      title: 'LLD: AVAILABLE → HELD → SOLD, bloqueos, expiración y el pago que llega tarde',
      paragraphs: [
        'Cada asiento es una máquina de estados: AVAILABLE → HELD (alguien lo apartó) → SOLD (pago confirmado), con dos regresos: HELD → AVAILABLE si el hold vence o se cancela, y SOLD → AVAILABLE solo por un reembolso explícito. Cualquier otro salto (por ejemplo SOLD → HELD) es un bug y el código debe rechazarlo.',
        'Opción optimista, un solo UPDATE condicional: UPDATE seats SET state = \'HELD\', hold_id = :h, hold_expires_at = now() + interval \'10 minutes\' WHERE event_id = :e AND seat_id = :s AND state = \'AVAILABLE\' RETURNING seat_id. Si devuelve la fila, ganaste; si devuelve cero filas, alguien llegó antes: 409. No hay lock explícito en tu código.',
        '¿Y si dos UPDATE llegan en el mismo milisegundo? En READ COMMITTED, PostgreSQL hace esperar al segundo hasta que el primero confirma y luego vuelve a evaluar su WHERE sobre la versión nueva de la fila (documentación de PostgreSQL, sección 13.2.1). Como el estado ya es HELD, el segundo no actualiza nada. La condición del WHERE es el bloqueo.',
        'Opción pesimista: BEGIN; SELECT … FROM seats WHERE … FOR UPDATE; validas en código; UPDATE; COMMIT. El FOR UPDATE bloquea la fila y los demás esperan su turno. Conviene cuando la validación es compleja (varias tablas, reglas de precio). Con NOWAIT fallas al instante en vez de esperar, y con SKIP LOCKED saltas a otro asiento libre.',
        'Varios asientos en un hold: hazlo en UNA transacción, en orden de seat_id; si alguno ya no estaba libre, ROLLBACK de todo y 409. Ordenar evita el interbloqueo (deadlock): A toma el 14 y espera el 15 mientras B toma el 15 y espera el 14, y ninguno avanza.',
        'Expiración: el hold dura 10 minutos (supuesto de producto). No confíes en un temporizador en memoria, que muere con el proceso: guarda hold_expires_at en la fila. El UPDATE del hold acepta también filas HELD vencidas (… OR (state = \'HELD\' AND hold_expires_at < now())), y un job periódico devuelve a AVAILABLE las vencidas para que el mapa se actualice.',
        'Pago tardío: la persona paga en el minuto 11, el hold venció y el asiento ya es de otra. El webhook ejecuta UPDATE seats SET state = \'SOLD\' … WHERE hold_id = :h AND state = \'HELD\'. Si devuelve cero filas, NO sobrescribe nada: marca el pedido como PAGO_SIN_ASIENTO y escribe «reembolsar» en outbox_events, en la misma transacción.',
        'Conciliación: un worker toma ese evento y pide el reembolso con una clave de idempotencia estable (el id del pedido), así un reintento no reembolsa dos veces. Además, un job diario compara los cobros de la pasarela con tus pedidos: todo cobro sin pedido CONFIRMED o REFUNDED dispara una alerta. Ningún error queda en silencio.',
      ],
      why: 'H. T. Kung y John T. Robinson propusieron en 1981 (ACM TODS) el control de concurrencia optimista: en vez de bloquear antes de leer, se trabaja sin bloqueos y se valida al escribir, porque cuando los conflictos son raros esperar un bloqueo es puro desperdicio. El UPDATE condicional lleva la idea al extremo: valida y escribe en una sola operación atómica, así que ni con mucha contención se vende dos veces.',
      callout: {
        kind: 'idea',
        title: 'Matiz: hold vencido, pero nadie tomó el asiento',
        text: 'Si el pago llega en el minuto 11 y el asiento sigue HELD con tu hold_id (nadie lo reclamó), venderlo es correcto: la invariante sigue intacta. Lo prohibido es sobrescribir un asiento que ya tiene otro hold_id u otro dueño.',
      },
      commonMistake:
        'Leer y luego escribir: SELECT state…; if (state === \'AVAILABLE\') UPDATE…. Dos compradores leen AVAILABLE a la vez y ambos escriben: doble venta (condición de carrera TOCTOU, la auditoría «2 compradores, 1 asiento»). La comprobación debe ir DENTRO del UPDATE o bajo un FOR UPDATE.',
      whenNotToUse:
        'Aquí el bloqueo pesimista sobra aunque la fila esté muy disputada, porque el que pierde no reintenta: recibe un 409 y elige otro asiento. El UPDATE condicional resuelve la carrera en un solo viaje a la BD (la regla de la lección de SQL, «pesimista para filas muy disputadas», aplica cuando el perdedor sí debe reintentar). Y nunca mantengas un FOR UPDATE abierto mientras llamas a la pasarela: si tarda segundos, todos los que quieren esa fila esperan y el pool de conexiones se agota.',
      infoCard: {
        title: 'Máquina de estados del asiento',
        rows: [
          { label: 'AVAILABLE → HELD', value: 'UPDATE … WHERE state=AVAILABLE', highlight: 'good' },
          { label: 'HELD → SOLD', value: 'Webhook + WHERE hold_id = :h' },
          { label: 'HELD → AVAILABLE', value: 'Vence (expires_at) o cancela' },
          { label: 'Pago sin asiento', value: 'Outbox → reembolso idempotente', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Prueba adversaria', value: '100 holds simultáneos → 1 gana', tone: 'olive' },
        { label: 'Pago tardío', value: 'Reembolso, nunca sobrescribir', tone: 'coral' },
      ],
      diagramNote: 'El webhook tardío no encuentra su hold: el reembolso sale por el Outbox con clave idempotente',
      changedNodeIds: ['db', 'worker'],
      nodes: [
        { id: 'api', label: 'API Reservas', sublabel: '1 TX corta', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'db',
          label: 'seats + outbox',
          sublabel: 'AVAILABLE→HELD→SOLD',
          kind: 'db',
          x: 390,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: '1 GANADOR',
          inspector: {
            role: 'Aplica cada transición solo si el estado actual es el esperado; si no, cero filas.',
            analogy: 'Un torniquete que solo gira si la luz está en verde: el segundo que empuja no pasa, aunque empuje al mismo tiempo.',
            samplePayload: "UPDATE seats SET state='SOLD' WHERE hold_id='h-91' AND state='HELD' → 0 filas",
          },
        },
        { id: 'pay', label: 'Pasarela de pagos', sublabel: 'Webhook minuto 11', kind: 'service', x: 645, y: 120, tone: 'amber', status: 'normal' },
        { id: 'worker', label: 'Worker conciliación', sublabel: 'Reembolso idempotente', kind: 'queue', x: 645, y: 320, tone: 'lavender', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'pay', to: 'api', type: 'event', label: 'Pago tardío' },
        { id: 'e2', from: 'api', to: 'db', type: 'error', label: 'SOLD → 0 filas' },
        { id: 'e3', from: 'db', to: 'worker', type: 'event', label: 'outbox: reembolsar' },
        { id: 'e4', from: 'worker', to: 'pay', type: 'request', label: 'Refund + clave' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e3', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e4', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'res-7',
      shortTitle: 'Fallos y 10×',
      tag: 'RESUMEN',
      title: 'Fallos, trade-offs y evolución a 10×: preferir rechazar antes que vender dos veces',
      paragraphs: [
        'Si cae el primario de PostgreSQL, el failover Multi-AZ promueve la réplica; mientras tanto, POST /holds responde 503 y el mapa sigue saliendo de la caché. Elegimos consistencia sobre disponibilidad (CP): un minuto sin ventas es mejor que dos dueños para un asiento. Si cae el relay, los eventos esperan en outbox_events y salen al volver.',
        'Si la pasarela se vuelve lenta, un circuit breaker deja de crear checkouts nuevos y los holds vencen solos, devolviendo los asientos. Si Redis cae, el mapa se reconstruye desde la BD; para no tumbarla, la sala de espera baja el ritmo de admisión (load shedding). Los bots se frenan con la sala de espera y rate limiting por cuenta.',
        'Evolución a 10× (supuesto: 10 eventos grandes abriendo a la vez): particiona por event_id, porque la invariante nunca cruza eventos y cada evento puede vivir en su propio shard. El límite: un solo evento enorme sigue siendo un shard caliente; ahí ayudan la sala de espera, el mapa cacheado por sección y, en el extremo, repartir el inventario de cada sección en filas o shards distintos.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes proteger una regla de negocio bajo mucha competencia: un solo ganador, apartados que vencen solos y pagos que se comparan con la pasarela. Lo que falta es avisarle a la persona («tu entrada está lista», un código para iniciar sesión, una alerta de fraude) cuando millones de avisos compiten: el urgente no puede esperar detrás del masivo, ni llegar dos veces, ni sonar de madrugada.',
      },
      recapTable: {
        headers: ['Decisión', 'Alternativa descartada', 'Motivo', 'Fuente'],
        rows: [
          ['Sala de espera + rate limit', 'Escalar la API sin límite', 'El pico de apertura no se atiende, se dosifica', 'Ticketmaster (2022): 3,500 millones de solicitudes, 4× su pico previo'],
          ['Mapa en caché (pista)', 'Decidir la venta leyendo de Redis', 'La caché puede ir atrasada; la decisión debe ser atómica', 'Supuestos del paso 2'],
          ['UPDATE condicional (optimista)', 'SELECT y luego UPDATE en código', 'El WHERE se reevalúa sobre la fila nueva: 1 ganador', 'Documentación de PostgreSQL, 13.2.1'],
          ['FOR UPDATE en TX corta', 'TX abierta mientras se cobra', 'Una pasarela lenta agota el pool de conexiones', 'Diseño del caso'],
          ['hold_expires_at en la fila', 'Temporizador en memoria', 'El temporizador muere con el proceso', 'Diseño del caso'],
          ['Webhook idempotente (event id)', 'Asumir entrega única y ordenada', 'Stripe reintenta hasta 3 días y no garantiza orden', 'Documentación de Stripe (2026)'],
          ['Idempotency-Key en POST', 'Reintentos sin clave', '409 en curso · 422 otro cuerpo · 400 sin clave', 'Borrador IETF de Idempotency-Key (lección REST y HTTP)'],
          ['Outbox + conciliación', 'Escritura dual BD + cola', 'Ningún pago queda sin pedido ni reembolso', 'Richardson, microservices.io «Transactional outbox»'],
          ['CP en la venta; shard por event_id a 10×', 'AP aceptando ventas sin la BD', 'Una doble venta cuesta más que un 503 breve', 'Diseño del caso'],
        ],
      },
      hudPills: [
        { label: 'Prioridad', value: 'Corrección > Disponibilidad', tone: 'olive' },
        { label: 'A 10×', value: 'Shard por event_id', tone: 'blue' },
      ],
      diagramNote: 'Con el primario caído la venta pausa (503) y el mapa sigue en caché; los eventos esperan en el Outbox',
      changedNodeIds: ['db'],
      simPreset: { scenarioKind: 'outbox', qps: 1500, replicas: 4, cacheEnabled: true, outboxEnabled: true, nodeFailure: true },
      nodes: [
        { id: 'gw', label: 'Sala de espera', sublabel: 'Baja el ritmo', kind: 'lb', x: 115, y: 220, tone: 'olive', status: 'normal' },
        { id: 'api', label: 'API Reservas', sublabel: '503 mientras falla', kind: 'api', x: 390, y: 220, tone: 'blue', status: 'normal' },
        { id: 'db', label: 'PostgreSQL Multi-AZ', sublabel: 'Failover a réplica', kind: 'db', x: 645, y: 220, tone: 'olive', status: 'highlighted', badge: 'CP' },
      ],
      edges: [
        { id: 'e1', from: 'gw', to: 'api', type: 'request', label: 'Tráfico dosificado' },
        { id: 'e2', from: 'api', to: 'db', type: 'response', label: 'Invariante protegida' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 780, dwellMs: 360, burst: 'ok' },
      ],
    },
  ],
  references: [
    {
      title: 'Taylor Swift | The Eras Tour Onsale Explained',
      publisher: 'Ticketmaster',
      year: 2022,
      url: 'https://business.ticketmaster.com/press-release/taylor-swift-the-eras-tour-onsale-explained/',
      confidence: 'media',
      note: '3,500 millones de solicitudes y 2 millones de entradas en un día.',
    },
    {
      title: '13.2. Transaction Isolation (PostgreSQL 19)',
      publisher: 'PostgreSQL Global Development Group',
      year: 2026,
      url: 'https://www.postgresql.org/docs/19/transaction-iso.html',
      confidence: 'alta',
      note: 'En Read Committed, el UPDATE espera y reevalúa su WHERE.',
    },
    {
      title: 'Receive Stripe events in your webhook endpoint',
      publisher: 'Stripe',
      year: 2026,
      url: 'https://docs.stripe.com/webhooks',
      confidence: 'alta',
      note: 'Reintentos hasta 3 días, duplicados y sin orden garantizado.',
    },
    {
      title: 'Idempotent requests',
      publisher: 'Stripe',
      year: 2026,
      url: 'https://docs.stripe.com/api/idempotent_requests',
      confidence: 'alta',
      note: 'Claves de idempotencia: longitud, vigencia y verbos.',
    },
    {
      title: 'The Idempotency-Key HTTP Header Field (draft-09)',
      publisher: 'IETF HTTPAPI Working Group',
      year: 2026,
      url: 'https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/',
      confidence: 'media',
      note: 'Borrador, no RFC: respuestas 400, 422 y 409.',
    },
  ],
}

export default lesson
