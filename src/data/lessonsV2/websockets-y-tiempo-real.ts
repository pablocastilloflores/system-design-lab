import type { Lesson } from '../types'

/**
 * Módulo 02 · Comunicación — reescritura v2 de `websockets-y-tiempo-real` (orden 30, después de `grpc-y-graphql`).
 * Se apoya en REST, Stateless y códigos de estado. NO usa como palabra los términos que introducen lecciones
 * posteriores (señales periódicas de vida, estado en línea del usuario, reanudación del chat → caso de chat del
 * módulo 09; reparto de mensajes entre servidores → módulo 07; esperas crecientes al reintentar → módulo 05):
 * se explican en llano.
 * Fuentes: ver `references` (visibles para el alumno).
 * Simulador: la latencia por protocolo es un MODELO DIDÁCTICO (src/engine/simulator.ts), no un benchmark.
 */
const lesson: Lesson = {
  id: 'websockets-y-tiempo-real',
  moduleId: '02-comunicacion',
  levelId: 1,
  orderInModule: 30,
  template: 'v2',
  title: 'Polling, SSE y WebSockets',
  summary:
    'Cómo recibe un chat, un marcador deportivo o una notificación los datos al instante: preguntar seguido (short polling), esperar con la pregunta abierta (long polling), escuchar un flujo del servidor (SSE) o abrir un canal en ambos sentidos (WebSockets), y lo que cuesta mantener vivas miles de conexiones.',
  durationMin: 12,
  difficulty: 'Principiante',
  recommended4thSem: true,
  available: true,
  prerequisites: ['rest-y-http'],
  introducesTerms: ['Short polling', 'Long polling', 'SSE', 'WebSockets'],
  relatedChallengeIds: ['reto-chat-movil'],
  youWillLearn: [
    'Por qué preguntar cada pocos segundos (short polling) desperdicia peticiones, con la cuenta paso a paso',
    'Cómo funciona long polling y qué límites tiene según RFC 6202',
    'Cuándo basta SSE, un flujo de una sola vía que se reconecta solo',
    'Cómo un WebSocket convierte una petición HTTP en un canal abierto en ambos sentidos',
    'Qué cuesta cada conexión abierta y cómo detectar conexiones muertas y reconectar sin avalanchas',
  ],
  defaultSim: {
    scenarioKind: 'mobile',
    qps: 1000,
    replicas: 2,
    cacheEnabled: true,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'WebSocket',
  },
  mission: {
    title: 'Mini-misión: Un chat de clase sin preguntar a cada rato',
    goalText:
      'El chat de la clase en vivo: los alumnos escriben y leen mensajes, y hoy cada uno pregunta una y otra vez por HTTP «¿hay algo nuevo?», 1,100 peticiones por segundo. Como los mensajes van y vienen en ambos sentidos, SSE no alcanza. Sin agregar réplicas (máximo 2) y sin bajar el tráfico, cambia la forma de comunicarte hasta lograr p95 menor a 60 ms con 0% de errores.',
    hint: 'Abrir y cerrar una petición HTTP en cada pregunta cuesta. Busca en el selector de protocolo la opción que mantiene una conexión abierta en ambos sentidos.',
    initialSim: { scenarioKind: 'mobile', qps: 1100, replicas: 2, cacheEnabled: true, cacheTtlSec: 60, nodeFailure: false, protocol: 'REST' },
    solutionHintPatch: { protocol: 'WebSocket' },
    evaluate: (p, res) => ({
      passed: p.protocol === 'WebSocket' && p.replicas <= 2 && p.qps >= 1100 && res.p95LatencyMs < 60 && res.errorRatePct === 0,
      progressText: `Protocolo: ${p.protocol} · Réplicas: ${p.replicas} (máx. 2) · p95: ${res.p95LatencyMs} ms (meta < 60) · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'ws-1',
      shortTitle: 'Short polling',
      tag: 'PROBLEMA',
      title: '«¿Ya llegó? ¿Ya llegó? ¿Ya llegó?»: el short polling',
      paragraphs: [
        'Ya sabes cómo pide datos cada pantalla, pero siempre preguntando tú. Ahora pediste tacos en la app de comida y quieres saber en cuanto estén listos. Esa noticia nace en la cocina, no en tu teléfono: ¿cómo llega hasta ti?',
        'En HTTP el cliente siempre habla primero: pregunta y el servidor responde. El servidor no puede llamarte cuando llega un mensaje nuevo. La salida más simple es el short polling: el navegador pregunta cada pocos segundos «¿hay algo nuevo?» con una petición normal, como un niño en el asiento trasero preguntando si ya llegamos.',
        'Hagamos la cuenta. 10,000 usuarios preguntan cada 2 segundos: 10,000 ÷ 2 = 5,000 peticiones por segundo. Si cada usuario recibe, en promedio, 1 mensaje por minuto, en ese minuto hizo 60 ÷ 2 = 30 preguntas y solo 1 trajo algo: 29 de 30 (≈ 97 %) fueron viajes en vacío.',
        'Y aun así el mensaje llega tarde: si aparece justo después de una pregunta, espera hasta la siguiente, hasta 2 segundos. Preguntar más seguido reduce la espera pero multiplica las peticiones vacías: cada 1 segundo serían 10,000 por segundo. Gastas CPU del servidor y batería del teléfono en respuestas que dicen «nada».',
      ],
      why: 'HTTP nació como un protocolo de pedir y responder. Cuando la web quiso chats y avisos en vivo, la única herramienta disponible era preguntar una y otra vez. El propio RFC 6455 (2011) lo reconoce: la comunicación en ambos sentidos «requería abusar de HTTP» preguntando al servidor por novedades.',
      whenNotToUse:
        'El short polling no es siempre malo: si los cambios son raros y unos segundos de retraso dan igual (el estado de una exportación que tarda minutos, preguntando cada 10 s), es lo más simple de construir y de operar. Se vuelve un desperdicio cuando muchos usuarios necesitan enterarse al instante.',
      hudPills: [
        { label: 'Peticiones vacías', value: '≈ 97 %', tone: 'coral' },
        { label: 'Retraso máximo', value: '= intervalo (2 s)', tone: 'amber' },
      ],
      diagramNote: 'Miles de clientes preguntan cada 2 segundos y casi siempre reciben una respuesta vacía',
      changedNodeIds: ['api'],
      simPreset: { qps: 1400, replicas: 2, cacheEnabled: false, protocol: 'REST' },
      nodes: [
        {
          id: 'client',
          label: '10k Usuarios',
          sublabel: 'Preguntan cada 2 s',
          kind: 'client',
          x: 155,
          y: 220,
          tone: 'coral',
          status: 'hot',
          inspector: {
            role: 'Cada navegador repite la misma petición cada 2 segundos aunque no haya nada nuevo.',
            analogy: 'Revisar el buzón cada 5 minutos esperando una carta que llega una vez al día.',
            samplePayload: 'GET /mensajes?desde=1045  (cada 2 s)',
          },
        },
        {
          id: 'api',
          label: 'Servidor API',
          sublabel: '5,000 peticiones/s',
          kind: 'api',
          x: 525,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: '97% VACÍAS',
          inspector: {
            role: 'Atiende miles de preguntas por segundo cuya respuesta casi siempre es «nada nuevo».',
            samplePayload: 'HTTP/1.1 204 No Content',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: '¿Algo nuevo?' },
        { id: 'e2', from: 'api', to: 'client', type: 'error', label: '204 vacío' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 680, dwellMs: 180 },
        { edgeId: 'e2', durationMs: 680, dwellMs: 320, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'ws-2',
      shortTitle: 'Long polling',
      tag: 'TÉCNICA',
      title: 'Long polling: el servidor se guarda la pregunta',
      paragraphs: [
        'Idea mejor: el cliente pregunta y el servidor NO responde hasta tener algo nuevo, o hasta un tiempo límite. Cuando llega el mensaje, responde de inmediato y el cliente vuelve a preguntar en el acto. Eso es long polling. Las respuestas vacías casi desaparecen y el aviso llega en cuanto existe.',
        'RFC 6202 (2011) documenta sus límites. Cada mensaje sigue pagando una petición y una respuesta HTTP completas, con todas sus cabeceras. Si llega un mensaje justo después de responder, espera a la siguiente pregunta: en el peor caso, tres tránsitos por la red. Y cada cliente en espera ocupa una conexión y una petición abierta en servidores y proxies.',
        '¿Cuánto esperar antes de responder «nada»? Si esperas demasiado, algún proxy intermedio corta la petición por inactividad y el cliente ve un error 504. RFC 6202 cuenta experimentos que funcionaron hasta con 120 segundos, pero recomienda 30 segundos como valor más seguro.',
      ],
      why: 'Antes de WebSockets el navegador solo sabía hacer peticiones HTTP, así que la industria convirtió la espera en técnica: Alex Russell llamó Comet (2006) a la familia de trucos que dejaban la respuesta abierta. Facebook Chat se lanzó en 2008 sobre esa idea: un servidor escrito en Erlang retenía en memoria las peticiones de long polling de sus usuarios conectados (blog de ingeniería de Facebook).',
      commonMistake:
        'Poner un tiempo límite muy largo (5 minutos) «para ahorrar peticiones». Los proxies y demás intermediarios suelen cortar antes, el cliente recibe errores y reintenta. Responde vacío antes de que corten: unos 30 segundos, como sugiere RFC 6202.',
      hudPills: [
        { label: 'Respuestas vacías', value: 'Casi ninguna', tone: 'olive' },
        { label: 'Tiempo límite', value: '~30 s (RFC 6202)', tone: 'blue' },
      ],
      diagramNote: 'La pregunta queda abierta en el servidor; cuando llega un mensaje, sale la respuesta y el cliente vuelve a preguntar',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Navegador', sublabel: 'Pregunta y espera', kind: 'client', x: 155, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'Servidor',
          sublabel: 'Retiene la petición',
          kind: 'api',
          x: 525,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: 'EN ESPERA',
          inspector: {
            role: 'No responde hasta que hay un mensaje nuevo o vence el tiempo límite; luego el cliente pregunta otra vez.',
            analogy: 'Dejar tu número en la tienda: «llámame cuando llegue el producto», en vez de volver cada hora.',
            samplePayload: 'GET /mensajes?desde=1045&espera=30',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Pregunta abierta' },
        { id: 'e2', from: 'api', to: 'client', type: 'response', label: 'Mensaje nuevo' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 900 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 320, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'ws-3',
      shortTitle: 'SSE',
      tag: 'TÉCNICA',
      title: 'SSE: un megáfono del servidor al cliente',
      paragraphs: [
        'Si solo el servidor necesita hablar (notificaciones, un tablero en vivo, la respuesta de un asistente de IA apareciendo palabra por palabra), SSE (Server-Sent Events) abre UNA respuesta HTTP que nunca termina. Su tipo es text/event-stream y el servidor escribe un evento cada vez que tiene algo: «data: Gol de México».',
        'En el navegador basta un objeto EventSource y la especificación (WHATWG HTML) hace el resto: si la conexión se corta, espera unos segundos (el servidor puede fijarlos con el campo retry) y se reconecta solo, enviando en la cabecera Last-Event-ID el id del último evento que recibió para que el servidor continúe desde ahí.',
        'Límites: es de una sola vía; si el cliente quiere decir algo, usa una petición normal aparte. Y sin HTTP/2 hay un tope de 6 conexiones abiertas por navegador y dominio, sumando todas las pestañas (MDN); con HTTP/2, cliente y servidor negocian cuántos flujos simultáneos admiten (100 por defecto).',
      ],
      why: 'Hacia 2006 cada sitio armaba su propio truco para empujar datos (long polling, respuestas que nunca terminaban) y cada uno reinventaba la reconexión. La propuesta Web Applications 1.0 del WHATWG estandarizó la idea y Opera la implementó en septiembre de 2006 con el nombre Server-Sent Events: un flujo sobre HTTP normal, que los proxies ya entendían, con la reconexión incluida en el navegador.',
      whenNotToUse:
        'Si el cliente también envía mensajes muy seguidos (un juego, un editor colaborativo donde cada tecla cuenta), SSE más una petición POST por cada envío suma cabeceras y viajes. Ahí conviene un canal abierto en ambos sentidos, el siguiente paso.',
      whatChanged: [
        { type: '+', text: 'Un flujo continuo servidor → cliente sobre HTTP normal' },
        { type: '+', text: 'Reconexión automática con Last-Event-ID' },
        { type: '-', text: 'Preguntas repetidas cada pocos segundos' },
      ],
      hudPills: [
        { label: 'Dirección', value: 'Servidor → Cliente', tone: 'blue' },
        { label: 'Reconexión', value: 'Automática', tone: 'olive' },
      ],
      diagramNote: 'El servidor empuja eventos por una sola respuesta HTTP que queda abierta',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Navegador', sublabel: 'EventSource', kind: 'client', x: 160, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'Servidor SSE',
          sublabel: 'text/event-stream',
          kind: 'api',
          x: 530,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: 'PUSH',
          inspector: {
            role: 'Mantiene abierta una respuesta HTTP y escribe un evento cada vez que hay novedades.',
            analogy: 'Una radio: sintonizas una vez y escuchas todo lo que transmitan, pero no puedes hablarle al locutor.',
            samplePayload: 'id: 1046\\ndata: {"marcador": "2-1"}\\n\\n',
          },
        },
      ],
      edges: [{ id: 'e1', from: 'api', to: 'client', type: 'event', label: 'event: marcador' }],
      sequence: [{ edgeId: 'e1', durationMs: 860, dwellMs: 320, burst: 'ok' }],
    },
    // ---------------------------------------------------------------------
    {
      id: 'ws-4',
      shortTitle: 'WebSockets',
      tag: 'SOLUCIÓN',
      title: 'WebSockets: una llamada telefónica abierta en ambos sentidos',
      paragraphs: [
        'En un chat, un juego multijugador o un editor colaborativo, ambos lados hablan todo el tiempo. Con WebSockets (RFC 6455, 2011) el cliente empieza con una petición HTTP normal que pide «cambiemos de protocolo» (cabecera Upgrade: websocket). El servidor responde 101 Switching Protocols y desde ahí la misma conexión queda abierta en ambos sentidos.',
        'Por ese canal viajan tramas (frames) con cabeceras mínimas: 2 bytes para un mensaje corto del servidor, 6 si va del cliente, porque el cliente agrega 4 bytes de máscara (RFC 6455). Compáralo con long polling, donde cada mensaje paga una petición y una respuesta HTTP completas con todas sus cabeceras.',
        'Ninguno de los dos lados espera turno: el servidor envía cuando llega un mensaje y el cliente, cuando el usuario escribe. Prueba en el simulador: cambia de REST a WebSocket y mira caer la latencia p95 (es un modelo didáctico, no una medición).',
      ],
      why: '¿Por qué el cliente enmascara sus tramas? Un equipo de investigadores (Huang, Barth, Jackson y otros, W2SP 2011) mostró que, con el borrador de entonces, una página maliciosa podía engañar a un proxy transparente para que guardara en su caché contenido falso. Firefox 4 y Opera desactivaron WebSockets en diciembre de 2010, y RFC 6455 volvió obligatoria la máscara aleatoria para que los bytes del cliente no parezcan HTTP.',
      commonMistake:
        'Creer que un WebSocket guarda los mensajes. Si la conexión se corta, lo que viajaba en ese momento se pierde. Guarda cada mensaje en la base de datos, confirma al emisor después de guardarlo y deja que el receptor recupere lo que se perdió al reconectar.',
      callout: {
        kind: 'idea',
        title: 'Regla práctica',
        text: '¿Solo el servidor envía actualizaciones? SSE. ¿Ambos lados conversan seguido y en tiempo real? WebSockets. ¿Los cambios son raros y unos segundos dan igual? Short polling.',
      },
      hudPills: [
        { label: 'Dirección', value: 'Ambos sentidos (full-duplex)', tone: 'olive' },
        { label: 'Cabecera por mensaje', value: '2–6 bytes (mensajes cortos)', tone: 'blue' },
      ],
      diagramNote: 'Usuario A envía «Hola» por su conexión abierta y el servidor lo empuja al instante a la conexión de Usuario B, guardándolo antes',
      changedNodeIds: ['ws'],
      simPreset: { qps: 1000, replicas: 2, cacheEnabled: true, protocol: 'WebSocket' },
      nodes: [
        { id: 'c1', label: 'Usuario A', sublabel: 'Envía «Hola»', kind: 'client', x: 120, y: 145, tone: 'amber', status: 'normal' },
        {
          id: 'ws',
          label: 'Servidor WebSocket',
          sublabel: 'Conexiones abiertas',
          kind: 'ws',
          x: 385,
          y: 215,
          tone: 'olive',
          status: 'highlighted',
          badge: 'FULL-DUPLEX',
          inspector: {
            role: 'Mantiene abierta la conexión de cada usuario y reenvía cada mensaje a quien corresponde.',
            analogy: 'Una llamada telefónica: una vez conectados, cualquiera de los dos habla cuando quiere.',
            samplePayload: 'GET /chat · Upgrade: websocket → HTTP/1.1 101 Switching Protocols',
          },
        },
        { id: 'c2', label: 'Usuario B', sublabel: 'Recibe al instante', kind: 'client', x: 645, y: 145, tone: 'amber', status: 'normal' },
        { id: 'db', label: 'Historial Chat', sublabel: 'Se guarda primero', kind: 'db', x: 385, y: 345, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'c1', to: 'ws', type: 'request', label: 'Trama' },
        { id: 'e3', from: 'ws', to: 'db', type: 'event', label: 'Guardar', dashed: true },
        { id: 'e2', from: 'ws', to: 'c2', type: 'response', label: 'Push' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 740, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 740, dwellMs: 360, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'ws-5',
      shortTitle: 'Costo por conexión',
      tag: 'CLAVE',
      title: 'Cada conexión abierta cuesta, y es estado',
      paragraphs: [
        'Una petición REST normal ocupa al servidor unos milisegundos y se olvida. Una conexión de SSE o WebSockets vive minutos u horas: mientras tanto ocupa memoria para sus búferes de entrada y salida y un descriptor de archivo del sistema operativo, aunque el usuario no diga nada.',
        'Cuenta con letras, porque la memoria por conexión depende de tu servidor y debes medirla: total = conexiones × memoria por conexión. Con 100,000 conexiones, cada KB por conexión suma 100,000 KB ≈ 100 MB; si cada una usa 20 KB, son unos 2 GB solo para tenerlas abiertas.',
        'Y hay algo más importante: una conexión abierta es estado. El usuario queda atado al servidor que tiene su conexión, justo lo contrario de la API sin estado de la lección REST y HTTP. Si el usuario B está conectado a otro servidor, el mensaje de A debe cruzar entre servidores; cómo hacerlo lo verás en el Nivel 3, cuando los servicios empiecen a mandarse mensajes, y en el caso del chat.',
      ],
      why: 'Por eso los servidores de tiempo real se separan del resto de la API: tienen otro perfil de consumo (muchas conexiones quietas en vez de muchas peticiones cortas) y se escalan y despliegan con cuidado. Reiniciar uno corta de golpe todas sus conexiones.',
      whenNotToUse:
        'No abras una conexión permanente por usuario para algo que cambia una vez por hora o que el usuario consulta de vez en cuando: pagas memoria las 24 horas por un dato que una petición normal, con caché, resolvía igual.',
      commonMistake:
        'No limitar lo que se acumula para un cliente lento. Un teléfono con mala señal que no lee sus mensajes hace crecer su búfer en el servidor hasta agotar la memoria de todos. Pon un tope por conexión y, si se llena, ciérrala: el cliente reconectará y recuperará lo pendiente.',
      infoCard: {
        title: 'Petición corta vs. conexión abierta',
        rows: [
          { label: 'Petición REST', value: 'Milisegundos y se olvida', highlight: 'good' },
          { label: 'Conexión SSE / WebSocket', value: 'Memoria mientras viva', highlight: 'warn' },
          { label: '100,000 conexiones', value: '× memoria por conexión (mídela)', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Fórmula', value: 'conexiones × memoria', tone: 'amber' },
        { label: 'Usuario atado a', value: '1 servidor', tone: 'coral' },
      ],
      diagramNote: 'A está conectado al servidor 1 y B al servidor 2: el mensaje tiene que cruzar entre servidores para llegar',
      changedNodeIds: ['ws1', 'ws2'],
      nodes: [
        { id: 'c1', label: 'Usuario A', sublabel: 'Conectado al #1', kind: 'client', x: 120, y: 120, tone: 'amber', status: 'normal' },
        {
          id: 'ws1',
          label: 'Servidor WS #1',
          sublabel: '50k conexiones',
          kind: 'ws',
          x: 400,
          y: 120,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Guarda en memoria las conexiones de sus usuarios; no conoce las del otro servidor.',
            analogy: 'Una central telefónica: solo puede comunicar a los teléfonos conectados a ella.',
          },
        },
        { id: 'ws2', label: 'Servidor WS #2', sublabel: '50k conexiones', kind: 'ws', x: 400, y: 320, tone: 'olive', status: 'highlighted' },
        { id: 'c2', label: 'Usuario B', sublabel: 'Conectado al #2', kind: 'client', x: 680, y: 320, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'c1', to: 'ws1', type: 'request', label: '«Hola B»' },
        { id: 'e2', from: 'ws1', to: 'ws2', type: 'event', label: '¿Cómo cruzar?', dashed: true },
        { id: 'e3', from: 'ws2', to: 'c2', type: 'response', label: 'Push' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 260 },
        { edgeId: 'e3', durationMs: 700, dwellMs: 360, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'ws-6',
      shortTitle: 'Reconexión',
      tag: 'TÉCNICA',
      title: 'Conexiones que mueren en silencio: detectar y reconectar',
      paragraphs: [
        'Una conexión puede morir sin avisar: el teléfono pasa de Wi-Fi a datos móviles o un proxy cierra conexiones que lleva un rato sin ver tráfico. El servidor cree que el usuario sigue ahí y le escribe a la nada. La especificación de SSE sugiere enviar una línea de comentario cada 15 segundos o algo así para que los proxies no la corten.',
        'WebSockets trae una herramienta propia: tramas de control Ping y Pong. Según RFC 6455, un Ping sirve para mantener viva la conexión o para comprobar que el otro lado sigue respondiendo, y quien lo recibe contesta con un Pong que repite sus datos. Si el Pong no llega a tiempo, das la conexión por muerta, la cierras y liberas su memoria.',
        'Al reconectar, dos cuidados. Primero, retomar donde quedaste: el cliente envía el id del último mensaje que recibió (SSE lo hace solo con Last-Event-ID) y el servidor le manda lo que se perdió. Segundo, no volver todos a la vez: cada cliente espera un tiempo al azar que crece tras cada intento fallido.',
      ],
      why: 'TCP ya traía su propia pregunta «¿sigues ahí?», pero RFC 1122 (1989) exige que por defecto no se haga hasta que pasen dos horas sin tráfico: demasiado tarde para un chat. Mientras tanto, los proxies y los routers domésticos cortan sin avisar las conexiones quietas mucho antes. Por eso RFC 6455 metió Ping y Pong dentro del propio protocolo, para que la aplicación decida cada cuánto preguntar.',
      commonMistake:
        'Reconectar de inmediato y en bucle. Si reinicias un servidor con 50,000 conexiones, 50,000 clientes intentan volver en el mismo segundo y lo tumban otra vez. Una espera aleatoria, que crece tras cada fallo, reparte esa avalancha en el tiempo.',
      hudPills: [
        { label: 'Detectar', value: 'Ping → Pong', tone: 'blue' },
        { label: 'Retomar', value: 'Último id recibido', tone: 'olive' },
      ],
      diagramNote: 'El servidor envía un Ping; si el Pong no vuelve, cierra la conexión y el cliente reconecta pidiendo lo que se perdió',
      changedNodeIds: ['ws'],
      nodes: [
        {
          id: 'client',
          label: 'App Móvil',
          sublabel: 'Cambia a 4G',
          kind: 'client',
          x: 150,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Al reconectar envía el id del último mensaje que recibió para recuperar lo pendiente.',
            samplePayload: 'GET /chat?ultimo=1046 · Upgrade: websocket',
          },
        },
        {
          id: 'ws',
          label: 'Servidor WebSocket',
          sublabel: 'Ping cada pocos segundos',
          kind: 'ws',
          x: 520,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'PING',
          inspector: {
            role: 'Pregunta periódicamente «¿sigues ahí?» con un Ping y cierra las conexiones que no contestan.',
            analogy: '«¿Me escuchas?» en una llamada con mala señal: si nadie responde, cuelgas y vuelves a marcar.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'ws', to: 'client', type: 'event', label: 'Ping' },
        { id: 'e2', from: 'client', to: 'ws', type: 'response', label: 'Pong' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 360, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'ws-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: cómo elegir comunicación en tiempo real',
      paragraphs: [
        'Empieza por la opción más simple que cumpla: short polling si los cambios son raros, SSE si solo habla el servidor y WebSockets si ambos lados conversan seguido. Con conexiones abiertas, mide la memoria por conexión, detecta las muertas y reconecta sin avalanchas.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes avisar al instante que el pedido está listo. Lo que falta es el paso del tiempo: la app de comida sigue cambiando, pero miles de teléfonos tienen instalada una versión vieja que nadie actualiza. ¿Cómo cambias tu API sin romperles la app?',
      },
      recapTable: {
        headers: ['Técnica', 'Dirección', 'Costo principal', 'Cuándo usarla', 'Fuente'],
        rows: [
          ['Short polling', 'Cliente pregunta cada X s', 'Muchas respuestas vacías; retraso de hasta X s', 'Cambios raros donde unos segundos dan igual', 'RFC 6455, sección 1.1'],
          ['Long polling', 'Cliente pregunta; el servidor retiene', 'Cabeceras completas por mensaje; una petición abierta por cliente', 'Cuando no puedes usar SSE ni WebSockets', 'RFC 6202 (2011)'],
          ['SSE', 'Solo servidor → cliente', 'Una conexión abierta; tope de 6 por dominio sin HTTP/2', 'Notificaciones, tableros en vivo, respuestas de IA palabra por palabra', 'WHATWG HTML §9.2; MDN'],
          ['WebSockets', 'Ambos sentidos', 'Conexión con estado; memoria por conexión', 'Chats, juegos, edición colaborativa', 'RFC 6455 (2011)'],
          ['Ping / Pong y reconexión', 'Control', 'Tráfico mínimo periódico', 'Detectar conexiones muertas y retomar desde el último id', 'RFC 6455, 5.5.2; WHATWG (Last-Event-ID)'],
        ],
      },
      hudPills: [
        { label: 'Menor complejidad', value: 'SSE', tone: 'blue' },
        { label: 'Máxima interactividad', value: 'WebSockets', tone: 'olive' },
      ],
      nodes: [
        { id: 'c1', label: 'Clientes', sublabel: 'Tiempo real', kind: 'client', x: 165, y: 220, tone: 'amber', status: 'normal' },
        { id: 'ws', label: 'SSE / WebSockets', sublabel: 'Push instantáneo', kind: 'ws', x: 525, y: 220, tone: 'olive', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'c1', to: 'ws', type: 'request', label: 'Mensaje' },
        { id: 'e2', from: 'ws', to: 'c1', type: 'response', label: 'Push en vivo' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 780, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 780, dwellMs: 380, burst: 'ok' },
      ],
    },
  ],
  references: [
    { title: 'RFC 6455: The WebSocket Protocol', publisher: 'IETF', year: 2011, url: 'https://www.rfc-editor.org/rfc/rfc6455', confidence: 'alta', note: 'Handshake con 101 Switching Protocols, tramas de 2 bytes, Ping y Pong.' },
    { title: 'RFC 6202: Known Issues and Best Practices for the Use of Long Polling and Streaming in Bidirectional HTTP', publisher: 'IETF', year: 2011, url: 'https://www.rfc-editor.org/rfc/rfc6202', confidence: 'alta', note: 'Costos del long polling y tiempo límite de ~30 s.' },
    { title: 'HTML Living Standard, §9.2 Server-sent events', publisher: 'WHATWG', year: 2026, url: 'https://html.spec.whatwg.org/multipage/server-sent-events.html', confidence: 'alta', note: 'SSE: reconexión, campo retry, Last-Event-ID y comentario cada ~15 s.' },
    { title: 'Using server-sent events', publisher: 'MDN Web Docs', year: 2026, url: 'https://developer.mozilla.org/en-US/docs/Web/API/Server-sent_events/Using_server-sent_events', confidence: 'alta', note: 'Límite de 6 conexiones por dominio sin HTTP/2; 100 flujos por defecto con HTTP/2.' },
  ],
}

export default lesson
