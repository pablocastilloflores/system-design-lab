import type { Lesson } from '../types'

/**
 * Módulo 05 · Fiabilidad — reescritura v2 de «Rate Limiting, Reintentos y Circuit Breakers».
 * Fuentes verificadas (dic. 2026):
 * - RFC 6585 (2012), sección 4: código HTTP 429 Too Many Requests.
 * - RFC 9110 (2022), HTTP Semantics: cabecera Retry-After (segundos o fecha; con 429, 503 y redirecciones).
 * - Google, «Site Reliability Engineering» (2016), cap. 22 «Addressing Cascading Failures»: limitar reintentos
 *   por petición, presupuesto de 60 reintentos/min por proceso, backoff exponencial aleatorio, no reintentar errores
 *   permanentes, amplificación 4 × 4 × 4 = 64 intentos con 3 capas, load shedding con 503.
 * - Marc Brooker, «Timeouts, retries, and backoff with jitter», Amazon Builders' Library (2019): reintentos «egoístas»,
 *   no reintentar errores del cliente, idempotencia antes de reintentar, jitter.
 * - David Yanacek, «Using load shedding to avoid overload», Amazon Builders' Library (2019): goodput, trabajo desperdiciado.
 * - Martin Fowler, «CircuitBreaker» (bliki, 2014), que acredita a Michael Nygard, «Release It!» (2007); estado half-open.
 */
