import type { Lesson } from '../types'

/**
 * Módulo 07 · Arquitectura — lección NUEVA: Outbox, CDC e idempotencia.
 * Se ubica justo después de `monolito-microservicios-colas` (orden 10) y antes de la de RAG (orden 20).
 * Fuentes: ver `references` (visibles para el alumno).
 * También consultadas: Red Hat Developer, «Avoiding dual writes in event-driven applications» (2021), y
 * G. Morling, «Can Debezium Lose Events?» (2023). DDIA 2.ª ed., según el índice de O'Reilly: punta a punta en el
 * cap. 13, CDC en el cap. 12 y «Exactly-Once Message Processing Revisited» en el cap. 8.
 */
const lesson: Lesson = {
  id: 'outbox-cdc-idempotencia',
  moduleId: '06-arquitectura',
  levelId: 3,
  orderInModule: 15,
  template: 'v2',
  title: 'Outbox, CDC e Idempotencia: eventos que no se pierden',
  summary:
    'Guardaste el pedido, pero el correo nunca salió: el problema de la escritura dual. Por qué no basta con reordenar ni con 2PC, cómo el Transactional Outbox y el CDC (Debezium) publican cada evento, y por qué el consumidor siempre debe ser idempotente.',
  durationMin: 14,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: ['monolito-microservicios-colas'],
  introducesTerms: ['Escritura dual', '2PC', 'Outbox', 'CDC', 'At-least-once', 'exactly-once'],
  relatedChallengeIds: ['reto-transactional-outbox', 'audit-dual-write'],
  youWillLearn: [
    'Por qué guardar en la BD y luego publicar en la cola puede perder eventos (escritura dual)',
    'Por qué reordenar las escrituras, un try/catch o una transacción distribuida (2PC) no lo resuelven',
    'Cómo funciona el Transactional Outbox y cómo publicar con un relay por sondeo o con CDC (Debezium)',
    'Qué significa entrega al-menos-una-vez y cómo construir consumidores idempotentes',
    'Por qué «exactly-once» de punta a punta es un mito y qué fórmula sí funciona',
  ],
  defaultSim: {
    scenarioKind: 'outbox',
    qps: 700,
    replicas: 3,
    cacheEnabled: true,
    cacheTtlSec: 60,
    nodeFailure: true,
    protocol: 'REST',
    outboxEnabled: false,
  },
  mission: {
    title: 'Mini-misión: Cero eventos perdidos aunque el proceso muera',
    goalText:
      'El servicio de pedidos muere justo después del COMMIT. Mantén la caída activa y logra 0% de eventos perdidos y 0% de errores.',
    hint: 'Apagar la caída no vale: en producción los procesos mueren. Guarda el evento en la misma transacción del pedido (Transactional Outbox).',
    initialSim: {
      scenarioKind: 'outbox',
      qps: 700,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: true,
      protocol: 'REST',
      outboxEnabled: false,
    },
    levers: ['outboxEnabled'],
    solutionHintPatch: { outboxEnabled: true },
    evaluate: (p, res) => ({
      passed: p.nodeFailure && Boolean(p.outboxEnabled) && res.consistencyRiskPct === 0 && res.errorRatePct === 0,
      progressText: `Caída: ${p.nodeFailure ? 'activa' : 'apagada (debe seguir activa)'} · Outbox: ${p.outboxEnabled ? 'ON' : 'OFF'} · Eventos perdidos: ${res.consistencyRiskPct}% · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'obx-1',
      shortTitle: 'Escritura dual',
      tag: 'PROBLEMA',
      title: 'El pedido se guardó, pero el evento se perdió',
      paragraphs: [
        'Ya sabes sacar el trabajo lento de la petición con una cola. Pero mira el servicio de pedidos de la tienda. Hace dos cosas: guarda el pedido en PostgreSQL (COMMIT) y luego publica «pedido_creado» en la cola para que un worker envíe el correo y el almacén prepare el paquete. Son dos sistemas distintos y dos escrituras separadas: eso se llama escritura dual (o doble escritura).',
        'Ahora el proceso muere justo después del COMMIT y antes de publicar: el sistema operativo lo mata por falta de memoria, un despliegue lo reinicia o se corta la luz. El pedido existe y el cliente pagó, pero el evento nunca salió. Nadie envía el correo ni el paquete, y ningún log muestra un error.',
        '¿Y si publicas primero y guardas después? Cambias un problema por otro: si la transacción falla tras publicar, el almacén prepara el envío de un pedido que no existe. Con dos escrituras independientes siempre hay un instante en que una ya ocurrió y la otra todavía no.',
      ],
      why: 'Martin Kleppmann lo resumió en 2015 («why dual writes are a bad idea»): cuando la aplicación escribe por su cuenta en dos sistemas, un fallo parcial deja los datos inconsistentes para siempre. Y como no hubo ningún error visible, casi nadie lo nota a tiempo.',
      hudPills: [
        { label: 'Pedido', value: 'Guardado ✓', tone: 'olive' },
        { label: 'Evento', value: 'Perdido ✗', tone: 'coral' },
      ],
      diagramNote: 'Abre el Simulador What-If: con la caída activa y sin Outbox, una parte de los eventos se pierde',
      changedNodeIds: ['api'],
      simPreset: { scenarioKind: 'outbox', nodeFailure: true, outboxEnabled: false },
      nodes: [
        {
          id: 'api',
          label: 'API Pedidos',
          sublabel: 'Muere tras COMMIT',
          kind: 'api',
          x: 95,
          y: 215,
          tone: 'coral',
          status: 'hot',
          inspector: {
            role: 'Escribe en dos sistemas por separado: primero la BD, después la cola.',
            analogy: 'Anotar la venta en el cuaderno y prometer que «luego» avisas al repartidor… y desmayarte en medio.',
            samplePayload: 'COMMIT ✓ → caída → publish("pedido_creado") nunca ocurre',
          },
        },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Pedido guardado', kind: 'db', x: 355, y: 95, tone: 'olive', status: 'normal', badge: 'COMMIT ✓' },
        { id: 'queue', label: 'Cola Envíos', sublabel: 'Nunca recibe nada', kind: 'queue', x: 635, y: 215, tone: 'coral', status: 'hot', badge: 'EVENTO PERDIDO' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'COMMIT pedido' },
        { id: 'e2', from: 'api', to: 'queue', type: 'error', label: 'Muere antes de publicar', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e2', durationMs: 750, dwellMs: 320, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'obx-2',
      shortTitle: 'Lo que no basta',
      tag: 'PROBLEMA',
      title: 'Por qué no bastan el try/catch, reordenar ni una transacción distribuida (2PC)',
      paragraphs: [
        'Un try/catch no ayuda: protege de una excepción, no de un proceso que muere. Reintentar la publicación tampoco, porque el plan de reintento vivía en la memoria del proceso caído. Y reordenar las escrituras, como viste, solo cambia qué se pierde.',
        'La respuesta de libro sería una transacción distribuida con 2PC (two-phase commit, commit en dos fases): un coordinador pregunta a la BD y al broker «¿puedes confirmar?» y, solo si ambos responden que sí, les ordena confirmar. Así ocurren las dos escrituras o ninguna.',
        'En la práctica casi no se usa para esto. La BD o el broker pueden no soportarlo, y mientras el coordinador decide, ambos quedan bloqueados esperando; si el coordinador cae, esperan más. Chris Richardson (microservices.io) lo descarta como opción viable entre la base de datos y el broker.',
      ],
      why: 'Jim Gray describió el commit en dos fases en 1978 («Notes on Data Base Operating Systems») para que varias bases de datos confirmaran juntas. Su punto débil se vio pronto: si el coordinador cae después del PREPARE, los participantes no pueden decidir solos y esperan con sus datos bloqueados. Dale Skeen lo formalizó en 1981 («Nonblocking Commit Protocols», SIGMOD) al clasificarlo como un protocolo bloqueante.',
      commonMistake:
        'Creer que un `await` o un try/catch hacen atómicas dos escrituras en sistemas distintos. Solo una transacción dentro de UNA base de datos es atómica; todo lo que cruza la red puede quedar a medias.',
      hudPills: [
        { label: 'try/catch', value: 'No sobrevive a la caída', tone: 'coral' },
        { label: '2PC', value: 'Bloquea y acopla', tone: 'amber' },
      ],
      diagramNote: 'Un coordinador 2PC necesita que la BD y el broker sepan participar, y los bloquea mientras decide',
      changedNodeIds: ['coord'],
      nodes: [
        { id: 'api', label: 'API Pedidos', sublabel: 'Quiere 2 escrituras', kind: 'api', x: 130, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'coord',
          label: 'Coordinador 2PC',
          sublabel: 'Prepara y confirma',
          kind: 'service',
          x: 390,
          y: 220,
          tone: 'amber',
          status: 'highlighted',
          inspector: {
            role: 'Pide a cada participante que se prepare y solo después ordena confirmar a todos.',
            analogy: 'Un juez de boda que no declara casado a nadie hasta que ambos dicen «sí»; mientras tanto, nadie se mueve.',
          },
        },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Bloqueada esperando', kind: 'db', x: 645, y: 120, tone: 'lavender', status: 'normal' },
        { id: 'broker', label: 'Broker', sublabel: '¿Soporta 2PC?', kind: 'queue', x: 645, y: 320, tone: 'coral', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'coord', type: 'request', label: 'Inicia TX global' },
        { id: 'e2', from: 'coord', to: 'db', type: 'request', label: 'PREPARE' },
        { id: 'e3', from: 'coord', to: 'broker', type: 'error', label: 'PREPARE no soportado', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'fail', parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'obx-3',
      shortTitle: 'Transactional Outbox',
      tag: 'SOLUCIÓN',
      title: 'Transactional Outbox: el evento viaja dentro de la misma transacción',
      paragraphs: [
        'La idea: no escribas en dos sistemas, escribe todo en UNO. Además de la tabla pedidos, creas una tabla outbox_events (la «bandeja de salida»). En la MISMA transacción insertas el pedido y una fila con el evento: un id único, el tipo «pedido_creado», el id del pedido y el contenido en JSON.',
        'Como es una sola transacción ACID, la atomicidad hace el trabajo: se guardan las dos filas o ninguna. Si el proceso muere después del COMMIT, el evento ya está a salvo en la base de datos, esperando. Este patrón se llama Transactional Outbox (Chris Richardson, microservices.io).',
        'Un proceso aparte, el relay (publicador), lee las filas pendientes de outbox_events y las publica en la cola. Si el relay cae, al volver sigue donde se quedó. Resultado: el evento se publica si y solo si la transacción del pedido se confirmó.',
      ],
      callout: {
        kind: 'idea',
        title: 'En SQL',
        text: 'BEGIN; INSERT INTO pedidos (...) VALUES (...); INSERT INTO outbox_events (id, tipo, pedido_id, payload) VALUES (...); COMMIT; — y nada de publicar a la cola desde aquí.',
      },
      whatChanged: [
        { type: '+', text: 'Pedido y evento en la MISMA transacción local' },
        { type: '+', text: 'Relay aparte que publica las filas pendientes' },
        { type: '-', text: 'Publicar en la cola desde el código que guarda el pedido' },
      ],
      why: 'Los equipos que separaban servicios necesitaban publicar eventos de dominio sin 2PC. Guardar el mensaje en la propia base de datos reutiliza la única garantía atómica que ya tenían: la transacción local.',
      hudPills: [
        { label: 'Transacción', value: 'Pedido + evento juntos', tone: 'olive' },
        { label: 'Si muere el proceso', value: 'El evento espera en la BD', tone: 'blue' },
      ],
      diagramNote: 'La API solo habla con PostgreSQL; el relay publica después lo que quedó en outbox_events',
      changedNodeIds: ['db', 'relay'],
      simPreset: { scenarioKind: 'outbox', nodeFailure: true, outboxEnabled: true },
      nodes: [
        { id: 'api', label: 'API Pedidos', sublabel: 'Solo escribe en la BD', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'db',
          label: 'PostgreSQL',
          sublabel: 'pedidos + outbox_events',
          kind: 'db',
          x: 390,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: '1 TX ATÓMICA',
          inspector: {
            role: 'Guarda el pedido y la fila del evento en la misma transacción: ambos o ninguno.',
            analogy: 'Escribir la venta y la nota «avisar al repartidor» en la misma hoja del cuaderno.',
            samplePayload: "outbox_events: (id=evt-42, tipo='pedido_creado', pedido_id=42, payload={...})",
          },
        },
        { id: 'relay', label: 'Relay', sublabel: 'Lee pendientes', kind: 'service', x: 645, y: 120, tone: 'blue', status: 'highlighted' },
        { id: 'queue', label: 'Cola Envíos', sublabel: 'Recibe el evento', kind: 'queue', x: 645, y: 320, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'TX: pedido + evento' },
        { id: 'e2', from: 'db', to: 'relay', type: 'event', label: 'Filas pendientes' },
        { id: 'e3', from: 'relay', to: 'queue', type: 'event', label: 'Publica' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e2', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'obx-4',
      shortTitle: 'Sondeo o CDC',
      tag: 'TÉCNICA',
      title: 'El relay: consultar la tabla (sondeo) o leer el log de la BD (CDC)',
      paragraphs: [
        'Opción 1, sondeo (polling publisher): el relay consulta cada cierto tiempo «SELECT … FROM outbox_events WHERE publicado = false ORDER BY id», publica esas filas y las marca como publicadas. Funciona con cualquier base de datos SQL y es fácil de entender.',
        'Su costo: consultas constantes aunque no haya eventos, una demora de hasta un intervalo de sondeo y, si corres varios relays a la vez, cuidar que no publiquen lo mismo ni desordenen los eventos. microservices.io advierte que mantener el orden es lo delicado.',
        'Opción 2, CDC (change data capture): en vez de consultar la tabla, el relay lee el registro de transacciones de la base de datos, donde ya queda cada cambio confirmado (el WAL en PostgreSQL, el binlog en MySQL). Ve cada INSERT en outbox_events poco después del COMMIT, sin consultas extra.',
        'Debezium es una plataforma de código abierto para CDC que corre sobre Kafka Connect. Su «outbox event router» convierte cada fila en un mensaje de Kafka y usa el id del pedido como clave: así todos los eventos de un mismo pedido caen en la misma partición y se leen en orden.',
      ],
      why: 'Leer el registro de transacciones no se inventó para el Outbox: las bases de datos ya lo usaban para alimentar a sus réplicas. LinkedIn aprovechó esa idea con Databus, que liberó como código abierto en 2013, para llevar cada cambio confirmado en Oracle a los índices de búsqueda y las cachés que dependían de esos datos, de forma consistente y con poca demora.',
      callout: {
        kind: 'idea',
        title: 'Truco con CDC',
        text: 'Puedes insertar la fila del evento y borrarla en la misma transacción: el INSERT igual queda en el registro de transacciones, Debezium lo publica e ignora el borrado, y la tabla nunca crece (Red Hat Developer, 2021).',
      },
      infoCard: {
        title: 'Sondeo vs. CDC',
        rows: [
          { label: 'Requisitos', value: 'Sondeo: cualquier SQL · CDC: acceso al log', highlight: 'good' },
          { label: 'Carga en la BD', value: 'Sondeo: consultas periódicas · CDC: casi nula', highlight: 'warn' },
          { label: 'Operación', value: 'CDC: Kafka Connect + Debezium', highlight: 'warn' },
        ],
      },
      whenNotToUse:
        'CDC exige permisos de replicación en la base de datos y operar Kafka Connect y Debezium. Si publicas pocos eventos, un relay por sondeo basta; cambia a CDC cuando las consultas de sondeo o su demora empiecen a doler.',
      hudPills: [
        { label: 'Sondeo', value: 'Simple, consulta la tabla', tone: 'amber' },
        { label: 'CDC', value: 'Lee el log de la BD', tone: 'olive' },
      ],
      diagramNote: 'Dos formas de sacar el evento de la BD: consultar la tabla o leer el registro de transacciones',
      changedNodeIds: ['cdc'],
      nodes: [
        { id: 'db', label: 'PostgreSQL', sublabel: 'outbox_events + WAL', kind: 'db', x: 130, y: 220, tone: 'olive', status: 'normal', badge: 'WAL' },
        { id: 'poll', label: 'Relay por sondeo', sublabel: 'SELECT pendientes', kind: 'service', x: 400, y: 110, tone: 'amber', status: 'normal' },
        {
          id: 'cdc',
          label: 'Debezium (CDC)',
          sublabel: 'Lee el log',
          kind: 'service',
          x: 400,
          y: 330,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Lee los cambios confirmados del registro de transacciones y los publica como eventos.',
            analogy: 'En vez de preguntar cada minuto «¿hay ventas nuevas?», lees el libro de caja a medida que se escribe.',
            samplePayload: 'INSERT outbox_events → tema outbox.event.pedido · clave = 42',
          },
        },
        { id: 'queue', label: 'Kafka', sublabel: 'Tema de pedidos', kind: 'queue', x: 660, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'db', to: 'poll', type: 'request', label: 'Consulta periódica' },
        { id: 'e2', from: 'db', to: 'cdc', type: 'event', label: 'Lee el WAL' },
        { id: 'e3', from: 'poll', to: 'queue', type: 'event', label: 'Publica' },
        { id: 'e4', from: 'cdc', to: 'queue', type: 'event', label: 'Publica en orden' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e4', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'obx-5',
      shortTitle: 'Consumidor idempotente',
      tag: 'TÉCNICA',
      title: 'Al-menos-una-vez: el consumidor tiene que ser idempotente',
      paragraphs: [
        'El Outbox garantiza que el evento no se pierde, no que llegue una sola vez. Si el relay publica y muere antes de marcar la fila como publicada, al volver la publica otra vez. Con CDC pasa lo mismo: Debezium declara entrega at-least-once, con posibles duplicados tras un apagado brusco (Gunnar Morling, 2023).',
        'Esa garantía se llama al-menos-una-vez: nada se pierde, pero algo puede repetirse. La cola ya reentregaba los mensajes no confirmados, así que los duplicados son normales. La solución no es perseguirlos en el camino, sino que el consumidor sea idempotente: procesar dos veces el mismo evento deja el mismo resultado que una.',
        'Receta 1, tabla de mensajes procesados: en la misma transacción que aplica el efecto, el consumidor inserta el id del evento en processed_messages, con ese id como clave primaria. Si el evento ya había llegado, el INSERT choca con la clave, la transacción se deshace y el consumidor solo confirma (ack) y sigue.',
        'Receta 2, clave de idempotencia: cuando el efecto ocurre fuera de tu BD (cobrar con una pasarela de pagos, enviar un correo), mandas al proveedor un identificador estable derivado del evento y él descarta la repetición. Stripe, por ejemplo, acepta una cabecera Idempotency-Key con ese fin.',
      ],
      why: 'En pagos, un duplicado es un cobro doble, y los reintentos tras un timeout son inevitables. Stripe explicó su solución en 2017 (Brandur Leach, «Designing robust and predictable APIs with idempotency»): el cliente envía una clave única con cada operación y el servidor recuerda el resultado de la primera para devolverlo ante cualquier repetición. La tabla processed_messages aplica la misma idea dentro de tu consumidor.',
      commonMistake:
        'Comprobar con un SELECT «¿ya procesé este id?» y aplicar el efecto en otra transacción. Dos workers con el mismo evento duplicado pasan el SELECT a la vez y ambos cobran. Deja que la restricción de unicidad de la BD decida, dentro de la misma transacción.',
      hudPills: [
        { label: 'Entrega', value: 'Al-menos-una-vez', tone: 'amber' },
        { label: 'Efecto', value: 'Una sola vez (idempotente)', tone: 'olive' },
      ],
      diagramNote: 'El evento repetido choca con la clave primaria de processed_messages y se descarta sin repetir el correo',
      changedNodeIds: ['processed'],
      nodes: [
        { id: 'queue', label: 'Cola Envíos', sublabel: 'Reentrega', kind: 'queue', x: 120, y: 220, tone: 'lavender', status: 'normal', badge: 'evt-42 ×2' },
        { id: 'worker', label: 'Worker Correo', sublabel: 'Idempotente', kind: 'service', x: 390, y: 220, tone: 'blue', status: 'highlighted' },
        {
          id: 'processed',
          label: 'processed_messages',
          sublabel: 'PK = id del evento',
          kind: 'db',
          x: 650,
          y: 110,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Recuerda qué eventos ya se aplicaron; la clave primaria rechaza el segundo intento.',
            analogy: 'La lista de invitados que ya entraron: si alguien vuelve con la misma entrada, no le dan otra bebida de bienvenida.',
            samplePayload: 'INSERT INTO processed_messages (id) VALUES (\'evt-42\') → duplicate key',
          },
        },
        { id: 'mail', label: 'Proveedor Correo', sublabel: 'Recibe 1 envío', kind: 'service', x: 650, y: 330, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'queue', to: 'worker', type: 'event', label: 'evt-42 (repetido)' },
        { id: 'e2', from: 'worker', to: 'processed', type: 'request', label: 'INSERT id' },
        { id: 'e3', from: 'processed', to: 'worker', type: 'error', label: 'Ya existe → ack' },
        { id: 'e4', from: 'worker', to: 'mail', type: 'event', label: 'Solo si es nuevo', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 600, dwellMs: 300, burst: 'fail' },
        { edgeId: 'e4', durationMs: 650, dwellMs: 200 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'obx-6',
      shortTitle: 'El mito exactly-once',
      tag: 'CLAVE',
      title: '«Exactly-once» de punta a punta es un mito: qué fórmula sí funciona',
      paragraphs: [
        'Verás productos que prometen entrega exactly-once («exactamente una vez»). Léelo con cuidado: Kafka ofrece exactly-once para leer, procesar y escribir de vuelta DENTRO de Kafka. Confluent (2017) aclara que, si tu proceso llama a un sistema externo, ese efecto secundario no queda cubierto.',
        'La red no puede distinguir «el mensaje se perdió» de «llegó, pero se perdió la confirmación». Ante la duda, quien envía reintenta y quien recibe ve un duplicado. Ningún broker puede impedirlo por ti cuando el efecto es un correo, un cobro o una llamada HTTP.',
        'La fórmula que sí funciona: al-menos-una-vez + consumidor idempotente = efecto exactamente una vez. Kleppmann lo explica con el argumento de punta a punta (DDIA 1.ª ed., cap. 12; cap. 13 en la 2.ª ed., 2026): genera un id único por operación en el origen y haz que viaje por todas las capas hasta la base de datos que aplica el efecto.',
      ],
      why: 'El argumento viene de Saltzer, Reed y Clark («End-to-End Arguments in System Design», ACM TOCS, 1984). Con el ejemplo de copiar un archivo entre dos máquinas mostraron que, aunque cada capa de la red verifique y reintente, solo una comprobación en los extremos garantiza el resultado. Por eso «exactamente una vez» no lo puede prometer el transporte: lo completa la aplicación con su id de operación.',
      callout: {
        kind: 'idea',
        title: 'Puente a lo que sigue',
        text: 'En la próxima lección, cuando un proceso cruce varios servicios, cada paso publicará su evento con este mismo Outbox. Y en los casos de Reservas, Chat y News Feed verás «BD + Outbox» como pieza estándar. Ya sabes qué hay dentro: una transacción local, un relay por sondeo o CDC, y consumidores idempotentes.',
      },
      whenNotToUse:
        'El Outbox sobra si el evento es descartable (una métrica de analítica que tolera perder algunos datos) o si el efecto cabe en la misma transacción del monolito. Y agrega trabajo: hay que limpiar o archivar outbox_events para que no crezca sin límite.',
      hudPills: [
        { label: 'Promesa', value: 'exactly-once (dentro de Kafka)', tone: 'amber' },
        { label: 'Realidad', value: 'Al-menos-una-vez + idempotencia', tone: 'olive' },
      ],
      diagramNote: 'El cliente reintenta con la misma clave: la pasarela devuelve el mismo cobro en vez de crear otro',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Cliente', sublabel: 'Reintenta tras timeout', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Pagos', sublabel: 'Propaga la clave', kind: 'api', x: 385, y: 220, tone: 'blue', status: 'highlighted', badge: 'op-7f3a' },
        { id: 'pay', label: 'Pasarela de pagos', sublabel: 'Recuerda la clave', kind: 'service', x: 650, y: 220, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'POST + Idempotency-Key' },
        { id: 'e2', from: 'api', to: 'pay', type: 'request', label: 'Cobro, misma clave' },
        { id: 'e3', from: 'pay', to: 'api', type: 'response', label: 'Mismo cobro, no otro' },
        { id: 'e4', from: 'api', to: 'client', type: 'response', label: '200 (idéntico)' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e4', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'obx-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: una transacción local, un relay y consumidores idempotentes',
      paragraphs: [
        'Nunca confíes en dos escrituras separadas. Guarda el evento junto al cambio de negocio, publícalo con un relay (sondeo o CDC) y asume que llegará repetido: el consumidor idempotente es quien garantiza el efecto único.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes publicar un evento sin perderlo y aplicar su efecto una sola vez. Lo que falta: un pedido que cruza pagos, inventario y envíos, cada uno con su propia base de datos. Si el tercer paso falla, ¿cómo deshaces los dos primeros, que ya se guardaron en otros servicios?',
      },
      recapTable: {
        headers: ['Pieza', 'Qué garantiza', 'Qué NO garantiza', 'Fuente'],
        rows: [
          ['Escritura dual (BD + cola)', 'Nada ante caídas: una puede ocurrir sin la otra', 'Consistencia', 'Kleppmann, «Why dual writes are a bad idea» (2015)'],
          ['2PC', 'Ambas escrituras o ninguna', 'Disponibilidad; la BD o el broker pueden no soportarlo', 'Richardson, microservices.io «Transactional outbox»; Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 8'],
          ['Transactional Outbox', 'Evento publicado si y solo si hubo COMMIT', 'Entrega única: puede duplicar', 'Richardson, microservices.io «Transactional outbox»'],
          ['Relay por sondeo', 'Funciona con cualquier BD SQL', 'Orden sencillo con varios relays; carga cero', 'Richardson, microservices.io «Polling publisher»'],
          ['CDC (Debezium)', 'Lee el log de la BD sin consultar la tabla; orden por clave', 'Ausencia de duplicados (at-least-once)', 'Documentación de Debezium; Morling (2023); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 12'],
          ['Consumidor idempotente', 'Efecto exactamente una vez', 'Nada si el chequeo va en otra transacción', 'Kleppmann, DDIA 1.ª ed. (2017) cap. 12; 2.ª ed. (2026) cap. 13 (punta a punta)'],
          ['exactly-once de Kafka', 'Una vez dentro de Kafka (leer-procesar-escribir)', 'Efectos en sistemas externos', 'Confluent (2017); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 8'],
        ],
      },
      hudPills: [{ label: 'Fórmula', value: 'Outbox + idempotencia', tone: 'olive' }],
      nodes: [
        { id: 'api', label: 'API Pedidos', sublabel: '1 TX local', kind: 'api', x: 110, y: 220, tone: 'blue', status: 'normal' },
        { id: 'db', label: 'BD + Outbox', sublabel: 'Fuente de verdad', kind: 'db', x: 330, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'relay', label: 'Relay / CDC', sublabel: 'Al-menos-una-vez', kind: 'service', x: 540, y: 120, tone: 'blue', status: 'normal' },
        { id: 'worker', label: 'Consumidor', sublabel: 'Idempotente', kind: 'service', x: 660, y: 310, tone: 'olive', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'Pedido + evento' },
        { id: 'e2', from: 'db', to: 'relay', type: 'event', label: 'Pendientes' },
        { id: 'e3', from: 'relay', to: 'worker', type: 'event', label: 'Evento (quizá ×2)' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e2', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
  ],
  references: [
    {
      title: 'Pattern: Transactional outbox',
      publisher: 'Chris Richardson, microservices.io',
      year: 2026,
      url: 'https://microservices.io/patterns/data/transactional-outbox.html',
      confidence: 'media',
      note: 'Patrón Outbox y relay por sondeo o por log.',
    },
    {
      title: 'Outbox Event Router',
      publisher: 'Debezium',
      year: 2026,
      url: 'https://debezium.io/documentation/reference/stable/transformations/outbox-event-router.html',
      confidence: 'alta',
      note: 'Columnas de la tabla outbox y clave de partición.',
    },
    {
      title: 'Using logs to build a solid data infrastructure (or: why dual writes are a bad idea)',
      publisher: 'Martin Kleppmann',
      year: 2015,
      url: 'https://martin.kleppmann.com/2015/05/27/logs-for-data-infrastructure.html',
      confidence: 'media',
      note: 'Por qué la doble escritura falla.',
    },
    {
      title: 'Exactly-Once Semantics Are Possible: Here’s How Kafka Does It',
      publisher: 'Confluent',
      year: 2017,
      url: 'https://www.confluent.io/blog/exactly-once-semantics-are-possible-heres-how-apache-kafka-does-it/',
      confidence: 'media',
      note: 'Exactly-once solo dentro de Kafka.',
    },
    {
      title: 'Designing Data-Intensive Applications, 2nd Edition',
      publisher: "O'Reilly Media",
      year: 2026,
      url: 'https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/',
      confidence: 'media',
      note: 'CDC y argumento de punta a punta.',
    },
  ],
}

export default lesson
