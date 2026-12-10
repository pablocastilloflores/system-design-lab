import type { Lesson } from '../types'

/**
 * Módulo 04 · Almacenamiento — reescritura v2 de `objetos-busqueda-media` (segunda del módulo, justo después de `sql-vs-nosql-indices`).
 * Arranca recogiendo la advertencia de esa lección sobre `LIKE '%texto%'`. Aún no se enseñó replicación:
 * el desfase del buscador se explica en llano, sin el término «consistencia eventual».
 * Fuentes: ver `references` (visibles para el alumno).
 */
const lesson: Lesson = {
  id: 'objetos-busqueda-media',
  moduleId: '04-almacenamiento',
  levelId: 2,
  orderInModule: 13,
  template: 'v2',
  title: 'Object storage, URLs prefirmadas y búsqueda textual',
  summary:
    'Dónde guardar fotos, PDFs y videos (disco, base de datos u Object Storage), cómo subirlos sin que pasen por tu API con una URL prefirmada, por qué poner una CDN delante, por qué LIKE \'%texto%\' no puede usar un B-Tree, cómo funciona un índice invertido con relevancia BM25 y cuándo vale la pena separar un motor de búsqueda.',
  durationMin: 14,
  difficulty: 'Intermedio',
  recommended4thSem: true,
  available: true,
  prerequisites: ['sql-vs-nosql-indices', 'cache-y-cdn'],
  introducesTerms: ['Object Storage', 'URL prefirmada', 'egress', 'Índice Invertido', 'Tokenización', 'FTS', 'BM25'],
  relatedChallengeIds: ['reto-presigned-uploads'],
  youWillLearn: [
    'Por qué los archivos van a Object Storage y sus metadatos a PostgreSQL, y no al disco del servidor ni a la BD',
    'Cómo funciona una URL prefirmada y por qué NO es de un solo uso',
    'Qué gana una app al poner una CDN delante de sus medios',
    'Cómo un índice invertido y la tokenización permiten buscar palabras dentro de textos (PostgreSQL FTS)',
    'Cómo ordena resultados BM25 y cuándo conviene separar un motor de búsqueda dedicado',
  ],
  defaultSim: {
    scenarioKind: 'uploads',
    qps: 900,
    replicas: 2,
    cacheEnabled: true,
    cacheTtlSec: 120,
    nodeFailure: false,
    protocol: 'REST',
    presignedUploads: false,
  },
  mission: {
    title: 'Mini-misión: Saca los bytes de tu API',
    goalText:
      'Los usuarios suben videos y PDFs de 50 MB que pasan enteros por tu API (los metadatos ya están en caché). Con 900 QPS, deja la CPU de la API bajo 50 %, el p95 bajo 110 ms, el costo bajo $450/mes y 0 % de errores.',
    hint: 'Agregar réplicas sube el costo y no quita los bytes del camino. Activa la URL prefirmada: el navegador sube directo al bucket y la API solo firma el permiso.',
    initialSim: {
      scenarioKind: 'uploads',
      qps: 900,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 120,
      nodeFailure: false,
      protocol: 'REST',
      presignedUploads: false,
    },
    levers: ['presignedUploads'],
    solutionHintPatch: { presignedUploads: true },
    evaluate: (p, res) => ({
      passed:
        Boolean(p.presignedUploads) &&
        p.qps >= 900 &&
        res.apiCpuPct < 50 &&
        res.p95LatencyMs < 110 &&
        res.monthlyCostUsd < 450 &&
        res.errorRatePct === 0,
      progressText: `URL prefirmada: ${p.presignedUploads ? 'ON' : 'OFF'} · CPU API: ${res.apiCpuPct}% (meta < 50%) · p95: ${res.p95LatencyMs} ms · Costo: $${res.monthlyCostUsd}/mes`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'obj-1',
      shortTitle: '¿Dónde guardo?',
      tag: 'PROBLEMA',
      title: '¿Dónde guardo una foto de 5 MB? Disco, base de datos u Object Storage',
      paragraphs: [
        'La lección «SQL vs. NoSQL, índices y transacciones» dejó dos cosas que una tabla con B-Tree hace mal. Una ya la anunció: buscar una palabra suelta dentro de un texto (LIKE \'%texto%\'). La otra es guardar archivos grandes. Esta lección resuelve ambas; empecemos por los archivos.',
        'En tu plataforma de cursos, los alumnos suben fotos de perfil y PDFs de tareas, y los profesores, videos de clase. Tentación 1: guardarlos en el disco del servidor API. Funciona con un servidor; con tres detrás del balanceador, la foto quedó en el servidor 1 y la siguiente petición cae en el 2. Además rompe la regla Stateless: si ese servidor muere, los archivos mueren con él.',
        'Tentación 2: guardarlos dentro de la base de datos como bytes (BYTEA o BLOB). Ahora cada respaldo copia gigas de video, la RAM de la BD se llena de archivos en vez de índices y filas frecuentes, y cada descarga ocupa una conexión de la BD. Usas el almacenamiento más caro y delicado para el dato que menos lo necesita.',
        'Lo habitual es Object Storage (Amazon S3, Cloudflare R2, Google Cloud Storage): cada archivo es un objeto con una clave única (avatars/42/v3.webp) dentro de un bucket, un espacio con nombre y permisos propios. Escala casi sin límite, se cobra por uso y entrega por HTTP. En PostgreSQL guardas solo los metadatos: dueño, clave, tamaño, tipo y estado.',
      ],
      why: 'Los archivos y las filas tienen necesidades opuestas: las filas son pequeñas, cambian seguido y se consultan con filtros; los archivos son grandes, casi nunca cambian y se leen enteros. Separarlos deja a cada sistema hacer lo que mejor sabe.',
      whenNotToUse:
        'Para archivos diminutos que siempre se leen junto con su fila (un ícono de 2 KB, una firma corta), guardarlos en la BD es aceptable y más simple. Object Storage brilla con archivos grandes o numerosos que se leen por separado.',
      hudPills: [
        { label: 'Bytes', value: 'Object Storage', tone: 'olive' },
        { label: 'Metadatos', value: 'PostgreSQL', tone: 'lavender' },
      ],
      diagramNote: 'La API guarda la referencia en PostgreSQL; el archivo vive en el bucket, no en su disco',
      changedNodeIds: ['s3'],
      nodes: [
        { id: 'api', label: 'API', sublabel: 'Sin archivos en disco', kind: 'api', x: 150, y: 220, tone: 'blue', status: 'normal' },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Dueño · clave · estado', kind: 'db', x: 480, y: 120, tone: 'lavender', status: 'normal' },
        {
          id: 's3',
          label: 'Object Storage',
          sublabel: 'Bucket: avatars/',
          kind: 'storage',
          x: 520,
          y: 320,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Guarda archivos como objetos identificados por clave, separados de tus servidores y de tu BD.',
            analogy: 'Una bodega de paquetes con etiquetas: tu cuaderno (la BD) solo anota en qué estante está cada uno.',
            samplePayload: 'avatars/42/v3.webp · 5 MB · image/webp',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'Guarda la clave' },
        { id: 'e2', from: 'db', to: 's3', type: 'event', label: 'Referencia', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 320 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'obj-2',
      shortTitle: 'URL prefirmada',
      tag: 'SOLUCIÓN',
      title: 'URL prefirmada: el navegador sube directo, tu API solo da permiso',
      paragraphs: [
        'Si un video de 50 MB pasa por tu API, su servidor recibe los 50 MB y los reenvía al bucket: ocupa red, memoria y una conexión durante toda la subida. Con 100 subidas a la vez, la API deja de atender todo lo demás.',
        'La salida es una URL prefirmada: tu API, que tiene las credenciales, firma una URL que autoriza UNA operación concreta (PUT de avatars/42/v3.webp) hasta una hora de vencimiento. El navegador sube directo al bucket con esa URL y tu API nunca toca los bytes.',
        'Flujo completo: (1) el cliente pide permiso y la API valida quién es y qué quiere subir; (2) la API registra el objeto en la BD como «pendiente» y devuelve la URL; (3) el navegador sube; (4) un proceso en segundo plano verifica tamaño, tipo real y checksum, y recién entonces lo marca «listo».',
      ],
      why: 'Antes, los archivos pasaban por el servidor web porque era el único que podía comprobar permisos. La URL prefirmada separa ambas tareas: la autorización la decide tu API; el transporte de bytes lo hace el servicio construido para eso.',
      commonMistake:
        'Dar URLs que vencen en días «para que no fallen», escribirlas completas en los logs o confiar en el tipo de archivo que declara el cliente. Usa vencimientos de minutos, una clave generada por el servidor (no el nombre que manda el usuario) y verifica el contenido después de subir.',
      callout: {
        kind: 'warning',
        title: 'No es de un solo uso (Amazon S3)',
        text: 'Según la documentación de S3, una URL prefirmada funciona como un token al portador: quien la tenga puede usarla, y varias veces, hasta que venza (máximo 7 días con Signature Version 4).',
      },
      hudPills: [
        { label: 'Bytes por la API', value: '0 MB', tone: 'olive' },
        { label: 'Vencimiento', value: 'Minutos, no días', tone: 'amber' },
      ],
      diagramNote: 'La API firma el permiso y anota el objeto como «pendiente»; el navegador sube los 50 MB directo al bucket',
      changedNodeIds: ['s3'],
      simPreset: { scenarioKind: 'uploads', presignedUploads: true },
      nodes: [
        { id: 'client', label: 'Navegador', sublabel: 'Archivo 50 MB', kind: 'client', x: 100, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'API',
          sublabel: 'Firma URL · 5 min',
          kind: 'api',
          x: 350,
          y: 80,
          tone: 'blue',
          status: 'normal',
          inspector: {
            role: 'Comprueba quién sube qué y firma un permiso temporal para una sola clave de objeto.',
            samplePayload: 'PUT https://bucket…/avatars/42/v3.webp?X-Amz-Expires=300&X-Amz-Signature=…',
          },
        },
        { id: 's3', label: 'Object Storage', sublabel: 'Recibe el PUT', kind: 'storage', x: 615, y: 220, tone: 'olive', status: 'highlighted', badge: 'DIRECT PUT' },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Estado: pendiente', kind: 'db', x: 350, y: 345, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: '1. Pide URL' },
        { id: 'e2', from: 'client', to: 's3', type: 'response', label: '2. PUT directo' },
        { id: 'e3', from: 'api', to: 'db', type: 'event', label: 'Pendiente', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 120, burst: 'ok' },
        { edgeId: 'e3', durationMs: 600, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 780, dwellMs: 260, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'obj-3',
      shortTitle: 'CDN para medios',
      tag: 'TÉCNICA',
      title: 'Una CDN delante de los medios: descargar cerca del usuario',
      paragraphs: [
        'Subir es la mitad. Si cada vez que alguien ve un video lo descarga desde un bucket en otro continente, pagas la distancia en latencia y pagas el egress (el tráfico de salida que factura la nube). Con una CDN delante, la primera visita lleva el archivo al servidor cercano y las siguientes se sirven desde ahí.',
        'Para que la caché funcione bien, trata los objetos como inmutables: si el usuario cambia su foto, súbela con una clave nueva (v4.webp) en vez de sobrescribir v3.webp. Así la CDN puede guardarla con un TTL largo sin riesgo de servir la versión vieja.',
        'Para contenido privado (tareas, boletas), no hagas público el bucket: entrega URLs de lectura firmadas y de corta duración, igual que para subir. Para video, lo habitual es convertirlo en segundo plano a varias calidades y trozos pequeños, para que el reproductor cambie de calidad según la red.',
      ],
      why: 'Enviar cada video desde un origen lejano sale caro y lento cuando la audiencia crece. Netflix anunció en junio de 2012 Open Connect, su propia CDN, porque a su tamaño ya tenía sentido económico tener una, como YouTube; su meta declarada era una Internet «más rápida y menos costosa» para todos (Netflix, «Announcing the Netflix Open Connect Network», 2012).',
      whenNotToUse:
        'Si los archivos casi nunca se repiten (cada usuario descarga su propio PDF una sola vez), la CDN aporta poco: casi todo serán fallos de caché. Mide la tasa de aciertos antes de pagar por ella.',
      hudPills: [
        { label: 'Origen', value: 'Bucket (1 copia)', tone: 'lavender' },
        { label: 'Entrega', value: 'CDN cercana', tone: 'olive' },
      ],
      diagramNote: 'El usuario descarga desde la CDN; solo el primer pedido de cada objeto viaja hasta el bucket',
      changedNodeIds: ['cdn'],
      nodes: [
        { id: 'client', label: 'Usuario en Lima', sublabel: 'Ve un video', kind: 'client', x: 125, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'cdn',
          label: 'CDN',
          sublabel: 'Copia cercana',
          kind: 'cdn',
          x: 385,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'HIT',
          inspector: {
            role: 'Guarda copias de los objetos cerca de los usuarios y solo pide al bucket lo que aún no tiene.',
            analogy: 'Un almacén de barrio que repone desde la bodega central solo cuando se le acaba algo.',
          },
        },
        { id: 's3', label: 'Bucket (origen)', sublabel: 'Otra región', kind: 'storage', x: 645, y: 220, tone: 'lavender', status: 'dimmed' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'cdn', type: 'request', label: 'GET /video/v1' },
        { id: 'e2', from: 'cdn', to: 's3', type: 'request', label: 'Solo si MISS', dashed: true },
        { id: 'e3', from: 'cdn', to: 'client', type: 'response', label: 'Desde cerca' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 600, dwellMs: 340, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'obj-4',
      shortTitle: 'Índice invertido',
      tag: 'TÉCNICA',
      title: 'Buscar palabras dentro de textos: el índice invertido',
      paragraphs: [
        'Ahora, la deuda de la lección anterior: buscar cursos por texto, «latencia redis». LIKE \'%latencia%\' no puede usar un B-Tree porque el patrón no empieza con un prefijo fijo (lo dice la documentación de PostgreSQL): vuelves al escaneo completo. Y aunque pudiera, no sabría que «Latencias» y «latencia» son la misma palabra, ni qué resultado es mejor.',
        'Un índice invertido (inverted index) funciona como el índice alfabético al final de un libro: por cada palabra, la lista de documentos donde aparece. «redis» → [curso 3, curso 19, curso 44]. Para buscar «latencia redis» cruzas dos listas cortas en vez de leer todos los textos.',
        'Antes de indexar, el texto pasa por la tokenización: se corta en palabras (tokens), se pasa a minúsculas, se quitan palabras vacías como «el» o «de» y cada palabra se reduce a su raíz, así «latencia» y «latencias» quedan iguales. La consulta pasa por el mismo proceso; por eso coinciden.',
        'PostgreSQL ya trae esto: FTS (Full-Text Search, búsqueda de texto completo). Una columna tsvector guarda las raíces de cada documento, un índice GIN es el índice invertido y to_tsquery(\'spanish\', \'latencia & redis\') hace la búsqueda. Sin servidores extra ni nada que sincronizar.',
      ],
      why: 'La idea es antigua: el índice alfabético de un libro ya invierte «página → palabras» en «palabra → páginas». En software, Doug Cutting publicó Lucene como software libre en 2000, su quinto motor de búsqueda, y su índice invertido sigue debajo de Elasticsearch, OpenSearch y Solr. PostgreSQL trae la misma estructura con GIN, así que muchas apps no necesitan instalar nada extra para empezar.',
      commonMistake:
        'Usar la configuración de idioma equivocada (english para textos en español): las raíces y las palabras vacías no coinciden y la búsqueda «no encuentra» lo que sí está. O crear la columna tsvector y olvidar el índice GIN: sin él, la búsqueda vuelve a leer toda la tabla.',
      infoCard: {
        title: 'De texto a índice invertido',
        rows: [
          { label: 'Texto', value: '«Latencias de Redis»' },
          { label: 'Tokens', value: 'latencias · de · redis' },
          { label: 'Sin vacías, a raíz', value: 'latencia(s) · redis', highlight: 'good' },
          { label: 'Índice', value: 'redis → [3, 19, 44]', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'LIKE %x%', value: 'Escaneo completo', tone: 'coral' },
        { label: 'FTS + GIN', value: 'Listas por palabra', tone: 'olive' },
      ],
      diagramNote: 'La API busca cada token en el índice invertido y cruza las listas de documentos',
      changedNodeIds: ['search'],
      nodes: [
        { id: 'api', label: 'API Buscador', sublabel: 'q = «latencia redis»', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'search',
          label: 'Índice invertido',
          sublabel: 'palabra → [doc_ids]',
          kind: 'cache',
          x: 390,
          y: 155,
          tone: 'olive',
          status: 'highlighted',
          badge: 'GIN',
          inspector: {
            role: 'Por cada raíz de palabra guarda la lista de documentos que la contienen.',
            analogy: 'El índice alfabético al final de una enciclopedia.',
            samplePayload: "SELECT id FROM cursos WHERE doc @@ to_tsquery('spanish', 'latencia & redis')",
          },
        },
        { id: 'db', label: 'PostgreSQL', sublabel: 'tsvector por curso', kind: 'db', x: 645, y: 265, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'search', type: 'request', label: 'Busca tokens' },
        { id: 'e2', from: 'search', to: 'api', type: 'response', label: 'doc_ids' },
        { id: 'e3', from: 'db', to: 'search', type: 'event', label: 'Misma BD', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 320, burst: 'ok' },
        { edgeId: 'e3', durationMs: 700, dwellMs: 180, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'obj-5',
      shortTitle: 'Relevancia BM25',
      tag: 'CLAVE',
      title: 'Relevancia: por qué un resultado sale primero (BM25)',
      paragraphs: [
        'Encontrar los documentos que coinciden es la mitad: el usuario solo mira los primeros. BM25 es la fórmula de relevancia clásica, revisada por Robertson y Zaragoza en «The Probabilistic Relevance Framework: BM25 and Beyond» (2009), y es la puntuación por defecto de Elasticsearch desde su versión 5.0. Combina tres ideas.',
        '(1) Frecuencia con techo: un documento que dice «latencia» 5 veces es más relevante que uno que la dice 1 vez, pero 50 veces no vale 10 veces más; el parámetro k1 controla qué tan rápido se satura. (2) Rareza (IDF): coincidir en «redis», que aparece en pocos documentos, vale más que coincidir en «sistema», que aparece en casi todos.',
        '(3) Largo del documento: una mención en un título corto pesa más que una perdida en un libro de 300 páginas; el parámetro b controla cuánto se corrige por largo. Ojo: ts_rank de PostgreSQL ordena por frecuencia y cercanía de las palabras, pero su documentación aclara que no usa información global de la colección, así que no aplica la «rareza» de BM25.',
      ],
      why: 'Ordenar solo por «cuántas veces aparece la palabra» premia a los textos largos y repetitivos, y a quien rellena páginas con palabras clave. BM25 resume décadas de investigación en recuperación de información para corregir justamente eso.',
      infoCard: {
        title: 'Las 3 ideas de BM25',
        rows: [
          { label: 'Frecuencia (k1)', value: 'Más menciones suman, con techo' },
          { label: 'Rareza (IDF)', value: 'Palabras raras pesan más', highlight: 'good' },
          { label: 'Largo (b)', value: 'Corrige documentos largos' },
        ],
      },
      hudPills: [
        { label: 'Elasticsearch', value: 'BM25 por defecto', tone: 'blue' },
        { label: 'ts_rank', value: 'Sin IDF global', tone: 'amber' },
      ],
      diagramNote: 'El índice devuelve candidatos y BM25 los ordena: «redis» en un título corto sale primero',
      changedNodeIds: ['rank'],
      nodes: [
        { id: 'api', label: 'API Buscador', sublabel: 'Top 10', kind: 'api', x: 130, y: 220, tone: 'blue', status: 'normal' },
        { id: 'search', label: 'Índice invertido', sublabel: '120 candidatos', kind: 'cache', x: 400, y: 120, tone: 'lavender', status: 'normal' },
        {
          id: 'rank',
          label: 'Ranking BM25',
          sublabel: 'Frecuencia · rareza · largo',
          kind: 'service',
          x: 400,
          y: 320,
          tone: 'olive',
          status: 'highlighted',
          badge: 'SCORE',
          inspector: {
            role: 'Puntúa cada candidato combinando cuántas veces aparece cada palabra, qué tan rara es y el largo del documento.',
            analogy: 'Un jurado que valora más una mención precisa en un resumen corto que cien repeticiones en un ladrillo.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'search', type: 'request', label: 'Coincidencias' },
        { id: 'e2', from: 'search', to: 'rank', type: 'event', label: 'Candidatos' },
        { id: 'e3', from: 'rank', to: 'api', type: 'response', label: 'Ordenados' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 340, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'obj-6',
      shortTitle: 'Motor aparte',
      tag: 'CLAVE',
      title: 'Cuándo separar un motor de búsqueda (y lo que cuesta)',
      paragraphs: [
        'Empieza con FTS de PostgreSQL: los datos y el índice viven juntos, se actualizan en la misma transacción y no hay nada más que operar. Alcanza para mucho más de lo que se suele creer en catálogos, foros o plataformas de cursos.',
        'Separa un motor dedicado (Elasticsearch, OpenSearch) cuando lo pida una medición o una necesidad concreta: relevancia ajustable con BM25 y sinónimos, tolerancia a errores de tipeo, facetas (filtros con conteos: «Redes (12) · Bases de datos (8)»), autocompletado, o tantas búsquedas que compiten con las transacciones por la CPU de la BD.',
        'El precio: ahora hay dos copias de los datos. La BD sigue siendo la fuente de verdad y el motor se pone al día por detrás (de forma asíncrona): un curso recién creado puede tardar unos segundos en aparecer en el buscador. Copiar cada cambio sin perder ninguno no es trivial; en el Nivel 3, en la lección de arquitectura sobre eventos que no se pierden, verás un patrón confiable para hacerlo.',
      ],
      why: 'Shay Banon publicó Compass en 2004 para facilitar integrar Lucene en aplicaciones Java, y en febrero de 2010 lanzó Elasticsearch 0.1.0 como motor de búsqueda «distribuido y RESTful» (Elastic, «Happy birthday, Lucene»). Ese camino refleja la decisión de este paso: mientras una biblioteca dentro de tu sistema basta, no hace falta otro servicio; cuando la búsqueda crece, se separa y se reparte.',
      whenNotToUse:
        'No montes un clúster de búsqueda para 5,000 filas y un filtro: es otro sistema que monitorear, actualizar, respaldar y mantener sincronizado. Y nunca lo uses como fuente de verdad: si se corrompe, debes poder reconstruirlo desde la BD.',
      commonMistake:
        'Actualizar la BD y el motor de búsqueda uno detrás del otro dentro del mismo request, como si fuera una sola operación. Si la segunda escritura falla o el proceso muere entre ambas, quedan distintos para siempre sin que nadie lo note.',
      hudPills: [
        { label: 'Empieza con', value: 'PostgreSQL FTS', tone: 'olive' },
        { label: 'Motor aparte', value: 'Con motivo medible', tone: 'amber' },
      ],
      diagramNote: 'La BD es la fuente de verdad; el motor recibe una copia asíncrona y responde las búsquedas',
      changedNodeIds: ['search'],
      nodes: [
        { id: 'api', label: 'API', sublabel: 'Escribe en la BD', kind: 'api', x: 120, y: 220, tone: 'blue', status: 'normal' },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Fuente de verdad', kind: 'db', x: 400, y: 120, tone: 'lavender', status: 'normal' },
        {
          id: 'search',
          label: 'OpenSearch',
          sublabel: 'Copia para buscar',
          kind: 'service',
          x: 640,
          y: 280,
          tone: 'olive',
          status: 'highlighted',
          badge: 'ASYNC',
          inspector: {
            role: 'Motor dedicado con BM25, sinónimos y facetas; puede ir unos segundos atrás de la BD.',
            analogy: 'El catálogo impreso de una tienda: útil para buscar, pero el inventario real está en la bodega.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'INSERT curso' },
        { id: 'e2', from: 'db', to: 'search', type: 'event', label: 'Copia async', dashed: true },
        { id: 'e3', from: 'api', to: 'search', type: 'request', label: 'Busca' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e2', durationMs: 750, dwellMs: 200 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'obj-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: bytes al bucket, permisos en la API, búsqueda donde haga falta',
      paragraphs: [
        'Separa bytes y metadatos: archivos en Object Storage, referencias en PostgreSQL. Sube con URL prefirmada de vencimiento corto y verifica después; descarga a través de una CDN con objetos inmutables. Para buscar texto, empieza con FTS (índice invertido + tokenización) y separa un motor con BM25 solo cuando una medición lo pida.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes guardar los archivos de la plataforma fuera de tu API y buscar cursos por palabras. Lo que falta: hay preguntas tan masivas que ni un índice alcanza. ¿Existe este id que piden miles de bots? ¿Cuántos alumnos distintos vieron hoy una clase? ¿Qué video se pide más ahora mismo? Responderlas exacto cuesta memoria que crece sin fin; la siguiente lección las responde con memoria fija, a cambio de un error pequeño y conocido.',
      },
      recapTable: {
        headers: ['Necesidad', 'Arranca con', 'Límite o costo', 'Fuente'],
        rows: [
          ['Guardar fotos, PDFs, videos', 'Object Storage + metadatos en PostgreSQL', 'Archivos diminutos: la BD también sirve', 'Criterio de diseño (sin cifra)'],
          ['Subir archivos grandes', 'URL prefirmada de minutos + verificación posterior', 'Reutilizable hasta vencer; máx. 7 días (SigV4)', 'AWS, Amazon S3 User Guide'],
          ['Descargar rápido y barato', 'CDN con claves inmutables (v4.webp)', 'Poco útil si nadie repite descargas', 'Lección «Estrategias de caché y CDN»'],
          ['Buscar palabras', 'PostgreSQL FTS (tsvector + índice GIN)', 'LIKE \'%x%\' no usa B-Tree', 'PostgreSQL 19 docs, «Index Types»'],
          ['Ordenar por relevancia', 'BM25 (motor dedicado)', 'ts_rank no usa información global (IDF)', 'Robertson y Zaragoza (2009); PostgreSQL docs 12.3; Elasticsearch 5.0'],
          ['Motor de búsqueda aparte', 'Solo con necesidad medida', 'Segunda copia que se pone al día unos segundos después', 'Criterio de diseño (sin cifra)'],
        ],
      },
      hudPills: [{ label: 'Principio', value: 'Separar bytes de metadatos', tone: 'olive' }],
      nodes: [
        { id: 's3', label: 'Object Storage', sublabel: 'Bytes + CDN', kind: 'storage', x: 175, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Metadatos + FTS', kind: 'db', x: 525, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [{ id: 'e1', from: 'db', to: 's3', type: 'response', label: 'Referencia por clave' }],
      sequence: [{ edgeId: 'e1', durationMs: 780, dwellMs: 360, burst: 'ok' }],
    },
  ],
  references: [
    { title: 'Download and upload objects with presigned URLs', publisher: 'AWS Documentation (Amazon S3)', year: 2026, url: 'https://docs.aws.amazon.com/AmazonS3/latest/userguide/using-presigned-url.html', confidence: 'alta', note: 'URL prefirmadas: reutilizables hasta vencer, máximo 7 días con SigV4.' },
    { title: 'Index Types (PostgreSQL 19, §11.2)', publisher: 'PostgreSQL Global Development Group', year: 2026, url: 'https://www.postgresql.org/docs/19/indexes-types.html', confidence: 'alta', note: 'LIKE solo usa B-tree con patrón anclado al inicio; GIN es un índice invertido.' },
    { title: 'Controlling Text Search (PostgreSQL 19, §12.3)', publisher: 'PostgreSQL Global Development Group', year: 2026, url: 'https://www.postgresql.org/docs/19/textsearch-controls.html', confidence: 'alta', note: 'ts_rank y ts_rank_cd no usan información global de la colección.' },
    { title: 'The Probabilistic Relevance Framework: BM25 and Beyond', publisher: 'Foundations and Trends in IR (S. Robertson y H. Zaragoza)', year: 2009, url: 'https://nowpublishers.com/article/Details/INR-019', confidence: 'alta', note: 'BM25: saturación de frecuencia (k1), largo del documento (b) e IDF.' },
    { title: 'Similarity module (Elasticsearch Reference 5.0)', publisher: 'Elastic', year: 2016, url: 'https://www.elastic.co/guide/en/elasticsearch/reference/5.0/index-modules-similarity.html', confidence: 'alta', note: 'BM25 es la similitud por defecto desde Elasticsearch 5.0.' },
  ],
}

export default lesson
