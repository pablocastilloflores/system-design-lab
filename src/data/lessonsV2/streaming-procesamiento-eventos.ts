import type { Lesson } from '../types'

/**
 * Módulo 07 · Arquitectura — lección NUEVA: streaming y procesamiento de eventos (de la cola al log, ventanas y OLAP).
 * Se ubica después de `sagas-transacciones-distribuidas` (orden 17) y antes de `ai-system-design-rag-finops` (orden 20).
 * Construye sobre `monolito-microservicios-colas` (cola vs. Pub/Sub vs. log) y `outbox-cdc-idempotencia` (at-least-once,
 * consumidor idempotente, exactly-once solo dentro de Kafka) sin repetirlas.
 * Fuentes: ver `references` (visibles para el alumno).
 * También consultadas: anuncios de Kafka 4.0.0 (18/03/2025) y 4.2.0 (17/02/2026, share groups listos para producción),
 * javadoc de KafkaConsumer y KafkaShareConsumer, KIP-98, KIP-679, KIP-1274 (aceptado: KIP-848 por defecto en 5.0),
 * docs de Apache Druid y Apache Pinot, y DDIA 2.ª ed., cap. 12.
 * Citas de «Design» y del javadoc de KafkaConsumer verificadas en la documentación de Kafka 4.4 (anuncio del 22/10/2026).
 * Paso de event sourcing (str-es): Fowler, «Event Sourcing» (12/12/2005: Complete Rebuild, snapshots, gateways apagados al
 * reproducir); DDIA 2.ª ed., cap. 3, sección «Event Sourcing and CQRS»; «Design» de Kafka 4.4, sección Log Compaction (lista
 * event sourcing como caso de uso y conserva al menos el último valor por clave). RGPD: art. 17, derecho de supresión.
 * Supuestos didácticos: la tienda en línea, los horarios del ejemplo, el tema con 4 particiones y los 1,500 eventos/s de la
 * mini-misión son ilustrativos. El simulador modela los «consumidores» con el control de réplicas.
 */
