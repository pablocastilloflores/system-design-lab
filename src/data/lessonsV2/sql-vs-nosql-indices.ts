import type { Lesson } from '../types'

/**
 * Módulo 04 · Almacenamiento — reescritura v2 de `sql-vs-nosql-indices` (orden 10, primera del módulo).
 * Fuentes: ver `references` (visibles para el alumno).
 * Las cifras de páginas y saltos del árbol son ESTIMACIONES didácticas con supuestos explícitos en la prosa.
 */
const lesson: Lesson = {
  id: 'sql-vs-nosql-indices',
  moduleId: '04-almacenamiento',
  levelId: 2,
  orderInModule: 10,
  template: 'v2',
  title: 'SQL vs. NoSQL, índices y transacciones',
  summary:
    'Una búsqueda sin índice lee la tabla entera. Cómo un índice B-Tree salta a la fila correcta (y lo que cuesta al escribir), qué garantiza una transacción ACID, qué anomalías evita cada nivel de aislamiento, cómo vender un asiento a un solo comprador, cuándo tiene sentido cada familia NoSQL y por qué un árbol LSM escribe más rápido que un B-Tree a cambio de lecturas y espacio.',
  durationMin: 17,
  difficulty: 'Principiante',
  recommended4thSem: true,
  available: true,
  prerequisites: ['como-viaja-una-peticion'],
  introducesTerms: [
    'Full Table Scan',
    'B-Tree',
    'EXPLAIN',
    'ACID',
    'Nivel de aislamiento',
    'WAL',
    'MVCC',
    'Actualización perdida',
    'Write skew',
    'Invariante',
    'Bloqueo pesimista',
    'Bloqueo optimista',
    'NoSQL',
    'Árbol LSM',
    'SSTable',
    'Amplificación de escritura',
  ],
  relatedChallengeIds: ['reto-indice-bloqueos', 'audit-asiento-carrera'],
  youWillLearn: [
    'Por qué una consulta sin índice lee la tabla completa y cómo un índice B-Tree la reduce a 3 o 4 lecturas',
    'Cuánto cuesta cada índice en escrituras y cómo comprobar el plan real con EXPLAIN',
    'Qué garantiza una transacción ACID, qué anomalías evita cada nivel de aislamiento y cómo evitar lost update y write skew',
    'Cómo resolver «dos compradores, un asiento» con bloqueo pesimista u optimista, y qué aporta MVCC',
    'Por qué SQL es la opción por defecto y qué problema resuelve cada una de las 4 familias NoSQL',
    'En qué se diferencian un B-Tree y un árbol LSM, y qué amplificación de escritura, de lectura y de espacio paga cada uno',
  ],
  defaultSim: {
    scenarioKind: 'locks',
    qps: 600,
    replicas: 2,
    cacheEnabled: false,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'REST',
    indexOptimized: false,
  },
  mission: {
    title: 'Mini-misión: Acaba con las esperas de una consulta sin índice',
    goalText:
      'La consulta UPDATE … WHERE usuario_id = ? AND estado = ? recorre la tabla entera y sostiene bloqueos. Con 600 QPS, deja la CPU de la BD bajo 55 %, el p95 bajo 110 ms y 0 % de errores.',
    hint: 'Más réplicas de la API o una caché no acortan una transacción lenta. Crea el índice compuesto (usuario_id, estado) para que la consulta salte directo a sus filas.',
    initialSim: {
      scenarioKind: 'locks',
      qps: 600,
      replicas: 2,
      cacheEnabled: false,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'REST',
      indexOptimized: false,
    },
    levers: ['indexOptimized'],
    solutionHintPatch: { indexOptimized: true },
    evaluate: (p, res) => ({
      passed:
        Boolean(p.indexOptimized) && p.qps >= 600 && res.dbCpuPct < 55 && res.p95LatencyMs < 110 && res.errorRatePct === 0,
      progressText: `Índice: ${p.indexOptimized ? 'ON' : 'OFF'} · CPU BD: ${res.dbCpuPct}% (meta < 55%) · p95: ${res.p95LatencyMs} ms · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'sql-1',
      shortTitle: 'Sin índice',
      tag: 'PROBLEMA',
      title: 'Buscar un correo entre 1 millón de filas: el Full Table Scan',
      paragraphs: [
        'Tu app de matrícula tiene una tabla usuarios con 1,000,000 de filas. Al iniciar sesión, la API pregunta: SELECT * FROM usuarios WHERE email = \'ana@uni.pe\'. Sin ayuda, la base de datos no sabe dónde está Ana: tiene que leer la tabla completa, fila por fila, y comparar cada correo.',
        'Eso se llama Full Table Scan (escaneo completo de la tabla). Hagamos la cuenta: PostgreSQL guarda las filas en páginas de 8 KB. Si en cada página caben unas 100 filas (supuesto para filas medianas), leer 1,000,000 de filas significa leer unas 10,000 páginas para devolver UNA sola fila.',
        'Con pocos usuarios no se nota. Pero si 200 personas inician sesión por segundo, son 200 × 10,000 = 2 millones de páginas por segundo: la CPU y el disco de la base de datos llegan al límite, las consultas hacen fila y la latencia p95 de toda la app se dispara.',
      ],
      why: 'Es el comportamiento por defecto de cualquier base de datos: sin una estructura auxiliar, la única forma correcta de responder «¿quién tiene este correo?» es mirar todas las filas. Funciona en desarrollo con 50 filas de prueba y explota en producción, por eso casi siempre se descubre tarde.',
      hudPills: [
        { label: 'Filas revisadas', value: '1,000,000 (100%)', tone: 'coral' },
        { label: 'Páginas leídas', value: '~10,000 (estimado)', tone: 'coral' },
      ],
      diagramNote: 'Abre el Simulador What-If: sin índice, la BD sostiene bloqueos largos y el p95 se dispara',
      changedNodeIds: ['db'],
      simPreset: { scenarioKind: 'locks', indexOptimized: false },
      nodes: [
        {
          id: 'api',
          label: 'API Usuarios',
          sublabel: 'WHERE email = ...',
          kind: 'api',
          x: 170,
          y: 220,
          tone: 'blue',
          status: 'normal',
          inspector: {
            role: 'Pide un solo usuario por su correo en cada inicio de sesión.',
            samplePayload: "SELECT * FROM usuarios WHERE email = 'ana@uni.pe'",
          },
        },
        {
          id: 'db',
          label: 'Tabla sin índice',
          sublabel: 'Lee 1M de filas',
          kind: 'db',
          x: 530,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: 'SEQ SCAN',
          inspector: {
            role: 'No tiene un atajo por correo: revisa cada fila de la tabla para encontrar una.',
            analogy: 'Buscar un nombre en una guía telefónica desordenada: no queda otra que leerla entera.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'SELECT por email' },
        { id: 'e2', from: 'db', to: 'api', type: 'error', label: 'Lee todo: lento' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 780, dwellMs: 420 },
        { edgeId: 'e2', durationMs: 920, dwellMs: 360, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'sql-2',
      shortTitle: 'Índice B-Tree',
      tag: 'SOLUCIÓN',
      title: 'El índice B-Tree: saltar directo a la página correcta',
      paragraphs: [
        'Un índice es una estructura aparte, ordenada por la columna que buscas. CREATE INDEX idx_email ON usuarios(email) crea un B-Tree, el tipo por defecto en PostgreSQL: un árbol de pocos niveles, como las pestañas por letra de un diccionario. La raíz dice «de la A a la F, ve a esta página»; el nivel siguiente afina y la hoja apunta a la fila exacta.',
        'La cuenta de por qué es tan rápido: si en una página de 8 KB del índice caben unas 300 claves cortas (supuesto), 2 niveles cubren 300 × 300 = 90,000 filas y 3 niveles, 300³ = 27 millones. Para encontrar a Ana entre 1 millón bastan 3 o 4 lecturas de página en vez de ~10,000. Crece como log(N): duplicar la tabla casi no agrega saltos.',
        'No adivines: mide. EXPLAIN muestra el plan que eligió la base de datos; EXPLAIN (ANALYZE, BUFFERS) además lo ejecuta y cuenta tiempos y páginas leídas. Si ves «Seq Scan» en una tabla grande, falta un índice útil; si ves «Index Scan», lo está usando. Pruébalo con datos de tamaño realista, no con 50 filas.',
      ],
      why: 'Los índices en disco nacieron de un problema físico: con los datos en discos o tambores, leer una página costaba muchísimo más que comparar claves en memoria. Rudolf Bayer y Edward McCreight propusieron el B-Tree para buscar, insertar y borrar en tiempo logarítmico con pocas lecturas de página, y lo probaron con índices de hasta 100,000 claves («Organization and Maintenance of Large Ordered Indices», Acta Informatica, 1972).',
      whenNotToUse:
        'Cada índice es una copia ordenada extra que hay que mantener: cada INSERT, UPDATE o DELETE también actualiza todos los índices de la tabla, y ocupan disco y RAM. En tablas pequeñas, o en columnas donde casi todas las filas tienen el mismo valor (activo = true), la base de datos prefiere leer todo de corrido y el índice solo cuesta.',
      commonMistake:
        'Crear un índice por cada columna «por si acaso», o uno compuesto en el orden equivocado. Un índice (pais, ciudad) sirve para WHERE pais = ? y para país + ciudad, pero tradicionalmente no para filtrar solo por ciudad; PostgreSQL 18 (2025) agregó «skip scan» para algunos de esos casos, pero el orden sigue importando. Y LIKE \'%texto%\' no puede usar un B-Tree.',
      whatChanged: [
        { type: '+', text: 'De ~10,000 páginas leídas a 3 o 4 saltos ordenados (estimado)' },
        { type: '+', text: 'EXPLAIN (ANALYZE, BUFFERS) confirma el plan real con datos realistas' },
        { type: '-', text: 'Cada INSERT/UPDATE ahora también actualiza el índice' },
      ],
      infoCard: {
        title: 'Escaneo vs. índice B-Tree (estimación)',
        rows: [
          { label: 'Sin índice', value: '~10,000 páginas', highlight: 'bad' },
          { label: 'Con B-Tree', value: '3–4 páginas', highlight: 'good' },
          { label: 'Costo al escribir', value: '+1 actualización por índice', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Saltos', value: '3–4 niveles (log N)', tone: 'olive' },
        { label: 'Diagnóstico', value: 'EXPLAIN (ANALYZE, BUFFERS)', tone: 'blue' },
      ],
      diagramNote: 'La API baja por el árbol (raíz → rama → hoja) y llega directo a la página de la fila',
      changedNodeIds: ['idx', 'db'],
      simPreset: { scenarioKind: 'locks', indexOptimized: true },
      nodes: [
        { id: 'api', label: 'API Usuarios', sublabel: 'WHERE email = ...', kind: 'api', x: 100, y: 255, tone: 'blue', status: 'normal' },
        {
          id: 'idx',
          label: 'Árbol B-Tree',
          sublabel: 'A–F | G–M | N–Z',
          kind: 'btree',
          x: 365,
          y: 105,
          tone: 'olive',
          status: 'highlighted',
          badge: 'O(log N)',
          inspector: {
            role: 'Copia ordenada de los correos con punteros a la fila: guía la búsqueda en pocos saltos.',
            analogy: 'Las pestañas con letras al costado de un diccionario.',
            samplePayload: 'CREATE INDEX idx_email ON usuarios(email)',
          },
        },
        { id: 'db', label: 'Páginas 8 KB', sublabel: 'Salto directo a fila', kind: 'pages', x: 645, y: 255, tone: 'lavender', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'idx', type: 'request', label: 'Busca email' },
        { id: 'e2', from: 'idx', to: 'db', type: 'request', label: 'Puntero directo' },
        { id: 'e3', from: 'db', to: 'api', type: 'response', label: '1 fila' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 560, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 380, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'sql-3',
      shortTitle: 'ACID',
      tag: 'CLAVE',
      title: 'Transacciones ACID: todo se cumple o nada se guarda',
      paragraphs: [
        'Transfieres S/ 100 a un amigo. Son dos pasos: (1) restar 100 de tu cuenta y (2) sumar 100 a la suya. Si el servidor se apaga justo entre el paso 1 y el 2, el dinero desaparece: salió de tu cuenta y nunca llegó a la otra.',
        'Una transacción agrupa ambos pasos: BEGIN; UPDATE … −100; UPDATE … +100; COMMIT. ACID son sus cuatro garantías: Atomicidad (todo o nada; si algo falla, ROLLBACK deshace lo hecho), Consistencia (nunca se violan las reglas declaradas, como saldo >= 0), Aislamiento (las transacciones simultáneas no se pisan) y Durabilidad (tras el COMMIT, el dato sobrevive a un apagón).',
        'La durabilidad se logra anotando cada cambio en un registro secuencial en disco antes de confirmar (en PostgreSQL, el WAL o Write-Ahead Log, «registro de escritura anticipada»); tras un apagón, la base de datos relee ese registro y rehace lo confirmado. La A y la D vienen casi gratis; la I es la más delicada y es el tema del siguiente paso.',
      ],
      why: 'El acrónimo ACID lo propusieron Theo Härder y Andreas Reuter en 1983 («Principles of Transaction-Oriented Database Recovery», ACM Computing Surveys) para nombrar lo que un sistema debe garantizar tras una caída. Antes, cada aplicación inventaba su propia recuperación y los errores se pagaban en dinero.',
      callout: {
        kind: 'idea',
        title: 'La «C» de ACID',
        text: 'Habla de respetar las reglas que declaraste (CHECK, UNIQUE, claves foráneas). Más adelante en este módulo verás otra «consistencia», la de varias copias de un mismo dato en distintas máquinas: son ideas distintas con el mismo nombre.',
      },
      hudPills: [
        { label: 'Atomicidad', value: 'COMMIT o ROLLBACK', tone: 'olive' },
        { label: 'Durabilidad', value: 'WAL en disco', tone: 'lavender' },
      ],
      diagramNote: 'Los dos UPDATE viajan juntos: se confirman los dos o no queda ninguno',
      changedNodeIds: ['db'],
      nodes: [
        { id: 'api', label: 'API Pagos', sublabel: 'BEGIN … COMMIT', kind: 'api', x: 165, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'db',
          label: 'PostgreSQL',
          sublabel: '−100 A · +100 B',
          kind: 'db',
          x: 525,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'ATÓMICO',
          inspector: {
            role: 'Aplica los dos cambios como uno solo: si falla el segundo, deshace el primero.',
            analogy: 'Un notario que firma la compraventa completa o no firma nada.',
            samplePayload: 'BEGIN; UPDATE cuentas SET saldo = saldo - 100 WHERE id = 1; UPDATE cuentas SET saldo = saldo + 100 WHERE id = 2; COMMIT;',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'Tx: −100 / +100' },
        { id: 'e2', from: 'db', to: 'api', type: 'response', label: 'COMMIT OK' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 800, dwellMs: 260 },
        { edgeId: 'e2', durationMs: 800, dwellMs: 400, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'sql-4',
      shortTitle: 'Aislamiento',
      tag: 'TÉCNICA',
      title: 'Aislamiento: qué anomalías permite cada nivel',
      paragraphs: [
        'Aislar por completo cada transacción, como si corrieran una detrás de otra, es caro: obligaría a muchas a esperar. Por eso el estándar SQL define niveles de aislamiento: cuanto más alto el nivel, menos anomalías permites y más esperas o reintentos pagas.',
        'Las anomalías típicas, según la documentación de PostgreSQL: lectura sucia (lees un cambio que otro aún no confirma), lectura no repetible (relees una fila y cambió porque otro confirmó), lectura fantasma (repites una consulta y aparecen o desaparecen filas) y anomalía de serialización (el resultado no coincide con ningún orden «uno detrás de otro»).',
        'PostgreSQL usa Read Committed por defecto: cada sentencia ve solo datos confirmados, pero dos lecturas de la misma transacción pueden diferir. Repeatable Read ve una sola foto de los datos durante toda la transacción. Serializable evita las cuatro anomalías: el resultado equivale a correrlas una tras otra, y su precio lo verás en el siguiente paso.',
      ],
      why: 'Bloquear todo lo que una transacción toca da resultados correctos, pero obliga a esperar, así que los motores ofrecieron grados más débiles a cambio de velocidad. ANSI SQL-92 los definió por anomalías, y en 1995 Berenson, Bernstein, Gray y otros mostraron que esas definiciones eran ambiguas y no describían niveles populares como el aislamiento por instantáneas («A Critique of ANSI SQL Isolation Levels», SIGMOD 1995).',
      commonMistake:
        'Creer que «estoy dentro de una transacción» significa «nadie puede cambiar lo que leí». En Read Committed, otro puede confirmar un cambio entre tu SELECT y tu UPDATE, y tu código decide con un dato que ya no es cierto.',
      infoCard: {
        title: 'Niveles en PostgreSQL (docs, tabla 13.1)',
        rows: [
          { label: 'Read Committed (defecto)', value: 'Evita lectura sucia', highlight: 'warn' },
          { label: 'Repeatable Read', value: '+ no repetible y fantasma', highlight: 'good' },
          { label: 'Serializable', value: 'Evita las 4 anomalías', highlight: 'good' },
          { label: 'Read Uncommitted', value: 'En PostgreSQL = Read Committed' },
        ],
      },
      hudPills: [
        { label: 'Por defecto', value: 'Read Committed', tone: 'amber' },
        { label: 'Más alto', value: 'Menos anomalías, más reintentos', tone: 'blue' },
      ],
      diagramNote: 'En Read Committed, B relee la misma fila y obtiene otro valor porque A confirmó en medio: lectura no repetible',
      changedNodeIds: ['db'],
      nodes: [
        { id: 'txa', label: 'Transacción A', sublabel: 'UPDATE saldo + COMMIT', kind: 'api', x: 130, y: 120, tone: 'amber', status: 'normal' },
        { id: 'txb', label: 'Transacción B', sublabel: 'SELECT saldo (2 veces)', kind: 'api', x: 130, y: 320, tone: 'blue', status: 'normal' },
        {
          id: 'db',
          label: 'PostgreSQL',
          sublabel: 'Read Committed',
          kind: 'db',
          x: 540,
          y: 220,
          tone: 'amber',
          status: 'highlighted',
          badge: '100 → 50',
          inspector: {
            role: 'Cada sentencia de B ve lo confirmado en ese instante: la segunda lectura ya incluye el cambio de A.',
            analogy: 'Mirar dos veces el marcador de un partido en curso: entre una mirada y otra puede cambiar.',
            samplePayload: 'B: SELECT saldo → 100 · A: UPDATE … ; COMMIT · B: SELECT saldo → 50',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'db', to: 'txb', type: 'response', label: '1.ª lectura: 100' },
        { id: 'e2', from: 'txa', to: 'db', type: 'request', label: 'Escribe 50 y confirma' },
        { id: 'e3', from: 'db', to: 'txb', type: 'error', label: '2.ª lectura: 50' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 200 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 360, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'sql-5',
      shortTitle: 'MVCC y write skew',
      tag: 'TÉCNICA',
      title: 'MVCC, actualizaciones perdidas y write skew',
      paragraphs: [
        'La «foto» de Repeatable Read se logra con MVCC (control de concurrencia multiversión): al actualizar una fila, PostgreSQL crea una versión nueva y conserva la vieja mientras alguna transacción la necesite. Así, como dice su documentación, leer nunca bloquea escribir y escribir nunca bloquea leer.',
        'Actualización perdida (lost update): dos transacciones leen saldo = 100, cada una suma 10 en su código y escribe 110; una de las sumas desaparece. La evitas con un UPDATE atómico (SET saldo = saldo + 10), con SELECT … FOR UPDATE o con Repeatable Read, donde PostgreSQL aborta a la segunda con «could not serialize access due to concurrent update».',
        'Write skew: dos transacciones leen el MISMO conjunto, cada una decide que hay sitio y escriben filas DISTINTAS. Con un tope de 4 entradas por persona, dos compras simultáneas de Ana cuentan 3 cada una, insertan una fila cada una y Ana termina con 5. Nadie tocó la fila del otro, así que Repeatable Read no lo detecta; Kleppmann y Riccomini lo explican en DDIA (cap. 8).',
        'Serializable sí lo detecta: aborta una de las dos con el código SQLSTATE 40001 y tu backend debe repetir la transacción completa, desde el BEGIN. Sin Serializable, la salida es hacer que el choque caiga en una sola fila: bloquear con FOR UPDATE la fila del usuario antes de contar sus entradas.',
      ],
      why: 'Estas dos anomalías no están en la lista clásica del estándar SQL, pero son las que rompen reglas de negocio: un abono que se suma una vez en vez de dos, más entradas de las permitidas. Por eso DDIA las trata aparte y conviene saber qué nivel o qué técnica evita cada una.',
      commonMistake:
        'Tratar el 40001 como culpa del usuario (HTTP 400) o reintentar solo la última sentencia. Hay que repetir la transacción completa, porque lo que leíste al inicio ya no vale; limita los reintentos y responde 503 si se agotan.',
      infoCard: {
        title: 'Qué evita cada técnica (PostgreSQL)',
        rows: [
          { label: 'Lost update', value: 'UPDATE atómico, FOR UPDATE o Repeatable Read', highlight: 'good' },
          { label: 'Write skew', value: 'Serializable o FOR UPDATE de una fila común', highlight: 'warn' },
          { label: 'SQLSTATE 40001', value: 'Repetir la transacción completa', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'MVCC', value: 'Leer no bloquea escribir', tone: 'olive' },
        { label: '40001', value: 'Reintenta todo', tone: 'amber' },
      ],
      diagramNote: 'La transacción B lee la versión confirmada (v1) mientras A escribe la v2: ninguna espera a la otra',
      changedNodeIds: ['db'],
      nodes: [
        { id: 'txa', label: 'Transacción A', sublabel: 'UPDATE saldo (v2)', kind: 'api', x: 130, y: 120, tone: 'amber', status: 'normal' },
        { id: 'txb', label: 'Transacción B', sublabel: 'SELECT saldo', kind: 'api', x: 130, y: 320, tone: 'blue', status: 'normal' },
        {
          id: 'db',
          label: 'PostgreSQL MVCC',
          sublabel: 'v1 confirmada · v2 en curso',
          kind: 'db',
          x: 540,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: '2 VERSIONES',
          inspector: {
            role: 'Guarda varias versiones de la fila: cada transacción ve la que corresponde a su foto.',
            analogy: 'Un documento con historial de cambios: quien abrió la versión anterior la sigue leyendo completa.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'txa', to: 'db', type: 'request', label: 'Escribe v2' },
        { id: 'e2', from: 'txb', to: 'db', type: 'request', label: 'Lee' },
        { id: 'e3', from: 'db', to: 'txb', type: 'response', label: 'v1 sin esperar' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 650, dwellMs: 360, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'sql-6',
      shortTitle: 'Un asiento',
      tag: 'PROBLEMA',
      title: 'Dos compradores, un asiento: bloqueo pesimista vs. optimista',
      paragraphs: [
        'Queda un asiento, el 14. Ana y Beto pulsan «Comprar» en el mismo milisegundo. La API hace SELECT estado, ve «LIBRE» y luego hace UPDATE a «VENDIDO». En Read Committed, ambos SELECT ven «LIBRE» antes de que nadie escriba, y ambos compran. Se rompe una invariante: una regla del negocio que nunca debe fallar (máximo un dueño por asiento).',
        'Opción 1, bloqueo pesimista: «asumo que habrá choque, así que bloqueo antes de decidir». SELECT … FOR UPDATE toma un candado sobre la fila; Beto espera hasta que Ana confirme y, al leer, ya ve «VENDIDO». Es simple y seguro, siempre que la espera dure milisegundos.',
        'Opción 2, bloqueo optimista: «asumo que casi nunca chocan; verifico al escribir». UPDATE asientos SET estado = \'VENDIDO\', version = 8 WHERE id = 14 AND version = 7. Si alguien cambió la fila antes, ya no está en la versión 7: se actualizan 0 filas y respondes 409 Conflict. Una variante igual de válida: WHERE id = 14 AND estado = \'LIBRE\'.',
      ],
      why: 'Leer, decidir en el código y escribir en pasos separados abre una ventana en la que otro puede colarse (en inglés, check-then-act). Con miles de usuarios a la vez, una ventana de milisegundos se abre todos los días. Las dos técnicas cierran esa ventana: una haciendo esperar, la otra detectando el choque.',
      whenNotToUse:
        'El pesimista sobra cuando los choques son raros: cada compra bloquea y, con mucho tráfico, se forman filas de espera. El optimista empeora cuando los choques son frecuentes (todos peleando por la misma fila): la mayoría falla y reintenta. Regla práctica: optimista por defecto; pesimista para filas muy disputadas y transacciones cortísimas.',
      commonMistake:
        'Mantener la transacción (y su candado) abierta mientras esperas a la pasarela de pagos u otra API externa. Si tarda 10 s, todos los demás compradores esperan 10 s. Cambia el estado del asiento y confirma en milisegundos; el pago se resuelve después.',
      callout: {
        kind: 'warning',
        title: 'Prueba que ataca',
        text: 'No basta con probar un comprador a la vez. Lanza 100 compras simultáneas del mismo asiento y verifica que exactamente una gane y las otras 99 reciban 409.',
      },
      hudPills: [
        { label: 'Regla', value: 'Máx. 1 dueño por asiento', tone: 'olive' },
        { label: 'Perdedor', value: '0 filas → 409 Conflict', tone: 'amber' },
      ],
      diagramNote: 'Los dos llegan a la vez; el UPDATE condicional deja pasar solo a Ana y Beto recibe 409',
      changedNodeIds: ['db'],
      nodes: [
        { id: 'b1', label: 'Compradora Ana', sublabel: '12:00:00.001', kind: 'client', x: 105, y: 120, tone: 'olive', status: 'normal' },
        { id: 'b2', label: 'Comprador Beto', sublabel: '12:00:00.001', kind: 'client', x: 105, y: 315, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Reservas', sublabel: 'UPDATE condicional', kind: 'api', x: 365, y: 215, tone: 'blue', status: 'highlighted' },
        {
          id: 'db',
          label: 'PostgreSQL',
          sublabel: 'Asiento 14: 1 ganador',
          kind: 'db',
          x: 625,
          y: 215,
          tone: 'olive',
          status: 'highlighted',
          badge: 'v7 → v8',
          inspector: {
            role: 'Aplica el UPDATE solo si la fila sigue en la versión esperada; el segundo encuentra 0 filas.',
            samplePayload: "UPDATE asientos SET estado = 'VENDIDO', version = 8 WHERE id = 14 AND version = 7",
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'b1', to: 'api', type: 'request', label: 'Compra #14' },
        { id: 'e2', from: 'b2', to: 'api', type: 'request', label: 'Compra #14' },
        { id: 'e3', from: 'api', to: 'db', type: 'response', label: 'Ana: 1 fila' },
        { id: 'e4', from: 'api', to: 'b2', type: 'error', label: 'Beto: 409' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 100 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 100, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 650, dwellMs: 220, burst: 'ok' },
        { edgeId: 'e4', durationMs: 650, dwellMs: 320, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'sql-7',
      shortTitle: 'SQL y NoSQL',
      tag: 'CLAVE',
      title: 'SQL por defecto y las 4 familias NoSQL (con el porqué de cada una)',
      paragraphs: [
        'Empieza con una base relacional (PostgreSQL o MySQL) salvo que tengas un motivo medible. En la encuesta de Stack Overflow 2025, PostgreSQL fue la base de datos más usada (55.6 % de quienes respondieron). Te da tablas, JOINs, índices, ACID y un lenguaje de consultas flexible para preguntas que todavía no imaginas.',
        'NoSQL agrupa bases que renuncian a parte de eso para ganar en un patrón de acceso concreto. Clave–valor (Redis, DynamoDB): un casillero numerado; solo sabe «dame la clave X», pero lo hace rapidísimo. Documentos (MongoDB): cada registro es un JSON con campos flexibles, útil si cada producto de un catálogo tiene atributos distintos.',
        'Columnas anchas (Cassandra, ScyllaDB): filas agrupadas por una clave (por ejemplo, el id del chat) y ordenadas dentro de ella, pensadas para muchísimas escrituras repartidas en varias máquinas: mensajes, eventos, lecturas de sensores. Grafos (Neo4j): nodos y relaciones como protagonistas, para preguntas como «amigos de mis amigos» o cadenas de fraude.',
      ],
      why: 'Estas bases crecieron a mediados y fines de los 2000, cuando empresas con tráfico enorme necesitaban repartir datos entre muchas máquinas y aceptaban perder JOINs y transacciones amplias para lograrlo (Amazon describió Dynamo en SOSP 2007). Resolvían un problema de escala real; el error fue copiarlas en apps que no lo tenían.',
      whenNotToUse:
        'No elijas NoSQL «porque escala» ni «porque no tiene esquema». El esquema sigue existiendo, solo que vive en tu código y nadie lo valida; y sin JOINs ni transacciones amplias, mantener coherentes varios registros pasa a ser tu problema. Si tus datos son pedidos, pagos, reservas o inventario, empieza en SQL.',
      infoCard: {
        title: 'Elige por el patrón de acceso',
        rows: [
          { label: 'Relaciones + dinero', value: 'SQL (PostgreSQL)', highlight: 'good' },
          { label: '«Dame la clave X» rapidísimo', value: 'Clave–valor' },
          { label: 'Campos distintos por registro', value: 'Documentos' },
          { label: 'Escrituras masivas por clave', value: 'Columnas anchas' },
          { label: 'Recorrer relaciones', value: 'Grafos' },
        ],
      },
      hudPills: [
        { label: 'Por defecto', value: 'PostgreSQL', tone: 'lavender' },
        { label: 'NoSQL', value: 'Con motivo medible', tone: 'amber' },
      ],
      diagramNote: 'El backend usa SQL para lo transaccional y una base especializada solo donde su patrón de acceso lo justifica',
      nodes: [
        { id: 'api', label: 'Tu Backend', sublabel: 'Elige según el acceso', kind: 'api', x: 145, y: 220, tone: 'blue', status: 'normal' },
        { id: 'sql', label: 'PostgreSQL', sublabel: 'Relacional + ACID', kind: 'db', x: 515, y: 125, tone: 'lavender', status: 'highlighted' },
        { id: 'nosql', label: 'Clave–valor', sublabel: 'Sesiones / caché', kind: 'cache', x: 515, y: 315, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'sql', type: 'request', label: 'Pedidos y pagos' },
        { id: 'e2', from: 'api', to: 'nosql', type: 'request', label: 'GET sesión:42' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 750, dwellMs: 280, burst: 'ok' },
        { edgeId: 'e2', durationMs: 750, dwellMs: 280, burst: 'ok', parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'sql-lsm',
      shortTitle: 'B-Tree vs. LSM',
      tag: 'TÉCNICA',
      title: 'B-Tree frente a árbol LSM: dónde se paga cada escritura',
      paragraphs: [
        'El B-Tree del paso 2 actualiza en su sitio: para cambiar una fila, la base de datos modifica la página de 8 KB que la contiene y la vuelve a escribir en el mismo lugar del disco. Así trabajan PostgreSQL e InnoDB (el motor por defecto de MySQL). Leer una clave o un rango (WHERE fecha BETWEEN …) es barato: el árbol siempre está ordenado y cada clave vive en un solo lugar.',
        'Las bases de columnas anchas del paso anterior (Cassandra, ScyllaDB) guardan sus datos en un árbol LSM (log-structured merge tree), igual que el motor RocksDB. Nunca modifica en su sitio: junta las escrituras en una tabla ordenada en memoria (y, como el WAL, las anota en un registro para sobrevivir a un apagón). Cuando esa tabla se llena, la vuelca a disco de una vez como un archivo ordenado e inmutable: una SSTable.',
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
      id: 'sql-8',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: índices para leer, transacciones para no perder, SQL por defecto',
      paragraphs: [
        'Un índice B-Tree convierte un escaneo de miles de páginas en 3 o 4 saltos, a cambio de escrituras algo más caras: créalo para las consultas que de verdad haces y compruébalo con EXPLAIN. Una transacción ACID hace atómicos varios cambios; el nivel de aislamiento decide qué anomalías toleras, y los bloqueos cierran la carrera de «leer y luego escribir».',
        'Si escribes muchísimo más de lo que lees, un árbol LSM (RocksDB, Cassandra, ScyllaDB) cambia lecturas y espacio por escrituras secuenciales; el B-Tree sigue siendo la opción por defecto para leer y recorrer rangos. Mide las tres amplificaciones con tu carga antes de elegir.',
      ],
      recapTable: {
        headers: ['Pieza', 'Qué resuelve', 'Límite o costo', 'Fuente'],
        rows: [
          ['Índice B-Tree', 'De escaneo completo a 3–4 saltos (log N)', 'Cada escritura actualiza cada índice', 'PostgreSQL 19 docs, «Index Types»; Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 4'],
          ['EXPLAIN (ANALYZE, BUFFERS)', 'Muestra el plan y las páginas leídas reales', 'Mide con datos de tamaño realista', 'PostgreSQL 19 docs'],
          ['Transacción ACID', 'Todo o nada; sobrevive a apagones', 'La «I» depende del nivel elegido', 'Härder y Reuter, ACM Computing Surveys (1983); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 8'],
          ['Niveles de aislamiento', 'Read Committed por defecto; Serializable evita las 4 anomalías', 'Más alto = más esperas o reintentos', 'PostgreSQL 19 docs, «Transaction Isolation»'],
          ['Lost update y write skew', 'UPDATE atómico, FOR UPDATE o Serializable', 'Serializable exige reintentar ante 40001', 'Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 8; PostgreSQL 19 docs'],
          ['MVCC', 'Leer no bloquea escribir (y viceversa)', 'Guarda versiones viejas que luego hay que limpiar', 'PostgreSQL 19 docs, «MVCC Introduction»'],
          ['Bloqueo pesimista / optimista', 'Un solo ganador por asiento', 'Esperas vs. reintentos; nunca con la transacción abierta', 'PostgreSQL docs (FOR UPDATE)'],
          ['SQL vs. 4 familias NoSQL', 'Elegir por patrón de acceso', 'NoSQL pierde JOINs y transacciones amplias', 'Stack Overflow Developer Survey 2025; Dynamo, SOSP 2007; Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 3'],
          ['B-Tree vs. árbol LSM', 'B-Tree: lecturas y rangos; LSM: escrituras intensivas', 'Amplificación de escritura, lectura y espacio: la compactación decide cuál pagas', 'O\'Neil et al., Acta Informatica (1996); wiki de RocksDB, «RocksDB Tuning Guide»; Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 4'],
        ],
      },
      hudPills: [{ label: 'Regla', value: 'Mide antes de optimizar', tone: 'olive' }],
      nodes: [
        { id: 'api', label: 'Tu Backend', sublabel: 'Consultas medidas', kind: 'api', x: 165, y: 220, tone: 'blue', status: 'normal' },
        { id: 'db', label: 'PostgreSQL', sublabel: 'B-Tree + ACID + MVCC', kind: 'db', x: 525, y: 220, tone: 'olive', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'Index Scan' },
        { id: 'e2', from: 'db', to: 'api', type: 'response', label: 'COMMIT' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 750, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 750, dwellMs: 380, burst: 'ok' },
      ],
    },
  ],
  references: [
    {
      title: '11.2. Index Types (PostgreSQL 19)',
      publisher: 'PostgreSQL Global Development Group',
      year: 2026,
      url: 'https://www.postgresql.org/docs/19/indexes-types.html',
      confidence: 'alta',
      note: 'CREATE INDEX crea un B-tree por defecto.',
    },
    {
      title: '13.2. Transaction Isolation (PostgreSQL 19)',
      publisher: 'PostgreSQL Global Development Group',
      year: 2026,
      url: 'https://www.postgresql.org/docs/19/transaction-iso.html',
      confidence: 'alta',
      note: 'Anomalías por nivel, Read Committed por defecto y reintento ante 40001.',
    },
    {
      title: '13.1. Introduction: MVCC (PostgreSQL 19)',
      publisher: 'PostgreSQL Global Development Group',
      year: 2026,
      url: 'https://www.postgresql.org/docs/19/mvcc-intro.html',
      confidence: 'alta',
      note: 'Leer nunca bloquea escribir y escribir nunca bloquea leer.',
    },
    {
      title: 'Principles of Transaction-Oriented Database Recovery',
      publisher: 'ACM Computing Surveys (Härder y Reuter)',
      year: 1983,
      url: 'https://doi.org/10.1145/289.291',
      confidence: 'alta',
      note: 'Origen del acrónimo ACID.',
    },
    {
      title: 'Designing Data-Intensive Applications, 2nd Edition',
      publisher: 'O\'Reilly Media (Kleppmann y Riccomini)',
      year: 2026,
      url: 'https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/',
      confidence: 'media',
      note: 'Cap. 4 (B-tree frente a LSM y sus amplificaciones) y cap. 8 (lost update, write skew).',
    },
    {
      title: 'Stack Overflow Developer Survey 2025: Technology',
      publisher: 'Stack Overflow',
      year: 2025,
      url: 'https://survey.stackoverflow.co/2025/technology',
      confidence: 'baja',
      note: 'PostgreSQL, la base más usada (55.6 %). Es una encuesta.',
    },
    {
      title: 'The Log-Structured Merge-Tree (LSM-Tree)',
      publisher: 'Acta Informatica (O\'Neil, Cheng, Gawlick y O\'Neil)',
      year: 1996,
      url: 'https://doi.org/10.1007/s002360050048',
      confidence: 'alta',
      note: 'Artículo que propone el árbol LSM para cargas con muchísimas inserciones.',
    },
  ],
}

export default lesson
