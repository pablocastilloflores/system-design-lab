import type { Lesson } from '../types'

/**
 * Módulo 07 · Arquitectura — reescritura v2 de «Monolito, Microservicios y Colas de Mensajes».
 * Fuentes: ver `references` (visibles para el alumno).
 * Esta lección NO nombra los patrones de consistencia de eventos: los enseña `outbox-cdc-idempotencia`.
 */
const lesson: Lesson = {
  id: 'monolito-microservicios-colas',
  moduleId: '06-arquitectura',
  levelId: 3,
  orderInModule: 10,
  template: 'v2',
  title: 'Monolito, microservicios y colas de mensajes',
  summary:
    'Por qué no debes hacer esperar al usuario mientras generas un PDF, cómo una cola con workers desacopla el trabajo lento, qué la diferencia de Pub/Sub y de un log como Kafka, cómo sobrevivir a mensajes que siempre fallan y cuándo (no) partir un monolito en microservicios.',
  durationMin: 13,
  difficulty: 'Intermedio',
  recommended4thSem: false,
  available: true,
  prerequisites: ['rate-limiting-retries'],
  introducesTerms: ['Cola de mensajes', 'Worker', 'Pub/Sub', 'Kafka', 'Mensaje venenoso', 'DLQ', 'Monolito', 'Ley de Conway'],
  relatedChallengeIds: ['reto-dlq-cola'],
  youWillLearn: [
    'Por qué el trabajo lento (PDF, correo) no debe ir dentro de la petición del usuario',
    'Cómo una cola de mensajes con workers responde rápido y procesa en segundo plano',
    'Cuándo elegir una cola, Pub/Sub o un log de eventos tipo Kafka',
    'Cómo reintentos con límite y una DLQ evitan que un mensaje venenoso atasque la cola',
    'Por qué empezar con un monolito modular y qué problema real resuelven los microservicios (ley de Conway)',
  ],
  defaultSim: {
    scenarioKind: 'dlq',
    qps: 900,
    replicas: 3,
    cacheEnabled: true,
    cacheTtlSec: 90,
    nodeFailure: false,
    protocol: 'REST',
    dlqEnabled: false,
  },
  mission: {
    title: 'Mini-misión: Destraba la cola atascada',
    goalText:
      'Un mensaje con formato viejo falla siempre y los workers lo reintentan sin fin. Con 900 tareas/s, logra 0% de errores y p95 menor a 110 ms.',
    hint: 'Más workers no sirven si todos reintentan el mismo mensaje roto: activa la DLQ (límite de intentos + bandeja aparte).',
    initialSim: {
      scenarioKind: 'dlq',
      qps: 900,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 90,
      nodeFailure: false,
      protocol: 'REST',
      dlqEnabled: false,
    },
    levers: ['dlqEnabled'],
    solutionHintPatch: { dlqEnabled: true },
    evaluate: (p, res) => ({
      passed: Boolean(p.dlqEnabled) && res.errorRatePct === 0 && res.p95LatencyMs < 110,
      progressText: `DLQ: ${p.dlqEnabled ? 'activa' : 'apagada'} · Errores: ${res.errorRatePct}% · p95: ${res.p95LatencyMs} ms`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'arch-1',
      shortTitle: 'Usuario esperando',
      tag: 'PROBLEMA',
      title: 'Hacer esperar al usuario mientras generas un PDF y envías un correo',
      paragraphs: [
        'Hasta ahora defendiste la tienda en línea de fallos, de ataques y de fugas de datos personales. Ahora toca organizarla por dentro: la tienda crece, el equipo también, y ya hay quien quiere partirla en piezas. Antes de partir nada, mira un dolor más inmediato.',
        'Un cliente hace un pedido en la tienda. Tu API guarda la compra, genera la factura en PDF y envía el correo de confirmación, y solo entonces responde. Supongamos (cifras de ejemplo) que el PDF tarda 1.5 s y el proveedor de correo 2 s: el cliente mira una pantalla congelada casi 4 segundos.',
        'Lo grave no es solo la espera. Si el proveedor de correo está caído, la petición entera falla y el usuario ve «Error al comprar» aunque el pago ya se registró. Mezclaste lo urgente (registrar la compra) con lo que puede esperar (avisarle por correo).',
        'Además, mientras espera al correo, ese hilo del servidor no atiende a nadie más. En un pico de ventas, todas las peticiones se quedan esperando al mismo proveedor lento y la latencia sube para todos.',
      ],
      why: 'Los primeros sitios web hacían todo dentro de la petición HTTP. Al crecer, descubrieron que cada dependencia lenta o caída (correo, generación de archivos, APIs externas) se convertía en lentitud o error visible para el usuario.',
      callout: {
        kind: 'idea',
        title: 'Pregunta de diseño',
        text: '¿El usuario necesita el resultado de esta tarea para seguir? Si la respuesta es no (correo, PDF, miniaturas, notificaciones), la tarea no debería ir dentro de su petición.',
      },
      hudPills: [
        { label: 'Espera del usuario', value: '~3.6 s (ejemplo)', tone: 'coral' },
        { label: 'Riesgo', value: 'Si falla el correo, falla la compra', tone: 'amber' },
      ],
      diagramNote: 'La API queda bloqueada esperando el PDF y el correo antes de responder',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Comprador', sublabel: 'Esperando 3.6 s', kind: 'client', x: 135, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'API Compras',
          sublabel: 'Bloqueada esperando',
          kind: 'api',
          x: 390,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: '3.6 seg',
          inspector: {
            role: 'Registra la compra, pero además hace el trabajo lento antes de contestar.',
            analogy: 'Un cajero que no te devuelve la tarjeta hasta imprimir y enviar por correo tu factura.',
            samplePayload: 'POST /compras → espera PDF + SMTP → 200',
          },
        },
        { id: 'mail', label: 'PDF + Correo', sublabel: 'Tarea lenta', kind: 'service', x: 645, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'POST /comprar' },
        { id: 'e2', from: 'api', to: 'mail', type: 'request', label: 'Espera PDF+Mail' },
        { id: 'e3', from: 'api', to: 'client', type: 'error', label: 'Tarda 3.6 s' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 950, dwellMs: 480 },
        { edgeId: 'e3', durationMs: 850, dwellMs: 360, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'arch-2',
      shortTitle: 'Cola + Worker',
      tag: 'SOLUCIÓN',
      title: 'Cola de mensajes + worker: responde ya y procesa en segundo plano',
      paragraphs: [
        'La API ahora hace solo lo urgente: guarda la compra y deja un mensaje pequeño, «enviar_factura compra=42», en una cola de mensajes (RabbitMQ o Amazon SQS, por ejemplo). Responde 202 Accepted («recibido, lo estoy procesando») sin esperar al PDF ni al correo.',
        'Un worker, un proceso aparte que vive fuera del ciclo petición–respuesta, toma mensajes de la cola a su ritmo, genera el PDF y envía el correo. Si llega un pico de ventas, la cola crece y los workers la vacían después: el pico ya no golpea al usuario.',
        'El detalle clave es la confirmación (ack): el worker avisa a la cola «terminé» solo al final. Si muere a la mitad, el mensaje no se confirmó y la cola se lo entrega a otro worker. Por eso un mismo mensaje puede procesarse más de una vez: tenlo presente.',
      ],
      whatChanged: [
        { type: '+', text: 'Cola de mensajes entre la API y el trabajo lento' },
        { type: '+', text: 'Workers que procesan en segundo plano y confirman al terminar' },
        { type: '-', text: 'La caída del proveedor de correo ya no rompe la compra' },
      ],
      why: 'Las colas de mensajes nacieron para comunicar programas que no avanzan al mismo ritmo: el emisor deja el mensaje y sigue, aunque el receptor esté ocupado o caído. Es el problema del paso anterior: la compra del usuario no debería depender de que el proveedor de correo responda a tiempo.',
      whenNotToUse:
        'Si el usuario necesita el resultado para continuar (validar la tarjeta, comprobar que queda stock), eso va en la petición, no en una cola. Encolar una tarea de 20 ms tampoco gana nada: solo agregas una pieza más que operar.',
      commonMistake:
        'Mostrar «¡Correo enviado!» cuando solo lo encolaste. Di la verdad («Te enviaremos la factura en unos minutos») y guarda el estado de la tarea para que el usuario pueda consultarlo.',
      hudPills: [
        { label: 'Respuesta HTTP', value: '202 sin esperar', tone: 'olive' },
        { label: 'Trabajo lento', value: 'En el worker', tone: 'lavender' },
      ],
      diagramNote: 'La API encola y responde; el worker consume a su propio ritmo',
      changedNodeIds: ['q', 'w'],
      nodes: [
        { id: 'client', label: 'Comprador', sublabel: 'Respuesta inmediata', kind: 'client', x: 110, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Compras', sublabel: 'Guarda y encola', kind: 'api', x: 325, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'q',
          label: 'Cola Mensajes',
          sublabel: 'RabbitMQ / SQS',
          kind: 'queue',
          x: 525,
          y: 120,
          tone: 'lavender',
          status: 'highlighted',
          badge: 'ASYNC',
          inspector: {
            role: 'Guarda los mensajes hasta que un worker los procese y confirme.',
            analogy: 'La bandeja de pedidos de una cocina: el mesero deja la comanda y vuelve a atender mesas.',
            samplePayload: '{ "tipo": "enviar_factura", "compraId": 42 }',
          },
        },
        { id: 'w', label: 'Worker PDF/Mail', sublabel: 'Procesa en 2.º plano', kind: 'service', x: 660, y: 280, tone: 'olive', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Comprar' },
        { id: 'e2', from: 'api', to: 'q', type: 'event', label: 'Encola mensaje' },
        { id: 'e3', from: 'api', to: 'client', type: 'response', label: '202 Accepted' },
        { id: 'e4', from: 'q', to: 'w', type: 'event', label: 'Consume + ack' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 580, dwellMs: 120 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 220, burst: 'ok', parallelWithPrev: true },
        { edgeId: 'e4', durationMs: 700, dwellMs: 360, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'arch-3',
      shortTitle: 'Cola, Pub/Sub o log',
      tag: 'TÉCNICA',
      title: 'Cola, Pub/Sub o log de eventos tipo Kafka: tres formas de mover mensajes',
      paragraphs: [
        'Cola: cada mensaje lo procesa UN solo worker y desaparece al confirmarse. Varios workers se reparten el trabajo. Es lo que quieres para «enviar este correo»: que salga una vez, no una vez por worker.',
        'Pub/Sub (publicar/suscribir): el productor publica el evento «compra_creada» una vez y CADA suscriptor recibe su copia: el servicio de correo, el de analítica y el de inventario. No se reparten el trabajo; cada uno reacciona a su manera.',
        'Log de eventos (Apache Kafka): los eventos se guardan en orden y se conservan durante un periodo de retención aunque ya se hayan leído. Cada grupo de consumidores lleva su posición (offset) y puede volver atrás para reprocesar. Dentro de un grupo se reparten el trabajo; entre grupos, cada uno lee todo.',
        'Según la documentación de Kafka, el orden solo se garantiza dentro de una partición, no en todo el tema. Por eso los eventos de un mismo pedido se envían con la misma clave: así caen en la misma partición y se leen en orden.',
      ],
      infoCard: {
        title: '¿Cuál elijo?',
        rows: [
          { label: 'Repartir tareas', value: 'Cola (RabbitMQ, SQS)', highlight: 'good' },
          { label: 'Avisar a varios', value: 'Pub/Sub (SNS, Google Pub/Sub)', highlight: 'good' },
          { label: 'Releer historia', value: 'Log (Kafka)', highlight: 'good' },
          { label: 'Kafka para 50 correos/día', value: 'Sobra', highlight: 'warn' },
        ],
      },
      why: 'Las colas clásicas borran el mensaje al consumirlo, así que un sistema nuevo no puede «leer lo que ya pasó». Kafka nació en LinkedIn para que muchos sistemas leyeran el mismo flujo de eventos, cada uno a su ritmo, y pudieran reprocesarlo.',
      whenNotToUse:
        'Un log como Kafka exige operar un clúster (particiones, retención, monitoreo). Si solo necesitas mandar correos en segundo plano, una cola administrada es más simple y barata.',
      hudPills: [
        { label: 'Cola', value: '1 mensaje → 1 worker', tone: 'lavender' },
        { label: 'Pub/Sub', value: '1 evento → N copias', tone: 'blue' },
        { label: 'Log', value: 'Se relee por offset', tone: 'olive' },
      ],
      diagramNote: 'Un log de eventos: cada grupo de consumidores lee todo el flujo desde su propio offset',
      changedNodeIds: ['log'],
      nodes: [
        { id: 'api', label: 'API Compras', sublabel: 'Productor', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'log',
          label: 'Log de eventos',
          sublabel: 'Kafka · por partición',
          kind: 'queue',
          x: 370,
          y: 220,
          tone: 'lavender',
          status: 'highlighted',
          badge: 'RETENCIÓN',
          inspector: {
            role: 'Guarda los eventos en orden durante un periodo de retención; cada grupo lee desde su offset.',
            analogy: 'Un libro de actas: nadie arranca las hojas al leerlas, y cada lector marca hasta dónde llegó.',
            samplePayload: 'compras · partición 3 · offset 1042',
          },
        },
        { id: 'g1', label: 'Grupo Correo', sublabel: 'Va en el offset 1042', kind: 'service', x: 640, y: 120, tone: 'olive', status: 'normal' },
        { id: 'g2', label: 'Grupo Analítica', sublabel: 'Relee desde 990', kind: 'service', x: 640, y: 320, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'log', type: 'event', label: 'Publica 1 vez' },
        { id: 'e2', from: 'log', to: 'g1', type: 'event', label: 'Lee todo' },
        { id: 'e3', from: 'log', to: 'g2', type: 'event', label: 'Lee todo' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok', parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'arch-4',
      shortTitle: 'Reintentos y DLQ',
      tag: 'TÉCNICA',
      title: 'Cuando un mensaje falla: reintentos, mensajes venenosos y DLQ',
      paragraphs: [
        'Hay dos tipos de fallo. Uno transitorio (el proveedor de correo tarda o devuelve 503) se arregla solo: reintenta con backoff, esperando cada vez más. Uno determinista no: un mensaje con un formato viejo o un dato inválido fallará siempre. Ese es un mensaje venenoso.',
        'Sin límite de intentos, los workers reintentan el mensaje venenoso una y otra vez. Consumen CPU, generan errores y retrasan los mensajes sanos que esperan detrás. Un solo mensaje roto puede atascar la cola entera.',
        'La salida es una DLQ (dead-letter queue, bandeja de incidencias): tras N intentos fallidos, el mensaje se aparta a otra cola y el flujo principal sigue. En Amazon SQS ese N se llama maxReceiveCount y se configura en la redrive policy.',
        'Ajusta N con cuidado. La guía de SQS (AWS, 2026) advierte que con un valor muy bajo, como 1, un solo fallo pasajero ya manda el mensaje a la DLQ. También avisa que en una cola FIFO la DLQ puede romper el orden exacto de las operaciones.',
      ],
      callout: {
        kind: 'warning',
        title: 'Recuerda',
        text: 'Como la cola reentrega lo que no se confirmó, el mismo mensaje puede llegar dos veces. El worker debe tolerarlo con idempotencia: enviar la factura 42 dos veces no debe cobrar ni duplicar nada.',
      },
      why: 'Una cola que reentrega lo no confirmado protege contra fallos pasajeros, pero un mensaje que falla siempre vuelve una y otra vez. La idea de apartarlo viene del correo postal, que enviaba las cartas imposibles de entregar a una oficina de «cartas muertas»; SQS y otras colas la adoptaron para que una persona lo revise sin frenar al resto.',
      commonMistake:
        'Configurar la DLQ y olvidarla. Sin una alarma que avise cuando entra un mensaje, los incidentes se acumulan en silencio. Y nunca reinyectes toda la DLQ a ciegas: primero corrige la causa, o el mismo mensaje volverá a atascar la cola.',
      hudPills: [
        { label: 'Fallo transitorio', value: 'Reintento + backoff', tone: 'amber' },
        { label: 'Mensaje venenoso', value: 'A la DLQ tras N intentos', tone: 'coral' },
      ],
      diagramNote: 'Abre el Simulador What-If y enciende la DLQ: los errores del flujo principal caen a 0%',
      changedNodeIds: ['dlq'],
      simPreset: { scenarioKind: 'dlq', dlqEnabled: false, qps: 900, replicas: 3, cacheEnabled: true },
      nodes: [
        { id: 'api', label: 'API Compras', sublabel: 'Responde 202', kind: 'api', x: 95, y: 215, tone: 'blue', status: 'normal' },
        { id: 'queue', label: 'Cola Principal', sublabel: 'Sigue fluyendo', kind: 'queue', x: 295, y: 215, tone: 'olive', status: 'normal' },
        { id: 'worker', label: 'Workers', sublabel: 'Máx. 3 intentos', kind: 'service', x: 495, y: 145, tone: 'blue', status: 'normal' },
        {
          id: 'dlq',
          label: 'Dead-Letter Queue',
          sublabel: 'Aparta y alerta',
          kind: 'queue',
          x: 645,
          y: 295,
          tone: 'amber',
          status: 'highlighted',
          badge: 'DLQ + Alerta',
          inspector: {
            role: 'Guarda los mensajes que fallaron N veces para revisarlos sin bloquear la cola principal.',
            analogy: 'La bandeja de «paquetes con dirección ilegible» del correo: no frena el reparto del resto.',
            samplePayload: 'compra=42 · intentos=3 · error="campo fecha inválido"',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'queue', type: 'event', label: 'Publica tarea' },
        { id: 'e2', from: 'queue', to: 'worker', type: 'response', label: 'Procesa OK' },
        { id: 'e3', from: 'worker', to: 'dlq', type: 'event', label: 'Tras 3 fallos → DLQ' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e3', durationMs: 700, dwellMs: 260, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'arch-5',
      shortTitle: 'Por qué microservicios',
      tag: 'CLAVE',
      title: 'Monolito modular vs. microservicios: el problema real es de equipos',
      paragraphs: [
        'Un monolito es una sola aplicación que se despliega como una unidad. Si está bien organizado en módulos (pagos, catálogo, envíos) con fronteras claras, es un monolito modular: simple de depurar, de probar y de desplegar.',
        'Los microservicios parten el sistema en servicios que se despliegan por separado y se hablan por red, cada uno con su propia base de datos. No resuelven un problema de velocidad del código, sino de organización: 15 equipos que tocan el mismo despliegue se bloquean entre sí.',
        'La ley de Conway (Melvin Conway, 1968) lo explica: una organización diseña sistemas que copian su estructura de comunicación. Si tienes un equipo de pagos y otro de catálogo que casi no hablan, tarde o temprano tendrás dos sistemas separados. Los microservicios aceptan esa realidad.',
      ],
      why: 'Empresas con cientos de ingenieros sobre un solo código veían que un cambio pequeño esperaba días a que otros equipos terminaran y probaran sus cambios. Separar servicios por equipo devolvió la autonomía para desplegar, a cambio de complejidad técnica.',
      hudPills: [
        { label: 'Monolito modular', value: '1 despliegue, módulos claros', tone: 'blue' },
        { label: 'Ley de Conway', value: 'Equipos → arquitectura', tone: 'lavender' },
      ],
      diagramNote: 'Dos equipos trabajan en módulos separados de un mismo monolito con una sola base de datos',
      changedNodeIds: ['mono'],
      nodes: [
        { id: 'teamA', label: 'Equipo Pagos', sublabel: '3 personas', kind: 'client', x: 125, y: 120, tone: 'amber', status: 'normal' },
        { id: 'teamB', label: 'Equipo Catálogo', sublabel: '4 personas', kind: 'client', x: 125, y: 320, tone: 'amber', status: 'normal' },
        {
          id: 'mono',
          label: 'Monolito Modular',
          sublabel: 'pagos · catálogo · envíos',
          kind: 'api',
          x: 400,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: '1 DESPLIEGUE',
          inspector: {
            role: 'Una sola aplicación con módulos internos que solo se hablan por interfaces públicas.',
            analogy: 'Un edificio con departamentos bien separados: una sola dirección, pero cada área con su puerta.',
          },
        },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Una BD, tablas por módulo', kind: 'db', x: 650, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'teamA', to: 'mono', type: 'request', label: 'Módulo pagos' },
        { id: 'e2', from: 'teamB', to: 'mono', type: 'request', label: 'Módulo catálogo' },
        { id: 'e3', from: 'mono', to: 'db', type: 'request', label: 'Transacción local' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 120, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 700, dwellMs: 320, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'arch-6',
      shortTitle: 'Cuándo NO partir',
      tag: 'CLAVE',
      title: 'El costo de los microservicios y cuándo NO partir',
      paragraphs: [
        'Cada llamada que antes era una función ahora viaja por la red: puede tardar, fallar o llegar repetida. Necesitas timeouts, reintentos, circuit breakers, trazas distribuidas y un pipeline de despliegue por servicio. Martin Fowler llama a ese sobrecosto «microservice premium» (2015).',
        'Pierdes además la transacción única. En el monolito, guardar el pedido y descontar inventario cabe en una transacción ACID; con dos servicios y dos bases de datos, ya no. Mantener los datos coherentes entre servicios se vuelve un problema de diseño, y lo verás de cerca en las dos próximas lecciones: primero cómo publicar un evento sin perderlo y luego cómo deshacer pasos que ya se hicieron en otros servicios.',
        'Por eso Fowler recomienda «Monolith First» (2015): la mayoría de los sistemas de microservicios exitosos empezaron como un monolito que creció demasiado. Al inicio las fronteras entre módulos son difíciles de acertar, y moverlas dentro de un monolito es mucho más barato que entre servicios.',
      ],
      why: 'Hacia 2015 los microservicios estaban de moda y muchos equipos los adoptaron en sistemas pequeños, pagando la complejidad de la red sin necesitar la autonomía. Fowler escribió «Microservice Premium» (2015) para advertirlo: no los consideres salvo que el sistema sea demasiado complejo para manejarlo como un monolito.',
      whenNotToUse:
        'No partas en microservicios si tu equipo cabe en una sala, si el dominio todavía cambia cada semana o si nadie ha operado un sistema distribuido. Extrae un servicio cuando un módulo necesite desplegarse, escalar o fallar de forma independiente, no antes.',
      commonMistake:
        'Crear un «monolito distribuido»: servicios que comparten la misma base de datos o se llaman en cadena de forma síncrona y deben desplegarse juntos. Tienes todo el costo de la red y ninguna de las ventajas de la autonomía.',
      hudPills: [
        { label: 'Costo nuevo', value: 'Red + datos repartidos', tone: 'coral' },
        { label: 'Regla', value: 'Monolito primero', tone: 'olive' },
      ],
      diagramNote: 'Dos servicios con su propia base de datos: la llamada entre ellos ahora cruza la red',
      changedNodeIds: ['svcA', 'svcB'],
      nodes: [
        { id: 'api', label: 'Entrada API', sublabel: 'Enruta peticiones', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        { id: 'svcA', label: 'Servicio Pedidos', sublabel: 'Equipo A', kind: 'service', x: 385, y: 120, tone: 'olive', status: 'highlighted' },
        { id: 'svcB', label: 'Servicio Inventario', sublabel: 'Equipo B', kind: 'service', x: 385, y: 320, tone: 'olive', status: 'highlighted' },
        { id: 'dbA', label: 'BD Pedidos', sublabel: 'Solo de A', kind: 'db', x: 650, y: 120, tone: 'lavender', status: 'normal' },
        { id: 'dbB', label: 'BD Inventario', sublabel: 'Solo de B', kind: 'db', x: 650, y: 320, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'svcA', type: 'request', label: 'POST /pedidos' },
        { id: 'e2', from: 'svcA', to: 'dbA', type: 'request', label: 'Guarda' },
        { id: 'e3', from: 'svcA', to: 'svcB', type: 'error', label: 'Red: lenta o caída', dashed: true },
        { id: 'e4', from: 'svcB', to: 'dbB', type: 'request', label: 'Descuenta' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e3', durationMs: 750, dwellMs: 260, burst: 'fail' },
        { edgeId: 'e4', durationMs: 600, dwellMs: 200 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'arch-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: monolito modular + colas, y microservicios solo cuando duelan los equipos',
      paragraphs: [
        'Saca de la petición lo que el usuario no necesita esperar, elige el canal según quién debe recibir el mensaje y protege la cola de los mensajes venenosos. Parte el sistema cuando la organización lo pida, no por moda.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes sacar el trabajo lento de la petición y elegir cómo repartir los mensajes. Lo que falta: el servicio de pedidos guarda el pedido y después avisa por la cola. Si se cae justo entre esas dos cosas, el pedido existe, pero nadie se entera y el paquete nunca sale.',
      },
      recapTable: {
        headers: ['Pieza', 'Qué resuelve', 'Cuándo usarla', 'Fuente'],
        rows: [
          ['Cola de mensajes + worker', 'Saca el trabajo lento de la petición y absorbe picos', 'Correos, PDFs, miniaturas, notificaciones', 'Patrón clásico de mensajería'],
          ['Pub/Sub', 'Un evento llega a varios suscriptores', 'Varios sistemas reaccionan a la misma compra', 'Documentación de Apache Kafka (modelos de mensajería)'],
          ['Log de eventos (Kafka)', 'Retiene eventos y permite releerlos por offset; orden por partición', 'Muchos consumidores, reprocesar historia', 'Documentación de Apache Kafka'],
          ['DLQ', 'Aparta el mensaje venenoso tras N intentos', 'Toda cola con reintentos; siempre con alarma', 'AWS, Amazon SQS Developer Guide (2026)'],
          ['Monolito modular', 'Un despliegue simple con fronteras internas claras', 'Equipos pequeños y dominio que aún cambia', 'Martin Fowler, «Monolith First» (2015)'],
          ['Microservicios', 'Autonomía de despliegue por equipo', 'Muchos equipos que se bloquean entre sí', 'Ley de Conway (1968); Fowler, «Microservice Premium» (2015)'],
        ],
      },
      hudPills: [{ label: 'Consejo', value: 'Monolito modular + colas', tone: 'olive' }],
      nodes: [
        { id: 'api', label: 'Monolito Modular', sublabel: 'Simple y ordenado', kind: 'api', x: 180, y: 220, tone: 'blue', status: 'highlighted' },
        { id: 'q', label: 'Cola + Workers', sublabel: 'Trabajo lento', kind: 'queue', x: 450, y: 220, tone: 'lavender', status: 'normal' },
        { id: 'dlq', label: 'DLQ', sublabel: 'Incidencias', kind: 'queue', x: 660, y: 310, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'q', type: 'event', label: 'Tareas async' },
        { id: 'e2', from: 'q', to: 'dlq', type: 'event', label: 'Tras N fallos', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 820, dwellMs: 300, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 300 },
      ],
    },
  ],
  references: [
    {
      title: 'Introduction',
      publisher: 'Apache Software Foundation',
      year: 2026,
      url: 'https://kafka.apache.org/intro',
      confidence: 'alta',
      note: 'Log que no borra al consumir, retención y orden por partición.',
    },
    {
      title: 'Using dead-letter queues in Amazon SQS',
      publisher: 'Amazon Web Services',
      year: 2026,
      url: 'https://docs.aws.amazon.com/AWSSimpleQueueService/latest/SQSDeveloperGuide/sqs-dead-letter-queues.html',
      confidence: 'alta',
      note: 'DLQ, maxReceiveCount y redrive policy.',
    },
    {
      title: 'Monolith First',
      publisher: 'Martin Fowler',
      year: 2015,
      url: 'https://martinfowler.com/bliki/MonolithFirst.html',
      confidence: 'media',
      note: 'Empezar con un monolito y partir después.',
    },
    {
      title: 'Microservice Premium',
      publisher: 'Martin Fowler',
      year: 2015,
      url: 'https://martinfowler.com/bliki/MicroservicePremium.html',
      confidence: 'media',
      note: 'El sobrecosto de los microservicios.',
    },
    {
      title: "Conway's Law",
      publisher: 'Martin Fowler',
      year: 2022,
      url: 'https://martinfowler.com/bliki/ConwaysLaw.html',
      confidence: 'media',
      note: 'Ley de Conway (Datamation, 1968).',
    },
  ],
}

export default lesson