const lesson: Lesson = {
  id: 'streaming-procesamiento-eventos',
  moduleId: '06-arquitectura',
  levelId: 3,
  orderInModule: 18,
  template: 'v2',
  title: 'Streaming y procesamiento de eventos: del log a los paneles en tiempo real',
  summary:
    'Por qué un log particionado y reproducible como Kafka no es una cola de trabajos: particiones, orden por clave, offsets, grupos de consumidores y rebalanceo. Cómo agregar un flujo infinito con tiempo de evento, ventanas y watermarks, qué garantiza de verdad el exactly-once de Kafka, por qué los paneles analíticos viven en una base OLAP columnar y cuándo vale la pena usar el log como fuente de verdad (event sourcing).',
  durationMin: 21,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: ['monolito-microservicios-colas', 'outbox-cdc-idempotencia'],
  introducesTerms: [
    'Procesamiento de flujos',
    'Offset',
    'Grupo de consumidores',
    'Rebalanceo',
    'Tiempo de evento',
    'Ventana temporal',
    'Watermark',
    'OLAP',
    'Almacenamiento columnar',
    'Event Sourcing',
    'Proyección',
    'Snapshot',
  ],
  relatedChallengeIds: ['reto-dlq-cola', 'reto-hot-shard', 'audit-kafka-poll-lento'],
  youWillLearn: [
    'Por qué un log particionado y reproducible (Kafka) no es lo mismo que una cola de trabajos',
    'Cómo funcionan las particiones, el orden por clave, los offsets, los grupos de consumidores y el rebalanceo (KIP-848)',
    'Por qué los agregados de negocio usan tiempo de evento, y cómo ventanas y watermarks manejan los eventos tardíos',
    'Qué garantiza el exactly-once de Kafka (productor idempotente, transacciones, read_committed) y qué no',
    'Por qué los paneles analíticos se consultan en un motor OLAP columnar y no en la BD transaccional',
    'Qué es event sourcing, cómo se apoya en proyecciones y snapshots, y cuándo NO conviene usarlo',
  ],
  defaultSim: {
    scenarioKind: 'dlq',
    qps: 1500,
    replicas: 4,
    cacheEnabled: true,
    cacheTtlSec: 90,
    nodeFailure: false,
    protocol: 'REST',
    dlqEnabled: false,
  },
  mission: {
    title: 'Mini-misión: Destraba la partición atascada',
    goalText:
      'El tema «pedidos» tiene 4 particiones y un evento con esquema viejo falla siempre: su consumidor lo reintenta sin fin y no avanza el offset. Con 1,500 eventos/s y como máximo 4 consumidores, logra 0% de errores y p95 menor a 100 ms.',
    hint: 'Más consumidores no sirven: con 4 particiones, el quinto se queda sin trabajo. Activa la DLQ: tras N intentos el evento se aparta a otro tema y el consumidor avanza su offset.',
    initialSim: {
      scenarioKind: 'dlq',
      qps: 1500,
      replicas: 4,
      cacheEnabled: true,
      cacheTtlSec: 90,
      nodeFailure: false,
      protocol: 'REST',
      dlqEnabled: false,
    },
    levers: ['dlqEnabled'],
    solutionHintPatch: { dlqEnabled: true },
    evaluate: (p, res) => ({
      passed:
        p.qps >= 1500 && p.replicas <= 4 && Boolean(p.dlqEnabled) && res.errorRatePct === 0 && res.p95LatencyMs < 100,
      progressText: `Eventos/s: ${p.qps} (mín. 1,500) · Consumidores: ${p.replicas} (máx. 4 = particiones) · DLQ: ${p.dlqEnabled ? 'activa' : 'apagada'} · Errores: ${res.errorRatePct}% · p95: ${res.p95LatencyMs} ms`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'str-1',
      shortTitle: 'De la cola al log',
      tag: 'PROBLEMA',
      title: 'Tres equipos quieren el mismo flujo de pedidos, y la cola no alcanza',
      paragraphs: [
        'Ya coordinas cada pedido entre servicios con eventos. Tu tienda en línea publica «pedido_creado» en una cola y un worker envía el correo. Ahora llegan tres solicitudes internas: el equipo de fraude quiere revisar cada pedido en segundos, el de negocio quiere un panel de ventas por minuto y por ciudad, y el de datos quiere recalcular todo el último mes porque encontró un bug.',
        'Una cola de trabajos no sirve para eso: cuando el worker confirma un mensaje, la cola lo borra. Un consumidor nuevo no puede leer lo que ya pasó y nadie puede «rebobinar» para reprocesar. Y consultar la BD de pedidos cada 5 segundos para armar el panel compite con los checkouts por la misma CPU.',
        'La alternativa es tratar los eventos como un flujo sin fin que se procesa a medida que llega: eso es el procesamiento de flujos (stream processing). Su base es un log como Kafka, que conserva los eventos en orden durante su periodo de retención y deja que cada lector avance a su ritmo, o vuelva atrás.',
      ],
      why: 'Akidau et al. (Google, «The Dataflow Model», VLDB 2015) parten de que los datos de negocio son no acotados (nunca «terminan») y llegan desordenados. Su consejo: no dependas de tener algún día «todos» los datos; procésalos mientras llegan y decide explícitamente cuánto esperar.',
      whenNotToUse:
        'Si la tarea es «enviar este correo» o «generar este PDF», una cola simple con workers basta. Si el reporte se mira una vez al día, un cron que corre un proceso por lotes nocturno sobre una réplica de lectura es más barato y fácil de operar que un clúster de Kafka más un motor de flujos.',
      hudPills: [
        { label: 'Cola', value: 'Borra al confirmar', tone: 'amber' },
        { label: 'Log', value: 'Conserva y se relee', tone: 'olive' },
      ],
      diagramNote: 'Un solo log de pedidos: fraude y el panel leen el mismo flujo, cada uno a su ritmo',
      changedNodeIds: ['log'],
      nodes: [
        { id: 'api', label: 'API Pedidos', sublabel: 'Publica 1 vez', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'log',
          label: 'Log de pedidos',
          sublabel: 'Kafka · retención 30 d',
          kind: 'queue',
          x: 390,
          y: 220,
          tone: 'lavender',
          status: 'highlighted',
          inspector: {
            role: 'Guarda cada evento en orden durante su retención; leerlo no lo borra.',
            analogy: 'Un libro de actas: nadie arranca las hojas al leerlas y cada lector usa su propio marcador.',
            samplePayload: 'pedidos · partición 2 · offset 1042 · {"pedido_id": 42, "ciudad": "Lima"}',
          },
        },
        { id: 'fraud', label: 'Fraude', sublabel: 'Revisa en segundos', kind: 'service', x: 645, y: 120, tone: 'coral', status: 'normal' },
        { id: 'panel', label: 'Panel de ventas', sublabel: 'Ventas por minuto', kind: 'service', x: 645, y: 320, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'log', type: 'event', label: 'pedido_creado' },
        { id: 'e2', from: 'log', to: 'fraud', type: 'event', label: 'Lee todo' },
        { id: 'e3', from: 'log', to: 'panel', type: 'event', label: 'Lee todo' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'str-2',
      shortTitle: 'Particiones y offsets',
      tag: 'TÉCNICA',
      title: 'El log por dentro: particiones, orden por clave y offsets',
      paragraphs: [
        'Un tema de Kafka se divide en particiones. Cada partición es una secuencia ordenada a la que solo se agregan registros al final, y cada registro recibe un número correlativo dentro de su partición. Offset es el nombre de ese número: «pedidos, partición 2, offset 1042» señala un evento exacto.',
        'El productor elige la partición con la clave del mensaje: los eventos con la misma clave (por ejemplo, pedido_id) caen siempre en la misma partición y se leen en el orden en que se escribieron. Kafka no promete orden global entre particiones, solo dentro de cada una: si necesitas orden, elige bien la clave de partición.',
        'Leer no borra nada. La documentación de Kafka lo resume así: la posición de un consumidor en cada partición es un solo número entero, el próximo offset a leer. Llevarla es barato y, sobre todo, se puede mover hacia atrás: corriges el bug y reprocesas desde los offsets de hace 30 días, si la retención del tema los cubre.',
        'El precio de la clave: si una sola clave concentra el tráfico (un producto en oferta relámpago, una ciudad enorme), su partición se convierte en un shard caliente y sumar particiones no la alivia, porque esa clave sigue cayendo en el mismo lugar. Es el problema del reto de shard caliente, ahora dentro del log.',
        'El orden también tiene precio: como el consumidor avanza offset por offset, un mensaje venenoso que falla siempre detiene toda su partición y los eventos de detrás esperan. La salida habitual es una DLQ: tras N intentos el evento se copia a otro tema y el offset avanza. A cambio, ese evento sale del orden de su clave y alguien debe revisarlo.',
      ],
      why: 'Kreps, Narkhede y Rao presentaron Kafka en 2011 (NetDB) porque las colas de la época confirmaban cada mensaje por separado y, según ellos, su rendimiento caía mucho si los mensajes se acumulaban sin leer. Su diseño identifica cada mensaje solo por su offset en el log y deja que cada consumidor lleve su propia posición, lo que además permite rebobinar y volver a leer.',
      callout: {
        kind: 'idea',
        title: 'Cola vs. log, en una línea',
        text: 'Una cola reparte tareas y las olvida al confirmarlas; un log guarda hechos en orden y cada lector lleva su propio marcador. Por eso puedes sumar un consumidor nuevo mañana y que lea la historia desde el principio.',
      },
      hudPills: [
        { label: 'Orden', value: 'Solo dentro de la partición', tone: 'amber' },
        { label: 'Posición', value: '1 entero por partición', tone: 'olive' },
      ],
      diagramNote: 'La clave decide la partición: todos los eventos del pedido 42 quedan en orden en la partición 0',
      changedNodeIds: ['p0'],
      nodes: [
        { id: 'prod', label: 'Productor', sublabel: 'clave = pedido_id', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'p0',
          label: 'Partición 0',
          sublabel: 'offsets 0…1042',
          kind: 'queue',
          x: 400,
          y: 120,
          tone: 'lavender',
          status: 'highlighted',
          inspector: {
            role: 'Secuencia ordenada donde solo se agrega al final; cada registro tiene su offset.',
            analogy: 'Un rollo de tickets numerados: el número nunca se repite ni cambia de lugar.',
            samplePayload: 'offset 1041: pedido 42 creado · offset 1042: pedido 42 pagado',
          },
        },
        { id: 'p1', label: 'Partición 1', sublabel: 'Otras claves', kind: 'queue', x: 400, y: 320, tone: 'lavender', status: 'normal' },
        { id: 'cons', label: 'Consumidor', sublabel: 'Próximo: 1043', kind: 'service', x: 665, y: 120, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'prod', to: 'p0', type: 'event', label: 'clave 42' },
        { id: 'e2', from: 'prod', to: 'p1', type: 'event', label: 'clave 77' },
        { id: 'e3', from: 'p0', to: 'cons', type: 'event', label: 'En orden' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 140, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'str-3',
      shortTitle: 'Grupos y rebalanceo',
      tag: 'TÉCNICA',
      title: 'Grupos de consumidores y rebalanceo: cómo se reparten las particiones',
      paragraphs: [
        'Para repartir el trabajo, varios consumidores se registran con el mismo nombre de grupo. Así funcionan los grupos de consumidores: Kafka asigna cada partición a un solo miembro, de modo que el orden por clave se mantiene. Otro grupo (fraude, panel) recibe su propia copia de todo el flujo y lleva sus propios offsets.',
        'Consecuencia directa: el paralelismo máximo de un grupo es su número de particiones. Con 4 particiones y 6 consumidores, 2 se quedan sin nada que leer. La documentación del cliente de Kafka lo dice así: el total de hilos consumidores queda limitado por el total de particiones. Por eso las particiones se dimensionan pensando en el crecimiento.',
        'Cuando un consumidor entra, sale o deja de responder, el grupo hace un rebalanceo: reasigna las particiones entre los miembros vivos. Con el protocolo clásico, los miembros se coordinaban en una barrera de sincronización global; en el peor caso, todo el grupo dejaba de leer mientras se decidía la nueva asignación.',
        'Kafka 4.0 (marzo de 2025) declaró listo para producción el nuevo protocolo de rebalanceo (KIP-848): el broker calcula la asignación y la aplica de forma incremental, sin barrera global, así que solo se mueven las particiones que cambian de dueño. En el cliente se activa con group.protocol=consumer; la documentación prevé que sea el valor por defecto en Kafka 5.0 (KIP-1274, aceptado).',
      ],
      why: 'El consumidor original de Kafka coordinaba sus grupos a través de ZooKeeper; Kafka 0.9 (2015) llevó esa coordinación a un broker, pero cada cliente siguió cargando casi toda la lógica del reparto. KIP-848 nació de ese dolor: los fallos se corregían en el cliente y tardaban en adoptarse, y un solo consumidor que se portaba mal podía perturbar a todo el grupo.',
      callout: {
        kind: 'idea',
        title: '¿Y si quiero una cola dentro de Kafka?',
        text: 'Kafka 4.2 (feb. 2026) declaró lista para producción la función Queues for Kafka (KIP-932). Sus share groups dejan que varios consumidores procesen registros de la MISMA partición y confirmen cada registro por separado, como una cola de trabajos. Ganas paralelismo más allá de las particiones a costa del orden, según la documentación del cliente.',
      },
      commonMistake:
        'Escalar a más consumidores que particiones esperando más velocidad: los sobrantes quedan ociosos. Otro clásico es confirmar el offset ANTES de procesar: si el consumidor cae en medio, el rebalanceo entrega la partición a otro miembro, que sigue después de ese offset, y el evento se pierde. Confirma después de procesar y acepta duplicados (at-least-once).',
      hudPills: [
        { label: 'Paralelismo', value: '≤ nº de particiones', tone: 'amber' },
        { label: 'KIP-848', value: 'Rebalanceo incremental', tone: 'olive' },
      ],
      diagramNote: 'Cada partición tiene un solo dueño dentro del grupo; el coordinador reasigna cuando alguien entra o sale',
      changedNodeIds: ['coord'],
      nodes: [
        { id: 'topic', label: 'Tema pedidos', sublabel: '4 particiones', kind: 'queue', x: 115, y: 220, tone: 'lavender', status: 'normal' },
        { id: 'ca', label: 'Consumidor A', sublabel: 'P0 + P1', kind: 'service', x: 400, y: 120, tone: 'blue', status: 'normal' },
        { id: 'cb', label: 'Consumidor B', sublabel: 'P2 + P3', kind: 'service', x: 400, y: 320, tone: 'blue', status: 'normal' },
        {
          id: 'coord',
          label: 'Coordinador',
          sublabel: 'Calcula la asignación',
          kind: 'service',
          x: 665,
          y: 220,
          tone: 'amber',
          status: 'highlighted',
          inspector: {
            role: 'Broker que lleva el grupo: decide qué miembro lee cada partición y la reasigna si alguien cae.',
            analogy: 'El jefe de turno que reparte las mesas entre meseros y solo cambia las mesas del que se fue.',
            samplePayload: 'grupo «panel» · A: [P0, P1] · B: [P2, P3]',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'topic', to: 'ca', type: 'event', label: 'P0, P1' },
        { id: 'e2', from: 'topic', to: 'cb', type: 'event', label: 'P2, P3' },
        { id: 'e3', from: 'coord', to: 'ca', type: 'response', label: 'Asignación', dashed: true },
        { id: 'e4', from: 'coord', to: 'cb', type: 'response', label: 'Asignación', dashed: true },
      ],
      sequence: [
        { edgeId: 'e3', durationMs: 600, dwellMs: 120 },
        { edgeId: 'e4', durationMs: 600, dwellMs: 120, parallelWithPrev: true },
        { edgeId: 'e1', durationMs: 650, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 300, burst: 'ok', parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'str-4',
      shortTitle: 'Dos relojes',
      tag: 'PROBLEMA',
      title: '¿A qué minuto pertenece una venta? Tiempo de evento vs. tiempo de procesamiento',
      paragraphs: [
        'El panel cuenta ventas por minuto. Un repartidor confirma una entrega a las 12:00:50 dentro de un túnel, sin señal, y su teléfono reenvía el evento a las 12:03:10. ¿Esa venta cuenta en el minuto 12:00 o en el 12:03? Si agrupas por la hora del servidor que la procesa, cae en 12:03 y el panel miente.',
        'Hay dos relojes. El tiempo de procesamiento es la hora de la máquina que ejecuta la operación. El tiempo de evento es el momento en que el hecho ocurrió en el dispositivo que lo produjo, y viaja dentro del propio evento como un campo (timestamp). La documentación de Apache Flink usa exactamente esas dos definiciones.',
        'La distancia entre ambos relojes no es fija: crece con un corte de red, un pico de carga o un reproceso. Akidau et al. (2015) la llaman desfase (skew) y muestran que cambia todo el tiempo. Flink advierte además que, en sistemas distribuidos, el tiempo de procesamiento no es determinista: reprocesar el mismo mes da otros números.',
      ],
      why: 'Leslie Lamport (1978) ya advirtió que, en un sistema distribuido, los relojes de las máquinas no coinciden y no bastan para ordenar los hechos. Tyler Akidau (Google) llevó el problema al procesamiento de flujos en «Streaming 101» (O\'Reilly, 2015): una app móvil que pasa un vuelo sin conexión sube sus eventos horas o días después, así que la hora de llegada dice poco de cuándo ocurrió algo.',
      commonMistake:
        'Usar el tiempo de procesamiento para agregados de negocio (ventas por hora, facturación diaria). Funciona en la demo, donde todo llega al instante, y se rompe con el primer corte de red o el primer reproceso. Para métricas de negocio usa el timestamp del evento; deja el reloj del servidor para métricas operativas, como «cuánto tarda mi procesador».',
      hudPills: [
        { label: 'Evento ocurrió', value: '12:00:50', tone: 'olive' },
        { label: 'Servidor lo vio', value: '12:03:10', tone: 'coral' },
      ],
      diagramNote: 'El mismo evento cae en minutos distintos según el reloj que uses para agruparlo',
      changedNodeIds: ['m0'],
      nodes: [
        { id: 'phone', label: 'Teléfono', sublabel: 'Sin señal en túnel', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal', badge: '12:00:50' },
        { id: 'proc', label: 'Procesador', sublabel: 'Reloj: 12:03:10', kind: 'service', x: 400, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'm0',
          label: 'Minuto 12:00',
          sublabel: 'Tiempo de evento ✓',
          kind: 'db',
          x: 665,
          y: 120,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Agrupa por el timestamp que trae el evento: el resultado no cambia aunque llegue tarde o se reprocese.',
            analogy: 'Fechar una carta por el matasellos, no por el día en que la abriste.',
            samplePayload: '{"pedido_id": 42, "evento_ts": "12:00:50", "tipo": "entregado"}',
          },
        },
        { id: 'm3', label: 'Minuto 12:03', sublabel: 'Reloj del servidor ✗', kind: 'db', x: 665, y: 320, tone: 'coral', status: 'dimmed' },
      ],
      edges: [
        { id: 'e1', from: 'phone', to: 'proc', type: 'event', label: 'Llega 2 min tarde' },
        { id: 'e2', from: 'proc', to: 'm0', type: 'event', label: 'Por evento' },
        { id: 'e3', from: 'proc', to: 'm3', type: 'error', label: 'Por reloj local', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 900, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'str-5',
      shortTitle: 'Ventanas y watermarks',
      tag: 'TÉCNICA',
      title: 'Ventanas y watermarks: cuándo cerrar la cuenta de un flujo infinito',
      paragraphs: [
        'Un flujo nunca termina, así que para «sumar ventas» lo cortas en una ventana temporal: un tramo de tiempo de evento sobre el que calculas el agregado. El procesador guarda estado entre un evento y otro (los contadores de cada ventana y cada clave): por eso se habla de procesamiento con estado.',
        'Ventanas tumbling (fijas): tamaño fijo y sin solaparse; cada evento cae en una sola, como «ventas de 12:00 a 12:01». Ventanas deslizantes: tienen tamaño y paso, y se solapan si el paso es menor; «últimos 10 minutos, cada minuto» pone cada evento en 10 ventanas. Ventanas de sesión: se cierran tras un hueco de inactividad, sin inicio ni fin fijos.',
        '¿Cuándo cierras la ventana de 12:00 si un evento puede llegar tarde? Con un watermark: una marca que viaja en el flujo y declara «el tiempo de evento ya llegó a t» (Flink lo llama Watermark(t)). Cuando pasa el final de la ventana, se emite el resultado. Si un operador lee varias entradas, su reloj de evento es el mínimo de ellas: una partición atrasada frena a todas.',
        'Es una apuesta, no una certeza: The Dataflow Model pide no depender nunca de la completitud. Con mucho margen, el resultado sale más completo pero más tarde; con poco, sale rápido pero con más eventos tardíos. Por defecto Flink los descarta (allowed lateness = 0); puedes darles un margen para corregir la ventana o desviarlos a una salida lateral para auditarlos.',
      ],
      why: 'Google necesitaba detectar en tiempo real los picos y caídas de las búsquedas para Zeitgeist, y para eso debía saber cuándo una ventana estaba completa. MillWheel (Akidau et al., VLDB 2013) respondió con el low watermark: una cota de la marca de tiempo más antigua que todavía puede llegar. La idea pasó a The Dataflow Model (2015) y hoy la usan Beam y Flink.',
      infoCard: {
        title: 'Tres formas de cortar el flujo',
        rows: [
          { label: 'Tumbling', value: 'Fijas, sin solaparse · ventas por minuto', highlight: 'good' },
          { label: 'Deslizantes', value: 'Tamaño + paso · promedio móvil' },
          { label: 'De sesión', value: 'Hueco de inactividad · visitas', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Watermark', value: 'Completitud vs. latencia', tone: 'amber' },
        { label: 'Tardíos', value: 'Descartar, corregir o desviar', tone: 'lavender' },
      ],
      diagramNote: 'La ventana de 12:00 se emite cuando el watermark pasa las 12:01; lo que llega después va a la salida lateral',
      changedNodeIds: ['win'],
      nodes: [
        { id: 'src', label: 'Partición 0', sublabel: 'Eventos + watermark', kind: 'queue', x: 115, y: 220, tone: 'lavender', status: 'normal' },
        {
          id: 'win',
          label: 'Ventana 12:00–12:01',
          sublabel: 'Estado: 37 ventas',
          kind: 'service',
          x: 400,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Acumula el estado de la ventana y emite el resultado cuando el watermark pasa su final.',
            analogy: 'El cajero que cierra la caja a las 12:01, pero espera unos segundos por si alguien venía corriendo.',
            samplePayload: 'W(12:01:05) ≥ fin de ventana → emitir {"ciudad": "Lima", "ventas": 37}',
          },
        },
        { id: 'out', label: 'Panel', sublabel: 'Ventas por minuto', kind: 'service', x: 665, y: 120, tone: 'olive', status: 'normal' },
        { id: 'late', label: 'Salida lateral', sublabel: 'Eventos tardíos', kind: 'queue', x: 665, y: 320, tone: 'coral', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'src', to: 'win', type: 'event', label: 'Eventos' },
        { id: 'e2', from: 'win', to: 'out', type: 'event', label: 'Emite al cerrar' },
        { id: 'e3', from: 'win', to: 'late', type: 'error', label: 'Llegó tras cerrar', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'str-6',
      shortTitle: 'Exactly-once real',
      tag: 'CLAVE',
      title: 'Exactly-once de verdad: qué garantiza Kafka y qué no',
      paragraphs: [
        'En la lección de Outbox viste que exactly-once solo vale dentro de Kafka. Aquí va el mecanismo. Primero, el productor idempotente: el broker asigna a cada productor un id y descarta duplicados con un número de secuencia, así que reintentar un envío no duplica el registro en el log. En versiones actuales viene activado por defecto (KIP-679).',
        'Segundo, las transacciones: un procesador escribe sus resultados en varias particiones y confirma los offsets que leyó, todo de forma atómica. Tercero, quien lee el tema de salida usa isolation.level=read_committed para ver solo lo confirmado; el valor por defecto, read_uncommitted, también muestra lo de transacciones abortadas.',
        'Con esas tres piezas, Kafka Streams y Flink logran leer-procesar-escribir exactamente una vez, siempre que la entrada y la salida sean temas de Kafka. Lo que NO cubren: cualquier efecto fuera de Kafka. Si tu procesador envía un correo o escribe en PostgreSQL y luego la transacción aborta, el efecto ya ocurrió y el reintento lo repite.',
        'La documentación de Kafka lo dice sin rodeos: exactly-once hacia otros sistemas requiere su cooperación. Dos formas: guardar el offset en el mismo lugar y en la misma transacción que el resultado (Apache Druid usa partición y offset de Kafka para su ingesta exactly-once), o un sumidero idempotente, como la tabla de mensajes procesados de la lección de Outbox.',
      ],
      why: 'Antes de Kafka 0.11 (2017), un timeout de red hacía que el productor reenviara un lote que el broker ya había guardado: había duplicados en el log antes de que llegaran a ningún consumidor. KIP-98 añadió el productor idempotente y las transacciones para cerrar ese hueco dentro del propio Kafka.',
      hudPills: [
        { label: 'Dentro de Kafka', value: 'Exactly-once (TX)', tone: 'olive' },
        { label: 'Correo, cobro, SQL', value: 'Sumidero idempotente', tone: 'amber' },
      ],
      diagramNote: 'La escritura al tema de salida y los offsets van en una transacción; el correo queda fuera de ella',
      changedNodeIds: ['proc'],
      nodes: [
        { id: 'in', label: 'Tema entrada', sublabel: 'pedidos', kind: 'queue', x: 115, y: 220, tone: 'lavender', status: 'normal' },
        {
          id: 'proc',
          label: 'Procesador',
          sublabel: 'Flink / Kafka Streams',
          kind: 'service',
          x: 390,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: '1 TX',
          inspector: {
            role: 'Lee, calcula y escribe el resultado junto con sus offsets en una transacción de Kafka.',
            analogy: 'Marcar la página leída y anotar el resumen en el mismo gesto: o quedan los dos o ninguno.',
            samplePayload: 'beginTransaction → send(ventas_por_minuto) → sendOffsetsToTransaction → commitTransaction',
          },
        },
        { id: 'out', label: 'Tema salida', sublabel: 'read_committed', kind: 'queue', x: 645, y: 120, tone: 'olive', status: 'normal' },
        { id: 'mail', label: 'Proveedor correo', sublabel: 'Fuera de la TX', kind: 'service', x: 645, y: 320, tone: 'coral', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'in', to: 'proc', type: 'event', label: 'Lee' },
        { id: 'e2', from: 'proc', to: 'out', type: 'event', label: 'Resultado + offsets' },
        { id: 'e3', from: 'proc', to: 'mail', type: 'error', label: 'Puede repetirse', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'str-7',
      shortTitle: 'OLAP',
      tag: 'TÉCNICA',
      title: 'OLAP: por qué el panel no consulta la BD de pedidos',
      paragraphs: [
        'Negocio quiere «ventas por ciudad y por hora de los últimos 90 días», con filtros. Esa consulta recorre millones de filas, pero solo usa 3 columnas. En la BD transaccional que atiende los checkouts cada fila se guarda completa, así que escanear millones de ellas compite con las compras de los clientes por CPU y disco.',
        'Para eso existen las bases de datos OLAP (procesamiento analítico): pensadas para agregaciones amplias sobre grandes volúmenes, con respuestas de subsegundo a segundos según la documentación de ClickHouse. Su truco principal es el almacenamiento columnar: guarda cada columna por separado, lee del disco solo las columnas que pide la consulta y las comprime por columna.',
        'El precio: según la misma documentación, las operaciones sobre filas completas se vuelven proporcionalmente más caras (leer o cambiar un pedido por id). Por eso no reemplaza a PostgreSQL, lo acompaña: el checkout escribe en la BD transaccional, los eventos viajan por Kafka (con Outbox o CDC) y el motor analítico los ingiere para responder al panel.',
        'Motores de código abierto comunes: ClickHouse (puede leer un tema con su motor de tabla Kafka), Apache Druid (un supervisor administra la ingesta desde Kafka) y Apache Pinot (una tabla REALTIME consume todas las particiones del tema). Los tres ingieren desde Kafka en tiempo real; elige según tus consultas y quién lo va a operar.',
      ],
      why: 'Edgar F. Codd, creador del modelo relacional, acuñó el término OLAP en 1993 para el análisis multidimensional que las bases de datos de operaciones no cubrían bien. Después, C-Store (Stonebraker et al., VLDB 2005) mostró que guardar cada columna por separado acelera mucho las consultas analíticas que leen pocas columnas; ClickHouse, Druid y Pinot comparten hoy esa idea.',
      whenNotToUse:
        'Si tus reportes toleran datos de ayer y el volumen es modesto, un cron nocturno que llena una tabla resumen, o una réplica de lectura de PostgreSQL, basta y no suma un clúster nuevo. Kafka, un motor de flujos y una base OLAP son tres sistemas más que operar, vigilar y pagar: justifícalos con una necesidad real de segundos.',
      hudPills: [
        { label: 'OLTP', value: 'Filas · un pedido a la vez', tone: 'blue' },
        { label: 'OLAP', value: 'Columnas · millones agregadas', tone: 'olive' },
      ],
      diagramNote: 'El checkout no se entera del panel: los eventos salen por Kafka y el motor columnar responde las consultas',
      changedNodeIds: ['olap'],
      nodes: [
        { id: 'pg', label: 'PostgreSQL', sublabel: 'Checkouts (filas)', kind: 'db', x: 115, y: 220, tone: 'blue', status: 'normal' },
        { id: 'kafka', label: 'Kafka', sublabel: 'Tema pedidos', kind: 'queue', x: 390, y: 220, tone: 'lavender', status: 'normal' },
        {
          id: 'olap',
          label: 'Motor OLAP',
          sublabel: 'ClickHouse / Druid / Pinot',
          kind: 'db',
          x: 645,
          y: 120,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Guarda los datos por columnas e ingiere el tema en tiempo real para responder agregaciones grandes.',
            analogy: 'En vez de hojear cada ficha de cliente completa, tienes una libreta solo con los montos, otra solo con las ciudades.',
            samplePayload: 'SELECT ciudad, toStartOfHour(evento_ts) AS h, sum(total) FROM pedidos GROUP BY ciudad, h',
          },
        },
        { id: 'panel', label: 'Panel negocio', sublabel: 'Filtros y gráficos', kind: 'client', x: 645, y: 320, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'pg', to: 'kafka', type: 'event', label: 'Outbox / CDC' },
        { id: 'e2', from: 'kafka', to: 'olap', type: 'event', label: 'Ingesta continua' },
        { id: 'e3', from: 'panel', to: 'olap', type: 'request', label: 'Agregación' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'str-es',
      shortTitle: 'Event sourcing',
      tag: 'TÉCNICA',
      title: 'Event sourcing: el log como fuente de verdad',
      paragraphs: [
        'Hasta aquí, la BD de pedidos guarda el estado actual («pedido 42: entregado») y los eventos son avisos para otros. Event sourcing invierte el papel: la fuente de verdad es la secuencia de eventos (creado, pagado, asignado, entregado) y el estado actual se reconstruye reproduciéndolos en orden. Martin Fowler (2005) lo resume así: todo cambio del estado de la aplicación se guarda como un evento.',
        'Ganas la historia completa: puedes responder «¿cómo estaba el pedido 42 a las 12:00?», auditar quién cambió qué y, si encuentras un bug, corregir el código y recalcular el estado desde los mismos eventos. Es la idea del reproceso por offsets que viste arriba, ahora aplicada a los datos principales del sistema.',
        'Nadie arma una pantalla leyendo una lista de eventos. Por eso se construyen proyecciones: vistas de lectura (una tabla «pedidos por repartidor», un índice de búsqueda) que un consumidor arma leyendo el log. Es el modelo de lectura de CQRS que viste en la lección de Sagas, con un extra: si una vista se corrompe o cambia de forma, la borras y la reconstruyes leyendo desde el primer offset.',
        'Reproducir miles de eventos en cada lectura sería lento. Un snapshot guarda el estado calculado hasta cierto evento: al reconstruir, partes del último snapshot y aplicas solo lo posterior. En Kafka, un tema compactado conserva al menos el último valor de cada clave: sirve para guardar snapshots o el estado actual, no la historia completa, que necesita un tema que no borre nada.',
      ],
      why: 'Fowler (2005) parte de una observación: si el estado se puede derivar por completo del log de eventos, puedes descartarlo y reconstruirlo cuando quieras, consultar cómo estaba en una fecha pasada y guardar copias del estado donde convenga. Kleppmann y Riccomini tratan event sourcing junto con CQRS en DDIA 2.ª ed. (2026), cap. 3, y la documentación de Kafka lo lista como un caso de uso de la compactación.',
      whenNotToUse:
        'En un CRUD simple (un catálogo, un panel de administración) es complejidad sin retorno: Fowler admite que a muchos equipos este estilo les resulta incómodo. También choca con el borrado: el RGPD europeo da derecho a pedir la supresión de datos personales (art. 17), y en un log inmutable no puedes borrar un evento sin romper la historia. Si aun así lo eliges, planéalo desde el inicio, por ejemplo guardando los datos personales fuera de los eventos.',
      commonMistake:
        'Tratar los eventos como filas que se migran. Un evento guardado no se edita: si mañana «pedido_pagado» cambia de forma, el log tendrá para siempre las dos versiones y todo código que reproduce la historia debe entender ambas, así que versiona cada tipo de evento desde el primer día. Otro clásico: reenviar correos o cobros al reproducir; Fowler recomienda apagar las llamadas a sistemas externos durante la reproducción.',
      hudPills: [
        { label: 'Fuente de verdad', value: 'Log de eventos', tone: 'lavender' },
        { label: 'Lecturas', value: 'Proyecciones + snapshots', tone: 'olive' },
      ],
      diagramNote: 'El log manda: la proyección y el snapshot se derivan de él y se pueden reconstruir desde el primer evento',
      changedNodeIds: ['events'],
      nodes: [
        { id: 'api', label: 'API Pedidos', sublabel: 'Valida comandos', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'events',
          label: 'Log de eventos',
          sublabel: 'Fuente de verdad',
          kind: 'queue',
          x: 390,
          y: 220,
          tone: 'lavender',
          status: 'highlighted',
          inspector: {
            role: 'Guarda cada cambio como un evento inmutable; el estado de un pedido es el resultado de reproducir sus eventos en orden.',
            analogy: 'El historial de movimientos de una cuenta bancaria: el saldo se calcula sumándolos, no se guarda aparte como verdad.',
            samplePayload: 'pedido 42 · v1 creado · v2 pagado · v3 asignado · v4 entregado',
          },
        },
        { id: 'proj', label: 'Proyección', sublabel: 'Vista «Mis pedidos»', kind: 'db', x: 645, y: 120, tone: 'olive', status: 'normal' },
        { id: 'snap', label: 'Snapshot', sublabel: 'Estado hasta v3', kind: 'storage', x: 645, y: 320, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'events', type: 'event', label: 'pedido_entregado' },
        { id: 'e2', from: 'events', to: 'proj', type: 'event', label: 'Proyecta' },
        { id: 'e3', from: 'events', to: 'snap', type: 'event', label: 'Cada N eventos', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'str-8',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: un log que se relee, tiempo de evento y la consulta en su lugar',
      paragraphs: [
        'Un log particionado guarda hechos en orden por clave y deja que cada grupo lea y relea por offsets. Agrega por tiempo de evento con ventanas, acepta que el watermark es una apuesta, recuerda que el exactly-once de Kafka termina donde empieza tu sumidero, lleva los paneles a un motor OLAP y usa event sourcing solo donde la historia completa paga su costo. Y antes de todo eso, pregúntate si un cron o una cola bastan.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes leer y releer los eventos de la tienda y armar paneles en vivo. Lo que falta: la tienda quiere un asistente de soporte que conteste con sus propios documentos (devoluciones, garantías, manuales), sin inventar respuestas, sin mostrarle a nadie lo que no le toca y sin que la factura del modelo de IA se dispare.',
      },
      recapTable: {
        headers: ['Pieza', 'Qué garantiza', 'Qué NO garantiza', 'Fuente'],
        rows: [
          ['Log particionado (Kafka)', 'Orden por clave dentro de la partición; releer por offset', 'Orden global entre particiones', 'Documentación de Apache Kafka 4.4, «Design»; Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 12'],
          ['Grupo de consumidores', 'Cada partición a un solo miembro; paralelismo = particiones', 'Más velocidad con más consumidores que particiones', 'Javadoc de KafkaConsumer (Kafka 4.4)'],
          ['Rebalanceo con KIP-848', 'Asignación incremental calculada por el broker, sin barrera global', 'Activarse solo: el cliente usa group.protocol=consumer', 'Anuncio de Kafka 4.0 (2025); docs «Consumer Rebalance Protocol»'],
          ['Share groups (KIP-932)', 'Semántica de cola: varios consumidores por partición', 'Orden de los registros', 'Anuncio de Kafka 4.2 (2026); javadoc de KafkaShareConsumer'],
          ['Tiempo de evento + ventanas', 'Resultados correctos y reproducibles al reprocesar', 'Resultados inmediatos: hay que esperar al watermark', 'Documentación de Apache Flink («Timely Stream Processing», «Windows»); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 12'],
          ['Watermark', 'Cuándo emitir una ventana', 'Que no lleguen eventos tardíos', 'Akidau et al., «The Dataflow Model», VLDB 2015'],
          ['Exactly-once de Kafka', 'Una vez dentro de Kafka (idempotencia + TX + read_committed)', 'Efectos externos: el sumidero debe ser idempotente', 'Documentación de Kafka, «Design»; KIP-98; KIP-679'],
          ['OLAP columnar', 'Agregaciones rápidas sobre muchas filas y pocas columnas', 'Leer o cambiar filas sueltas barato', 'Documentación de ClickHouse, Apache Druid y Apache Pinot'],
          ['Event sourcing', 'Historia completa; estado, proyecciones y snapshots reconstruibles desde el log', 'Borrar o editar eventos: RGPD y versiones se planean desde el inicio', 'Fowler, «Event Sourcing» (2005); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 3'],
        ],
      },
      hudPills: [{ label: 'Fórmula', value: 'Log + tiempo de evento + OLAP', tone: 'olive' }],
      nodes: [
        { id: 'api', label: 'API Pedidos', sublabel: 'BD + Outbox', kind: 'api', x: 110, y: 220, tone: 'blue', status: 'normal' },
        { id: 'log', label: 'Kafka', sublabel: 'Particiones + offsets', kind: 'queue', x: 330, y: 220, tone: 'lavender', status: 'highlighted' },
        { id: 'flink', label: 'Procesador', sublabel: 'Ventanas + watermark', kind: 'service', x: 540, y: 120, tone: 'blue', status: 'normal' },
        { id: 'olap', label: 'Motor OLAP', sublabel: 'Columnar', kind: 'db', x: 660, y: 310, tone: 'olive', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'log', type: 'event', label: 'Eventos' },
        { id: 'e2', from: 'log', to: 'flink', type: 'event', label: 'Grupo «panel»' },
        { id: 'e3', from: 'flink', to: 'olap', type: 'event', label: 'Agregados' },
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
      title: 'Design',
      publisher: 'Apache Software Foundation (Kafka 4.4)',
      year: 2026,
      url: 'https://kafka.apache.org/44/design/design/',
      confidence: 'alta',
      note: 'Offsets, productor idempotente, transacciones, read_committed y compactación.',
    },
    {
      title: 'Consumer Rebalance Protocol',
      publisher: 'Apache Software Foundation (Kafka 4.4)',
      year: 2026,
      url: 'https://kafka.apache.org/44/operations/consumer-rebalance-protocol/',
      confidence: 'alta',
      note: 'KIP-848: rebalanceo incremental; por defecto previsto en Kafka 5.0.',
    },
    {
      title: 'Timely Stream Processing',
      publisher: 'Apache Flink',
      year: 2026,
      url: 'https://ci.apache.org/projects/flink/flink-docs-master/docs/concepts/time/',
      confidence: 'alta',
      note: 'Tiempo de evento, de procesamiento y Watermark(t).',
    },
    {
      title: 'The Dataflow Model',
      publisher: 'T. Akidau et al., PVLDB 8(12)',
      year: 2015,
      url: 'https://research.google/pubs/the-dataflow-model-a-practical-approach-to-balancing-correctness-latency-and-cost-in-massive-scale-unbounded-out-of-order-data-processing/',
      confidence: 'alta',
      note: 'Desfase entre relojes y watermark como apuesta.',
    },
    {
      title: 'What is OLAP?',
      publisher: 'ClickHouse',
      year: 2026,
      url: 'https://clickhouse.com/docs/concepts/olap',
      confidence: 'alta',
      note: 'Bases OLAP para agregaciones amplias.',
    },
    {
      title: 'Event Sourcing',
      publisher: 'Martin Fowler',
      year: 2005,
      url: 'https://martinfowler.com/eaaDev/EventSourcing.html',
      confidence: 'media',
      note: 'Eventos como registro de todo cambio, reconstrucción del estado y snapshots.',
    },
    {
      title: 'Designing Data-Intensive Applications, 2nd Edition',
      publisher: "O'Reilly Media (M. Kleppmann y C. Riccomini)",
      year: 2026,
      url: 'https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/',
      confidence: 'media',
      note: 'Cap. 3, «Event Sourcing and CQRS»; cap. 12, procesamiento de flujos.',
    },
  ],
}

export default lesson
