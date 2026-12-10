import type { Lesson } from '../types'

/**
 * Módulo 01 · Fundamentos — PRIMERA lección del curso (reescritura v2 de `como-viaja-una-peticion`).
 * Fuentes: ver `references` (visibles para el alumno).
 */
const lesson: Lesson = {
  id: 'como-viaja-una-peticion',
  moduleId: '01-fundamentos',
  levelId: 1,
  orderInModule: 10,
  template: 'v2',
  title: 'Cómo viaja una petición',
  summary:
    'Todo lo que ocurre desde que tocas un botón hasta que ves la respuesta: DNS, conexión cifrada (TLS/HTTPS), servidor API, base de datos y caché. Por qué existe cada salto y cuánto cuesta.',
  durationMin: 10,
  difficulty: 'Principiante',
  recommended4thSem: true,
  available: true,
  prerequisites: [],
  introducesTerms: ['Latencia', 'DNS', 'TTL', 'TLS', 'HTTPS', 'Redis'],
  relatedChallengeIds: ['reto-cache-stampede'],
  youWillLearn: [
    'Qué es un salto de red y por qué cada uno suma latencia',
    'Qué resuelve el DNS (la agenda de internet) y por qué guarda respuestas un tiempo (TTL)',
    'Cuántos viajes de ida y vuelta cuesta abrir una conexión segura (TLS/HTTPS) y por qué se reutiliza',
    'Por qué el cliente habla con un servidor API y nunca directo con la base de datos',
    'Cómo una caché en memoria (Redis) evita repetir la misma lectura cara, y cuándo NO usarla',
  ],
  defaultSim: {
    qps: 350,
    replicas: 2,
    cacheEnabled: false,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'REST',
  },
  mission: {
    title: 'Mini-misión: Salva la Base de Datos',
    goalText:
      'Con 1,100 QPS (peticiones por segundo), baja la latencia p95 (el tiempo que no supera el 95 % de las peticiones; lo verás a fondo en la próxima lección) por debajo de 85 ms y la CPU de la BD a 35% o menos, con 0% de errores.',
    hint: 'Más servidores API no ayudan: el cuello de botella es la BD, que repite la misma lectura. Abre el Simulador What-If y enciende la Caché Redis.',
    initialSim: { qps: 1100, replicas: 3, cacheEnabled: false, cacheTtlSec: 120, nodeFailure: false, protocol: 'REST' },
    solutionHintPatch: { cacheEnabled: true },
    evaluate: (_params, res) => ({
      passed: res.p95LatencyMs < 85 && res.dbCpuPct <= 35 && res.errorRatePct === 0,
      progressText: `Actual: p95 ${res.p95LatencyMs} ms · CPU BD ${res.dbCpuPct}% · Errores ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'req-1',
      shortTitle: 'El inicio',
      tag: 'CONTEXTO',
      title: 'Todo empieza con una petición de un cliente',
      paragraphs: [
        'Es la hora del almuerzo. Abres la app de comida de tu universidad, tocas «Ver menú»… y pasan 8 segundos antes de ver algo. ¿Dónde se fue el tiempo? Para saberlo hay que seguir el viaje de esa petición. Tu teléfono es el cliente: el programa que pide algo. Un cliente también puede ser un navegador, una terminal (CLI), un sensor o incluso otro servidor que consulta tu sistema de forma automática.',
        'Para traer el menú, la petición da varios saltos: cada salto es un cruce por la red hacia otra máquina (preguntar una dirección, llegar al servidor, consultar los datos) y vuelta. Ninguno es gratis: cada uno añade milisegundos de espera. Es como una carta certificada: cada oficina por la que pasa suma tiempo.',
        'A ese tiempo total, desde que sale la petición hasta que vuelve la respuesta, lo llamamos latencia. Diseñar sistemas es, en buena parte, decidir qué saltos son necesarios y cuáles podemos evitar.',
      ],
      why: 'Google lo midió en 2009 (Jake Brutlag, «Speed Matters»): al retrasar sus resultados de búsqueda entre 100 y 400 milisegundos, cada usuario hizo entre 0.2% y 0.6% menos búsquedas, y quienes sufrieron el retraso más largo siguieron buscando menos semanas después de quitarlo. La gente nota la espera aunque no sepa nombrarla; por eso cada salto de la petición importa.',
      callout: {
        kind: 'idea',
        title: 'Este curso',
        text: 'Diseñar sistemas es decidir qué piezas necesita una app, cómo se hablan entre ellas y qué hacer cuando llega mucha gente o algo falla. Al terminar sabrás dibujar un diseño así y defender cada decisión. En cada lección puedes abrir el Simulador What-If («¿qué pasa si…?»: mueves el tráfico o enciendes piezas y miras el efecto) y cerrar con una mini-misión que pone a prueba lo aprendido. En el Nivel 1 aprendes cómo viaja y cómo se habla una petición; en el 2, cómo crece; en el 3, cómo sobrevive en producción; en el 4, lo juntas todo en casos reales.',
      },
      hudPills: [
        { label: 'Paso actual', value: 'Origen · Cliente', tone: 'amber' },
        { label: 'Saltos por recorrer', value: 'DNS → API → datos', tone: 'neutral' },
      ],
      diagramNote: 'Haz clic en Cliente o en cualquier bloque para inspeccionar su rol',
      changedNodeIds: ['client'],
      nodes: [
        {
          id: 'client',
          label: 'Cliente',
          sublabel: 'Web / App / Servicio',
          kind: 'client',
          x: 130,
          y: 230,
          tone: 'amber',
          status: 'highlighted',
          inspector: {
            role: 'Prepara una petición HTTP hacia api.comida.com al tocar el botón.',
            analogy: 'Tú eligiendo qué plato pedir desde tu mesa.',
            samplePayload: 'GET /api/menu',
          },
        },
        { id: 'dns', label: 'DNS', sublabel: 'Agenda de IPs', kind: 'dns', x: 310, y: 110, tone: 'blue', status: 'dimmed' },
        { id: 'api', label: 'Servidor API', sublabel: 'Lógica de negocio', kind: 'api', x: 470, y: 230, tone: 'olive', status: 'dimmed' },
        { id: 'db', label: 'Base de Datos', sublabel: 'Fuente de verdad', kind: 'db', x: 645, y: 150, tone: 'lavender', status: 'dimmed' },
      ],
      edges: [],
    },
    // ---------------------------------------------------------------------
    {
      id: 'req-2',
      shortTitle: 'DNS',
      tag: 'TÉCNICA',
      title: 'DNS: la agenda telefónica de internet',
      paragraphs: [
        'Las personas recordamos nombres como «api.comida.com», pero la red solo sabe llevar paquetes a direcciones numéricas (IPs como 34.120.18.9). El DNS (Domain Name System) es el servicio que traduce el nombre a la IP.',
        'Tu dispositivo le pregunta a un servidor DNS (normalmente el de tu proveedor de internet) y recibe la IP. Eso cuesta un viaje de ida y vuelta por la red, así que la respuesta se guarda un rato para no volver a preguntar en el siguiente clic.',
        'Cuánto tiempo se guarda lo decide el dueño del dominio con el TTL (Time To Live, «tiempo de vida»): por ejemplo, 300 segundos. Pasado ese tiempo, la copia guardada caduca y se vuelve a preguntar.',
      ],
      why: 'Antes del DNS, cada computadora de la red usaba un archivo (HOSTS.TXT) con todos los nombres y direcciones, mantenido a mano en un solo lugar y copiado por todos. Con miles de máquinas ya no escalaba. El DNS (RFC 1034 y 1035, 1987) reparte esa agenda en muchos servidores y permite guardar respuestas un tiempo.',
      commonMistake:
        'Cambiar la IP de un servidor y esperar que todos lo vean al instante. Mientras no caduque el TTL, muchos clientes siguen yendo a la IP vieja. Antes de una migración, se baja el TTL con días de anticipación.',
      whatChanged: [{ type: '+', text: 'Consulta DNS: traduce api.comida.com → 34.120.18.9' }],
      hudPills: [
        { label: 'Primera vez', value: '1 ida y vuelta al servidor DNS', tone: 'blue' },
        { label: 'Siguientes clics', value: 'IP ya guardada (≈ 0)', tone: 'olive' },
        { label: 'TTL de ejemplo', value: '300 s', tone: 'neutral' },
      ],
      diagramNote: '1. Cliente pregunta → 2. DNS responde con la IP exacta y su TTL',
      changedNodeIds: ['dns'],
      nodes: [
        {
          id: 'client',
          label: 'Cliente',
          sublabel: 'Navegador / App',
          kind: 'client',
          x: 130,
          y: 235,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Pregunta al servidor DNS qué IP corresponde a api.comida.com.',
            samplePayload: 'DNS Query A api.comida.com',
          },
        },
        {
          id: 'dns',
          label: 'DNS',
          sublabel: '34.120.18.9',
          kind: 'dns',
          x: 345,
          y: 110,
          tone: 'blue',
          status: 'highlighted',
          badge: 'IP OK',
          inspector: {
            role: 'Devuelve la IP pública del servidor y su tiempo de vida (TTL).',
            analogy: 'Buscar el número de teléfono de un restaurante en tus contactos.',
            samplePayload: 'A 34.120.18.9 (TTL 300 s)',
          },
        },
        { id: 'api', label: 'Servidor API', sublabel: 'Lógica de negocio', kind: 'api', x: 500, y: 235, tone: 'olive', status: 'dimmed' },
        { id: 'db', label: 'Base de Datos', sublabel: 'Fuente de verdad', kind: 'db', x: 660, y: 155, tone: 'lavender', status: 'dimmed' },
      ],
      edges: [
        { id: 'e-c-dns', from: 'client', to: 'dns', type: 'request', label: '¿IP?' },
        { id: 'e-dns-c', from: 'dns', to: 'client', type: 'response', label: '34.120.18.9' },
      ],
      sequence: [
        { edgeId: 'e-c-dns', durationMs: 850, dwellMs: 320 },
        { edgeId: 'e-dns-c', durationMs: 850, dwellMs: 420, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'req-3',
      shortTitle: 'TLS y HTTPS',
      tag: 'TÉCNICA',
      title: 'Conexión segura: TLS y HTTPS, y lo que cuestan',
      paragraphs: [
        'Con la IP en mano, el cliente abre una conexión con el servidor. Si viajara en texto plano, cualquiera en el mismo Wi-Fi público podría leer contraseñas o tarjetas. Por eso se cifra con TLS (Transport Layer Security): un acuerdo inicial en el que ambos lados pactan claves secretas y el servidor demuestra quién es.',
        'HTTPS es simplemente HTTP (el idioma de las peticiones web: GET /menu, respuestas 200…) viajando dentro de ese túnel TLS. El candado del navegador significa eso.',
        'Hagamos la cuenta. Abrir la conexión cuesta 1 ida y vuelta; el saludo de TLS 1.3 cuesta 1 más (TLS 1.2 necesitaba 2), y recién después va la petición. Si el servidor está en otro continente, cada ida y vuelta ronda 150 ms: unos 450 ms antes de ver el primer byte del menú.',
      ],
      why: 'TLS 1.3 (RFC 8446, 2018; hoy actualizado como RFC 9846, 2026) recortó el saludo de dos viajes de ida y vuelta a uno justamente porque ese costo se pagaba en cada conexión nueva. La cifra de ~150 ms para California → Países Bajos → California viene de la tabla de latencias de Jeff Dean y Peter Norvig (versión ~2012).',
      commonMistake:
        'Crear una conexión (o un cliente HTTP) nueva en cada petición. Pagas el saludo completo una y otra vez. Lo correcto es reutilizar conexiones abiertas: HTTP/2 incluso manda muchas peticiones por la misma.',
      whatChanged: [{ type: '+', text: 'Túnel cifrado (TLS) y petición HTTPS hacia el Servidor API' }],
      hudPills: [
        { label: 'Seguridad', value: 'TLS 1.3 cifrado', tone: 'olive' },
        { label: 'Conexión nueva', value: '3 idas y vueltas hasta el 1.er byte', tone: 'amber' },
        { label: 'Conexión reutilizada', value: '1 ida y vuelta', tone: 'olive' },
      ],
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Cliente', sublabel: 'HTTPS GET /menu', kind: 'client', x: 135, y: 235, tone: 'amber', status: 'normal' },
        { id: 'dns', label: 'DNS', sublabel: 'IP guardada', kind: 'dns', x: 315, y: 105, tone: 'blue', status: 'dimmed' },
        {
          id: 'api',
          label: 'Servidor API',
          sublabel: 'Node / Go / Python',
          kind: 'api',
          x: 475,
          y: 235,
          tone: 'olive',
          status: 'highlighted',
          badge: 'TLS 1.3',
          inspector: {
            role: 'Presenta su certificado, acuerda claves con el cliente y descifra la petición.',
            analogy: 'Mostrar tu credencial en la puerta y acordar una contraseña secreta antes de hablar.',
            samplePayload: 'ClientHello → ServerHello + certificado → GET /api/menu',
          },
        },
        { id: 'db', label: 'Base de Datos', sublabel: 'Fuente de verdad', kind: 'db', x: 650, y: 155, tone: 'lavender', status: 'dimmed' },
      ],
      edges: [{ id: 'e-c-api', from: 'client', to: 'api', type: 'request', label: 'HTTPS GET' }],
      sequence: [{ edgeId: 'e-c-api', durationMs: 1050, dwellMs: 420, burst: 'ok' }],
    },
    // ---------------------------------------------------------------------
    {
      id: 'req-4',
      shortTitle: 'Servidor API',
      tag: 'TÉCNICA',
      title: 'El Servidor API: el mostrador que atiende y decide',
      paragraphs: [
        'El Servidor API recibe «GET /menu», revisa quién eres y si tienes permiso, aplica las reglas del negocio (por ejemplo, ocultar platos agotados) y decide qué datos necesita para armar la respuesta en JSON.',
        '¿Por qué no dejar que la app hable directo con la base de datos? Porque la app vive en el teléfono de cualquiera: si tuviera la contraseña de la base de datos, cualquiera podría extraerla y leer o borrar todo. El servidor API es el único que habla con los datos y expone solo lo permitido.',
      ],
      why: 'Separar «quién pide» de «quién guarda» permite cambiar la base de datos, corregir una regla o bloquear un abuso en un solo lugar, sin publicar una versión nueva de la app en cada teléfono.',
      commonMistake:
        'Validar permisos solo en la app o en la página web («el botón está oculto»). Quien llama a la API con otro programa se salta esa pantalla. Toda regla de seguridad se verifica en el servidor.',
      hudPills: [
        { label: 'Ruta', value: 'GET /api/menu', tone: 'amber' },
        { label: 'Hace', value: 'Permisos + reglas + JSON', tone: 'blue' },
      ],
      diagramNote: 'El cliente solo ve la API; la base de datos queda escondida detrás',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Cliente', sublabel: 'Solo ve la API', kind: 'client', x: 130, y: 225, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'Servidor API',
          sublabel: 'Permisos y reglas',
          kind: 'api',
          x: 390,
          y: 225,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Verifica identidad y permisos, aplica reglas de negocio y arma la respuesta.',
            analogy: 'El mesero: toma tu pedido, revisa que exista y va a la cocina por ti; tú nunca entras a la cocina.',
            samplePayload: 'GET /api/menu → 200 OK [{ "plato": "Tacos", "precio": 45 }]',
          },
        },
        { id: 'db', label: 'Base de Datos', sublabel: 'Oculta al cliente', kind: 'db', x: 645, y: 225, tone: 'lavender', status: 'dimmed' },
      ],
      edges: [
        { id: 'e-c-api', from: 'client', to: 'api', type: 'request', label: 'GET /menu' },
        { id: 'e-api-c', from: 'api', to: 'client', type: 'response', label: '200 JSON' },
      ],
      sequence: [
        { edgeId: 'e-c-api', durationMs: 820, dwellMs: 260 },
        { edgeId: 'e-api-c', durationMs: 820, dwellMs: 420, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'req-5',
      shortTitle: 'Base de Datos',
      tag: 'PROBLEMA',
      title: 'La base de datos: la fuente de verdad… y el primer cuello de botella',
      paragraphs: [
        'El servidor API casi nunca guarda datos permanentes en su propia memoria: si se reinicia, los perdería. Los pide a la base de datos, que los guarda en disco y sobrevive a reinicios (por ejemplo, SELECT nombre, precio FROM platos WHERE activo = true).',
        'Con 10 usuarios todo va perfecto. Pero a la hora del almuerzo llegan 2,000 personas que abren y recargan el MISMO menú sin parar: unas 1,100 peticiones por segundo, y la base de datos repite una y otra vez el mismo trabajo. Se llena de pedidos en espera y todo se vuelve lento.',
        'Ir a disco es caro. Según la tabla de latencias de Dean y Norvig (versión ~2012), leer de la memoria principal toma unos 100 nanosegundos y una búsqueda en disco giratorio unos 10 milisegundos: ¡100,000 veces más! Los SSD acortan mucho esa distancia, pero la memoria sigue siendo más rápida.',
      ],
      why: 'Edgar F. Codd (IBM) abrió su artículo de 1970 sobre el modelo relacional pidiendo que quienes usan grandes bancos de datos no tuvieran que saber cómo se organizan dentro de la máquina. Sacar los datos a un sistema propio, compartido por muchos programas, creó la fuente de verdad. Ese mismo papel la vuelve el lugar donde todos coinciden y, por eso, la primera pieza en saturarse.',
      callout: {
        kind: 'warning',
        title: '¡Cuidado!',
        text: 'La base de datos suele ser la pieza más cara y difícil de multiplicar, porque guarda el estado. Agregar más servidores API no la alivia: todos le siguen preguntando lo mismo.',
      },
      whatChanged: [
        { type: '+', text: 'Consulta SQL desde la API hacia la base de datos' },
        { type: '+', text: '2,000 lecturas idénticas por minuto en hora pico' },
      ],
      hudPills: [
        { label: 'Lecturas repetidas', value: '100% van a la BD', tone: 'amber' },
        { label: 'Riesgo', value: 'BD al límite en picos', tone: 'coral' },
        { label: 'RAM vs. disco', value: '~100 ns vs. ~10 ms', tone: 'lavender' },
      ],
      diagramNote: 'Abre el Simulador What-If: con 1,100 QPS y sin caché, la CPU de la BD llega al 100%',
      changedNodeIds: ['db'],
      nodes: [
        { id: 'client', label: 'Cliente', sublabel: 'Recibe JSON', kind: 'client', x: 130, y: 225, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'Servidor API', sublabel: 'Orquesta consulta', kind: 'api', x: 390, y: 225, tone: 'blue', status: 'normal' },
        {
          id: 'db',
          label: 'Base de Datos',
          sublabel: 'Disco · SQL',
          kind: 'db',
          x: 645,
          y: 225,
          tone: 'lavender',
          status: 'hot',
          badge: 'DISCO SQL',
          inspector: {
            role: 'Guarda los datos de forma permanente y ejecuta consultas leyendo páginas del disco.',
            analogy: 'La bodega del restaurante: tiene todo, pero ir a buscar cada ingrediente toma tiempo.',
            samplePayload: 'SELECT id, nombre, precio FROM platos;',
          },
        },
      ],
      edges: [
        { id: 'e-c-api', from: 'client', to: 'api', type: 'request', label: 'GET /menu' },
        { id: 'e-api-db', from: 'api', to: 'db', type: 'request', label: 'SELECT' },
        { id: 'e-db-api', from: 'db', to: 'api', type: 'response', label: 'Filas SQL' },
        { id: 'e-api-c', from: 'api', to: 'client', type: 'response', label: '200 JSON' },
      ],
      sequence: [
        { edgeId: 'e-c-api', durationMs: 820, dwellMs: 220 },
        { edgeId: 'e-api-db', durationMs: 820, dwellMs: 360 },
        { edgeId: 'e-db-api', durationMs: 780, dwellMs: 200 },
        { edgeId: 'e-api-c', durationMs: 820, dwellMs: 420, burst: 'ok' },
      ],
      simPreset: { qps: 1100, replicas: 3, cacheEnabled: false },
    },
    // ---------------------------------------------------------------------
    {
      id: 'req-6',
      shortTitle: 'Con Caché',
      tag: 'SOLUCIÓN',
      title: 'El atajo: una caché en memoria (Redis)',
      paragraphs: [
        'Una caché es una copia temporal de datos que se piden mucho, guardada en un lugar más rápido. Redis es un almacén clave–valor que vive en memoria RAM y se usa muchísimo como caché.',
        'La regla es simple: el servidor API primero pregunta a Redis. Si el menú está («hit»), responde sin tocar la base de datos. Si no está («miss»), lo lee de la base de datos y deja una copia en Redis con un TTL, por ejemplo de 60 segundos.',
        'Si 9 de cada 10 lecturas son hit, la base de datos recibe solo 1 de cada 10. Y la lectura en Redis cuesta, sobre todo, un viaje dentro del mismo centro de datos: unos 0.5 ms según Dean y Norvig. Enciende y apaga la caché en el Simulador What-If y mira caer la CPU de la BD.',
      ],
      why: 'Brad Fitzpatrick creó memcached en 2003 para LiveJournal con un fin explícito: aliviar la carga de la base de datos en aplicaciones web dinámicas (memcached.org). Redis, creado por Salvatore Sanfilippo en 2009, siguió la misma idea de guardar en RAM lo que se pide una y otra vez. Ambos nacieron porque la base de datos repetía el mismo trabajo para miles de usuarios.',
      whenNotToUse:
        'Sobra para datos que casi nadie relee (cada usuario ve algo distinto una sola vez) y es peligrosa para datos que deben ser exactos al instante, como el saldo de una cuenta o el stock en el momento de pagar: una copia vieja ahí causa errores reales.',
      commonMistake:
        'Guardar en caché sin TTL ni forma de invalidar. Cambias el precio de un plato en la base de datos y los usuarios siguen viendo el precio viejo durante horas. Toda copia necesita una fecha de caducidad o una regla para borrarla.',
      whatChanged: [
        { type: '+', text: 'Caché Redis en memoria: se consulta primero' },
        { type: '-', text: 'Lecturas repetidas sobre la base de datos' },
      ],
      hudPills: [
        { label: 'Hit', value: 'Responde desde RAM', tone: 'olive' },
        { label: 'Miss', value: 'Lee BD y guarda copia', tone: 'amber' },
        { label: 'TTL de ejemplo', value: '60 s', tone: 'neutral' },
      ],
      diagramNote: 'La mayoría de lecturas rebotan en Redis; la BD solo atiende los misses',
      changedNodeIds: ['cache'],
      nodes: [
        { id: 'client', label: 'Cliente', sublabel: 'Respuesta veloz', kind: 'client', x: 115, y: 230, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'Servidor API', sublabel: 'Revisa caché 1.º', kind: 'api', x: 350, y: 230, tone: 'blue', status: 'normal' },
        {
          id: 'cache',
          label: 'Caché Redis',
          sublabel: 'RAM',
          kind: 'cache',
          x: 560,
          y: 115,
          tone: 'olive',
          status: 'highlighted',
          badge: 'HIT RAM',
          inspector: {
            role: 'Devuelve el menú ya armado desde RAM sin tocar la base de datos.',
            analogy: 'El menú del día escrito en la pizarra: nadie va a la bodega a preguntar qué hay.',
            samplePayload: 'GET menu:v1 → HIT (TTL 60 s)',
          },
        },
        { id: 'db', label: 'Base de Datos', sublabel: 'Solo misses', kind: 'db', x: 635, y: 285, tone: 'lavender', status: 'dimmed' },
      ],
      edges: [
        { id: 'e-c-api', from: 'client', to: 'api', type: 'request', label: 'GET /menu' },
        { id: 'e-api-cache', from: 'api', to: 'cache', type: 'request', label: '¿Existe?' },
        { id: 'e-cache-api', from: 'cache', to: 'api', type: 'response', label: 'HIT' },
        { id: 'e-api-db', from: 'api', to: 'db', type: 'event', label: 'Solo si miss', dashed: true },
        { id: 'e-api-c', from: 'api', to: 'client', type: 'response', label: '200 JSON' },
      ],
      sequence: [
        { edgeId: 'e-c-api', durationMs: 760, dwellMs: 180 },
        { edgeId: 'e-api-cache', durationMs: 680, dwellMs: 180 },
        { edgeId: 'e-cache-api', durationMs: 680, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e-api-c', durationMs: 760, dwellMs: 420, burst: 'ok' },
      ],
      simPreset: { qps: 1100, replicas: 3, cacheEnabled: true, cacheTtlSec: 120 },
    },
    // ---------------------------------------------------------------------
    {
      id: 'req-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'El mapa completo de una petición',
      paragraphs: [
        'Cliente → DNS → conexión TLS → Servidor API → caché → base de datos (solo si hace falta). Cada salto existe por una razón y cada uno cobra su tiempo.',
        'Cuando diseñes un sistema o revises código generado por IA, pregúntate: ¿cuántos saltos da esta petición?, ¿abre conexiones nuevas sin necesidad?, ¿va a disco para leer algo que no cambió?',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes seguir una petición salto a salto y encontrar dónde se van esos 8 segundos. Lo que falta es medirlo bien: cuando 2,000 personas abren la app a la vez, ¿cuánto espera la persona típica?, ¿y la que peor la pasa?, ¿cuántas peticiones por segundo aguanta el servidor antes de que todo se trabe?',
      },
      recapTable: {
        headers: ['Salto', '¿Qué hace?', '¿Por qué existe?', 'Costo (orden de magnitud)'],
        rows: [
          ['DNS', 'Traduce el nombre a una IP', 'Nadie recuerda IPs y las IPs cambian', '1 ida y vuelta la primera vez; casi 0 mientras dure el TTL'],
          ['TLS / HTTPS', 'Cifra y verifica al servidor', 'Evitar espías en la red', '+1 ida y vuelta con TLS 1.3 (RFC 8446, 2018) por conexión nueva'],
          ['Servidor API', 'Permisos, reglas y respuesta', 'Nunca exponer la base de datos', 'Depende de tu código'],
          ['Caché (Redis)', 'Copia en RAM de lo más pedido', 'No repetir lecturas caras', '~0.5 ms de red dentro del centro de datos (Dean/Norvig, ~2012)'],
          ['Base de datos', 'Guarda la verdad de forma permanente', 'Que nada se pierda al reiniciar', 'De < 1 ms (en RAM) a decenas de ms (disco: búsqueda ~10 ms)'],
        ],
      },
      hudPills: [
        { label: 'Regla de oro', value: 'Menos saltos = menos latencia', tone: 'amber' },
        { label: 'Siguiente lección', value: 'Medir la latencia bien', tone: 'olive' },
      ],
      nodes: [
        { id: 'client', label: 'Cliente', sublabel: 'App / Web', kind: 'client', x: 105, y: 230, tone: 'amber', status: 'normal' },
        { id: 'dns', label: 'DNS', sublabel: 'Nombre → IP', kind: 'dns', x: 270, y: 110, tone: 'blue', status: 'normal' },
        { id: 'api', label: 'Servidor API', sublabel: 'HTTPS · reglas', kind: 'api', x: 445, y: 230, tone: 'blue', status: 'normal' },
        { id: 'cache', label: 'Caché Redis', sublabel: 'RAM rápida', kind: 'cache', x: 615, y: 110, tone: 'olive', status: 'highlighted' },
        { id: 'db', label: 'Base de Datos', sublabel: 'Fuente de verdad', kind: 'db', x: 650, y: 290, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'dns', type: 'request' },
        { id: 'e2', from: 'client', to: 'api', type: 'request' },
        { id: 'e3', from: 'api', to: 'cache', type: 'response' },
        { id: 'e4', from: 'api', to: 'db', type: 'event', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 260, burst: 'ok' },
        { edgeId: 'e4', durationMs: 700, dwellMs: 260, parallelWithPrev: true },
      ],
    },
  ],
  references: [
    { title: 'RFC 1034: Domain Names - Concepts and Facilities', publisher: 'IETF (P. Mockapetris)', year: 1987, url: 'https://www.rfc-editor.org/rfc/rfc1034', confidence: 'alta', note: 'Cómo el DNS traduce nombres a IP y cuánto vive cada respuesta (TTL).' },
    { title: 'RFC 8446: The Transport Layer Security (TLS) Protocol Version 1.3', publisher: 'IETF (E. Rescorla)', year: 2018, url: 'https://www.rfc-editor.org/rfc/rfc8446', confidence: 'alta', note: 'TLS 1.3 tal como lo cita la lección; reemplazado por el RFC 9846.' },
    { title: 'RFC 9846: The Transport Layer Security (TLS) Protocol Version 1.3', publisher: 'IETF', year: 2026, url: 'https://www.rfc-editor.org/rfc/rfc9846', confidence: 'alta', note: 'Versión vigente de TLS 1.3 (julio de 2026), que reemplaza al RFC 8446.' },
    { title: 'A Detailed Look at RFC 8446 (a.k.a. TLS 1.3)', publisher: 'Cloudflare (N. Sullivan)', year: 2018, url: 'https://blog.cloudflare.com/rfc-8446-aka-tls-1-3/', confidence: 'media', note: 'El saludo TLS baja de dos viajes de ida y vuelta (TLS 1.2) a uno (TLS 1.3).' },
    { title: 'Latency Numbers Every Programmer Should Know', publisher: 'J. Dean y P. Norvig (gist de J. Bonér)', year: 2012, url: 'https://gist.github.com/jboner/2841832', confidence: 'media', note: 'Órdenes de magnitud: RAM ~100 ns, mismo centro de datos ~0.5 ms, intercontinental ~150 ms.' },
  ],
}

export default lesson
