import type { Lesson } from '../types'

/**
 * Módulo 04 · Almacenamiento — reescritura v2 de `replicacion-sharding-cap`.
 * Abre la parte «cuando una máquina no alcanza» del módulo (después de `estructuras-probabilisticas`).
 * Va justo antes de `consenso-quorum-lider`: aquí NO se nombran los conceptos de esa lección;
 * solo se anuncia como «la siguiente lección».
 * Fuentes: ver `references` (visibles para el alumno).
 * El 80 % / 20 % de claves movidas al pasar de 4 a 5 shards es aritmética exacta (hash % N), explicada en la prosa.
 */
const lesson: Lesson = {
  id: 'replicacion-sharding-cap',
  moduleId: '04-almacenamiento',
  levelId: 2,
  orderInModule: 20,
  template: 'v2',
  title: 'Replicación, sharding y teorema CAP',
  summary:
    'Cuando una sola base de datos no alcanza: réplicas de lectura (y su retraso), cómo garantizar que cada usuario vea lo que acaba de guardar, cómo repartir filas entre máquinas sin crear shards calientes, por qué el consistent hashing mueve pocas claves, qué dicen de verdad CAP y PACELC, y cómo elegir entre los modelos de consistencia (linealizable, causal, de sesión, eventual).',
  durationMin: 18,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: ['sql-vs-nosql-indices', 'cache-y-cdn'],
  introducesTerms: [
    'Replication Lag',
    'Consistencia eventual',
    'Read-Your-Writes',
    'Sharding',
    'Clave de partición',
    'Shard caliente',
    'Consistent Hashing',
    'Nodo virtual',
    'CAP',
    'Linearizability',
    'PACELC',
    'LSN',
    'Consistencia causal',
    'Garantías de sesión',
    'Lecturas monótonas',
  ],
  relatedChallengeIds: ['reto-replication-lag', 'reto-hot-shard'],
  youWillLearn: [
    'Cuándo necesitas réplicas de lectura y cuándo sharding (resuelven problemas distintos)',
    'Qué es el Replication Lag y cómo garantizar Read-Your-Writes sin un sleep fijo',
    'Cómo elegir una clave de partición y reconocer un shard caliente',
    'Por qué hash % N mueve el 80 % de las claves al pasar de 4 a 5 shards y el consistent hashing solo ~20 %',
    'Qué afirma de verdad el teorema CAP y qué agrega PACELC para el funcionamiento normal',
    'Cómo ordenar los modelos de consistencia (linealizable, causal, de sesión, eventual), qué cuesta cada uno y cuándo usarlo',
  ],
  defaultSim: {
    scenarioKind: 'lag',
    qps: 900,
    replicas: 3,
    cacheEnabled: true,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'REST',
    readYourWrites: false,
  },
  mission: {
    title: 'Mini-misión: Que cada usuario vea lo que acaba de guardar',
    goalText:
      'Las lecturas van a réplicas asíncronas y muchos usuarios ven su cambio «perdido» tras recargar. Logra 0 % de lecturas obsoletas para el autor, p95 bajo 110 ms y 0 % de errores.',
    hint: 'Un sleep fijo no sirve porque el retraso varía. Activa Read-Your-Writes: tras escribir, el autor lee del líder (o de una réplica que ya alcanzó su posición).',
    initialSim: {
      scenarioKind: 'lag',
      qps: 900,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'REST',
      readYourWrites: false,
    },
    levers: ['readYourWrites'],
    solutionHintPatch: { readYourWrites: true },
    evaluate: (p, res) => ({
      passed: Boolean(p.readYourWrites) && res.consistencyRiskPct === 0 && res.p95LatencyMs < 110 && res.errorRatePct === 0,
      progressText: `Read-Your-Writes: ${p.readYourWrites ? 'ON' : 'OFF'} · Lecturas obsoletas: ${res.consistencyRiskPct}% · p95: ${res.p95LatencyMs} ms · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'rep-1',
      shortTitle: 'No alcanza',
      tag: 'PROBLEMA',
      title: 'Una sola base de datos ya no da abasto',
      paragraphs: [
        'Hasta aquí, todo ocurrió dentro de una sola máquina: el B-Tree, el índice invertido y los filtros de Bloom hacen que esa máquina trabaje menos. ¿Qué pasa cuando, aun así, ya no alcanza? Tu plataforma de cursos creció: la gran mayoría de las peticiones son lecturas (ver cursos, perfiles, notas) y pocas son escrituras. Ya pusiste índices y una caché Redis, pero la base de datos sigue al límite de CPU en horas pico. Y si esa única máquina cae, la app entera cae con ella: es un SPOF.',
        'Hay dos problemas distintos y cada uno tiene su herramienta. Demasiadas LECTURAS: copiar el mismo dato en varias máquinas (replicación). Demasiados DATOS o ESCRITURAS para una máquina: repartir filas distintas entre varias máquinas (sharding). Confundirlos es uno de los errores más caros de este módulo.',
        'Orden recomendado para escalar datos: primero índices y consultas eficientes, luego caché, luego réplicas de lectura y, solo si nada de eso basta, sharding. Cada escalón suma complejidad que tendrás que operar para siempre.',
      ],
      why: 'Le pasa a casi toda empresa que crece. Figma contó en 2024 que su pila de bases de datos creció casi 100 veces desde 2020: empezó con un solo PostgreSQL en la instancia física más grande de AWS y, a fines de 2022, ya sumaba caché, réplicas de lectura y una docena de bases separadas por grupos de tablas, antes de partir filas (Figma, «How Figma’s databases team lived to tell the scale», 2024).',
      commonMistake:
        'Agregar réplicas o shards sin mirar antes EXPLAIN. Si la base de datos va lenta por una consulta sin índice, cada réplica repite el mismo escaneo completo: multiplicas máquinas y costo, no velocidad.',
      hudPills: [
        { label: 'CPU BD', value: 'Al límite en horas pico', tone: 'coral' },
        { label: 'Riesgo', value: '1 máquina = SPOF', tone: 'amber' },
      ],
      diagramNote: 'Todas las lecturas y escrituras chocan contra una sola base de datos',
      changedNodeIds: ['db'],
      nodes: [
        { id: 'api', label: 'API Cursos', sublabel: 'Muchas lecturas', kind: 'api', x: 170, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'db',
          label: 'BD única',
          sublabel: 'Lee y escribe todo',
          kind: 'db',
          x: 530,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: 'SPOF',
          inspector: {
            role: 'Atiende todas las lecturas y escrituras; si cae, no queda ninguna copia que responda.',
            analogy: 'Una sola caja en el supermercado a la hora punta.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'SELECT + UPDATE' },
        { id: 'e2', from: 'db', to: 'api', type: 'error', label: 'Cola de espera' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 300 },
        { edgeId: 'e2', durationMs: 850, dwellMs: 360, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'rep-2',
      shortTitle: 'Réplicas',
      tag: 'TÉCNICA',
      title: 'Líder + réplicas de lectura: una escribe, varias leen',
      paragraphs: [
        'Designas una base de datos como líder (o primaria): solo ella acepta escrituras. Las réplicas de lectura reciben una copia de cada cambio y atienden los SELECT. La API manda los INSERT y UPDATE al líder y reparte las lecturas entre las réplicas: con 3 réplicas tienes, a grandes rasgos, el triple de capacidad para leer.',
        'El líder envía a las réplicas su registro de cambios (el WAL que viste con ACID) y cada réplica lo aplica en orden. En PostgreSQL esta replicación es asíncrona por defecto: el líder confirma al cliente sin esperar a las réplicas. Su documentación indica que el retraso suele ser menor a un segundo si la réplica tiene capacidad para seguir el ritmo.',
        'Ese retraso se llama Replication Lag. Mientras dura, una réplica puede devolver un dato viejo; si dejas de escribir, todas terminan alcanzando al líder. A esa promesa («tarde o temprano todas las copias coinciden») se le llama consistencia eventual.',
      ],
      why: 'Las apps reales leen mucho más de lo que escriben, y una sola máquina tiene techo. Copiar el registro de cambios del líder es barato y, de paso, deja una copia lista para reemplazarlo si cae (failover).',
      whenNotToUse:
        'Las réplicas de lectura no ayudan si el cuello de botella son las escrituras: todas siguen pasando por un solo líder, y cada réplica además tiene que aplicarlas. Tampoco te salvan de un error humano: un DELETE sin WHERE se replica fielmente a todas las copias.',
      infoCard: {
        title: 'Asíncrona vs. síncrona (PostgreSQL)',
        rows: [
          { label: 'Asíncrona (defecto)', value: 'Rápida · réplica puede ir atrás', highlight: 'warn' },
          { label: 'Síncrona (opcional)', value: 'Espera a la réplica · más latencia', highlight: 'good' },
          { label: 'Retraso típico', value: '< 1 s si la réplica da abasto' },
        ],
      },
      hudPills: [
        { label: 'Escrituras', value: 'Solo al líder', tone: 'amber' },
        { label: 'Lecturas', value: 'Repartidas en réplicas', tone: 'olive' },
      ],
      diagramNote: 'La escritura va al líder; las réplicas reciben el cambio con un pequeño retraso',
      changedNodeIds: ['r1', 'r2'],
      simPreset: { scenarioKind: 'lag', readYourWrites: false },
      nodes: [
        { id: 'api', label: 'API', sublabel: 'Separa R / W', kind: 'api', x: 120, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'leader',
          label: 'BD Líder',
          sublabel: 'Escrituras (W)',
          kind: 'db',
          x: 375,
          y: 120,
          tone: 'amber',
          status: 'highlighted',
          badge: 'LÍDER',
          inspector: {
            role: 'Única que acepta escrituras; envía su registro de cambios (WAL) a las réplicas.',
            samplePayload: "UPDATE perfiles SET foto = 'v2.webp' WHERE id = 42",
          },
        },
        { id: 'r1', label: 'Réplica #1', sublabel: 'Lecturas (R)', kind: 'db', x: 615, y: 120, tone: 'lavender', status: 'highlighted' },
        { id: 'r2', label: 'Réplica #2', sublabel: 'Lecturas (R)', kind: 'db', x: 540, y: 315, tone: 'lavender', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'leader', type: 'request', label: 'POST (Write)' },
        { id: 'e2', from: 'leader', to: 'r1', type: 'event', label: 'WAL', dashed: true },
        { id: 'e3', from: 'leader', to: 'r2', type: 'event', dashed: true },
        { id: 'e4', from: 'api', to: 'r2', type: 'response', label: 'GET (Read)' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 680, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 680, dwellMs: 160, parallelWithPrev: true },
        { edgeId: 'e4', durationMs: 700, dwellMs: 360, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'rep-3',
      shortTitle: 'Read-Your-Writes',
      tag: 'PROBLEMA',
      title: '«Guardé mi cambio y sigo viendo el dato viejo»',
      paragraphs: [
        'Carla cambia su foto de perfil (escritura al líder) y la app recarga la página al instante (lectura en una réplica). Si la réplica va 2 segundos atrasada, Carla ve su foto vieja y cree que la app falló. La sube de nuevo, se queja… y el dato sí estaba guardado.',
        'La garantía que falta se llama Read-Your-Writes («lee tus propias escrituras»): cada usuario debe ver siempre lo que él mismo acaba de confirmar. No promete que los DEMÁS lo vean al instante; solo el autor. Por eso es barata.',
        'Dos formas comunes. (1) Durante unos segundos después de que un usuario escribe, sus lecturas van al líder. (2) Más precisa: tras la escritura, el líder devuelve la posición de su registro de cambios (en PostgreSQL, un LSN: Log Sequence Number, la posición en el WAL) y solo lees de una réplica que ya llegó a esa posición; si ninguna llegó, lees del líder.',
        'Desde PostgreSQL 19 (noviembre de 2026), la forma (2) viene de serie. Tras escribir, la app guarda el LSN del líder con pg_current_wal_lsn(). Luego, en la réplica, ejecuta WAIT FOR LSN \'0/3A2\' WITH (TIMEOUT \'100ms\'): la réplica espera hasta haber aplicado ese punto. Si se agota el tiempo, la app lee del líder. Antes había que programar a mano un bucle que consultara pg_last_wal_replay_lsn().',
      ],
      why: 'Douglas Terry y su equipo describieron en 1994 las «garantías de sesión» para datos replicados («Session Guarantees for Weakly Consistent Replicated Data», PDIS 1994), y leer tus propias escrituras es una de ellas. El problema es tan viejo como las réplicas, y su solución no exige consistencia total: solo recordar qué hizo cada usuario.',
      commonMistake:
        'Poner un sleep(2 s) antes de leer. El retraso de replicación no es constante: en un pico puede pasar de 10 s y el sleep falla; en horas tranquilas es de milisegundos y el sleep solo vuelve lenta la app.',
      hudPills: [
        { label: 'Lag de la réplica', value: '2 s (varía)', tone: 'coral' },
        { label: 'Garantía', value: 'Read-Your-Writes', tone: 'olive' },
      ],
      diagramNote: 'Tras escribir, la lectura de Carla va al líder (o a una réplica que ya alcanzó su LSN), no a la réplica atrasada',
      changedNodeIds: ['leader', 'rep'],
      simPreset: { scenarioKind: 'lag', readYourWrites: true },
      nodes: [
        { id: 'client', label: 'Carla', sublabel: 'Cambia su foto', kind: 'client', x: 105, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API', sublabel: 'Recuerda LSN 0/3A2', kind: 'api', x: 335, y: 220, tone: 'blue', status: 'highlighted' },
        { id: 'leader', label: 'BD Líder', sublabel: 'Tiene la foto v2', kind: 'db', x: 605, y: 120, tone: 'olive', status: 'highlighted', badge: 'LSN 0/3A2' },
        {
          id: 'rep',
          label: 'Réplica',
          sublabel: '2 s atrasada · foto v1',
          kind: 'db',
          x: 605,
          y: 320,
          tone: 'coral',
          status: 'dimmed',
          inspector: {
            role: 'Aún no aplicó el cambio de Carla: si la API le pregunta, devolverá la foto vieja.',
            analogy: 'Un periódico impreso esta mañana: correcto, pero sin la noticia de hace un minuto.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Guarda + recarga' },
        { id: 'e2', from: 'api', to: 'leader', type: 'request', label: 'Lee del líder' },
        { id: 'e3', from: 'api', to: 'rep', type: 'error', label: 'Evita: atrasada', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 360, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'rep-4',
      shortTitle: 'Sharding',
      tag: 'TÉCNICA',
      title: 'Sharding: repartir filas distintas entre varias máquinas',
      paragraphs: [
        'Cuando los datos o las escrituras ya no caben en una máquina, partes la tabla (Sharding): cada shard (fragmento) guarda una parte de las filas y es una base de datos independiente, con sus propias réplicas. Con 4 shards, cada uno guarda en promedio 1/4 de los usuarios y recibe 1/4 de las escrituras… si eliges bien cómo repartir.',
        'Esa decisión es la clave de partición: la columna que decide a qué shard va cada fila. Una buena clave reparte parejo y mantiene juntas las filas que se consultan juntas. En una red social, user_id suele ser buena: todas las publicaciones de un usuario quedan en el mismo shard.',
        'Una mala clave crea un shard caliente: uno que recibe mucho más tráfico que los demás. Por país, arde el shard del país más grande. Por fecha, todas las escrituras de hoy caen en el mismo shard. Y aunque la clave sea buena, una sola clave viral (la cuenta de una celebridad) puede concentrar el tráfico en un único shard.',
      ],
      why: 'Notion lo hizo en 2021, cuando su único PostgreSQL ya no daba más: picos de CPU que despertaban a los ingenieros de guardia y un proceso de limpieza (VACUUM) que se atascaba sin liberar espacio. Repartió los datos en 480 shards lógicos sobre 32 bases físicas, con el ID del espacio de trabajo como clave de partición, porque cada bloque pertenece a uno solo (Notion, «Herding elephants», 2021).',
      whenNotToUse:
        'Es el último escalón. Las consultas que cruzan shards (JOINs, totales, «ordena a todos los usuarios») se vuelven lentas o imposibles; un cambio que toca dos shards ya no es una transacción ACID simple; y cambiar la clave después obliga a mover todos los datos. Si una máquina más grande o réplicas de lectura alcanzan, quédate ahí.',
      commonMistake:
        'Elegir la clave pensando solo en repartir parejo y olvidar cómo consultas. Si repartes los pedidos por id_pedido pero siempre preguntas «los pedidos de este cliente», cada consulta tendrá que ir a TODOS los shards.',
      hudPills: [
        { label: 'Clave', value: 'user_id', tone: 'blue' },
        { label: 'Shard 3', value: '70 % del tráfico', tone: 'coral' },
      ],
      diagramNote: 'El router calcula el shard con la clave de partición; una cuenta viral sobrecarga uno solo',
      changedNodeIds: ['s3'],
      simPreset: { scenarioKind: 'hotshard', cacheEnabled: false },
      nodes: [
        { id: 'router', label: 'Router de shards', sublabel: 'shard(user_id)', kind: 'lb', x: 155, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 's1', label: 'Shard 1', sublabel: '15 % tráfico', kind: 'db', x: 540, y: 110, tone: 'lavender', status: 'normal' },
        { id: 's2', label: 'Shard 2', sublabel: '15 % tráfico', kind: 'db', x: 650, y: 220, tone: 'lavender', status: 'normal' },
        {
          id: 's3',
          label: 'Shard 3',
          sublabel: 'Cuenta viral',
          kind: 'db',
          x: 540,
          y: 330,
          tone: 'coral',
          status: 'hot',
          badge: 'CALIENTE',
          inspector: {
            role: 'Le tocó la cuenta más popular: recibe la mayor parte del tráfico aunque guarde pocas filas.',
            analogy: 'La caja del supermercado donde está el único producto en oferta.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'router', to: 's1', type: 'request', label: 'user 7' },
        { id: 'e2', from: 'router', to: 's2', type: 'request' },
        { id: 'e3', from: 'router', to: 's3', type: 'error', label: 'Ráfaga viral' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 200, burst: 'ok', parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 760, dwellMs: 360, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'rep-5',
      shortTitle: 'Consistent Hashing',
      tag: 'TÉCNICA',
      title: 'Consistent Hashing y nodos virtuales: agregar un shard sin mover todo',
      paragraphs: [
        'La forma ingenua de asignar shard es hash(clave) % N. Funciona hasta que cambias N. Hagamos la cuenta al pasar de 4 a 5 shards: una clave se queda donde estaba solo si hash % 4 = hash % 5. Revisa los números del 0 al 19 (el patrón se repite cada 20): solo pasa con 0, 1, 2 y 3. Son 4 de 20, así que el 80 % de las claves cambia de shard de golpe.',
        'El Consistent Hashing (Karger y otros, STOC 1997) pone claves y servidores sobre un anillo de valores hash. Cada clave pertenece al primer servidor que encuentra avanzando en sentido horario. Si agregas un servidor, solo le quita claves a su vecino: en promedio se mueve ~1/N de las claves. Con 5 servidores, ~20 % en vez del 80 %.',
        'Con pocos puntos en el anillo, el reparto sale disparejo. Por eso cada servidor ocupa muchos puntos: los nodos virtuales. Amazon lo describió en Dynamo (SOSP 2007): la carga queda más pareja, si un servidor cae su carga se reparte entre muchos (no solo en el vecino) y un servidor más potente puede recibir más puntos.',
      ],
      why: 'Karger, Leighton, Lewin y otros lo inventaron en el MIT para aliviar los «puntos calientes» de la web: un sitio popular recibe tantas peticiones que queda inutilizable. Repartir el contenido entre cachés con un hash común fallaba porque las máquinas caen y vuelven, y cada cliente ve una lista distinta de cachés activas (STOC 1997). Leighton y Lewin fundaron Akamai en 1998 sobre esas ideas.',
      commonMistake:
        'Creer que los nodos virtuales dividen una clave viral. Una misma clave siempre cae en el mismo punto del anillo, o sea, en un solo servidor. Para una clave caliente necesitas caché delante (un Count-Min Sketch te ayuda a detectarla a tiempo) o partirla a propósito (likes:42:0 … likes:42:9, y sumar al leer).',
      infoCard: {
        title: 'Claves movidas al pasar de 4 a 5 shards',
        rows: [
          { label: 'hash % N', value: '80 % (16 de cada 20)', highlight: 'bad' },
          { label: 'Anillo (consistent hashing)', value: '~20 % (~1/N)', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'Al sumar 1 nodo', value: '~1/N de claves se mueve', tone: 'olive' },
        { label: 'Límite', value: 'No divide 1 clave viral', tone: 'amber' },
      ],
      diagramNote: 'El router calcula hash(user:42), lo ubica en el anillo y avanza en sentido horario hasta el primer nodo virtual: S2',
      changedNodeIds: ['ring'],
      nodes: [
        { id: 'api', label: 'Router', sublabel: 'Calcula hash(key)', kind: 'lb', x: 120, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'ring',
          label: 'Anillo + nodos virtuales',
          sublabel: 'S1 · S2 · S3 repartidos',
          kind: 'ring',
          x: 385,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: '~1/N mov.',
          inspector: {
            role: 'Cada servidor aparece en muchos puntos del anillo; la clave va al primer punto en sentido horario.',
            analogy: 'Un reloj con turnos repartidos: cada hora cae en el turno siguiente más cercano.',
            samplePayload: 'hash("user:42") → 0x7A… → siguiente punto: S2#5',
          },
        },
        { id: 's2', label: 'Shard S2', sublabel: 'Recibe su arco', kind: 'db', x: 645, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'ring', type: 'request', label: 'hash(user:42)' },
        { id: 'e2', from: 'ring', to: 's2', type: 'response', label: 'Siguiente nodo' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 680, dwellMs: 180 },
        { edgeId: 'e2', durationMs: 680, dwellMs: 360, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'rep-6',
      shortTitle: 'CAP y PACELC',
      tag: 'CLAVE',
      title: 'Teorema CAP sin mitos (y PACELC para el día a día)',
      paragraphs: [
        'Con copias en varias máquinas, la red entre ellas puede cortarse: eso es una partición. El teorema CAP (conjetura de Eric Brewer en 2000, demostrada por Gilbert y Lynch en 2002) dice que, DURANTE una partición, debes elegir: respondes aunque el dato pueda estar viejo (disponibilidad) o te niegas a responder hasta estar seguro (consistencia).',
        'La «C» de CAP es Linearizability (linealizabilidad): el sistema se comporta como si hubiera una sola copia y toda lectura ve la última escritura confirmada. No es la «C» de ACID. Y el lema «elige 2 de 3» es engañoso, como reconoció el propio Brewer en 2012: sin partición no hay que renunciar a nada, y la elección puede hacerse operación por operación.',
        'En pagos o asientos prefieres rechazar un rato (CP) antes que vender dos veces; en likes o vistas prefieres responder siempre y converger después (AP, consistencia eventual). Daniel Abadi (IEEE Computer, 2012) propuso PACELC: si hay Partición, eliges entre A y C; si no (Else), eliges entre Latencia y Consistencia.',
        'Esa segunda elección la vives todos los días: leer de una réplica asíncrona es rápido pero puede estar atrasado; leer del líder o esperar a réplicas síncronas es consistente, pero más lento. Y si la red se corta entre el líder y sus réplicas, ¿quién manda? Eso lo resuelve la siguiente lección.',
      ],
      why: 'Abadi escribió en 2012 que CAP se había vuelto «cada vez más malinterpretado»: muchos equipos creían que limitaba al sistema siempre, cuando solo describe lo que pasa ante cierto tipo de falla. PACELC nombra el costo que sí pagas en funcionamiento normal: la latencia.',
      whenNotToUse:
        'No uses CAP para clasificar una base de datos entera como si fuera una etiqueta fija: casi todas se configuran operación por operación, y CAP solo habla de lo que pasa durante una partición. Para el día a día, la pregunta útil es la de PACELC: ¿cuánta latencia pago por leer el dato más nuevo?',
      callout: {
        kind: 'idea',
        title: 'Lo que viene',
        text: 'Si cada lado de una red cortada elige su propio líder, hay dos historias distintas de los mismos datos. Cómo un grupo de nodos acuerda de forma segura quién manda es el tema de la siguiente lección.',
      },
      recapTable: {
        headers: ['Situación', 'Eliges', 'Ejemplo'],
        rows: [
          ['Partición (P)', 'C: rechazar antes que mentir', 'Pagos, reservas de asientos'],
          ['Partición (P)', 'A: responder y converger después', 'Likes, vistas, carrito'],
          ['Sin partición (E)', 'L: réplica cercana, puede ir atrás', 'Feed, catálogo'],
          ['Sin partición (E)', 'C: leer del líder, más lento', 'Saldo justo después de pagar'],
        ],
      },
      hudPills: [
        { label: 'CAP', value: 'Solo durante la partición', tone: 'lavender' },
        { label: 'PACELC', value: 'Latencia vs. consistencia', tone: 'olive' },
      ],
      diagramNote: 'Se corta el enlace entre regiones: cada lado decide si sigue respondiendo (AP) o si rechaza hasta reconectar (CP)',
      changedNodeIds: ['n2'],
      nodes: [
        { id: 'n1', label: 'Región América', sublabel: 'Copia A', kind: 'db', x: 165, y: 220, tone: 'olive', status: 'highlighted' },
        {
          id: 'n2',
          label: 'Región Europa',
          sublabel: 'Copia B · aislada',
          kind: 'db',
          x: 545,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: 'PARTICIÓN',
          inspector: {
            role: 'No recibe cambios de la otra región: o responde con lo que tiene, o se niega hasta reconectar.',
            analogy: 'Dos sucursales que pierden el teléfono: ¿siguen vendiendo con el inventario de ayer o cierran la caja?',
          },
        },
      ],
      edges: [{ id: 'e1', from: 'n1', to: 'n2', type: 'error', label: 'Red cortada (P)', dashed: true }],
      sequence: [{ edgeId: 'e1', durationMs: 850, dwellMs: 420, burst: 'fail' }],
    },
    // ---------------------------------------------------------------------
    {
      id: 'rep-7',
      shortTitle: 'Modelos de consistencia',
      tag: 'CLAVE',
      title: 'Modelos de consistencia: de «una sola copia» a «tarde o temprano»',
      paragraphs: [
        'Un modelo de consistencia es el contrato entre la base de datos y tu código: qué valores puede devolver una lectura cuando hay varias copias. Ya viste los dos extremos (linealizabilidad y consistencia eventual) y una garantía intermedia (Read-Your-Writes). Ordenados de más fuerte a más débil, cada escalón promete menos, pero cuesta menos latencia y aguanta mejor una red cortada.',
        'Linealizable: el sistema se comporta como una sola copia y respeta el orden real: si una escritura terminó antes de que empezara tu lectura, la ves. Costo: cada operación se coordina con el líder o con la mayoría de las copias, y durante una partición algunos nodos no pueden responder. Ejemplo: vender el último asiento de un vuelo o reservar un nombre de usuario único.',
        'Consistencia causal: si una operación pudo influir en otra (la respuesta depende de la pregunta), todos las ven en ese orden; las operaciones independientes pueden verse en órdenes distintos. Costo: cada escritura arrastra datos sobre sus dependencias, y en una partición el cliente solo avanza si sigue hablando con el mismo servidor. Ejemplo: en un foro, nadie ve una respuesta antes que la pregunta.',
        'Garantías de sesión: promesas por usuario, no para todo el sistema. Una es Read-Your-Writes, que ya aplicaste; otra son las lecturas monótonas: al recargar, nunca ves datos más viejos que los que ya viste. Costo bajo: recordar el LSN de cada usuario o mandar siempre sus lecturas a la misma réplica. Ejemplo: tu perfil y tu feed no «retroceden» aunque dos recargas caigan en réplicas con distinto atraso.',
        'Consistencia eventual: solo promete que, si dejan de llegar escrituras, las copias terminan coincidiendo; mientras tanto, una lectura puede devolver un valor viejo, incluso más viejo que el de la lectura anterior. Es la más barata: cualquier réplica responde sin esperar a nadie, también durante una partición. Ejemplo: el contador de likes o de vistas de un video.',
      ],
      why: 'Jepsen («Consistency Models», jepsen.io) ordena decenas de modelos en un mapa y muestra el precio de cada uno: un modelo linealizable no puede responder en todos los nodos durante una partición; uno causal o Read-Your-Writes, solo si el cliente no cambia de servidor; las lecturas monótonas, siempre. Kleppmann y Riccomini (DDIA 2.ª ed., 2026, caps. 6 y 10) recorren la misma escalera; las garantías de sesión vienen de Terry et al. (1994).',
      commonMistake:
        'Pedir «consistencia fuerte» para todo, por las dudas. Cada lectura linealizable paga un viaje al líder o a la mayoría de las copias; si el contador de likes la usa, pagas latencia sin que ningún usuario note la diferencia. Elige operación por operación: el pago, linealizable; el feed, garantías de sesión; los likes, eventual.',
      recapTable: {
        headers: ['Modelo (de fuerte a débil)', 'Promete', 'Cuesta', 'Ejemplo'],
        rows: [
          ['Linealizable', 'Una sola copia, orden real', 'Coordinar cada operación; sin respuesta en parte de una partición', 'Último asiento, usuario único'],
          ['Causal', 'Causa antes que efecto, para todos', 'Metadatos de dependencias; cliente fijo a un servidor', 'Pregunta antes que respuesta'],
          ['De sesión (Read-Your-Writes, lecturas monótonas)', 'Tu sesión no ve el pasado', 'Recordar el LSN o fijar réplica por usuario', 'Tu perfil, tu feed'],
          ['Eventual', 'Las copias coinciden algún día', 'Lecturas viejas o que retroceden', 'Likes, vistas'],
        ],
      },
      hudPills: [
        { label: 'Más fuerte', value: 'Linealizable (más latencia)', tone: 'amber' },
        { label: 'Más barato', value: 'Eventual (puede ir atrás)', tone: 'olive' },
      ],
      diagramNote: 'Una misma app usa cuatro modelos: el asiento espera al líder; el like lo responde cualquier réplica',
      changedNodeIds: ['lin', 'causal', 'session', 'eventual'],
      nodes: [
        { id: 'app', label: 'App', sublabel: 'Elige por operación', kind: 'api', x: 130, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'lin',
          label: 'Linealizable',
          sublabel: 'Último asiento',
          kind: 'db',
          x: 430,
          y: 100,
          tone: 'amber',
          status: 'highlighted',
          badge: 'MÁS FUERTE',
          inspector: {
            role: 'Se comporta como una sola copia: toda lectura ve la última escritura terminada, a costa de coordinar con el líder.',
            analogy: 'Una sola libreta de reservas que todos consultan antes de vender.',
          },
        },
        { id: 'causal', label: 'Causal', sublabel: 'Pregunta → respuesta', kind: 'db', x: 650, y: 145, tone: 'blue', status: 'normal' },
        {
          id: 'session',
          label: 'De sesión',
          sublabel: 'Tu perfil no retrocede',
          kind: 'db',
          x: 650,
          y: 315,
          tone: 'lavender',
          status: 'normal',
          inspector: {
            role: 'Solo protege lo que ve cada usuario: sus propias escrituras y que sus lecturas no vayan hacia atrás.',
            samplePayload: 'GET /perfil (min_lsn = 0/3A2, réplica fija = #2)',
          },
        },
        {
          id: 'eventual',
          label: 'Eventual',
          sublabel: 'Contador de likes',
          kind: 'db',
          x: 430,
          y: 340,
          tone: 'olive',
          status: 'normal',
          badge: 'MÁS BARATO',
          inspector: {
            role: 'Cualquier réplica responde al instante; el número puede ir unos segundos atrás.',
            analogy: 'El marcador de un estadio que se actualiza con un poco de retraso.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'app', to: 'lin', type: 'request', label: 'Reserva: espera al líder' },
        { id: 'e2', from: 'app', to: 'causal', type: 'request', label: 'Respuesta tras pregunta' },
        { id: 'e3', from: 'app', to: 'session', type: 'request', label: 'Mi perfil' },
        { id: 'e4', from: 'app', to: 'eventual', type: 'request', label: 'Like' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 900, dwellMs: 260, burst: 'ok' },
        { edgeId: 'e2', durationMs: 750, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 180, burst: 'ok' },
        { edgeId: 'e4', durationMs: 500, dwellMs: 320, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'rep-8',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: copiar para leer, repartir para crecer, elegir qué garantizar',
      paragraphs: [
        'Las réplicas multiplican lecturas pero introducen Replication Lag: protege al autor con Read-Your-Writes. El sharding reparte datos y escrituras, y todo depende de la clave de partición. El consistent hashing con nodos virtuales mueve pocas claves al crecer, pero no divide una clave viral. CAP habla de particiones; PACELC, del precio diario en latencia.',
        'Y elige el modelo de consistencia operación por operación: linealizable cuando mentir cuesta dinero, garantías de sesión para que cada usuario vea un mundo coherente, eventual cuando un dato unos segundos atrasado no le importa a nadie.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes copiar los datos de la plataforma para leer más y repartirlos para escribir más, eligiendo qué garantiza cada operación. Lo que falta: si el líder cae o la red se corta, alguien tiene que decidir quién manda. Si cada lado elige el suyo, tendrás dos versiones distintas de las mismas matrículas. La siguiente lección muestra cómo varias máquinas se ponen de acuerdo sin equivocarse.',
      },
      recapTable: {
        headers: ['Pieza', 'Qué resuelve', 'Límite o costo', 'Fuente'],
        rows: [
          ['Réplicas de lectura (asíncronas)', 'Más capacidad de lectura y una copia para failover', 'Replication Lag; no escala escrituras', 'PostgreSQL 19 docs, «Log-Shipping Standby Servers»; Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 6'],
          ['Read-Your-Writes', 'El autor ve su propio cambio', 'Más lecturas al líder o esperas cortas en la réplica', 'Terry et al., PDIS (1994); PostgreSQL 19 docs, «WAIT FOR»; Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 6'],
          ['Sharding + clave de partición', 'Reparte datos y escrituras', 'Consultas entre shards; shards calientes', 'Kleppmann, DDIA cap. 6 (2017); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 7'],
          ['Consistent hashing + nodos virtuales', 'Mueve ~1/N de las claves al crecer', 'No divide una clave viral', 'Karger et al., STOC (1997); Dynamo, SOSP (2007)'],
          ['CAP', 'Elegir C o A durante una partición', '«2 de 3» es engañoso', 'Gilbert y Lynch (2002); Brewer, IEEE Computer (2012)'],
          ['PACELC', 'Nombra el costo sin partición: latencia vs. consistencia', 'Es un marco para razonar, no una garantía', 'Abadi, IEEE Computer (2012)'],
          ['Modelos de consistencia', 'Elegir cuánto promete cada lectura: linealizable, causal, de sesión o eventual', 'Más fuerte = más latencia y menos disponibilidad en una partición', 'Jepsen, «Consistency Models»; Terry et al., PDIS (1994); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), caps. 6 y 10'],
        ],
      },
      hudPills: [{ label: 'Orden', value: 'Índice → caché → réplicas → shards', tone: 'olive' }],
      nodes: [
        { id: 'api', label: 'API', sublabel: 'Lee y escribe', kind: 'api', x: 160, y: 220, tone: 'blue', status: 'normal' },
        { id: 'leader', label: 'Líder', sublabel: 'Escrituras', kind: 'db', x: 480, y: 130, tone: 'amber', status: 'highlighted' },
        { id: 'rep', label: 'Réplicas', sublabel: 'Lecturas', kind: 'db', x: 480, y: 310, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'leader', type: 'request', label: 'Write' },
        { id: 'e2', from: 'api', to: 'rep', type: 'response', label: 'Read' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 220, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 220, burst: 'ok', parallelWithPrev: true },
      ],
    },
  ],
  references: [
    { title: 'Log-Shipping Standby Servers (PostgreSQL 19, §26.2)', publisher: 'PostgreSQL Global Development Group', year: 2026, url: 'https://www.postgresql.org/docs/19/warm-standby.html', confidence: 'alta', note: 'Replicación por streaming asíncrona por defecto, con retraso «typically under one second».' },
    { title: 'WAIT FOR (PostgreSQL 19)', publisher: 'PostgreSQL Global Development Group', year: 2026, url: 'https://www.postgresql.org/docs/19/sql-wait.html', confidence: 'alta', note: 'WAIT FOR LSN: la réplica espera a haber aplicado una posición del WAL.' },
    { title: 'Session Guarantees for Weakly Consistent Replicated Data', publisher: 'IEEE PDIS (D. Terry et al.)', year: 1994, url: 'https://computer.org/csdl/proceedings-article/pdis/1994/00331722/12OmNzYeAMe', confidence: 'alta', note: 'Origen de la garantía «leer tus propias escrituras».' },
    { title: 'Dynamo: Amazon\'s Highly Available Key-value Store', publisher: 'ACM SOSP (G. DeCandia et al.)', year: 2007, url: 'https://doi.org/10.1145/1294261.1294281', confidence: 'alta', note: 'Consistent hashing con nodos virtuales en producción.' },
    { title: 'Brewer\'s Conjecture and the Feasibility of Consistent, Available, Partition-Tolerant Web Services', publisher: 'ACM SIGACT News (S. Gilbert y N. Lynch)', year: 2002, url: 'https://www.comp.nus.edu.sg/~gilbert/pubs/BrewersConjecture-SigAct.pdf', confidence: 'alta', note: 'Demostración formal del teorema CAP.' },
    { title: 'Consistency Tradeoffs in Modern Distributed Database System Design', publisher: 'IEEE Computer (D. Abadi)', year: 2012, url: 'https://cs.umd.edu/~abadi/papers/abadi-pacelc.pdf', confidence: 'alta', note: 'PACELC: sin partición también eliges entre latencia y consistencia.' },
    { title: 'Consistency Models', publisher: 'Jepsen (K. Kingsbury)', year: 2026, url: 'https://jepsen.io/consistency/models', confidence: 'media', note: 'Mapa de modelos (linealizable, causal, Read-Your-Writes, lecturas monótonas) y su disponibilidad durante una partición.' },
  ],
}

export default lesson