const lesson: Lesson = {
  id: 'rate-limiting-retries',
  moduleId: '05-fiabilidad',
  levelId: 3,
  orderInModule: 10,
  template: 'v2',
  title: 'Rate Limiting, Reintentos y Circuit Breakers',
  summary:
    'Por qué un pico o un solo cliente abusivo puede tumbar a todos, y cómo defenderte por capas: límites con Token Bucket (429 + Retry-After), reintentos que no empeoran la caída (backoff + jitter + idempotencia), Circuit Breaker y Load Shedding para salvar el checkout.',
  durationMin: 13,
  difficulty: 'Intermedio',
  recommended4thSem: false,
  available: true,
  prerequisites: ['rest-y-http', 'latencia-y-rendimiento', 'balanceo-de-carga'],
  introducesTerms: [
    'Rate Limiter',
    'Retry-After',
    'Token Bucket',
    'Tormenta de reintentos',
    'Backoff',
    'Circuit Breaker',
    'Load Shedding',
    'Graceful degradation',
    'Backpressure',
  ],
  relatedChallengeIds: ['reto-reintentos-400', 'reto-load-shedding', 'audit-retry-400'],
  youWillLearn: [
    'Por qué la sobrecarga hace que el sistema trabaje más y entregue menos respuestas útiles',
    'Cómo un Rate Limiter con Token Bucket frena abusos con 429 + Retry-After, y dónde ponerlo',
    'Qué errores NO se reintentan y cómo backoff exponencial + jitter + idempotencia evitan la tormenta de reintentos',
    'Cómo un Circuit Breaker (cerrado, abierto, semiabierto) corta una dependencia rota',
    'Cómo Load Shedding y Backpressure sacrifican lo secundario para mantener vivo el checkout',
  ],
  defaultSim: {
    scenarioKind: 'shedding',
    qps: 2000,
    replicas: 3,
    cacheEnabled: true,
    cacheTtlSec: 120,
    nodeFailure: false,
    protocol: 'REST',
    loadShedding: false,
  },
  mission: {
    title: 'Mini-misión: Sobrevive al pico de ofertas sin perder el checkout',
    goalText:
      'Llegan 2,000 QPS mezclando pagos con recomendaciones y analítica. Sin bajar el tráfico, logra 0% de errores y p95 menor a 100 ms.',
    hint: 'Más réplicas o gRPC no alcanzan mientras lo secundario compita por la CPU: activa Load Shedding para rechazar temprano lo no crítico.',
    initialSim: {
      scenarioKind: 'shedding',
      qps: 2000,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 120,
      nodeFailure: false,
      protocol: 'REST',
      loadShedding: false,
    },
    levers: ['loadShedding'],
    solutionHintPatch: { loadShedding: true },
    evaluate: (p, res) => ({
      passed: p.qps >= 2000 && res.errorRatePct === 0 && res.p95LatencyMs < 100,
      progressText: `Load Shedding: ${p.loadShedding ? 'ON' : 'OFF'} · p95: ${res.p95LatencyMs} ms · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    {
      id: 'rel-1',
      shortTitle: 'El problema',
      tag: 'PROBLEMA',
      title: 'Un pico o un cliente desbocado tumba a todos',
      paragraphs: [
        'Viernes de ofertas: tu tienda recibe el doble de tráfico normal. Al mismo tiempo, el script de un cliente (o un bug del frontend que llama en bucle) dispara cientos de peticiones por segundo. Todos comparten las mismas réplicas y la misma base de datos: nadie tiene un carril reservado.',
        'Cuando la demanda supera la capacidad, las peticiones hacen fila, la latencia sube y se pasa del timeout del cliente. El servidor sigue trabajando en respuestas que ya nadie espera, y la gente pulsa «reintentar». Resultado: el sistema hace más trabajo y entrega menos respuestas útiles.',
        'Esta lección arma la defensa por capas: limitar a cada cliente, reintentar con cabeza, cortar las dependencias rotas y, si aun así no alcanza, sacrificar lo secundario para salvar el checkout.',
      ],
      why: 'Google lo llama falla en cascada: la sobrecarga de una pieza aumenta la carga de las demás hasta que caen todas (SRE Book, cap. 22, 2016). AWS lo describe como el colapso del goodput, es decir, de las respuestas correctas que llegan a tiempo para servir de algo (Amazon Builders\' Library, D. Yanacek, 2019).',
      callout: {
        kind: 'idea',
        title: 'Capacidad compartida = riesgo compartido',
        text: 'Sin límites, el cliente más ruidoso decide la experiencia de todos los demás.',
      },
      hudPills: [
        { label: 'Script en bucle', value: '800 req/s', tone: 'coral' },
        { label: 'Clientes normales', value: 'Timeouts', tone: 'amber' },
      ],
      changedNodeIds: ['api'],
      nodes: [
        { id: 'users', label: 'Clientes normales', sublabel: '2 req/s c/u', kind: 'client', x: 120, y: 125, tone: 'amber', status: 'normal' },
        { id: 'bot', label: 'Script en bucle', sublabel: '800 req/s', kind: 'client', x: 120, y: 315, tone: 'coral', status: 'hot' },
        { id: 'api', label: 'API Tienda', sublabel: 'Cola llena', kind: 'api', x: 400, y: 220, tone: 'coral', status: 'hot', badge: 'SATURADA' },
        { id: 'db', label: 'Base de Datos', sublabel: 'Queries en fila', kind: 'db', x: 650, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'users', to: 'api', type: 'request', label: 'Comprar' },
        { id: 'e2', from: 'bot', to: 'api', type: 'error', label: '800/s' },
        { id: 'e3', from: 'api', to: 'db', type: 'request', label: 'SQL' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 550, dwellMs: 120, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 700, dwellMs: 360, burst: 'fail' },
      ],
      simPreset: { scenarioKind: 'shedding', qps: 2000, replicas: 3, cacheEnabled: true, loadShedding: false },
    },
    {
      id: 'rel-2',
      shortTitle: 'Rate limiting',
      tag: 'SOLUCIÓN',
      title: 'Rate limiting: el portero que responde 429',
      paragraphs: [
        'Un Rate Limiter cuenta cuántas peticiones hace cada cliente (por API key, usuario o IP) en una ventana de tiempo. Si se pasa del límite, lo rechaza en la puerta con HTTP 429 Too Many Requests, definido en el RFC 6585 (2012), antes de gastar CPU o consultas a la base de datos.',
        'La respuesta 429 puede incluir la cabecera Retry-After (RFC 9110, 2022) con los segundos que el cliente debe esperar. Así un cliente bien hecho sabe cuándo volver, en lugar de adivinar e insistir.',
        '¿Dónde se aplica? Lo más común es en el borde (balanceador, gateway o CDN) para frenar el exceso antes de que entre. Un segundo límite dentro del servicio protege operaciones caras, como exportar un reporte. Con varias réplicas, el contador debe ser compartido, típicamente en Redis con operaciones atómicas.',
      ],
      whenNotToUse: 'No es tu única defensa contra un ataque distribuido: miles de IPs distintas, cada una bajo su límite, suman igual una avalancha; ahí se necesitan protecciones de red en el borde. Y un límite por IP castiga a quienes comparten IP (una universidad, una oficina): prefiere limitar por usuario o API key cuando puedas identificarlos.',
      hudPills: [
        { label: 'Exceso', value: '429 Too Many Requests', tone: 'coral' },
        { label: 'Pista al cliente', value: 'Retry-After: 30', tone: 'amber' },
      ],
      changedNodeIds: ['lb'],
      nodes: [
        { id: 'user', label: 'Usuario normal', sublabel: '2 req/s', kind: 'client', x: 120, y: 125, tone: 'olive', status: 'normal' },
        { id: 'bot', label: 'Script abusivo', sublabel: '800 req/s', kind: 'client', x: 120, y: 315, tone: 'coral', status: 'hot' },
        { id: 'lb', label: 'Rate Limiter', sublabel: 'Contador en Redis', kind: 'lb', x: 385, y: 220, tone: 'amber', status: 'highlighted', badge: 'LÍMITE' },
        { id: 'api', label: 'API protegida', sublabel: 'Tráfico sano', kind: 'api', x: 640, y: 170, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'user', to: 'lb', type: 'request', label: 'Permitido' },
        { id: 'e2', from: 'lb', to: 'api', type: 'response', label: '200 OK' },
        { id: 'e3', from: 'bot', to: 'lb', type: 'error', label: '800/s' },
        { id: 'e4', from: 'lb', to: 'bot', type: 'error', label: '429 + Retry-After' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 240, burst: 'ok' },
        { edgeId: 'e3', durationMs: 550, dwellMs: 120, parallelWithPrev: true },
        { edgeId: 'e4', durationMs: 550, dwellMs: 320, burst: 'fail' },
      ],
    },
    {
      id: 'rel-3',
      shortTitle: 'Token Bucket',
      tag: 'TÉCNICA',
      title: 'Token Bucket: ráfagas sí, abuso no',
      paragraphs: [
        'El algoritmo más usado para decidir es el Token Bucket: cada cliente tiene un balde con capacidad para, digamos, 20 fichas, que se recarga a ritmo fijo (por ejemplo, 5 fichas por segundo). Cada petición gasta una ficha. Si el balde está vacío, la respuesta es 429.',
        'Su gracia es que tolera ráfagas cortas: un usuario que abre la app y dispara 10 peticiones juntas pasa sin problema, porque tenía fichas ahorradas. En cambio, un script que pide sin parar vacía el balde en segundos y queda limitado al ritmo de recarga.',
        'Los números de este ejemplo (20 de capacidad, 5 por segundo) son didácticos: los límites reales salen de medir tu capacidad y el uso normal de tus clientes.',
      ],
      commonMistake: 'Guardar el contador en la memoria de cada réplica. Con 4 réplicas detrás del balanceador, cada una cuenta por separado y el cliente obtiene, en la práctica, hasta 4 veces el límite. Usa un contador compartido (Redis con operaciones atómicas) o acepta esa imprecisión de forma consciente.',
      infoCard: {
        title: 'Token Bucket (ejemplo didáctico)',
        rows: [
          { label: 'Capacidad', value: '20 fichas' },
          { label: 'Recarga', value: '+5 fichas / s' },
          { label: 'Ráfaga de 10 al abrir la app', value: '200 OK', highlight: 'good' },
          { label: 'Script a 800 req/s', value: '429 tras ~20', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Balde', value: '20 fichas', tone: 'olive' },
        { label: 'Recarga', value: '+5 / s', tone: 'blue' },
      ],
      changedNodeIds: ['bucket'],
      nodes: [
        { id: 'client', label: 'App móvil', sublabel: 'Ráfaga al abrir', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
        { id: 'bucket', label: 'Token Bucket', sublabel: '20 fichas · +5/s', kind: 'lb', x: 400, y: 220, tone: 'olive', status: 'highlighted', badge: '10/20' },
        { id: 'api', label: 'API', sublabel: 'Atiende lo permitido', kind: 'api', x: 650, y: 220, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'bucket', type: 'request', label: 'Ráfaga ×10' },
        { id: 'e2', from: 'bucket', to: 'api', type: 'response', label: 'Gasta fichas' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 180 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 360, burst: 'ok' },
      ],
    },
    {
      id: 'rel-4',
      shortTitle: 'Tormenta de reintentos',
      tag: 'PROBLEMA',
      title: 'Reintentos que empeoran todo',
      paragraphs: [
        'Reintentar parece inofensivo: si falló, pruebo de nuevo. Pero cuando el servidor falla porque está sobrecargado, cada reintento es carga extra en el peor momento. Miles de clientes haciendo lo mismo crean una tormenta de reintentos que impide que el sistema se recupere.',
        'El efecto se multiplica por capas. El SRE Book de Google (cap. 22, 2016) muestra que si tres capas reintentan 3 veces cada una (4 intentos por capa), una sola acción del usuario puede convertirse en 4 × 4 × 4 = 64 intentos sobre la base de datos.',
        'Primera regla: no reintentes lo que va a fallar igual. Un 400 (petición mal formada) o un 403 (sin permiso) devolverán lo mismo 100 veces. Reintenta solo fallos transitorios: 503, timeouts o un conflicto de serialización de PostgreSQL (SQLSTATE 40001). Un 429 se reintenta, pero solo después de esperar lo que indica Retry-After.',
      ],
      why: 'AWS lo resume así: reintentar es «egoísta», porque gasta más tiempo del servidor para subir la probabilidad de éxito de un cliente. Si todos lo hacen a la vez durante una sobrecarga, la carga nunca baja (M. Brooker, Amazon Builders\' Library, 2019).',
      commonMistake: 'Envolver toda llamada en un bucle de 5 intentos sin mirar el código de estado. Es el helper «resiliente» que la auditoría IA de este módulo te pide desarmar: convierte cada 400 en 5 peticiones inútiles y multiplica la carga justo cuando el servidor está peor.',
      hudPills: [
        { label: '3 capas × 4 intentos', value: '64 intentos', tone: 'coral' },
        { label: 'HTTP 400', value: 'Nunca reintentar', tone: 'amber' },
      ],
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Clientes SDK', sublabel: 'Reintentan todo', kind: 'client', x: 120, y: 220, tone: 'coral', status: 'hot' },
        { id: 'api', label: 'API Pagos', sublabel: 'Sobrecargada', kind: 'api', x: 400, y: 220, tone: 'coral', status: 'hot', badge: '×64' },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Recibe la ola', kind: 'db', x: 650, y: 220, tone: 'lavender', status: 'hot' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'error', label: '5× retry en 400' },
        { id: 'e2', from: 'api', to: 'db', type: 'error', label: 'Ola de queries' },
        { id: 'e3', from: 'api', to: 'client', type: 'error', label: '503' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 160, burst: 'fail' },
        { edgeId: 'e3', durationMs: 600, dwellMs: 320, burst: 'fail' },
      ],
    },
    {
      id: 'rel-5',
      shortTitle: 'Backoff + jitter',
      tag: 'TÉCNICA',
      title: 'Backoff exponencial + jitter + idempotencia',
      paragraphs: [
        'Cuando un error sí merece reintento, usa Backoff exponencial: espera cada vez más (100 ms, 200 ms, 400 ms, 800 ms…), con un tope de intentos y de espera máxima. Así le das tiempo al servidor para recuperarse en lugar de golpearlo de inmediato.',
        'Si todos los clientes fallaron en el mismo segundo y usan los mismos tiempos, volverán juntos en el mismo segundo. El jitter suma azar a cada espera (por ejemplo, un valor aleatorio entre 0 y el tiempo calculado) para repartir los reintentos y deshacer la ola sincronizada.',
        'Ponle además un presupuesto: el SRE Book sugiere limitar los reintentos por petición y por proceso (su ejemplo: no más de 60 por minuto; si se agotan, fallar sin reintentar). Y reintenta en una sola capa, no en todas.',
        'Antes de reintentar algo que escribe (un cobro, un pedido) la operación necesita Idempotencia: el cliente envía una clave única por operación y el servidor, si ya la procesó, devuelve el mismo resultado en vez de cobrar dos veces. Un timeout no te dice si el cobro alcanzó a ocurrir.',
      ],
      whenNotToUse: 'En pantallas donde una persona espera la respuesta, no encadenes reintentos que sumen 30 segundos: es mejor fallar rápido con un mensaje claro. Y no reintentes una escritura que no sea idempotente: arriesgas duplicar el efecto.',
      infoCard: {
        title: 'Política de reintentos',
        rows: [
          { label: '400 / 403 / 404', value: 'No reintentar', highlight: 'bad' },
          { label: '429', value: 'Esperar Retry-After', highlight: 'warn' },
          { label: '503 / timeout', value: 'Backoff + jitter', highlight: 'good' },
          { label: 'POST sin clave de idempotencia', value: 'No reintentar', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Espera', value: '100 → 200 → 400 ms + azar', tone: 'olive' },
        { label: 'Escrituras', value: 'Clave de idempotencia', tone: 'blue' },
      ],
      changedNodeIds: ['api'],
      nodes: [
        { id: 'c1', label: 'Cliente A', sublabel: 'Espera 230 ms', kind: 'client', x: 120, y: 125, tone: 'amber', status: 'normal' },
        { id: 'c2', label: 'Cliente B', sublabel: 'Espera 610 ms', kind: 'client', x: 120, y: 315, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Pagos', sublabel: 'Se recupera', kind: 'api', x: 420, y: 220, tone: 'olive', status: 'highlighted', badge: 'IDEMPOTENTE' },
        { id: 'db', label: 'PostgreSQL', sublabel: '1 cobro por clave', kind: 'db', x: 660, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'c1', to: 'api', type: 'request', label: 'Reintento 1' },
        { id: 'e2', from: 'c2', to: 'api', type: 'request', label: 'Reintento 1' },
        { id: 'e3', from: 'api', to: 'db', type: 'response', label: 'Misma clave' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 260 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 260 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 360, burst: 'ok' },
      ],
    },
    {
      id: 'rel-6',
      shortTitle: 'Circuit Breaker',
      tag: 'TÉCNICA',
      title: 'Circuit Breaker: el disyuntor de tu arquitectura',
      paragraphs: [
        'Si la pasarela de pagos externa tarda 30 s y falla casi siempre, cada llamada deja un hilo de tu API esperando. En minutos se agotan hilos y conexiones, y tu API cae aunque su propio código esté bien. Así se propaga una falla en cascada.',
        'El Circuit Breaker envuelve esa llamada y cuenta los fallos. Cerrado: las llamadas pasan normal. Abierto: tras superar un umbral de fallos, corta las llamadas durante un tiempo y responde al instante con un error o con un plan B (fallback), como un dato en caché o «pago en revisión».',
        'Semiabierto: pasado ese tiempo, deja pasar unas pocas llamadas de prueba. Si salen bien, vuelve a cerrado; si fallan, regresa a abierto. Así la dependencia se recupera sin recibir de golpe todo el tráfico acumulado.',
      ],
      why: 'Lo popularizó Michael Nygard en su libro Release It! (2007) para evitar fallas catastróficas en cascada; Martin Fowler lo explicó en 2014 con sus tres estados. Copia la idea del disyuntor eléctrico de tu casa: mejor cortar a tiempo que quemar toda la instalación.',
      whenNotToUse: 'Los errores del cliente (400, 403) no deben contar para abrir el circuito: no indican que la dependencia esté enferma. Y en una llamada local en memoria, sin red de por medio, el breaker solo agrega complejidad.',
      commonMistake: 'Poner un breaker sin timeouts. Si cada llamada espera 30 s antes de contar como fallo, el breaker reacciona tarde y los hilos ya se agotaron. Primero timeouts cortos; luego, el breaker.',
      infoCard: {
        title: 'Los 3 estados',
        rows: [
          { label: 'Cerrado', value: 'Llamadas normales', highlight: 'good' },
          { label: 'Abierto', value: 'Corta y responde rápido', highlight: 'bad' },
          { label: 'Semiabierto', value: 'Pocas llamadas de prueba', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Estado', value: 'ABIERTO (protegiendo)', tone: 'amber' },
        { label: 'Efecto', value: 'Evita la cascada', tone: 'olive' },
      ],
      changedNodeIds: ['cb'],
      nodes: [
        { id: 'api', label: 'API Pedidos', sublabel: 'Sigue viva', kind: 'api', x: 135, y: 220, tone: 'blue', status: 'normal' },
        { id: 'cb', label: 'Circuit Breaker', sublabel: 'Circuito ABIERTO', kind: 'lb', x: 390, y: 220, tone: 'amber', status: 'highlighted', badge: 'OPEN' },
        { id: 'ext', label: 'Pasarela externa', sublabel: 'Lenta / caída', kind: 'service', x: 645, y: 220, tone: 'coral', status: 'down', badge: 'DOWN ×' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'cb', type: 'request', label: 'Cobrar' },
        { id: 'e2', from: 'cb', to: 'api', type: 'response', label: 'Fallback rápido' },
        { id: 'e3', from: 'cb', to: 'ext', type: 'error', label: 'Cortado', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 380, burst: 'ok' },
      ],
    },
    {
      id: 'rel-7',
      shortTitle: 'Load Shedding',
      tag: 'SOLUCIÓN',
      title: 'Load Shedding y Backpressure: salvar el checkout',
      paragraphs: [
        'Aun con límites por cliente, un pico legítimo (miles de compradores reales) puede superar tu capacidad total. El Load Shedding decide qué soltar: rechaza temprano y barato el tráfico de baja prioridad (recomendaciones, analítica) con un 503 rápido, para que el checkout y el login sigan funcionando.',
        'Rechazar en la puerta cuesta casi nada; atender a medias y fallar por timeout gasta CPU y no le sirve a nadie. A esto se le llama Graceful degradation: la tienda sigue vendiendo aunque el carrusel de recomendaciones diga «no disponible por ahora».',
        'El Backpressure es la misma idea hacia atrás: cuando un consumidor no da abasto, le avisa al productor que baje el ritmo (filas con tamaño máximo, rechazos explícitos) en lugar de acumular trabajo en una fila infinita que se come la memoria.',
      ],
      why: 'El SRE Book (cap. 22, 2016) recomienda soltar carga al acercarse a la sobrecarga, por ejemplo con un 503 cuando las peticiones en curso superan un límite. AWS agrega que, bajo sobrecarga, lo peor es desperdiciar trabajo en peticiones cuyo cliente ya se rindió (Amazon Builders\' Library, 2019).',
      whenNotToUse: 'Si tu sistema casi nunca pasa de la mitad de su capacidad, o todo el tráfico es igual de crítico, priorizar no aporta mucho: primero mide y escala. Soltar carga es para picos, no para tapar falta crónica de capacidad.',
      commonMistake: 'Clasificar mal las prioridades y soltar, como si fueran secundarios, el login o las notificaciones de pago del banco. Haz explícita la lista de rutas críticas y pruébala antes del pico.',
      hudPills: [
        { label: 'Prioridad 1', value: 'Checkout + login', tone: 'olive' },
        { label: 'Se suelta primero', value: 'Recomendaciones', tone: 'amber' },
      ],
      changedNodeIds: ['gw'],
      nodes: [
        { id: 'crowd', label: 'Pico de ofertas', sublabel: '2,000 req/s', kind: 'client', x: 110, y: 220, tone: 'amber', status: 'normal' },
        { id: 'gw', label: 'Gateway', sublabel: 'Prioriza rutas', kind: 'lb', x: 330, y: 220, tone: 'olive', status: 'highlighted', badge: 'SHEDDING' },
        { id: 'checkout', label: 'API Checkout', sublabel: 'Crítico', kind: 'api', x: 575, y: 130, tone: 'olive', status: 'highlighted' },
        { id: 'recs', label: 'Recomendaciones', sublabel: 'Degradado', kind: 'service', x: 575, y: 315, tone: 'neutral', status: 'dimmed' },
      ],
      edges: [
        { id: 'e1', from: 'crowd', to: 'gw', type: 'request', label: 'Pico' },
        { id: 'e2', from: 'gw', to: 'checkout', type: 'response', label: 'Prio 1' },
        { id: 'e3', from: 'gw', to: 'recs', type: 'event', label: '503 rápido', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 300, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, parallelWithPrev: true },
      ],
      simPreset: { scenarioKind: 'shedding', qps: 2000, loadShedding: true },
    },
    {
      id: 'rel-8',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Defensa en capas: de afuera hacia adentro',
      paragraphs: [
        'Ninguna defensa basta sola. Se apilan: el límite frena al abusivo, la política de reintentos evita que los clientes empeoren la caída, el breaker aísla dependencias rotas y el shedding protege lo crítico cuando el pico es legítimo.',
      ],
      recapTable: {
        headers: ['Defensa', 'Qué evita', 'Regla práctica', 'Fuente'],
        rows: [
          ['Rate Limiter + Token Bucket', 'Que un cliente acapare la capacidad', '429 + Retry-After en el borde; contador compartido entre réplicas', 'RFC 6585 (2012); RFC 9110 (2022)'],
          ['No reintentar 4xx', 'Tormenta de reintentos inútiles', 'Reintentar solo 503, timeouts o 40001; el 429, tras Retry-After', 'Amazon Builders\' Library, Brooker (2019)'],
          ['Backoff + jitter + presupuesto', 'Olas sincronizadas y amplificación ×64', 'Tope de intentos, una sola capa reintenta, Idempotencia en escrituras', 'Google SRE Book, cap. 22 (2016)'],
          ['Circuit Breaker', 'Falla en cascada por una dependencia lenta', 'Timeouts cortos + cerrado/abierto/semiabierto + fallback', 'Nygard, Release It! (2007); Fowler (2014)'],
          ['Load Shedding + Backpressure', 'Colapso total en un pico legítimo', 'Soltar temprano lo secundario para salvar checkout y login', 'SRE Book, cap. 22; Yanacek (2019)'],
        ],
      },
      hudPills: [{ label: 'Objetivo', value: 'Degradarse, no caerse', tone: 'olive' }],
      nodes: [
        { id: 'lb', label: 'Rate Limiter', sublabel: 'Frena el exceso', kind: 'lb', x: 175, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'api', label: 'Backend resiliente', sublabel: 'Breaker + shedding', kind: 'api', x: 525, y: 220, tone: 'blue', status: 'normal' },
      ],
      edges: [{ id: 'e1', from: 'lb', to: 'api', type: 'response', label: 'Tráfico limpio' }],
      sequence: [{ edgeId: 'e1', durationMs: 850, dwellMs: 380, burst: 'ok' }],
    },
  ],
}

export default lesson
