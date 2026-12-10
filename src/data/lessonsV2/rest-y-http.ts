import type { Lesson } from '../types'

/**
 * Módulo 02 · Comunicación — reescritura v2 de `rest-y-http` (primera lección del módulo, orden 10).
 * Solo se apoya en el módulo 01 (cómo viaja una petición, latencia, QPS). Versionado, deprecación,
 * paginación y API Gateway los enseña `api-gateway-versionado` (orden 35): aquí solo se anuncian.
 * Fuentes: ver `references` (visibles para el alumno).
 */
const lesson: Lesson = {
  id: 'rest-y-http',
  moduleId: '02-comunicacion',
  levelId: 1,
  orderInModule: 10,
  template: 'v2',
  title: 'REST y HTTP en la práctica',
  summary:
    'El idioma común de la web: recursos y verbos, códigos de estado que dicen la verdad, por qué una API sin estado escala, cómo evitar el doble cobro cuando alguien toca «Pagar» dos veces y cómo reutilizar respuestas con Cache-Control y ETag.',
  durationMin: 12,
  difficulty: 'Principiante',
  recommended4thSem: true,
  available: true,
  prerequisites: ['como-viaja-una-peticion'],
  introducesTerms: ['REST', 'CRUD', 'Stateless', 'JWT', 'Idempotencia', 'Idempotency-Key', 'Cache-Control', 'ETag'],
  relatedChallengeIds: ['audit-retry-400', 'reto-reintentos-400'],
  youWillLearn: [
    'Cómo diseñar endpoints orientados a recursos y qué verbo HTTP usar para cada operación',
    'Qué código de estado devolver en cada caso (y por qué 200 con un error adentro es una trampa)',
    'Qué significa que una API sea sin estado (Stateless) y por qué eso permite agregar servidores',
    'Qué es la idempotencia y cómo una Idempotency-Key evita el doble cobro al reintentar',
    'Cómo reutilizar respuestas con Cache-Control y validarlas con ETag y 304 Not Modified',
  ],
  defaultSim: {
    scenarioKind: 'general',
    qps: 500,
    replicas: 2,
    cacheEnabled: true,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'REST',
  },
  mission: {
    title: 'Mini-misión: Viernes de promoción con un servidor caído',
    goalText:
      'Llegan 900 peticiones por segundo, casi todas GET /menu. Con la caída de 1 nodo activa y sin bajar el tráfico, logra 0% de errores y una latencia p95 menor a 120 ms usando REST.',
    hint: 'Dos ideas de la lección: una API sin estado permite sumar copias del servidor (¿cuántas quedan sanas si cae una?) y las lecturas GET repetidas se pueden reutilizar con caché.',
    initialSim: {
      scenarioKind: 'general',
      qps: 900,
      replicas: 1,
      cacheEnabled: false,
      cacheTtlSec: 60,
      nodeFailure: true,
      protocol: 'REST',
    },
    solutionHintPatch: { replicas: 3, cacheEnabled: true },
    evaluate: (p, res) => ({
      passed: p.nodeFailure && p.qps >= 900 && p.protocol === 'REST' && res.errorRatePct === 0 && res.p95LatencyMs < 120,
      progressText: `Caída: ${p.nodeFailure ? 'activa' : 'apagada (debe seguir activa)'} · Réplicas sanas: ${res.healthyReplicas} · Caché: ${p.cacheEnabled ? 'ON' : 'OFF'} · p95: ${res.p95LatencyMs} ms (meta < 120) · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'rest-1',
      shortTitle: 'Recursos',
      tag: 'CONTEXTO',
      title: 'REST: sustantivos en la URL, verbos en HTTP',
      paragraphs: [
        'Ya sabes cuánto tráfico llega; ahora, ¿en qué idioma hablan cliente y servidor? Recuerda el GET /menu de «Cómo viaja una petición»: la app de comida pedía el menú con esa línea. Ese idioma es HTTP, y la forma más común de organizarlo es REST.',
        'Piensa en una biblioteca: cada libro tiene un lugar fijo en el estante y con cualquier libro haces las mismas pocas cosas: consultarlo, agregar uno nuevo, corregirlo o retirarlo. REST organiza una API igual: cada cosa de tu negocio es un recurso con su propia URL (/pedidos, /pedidos/42) y el verbo HTTP dice qué quieres hacer con ella.',
        'Las cuatro operaciones básicas sobre datos, CRUD (crear, leer, actualizar y borrar), quedan así: POST /pedidos crea, GET /pedidos/42 lee, PUT o PATCH /pedidos/42 actualiza y DELETE /pedidos/42 borra. La diferencia entre los dos de en medio: PUT reemplaza el recurso completo y PATCH cambia solo los campos que envías.',
        'Roy Fielding describió REST en su tesis doctoral (2000) a partir de lo que hacía funcionar a la web: una interfaz uniforme. Como todos usan los mismos verbos y los mismos códigos de respuesta, cualquier programa que hable HTTP (un navegador, curl, una app o un asistente de IA) entiende tu API sin leer un manual gigante.',
      ],
      why: 'Antes de que REST se popularizara, muchas APIs eran listas de funciones con nombres inventados (/crearUsuarioNuevo, /obtenerPedidosDelCliente) montadas sobre HTTP: cada una era un idioma distinto. Usar recursos y los verbos que HTTP ya define permite que navegadores e intermediarios distingan qué peticiones solo leen y cuáles cambian algo.',
      callout: {
        kind: 'idea',
        title: 'Regla simple',
        text: 'URL = qué cosa (/pedidos/42). Método = qué hacer (GET, POST, PUT, PATCH, DELETE). Código de estado = qué pasó (201, 404, 500).',
      },
      hudPills: [
        { label: 'Formato', value: 'JSON legible', tone: 'blue' },
        { label: 'Verbos', value: 'GET · POST · PUT · PATCH · DELETE', tone: 'olive' },
      ],
      diagramNote: 'El cliente crea un pedido con POST sobre el recurso /pedidos y recibe 201 Created con el id nuevo',
      changedNodeIds: ['api'],
      nodes: [
        {
          id: 'client',
          label: 'Cliente Web',
          sublabel: 'POST /pedidos',
          kind: 'client',
          x: 125,
          y: 225,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Envía el pedido en JSON usando el verbo POST sobre el recurso /pedidos.',
            analogy: 'Llenar la ficha de «nuevo préstamo» en la biblioteca: no inventas el trámite, usas el de siempre.',
            samplePayload: 'POST /pedidos { "platoId": 7, "qty": 2 }',
          },
        },
        {
          id: 'api',
          label: 'API REST',
          sublabel: 'Router HTTP',
          kind: 'api',
          x: 395,
          y: 225,
          tone: 'blue',
          status: 'highlighted',
          badge: '201 Created',
          inspector: {
            role: 'Valida el JSON, guarda el pedido y responde 201 Created con la URL del recurso nuevo.',
            samplePayload: 'HTTP/1.1 201 Created · Location: /pedidos/42',
          },
        },
        {
          id: 'db',
          label: 'Base de Datos',
          sublabel: 'Tabla pedidos',
          kind: 'db',
          x: 655,
          y: 225,
          tone: 'lavender',
          status: 'normal',
          inspector: {
            role: 'Inserta la fila en la tabla pedidos y devuelve el id generado.',
            samplePayload: 'INSERT INTO pedidos (plato_id, qty) VALUES (7, 2) RETURNING id;',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'POST /pedidos' },
        { id: 'e2', from: 'api', to: 'db', type: 'request', label: 'INSERT' },
        { id: 'e3', from: 'api', to: 'client', type: 'response', label: '201 Created' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 820, dwellMs: 220 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 280 },
        { edgeId: 'e3', durationMs: 820, dwellMs: 420, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'rest-2',
      shortTitle: 'Códigos',
      tag: 'CLAVE',
      title: 'Códigos de estado: qué pasó, en tres dígitos',
      paragraphs: [
        'Cada respuesta HTTP trae un código de estado de tres dígitos, y el primero ya dice casi todo (RFC 9110, sección 15): 2xx salió bien; 3xx busca en otro lado o usa la copia que ya tienes; 4xx el error es de quien pidió (repetir igual no sirve); 5xx el error es del servidor (quizás funcione más tarde).',
        'Los que más usarás: 200 OK; 201 Created (creaste algo y su URL va en la cabecera Location); 204 No Content (éxito sin cuerpo); 400 Bad Request (petición mal formada); 404 Not Found; 409 Conflict (choca con el estado actual, como reservar un asiento ya tomado) y 422 Unprocessable Content (bien escrita, pero los datos no tienen sentido).',
        'Dos que se confunden: 401 significa «no sé quién eres» (falta la credencial o no es válida) y 403, «sé quién eres, pero no tienes permiso». Del lado del servidor, 500 es un error inesperado de tu código y 503, que está sobrecargado o en mantenimiento por un rato. Y 429 Too Many Requests (RFC 6585) avisa que el cliente envió demasiadas peticiones.',
      ],
      why: 'Los códigos de tres dígitos son anteriores a la web: aparecen en protocolos de ARPANET desde 1972 (RFC 354), pasaron a FTP y al correo electrónico (RFC 821, 1982), y Tim Berners-Lee los adoptó para HTTP (RFC 1945, 1996). La ventaja del esquema es que un programa, sin leer el mensaje, sabe con el primer dígito si debe seguir, corregir o reintentar.',
      commonMistake:
        'Responder 200 OK con { "error": "pedido no encontrado" } en el cuerpo. Los navegadores, los reintentos automáticos y las gráficas de monitoreo solo miran el código: contarán ese fallo como un éxito. Si falló, usa un 4xx o un 5xx y explica el detalle en el cuerpo.',
      infoCard: {
        title: '¿De quién es la culpa?',
        rows: [
          { label: '2xx', value: 'Todo bien', highlight: 'good' },
          { label: '4xx', value: 'Del cliente: corregir, no repetir', highlight: 'warn' },
          { label: '5xx', value: 'Del servidor: puede reintentarse', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Datos inválidos', value: '422', tone: 'amber' },
        { label: 'Sin permiso', value: '401 vs 403', tone: 'coral' },
      ],
      diagramNote: 'El servidor rechaza un pedido con cantidad negativa: es un error del cliente, así que responde 422 y no 200',
      changedNodeIds: ['api'],
      nodes: [
        {
          id: 'client',
          label: 'App',
          sublabel: 'qty: -3',
          kind: 'client',
          x: 145,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Envía un pedido con una cantidad imposible. Necesita saber, por el código, que el error es suyo.',
            samplePayload: 'POST /pedidos { "platoId": 7, "qty": -3 }',
          },
        },
        {
          id: 'api',
          label: 'API REST',
          sublabel: 'Valida los datos',
          kind: 'api',
          x: 520,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: '422',
          inspector: {
            role: 'Rechaza la petición con un código 4xx y un cuerpo que explica qué campo está mal.',
            analogy: 'La ventanilla que te devuelve el formulario marcado en rojo: no es culpa del banco, corrige y vuelve.',
            samplePayload: 'HTTP/1.1 422 Unprocessable Content { "campo": "qty", "error": "debe ser > 0" }',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'POST qty:-3' },
        { id: 'e2', from: 'api', to: 'client', type: 'error', label: '422 + detalle' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'rest-3',
      shortTitle: 'Stateless',
      tag: 'SOLUCIÓN',
      title: 'Sin estado: cada petición trae todo lo que necesita',
      paragraphs: [
        'Imagina un cajero de banco que recuerda de memoria lo que le dijiste ayer. Si mañana te atiende otro cajero, tienes que empezar de cero. Un servidor que guarda tu sesión solo en su propia memoria RAM tiene el mismo problema: únicamente él te «conoce».',
        'En una API Stateless (sin estado), cada petición trae todo lo que el servidor necesita para atenderla, incluida tu credencial. Lo típico es un token firmado en la cabecera Authorization, por ejemplo un JWT: un texto con tus datos (quién eres, cuándo vence) más una firma que el servidor comprueba sin consultar a nadie.',
        'La ventaja: el repartidor de tráfico que está delante de tus servidores (lo verás en la lección de balanceo de carga) puede mandar tu clic 1 al servidor A y tu clic 2 al servidor B, y ambos responden igual. Si A se cae, nadie pierde su sesión, y para atender más tráfico basta con agregar copias idénticas del servidor.',
      ],
      why: 'Fielding incluyó «sin estado» entre las restricciones de REST (tesis, 2000, sección 5.1.3) porque cada petición se entiende sola (visibilidad), es más fácil recuperarse de fallos parciales (fiabilidad) y el servidor libera recursos rápido (escalabilidad). El precio, que él mismo señala: cada petición repite datos, como el token, y ocupa algo más de red.',
      commonMistake:
        'Creer que «sin estado» significa «sin datos». El carrito, el pedido o la lista de sesiones activas siguen existiendo, pero viven en la base de datos o en un almacén compartido por todos los servidores. Lo prohibido es que algo importante viva SOLO en la RAM de una copia del servidor.',
      whatChanged: [
        { type: '+', text: 'Cada petición incluye Authorization: Bearer <token>' },
        { type: '+', text: 'Cualquier copia del servidor puede responder' },
        { type: '-', text: 'Sesiones guardadas solo en la RAM de un servidor' },
      ],
      hudPills: [
        { label: 'Sesión en RAM local', value: 'Ninguna', tone: 'olive' },
        { label: 'Más tráfico', value: 'Agrega copias', tone: 'blue' },
      ],
      diagramNote: 'Dos clics del mismo usuario llegan a servidores distintos y ambos responden, porque el token viaja en cada petición',
      changedNodeIds: ['api1', 'api2'],
      simPreset: { qps: 500, replicas: 2, cacheEnabled: true, nodeFailure: true, protocol: 'REST' },
      nodes: [
        {
          id: 'client',
          label: 'Cliente',
          sublabel: 'Token en cada petición',
          kind: 'client',
          x: 115,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Adjunta su token firmado en la cabecera Authorization de cada petición.',
            samplePayload: 'GET /pedidos/42 · Authorization: Bearer eyJhbGciOi…',
          },
        },
        { id: 'lb', label: 'Balanceador', sublabel: 'Reparte libremente', kind: 'lb', x: 325, y: 220, tone: 'olive', status: 'normal' },
        {
          id: 'api1',
          label: 'API #1',
          sublabel: 'Sin sesión local',
          kind: 'api',
          x: 565,
          y: 125,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Verifica la firma del token y atiende la petición sin recordar nada de la anterior.',
            analogy: 'Un cajero que no necesita conocerte: le basta con revisar tu identificación cada vez.',
          },
        },
        { id: 'api2', label: 'API #2', sublabel: 'Sin sesión local', kind: 'api', x: 565, y: 315, tone: 'blue', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'lb', type: 'request', label: 'Token' },
        { id: 'e2', from: 'lb', to: 'api1', type: 'request', label: 'Clic 1' },
        { id: 'e3', from: 'lb', to: 'api2', type: 'request', label: 'Clic 2' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 740, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 740, dwellMs: 280, burst: 'ok' },
        { edgeId: 'e3', durationMs: 740, dwellMs: 280, burst: 'ok', parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'rest-4',
      shortTitle: 'Doble clic',
      tag: 'PROBLEMA',
      title: 'El doble clic en «Pagar»: idempotencia e Idempotency-Key',
      paragraphs: [
        'Tocas «Pagar», el Wi-Fi falla y la app no recibe respuesta. ¿Se cobró o no? La app no puede saberlo: quizás la petición nunca llegó, o quizás el servidor cobró y lo que se perdió fue la respuesta. Si la app reintenta el POST /pagos a ciegas (o si tú tocas el botón otra vez), te puede cobrar dos veces.',
        'La propiedad que buscamos es la Idempotencia: repetir la misma operación una, dos o diez veces deja el mismo efecto que hacerla una vez. RFC 9110 (sección 9.2.2) declara idempotentes a GET, HEAD, OPTIONS, TRACE, PUT y DELETE: borrar el pedido 42 dos veces lo deja igual de borrado. POST y PATCH no lo garantizan: dos POST /pagos son dos pagos.',
        'Para volver idempotente un POST, el cliente genera una clave única por intención de pago (por ejemplo, un UUID v4) y la envía en la cabecera Idempotency-Key. El servidor guarda la clave junto con la respuesta; si llega un reintento con la misma clave, devuelve el recibo guardado sin volver a cobrar. Stripe acepta esta cabecera en todos sus POST.',
        'El borrador del IETF que estandariza la cabecera (draft-09, noviembre de 2026; aún no es RFC) cubre los casos raros: si el reintento llega mientras el original sigue en proceso, 409 Conflict; si llega la misma clave con un cuerpo distinto, 422, porque reutilizar la clave para otra operación es un error del cliente.',
      ],
      why: 'Las redes móviles pierden respuestas todo el tiempo y reintentar es la única forma de que una app sea confiable. Sin idempotencia, cada reintento de un POST es una apuesta. Por eso las APIs de pago, como Stripe, aceptan una clave de idempotencia y guardan cada clave al menos 24 horas.',
      commonMistake:
        'Generar una clave nueva en cada reintento. El servidor ve dos pagos distintos y la protección no sirve. La clave nace una vez, cuando el usuario decide pagar, y se repite en todos los reintentos de ESA intención. Para un segundo pago real, clave nueva.',
      callout: {
        kind: 'warning',
        title: 'Guarda la clave y el cobro juntos',
        text: 'Registra la clave y el resultado del cobro en la misma transacción de la base de datos. Si los guardas en pasos separados, una caída entre ambos vuelve a abrir la puerta al doble cobro (lo verás a fondo en el Nivel 3, cuando el cobro tenga que avisar a otros servicios).',
      },
      hudPills: [
        { label: 'Reintento', value: 'Misma clave → mismo recibo', tone: 'olive' },
        { label: 'Cobros', value: '1, no 2', tone: 'amber' },
      ],
      diagramNote: 'El reintento llega con la misma clave: la API la encuentra registrada y devuelve el recibo original sin cobrar otra vez',
      changedNodeIds: ['keys'],
      nodes: [
        {
          id: 'client',
          label: 'App Móvil',
          sublabel: 'Reintenta el pago',
          kind: 'client',
          x: 125,
          y: 225,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'No recibió respuesta y reintenta el mismo pago con la misma clave.',
            samplePayload: 'POST /pagos · Idempotency-Key: 8e03978e-40d5-43e8-bc93-6894a57f9324',
          },
        },
        {
          id: 'api',
          label: 'API Pagos',
          sublabel: 'Revisa la clave',
          kind: 'api',
          x: 395,
          y: 225,
          tone: 'blue',
          status: 'highlighted',
          badge: '1 COBRO',
          inspector: {
            role: 'Antes de cobrar busca la clave; si ya existe, responde lo mismo que la primera vez.',
            analogy: 'El talonario numerado de un recibo: si te piden el recibo 0815 dos veces, entregas una copia, no cobras de nuevo.',
          },
        },
        {
          id: 'keys',
          label: 'Tabla de claves',
          sublabel: 'clave → recibo',
          kind: 'db',
          x: 645,
          y: 155,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Guarda cada clave con la respuesta original para poder repetirla en los reintentos.',
            samplePayload: 'SELECT respuesta FROM claves WHERE clave = $1;',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Misma clave' },
        { id: 'e2', from: 'api', to: 'keys', type: 'request', label: '¿Ya existe?' },
        { id: 'e3', from: 'api', to: 'client', type: 'response', label: 'Mismo recibo' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 820, dwellMs: 180 },
        { edgeId: 'e2', durationMs: 740, dwellMs: 240 },
        { edgeId: 'e3', durationMs: 820, dwellMs: 420, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'rest-5',
      shortTitle: 'Caché HTTP',
      tag: 'TÉCNICA',
      title: 'Caché HTTP: reutilizar con Cache-Control y validar con ETag',
      paragraphs: [
        'La carta del restaurante cambia una vez al día, pero la app la pide cada vez que se abre. Con la cabecera Cache-Control el servidor dice cuánto tiempo puede reutilizarse una respuesta: con Cache-Control: max-age=300, el navegador reutiliza la carta durante 300 segundos (5 minutos) sin preguntarle a nadie (RFC 9111, 2022).',
        'Cuenta rápida: una persona abre la app 12 veces en una hora. Si las aperturas van separadas cada 5 minutos, cada una encuentra la copia vencida: 12 descargas, sin ahorro. Si las 12 caen dentro de 10 minutos, bastan 2 descargas (minuto 0 y minuto 5) en vez de 12. El ahorro depende de cuán seguido se repiten las lecturas.',
        '¿Y cuando vence? En vez de bajar todo de nuevo, el cliente pregunta «¿cambió?». Junto a cada respuesta, el servidor envía una ETag, una huella de esa versión (por ejemplo "v7"). El cliente la devuelve en If-None-Match: si nada cambió, el servidor responde 304 Not Modified sin cuerpo (RFC 9110); si cambió, 200 con la versión nueva.',
        'Dos palabras que engañan (MDN): no-cache NO significa «no guardar», sino «guárdala, pero valida con el servidor antes de cada uso»; para no guardar nada se usa no-store. Y private indica que solo el navegador del usuario puede guardarla, nunca una caché compartida entre muchos usuarios.',
      ],
      why: 'Las respuestas se repiten muchísimo: la misma carta, el mismo catálogo, el mismo logo. Fielding pidió que toda respuesta se marque como reutilizable o no (tesis, 2000, sección 5.1.4) para que esa repetición no viaje por la red ni gaste CPU en tu servidor. Por eso importa usar GET para leer: es lo que las cachés saben reutilizar.',
      whenNotToUse:
        'No pongas un max-age largo a datos que cambian a cada segundo (saldo, stock en una venta relámpago): el usuario verá datos viejos. Las respuestas con datos personales van con private o no-store; una caché compartida que guarde la respuesta de un usuario podría mostrársela a otro.',
      infoCard: {
        title: 'Cache-Control en 4 palabras',
        rows: [
          { label: 'max-age=300', value: 'Reutiliza 5 min sin preguntar', highlight: 'good' },
          { label: 'no-cache', value: 'Guarda, pero valida antes', highlight: 'warn' },
          { label: 'no-store', value: 'No guardes nada', highlight: 'bad' },
          { label: 'private', value: 'Solo el navegador del usuario', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Sin cambios', value: '304 sin cuerpo', tone: 'olive' },
        { label: 'Validación', value: 'ETag + If-None-Match', tone: 'blue' },
      ],
      diagramNote: 'La copia del cliente venció: pregunta con su ETag y, como la carta no cambió, recibe un 304 sin volver a descargarla',
      changedNodeIds: ['api'],
      simPreset: { qps: 500, replicas: 2, cacheEnabled: true, cacheTtlSec: 300, protocol: 'REST' },
      nodes: [
        {
          id: 'client',
          label: 'App',
          sublabel: 'Carta guardada "v7"',
          kind: 'client',
          x: 125,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Tiene una copia vencida de la carta y pregunta si sigue vigente enviando su ETag.',
            samplePayload: 'GET /menu · If-None-Match: "v7"',
          },
        },
        {
          id: 'api',
          label: 'API Menú',
          sublabel: 'Compara la ETag',
          kind: 'api',
          x: 420,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: '304',
          inspector: {
            role: 'Compara la ETag recibida con la versión actual; si coinciden, responde 304 sin cuerpo.',
            analogy: 'Preguntar «¿sigue igual el horario de la tienda?» en vez de pedir que te dicten todo el folleto otra vez.',
            samplePayload: 'HTTP/1.1 304 Not Modified · ETag: "v7" · Cache-Control: max-age=300',
          },
        },
        { id: 'db', label: 'Base de Datos', sublabel: 'No se consulta', kind: 'db', x: 670, y: 220, tone: 'lavender', status: 'dimmed' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'If-None-Match' },
        { id: 'e2', from: 'api', to: 'client', type: 'response', label: '304 sin cuerpo' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 180 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 400, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'rest-6',
      shortTitle: 'Errores comunes',
      tag: 'CLAVE',
      title: 'Cuatro errores de diseño que verás en APIs reales',
      paragraphs: [
        'Verbos en la URL: POST /crearPedido o GET /borrarPedido?id=42. Usa el recurso y deja la acción al método. Y nunca uses GET para cambiar algo: navegadores, precargadores de enlaces y cachés asumen que GET solo lee (es un método seguro, RFC 9110, sección 9.2.1) y pueden repetirlo sin preguntarte.',
        'Mostrar las tripas: devolver en un 500 la traza completa del error, nombres de tablas o el SQL que falló. Al cliente le basta un mensaje claro y un identificador del error; el detalle va a tus registros internos. Lo mismo con los campos: no expongas columnas internas solo porque existen.',
        'Inconsistencia: /pedidos por un lado y /Clientes_lista por otro, fechas en tres formatos, errores con forma distinta en cada endpoint. Elige convenciones (plural, minúsculas, fechas ISO 8601, un único formato de error) y cúmplelas en toda la API.',
        'Listas sin límite: GET /pedidos hoy devuelve 30 filas y en un año, 300 000. Entrega las listas por páginas desde el primer día. Cómo paginar bien, y cómo cambiar una API sin romper las apps que ya la usan, lo verás más adelante en este módulo.',
      ],
      why: 'En 2005, Google lanzó Web Accelerator, un programa que precargaba los enlaces de cada página para ahorrar tiempo. En apps de 37signals como Backpack, los enlaces para borrar eran GET, así que el acelerador los visitaba y las páginas desaparecían sin que nadie hiciera clic, ignorando incluso el «¿Estás seguro?» (Signal v. Noise, 6 de mayo de 2005).',
      commonMistake:
        'Un enlace «Borrar» hecho con GET /borrarPedido?id=42. Un precargador de enlaces o un rastreador que recorra la página lo «visita» y borra el pedido sin que nadie haga clic. Las acciones que cambian datos van con POST, PUT, PATCH o DELETE.',
      whenNotToUse:
        'REST es un gran punto de partida, no una regla para todo. Si cada pantalla necesita datos de muchos recursos a la vez, si dos servicios internos conversan miles de veces por segundo o si el servidor debe avisarle al cliente al instante, hay herramientas mejores: las verás en las dos lecciones siguientes.',
      hudPills: [
        { label: 'GET', value: 'Solo lee, nunca cambia', tone: 'coral' },
        { label: 'Listas', value: 'Siempre por páginas', tone: 'amber' },
      ],
      diagramNote: 'Un rastreador sigue un enlace GET que borra datos: la API obedece porque el diseño confundió leer con cambiar',
      changedNodeIds: ['api'],
      nodes: [
        {
          id: 'client',
          label: 'Rastreador',
          sublabel: 'Sigue enlaces GET',
          kind: 'client',
          x: 145,
          y: 220,
          tone: 'coral',
          status: 'hot',
          inspector: {
            role: 'Recorre enlaces asumiendo que GET es seguro; no sabe que este borra datos.',
            samplePayload: 'GET /borrarPedido?id=42',
          },
        },
        {
          id: 'api',
          label: 'API mal diseñada',
          sublabel: 'GET que borra',
          kind: 'api',
          x: 520,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: 'BORRADO',
          inspector: {
            role: 'Ejecuta un borrado ante un GET: rompe la promesa de que GET solo lee.',
            analogy: 'Una puerta que dice «Mirar» pero al abrirla tira la mercadería a la basura.',
            samplePayload: 'Correcto: DELETE /pedidos/42',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'GET /borrar…' },
        { id: 'e2', from: 'api', to: 'client', type: 'error', label: 'Pedido borrado' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'rest-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: una API REST que dice la verdad',
      paragraphs: [
        'Recursos en la URL y verbos en el método; códigos que dicen qué pasó; ninguna sesión guardada solo en un servidor; POST de pagos con Idempotency-Key; lecturas reutilizables con Cache-Control y ETag; y convenciones que se cumplen en toda la API.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes diseñar una API clara y honesta para la app de comida. Lo que falta: la pantalla «Mi perfil» necesita datos de varios recursos a la vez, y con REST eso puede costar varias llamadas en fila y bajar muchos campos que nadie usa. ¿Hay forma de pedir justo lo que la pantalla muestra?',
      },
      recapTable: {
        headers: ['Idea', 'Regla práctica', 'Fuente'],
        rows: [
          ['Recursos y verbos', 'URL = qué cosa; método = qué hacer; CRUD = POST, GET, PUT/PATCH, DELETE', 'Fielding, tesis (2000); RFC 9110 (2022); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 5'],
          ['Códigos de estado', '2xx bien, 4xx culpa del cliente, 5xx del servidor; nunca 200 con un error adentro', 'RFC 9110, sección 15; RFC 6585 (429)'],
          ['Sin estado', 'Cada petición trae su credencial (por ejemplo, un JWT); nada importante vive solo en la RAM de un servidor', 'Fielding, tesis (2000), sección 5.1.3'],
          ['Idempotencia', 'GET, HEAD, OPTIONS, TRACE, PUT y DELETE lo son; POST y PATCH no', 'RFC 9110, sección 9.2.2'],
          ['Idempotency-Key', 'Una clave por intención, repetida en cada reintento; mismo reintento → misma respuesta', 'Stripe Docs; IETF draft-09 (nov. 2026, aún no RFC)'],
          ['Cache-Control y ETag', 'max-age para reutilizar; ETag + 304 para validar barato; private o no-store para datos personales', 'RFC 9111 (2022); RFC 9110; MDN'],
          ['Errores de diseño', 'Sin verbos en la URL, GET nunca cambia datos, sin tripas en los 500, listas por páginas', 'RFC 9110, sección 9.2.1'],
        ],
      },
      hudPills: [
        { label: 'Estándar', value: 'HTTP · RFC 9110', tone: 'olive' },
        { label: 'Mejor uso', value: 'APIs públicas y CRUD', tone: 'blue' },
      ],
      nodes: [
        { id: 'client', label: 'Clientes', sublabel: 'Web · iOS · Android', kind: 'client', x: 165, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API REST', sublabel: 'Contrato claro', kind: 'api', x: 525, y: 220, tone: 'olive', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Verbo + recurso' },
        { id: 'e2', from: 'api', to: 'client', type: 'response', label: '2xx / 4xx / 5xx' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 840, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 840, dwellMs: 420, burst: 'ok' },
      ],
    },
  ],
  references: [
    { title: 'Architectural Styles and the Design of Network-based Software Architectures, ch. 5: REST', publisher: 'University of California, Irvine (R. T. Fielding)', year: 2000, url: 'https://ics.uci.edu/~fielding/pubs/dissertation/rest_arch_style.htm', confidence: 'alta', note: 'Restricciones de REST: interfaz uniforme, sin estado (5.1.3) y caché (5.1.4).' },
    { title: 'RFC 9110: HTTP Semantics', publisher: 'IETF', year: 2022, url: 'https://www.rfc-editor.org/rfc/rfc9110', confidence: 'alta', note: 'Métodos seguros e idempotentes, códigos de estado, ETag e If-None-Match.' },
    { title: 'RFC 9111: HTTP Caching', publisher: 'IETF', year: 2022, url: 'https://www.rfc-editor.org/rfc/rfc9111', confidence: 'alta', note: 'Cache-Control: max-age, no-cache, no-store y private.' },
    { title: 'RFC 6585: Additional HTTP Status Codes', publisher: 'IETF', year: 2012, url: 'https://www.rfc-editor.org/rfc/rfc6585', confidence: 'alta', note: 'Código 429 Too Many Requests.' },
    { title: 'Idempotent requests', publisher: 'Stripe Docs', year: 2026, url: 'https://docs.stripe.com/api/idempotent_requests', confidence: 'alta', note: 'Idempotency-Key en POST, UUID v4 y claves que se pueden borrar tras 24 h.' },
    { title: 'The Idempotency-Key HTTP Header Field (draft-09)', publisher: 'IETF HTTPAPI WG', year: 2026, url: 'https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/', confidence: 'media', note: 'Borrador, aún no RFC: respuestas 400, 409 y 422 según el uso de la clave.' },
  ],
}

export default lesson
