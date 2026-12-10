import type { Lesson } from '../types'

/**
 * Módulo 04 · Almacenamiento: lección NUEVA (corta): NewSQL y SQL distribuido.
 * Se ubica justo después de `consenso-quorum-lider` y cierra el módulo 04.
 * Enseña los relojes lógicos (Lamport, vectoriales) y HLC/TrueTime (pasos nsq-relojes y nsq-truetime), movidos desde
 * `consenso-quorum-lider` porque aquí es donde se usan para ordenar transacciones.
 * Fuentes: ver `references` (visibles para el alumno). Datos verificados en diciembre de 2026.
 */
const lesson: Lesson = {
  id: 'newsql-sql-distribuido',
  moduleId: '04-almacenamiento',
  levelId: 2,
  orderInModule: 27,
  template: 'v2',
  title: 'NewSQL y SQL distribuido (Spanner, CockroachDB, Aurora DSQL)',
  summary:
    'Tu PostgreSQL ya no aguanta las escrituras y el sharding manual rompe las transacciones. Qué prometen las bases NewSQL (SQL y ACID sobre muchos nodos), cómo lo logran con rangos replicados que tienen su propio grupo de Raft o Paxos, transacciones distribuidas y un orden que no se fía de la hora de cada máquina (relojes de Lamport y vectoriales, HLC y TrueTime), y qué cuestan: latencia de consenso, claves calientes, reintentos 40001 y la pregunta de si de verdad lo necesitas.',
  durationMin: 17,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: ['sql-vs-nosql-indices', 'replicacion-sharding-cap', 'consenso-quorum-lider'],
  introducesTerms: [
    'Transacción distribuida',
    'NewSQL',
    'Rango replicado',
    'Reloj de Lamport',
    'Reloj vectorial',
    'TrueTime',
    'Commit-wait',
    'HLC',
  ],
  relatedChallengeIds: ['audit-newsql-reintento-40001'],
  youWillLearn: [
    'Por qué las réplicas no escalan las escrituras y qué se pierde con el sharding manual',
    'Qué es NewSQL (SQL distribuido) y quiénes son Spanner, CockroachDB, YugabyteDB, TiDB y Aurora DSQL',
    'Cómo los rangos replicados reparten los datos en muchos grupos pequeños de Raft o Paxos',
    'Por qué no puedes ordenar eventos con la hora de cada máquina y cómo lo resuelven los relojes de Lamport y vectoriales',
    'Cómo HLC (CockroachDB) y TrueTime con commit-wait (Spanner) dan marcas que respetan la causa y se parecen a la hora real',
    'Cómo una transacción que cruza rangos sigue siendo atómica y cómo HLC, TrueTime o un reloj central la ordenan',
    'Por qué el error 40001 es normal y la aplicación debe repetir la transacción completa',
    'Los límites: latencia de consenso entre regiones, claves primarias crecientes que crean un rango caliente y costo',
  ],
  defaultSim: {
    scenarioKind: 'hotshard',
    qps: 900,
    replicas: 3,
    cacheEnabled: false,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'REST',
    multiAz: true,
    readYourWrites: true,
  },
  mission: {
    title: 'Mini-misión: Cae un nodo y los rangos siguen confirmando',
    goalText:
      'Un nodo de la base SQL distribuida cae en pleno pico de 600 QPS (mantén la caída y no bajes el tráfico). Logra que cada rango conserve mayoría: al menos 3 copias repartidas en zonas distintas, y 0% de errores.',
    hint: 'Con 2 copias por rango, perder 1 deja 1 de 2: no hay mayoría y el rango deja de confirmar. Sube a 3 nodos y repártelos en zonas aisladas (Multi-AZ) para que una caída nunca se lleve dos copias del mismo rango.',
    initialSim: {
      scenarioKind: 'general',
      qps: 600,
      replicas: 2,
      cacheEnabled: false,
      cacheTtlSec: 60,
      nodeFailure: true,
      protocol: 'REST',
      multiAz: false,
    },
    levers: ['multiAz'],
    solutionHintPatch: { replicas: 3, multiAz: true },
    evaluate: (p, res) => {
      const majority = res.healthyReplicas > p.replicas / 2
      return {
        passed: p.qps >= 600 && p.nodeFailure && p.replicas >= 3 && majority && Boolean(p.multiAz) && res.errorRatePct === 0,
        progressText: `Caída: ${p.nodeFailure ? 'activa' : 'apagada (debe seguir activa)'} · Copias por rango: ${p.replicas} (mínimo 3) · Sanas: ${res.healthyReplicas}/${p.replicas} (${majority ? 'mayoría ✓' : 'sin mayoría ✗'}) · Multi-AZ: ${p.multiAz ? 'ON' : 'OFF'} · Errores: ${res.errorRatePct}%`,
      }
    },
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'nsq-1',
      shortTitle: 'Techo de escrituras',
      tag: 'PROBLEMA',
      title: 'Tu base de datos SQL ya no aguanta las escrituras',
      paragraphs: [
        'Ya sabes cómo varias máquinas acuerdan quién manda. Ahora el problema es otro: tu plataforma de cursos crece cada semestre y, en plena temporada de matrículas y pagos, el PostgreSQL principal llega a su límite. Las réplicas que viste en la lección de replicación reparten las lecturas, pero todas las escrituras siguen pasando por un solo líder: una máquina con su CPU, su disco y su WAL. Puedes comprar una máquina más grande, pero tiene techo y cada salto cuesta más.',
        'El paso de libro es el sharding manual: partir los datos por clave de partición en varias bases independientes. Las escrituras escalan, pero pierdes lo que hacía cómodo a SQL. Una transferencia entre dos cuentas que viven en shards distintos ya no cabe en una transacción ACID de una sola base: se vuelve una transacción distribuida que tu código debe coordinar. Los JOIN entre shards también pasan a ser tu problema.',
        'Y el reparto no se queda quieto: cuando un shard se llena o se calienta, mover datos a otro es una migración delicada que se planifica durante meses. Lo que quieres es otra cosa: el SQL y las transacciones ACID de siempre, pero con escrituras que crezcan agregando máquinas y que sobrevivan a la caída de una sin intervención humana.',
      ],
      why: 'Google lo vivió con F1, el sistema de su negocio de publicidad: corría sobre MySQL partido a mano y, según el artículo de Spanner, el último reparto «tomó más de dos años de esfuerzo intenso» y coordinación entre decenas de equipos. Migrar a Spanner fue la salida (Corbett et al., OSDI 2012).',
      hudPills: [
        { label: 'Escrituras', value: '1 líder (techo)', tone: 'coral' },
        { label: 'Sharding manual', value: 'ACID solo dentro de un shard', tone: 'amber' },
      ],
      diagramNote: 'Las réplicas absorben lecturas, pero cada escritura sigue cayendo en el mismo líder saturado',
      changedNodeIds: ['leader'],
      simPreset: { scenarioKind: 'hotshard', replicas: 3, cacheEnabled: false },
      nodes: [
        { id: 'app', label: 'App de pagos', sublabel: 'Escrituras en aumento', kind: 'api', x: 130, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'leader',
          label: 'PostgreSQL líder',
          sublabel: 'Único punto de escritura',
          kind: 'db',
          x: 410,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: 'CPU 95 %',
          inspector: {
            role: 'Recibe todas las escrituras y las registra en su WAL; las réplicas solo copian lo que él decide.',
            analogy: 'Una sola caja registradora en un supermercado lleno: abrir más pasillos no acelera el cobro.',
            samplePayload: 'UPDATE cuentas SET saldo = saldo - 100 WHERE id = 42',
          },
        },
        { id: 'r1', label: 'Réplica 1', sublabel: 'Solo lecturas', kind: 'db', x: 670, y: 120, tone: 'lavender', status: 'dimmed' },
        { id: 'r2', label: 'Réplica 2', sublabel: 'Solo lecturas', kind: 'db', x: 670, y: 320, tone: 'lavender', status: 'dimmed' },
      ],
      edges: [
        { id: 'e1', from: 'app', to: 'leader', type: 'request', label: 'Todas las escrituras', packetCount: 3 },
        { id: 'e2', from: 'leader', to: 'r1', type: 'event', label: 'Replica WAL' },
        { id: 'e3', from: 'leader', to: 'r2', type: 'event', label: 'Replica WAL' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 240, burst: 'fail' },
        { edgeId: 'e2', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 620, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'nsq-2',
      shortTitle: 'Qué es NewSQL',
      tag: 'SOLUCIÓN',
      title: 'NewSQL: el SQL de siempre sobre muchas máquinas',
      paragraphs: [
        'NewSQL es el nombre que el analista Matthew Aslett usó por primera vez en 2011 para una familia de bases de datos que buscan lo mejor de dos mundos: el modelo relacional, SQL y transacciones ACID, con la escala horizontal de las NoSQL. Hoy se habla más de SQL distribuido: una sola base lógica que, por dentro, reparte y replica los datos entre muchos nodos.',
        'Para tu aplicación se ve como una base más: te conectas con un driver de PostgreSQL o de MySQL, creas tablas y haces BEGIN y COMMIT. La diferencia está debajo: la propia base decide cómo partir los datos, mueve trozos entre máquinas cuando crecen y elige un nuevo líder si un nodo cae, sin que cambies tu código.',
        'El pionero fue Spanner (Google, 2012), hoy un servicio de Google Cloud. Le siguieron proyectos que llevaron sus ideas a relojes comunes: CockroachDB y YugabyteDB, compatibles con PostgreSQL, y TiDB, compatible con MySQL. En re:Invent, en diciembre de 2024, AWS presentó Aurora DSQL en vista previa, compatible con PostgreSQL y capaz de aceptar escrituras en varias regiones a la vez; está disponible de forma general desde mayo de 2025.',
      ],
      why: 'Pavlo y Aslett (SIGMOD Record, 2016) definen NewSQL como sistemas relacionales modernos que buscan el mismo rendimiento escalable de las NoSQL para cargas transaccionales sin renunciar a SQL ni a las transacciones ACID. Aclaran que los almacenes de datos para análisis no entran en la categoría.',
      infoCard: {
        title: 'Quién es quién en SQL distribuido',
        rows: [
          { label: 'Spanner', value: 'Google · Paxos + TrueTime · 2012', highlight: 'good' },
          { label: 'CockroachDB', value: 'Compatible con PostgreSQL · Raft + HLC', highlight: 'good' },
          { label: 'YugabyteDB', value: 'Compatible con PostgreSQL · Raft + HLC', highlight: 'good' },
          { label: 'TiDB', value: 'Compatible con MySQL · Raft + reloj central', highlight: 'good' },
          { label: 'Aurora DSQL', value: 'AWS · vista previa 2024, disponible desde mayo de 2025', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Hacia la app', value: 'SQL + ACID', tone: 'olive' },
        { label: 'Por dentro', value: 'Muchos nodos', tone: 'blue' },
      ],
      diagramNote: 'La app habla SQL con cualquier nodo; la base reparte y replica los datos por su cuenta',
      changedNodeIds: ['sql'],
      nodes: [
        { id: 'app', label: 'App de pagos', sublabel: 'Driver de PostgreSQL', kind: 'api', x: 130, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'sql',
          label: 'Capa SQL',
          sublabel: 'Cualquier nodo la atiende',
          kind: 'service',
          x: 400,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'UNA SOLA BASE',
          inspector: {
            role: 'Recibe el SQL, planifica la consulta y la reparte entre los nodos que tienen los datos.',
            analogy: 'La recepción de un hotel grande: le hablas a una sola persona y ella sabe en qué piso está cada cosa.',
            samplePayload: 'BEGIN; UPDATE cuentas ...; UPDATE cuentas ...; COMMIT;',
          },
        },
        { id: 'n1', label: 'Nodo 1', sublabel: 'Parte de los datos', kind: 'db', x: 670, y: 110, tone: 'lavender', status: 'normal' },
        { id: 'n2', label: 'Nodo 2', sublabel: 'Parte de los datos', kind: 'db', x: 670, y: 220, tone: 'lavender', status: 'normal' },
        { id: 'n3', label: 'Nodo 3', sublabel: 'Parte de los datos', kind: 'db', x: 670, y: 330, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'app', to: 'sql', type: 'request', label: 'SQL normal' },
        { id: 'e2', from: 'sql', to: 'n1', type: 'request', label: 'Su parte' },
        { id: 'e3', from: 'sql', to: 'n2', type: 'request', label: 'Su parte' },
        { id: 'e4', from: 'sql', to: 'n3', type: 'request', label: 'Su parte' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 120 },
        { edgeId: 'e3', durationMs: 600, dwellMs: 120, parallelWithPrev: true },
        { edgeId: 'e4', durationMs: 600, dwellMs: 300, burst: 'ok', parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'nsq-3',
      shortTitle: 'Rangos replicados',
      tag: 'TÉCNICA',
      title: 'Rangos replicados: cada trozo con su propio grupo de Raft',
      paragraphs: [
        'Por dentro, CockroachDB ordena todas las filas por su clave primaria en un gran mapa clave-valor y lo corta en trozos contiguos: el rango 1 va de la cuenta 0001 a la 3999, el rango 2 de la 4000 a la 7999, y así. Spanner hace lo mismo con sus tablets y TiDB con lo que llama Regions. Cuando un rango crece demasiado, la base lo parte en dos sin que intervengas.',
        'Cada uno es un rango replicado: por defecto tiene 3 copias en nodos distintos, y esas copias forman su PROPIO grupo de Raft (Spanner usa Paxos). Un clúster con miles de rangos tiene miles de grupos de consenso pequeños, cada uno con su líder, en vez de un solo líder para toda la base. Por eso las escrituras de rangos distintos avanzan en paralelo en máquinas distintas.',
        'Una réplica de cada rango tiene el lease del rango (CockroachDB la llama leaseholder) y coordina sus lecturas y escrituras. Si su nodo cae, las otras dos copias siguen siendo mayoría, eligen nuevo líder y el rango sigue sirviendo. Un balanceador interno mueve rangos y leases entre nodos para repartir la carga.',
      ],
      why: 'Partir los datos en muchos grupos de consenso pequeños es la idea central de Spanner: cada tablet se replica con su propio grupo de Paxos (Corbett et al., OSDI 2012). La documentación de arquitectura de CockroachDB describe lo mismo con Raft: 3 réplicas de cada rango por defecto y una mayoría que acepta cada escritura.',
      hudPills: [
        { label: 'Grupos de consenso', value: 'Uno por rango', tone: 'blue' },
        { label: 'Copias', value: '3 por rango', tone: 'olive' },
      ],
      diagramNote: 'Dos escrituras a rangos distintos avanzan en paralelo: cada rango confirma con la mayoría de su propio grupo',
      changedNodeIds: ['r1', 'r2'],
      simPreset: { scenarioKind: 'lag', replicas: 3, nodeFailure: true, multiAz: true },
      nodes: [
        { id: 'sql', label: 'Capa SQL', sublabel: 'Sabe qué rango tiene cada clave', kind: 'service', x: 130, y: 220, tone: 'olive', status: 'normal' },
        {
          id: 'r1',
          label: 'Rango 1',
          sublabel: 'Cuentas 0001-3999 · líder en nodo 1',
          kind: 'db',
          x: 420,
          y: 110,
          tone: 'blue',
          status: 'highlighted',
          badge: 'RAFT PROPIO',
          inspector: {
            role: 'Trozo contiguo de claves con 3 copias; su líder confirma cada escritura cuando la tiene la mayoría de esas copias.',
            analogy: 'Un tomo de una enciclopedia con 3 ejemplares en bibliotecas distintas: cada tomo se actualiza por su cuenta.',
            samplePayload: 'UPDATE cuentas SET saldo = saldo - 100 WHERE id = 42',
          },
        },
        {
          id: 'r2',
          label: 'Rango 2',
          sublabel: 'Cuentas 4000-7999 · líder en nodo 2',
          kind: 'db',
          x: 420,
          y: 330,
          tone: 'blue',
          status: 'highlighted',
          badge: 'RAFT PROPIO',
        },
        { id: 'f1', label: 'Copias del rango 1', sublabel: 'Nodos 2 y 3', kind: 'storage', x: 680, y: 110, tone: 'lavender', status: 'normal' },
        { id: 'f2', label: 'Copias del rango 2', sublabel: 'Nodos 1 y 3', kind: 'storage', x: 680, y: 330, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'sql', to: 'r1', type: 'request', label: 'Escribe cuenta 0042' },
        { id: 'e2', from: 'sql', to: 'r2', type: 'request', label: 'Escribe cuenta 5120' },
        { id: 'e3', from: 'r1', to: 'f1', type: 'event', label: 'Raft: mayoría' },
        { id: 'e4', from: 'r2', to: 'f2', type: 'event', label: 'Raft: mayoría' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 140, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 620, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e4', durationMs: 620, dwellMs: 300, burst: 'ok', parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'nsq-relojes',
      shortTitle: 'Relojes lógicos',
      tag: 'TÉCNICA',
      title: 'Relojes lógicos: ordenar por causa, no por la hora de cada máquina',
      paragraphs: [
        'Una base repartida en rangos necesita ordenar sus transacciones. ¿Sirve la hora? El servidor 1 registra un retiro a las 10:00:00.120 y el servidor 2 un depósito a las 10:00:00.100. ¿Cuál pasó primero? No lo sabes: si el reloj del servidor 1 va 50 ms adelantado, el orden real es el inverso. NTP corrige los relojes, pero en internet deja errores de decenas de milisegundos y puede hacerlos saltar hacia atrás. La hora local sirve para mostrarla, no para ordenar eventos de máquinas distintas.',
        'Leslie Lamport (1978) propuso medir la causa en vez del tiempo. Cada proceso lleva un contador: lo sube en cada evento y lo adjunta a cada mensaje; quien recibe toma el máximo entre el suyo y el recibido, y suma 1. Así, si A pudo causar B («A pasó antes que B»), el reloj de Lamport de A es menor que el de B. Desempatando con el id del nodo, todos obtienen el mismo orden total. El término de Raft es un pariente de esta idea.',
        'El límite: que el contador de A sea menor no prueba que A causó B; pueden ser concurrentes. El reloj vectorial lo detecta: cada nodo guarda un contador POR nodo, como [A:2, B:1, C:0]. Si un vector es menor o igual en todas las posiciones, ese evento pasó antes; si cada uno gana en alguna, son concurrentes y hay un conflicto real que resolver. Dynamo (2007) los usaba para detectar versiones en conflicto del carrito.',
      ],
      why: 'Lamport definió la relación «pasó antes» y los relojes lógicos en «Time, Clocks, and the Ordering of Events in a Distributed System» (Communications of the ACM, 1978). Los relojes vectoriales los formalizaron por separado Fidge y Mattern en 1988, sobre ideas que ya se usaban para detectar conflictos entre copias. Kleppmann y Riccomini los tratan en DDIA 2.ª ed. (2026), cap. 10.',
      whenNotToUse:
        'Un reloj vectorial crece con el número de nodos (o de clientes que escriben): con miles, cada versión arrastra un vector enorme. Y ningún reloj lógico sabe la hora real: no te dice si una escritura ocurrió «hace 5 segundos» ni sirve para pedir «los datos tal como estaban a las 10:00».',
      commonMistake:
        'Usar el contador de Lamport para decidir que dos escrituras NO chocaron. Un número menor solo dice «pudo pasar antes»; para saber si fueron concurrentes necesitas un reloj vectorial o una regla explícita de conflicto.',
      hudPills: [
        { label: 'Al recibir', value: 'max(propio, recibido) + 1', tone: 'blue' },
        { label: 'Concurrencia', value: 'Solo la ve el vectorial', tone: 'amber' },
      ],
      diagramNote: 'Cada mensaje lleva su contador; quien lo recibe salta al máximo + 1, así la causa siempre tiene un número menor',
      changedNodeIds: ['b', 'c'],
      nodes: [
        {
          id: 'a',
          label: 'Nodo A',
          sublabel: 'Lamport = 5',
          kind: 'service',
          x: 130,
          y: 220,
          tone: 'blue',
          status: 'normal',
          inspector: {
            role: 'Escribe un evento y adjunta su contador (5) al mensaje que envía.',
            samplePayload: 'msg(retiro, lamport=5, vector=[A:5, B:0, C:0])',
          },
        },
        {
          id: 'b',
          label: 'Nodo B',
          sublabel: 'Tenía 3 → max(3, 5) + 1 = 6',
          kind: 'service',
          x: 420,
          y: 110,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Su reloj iba atrás: al recibir el 5 salta a 6, así su evento queda después del de A.',
            analogy: 'Llegas a una reunión con la nota «van en el punto 5»: tu siguiente punto será el 6, no el 4.',
          },
        },
        {
          id: 'c',
          label: 'Nodo C',
          sublabel: 'Tenía 2 → max(2, 6) + 1 = 7',
          kind: 'service',
          x: 660,
          y: 300,
          tone: 'lavender',
          status: 'highlighted',
          badge: 'VECTOR [5, 4, 3]',
          inspector: {
            role: 'Con el vector sabe exactamente qué vio de cada nodo: 5 eventos de A, 4 de B y 3 propios.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'a', to: 'b', type: 'event', label: 'msg (L = 5)' },
        { id: 'e2', from: 'b', to: 'c', type: 'event', label: 'msg (L = 6)' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 220, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 320, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'nsq-truetime',
      shortTitle: 'HLC y TrueTime',
      tag: 'TÉCNICA',
      title: 'HLC y TrueTime: marcas que respetan la causa y se parecen a la hora real',
      paragraphs: [
        'Una base de datos distribuida quiere las dos cosas: un orden que respete la causa y marcas cercanas a la hora real, para poder leer «los datos tal como estaban a las 10:00». Hay dos caminos: medir y pagar la incertidumbre del reloj físico (TrueTime), o mezclar la hora física con un contador lógico (HLC).',
        'TrueTime, el servicio de tiempo de Spanner (la base de datos global de Google, OSDI 2012), no devuelve una hora sino un intervalo [más temprano, más tarde] que garantiza contener la hora real. Se apoya en servidores de tiempo con receptores GPS y relojes atómicos en cada centro de datos; el artículo reporta una incertidumbre que oscila entre 1 y 7 ms, unos 4 ms la mayor parte del tiempo.',
        'Commit-wait: antes de hacer visible una transacción con marca t, Spanner espera hasta que TrueTime asegure que t ya pasó en cualquier reloj (en promedio, al menos el doble de la incertidumbre). Así, si una transacción terminó antes de que otra empezara, su marca es menor: el orden de las marcas coincide con el orden real, la linealizabilidad que viste con CAP. El precio son unos milisegundos de espera por escritura.',
        'HLC (Hybrid Logical Clock, Kulkarni et al., 2014) toma el otro camino: cada marca combina la hora física de NTP con un contador que desempata y respeta el «pasó antes», como un reloj de Lamport. Cabe en 64 bits y no se aleja de la hora física más que el error de sincronización. CockroachDB lo usa sin relojes atómicos: si una lectura encuentra un valor dentro del margen de incertidumbre, mueve su marca y puede reintentar.',
      ],
      why: 'Corbett et al. (Spanner, OSDI 2012) mostraron que, si conoces el tamaño de tu incertidumbre, basta esperarla para ordenar transacciones en todo el planeta. Kulkarni, Demirbas y otros (HLC, OPODIS 2014) buscaron un orden causal parecido con relojes comunes; su artículo cita a CockroachDB como implementación abierta de las ideas de Spanner que usa HLC.',
      whenNotToUse:
        'Con una sola base de datos no necesitas ninguno de los dos: su secuencia o su LSN ya ordenan todo. Y TrueTime no se imita con NTP común: si tu incertidumbre es de cientos de milisegundos, el commit-wait se vuelve igual de largo en cada escritura.',
      commonMistake:
        'Creer que TrueTime «sincroniza los relojes a la perfección». No elimina la incertidumbre: la mide y la paga esperando. Si tus marcas vienen de relojes sin un límite de error conocido, no puedes asumir que la marca mayor fue la última escritura.',
      infoCard: {
        title: 'Dos caminos para ordenar en todo el planeta',
        rows: [
          { label: 'TrueTime (Spanner)', value: 'GPS + relojes atómicos · intervalo de 1 a 7 ms', highlight: 'good' },
          { label: 'Precio de TrueTime', value: 'Commit-wait en cada escritura', highlight: 'warn' },
          { label: 'HLC (CockroachDB)', value: 'NTP común + contador lógico', highlight: 'good' },
          { label: 'Precio de HLC', value: 'Reintentos si un valor cae en la incertidumbre', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'TrueTime', value: '[t − ε, t + ε]', tone: 'blue' },
        { label: 'Commit-wait', value: '≥ 2ε antes de mostrar', tone: 'amber' },
      ],
      diagramNote: 'El líder pide la hora a TrueTime, recibe un intervalo y espera a que pase antes de mostrar la escritura',
      changedNodeIds: ['leader'],
      nodes: [
        {
          id: 'tt',
          label: 'TrueTime',
          sublabel: 'GPS + relojes atómicos',
          kind: 'service',
          x: 130,
          y: 220,
          tone: 'blue',
          status: 'normal',
          inspector: {
            role: 'Devuelve un intervalo que contiene la hora real, no un instante exacto.',
            samplePayload: 'TT.now() → [10:00:00.000, 10:00:00.008]',
          },
        },
        {
          id: 'leader',
          label: 'Líder de Spanner',
          sublabel: 'Marca t = 10:00:00.008',
          kind: 'db',
          x: 410,
          y: 220,
          tone: 'amber',
          status: 'highlighted',
          badge: 'COMMIT-WAIT',
          inspector: {
            role: 'Asigna la marca y espera hasta que TrueTime garantice que esa hora ya pasó; recién entonces confirma.',
            analogy: 'Si tu reloj puede ir hasta 4 minutos mal, esperas a que incluso en el peor caso ya sean las 10 antes de jurarlo.',
          },
        },
        { id: 'client', label: 'Cliente', sublabel: 'Ve la escritura confirmada', kind: 'client', x: 660, y: 120, tone: 'olive', status: 'normal' },
        { id: 'hlc', label: 'Nodo con HLC', sublabel: '(hora física, contador)', kind: 'db', x: 660, y: 320, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'tt', to: 'leader', type: 'response', label: 'Intervalo [t − ε, t + ε]' },
        { id: 'e2', from: 'leader', to: 'client', type: 'response', label: 'OK tras la espera' },
        { id: 'e3', from: 'leader', to: 'hlc', type: 'event', label: 'Otro camino: sin espera fija', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 900, dwellMs: 300, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 260 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'nsq-4',
      shortTitle: 'Transacciones y relojes',
      tag: 'TÉCNICA',
      title: 'Transacciones que cruzan rangos y el reloj que las ordena',
      paragraphs: [
        'Una transferencia de la cuenta 0042 (rango 1) a la 5120 (rango 2) toca dos grupos de Raft. CockroachDB escribe en cada rango una versión provisional (write intent) y guarda el estado de la transacción en un único registro. Cuando ese registro pasa a «confirmada», todas las versiones provisionales valen a la vez; si aborta, se descartan todas. Es atómica aunque viva en varias máquinas.',
        'Falta el orden: cada transacción necesita una marca de tiempo que todos los nodos comparen igual, como las de los dos pasos anteriores. CockroachDB y YugabyteDB la toman de su HLC; Spanner, de TrueTime con commit-wait; TiDB, de un servicio central que reparte marcas crecientes (TSO, timestamp oracle). Con esas marcas y MVCC, una lectura ve una foto coherente de todos los rangos en un mismo instante.',
        'CockroachDB usa por defecto el aislamiento SERIALIZABLE. Si dos transacciones chocan, o una lectura encuentra un valor dentro de la incertidumbre del reloj, la base intenta reintentar por dentro; si no puede, aborta una y devuelve un error de reintento con código SQLSTATE 40001. Aurora DSQL usa control optimista: detecta el conflicto al confirmar y devuelve el mismo código. En ambos casos, reintentar es trabajo de tu aplicación.',
      ],
      why: 'Coordinar varios grupos de consenso cuesta rondas extra. La documentación de CockroachDB («Transaction Layer») explica que su protocolo Parallel Commits reduce a la mitad la latencia de confirmación, de dos rondas de consenso a una. Aun así, ninguna confirmación puede ser más rápida que una ronda de consenso.',
      commonMistake:
        'Tratar el error 40001 como una falla grave y devolver un 500 al usuario. En una base SERIALIZABLE o con control optimista es una señal normal de contención: haz ROLLBACK y repite la transacción COMPLETA desde el BEGIN (volviendo a leer los datos), con un límite de intentos y una espera creciente con jitter entre ellos.',
      hudPills: [
        { label: 'Atomicidad', value: 'Un registro decide', tone: 'olive' },
        { label: 'Conflicto', value: '40001 → reintenta', tone: 'amber' },
      ],
      diagramNote: 'Dos versiones provisionales en rangos distintos se vuelven visibles juntas cuando el registro de la transacción dice «confirmada»',
      changedNodeIds: ['rec'],
      simPreset: { scenarioKind: 'locks' },
      nodes: [
        { id: 'sql', label: 'Capa SQL', sublabel: 'Marca HLC de la transacción', kind: 'service', x: 130, y: 220, tone: 'olive', status: 'normal' },
        { id: 'r1', label: 'Rango 1', sublabel: 'Intent: cuenta 0042 − 100', kind: 'db', x: 410, y: 110, tone: 'amber', status: 'normal', badge: 'PROVISIONAL' },
        { id: 'r2', label: 'Rango 2', sublabel: 'Intent: cuenta 5120 + 100', kind: 'db', x: 410, y: 330, tone: 'amber', status: 'normal', badge: 'PROVISIONAL' },
        {
          id: 'rec',
          label: 'Registro de transacción',
          sublabel: 'PENDIENTE → CONFIRMADA',
          kind: 'storage',
          x: 670,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Un solo valor, replicado con Raft, que dice si la transacción está pendiente, confirmada o abortada.',
            analogy: 'El acta firmada de una compraventa: hasta que se firma, los cambios de nombre en el registro son borradores.',
            samplePayload: 'txn 7f3a · ts HLC 1733650000.000000042,3 · estado: COMMITTED',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'sql', to: 'r1', type: 'request', label: 'Intent −100' },
        { id: 'e2', from: 'sql', to: 'r2', type: 'request', label: 'Intent +100' },
        { id: 'e3', from: 'sql', to: 'rec', type: 'request', label: 'Confirmar' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 700, dwellMs: 320, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'nsq-5',
      shortTitle: 'Límites',
      tag: 'CLAVE',
      title: 'Los límites: consenso, claves calientes y costo',
      paragraphs: [
        'Cada escritura espera a que la mayoría de su rango la confirme. Con las 3 copias en zonas de una misma región, eso suma pocos milisegundos. Si las repartes entre regiones lejanas para sobrevivir a la caída de una región entera, cada confirmación cruza al menos una vez la distancia entre regiones: decenas o cientos de milisegundos por escritura, por física y no por configuración.',
        'El reparto por rangos tiene una trampa: si la clave primaria siempre crece (SERIAL, un timestamp, una secuencia), cada fila nueva cae al final del último rango. Todas las inserciones golpean el mismo grupo de Raft en el mismo nodo: un shard caliente, aunque tengas 20 nodos. Partir ese rango no ayuda; el calor se muda al rango nuevo. Una fila que todos actualizan, como un contador global, causa lo mismo: choques y reintentos.',
        'Y el costo: el mínimo útil son 3 nodos, cada dato se guarda 3 veces y una consulta puede saltar entre máquinas. La mayoría de las aplicaciones caben de sobra en un PostgreSQL con réplicas de lectura y failover automático. El SQL distribuido se justifica cuando las escrituras ya no caben en un solo líder, o cuando debes seguir escribiendo aunque caiga una región completa.',
      ],
      why: 'La documentación de CockroachDB («Understand Hotspots») explica que con una columna SERIAL, TIMESTAMP o AUTO_INCREMENT cada clave nueva es la máxima actual más uno, así que todas las escrituras caen en la cola del índice; al partirse el rango, el punto caliente solo se mueve de rango en rango y de nodo en nodo.',
      whenNotToUse:
        'Si tus escrituras caben en una máquina (lo normal hasta escalas grandes) y te basta con una región, no migres: un PostgreSQL gestionado con réplicas te da menos latencia por escritura, más extensiones y menos costo. Y si tu carga es de análisis (agregaciones sobre millones de filas), estas bases no son la herramienta: están pensadas para muchas transacciones pequeñas.',
      commonMistake:
        'Copiar el esquema de PostgreSQL tal cual, con id SERIAL o BIGSERIAL como clave primaria, y esperar que agregar nodos escale las inserciones. Usa claves que se repartan: un UUID aleatorio (gen_random_uuid() en CockroachDB) o un índice con hash (hash-sharded) que distribuya las filas nuevas entre varios rangos.',
      infoCard: {
        title: '¿PostgreSQL con réplicas o SQL distribuido?',
        rows: [
          { label: 'Escrituras caben en 1 máquina', value: 'PostgreSQL + réplicas', highlight: 'good' },
          { label: 'Escrituras superan 1 líder', value: 'SQL distribuido', highlight: 'good' },
          { label: 'Escribir aunque caiga una región', value: 'SQL distribuido (paga latencia)', highlight: 'warn' },
          { label: 'Clave SERIAL o timestamp', value: 'Un rango caliente', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Entre regiones', value: '≥ 1 viaje por escritura', tone: 'coral' },
        { label: 'Clave SERIAL', value: 'Todo al último rango', tone: 'coral' },
      ],
      diagramNote: 'Con una clave que siempre crece, todas las inserciones caen en el último rango aunque haya más nodos ociosos',
      changedNodeIds: ['last'],
      simPreset: { scenarioKind: 'hotshard', cacheEnabled: false },
      nodes: [
        { id: 'app', label: 'App', sublabel: 'INSERT con id SERIAL', kind: 'api', x: 130, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'last',
          label: 'Último rango',
          sublabel: 'ids 9000 en adelante',
          kind: 'db',
          x: 620,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: 'TODAS LAS INSERCIONES',
          inspector: {
            role: 'Recibe cada fila nueva porque su id es el máximo actual más uno; su grupo de Raft se satura.',
            analogy: 'Una fila de banco donde todos se forman detrás del último, aunque haya otras ventanillas libres.',
            samplePayload: 'INSERT INTO pagos (id, ...) VALUES (9001, ...), (9002, ...)',
          },
        },
        { id: 'r1', label: 'Rango 1', sublabel: 'ids viejos · ocioso', kind: 'db', x: 620, y: 80, tone: 'lavender', status: 'dimmed' },
        { id: 'r2', label: 'Rango 2', sublabel: 'ids viejos · ocioso', kind: 'db', x: 620, y: 360, tone: 'lavender', status: 'dimmed' },
      ],
      edges: [
        { id: 'e1', from: 'app', to: 'last', type: 'request', label: 'id 9001, 9002, 9003…', packetCount: 3 },
        { id: 'e2', from: 'app', to: 'r1', type: 'event', label: 'Casi nada', dashed: true },
        { id: 'e3', from: 'app', to: 'r2', type: 'event', label: 'Casi nada', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 260, burst: 'fail' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'nsq-6',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: SQL que escala escrituras, con letra pequeña',
      paragraphs: [
        'NewSQL, o SQL distribuido, es SQL con transacciones ACID sobre muchos nodos: la base parte los datos en rangos replicados, cada uno con su propio grupo de Raft o Paxos, hace atómicas las transacciones distribuidas con un registro de transacción y las ordena con HLC, TrueTime o un reloj central. Nunca compares la hora local de dos máquinas: los relojes de Lamport y vectoriales ordenan por causa, y HLC o TrueTime añaden una marca cercana a la hora real.',
        'Lo pagas con latencia de consenso en cada escritura (mucha más entre regiones), con errores 40001 que tu aplicación debe reintentar y con costo. Elige claves que repartan las escrituras, repite la transacción completa ante un conflicto y no migres si un PostgreSQL con réplicas te alcanza.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Aquí termina el Nivel 2. Tu plataforma ya escala: reparte el tráfico, cachea, guarda y busca datos, y los copia y reparte entre máquinas sin perder la cuenta. Lo que falta es sobrevivir en producción: picos de tráfico que la ahogan, piezas que se caen y arrastran a otras, fallas que nadie ve hasta que llaman los usuarios y gente que quiere entrar sin permiso. En el Nivel 3 el producto será una tienda en línea (pedidos, pagos, inventario, envíos), y empiezas por frenar a quien pide demasiado.',
      },
      recapTable: {
        headers: ['Pieza', 'Qué resuelve', 'Límite o costo', 'Fuente'],
        rows: [
          ['Sharding manual', 'Escala las escrituras', 'ACID solo dentro de un shard; repartos de meses o años', 'Corbett et al., OSDI (2012)'],
          ['NewSQL / SQL distribuido', 'SQL y ACID con escala horizontal', 'Mínimo 3 nodos y más costo', 'Pavlo y Aslett, SIGMOD Record (2016)'],
          ['Rango replicado (Raft o Paxos por rango)', 'Escrituras en paralelo y failover por rango', 'Cada escritura espera a la mayoría de su rango', 'Corbett et al., OSDI (2012); docs de arquitectura de CockroachDB'],
          ['Registro de transacción + versiones provisionales', 'Atomicidad entre rangos', 'Rondas extra de consenso', 'Cockroach Labs, «Transaction Layer»; Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 8'],
          ['Reloj de Lamport / reloj vectorial', 'Ordenar por causa, no por la hora de cada máquina', 'Lamport no detecta concurrencia; el vectorial crece con los nodos', 'Lamport, Communications of the ACM (1978); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 10'],
          ['HLC / TrueTime / reloj central (TSO)', 'Un orden global para las transacciones', 'Reintentos por incertidumbre, commit-wait o un servicio central', 'Corbett et al., OSDI (2012); Kulkarni et al., OPODIS (2014); Cockroach Labs, «Transaction Layer»'],
          ['Error 40001', 'Avisa de un conflicto sin romper la consistencia', 'La app debe repetir la transacción completa', 'Docs de CockroachDB y de Aurora DSQL'],
          ['Clave primaria que siempre crece', 'Nada: concentra las inserciones', 'Un rango caliente; usa UUID o índice con hash', 'Cockroach Labs, «Understand Hotspots»'],
          ['Aurora DSQL', 'SQL distribuido gestionado que escribe en varias regiones', 'Control optimista: más reintentos', 'AWS, anuncio de disponibilidad general (2025)'],
        ],
      },
      hudPills: [{ label: 'Fórmula', value: 'Rangos + consenso + reloj', tone: 'olive' }],
      nodes: [
        { id: 'app', label: 'App', sublabel: 'SQL + reintentos 40001', kind: 'api', x: 110, y: 220, tone: 'blue', status: 'normal' },
        { id: 'sql', label: 'Capa SQL', sublabel: 'Marca HLC o TrueTime', kind: 'service', x: 330, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'r1', label: 'Rango replicado', sublabel: 'Raft propio · 3 copias', kind: 'db', x: 560, y: 120, tone: 'lavender', status: 'normal' },
        { id: 'r2', label: 'Rango replicado', sublabel: 'Raft propio · 3 copias', kind: 'db', x: 660, y: 320, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'app', to: 'sql', type: 'request', label: 'BEGIN … COMMIT' },
        { id: 'e2', from: 'sql', to: 'r1', type: 'request', label: 'Su parte' },
        { id: 'e3', from: 'sql', to: 'r2', type: 'request', label: 'Su parte' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 620, dwellMs: 300, burst: 'ok', parallelWithPrev: true },
      ],
    },
  ],
  references: [
    { title: 'Spanner: Google\'s Globally-Distributed Database', publisher: 'USENIX OSDI (J. Corbett et al.)', year: 2012, url: 'https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett', confidence: 'alta', note: 'Un grupo de Paxos por tablet, TrueTime (intervalo de incertidumbre de 1 a 7 ms, GPS y relojes atómicos) con commit-wait, y el caso F1: más de dos años para el último reparto manual de MySQL.' },
    { title: 'Time, Clocks, and the Ordering of Events in a Distributed System', publisher: 'Communications of the ACM (L. Lamport)', year: 1978, url: 'https://doi.org/10.1145/359545.359563', confidence: 'alta', note: 'Relación «pasó antes» y relojes lógicos.' },
    { title: 'What\'s Really New with NewSQL?', publisher: 'SIGMOD Record (A. Pavlo y M. Aslett)', year: 2016, url: 'https://sigmodrecord.org/publications/sigmodRecord/1606/pdfs/07_forum_Pavlo.pdf', confidence: 'alta', note: 'Definición de NewSQL; el término se usó por primera vez en un informe de 2011.' },
    { title: 'Transaction Layer', publisher: 'Cockroach Labs (documentación de CockroachDB)', year: 2026, url: 'https://docs.cockroachlabs.com/docs/stable/architecture/transaction-layer', confidence: 'alta', note: 'Marcas HLC, write intents, registro de transacción, Parallel Commits y SERIALIZABLE por defecto.' },
    { title: 'Understand Hotspots', publisher: 'Cockroach Labs (documentación de CockroachDB)', year: 2026, url: 'https://docs.cockroachlabs.com/docs/stable/understand-hotspots', confidence: 'alta', note: 'Claves SERIAL o TIMESTAMP que concentran las escrituras en la cola del índice; UUID e índices hash-sharded.' },
    { title: 'Amazon Aurora DSQL is now generally available', publisher: 'AWS What\'s New', year: 2025, url: 'https://aws.amazon.com/about-aws/whats-new/2025/05/amazon-aurora-dsql-generally-available/', confidence: 'alta', note: 'Disponibilidad general el 27 de mayo de 2025: SQL distribuido sin servidor, con escrituras en varias regiones y consistencia fuerte entre regiones.' },
    { title: 'Designing Data-Intensive Applications, 2nd Edition', publisher: 'O\'Reilly (M. Kleppmann y C. Riccomini)', year: 2026, url: 'https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/', confidence: 'media', note: 'Cap. 8: transacciones distribuidas, incluidas las internas de una base de datos; cap. 10: relojes lógicos y vectoriales.' },
  ],
}

export default lesson
