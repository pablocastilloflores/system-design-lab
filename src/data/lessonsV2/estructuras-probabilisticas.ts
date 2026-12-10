import type { Lesson } from '../types'

/**
 * Módulo 04 · Almacenamiento — lección NUEVA: estructuras probabilísticas (Filtro de Bloom, HyperLogLog, Count-Min Sketch).
 * Va después de `objetos-busqueda-media` y cierra la parte «una sola máquina» del módulo 04, antes de `replicacion-sharding-cap`:
 * aquí no se presuponen réplicas ni sharding. Enseña también el árbol LSM, las SSTables y las amplificaciones (paso prob-3),
 * porque es donde viven los filtros de Bloom de Cassandra, RocksDB y Bigtable.
 * Fuentes: ver `references` (visibles para el alumno).
 * Cálculos propios (fórmulas estándar, no benchmarks): bits por clave y k óptimo de un Filtro de Bloom
 * (m/n = −ln p / (ln 2)², k = (m/n)·ln 2), tasa al duplicar n, memoria de conjuntos exactos y tamaño del Count-Min Sketch.
 * SUPUESTOS didácticos: 100 millones de productos, 50 millones de visitantes por día, IDs de 16 bytes, 1,100 QPS en la misión.
 */
const lesson: Lesson = {
  id: 'estructuras-probabilisticas',
  moduleId: '04-almacenamiento',
  levelId: 2,
  orderInModule: 16,
  template: 'v2',
  title: 'Estructuras probabilísticas: Bloom, HyperLogLog y Count-Min Sketch',
  summary:
    '¿Existe esta clave? ¿Cuántos visitantes distintos hubo? ¿Qué producto es el más pedido? Con millones de datos, la respuesta exacta cuesta gigabytes. Cómo el Filtro de Bloom, HyperLogLog y Count-Min Sketch responden con memoria fija a cambio de un error pequeño y acotado, por qué un árbol LSM escribe más rápido que un B-Tree (y por qué necesita filtros de Bloom para leer), dónde los usan Cassandra, RocksDB, Bigtable y Redis, y cuándo jamás debes usarlos.',
  durationMin: 17,
  difficulty: 'Intermedio',
  recommended4thSem: true,
  available: true,
  prerequisites: ['sql-vs-nosql-indices', 'cache-y-cdn'],
  introducesTerms: [
    'Filtro de Bloom',
    'Falso positivo',
    'Árbol LSM',
    'SSTable',
    'Amplificación de escritura',
    'HyperLogLog',
    'Count-Min Sketch',
  ],
  relatedChallengeIds: ['reto-indice-bloqueos', 'reto-hot-shard', 'audit-topk-count-min'],
  youWillLearn: [
    'Por qué «¿existe?», «¿cuántos distintos?» y «¿cuántas veces?» cuestan memoria proporcional a los datos si se responden exacto',
    'Cómo un Filtro de Bloom responde «seguro que no» o «quizá» con bits y k hashes, y cómo dimensionarlo',
    'En qué se diferencian un B-Tree y un árbol LSM, y qué amplificación de escritura, de lectura y de espacio paga cada uno',
    'Cómo Cassandra, RocksDB y Bigtable usan filtros de Bloom para no leer SSTables que no tienen la clave',
    'Cómo HyperLogLog cuenta elementos distintos con 12 KB en Redis (PFADD, PFCOUNT) y qué significa su error estándar',
    'Cómo Count-Min Sketch estima frecuencias para encontrar los más pedidos, y cuándo una estructura exacta es obligatoria',
  ],
  defaultSim: {
    scenarioKind: 'locks',
    qps: 1100,
    replicas: 3,
    cacheEnabled: true,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'REST',
    indexOptimized: false,
  },
  mission: {
    title: 'Mini-misión: Que los IDs inventados no lleguen a la base de datos',
    goalText:
      'Bots piden 1,100 veces por segundo productos con IDs que no existen. La caché ya está encendida y no ayuda: cada ID inventado es un miss. Sin apagar la caché ni bajar los QPS, deja la CPU de la BD bajo 30 %, el p95 bajo 100 ms y 0 % de errores.',
    hint: 'Más réplicas no reducen las consultas inútiles a la BD. Pon delante de la BD un filtro en memoria que diga «seguro que no existe» (Filtro de Bloom): enciende la palanca «Filtro de Bloom delante de la BD».',
    initialSim: {
      scenarioKind: 'locks',
      qps: 1100,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'REST',
      indexOptimized: false,
    },
    levers: ['indexOptimized'],
    leverLabels: {
      indexOptimized: {
        label: 'Filtro de Bloom delante de la BD',
        desc: 'Descarta en memoria los IDs que seguro no existen',
      },
    },
    solutionHintPatch: { indexOptimized: true },
    evaluate: (p, res) => ({
      passed:
        p.qps >= 1100 &&
        p.cacheEnabled &&
        Boolean(p.indexOptimized) &&
        res.dbCpuPct < 30 &&
        res.p95LatencyMs < 100 &&
        res.errorRatePct === 0,
      progressText: `QPS: ${p.qps} · Caché: ${p.cacheEnabled ? 'ON' : 'OFF (debe seguir ON)'} · Filtro de Bloom: ${p.indexOptimized ? 'ON' : 'OFF'} · CPU BD: ${res.dbCpuPct}% (meta < 30%) · p95: ${res.p95LatencyMs} ms · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'prob-1',
      shortTitle: 'Tres preguntas caras',
      tag: 'PROBLEMA',
      title: '«¿Existe?», «¿cuántos distintos?» y «¿cuántas veces?» sobre 100 millones de datos',
      paragraphs: [
        'Tu plataforma de cursos ya busca por palabras, pero le llegan preguntas que ningún índice abarata: ¿existe este id?, ¿cuántos alumnos distintos vieron hoy una clase?, ¿qué video se pide más ahora? Para verlas donde de verdad duelen, usemos un caso aparte, más grande: una tienda con 100 millones de productos (supuesto didáctico).',
        'Unos bots piden /productos/9f3x… con IDs inventados. Con Cache-Aside la caché solo guarda lo que existe, así que cada ID inventado es un miss que termina en la BD para responder «no existe». La caché no protege justo esa consulta.',
        'Marketing quiere además dos números por página y por día: cuántos visitantes DISTINTOS hubo y qué productos se piden más en este momento. Contar distintos exige recordar a cada visitante para no contarlo dos veces; contar frecuencias exige un contador por producto.',
        'Hagamos la cuenta (cálculo propio): guardar 100 millones de IDs de 16 bytes son 1.6 GB solo en datos crudos; 50 millones de visitantes por página y día, 800 MB por página. Responder exacto cuesta memoria proporcional a los datos, y los datos no dejan de crecer. Los índices que ya conoces (el B-Tree para encontrar filas, el índice invertido para encontrar palabras) aceleran la búsqueda, pero guardan cada clave completa: también crecen con los datos.',
        'La salida de esta lección: aceptar un error pequeño, conocido y ACOTADO a cambio de memoria fija. No es «más o menos»: cada estructura promete exactamente qué tipo de error puede cometer y cuál nunca comete.',
      ],
      callout: {
        kind: 'idea',
        title: 'Las tres herramientas',
        text: '«¿Existe?» → Filtro de Bloom. «¿Cuántos distintos?» → HyperLogLog. «¿Cuántas veces?» → Count-Min Sketch. Las tres caben en kilobytes o pocos megabytes, sin importar cuántos datos pasen por ellas.',
      },
      why: 'Con tráfico real, las preguntas fáciles se vuelven caras: un millón de consultas por claves inexistentes golpea el disco igual que las legítimas, y un conteo exacto de únicos por página multiplica la memoria por cada página y cada día.',
      hudPills: [
        { label: 'IDs exactos', value: '~1.6 GB (cálculo)', tone: 'coral' },
        { label: 'ID inventado', value: 'Miss → BD', tone: 'coral' },
      ],
      diagramNote: 'Abre el Simulador What-If: con la caché encendida, las consultas por IDs inexistentes igual saturan la BD',
      changedNodeIds: ['db'],
      simPreset: { scenarioKind: 'locks', cacheEnabled: true, indexOptimized: false },
      nodes: [
        {
          id: 'bots',
          label: 'Bots + usuarios',
          sublabel: 'IDs inventados',
          kind: 'client',
          x: 115,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Piden productos por ID; muchos de esos IDs nunca existieron.',
            samplePayload: 'GET /productos/9f3x-0000-dead',
          },
        },
        { id: 'api', label: 'API Productos', sublabel: 'Cache-Aside', kind: 'api', x: 390, y: 220, tone: 'blue', status: 'normal' },
        { id: 'cache', label: 'Redis', sublabel: 'Solo guarda lo que existe', kind: 'cache', x: 645, y: 120, tone: 'lavender', status: 'normal', badge: 'MISS' },
        {
          id: 'db',
          label: 'BD Productos',
          sublabel: '100M filas',
          kind: 'db',
          x: 645,
          y: 320,
          tone: 'coral',
          status: 'hot',
          inspector: {
            role: 'Responde «no existe» a cada ID inventado: trabajo real para una respuesta vacía.',
            analogy: 'Ir a la bodega a buscar una caja que nunca llegó, una y otra vez.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'bots', to: 'api', type: 'request', label: 'GET ID inventado' },
        { id: 'e2', from: 'api', to: 'cache', type: 'request', label: 'Miss' },
        { id: 'e3', from: 'api', to: 'db', type: 'error', label: 'Consulta inútil' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 160, burst: 'fail' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'prob-2',
      shortTitle: 'Filtro de Bloom',
      tag: 'SOLUCIÓN',
      title: 'Filtro de Bloom: «seguro que no» o «quizá»',
      paragraphs: [
        'Un Filtro de Bloom es un arreglo de m bits, todos en 0, más k funciones hash. Para AGREGAR una clave, calculas sus k hashes y pones en 1 esas k posiciones. Ejemplo con m = 10 y k = 3: «ana» enciende los bits 1, 4 y 7; «beto», los bits 2, 4 y 9. El filtro no guarda las claves, solo bits.',
        'Para PREGUNTAR, calculas los mismos k hashes. «dani» cae en 3, 4 y 7: el bit 3 está en 0, así que «dani» seguro que no está, porque si se hubiera agregado ese bit estaría en 1 y los bits nunca se apagan. Esa respuesta va directo al cliente, sin tocar la BD.',
        '«carla» cae en 1, 2 y 9: los tres están en 1 (los encendieron ana y beto), así que el filtro dice «quizá». Pero carla nunca se agregó: eso es un falso positivo. El filtro puede decir «quizá» de más, pero nunca dice «no» sobre algo que sí está: no tiene falsos negativos.',
        'Por eso «quizá» siempre se confirma con la fuente de verdad (la BD), mientras que «no» corta la consulta en memoria. En tu tienda, un filtro con los 100 millones de IDs válidos frena casi todos los IDs inventados antes de Redis y de la BD; solo los falsos positivos siguen de largo.',
      ],
      callout: {
        kind: 'idea',
        title: 'Cómo dimensionarlo (fórmula estándar)',
        text: 'Con n claves y una tasa deseada p: m/n = −ln p / (ln 2)² bits por clave y k = (m/n)·ln 2. Para p = 1 %: ~9.6 bits por clave y k = 7. Para 100 millones de IDs: ~120 MB, contra ~1.6 GB de guardar los IDs. Para p = 0.1 %: ~14.4 bits por clave y k = 10.',
      },
      why: 'Burton Bloom lo publicó en 1970 («Space/time trade-offs in hash coding with allowable errors», CACM): si una aplicación tolera unos pocos errores en una dirección, puede ahorrar mucha memoria y muchos accesos a disco. Medio siglo después, la idea sigue intacta.',
      commonMistake:
        'Tratar «quizá» como «sí». Si tu formulario de registro dice «el nombre ana_23 ya está en uso» porque el filtro respondió «quizá», con 1 % de falsos positivos rechazas 1 de cada 100 nombres libres. «Quizá» se confirma siempre con la BD.',
      infoCard: {
        title: 'Filtro de Bloom (m = 10, k = 3)',
        rows: [
          { label: 'Bits encendidos', value: '1, 2, 4, 7, 9', highlight: 'warn' },
          { label: '«dani» → 3, 4, 7', value: 'Bit 3 en 0: seguro que no', highlight: 'good' },
          { label: '«carla» → 1, 2, 9', value: 'Todo en 1: quizá (falso positivo)', highlight: 'bad' },
        ],
      },
      whatChanged: [
        { type: '+', text: 'Filtro en RAM consultado antes de la caché y la BD' },
        { type: '+', text: '«No» se responde en memoria; «quizá» se confirma en la BD' },
        { type: '-', text: 'Consultas a la BD por cada ID inventado' },
      ],
      hudPills: [
        { label: '«No»', value: 'Siempre correcto', tone: 'olive' },
        { label: '«Quizá»', value: '~1 % falsos positivos', tone: 'amber' },
      ],
      diagramNote: 'El filtro responde «no» en RAM; solo los «quizá» siguen hacia la BD',
      changedNodeIds: ['bloom'],
      simPreset: { scenarioKind: 'locks', cacheEnabled: true, indexOptimized: true },
      nodes: [
        { id: 'api', label: 'API Productos', sublabel: 'Pregunta primero', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'bloom',
          label: 'Filtro de Bloom',
          sublabel: 'm bits, k hashes',
          kind: 'pages',
          x: 390,
          y: 110,
          tone: 'olive',
          status: 'highlighted',
          badge: '~120 MB',
          inspector: {
            role: 'Arreglo de bits en RAM: si algún bit de la clave está en 0, la clave seguro no existe.',
            analogy: 'El portero que recuerda caras a medias: si nunca te vio, lo sabe seguro; si «le suenas», igual revisa la lista.',
            samplePayload: 'contiene("9f3x") → bits 3, 4, 7 → bit 3 = 0 → NO',
          },
        },
        { id: 'db', label: 'BD Productos', sublabel: 'Solo los «quizá»', kind: 'db', x: 645, y: 320, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'bloom', type: 'request', label: 'k hashes' },
        { id: 'e2', from: 'bloom', to: 'api', type: 'response', label: 'No: 404 en RAM' },
        { id: 'e3', from: 'api', to: 'db', type: 'request', label: 'Quizá: confirma', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'prob-3',
      shortTitle: 'B-Tree vs. LSM',
      tag: 'TÉCNICA',
      title: 'B-Tree frente a árbol LSM: dónde se paga cada escritura',
      paragraphs: [
        '¿Dónde vive un filtro de Bloom en la vida real? Dentro de las bases de datos que escriben muchísimo. Para verlo, recuerda el B-Tree de la lección «SQL vs. NoSQL, índices y transacciones»: actualiza en su sitio, modificando la página de 8 KB de la fila y reescribiéndola en el mismo lugar del disco. Así trabajan PostgreSQL e InnoDB (el motor por defecto de MySQL). Leer una clave o un rango es barato: el árbol está ordenado y cada clave vive en un solo lugar.',
        'Las bases de columnas anchas de esa misma lección (Cassandra, ScyllaDB) guardan sus datos de otra forma, en un árbol LSM (log-structured merge tree), igual que el motor RocksDB. Nunca modifica en su sitio: junta las escrituras en una tabla ordenada en memoria (y, como el WAL, las anota en un registro para sobrevivir a un apagón). Cuando esa tabla se llena, la vuelca a disco de una vez como un archivo ordenado e inmutable: una SSTable.',
        'Para no acumular archivos sin fin, un proceso de fondo fusiona varias SSTables en una más grande y descarta las versiones viejas de cada clave: es la compactación. La wiki de RocksDB mide el costo de cualquier motor con tres números. Amplificación de escritura: bytes que llegan al disco por cada byte que escribe tu app. Amplificación de lectura: lecturas de disco por consulta. Amplificación de espacio: tamaño en disco frente al tamaño real de los datos.',
        'El B-Tree reescribe una página entera para cambiar una fila pequeña, pero lee con pocos saltos y cada clave está en un solo sitio. El LSM convierte muchas escrituras pequeñas en volcados secuenciales grandes y suele aguantar más escrituras por segundo, pero una lectura puede revisar la memoria y varias SSTables, y vuelve a reescribir los datos en cada compactación. La forma de compactar decide cuál de las tres amplificaciones pagas más.',
      ],
      why: 'Patrick O\'Neil y sus coautores propusieron el árbol LSM en 1996 («The Log-Structured Merge-Tree», Acta Informatica) para tablas con muchísimas inserciones, donde mantener un B-Tree en su sitio costaba demasiadas operaciones de disco. Kleppmann y Riccomini comparan ambos diseños en DDIA 2.ª ed. (2026), cap. 4: como regla general, el LSM suele ganar al escribir y el B-Tree al leer.',
      whenNotToUse:
        'Un motor LSM no compensa si tu app lee mucho más de lo que escribe, o si necesitas latencias de lectura muy parejas: la compactación corre de fondo y compite por disco y CPU con tu tráfico. Para pedidos, pagos e inventario, el B-Tree de PostgreSQL o InnoDB sigue siendo la opción por defecto.',
      commonMistake:
        'Tomar «LSM para escribir, B-Tree para leer» como una ley. Es una tendencia: el resultado cambia con el tamaño de las filas, la proporción de lecturas y escrituras, la estrategia de compactación y el hardware. Antes de cambiar de motor, mide con una copia de tu carga real cuánto escribe el disco por cada byte que escribe tu app.',
      recapTable: {
        headers: ['Amplificación', 'B-Tree (PostgreSQL, InnoDB)', 'Árbol LSM (RocksDB, Cassandra, ScyllaDB)'],
        rows: [
          ['De escritura', 'Reescribe una página entera por una fila pequeña', 'Reescribe los datos en cada compactación'],
          ['De lectura', 'Baja: pocos saltos y la clave está en un solo lugar', 'Puede revisar la memoria y varias SSTables'],
          ['De espacio', 'Huecos libres en páginas a medio llenar', 'Versiones viejas hasta que la compactación las descarta'],
        ],
      },
      hudPills: [
        { label: 'B-Tree', value: 'Lecturas y rangos', tone: 'lavender' },
        { label: 'Árbol LSM', value: 'Escrituras intensivas', tone: 'olive' },
      ],
      diagramNote: 'Arriba, el B-Tree reescribe la página en su sitio; abajo, el LSM junta en memoria, vuelca SSTables inmutables y las compacta de fondo',
      changedNodeIds: ['mem', 'sst'],
      nodes: [
        { id: 'api', label: 'Escrituras', sublabel: 'UPDATE / put(clave)', kind: 'api', x: 110, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'btree',
          label: 'B-Tree',
          sublabel: 'Página en su sitio',
          kind: 'btree',
          x: 420,
          y: 115,
          tone: 'lavender',
          status: 'normal',
          badge: 'LEE BIEN',
          inspector: {
            role: 'Busca la página de la fila, la modifica y la reescribe en el mismo lugar del disco.',
            analogy: 'Corregir a mano una ficha dentro de un archivador ya ordenado.',
          },
        },
        {
          id: 'mem',
          label: 'Memoria',
          sublabel: 'Tabla ordenada',
          kind: 'cache',
          x: 360,
          y: 325,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Junta las escrituras recientes ordenadas por clave hasta que se llena y se vuelca a disco.',
            analogy: 'Anotar en una libreta y pasar en limpio a un tomo nuevo cuando se llena, sin tocar los tomos viejos.',
          },
        },
        {
          id: 'sst',
          label: 'SSTables',
          sublabel: 'Inmutables + compactación',
          kind: 'storage',
          x: 630,
          y: 325,
          tone: 'olive',
          status: 'highlighted',
          badge: 'ESCRIBE BIEN',
          inspector: {
            role: 'Archivos ordenados que nunca se modifican; de fondo se fusionan y se descartan versiones viejas.',
            samplePayload: 'SSTable 1 + SSTable 2 → compactación → SSTable 3',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'btree', type: 'request', label: 'Reescribe la página' },
        { id: 'e2', from: 'api', to: 'mem', type: 'request', label: 'Escribe en RAM' },
        { id: 'e3', from: 'mem', to: 'sst', type: 'event', label: 'Vuelca y compacta' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 700, dwellMs: 340, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'prob-4',
      shortTitle: 'Bloom en LSM',
      tag: 'TÉCNICA',
      title: 'Un filtro por SSTable: Cassandra, RocksDB y Bigtable',
      paragraphs: [
        'Lo acabas de ver: Cassandra, RocksDB y Bigtable guardan sus datos en un árbol LSM, que vuelca las escrituras a disco como SSTables ordenadas e inmutables y las compacta de fondo. Su punto débil es la lectura: una clave puede estar en cualquiera de varias SSTables, y buscar una que no existe obligaría a abrirlas todas.',
        'Por eso cada SSTable lleva su propio filtro de Bloom en RAM: antes de abrir un archivo, la lectura le pregunta a su filtro y, si responde «no», ese archivo ni se lee. El paper de Bigtable (OSDI 2006) lo dice así: la mayoría de búsquedas de filas o columnas inexistentes no tocan el disco.',
        'La documentación de Cassandra lo describe con los mismos dos estados: «definitivamente no está» o «probablemente está». Su parámetro bloom_filter_fp_chance va típicamente de 0.01 a 0.1 (por defecto 0.01); más bajo significa menos lecturas inútiles pero más RAM: uno de 0.01 ocupa unas tres veces lo que uno de 0.1. RocksDB usa unos 10 bits por clave, cerca de 1 %.',
        '¿Y borrar? No puedes apagar un bit: quizá también lo encendió otra clave, y el filtro diría «no» sobre algo que sí existe, el único error que nunca debe cometer. Las SSTables lo esquivan porque son inmutables: al fusionar archivos se construye un filtro nuevo. Si necesitas borrar en línea, existen variantes como el filtro cuckoo (Fan y otros, CoNEXT 2014).',
      ],
      why: 'El árbol LSM abarató las escrituras, pero dejó una deuda: una lectura puede tener que revisar varios archivos. Bigtable (OSDI 2006) la saldó permitiendo pedir filtros de Bloom para sus SSTables, de modo que buscar filas inexistentes casi no toque el disco, y Cassandra y RocksDB adoptaron la misma idea.',
      callout: {
        kind: 'warning',
        title: 'El filtro no sabe crecer solo',
        text: 'Se dimensiona para un n esperado. Con 9.6 bits por clave y k = 7, si le metes el doble de claves de lo previsto la tasa de falsos positivos sube de 1 % a cerca de 16 % (cálculo con la fórmula estándar). Hay que reconstruirlo más grande.',
      },
      whenNotToUse:
        'Si casi todas las consultas son por claves que sí existen, el filtro responde «quizá» casi siempre y solo agrega un paso. Y si el conjunto es chico (miles de claves), un conjunto exacto en memoria o en Redis es más simple y no se equivoca.',
      infoCard: {
        title: 'bloom_filter_fp_chance (Cassandra 4.0)',
        rows: [
          { label: 'Rango típico', value: '0.01 (1 %) a 0.1 (10 %)', highlight: 'warn' },
          { label: 'Por defecto', value: '0.01 (0.1 con compactación nivelada)' },
          { label: '0.01 vs. 0.1', value: '~3× más RAM, menos lecturas inútiles', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'SSTable sin la clave', value: 'Ni se abre', tone: 'olive' },
        { label: 'Borrar', value: 'No en el filtro básico', tone: 'amber' },
      ],
      diagramNote: 'Cada SSTable tiene su filtro en RAM: la lectura salta los archivos que «seguro no» tienen la clave',
      changedNodeIds: ['filters'],
      nodes: [
        { id: 'api', label: 'Lectura', sublabel: 'get(user:42)', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'filters',
          label: 'Filtros en RAM',
          sublabel: '1 por SSTable',
          kind: 'service',
          x: 390,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Antes de abrir cada archivo, pregunta a su filtro si la clave podría estar ahí.',
            analogy: 'Mirar el índice de cada tomo de la enciclopedia antes de sacarlo del estante.',
          },
        },
        { id: 'sst1', label: 'SSTable 1', sublabel: 'Filtro: no', kind: 'storage', x: 645, y: 120, tone: 'neutral', status: 'dimmed' },
        { id: 'sst2', label: 'SSTable 2', sublabel: 'Filtro: quizá', kind: 'storage', x: 645, y: 320, tone: 'lavender', status: 'highlighted', badge: '1 LECTURA' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'filters', type: 'request', label: '¿Está user:42?' },
        { id: 'e2', from: 'filters', to: 'sst1', type: 'error', label: 'No: se salta', dashed: true },
        { id: 'e3', from: 'filters', to: 'sst2', type: 'request', label: 'Quizá: lee' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok', parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'prob-5',
      shortTitle: 'HyperLogLog',
      tag: 'TÉCNICA',
      title: 'HyperLogLog: contar visitantes distintos con 12 KB',
      paragraphs: [
        'Segunda pregunta: ¿cuántos visitantes distintos vio hoy una página? Contar exacto exige recordar cada ID ya visto, y la memoria crece con los visitantes. HyperLogLog (Flajolet, Fusy, Gandouet y Meunier, 2007) estima cuántos elementos distintos hay con memoria fija y muy pequeña.',
        'La intuición: pasa cada ID por un hash y mira cuántos ceros seguidos tiene al inicio. Es como lanzar monedas: ver 20 caras seguidas es rarísimo, así que si lo viste, probablemente lanzaste del orden de 2^20 veces. Un ID repetido da el mismo hash y no cambia nada: por eso cuenta distintos y no visitas.',
        'Una sola racha es muy ruidosa, así que HyperLogLog reparte los hashes en m registros según sus primeros bits, guarda en cada uno la racha más larga y los combina con una media armónica. El error estándar es de aproximadamente 1.04/√m: para reducirlo a la mitad, necesitas cuatro veces más registros.',
        'Redis lo trae listo: PFADD pagina:42:2026-12-07 <id> agrega y PFCOUNT devuelve la estimación. Su documentación indica hasta 12 KB por clave y error estándar de 0.81 %: son 16,384 registros de 6 bits, y 1.04/√16,384 ≈ 0.81 %. PFMERGE une varios, por ejemplo los 7 días de la semana, sin volver a leer las visitas.',
      ],
      why: 'Contar distintos fue un problema de las bases de datos antes que de la analítica web. Flajolet y Martin (Journal of Computer and System Sciences, 1985) querían estimar en una sola pasada y con poca memoria cuántos valores distintos tiene un conjunto, porque el optimizador de consultas lo necesita para elegir estrategia y contarlos exacto podía costar más de lo que ahorraba. HyperLogLog refinó esa idea en 2007.',
      callout: {
        kind: 'idea',
        title: 'Uniones sí, listas no',
        text: 'Un HyperLogLog solo devuelve un número: no puedes pedirle «¿qué visitantes fueron?» ni «¿ana ya vino?». Si necesitas saber quién, necesitas guardar los IDs.',
      },
      commonMistake:
        'Leer 0.81 % como error máximo. Es un error estándar (una desviación típica): algunos días la estimación se desviará más. Y no calcules intersecciones («¿cuántos vieron A y también B?») restando uniones: los errores de cada estimación se suman y pueden tragarse el resultado.',
      infoCard: {
        title: '50 millones de visitantes en una página (supuesto)',
        rows: [
          { label: 'Conjunto exacto (IDs de 16 B)', value: '~800 MB solo en datos', highlight: 'bad' },
          { label: 'HyperLogLog en Redis', value: '≤ 12 KB', highlight: 'good' },
          { label: 'Error estándar', value: '0.81 % ≈ ±405,000', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Memoria', value: '≤ 12 KB por clave', tone: 'olive' },
        { label: 'Error estándar', value: '0.81 % (Redis)', tone: 'amber' },
      ],
      diagramNote: 'Cada visita hace PFADD; el panel lee PFCOUNT: la memoria no crece con los visitantes',
      changedNodeIds: ['hll'],
      nodes: [
        { id: 'client', label: 'Visitantes', sublabel: '50M al día', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Analítica', sublabel: 'Registra visitas', kind: 'api', x: 385, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'hll',
          label: 'Redis HyperLogLog',
          sublabel: '16,384 registros',
          kind: 'cache',
          x: 650,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: '12 KB',
          inspector: {
            role: 'Guarda, por registro, la racha de ceros más larga vista; de ahí estima cuántos distintos hubo.',
            analogy: 'Adivinar cuánta gente lanzó monedas mirando solo la racha de caras más larga de cada grupo.',
            samplePayload: 'PFADD pagina:42:2026-12-07 u-81f3 → PFCOUNT ≈ 3,212,447',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Visita (id)' },
        { id: 'e2', from: 'api', to: 'hll', type: 'request', label: 'PFADD' },
        { id: 'e3', from: 'hll', to: 'api', type: 'response', label: 'PFCOUNT ≈ 3.2M' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 600, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'prob-6',
      shortTitle: 'Count-Min Sketch',
      tag: 'TÉCNICA',
      title: 'Count-Min Sketch: cuántas veces, y quiénes son los más pedidos',
      paragraphs: [
        'Tercera pregunta: ¿cuántas veces se pidió cada producto en el último minuto, y cuáles son los más pedidos? Un contador exacto por producto son 100 millones de contadores. El Count-Min Sketch (Cormode y Muthukrishnan, 2005) usa una tabla fija de d filas por w columnas, con una función hash distinta por fila.',
        'Para sumar una vista del producto X, cada fila calcula su hash de X y suma 1 en esa columna: d incrementos. Para preguntar cuántas veces vino X, lees esos d contadores y te quedas con el MÍNIMO. Un contador puede estar inflado por otros productos que cayeron en la misma columna, pero ninguno tiene menos de lo real: nunca subestima.',
        'La garantía del paper: con w = ⌈e/ε⌉ y d = ⌈ln(1/δ)⌉, la estimación no supera lo real en más de ε·N (N = total de eventos) con probabilidad de al menos 1 − δ. Con ε = 0.001 y δ = 0.01 (cálculo propio): 2,719 × 5 = 13,595 contadores; a 4 bytes cada uno, unos 54 KB, pasen los eventos que pasen.',
        'Ojo: el margen depende del TOTAL. Con N = 1,000 millones de vistas, puede inflar hasta 1 millón. A un producto con 30 millones no le importa; a uno con 200 vistas lo vuelve ruido. Por eso brilla con los más frecuentes (heavy hitters): un top-K se arma con el sketch y un pequeño montículo con los K mejores candidatos.',
        'Usos típicos: detectar la clave popular antes de que sature la máquina que la guarda y llevarla a la caché (lo retomarás en la lección siguiente, al repartir datos entre varias máquinas), o contar peticiones por IP para frenar a un cliente abusivo sin un contador exacto por cada IP. Frenar clientes con reglas exactas llega más adelante, en el Nivel 3, en la lección sobre limitar el tráfico.',
      ],
      why: 'Cormode y Muthukrishnan lo presentaron en LATIN 2004 pensando en monitorear tráfico de Internet: los paquetes pasan una sola vez y hay que responder al instante. Los resúmenes previos necesitaban memoria proporcional a 1/ε², actualizaciones lentas y hashes difíciles de calcular en hardware; Count-Min bajó la memoria al orden de 1/ε con unas pocas sumas por evento.',
      callout: {
        kind: 'idea',
        title: 'Listas para usar',
        text: 'Redis 8 (GA en mayo de 2025, que suma la licencia AGPLv3 como opción) ya trae de serie el filtro de Bloom, el filtro cuckoo, Count-Min Sketch y Top-K, antes módulos aparte. Si prefieres una licencia BSD, Valkey es el fork de Redis que mantiene la Linux Foundation desde 2024.',
      },
      whenNotToUse:
        'Para la frecuencia de elementos raros (la cola larga) el margen ε·N se come la señal. Y si el número tiene consecuencias (cuántas veces cobraste a un cliente, cuántas llamadas de pago consumió), usa contadores exactos en la BD o en Redis.',
      infoCard: {
        title: 'Count-Min Sketch (ε = 0.001, δ = 0.01)',
        rows: [
          { label: 'Tamaño', value: '5 filas × 2,719 columnas ≈ 54 KB' },
          { label: 'Error', value: 'Solo de más: ≤ 0.1 % del total, 99 % de las veces', highlight: 'warn' },
          { label: 'Ideal para', value: 'Top-K, claves populares', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'Estimación', value: 'Nunca de menos', tone: 'olive' },
        { label: 'Margen', value: 'ε · total de eventos', tone: 'amber' },
      ],
      diagramNote: 'Cada vista suma 1 en una celda por fila; el mínimo de las d celdas estima la frecuencia',
      changedNodeIds: ['cms'],
      nodes: [
        { id: 'traffic', label: 'Tráfico', sublabel: 'Vistas de productos', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Productos', sublabel: 'Cuenta y decide', kind: 'api', x: 390, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'cms',
          label: 'Count-Min Sketch',
          sublabel: '5 × 2,719 contadores',
          kind: 'service',
          x: 650,
          y: 110,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Suma 1 en una celda por fila y estima la frecuencia con el mínimo de esas celdas.',
            analogy: 'Cinco libretas que anotan a la vez: alguna se confunde de casilla, así que crees a la que anotó menos.',
            samplePayload: 'incr("sku-77") ×5 filas · estimar("sku-77") = min(…) = 31,204',
          },
        },
        { id: 'cache', label: 'Redis', sublabel: 'Clave popular', kind: 'cache', x: 650, y: 330, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'traffic', to: 'api', type: 'request', label: 'GET /productos/sku-77' },
        { id: 'e2', from: 'api', to: 'cms', type: 'request', label: '+1 en 5 filas' },
        { id: 'e3', from: 'cms', to: 'api', type: 'response', label: 'Top-K actual' },
        { id: 'e4', from: 'api', to: 'cache', type: 'event', label: 'Cachea la popular', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 600, dwellMs: 300, burst: 'ok' },
        { edgeId: 'e4', durationMs: 650, dwellMs: 200 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'prob-7',
      shortTitle: 'Límites',
      tag: 'CLAVE',
      title: 'Cuándo la exactitud no se negocia: dinero, permisos y unicidad',
      paragraphs: [
        'La regla: usa una estructura probabilística solo si equivocarte, en el peor caso, cuesta un poco de trabajo extra o un número algo impreciso, nunca un daño. «Quizá existe» → consultar la BD: bien. «Unos 3.2 millones de visitantes» en un panel de analítica: bien.',
        'Nunca para dinero (saldos, cobros, facturación por uso), permisos (¿este usuario puede ver este documento?) ni unicidad con valor legal (un DNI o un correo que no debe repetirse). Ahí la fuente de verdad es una garantía exacta de la BD, como un índice UNIQUE. El filtro puede ir delante para ahorrar consultas, nunca en lugar de ella.',
        'Los errores de operación más comunes: meter en un filtro más claves de las previstas sin reconstruirlo; olvidar que el filtro básico no admite borrar; perder el filtro al reiniciar sin poder reconstruirlo desde la BD; y comparar dos HyperLogLog con distinto número de registros como si tuvieran el mismo error.',
      ],
      why: 'Estas estructuras existen para el tráfico de lectura masivo, donde el costo de una respuesta exacta crece con los datos. Cuando la respuesta decide quién paga o quién entra, el error acotado sigue siendo un error.',
      whenNotToUse:
        'Si tus datos caben con holgura en memoria (miles o pocos millones de elementos), un conjunto o contador exacto en Redis es más fácil de explicar, depurar y auditar. La complejidad probabilística solo se paga cuando la memoria exacta de verdad duele.',
      commonMistake:
        'Usar el filtro como verdad en una decisión de negocio, por ejemplo bloquear un registro porque el filtro de correos dijo «quizá». La unicidad la decide la restricción UNIQUE de la BD; el filtro solo evita preguntarle cuando la respuesta segura es «no».',
      hudPills: [
        { label: 'Analítica, caché, disco', value: 'Aproximado OK', tone: 'olive' },
        { label: 'Dinero, permisos, unicidad', value: 'Solo exacto', tone: 'coral' },
      ],
      diagramNote: 'El filtro ahorra consultas, pero la restricción UNIQUE de la BD tiene la última palabra',
      changedNodeIds: ['db'],
      nodes: [
        { id: 'api', label: 'API Registro', sublabel: '¿Correo libre?', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        { id: 'bloom', label: 'Filtro de Bloom', sublabel: 'Solo un atajo', kind: 'service', x: 385, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'db',
          label: 'BD Usuarios',
          sublabel: 'UNIQUE(email)',
          kind: 'db',
          x: 650,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'VERDAD',
          inspector: {
            role: 'La restricción UNIQUE es la única que decide si el correo ya existe.',
            analogy: 'El registro civil, no el recuerdo del portero.',
            samplePayload: 'INSERT … → duplicate key value violates unique constraint',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'bloom', type: 'request', label: '¿Existe ana@uni.pe?' },
        { id: 'e2', from: 'bloom', to: 'db', type: 'request', label: 'Quizá: confirma' },
        { id: 'e3', from: 'db', to: 'bloom', type: 'response', label: 'UNIQUE decide' },
        { id: 'e4', from: 'bloom', to: 'api', type: 'response', label: 'Respuesta exacta' },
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
      id: 'prob-8',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: memoria fija a cambio de un error conocido',
      paragraphs: [
        'Tres preguntas, tres estructuras: el Filtro de Bloom dice «seguro que no» o «quizá», HyperLogLog estima cuántos distintos y Count-Min Sketch estima cuántas veces sin contar nunca de menos. Todas usan memoria fija; ninguna reemplaza a la fuente de verdad cuando el error cuesta dinero, permisos o unicidad.',
        'El árbol LSM escribe rápido porque nunca modifica en su sitio, a cambio de lecturas que pueden tocar varias SSTables: un filtro de Bloom por archivo salda esa deuda.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes responder preguntas masivas con poca memoria, y sabes cómo UNA máquina guarda y encuentra datos: B-Tree, índice invertido, árbol LSM y filtros. Lo que falta: ¿qué pasa cuando esa única base de datos ya no da abasto con los alumnos de la plataforma, o simplemente se apaga? La siguiente lección copia los datos y los reparte entre varias máquinas.',
      },
      recapTable: {
        headers: ['Estructura', 'Responde', 'Error típico (y lo que nunca falla)', 'Fuente'],
        rows: [
          ['Filtro de Bloom', '¿Existe?', 'Falsos positivos (~1 % con ~9.6 bits por clave y k = 7); nunca dice «no» a algo que está; no admite borrar', 'Bloom, CACM (1970); wiki de RocksDB'],
          ['Filtro de Bloom por SSTable', '¿Abro este archivo?', 'Una lectura de más por falso positivo; 0.01 por defecto en Cassandra', 'Chang et al., Bigtable, OSDI (2006); docs de Cassandra 4.0'],
          ['B-Tree vs. árbol LSM', 'B-Tree: lecturas y rangos; LSM: escrituras intensivas', 'Amplificación de escritura, lectura y espacio: la compactación decide cuál pagas; una lectura LSM puede revisar varias SSTables', 'O\'Neil et al., Acta Informatica (1996); wiki de RocksDB, «RocksDB Tuning Guide»; Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 4'],
          ['HyperLogLog', '¿Cuántos distintos?', 'Error estándar ≈ 1.04/√m; Redis: 0.81 % con ≤ 12 KB', 'Flajolet et al., AofA (2007); documentación de Redis'],
          ['Count-Min Sketch', '¿Cuántas veces?', 'Solo de más: ≤ ε·N con probabilidad ≥ 1 − δ; malo para elementos raros', 'Cormode y Muthukrishnan, J. Algorithms (2005)'],
          ['Estructura exacta (UNIQUE, contador)', 'Dinero, permisos, unicidad', 'Cero error; memoria proporcional a los datos', 'Lección «SQL vs. NoSQL, Índices y Transacciones»'],
        ],
      },
      hudPills: [{ label: 'Regla', value: '«Quizá» se confirma; «no» se cree', tone: 'olive' }],
      nodes: [
        { id: 'api', label: 'Tu API', sublabel: '3 preguntas', kind: 'api', x: 130, y: 220, tone: 'blue', status: 'normal' },
        { id: 'bloom', label: 'Filtro de Bloom', sublabel: '¿Existe?', kind: 'service', x: 400, y: 110, tone: 'olive', status: 'highlighted' },
        { id: 'hll', label: 'HyperLogLog', sublabel: '¿Cuántos distintos?', kind: 'cache', x: 400, y: 330, tone: 'lavender', status: 'normal' },
        { id: 'cms', label: 'Count-Min Sketch', sublabel: '¿Cuántas veces?', kind: 'service', x: 660, y: 220, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'bloom', type: 'request', label: 'No / quizá' },
        { id: 'e2', from: 'api', to: 'hll', type: 'request', label: '≈ únicos' },
        { id: 'e3', from: 'api', to: 'cms', type: 'request', label: '≈ frecuencia' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
  ],
  references: [
    {
      title: 'The Log-Structured Merge-Tree (LSM-Tree)',
      publisher: 'Acta Informatica (O\'Neil, Cheng, Gawlick y O\'Neil)',
      year: 1996,
      url: 'https://doi.org/10.1007/s002360050048',
      confidence: 'alta',
      note: 'Artículo que propone el árbol LSM para cargas con muchísimas inserciones.',
    },
    {
      title: 'RocksDB Tuning Guide',
      publisher: 'RocksDB (wiki del proyecto)',
      year: 2026,
      url: 'https://github.com/facebook/rocksdb/wiki/RocksDB-Tuning-Guide',
      confidence: 'alta',
      note: 'Mide el costo de un motor con tres números: amplificación de escritura, de lectura y de espacio.',
    },
    {
      title: 'Designing Data-Intensive Applications, 2nd Edition',
      publisher: 'O\'Reilly Media (Kleppmann y Riccomini)',
      year: 2026,
      url: 'https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/',
      confidence: 'media',
      note: 'Cap. 4: B-tree frente a árbol LSM y sus amplificaciones.',
    },
    {
      title: 'Space/time trade-offs in hash coding with allowable errors',
      publisher: 'Communications of the ACM (Burton H. Bloom)',
      year: 1970,
      url: 'https://doi.org/10.1145/362686.362692',
      confidence: 'alta',
      note: 'Paper original del filtro de Bloom.',
    },
    {
      title: 'Bloom Filters',
      publisher: 'Apache Cassandra',
      year: 2026,
      url: 'https://cassandra.apache.org/doc/latest/cassandra/managing/operating/bloom_filters.html',
      confidence: 'alta',
      note: '«Definitivamente no» / «probablemente sí» y bloom_filter_fp_chance.',
    },
    {
      title: 'HyperLogLog: the analysis of a near-optimal cardinality estimation algorithm',
      publisher: 'DMTCS Proceedings, AofA 2007 (Flajolet y otros)',
      year: 2007,
      url: 'https://dmtcs.episciences.org/3545',
      confidence: 'alta',
      note: 'Error estándar ≈ 1.04/√m.',
    },
    {
      title: 'An improved data stream summary: the count-min sketch and its applications',
      publisher: 'Journal of Algorithms (Cormode y Muthukrishnan)',
      year: 2005,
      url: 'https://doi.org/10.1016/j.jalgor.2003.12.001',
      confidence: 'alta',
      note: 'Tamaño w × d, nunca subestima y heavy hitters.',
    },
    {
      title: 'Redis 8 is now GA, loaded with new features and more than 30 performance improvements',
      publisher: 'Redis',
      year: 2025,
      url: 'https://redis.io/blog/redis-8-ga/',
      confidence: 'media',
      note: 'Bloom, cuckoo, Count-Min y Top-K de serie; opción AGPLv3.',
    },
    {
      title: 'Valkey: History',
      publisher: 'Valkey (Linux Foundation)',
      year: 2026,
      url: 'https://valkey.io/topics/history/',
      confidence: 'alta',
      note: 'Fork de Redis con código BSD, proyecto de la Linux Foundation.',
    },
  ],
}

export default lesson
