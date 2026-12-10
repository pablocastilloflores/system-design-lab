import type { Lesson } from '../types'

/**
 * Módulo 09 · Sistemas Completos — reescritura v2 (7 pasos) del caso «Acortador de URLs».
 * Conserva de la versión anterior: HLD vs. LLD, la proporción 100:1, Base62 de 7 caracteres,
 * Redis + PostgreSQL, el 302 con cabecera Location y la analítica de clics asíncrona.
 *
 * Fuentes: ver `references` (visibles para el alumno).
 * Aritmética (no requiere fuente): 62⁷ = 3,521,614,606,208; 62¹⁰ ≈ 8.4×10¹⁷ < 2⁶³ ≈ 9.2×10¹⁸.
 * Todas las cifras de tráfico, tamaño de fila y proporción 80/20 son SUPUESTOS de enunciado y se dicen como tales.
 */
const lesson: Lesson = {
  id: 'diseno-acortador-urls',
  moduleId: '09-sistemas-completos',
  levelId: 4,
  orderInModule: 10,
  template: 'v2',
  title: 'Caso completo: HLD/LLD · Acortador de URLs',
  summary:
    'Diseña un acortador estilo bit.ly como en una entrevista: requisitos, estimación, API, modelo de datos, HLD, el LLD de la generación de códigos Base62 y la caché de redirecciones, y qué se rompe (y cómo crece) a 10×.',
  durationMin: 22,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: [
    'calculo-rapido',
    'rest-y-http',
    'cache-y-cdn',
    'sql-vs-nosql-indices',
    'replicacion-sharding-cap',
    'rate-limiting-retries',
    'outbox-cdc-idempotencia',
  ],
  introducesTerms: ['HLD', 'LLD', 'Base62', 'Snowflake ID', 'Caché negativa'],
  relatedChallengeIds: ['reto-cache-stampede', 'reto-hot-shard'],
  youWillLearn: [
    'Cómo ordenar un diseño completo: requisitos → estimación → API → datos → HLD → LLD → fallos',
    'Por qué un acortador es un sistema extremo de lecturas (100:1) y qué implica para la caché',
    'Cómo generar códigos cortos en Base62: hash, contador por bloques o Snowflake, y cómo evitar colisiones',
    'Por qué responder 302 y no 301, y cómo usar Idempotency-Key en la creación',
    'Cómo proteger la caché de un enlace viral (estampida, caché negativa, caché local)',
  ],
  defaultSim: {
    scenarioKind: 'stampede',
    qps: 2400,
    replicas: 4,
    cacheEnabled: true,
    cacheTtlSec: 300,
    nodeFailure: false,
    protocol: 'REST',
    readRatio: 0.98,
    stampedeProtection: false,
  },
  mission: {
    title: 'Mini-misión: Un enlace viral a 2,400 clics/s',
    goalText:
      'Un enlace se vuelve viral: 2,400 redirecciones/s, y su clave en Redis caduca cada pocos minutos. Con la caché encendida, logra CPU de la BD < 45%, p95 < 90 ms y 0% de errores.',
    hint: 'Hay dos problemas: con 4 réplicas la API ya va al límite (sube réplicas, como en tu estimación de pico) y, cuando la clave caduca, todos van a la BD a la vez (activa la Protección Stampede).',
    initialSim: {
      scenarioKind: 'stampede',
      qps: 2400,
      replicas: 4,
      cacheEnabled: true,
      cacheTtlSec: 300,
      nodeFailure: false,
      protocol: 'REST',
      readRatio: 0.98,
      stampedeProtection: false,
    },
    levers: ['stampedeProtection'],
    solutionHintPatch: { replicas: 6, stampedeProtection: true },
    evaluate: (p, res) => ({
      passed:
        p.qps >= 2400 &&
        p.cacheEnabled &&
        Boolean(p.stampedeProtection) &&
        res.dbCpuPct < 45 &&
        res.p95LatencyMs < 90 &&
        res.errorRatePct === 0,
      progressText: `${p.qps} QPS · Stampede: ${p.stampedeProtection ? 'ON' : 'OFF'} · CPU BD: ${res.dbCpuPct}% (meta < 45%) · p95: ${res.p95LatencyMs} ms · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'url-1',
      shortTitle: 'Requisitos',
      tag: 'PROBLEMA',
      title: 'Requisitos: qué hace el acortador y qué queda fuera',
      paragraphs: [
        'Cerraste el Nivel 3 tratando el costo y la energía como requisitos de diseño. En este último nivel juntas todo: cada caso es un producto distinto y lo diseñas completo, de los requisitos a los fallos. Los tres primeros (este acortador, el feed de una red social y la búsqueda de lo que está cerca) comparten un rasgo: se lee muchísimo más de lo que se escribe.',
        'Un enlace corto parece trivial hasta que lo imprimes en un cartel: si un día deja de redirigir, ese cartel queda roto y nadie puede corregirlo. Y si el enlace se vuelve viral, miles de clics por segundo piden la misma fila. Diseñarás un acortador estilo bit.ly: recibe una URL larga, devuelve una corta como go.ly/aB9x2K y redirige cada clic al destino. Lo harás como en un documento de diseño real, en 7 pasos: requisitos, estimación, API, datos, HLD, LLD y fallos.',
        'El HLD (diseño de alto nivel) es el mapa de cajas: balanceador, servicios, caché, base de datos y colas. El LLD (diseño de bajo nivel) abre UNA caja por dentro: tablas, índices, algoritmos y contratos exactos. Primero acuerdas el mapa; después haces zoom en la parte más difícil.',
        'Requisitos funcionales: (1) crear un enlace corto, con alias personalizado y fecha de caducidad opcionales; (2) redirigir al destino; (3) desactivar un enlace; (4) contar clics de forma aproximada.',
        'No funcionales: la redirección debe ser muy rápida y estar casi siempre disponible, porque hay enlaces impresos en carteles que nadie puede reemplazar; un enlace creado nunca se pierde; y los códigos no deben ser fáciles de adivinar. Fuera de alcance: analítica detallada por país o dispositivo, editar el destino, cuentas de pago y vista previa del enlace.',
      ],
      callout: {
        kind: 'idea',
        title: 'Ya lo sabes · Nuevo aquí',
        text: 'Ya lo sabes: estimar con números redondos (Estimación rápida), diseñar endpoints y códigos HTTP (REST y HTTP), poner una caché delante de la BD (Estrategias de caché y CDN), elegir índices (SQL vs. NoSQL, índices y transacciones) y reintentar sin duplicar (Outbox, CDC e Idempotencia). Nuevo aquí: el método HLD/LLD para ordenar un diseño completo, cómo generar códigos cortos únicos y la caché negativa (recordar también los códigos que NO existen).',
      },
      why: 'En una entrevista, y en un equipo real, el error más caro es resolver el problema equivocado. Escribir lo que queda FUERA de alcance evita que el diseño crezca sin control y te da permiso para decir «eso no lo cubro». Por eso, antes de dibujar, pregunta: ¿cuántas lecturas hay por cada escritura? ¿El destino puede cambiar? ¿Los enlaces caducan? ¿Los códigos pueden ser predecibles? Cada respuesta cambia una decisión posterior.',
      commonMistake:
        'Empezar dibujando Redis, Kafka y microservicios antes de saber cuántas lecturas hay por escritura o si el destino puede cambiar. Sin requisitos no puedes justificar ninguna caja.',
      hudPills: [
        { label: 'Funcionales', value: 'Crear · Redirigir · Desactivar · Contar', tone: 'blue' },
        { label: 'Fuera de alcance', value: 'Analítica detallada, edición', tone: 'neutral' },
      ],
      diagramNote: 'Dos usuarios muy distintos: quien crea un enlace (poco frecuente) y quien hace clic (muy frecuente)',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'creator', label: 'Creador', sublabel: 'Crea 1 enlace', kind: 'client', x: 120, y: 125, tone: 'amber', status: 'normal' },
        { id: 'visitor', label: 'Visitantes', sublabel: 'Hacen clic', kind: 'client', x: 120, y: 320, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'Acortador',
          sublabel: 'Caja negra por ahora',
          kind: 'api',
          x: 410,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Recibe URLs largas, devuelve códigos cortos y redirige cada clic a su destino.',
            analogy: 'El guardarropa de un teatro: entregas el abrigo (URL larga) y te dan una ficha corta para recuperarlo.',
            samplePayload: 'go.ly/aB9x2K → https://ejemplo.com/articulo/muy/largo?utm=...',
          },
        },
        { id: 'db', label: 'Almacén', sublabel: 'código → URL', kind: 'db', x: 665, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'creator', to: 'api', type: 'request', label: 'URL larga' },
        { id: 'e2', from: 'visitor', to: 'api', type: 'request', label: 'Clic' },
        { id: 'e3', from: 'api', to: 'db', type: 'request', label: 'Guarda / lee' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 300 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'url-2',
      shortTitle: 'Estimación',
      tag: 'TÉCNICA',
      title: 'Estimación rápida: 100 lecturas por cada escritura',
      paragraphs: [
        'Usa el método de la lección «Estimación rápida»: 1 día ≈ 10⁵ segundos y pico ≈ promedio × 3. Los números de entrada son SUPUESTOS del enunciado, no datos de un producto real: 1 millón de enlaces nuevos al día y, en promedio, 100 clics por cada enlace creado (proporción 100:1).',
        'Escrituras: 10⁶ ÷ 10⁵ = 10 QPS en promedio y unos 30 en pico. Lecturas: 10⁸ clics ÷ 10⁵ = 1,000 QPS en promedio y unos 3,000 en pico. Conclusión: el sistema vive de lecturas. La caché decide el rendimiento; las escrituras casi no pesan.',
        'Almacenamiento: supón 500 bytes por fila (URL larga, código, fechas y dueño). 10⁶ × 500 B = 500 MB al día ≈ 180 GB al año ≈ 0.9 TB en 5 años, unos 1,800 millones de enlaces. Cabe en un PostgreSQL con réplicas: todavía no hace falta Sharding.',
        'Ancho de banda: una respuesta 302 es casi solo cabeceras; supón 500 bytes. 3,000 × 500 B ≈ 1.5 MB/s en pico: trivial. Caché: si el 20% de los enlaces recibe casi todos los clics (supuesto 80/20), guardar el 20% de los clics diarios cuesta 2×10⁷ × 500 B ≈ 10 GB de RAM: cabe en un solo nodo Redis.',
      ],
      why: 'Estimar antes de diseñar es una costumbre que Google volvió famosa: Jeff Dean la defendió en su charla de LADIS 2009, con su lista de «números que todo ingeniero debería conocer», para descartar en una servilleta los diseños que no escalan antes de escribir código. Aquí la cuenta revela que el sistema vive de lecturas, y ese dato decide la arquitectura antes de dibujar una sola caja.',
      infoCard: {
        title: 'Napkin math (todo son supuestos)',
        rows: [
          { label: 'Escrituras', value: '10 QPS (pico 30)' },
          { label: 'Lecturas', value: '1,000 QPS (pico 3,000)', highlight: 'warn' },
          { label: 'Disco a 5 años', value: '≈ 0.9 TB', highlight: 'good' },
          { label: 'RAM de caché', value: '≈ 10 GB (80/20)', highlight: 'good' },
        ],
      },
      commonMistake:
        'Dimensionar con el promedio (1,000 QPS) y olvidar el pico (3,000 QPS), o presentar los supuestos como datos. Di siempre «supongo 1 millón de enlaces al día» en voz alta: así quien te evalúa puede corregir la entrada sin descartar tu método.',
      hudPills: [
        { label: 'Lectura : escritura', value: '100 : 1', tone: 'amber' },
        { label: 'Pico de lecturas', value: '≈ 3,000 QPS', tone: 'coral' },
        { label: 'Disco 5 años', value: '≈ 0.9 TB', tone: 'olive' },
      ],
      diagramNote: 'La estimación ya sugiere la arquitectura: mucha RAM para lecturas, una sola BD para escrituras',
      changedNodeIds: ['cache'],
      nodes: [
        { id: 'client', label: '10⁸ clics/día', sublabel: 'Supuesto', kind: 'client', x: 110, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API', sublabel: 'Pico ≈ 3,000 QPS', kind: 'api', x: 380, y: 220, tone: 'blue', status: 'normal' },
        { id: 'cache', label: 'Redis', sublabel: '≈ 10 GB calientes', kind: 'cache', x: 640, y: 115, tone: 'olive', status: 'highlighted' },
        { id: 'db', label: 'PostgreSQL', sublabel: '≈ 180 GB/año', kind: 'db', x: 640, y: 325, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: '1,000 QPS' },
        { id: 'e2', from: 'api', to: 'cache', type: 'request', label: 'Casi todo' },
        { id: 'e3', from: 'api', to: 'db', type: 'request', label: '10 QPS escritura', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'url-3',
      shortTitle: 'API',
      tag: 'TÉCNICA',
      title: 'API: tres endpoints, códigos de error claros y POST idempotente',
      paragraphs: [
        'Bastan tres endpoints REST. POST /api/v1/links con { long_url, alias?, expires_at? } responde 201 Created con { code, short_url }. GET /{code} responde 302 Found con la cabecera Location: <URL larga>. DELETE /api/v1/links/{code} desactiva el enlace y responde 204 No Content.',
        'Errores: 400 si la URL es inválida o apunta a tu propio dominio (crearía bucles de redirección), 409 Conflict si el alias pedido ya existe, 429 Too Many Requests si alguien crea enlaces en masa, 404 si el código no existe y 410 Gone si el enlace caducó o fue desactivado.',
        'Idempotencia: si la app reintenta el POST tras un timeout, podrías crear dos códigos para la misma intención. Exige una cabecera Idempotency-Key: el servidor guarda la clave junto con la respuesta y, ante el reintento, devuelve el mismo código. GET y DELETE ya son idempotentes por naturaleza.',
        '¿301 o 302? RFC 9110 (2022, §15.1) incluye el 301 entre los códigos cacheables por defecto: el navegador puede recordar el destino y no volver a preguntarte. Ahorras tráfico, pero pierdes el conteo de clics y no puedes desactivar el enlace para quien ya lo visitó. El 302 no es cacheable por defecto: cada clic pasa por ti. Elegimos 302.',
      ],
      why: 'Un timeout no dice si el servidor alcanzó a crear el recurso, y reintentar a ciegas un POST puede duplicarlo. Stripe explicó en 2017 (Brandur Leach, «Designing robust and predictable APIs with idempotency») cómo su cabecera Idempotency-Key permite reintentar sin cobrar dos veces; hoy la IETF trabaja en estandarizarla. Un enlace duplicado no es grave, pero el patrón es el mismo que protege un pago.',
      whenNotToUse:
        'El 301 sí conviene cuando el destino nunca cambiará y no necesitas contar clics, por ejemplo al migrar un dominio antiguo al nuevo: dejas que navegadores y buscadores recuerden la redirección y te ahorras ese tráfico.',
      hudPills: [
        { label: 'Crear', value: 'POST → 201 (+ Idempotency-Key)', tone: 'blue' },
        { label: 'Redirigir', value: 'GET → 302 Location', tone: 'olive' },
        { label: 'Errores', value: '400 · 404 · 409 · 410 · 429', tone: 'coral' },
      ],
      diagramNote: 'Arriba, la creación idempotente; abajo, la redirección 302 que no queda guardada en el navegador',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'creator', label: 'App Creador', sublabel: 'Reintenta tras timeout', kind: 'client', x: 120, y: 120, tone: 'amber', status: 'normal' },
        { id: 'visitor', label: 'Navegador', sublabel: 'Sigue Location', kind: 'client', x: 120, y: 325, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'API Acortador',
          sublabel: 'REST v1',
          kind: 'api',
          x: 455,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Expone el contrato: crear (idempotente), redirigir (302) y desactivar (204).',
            samplePayload: 'POST /api/v1/links · Idempotency-Key: 7f3a… → 201 { "code": "aB9x2K" }',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'creator', to: 'api', type: 'request', label: 'POST + clave' },
        { id: 'e2', from: 'api', to: 'creator', type: 'response', label: '201 mismo code' },
        { id: 'e3', from: 'visitor', to: 'api', type: 'request', label: 'GET /aB9x2K' },
        { id: 'e4', from: 'api', to: 'visitor', type: 'response', label: '302 Location' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 220, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e4', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'url-4',
      shortTitle: 'Datos',
      tag: 'CLAVE',
      title: 'Modelo de datos: una búsqueda por clave y los clics aparte',
      paragraphs: [
        'Tabla principal: links(id BIGINT PRIMARY KEY, code VARCHAR UNIQUE, long_url TEXT, owner_id, created_at, expires_at, is_active). El acceso dominante es uno solo: «dame long_url para este code», una búsqueda por clave exacta que el índice único (un B-Tree) resuelve con muy pocas lecturas de disco.',
        'Los clics van aparte. NO hagas UPDATE links SET clicks = clicks + 1 en cada redirección: un enlace viral concentraría miles de escrituras por segundo sobre la MISMA fila, que se bloquea en cada actualización. Mejor: la API publica un evento «clic» en una cola y un worker suma por lotes en click_counts(code, día, total).',
        '¿SQL o NoSQL? Las dos sirven: en el fondo es un almacén clave-valor. Elegimos PostgreSQL porque la estimación (≈ 0.9 TB en 5 años) cabe en un primario con réplicas de lectura, la restricción UNIQUE resuelve gratis los alias repetidos y el equipo ya lo conoce. Un almacén clave-valor distribuido (DynamoDB, Cassandra) gana con decenas de TB o con escrituras en varias regiones.',
      ],
      why: 'Un contador dentro de la fila del enlace parece lo más simple, pero convierte cada clic en una escritura sobre un único punto caliente. Separar la lectura (código → URL) de la analítica (cuántos clics) permite que cada parte escale y falle por su cuenta.',
      whenNotToUse:
        'La cola y el worker sobran si tienes pocos clics por segundo y una analítica que puede perder algún dato: un UPDATE directo es más simple de operar. Introdúcelos cuando la fila caliente aparezca en tus métricas.',
      hudPills: [
        { label: 'Acceso', value: 'Por clave exacta (code)', tone: 'olive' },
        { label: 'Clics', value: 'Cola + suma por lotes', tone: 'lavender' },
      ],
      diagramNote: 'La redirección solo lee links; los clics viajan por la cola y se suman fuera del camino crítico',
      changedNodeIds: ['queue', 'counts'],
      nodes: [
        { id: 'api', label: 'API Redirect', sublabel: 'Lee por code', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'db',
          label: 'links',
          sublabel: 'UNIQUE (code)',
          kind: 'db',
          x: 400,
          y: 110,
          tone: 'lavender',
          status: 'highlighted',
          inspector: {
            role: 'Guarda la correspondencia código → URL larga; el índice único impide códigos repetidos.',
            samplePayload: "SELECT long_url FROM links WHERE code = 'aB9x2K' AND is_active",
          },
        },
        { id: 'queue', label: 'Cola de clics', sublabel: 'Evento por clic', kind: 'queue', x: 400, y: 330, tone: 'amber', status: 'highlighted' },
        { id: 'worker', label: 'Worker', sublabel: 'Suma por lotes', kind: 'service', x: 665, y: 330, tone: 'blue', status: 'normal' },
        { id: 'counts', label: 'click_counts', sublabel: 'code · día · total', kind: 'db', x: 665, y: 110, tone: 'olive', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'SELECT por code' },
        { id: 'e2', from: 'api', to: 'queue', type: 'event', label: 'clic', dashed: true },
        { id: 'e3', from: 'queue', to: 'worker', type: 'event', label: 'Lote' },
        { id: 'e4', from: 'worker', to: 'counts', type: 'request', label: '+N clics' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e2', durationMs: 600, dwellMs: 120, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e4', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'url-5',
      shortTitle: 'HLD',
      tag: 'SOLUCIÓN',
      title: 'HLD: el camino de lectura y el recorrido de un clic',
      paragraphs: [
        'Dos caminos con perfiles opuestos. Lectura (≈ 99% del tráfico): balanceador → API de redirección sin estado, con varias réplicas → Redis → PostgreSQL solo si la caché falla. Escritura (≈ 1%): API de enlaces → generador de IDs → PostgreSQL primario.',
        'Recorrido de un clic en go.ly/aB9x2K: (1) DNS y TLS llevan al navegador hasta el balanceador; (2) una réplica de la API busca «aB9x2K» en Redis; (3) si hay acierto, responde 302 con Location en pocos milisegundos; (4) si falla, lee una réplica de PostgreSQL, guarda el resultado en Redis con TTL y responde; (5) en paralelo, publica el evento de clic sin esperarlo.',
        'Separar lectura y escritura permite tener muchas réplicas de redirección sin tocar la creación, y que un pico viral no frene a quien crea enlaces. Como las réplicas no guardan estado, el balanceador puede sumar o quitar réplicas, o rodear una caída, sin que nadie lo note.',
      ],
      why: 'Poner una caché delante de la base de datos y separar el camino de lectura es la respuesta clásica a una carga dominada por lecturas. Facebook describió en NSDI 2013 («Scaling Memcache at Facebook», Nishtala y coautores) cómo una capa de memcached frente a MySQL atendía miles de millones de peticiones por segundo, de modo que la BD solo veía los fallos de caché. El acortador aplica la misma idea a menor escala.',
      whenNotToUse:
        'No hacen falta dos microservicios el día 1: con 30 QPS de escritura, un solo servicio con dos rutas (POST y GET) y despliegue único es más fácil de operar. Sepáralos cuando la carga o los equipos lo pidan; el diagrama lógico sigue siendo el mismo.',
      hudPills: [
        { label: 'Lectura', value: 'LB → API → Redis', tone: 'olive' },
        { label: 'Si falla la caché', value: 'Réplica de PostgreSQL', tone: 'lavender' },
      ],
      diagramNote: 'Recorrido de un clic: el acierto en Redis evita tocar la base de datos',
      changedNodeIds: ['cache'],
      simPreset: { scenarioKind: 'general', cacheEnabled: true, replicas: 4 },
      nodes: [
        { id: 'client', label: 'Visitante', sublabel: 'GET /aB9x2K', kind: 'client', x: 95, y: 220, tone: 'amber', status: 'normal' },
        { id: 'lb', label: 'Balanceador', sublabel: 'HTTPS', kind: 'lb', x: 265, y: 220, tone: 'olive', status: 'normal' },
        { id: 'api', label: 'API Redirect', sublabel: 'Sin estado ×N', kind: 'api', x: 445, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'cache',
          label: 'Redis',
          sublabel: 'code → URL',
          kind: 'cache',
          x: 650,
          y: 110,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Responde casi todas las búsquedas desde RAM; la BD solo atiende los fallos de caché.',
            samplePayload: 'GET link:aB9x2K → "https://ejemplo.com/articulo…"',
          },
        },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Réplicas de lectura', kind: 'db', x: 650, y: 330, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'lb', type: 'request', label: 'Clic' },
        { id: 'e2', from: 'lb', to: 'api', type: 'request' },
        { id: 'e3', from: 'api', to: 'cache', type: 'request', label: 'GET code' },
        { id: 'e4', from: 'api', to: 'db', type: 'request', label: 'Solo si miss', dashed: true },
        { id: 'e5', from: 'api', to: 'client', type: 'response', label: '302' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 100 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 120 },
        { edgeId: 'e3', durationMs: 600, dwellMs: 180, burst: 'ok' },
        { edgeId: 'e4', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e5', durationMs: 700, dwellMs: 320, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'url-6',
      shortTitle: 'LLD: IDs y caché',
      tag: 'TÉCNICA',
      title: 'LLD a fondo: generar códigos Base62 sin colisiones y cachear redirecciones',
      paragraphs: [
        'Base62 escribe un número con 62 símbolos (0–9, a–z, A–Z), igual que pasar a otra base: 125 = 2 × 62 + 1 → «21». Con 7 caracteres hay 62⁷ ≈ 3.5 billones (3.5 × 10¹²) de códigos; tus ≈ 1,800 millones de enlaces en 5 años ocuparían apenas el 0.05%.',
        'Opción A, hash: calcula SHA-256 de la URL larga y toma 7 caracteres en Base62. La misma URL produce el mismo código, pero dos URLs distintas pueden chocar: intentas el INSERT y, si la restricción UNIQUE lo rechaza, añades una «sal» y repites. Y dos personas que acortan la misma URL compartirían código y estadísticas.',
        'Opción B, contador: un número que solo crece (una secuencia de PostgreSQL o INCR de Redis) pasado a Base62. Cero colisiones por construcción. Pero un contador central es un SPOF y un cuello de botella, y los códigos son predecibles: quien vea aB9x2K puede probar aB9x2L y descubrir enlaces ajenos.',
        'Arreglos: cada réplica reserva bloques de 1,000 números de una vez (una escritura por bloque, no por enlace; si la réplica cae, solo queda un hueco en la numeración). Antes de codificar, aplica una permutación reversible, como multiplicar por una constante sin factores 2 ni 31, módulo 62⁷: sigue sin colisiones y ya no es obvio. No es cifrado: para enlaces privados, usa códigos aleatorios más largos.',
        'Opción C, Snowflake ID (Twitter, 2010): 64 bits con marca de tiempo, número de máquina y secuencia, así que cada máquina genera IDs únicos sin coordinarse con las demás. Es excelente como clave interna, pero en Base62 ocupa 10 u 11 caracteres: demasiado para un enlace «corto».',
        'Caché de redirecciones: Cache-Aside con TTL (código → URL). Como un enlace casi nunca cambia, el TTL puede ser largo; al desactivarlo, borras la clave de Redis. Guarda también los «no existe» con un TTL corto, lo que se llama caché negativa: así un bot que prueba códigos al azar no llega a la BD en cada intento.',
        'Enlace viral: cuando su clave caduca, miles de peticiones fallan a la vez y van juntas a la BD (Cache Stampede). Agrupa las peticiones por clave para que solo una recargue, y suma jitter al TTL. Si una sola clave recibe más tráfico del que aguanta un nodo Redis, añade en cada réplica una caché local en memoria de pocos segundos.',
      ],
      infoCard: {
        title: 'Cómo generar el código',
        rows: [
          { label: 'Hash + reintento', value: 'Dedup gratis · colisiones', highlight: 'warn' },
          { label: 'Contador por bloques', value: '0 colisiones · permutar', highlight: 'good' },
          { label: 'Snowflake', value: 'Sin coordinación · 10–11 chars', highlight: 'warn' },
        ],
      },
      why: 'Twitter presentó Snowflake en 2010 porque necesitaba IDs únicos, de 64 bits y aproximadamente ordenados por tiempo, generados en muchas máquinas a la vez sin un contador central que fuera cuello de botella.',
      commonMistake:
        'Comprobar «¿ya existe este código?» con un SELECT y luego hacer el INSERT. Dos réplicas pasan el chequeo al mismo tiempo y una pisa a la otra. Deja que la restricción UNIQUE de la BD decida y reintenta ante el error de clave duplicada.',
      hudPills: [
        { label: 'Base62 (7 chars)', value: '62⁷ ≈ 3.5 × 10¹²', tone: 'lavender' },
        { label: 'Elegido', value: 'Contador por bloques + permutación', tone: 'olive' },
        { label: 'Enlace viral', value: 'Agrupar + jitter + caché local', tone: 'amber' },
      ],
      diagramNote: 'Abre el Simulador What-If: con la Protección Stampede, la expiración de la clave viral ya no golpea la BD',
      changedNodeIds: ['idgen', 'cache'],
      simPreset: { scenarioKind: 'stampede', cacheEnabled: true, stampedeProtection: true },
      nodes: [
        { id: 'api', label: 'API Enlaces', sublabel: 'Codifica Base62', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal', badge: 'aB9x2K' },
        {
          id: 'idgen',
          label: 'Generador IDs',
          sublabel: 'Bloques de 1,000',
          kind: 'service',
          x: 400,
          y: 110,
          tone: 'amber',
          status: 'highlighted',
          inspector: {
            role: 'Entrega rangos de números únicos; cada réplica los gasta localmente sin volver a preguntar.',
            analogy: 'Un talonario de boletos numerados: pides un talonario entero, no un boleto cada vez.',
            samplePayload: 'reserva → [2,048,000 … 2,048,999]',
          },
        },
        { id: 'db', label: 'PostgreSQL', sublabel: 'UNIQUE (code)', kind: 'db', x: 665, y: 110, tone: 'lavender', status: 'normal' },
        {
          id: 'cache',
          label: 'Redis',
          sublabel: 'TTL + jitter',
          kind: 'cache',
          x: 400,
          y: 330,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Guarda código → URL y también los «no existe» con TTL corto (caché negativa).',
            samplePayload: 'SET link:zzzzzz "∅" EX 60',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'idgen', type: 'request', label: 'Pide bloque' },
        { id: 'e2', from: 'idgen', to: 'db', type: 'request', label: 'Reserva rango' },
        { id: 'e3', from: 'api', to: 'cache', type: 'request', label: 'code → URL' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'url-7',
      shortTitle: 'Fallos y 10×',
      tag: 'RESUMEN',
      title: 'Fallos, trade-offs y cómo crecer a 10×',
      paragraphs: [
        'Si Redis cae, todas las lecturas van a PostgreSQL (≈ 3,000 QPS en pico según tu estimación). Protege la BD con réplicas de lectura, un límite de consultas concurrentes y Load Shedding: es mejor devolver algunos 503 que tumbarla. Si cae el primario, hay failover; las redirecciones siguen desde la caché y las réplicas, y solo la creación falla unos segundos.',
        'Abuso: los acortadores son una herramienta favorita del phishing. Aplica Rate Limiter por usuario e IP en el POST, revisa los destinos de forma asíncrona contra listas de URLs maliciosas y, si hace falta, desactiva el enlace (is_active = false) y borra su clave de la caché.',
        'A 10× (supuesto: 10 millones de enlaces al día, ≈ 30,000 redirecciones/s en pico): más réplicas sin estado, Redis en clúster, respuestas 302 cacheadas unos segundos en el CDN (con un Cache-Control explícito) y la tabla links repartida por hash del código, o un almacén clave-valor distribuido. Los clics pasan a Kafka y a una base de datos analítica.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes diseñar un sistema completo en 7 pasos y proteger con caché una lectura que se repite miles de veces. Lo que falta es el caso en que cada escritura se multiplica: un post de una red social se escribe una vez, pero debe aparecer en el inicio de miles o millones de seguidores, rápido y sin mostrar nunca lo que se borró.',
      },
      whenNotToUse:
        'No construyas la versión 10× el primer día. Con 1,000 QPS, un PostgreSQL con réplicas, un Redis y unas pocas réplicas de API sobran. Cada pieza extra (clúster, CDN, Kafka) suma costo y modos de fallo: agrégalas cuando tus métricas, no tu imaginación, lo pidan.',
      recapTable: {
        headers: ['Decisión', 'Elegimos', 'Alternativa', 'Por qué / fuente'],
        rows: [
          ['Código HTTP', '302 Found', '301', '301 es cacheable por defecto: perderías clics (RFC 9110 §15.1, 2022)'],
          ['Generación de IDs', 'Contador por bloques + permutación + Base62', 'Hash con reintento; Snowflake', 'Cero colisiones; Snowflake ocupa 10–11 caracteres (Twitter, 2010)'],
          ['Almacenamiento', 'PostgreSQL + réplicas de lectura', 'KV distribuido', '≈ 0.9 TB en 5 años (estimación con supuestos)'],
          ['Caché', 'Cache-Aside, TTL largo + caché negativa', 'Sin caché', '100 lecturas : 1 escritura; ≈ 10 GB de RAM (supuesto 80/20)'],
          ['Enlace viral', 'Agrupar por clave + jitter + caché local', 'Más RAM en Redis', 'La estampida la causa la expiración, no la falta de memoria'],
          ['Clics', 'Evento a la cola + suma por lotes', 'UPDATE por clic', 'Evita miles de escrituras sobre la misma fila'],
          ['Reintentos del POST', 'Idempotency-Key', 'Nada', 'Un timeout no crea dos códigos'],
        ],
      },
      hudPills: [
        { label: 'Si cae Redis', value: 'Réplicas + Load Shedding', tone: 'coral' },
        { label: 'A 10×', value: 'CDN + clúster + partición', tone: 'blue' },
      ],
      diagramNote: 'La arquitectura a 10×: el borde absorbe los enlaces más populares y la BD se reparte por código',
      nodes: [
        { id: 'client', label: 'Visitantes', sublabel: '≈ 30,000 QPS pico', kind: 'client', x: 95, y: 220, tone: 'amber', status: 'normal' },
        { id: 'cdn', label: 'CDN', sublabel: '302 por segundos', kind: 'cdn', x: 270, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'api', label: 'API Redirect', sublabel: 'Sin estado ×N', kind: 'api', x: 450, y: 220, tone: 'blue', status: 'normal' },
        { id: 'cache', label: 'Redis Clúster', sublabel: 'Caché + negativa', kind: 'cache', x: 655, y: 110, tone: 'olive', status: 'normal' },
        { id: 'db', label: 'links', sublabel: 'Partición por code', kind: 'db', x: 655, y: 330, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'cdn', type: 'request', label: 'Clic' },
        { id: 'e2', from: 'cdn', to: 'api', type: 'request', label: 'Si no está' },
        { id: 'e3', from: 'api', to: 'cache', type: 'request', label: 'GET code' },
        { id: 'e4', from: 'api', to: 'db', type: 'request', label: 'Miss', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 120, burst: 'ok' },
        { edgeId: 'e2', durationMs: 600, dwellMs: 120 },
        { edgeId: 'e3', durationMs: 600, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e4', durationMs: 650, dwellMs: 300 },
      ],
    },
  ],
  references: [
    {
      title: 'RFC 9110: HTTP Semantics',
      publisher: 'IETF',
      year: 2022,
      url: 'https://www.rfc-editor.org/rfc/rfc9110.html',
      confidence: 'alta',
      note: '301 es cacheable por defecto y 302 no (§15.1).',
    },
    {
      title: 'Cacheable',
      publisher: 'MDN Web Docs (Mozilla)',
      year: 2026,
      url: 'https://developer.mozilla.org/en-US/docs/Glossary/Cacheable',
      confidence: 'alta',
      note: 'Lista de códigos de estado cacheables: 301 sí, 302 no.',
    },
    {
      title: 'Announcing Snowflake',
      publisher: 'Twitter Engineering',
      year: 2010,
      url: 'https://blog.x.com/engineering/en_us/a/2010/announcing-snowflake',
      confidence: 'media',
      note: 'IDs de 64 bits con marca de tiempo, máquina y secuencia.',
    },
  ],
}

export default lesson
