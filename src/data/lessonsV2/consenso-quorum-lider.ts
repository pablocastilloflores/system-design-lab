import type { Lesson } from '../types'

/**
 * Módulo 04 · Almacenamiento — lección NUEVA: consenso, quórum y elección de líder.
 * Se ubica justo después de `replicacion-sharding-cap` (orden 20) y antes de `objetos-busqueda-media` (orden 30).
 * Fuentes: ver `references` (visibles para el alumno).
 */
const lesson: Lesson = {
  id: 'consenso-quorum-lider',
  moduleId: '04-almacenamiento',
  levelId: 2,
  orderInModule: 25,
  template: 'v2',
  title: 'Consenso, quórum y elección de líder (Raft)',
  summary:
    'Dos servidores creen ser el líder y ambos aceptan escrituras: el split-brain. Por qué ponerse de acuerdo por red es difícil, cómo el quórum (W + R > N) y Raft lo resuelven con mayorías, términos y un log replicado, cómo leases y fencing tokens frenan al líder «zombi», y cómo ordenar eventos sin confiar en la hora de cada máquina (relojes de Lamport, vectoriales, HLC y TrueTime).',
  durationMin: 18,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: ['replicacion-sharding-cap'],
  introducesTerms: ['Split-brain', 'Consenso', 'Quórum', 'Raft', 'Paxos', 'Lease', 'Fencing token', 'etcd', 'ZooKeeper', 'Reloj de Lamport', 'Reloj vectorial', 'TrueTime', 'Commit-wait', 'HLC'],
  relatedChallengeIds: ['reto-replication-lag', 'reto-az-sesiones'],
  youWillLearn: [
    'Qué es el split-brain y por qué un failover automático ingenuo puede crear dos líderes',
    'Por qué el acuerdo entre máquinas es difícil: red asíncrona, relojes poco fiables y pausas de proceso',
    'Cómo leer la regla de quórum W + R > N y por qué los clústeres usan 3 o 5 nodos',
    'Cómo elige líder y replica su log Raft (términos, votos, mayoría) y por qué se diseñó para ser entendible',
    'Para qué sirven los leases y los fencing tokens, y cuándo NO necesitas consenso propio',
    'Por qué no puedes ordenar eventos con la hora de cada máquina y cómo lo resuelven los relojes de Lamport y vectoriales',
    'Cómo HLC (CockroachDB) y TrueTime con commit-wait (Spanner) dan marcas que respetan la causa y se parecen a la hora real',
  ],
  defaultSim: {
    scenarioKind: 'lag',
    qps: 900,
    replicas: 3,
    cacheEnabled: true,
    cacheTtlSec: 60,
    nodeFailure: true,
    protocol: 'REST',
    multiAz: true,
    readYourWrites: true,
  },
  mission: {
    title: 'Mini-misión: El líder cae y el clúster sigue sin mentir',
    goalText:
      'Un nodo de la base de datos cae (mantén la caída activa). Logra que sobreviva una MAYORÍA de nodos sanos, 0% de errores y 0% de lecturas obsoletas.',
    hint: 'Con 2 nodos, perder 1 deja 1 de 2: no es mayoría. Sube a 3 nodos repartidos en zonas distintas (Multi-AZ) y lee siempre del líder confirmado por la mayoría (lectura linealizable).',
    initialSim: {
      scenarioKind: 'lag',
      qps: 900,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: true,
      protocol: 'REST',
      multiAz: false,
      readYourWrites: false,
    },
    levers: ['multiAz', 'readYourWrites'],
    leverLabels: {
      readYourWrites: {
        label: 'Leer del líder confirmado',
        desc: 'Lectura linealizable: el líder confirma con la mayoría antes de responder',
      },
    },
    solutionHintPatch: { replicas: 3, multiAz: true, readYourWrites: true },
    evaluate: (p, res) => {
      const majority = res.healthyReplicas > p.replicas / 2
      return {
        passed:
          p.nodeFailure &&
          majority &&
          Boolean(p.multiAz) &&
          Boolean(p.readYourWrites) &&
          res.errorRatePct === 0 &&
          res.consistencyRiskPct === 0,
        progressText: `Caída: ${p.nodeFailure ? 'activa' : 'apagada (debe seguir activa)'} · Nodos sanos: ${res.healthyReplicas}/${p.replicas} (${majority ? 'mayoría ✓' : 'sin mayoría ✗'}) · Lecturas obsoletas: ${res.consistencyRiskPct}% · Errores: ${res.errorRatePct}%`,
      }
    },
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'cns-1',
      shortTitle: 'Split-brain',
      tag: 'PROBLEMA',
      title: 'Dos líderes aceptan escrituras a la vez: el split-brain',
      paragraphs: [
        'En la lección anterior viste el esquema Líder + Réplicas: todas las escrituras van a un solo líder. Para no depender de él, configuras failover automático: si una réplica deja de recibir noticias del líder durante unos segundos, se promueve a sí misma como nueva líder.',
        'Ahora se corta la red entre dos zonas, pero el líder original sigue vivo. La réplica no lo ve y se promueve; los clientes del otro lado siguen escribiendo en el líder viejo. Durante un rato hay DOS líderes aceptando escrituras distintas sobre los mismos datos.',
        'Eso se llama split-brain («cerebro dividido»): dos partes del sistema creen tener la autoridad y cada una construye su propia historia. Cuando la red vuelve, no existe una versión correcta que conservar: ambas tienen escrituras que la otra no tiene.',
      ],
      why: 'GitHub lo vivió en octubre de 2018: una falla de red de 43 segundos llevó a su herramienta de failover a promover bases de datos en la costa oeste mientras la costa este tenía escrituras sin replicar. Reconciliar ambas historias costó 24 h 11 min de servicio degradado (GitHub, «October 21 post-incident analysis», 2018).',
      hudPills: [
        { label: 'Líderes', value: '2 (debería ser 1)', tone: 'coral' },
        { label: 'Historias', value: 'Divergentes', tone: 'coral' },
      ],
      diagramNote: 'La red se corta: la réplica se promueve, pero el líder viejo sigue vivo y aceptando escrituras',
      changedNodeIds: ['old', 'new'],
      simPreset: { scenarioKind: 'lag', nodeFailure: true, multiAz: false, readYourWrites: false },
      nodes: [
        { id: 'api', label: 'Clientes', sublabel: 'Escriben a ambos', kind: 'client', x: 95, y: 215, tone: 'amber', status: 'normal' },
        {
          id: 'old',
          label: 'Líder viejo',
          sublabel: 'Zona A · sigue vivo',
          kind: 'db',
          x: 355,
          y: 95,
          tone: 'coral',
          status: 'hot',
          badge: 'LÍDER 1',
          inspector: {
            role: 'No sabe que lo dieron por muerto: sigue aceptando escrituras de los clientes que aún lo alcanzan.',
            analogy: 'Un capitán aislado en la niebla que sigue dando órdenes sin saber que ya nombraron a otro.',
            samplePayload: 'UPDATE cuentas SET saldo = 80 WHERE id = 7',
          },
        },
        {
          id: 'new',
          label: 'Réplica promovida',
          sublabel: 'Zona B · nuevo líder',
          kind: 'db',
          x: 635,
          y: 215,
          tone: 'coral',
          status: 'hot',
          badge: 'LÍDER 2',
          inspector: {
            role: 'Dejó de oír al líder y se autopromovió: ahora también acepta escrituras.',
            samplePayload: 'UPDATE cuentas SET saldo = 50 WHERE id = 7',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'old', type: 'request', label: 'saldo = 80' },
        { id: 'e2', from: 'api', to: 'new', type: 'request', label: 'saldo = 50' },
        { id: 'e3', from: 'old', to: 'new', type: 'error', label: 'Red cortada', dashed: true },
      ],
      sequence: [
        { edgeId: 'e3', durationMs: 700, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 320, burst: 'fail', parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'cns-2',
      shortTitle: 'Por qué es difícil',
      tag: 'PROBLEMA',
      title: 'Ponerse de acuerdo por red es difícil: ¿lento o muerto?',
      paragraphs: [
        'Lo que necesitas es consenso: que varias máquinas acuerden UN solo valor (quién es el líder, qué escritura va en la posición 42 del registro) aunque algunas fallen, y que nunca se desdigan. Suena simple; es uno de los problemas clásicos más difíciles de los sistemas distribuidos.',
        'Primera dificultad, la red asíncrona: un mensaje puede tardar 1 ms o 30 segundos, o perderse. Si el líder no responde, no puedes saber si murió, si está lento o si se cortó el cable. Un timeout solo es una apuesta: «si tarda más de X, lo doy por muerto».',
        'Segunda dificultad, el tiempo: los relojes de cada máquina se desvían y la sincronización por red puede hacerlos saltar hacia atrás. Además, un proceso puede congelarse varios segundos (una pausa del recolector de basura, una VM migrando) y despertar creyendo que nada pasó (Kleppmann, DDIA cap. 8, 2017; cap. 9 en la 2.ª ed., 2026).',
        'Fischer, Lynch y Paterson demostraron en 1985 que, en una red totalmente asíncrona, ningún algoritmo determinista garantiza llegar a un acuerdo si un solo proceso puede caer. Por eso los algoritmos reales usan timeouts para avanzar, pero nunca dependen de ellos para la seguridad: si dudan, esperan en vez de equivocarse.',
      ],
      why: 'Muchos sistemas se diseñaron como si la red no fallara. Peter Bailis y Kyle Kingsbury reunieron en «The Network is Reliable» (ACM Queue, 2014) incidentes reales de particiones de red, enlaces caídos y pausas largas en centros de datos y nubes públicas, algunos con datos perdidos o inconsistentes. Esos casos muestran que la duda entre «lento» y «muerto» no es teórica: ocurre en producción.',
      commonMistake:
        'Decidir quién manda o qué escritura «ganó» comparando la hora del reloj de cada servidor. Un reloj adelantado o una pausa larga basta para que el servidor equivocado crea tener la razón.',
      hudPills: [
        { label: 'Red', value: 'Sin límite de demora', tone: 'amber' },
        { label: 'Relojes', value: 'Se desvían y saltan', tone: 'coral' },
      ],
      diagramNote: 'Desde el seguidor, un líder lento, uno congelado y uno muerto se ven exactamente igual: silencio',
      changedNodeIds: ['leader'],
      nodes: [
        {
          id: 'leader',
          label: 'Líder',
          sublabel: '¿Muerto o en pausa?',
          kind: 'db',
          x: 130,
          y: 220,
          tone: 'amber',
          status: 'highlighted',
          badge: 'PAUSA GC 8 s',
          inspector: {
            role: 'Está vivo pero congelado: cuando despierte, seguirá actuando como líder.',
            analogy: 'Alguien que se queda dormido en una reunión y al despertar sigue votando como si nada.',
          },
        },
        { id: 'f1', label: 'Seguidor 1', sublabel: 'Espera latidos', kind: 'db', x: 645, y: 120, tone: 'lavender', status: 'normal' },
        { id: 'f2', label: 'Seguidor 2', sublabel: 'Timeout: ¿lo doy por muerto?', kind: 'db', x: 645, y: 320, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'leader', to: 'f1', type: 'error', label: 'Latido perdido', dashed: true },
        { id: 'e2', from: 'leader', to: 'f2', type: 'error', label: 'Silencio', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 320, burst: 'fail', parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'cns-3',
      shortTitle: 'Quórum',
      tag: 'TÉCNICA',
      title: 'Quórum: W + R > N y por qué la mayoría evita dos líderes',
      paragraphs: [
        'Un quórum es el número mínimo de nodos que debe responder para que una operación cuente. Con N copias de un dato, exiges que una escritura la confirmen W nodos y que una lectura consulte R nodos. Si W + R > N, el grupo que leyó y el que escribió siempre comparten al menos un nodo con el valor más nuevo.',
        'Ejemplo: N = 3, W = 2, R = 2. Escribes en los nodos A y B; lees de B y C. B está en ambos grupos, así que la lectura ve el dato nuevo. Con W = 1 y R = 1 (1 + 1 = 2, no mayor que 3) podrías escribir en A y leer de C, que aún no lo tiene.',
        'El caso más usado es el quórum de mayoría: más de la mitad de N. Dos mayorías del mismo grupo SIEMPRE se tocan, así que es imposible que dos lados de una red partida obtengan mayoría a la vez. Solo un lado puede elegir líder y confirmar escrituras; el otro se queda esperando.',
        'Por eso se usan números impares. Según la documentación de etcd, 3 nodos toleran 1 caída y 5 toleran 2, pero 4 nodos toleran solo 1, igual que 3: el cuarto nodo suma costo sin sumar tolerancia. Y con 2 nodos, perder uno deja 1 de 2, que no es mayoría.',
      ],
      why: 'David Gifford lo propuso en Xerox PARC («Weighted Voting for Replicated Data», SOSP 1979). Con copias en varias máquinas, exigir que respondan todas hace que una sola caída bloquee el sistema, y aceptar cualquier copia permite leer datos viejos; los grupos de lectura y escritura que se solapan resuelven ambas cosas. Werner Vogels, CTO de Amazon, lo destacó en 2012 como el primer artículo en describir ese enfoque.',
      commonMistake:
        'Poner 2 nodos (o 2 centros de datos con la mitad cada uno) y creer que tienes alta disponibilidad. Si se corta la red entre ambos, ningún lado tiene mayoría y el sistema se detiene; si los dejas escribir a ambos, tienes split-brain. Se necesita un tercer sitio, aunque sea un nodo pequeño que solo vota.',
      whenNotToUse:
        'W + R > N no basta por sí solo para una consistencia fuerte: con escrituras concurrentes o con quórums «flexibles» que aceptan nodos de reemplazo, aún puedes leer valores viejos (Kleppmann, DDIA cap. 5, 2017; cap. 6 en la 2.ª ed., 2026). Para el líder y su registro se usa un algoritmo de consenso completo.',
      infoCard: {
        title: 'Tolerancia según tamaño (etcd FAQ)',
        rows: [
          { label: '2 nodos', value: 'Mayoría 2 · tolera 0', highlight: 'bad' },
          { label: '3 nodos', value: 'Mayoría 2 · tolera 1', highlight: 'good' },
          { label: '4 nodos', value: 'Mayoría 3 · tolera 1', highlight: 'warn' },
          { label: '5 nodos', value: 'Mayoría 3 · tolera 2', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'Regla', value: 'W + R > N', tone: 'olive' },
        { label: 'N = 3', value: 'W = 2 · R = 2', tone: 'blue' },
      ],
      diagramNote: 'La escritura llega a A y B; la lectura consulta B y C: B está en ambos grupos y trae la versión nueva',
      changedNodeIds: ['b'],
      simPreset: { replicas: 3, nodeFailure: true, multiAz: true },
      nodes: [
        { id: 'api', label: 'API', sublabel: 'W = 2 · R = 2', kind: 'api', x: 130, y: 220, tone: 'blue', status: 'normal' },
        { id: 'a', label: 'Nodo A', sublabel: 'v2 (escrito)', kind: 'db', x: 400, y: 110, tone: 'olive', status: 'normal' },
        {
          id: 'b',
          label: 'Nodo B',
          sublabel: 'v2 · en ambos grupos',
          kind: 'db',
          x: 400,
          y: 330,
          tone: 'olive',
          status: 'highlighted',
          badge: 'SOLAPE',
          inspector: {
            role: 'Participó en la escritura y en la lectura: garantiza que la lectura vea el valor nuevo.',
            analogy: 'Si dos comités tienen mayoría en el mismo grupo de 3, al menos una persona está en los dos.',
          },
        },
        { id: 'c', label: 'Nodo C', sublabel: 'v1 (atrasado)', kind: 'db', x: 660, y: 220, tone: 'lavender', status: 'dimmed' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'a', type: 'request', label: 'Escribe v2' },
        { id: 'e2', from: 'api', to: 'b', type: 'request', label: 'Escribe v2 · lee' },
        { id: 'e3', from: 'b', to: 'c', type: 'event', label: 'Replica luego', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 200, burst: 'ok', parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 700, dwellMs: 300 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'cns-4',
      shortTitle: 'Raft en llano',
      tag: 'SOLUCIÓN',
      title: 'Raft en llano: términos, votos y un log replicado por mayoría',
      paragraphs: [
        'Raft es un algoritmo de consenso para mantener un registro (log) idéntico en varios servidores. El tiempo se divide en términos numerados 1, 2, 3…: cada término empieza con una elección y tiene como máximo un líder. El número de término funciona como un reloj lógico: quien ve un término mayor que el suyo sabe que se quedó atrás.',
        'Elección: el líder envía latidos periódicos. Si un seguidor no oye nada durante su timeout de elección (aleatorio; el artículo recomienda 150–300 ms), sube el término, se vota a sí mismo y pide votos. Cada servidor vota una sola vez por término. Quien junta mayoría es el líder; el azar en el timeout evita empates eternos.',
        'Escritura: el cliente habla solo con el líder. El líder agrega la operación a su log, la envía a los seguidores y la da por confirmada (commit) cuando la tiene una mayoría. Solo entonces responde «OK». Un voto se niega a candidatos con un log menos actualizado, así que el nuevo líder siempre tiene todo lo confirmado.',
        'Así se desactiva el split-brain: un líder viejo aislado en la minoría puede seguir creyéndose líder, pero no consigue mayoría y no confirma nada. Al volver la red, ve un término mayor, pasa a seguidor y sus entradas no confirmadas se reemplazan. Ninguna escritura confirmada se pierde.',
      ],
      why: 'Paxos (Leslie Lamport) era el estándar, pero Ongaro y Ousterhout escribieron que es «excepcionalmente difícil de entender», y muchas implementaciones reales se alejaban de la teoría. Diseñaron Raft para ser entendible: en su estudio con 43 estudiantes de Stanford y Berkeley, 33 rindieron mejor en el examen de Raft que en el de Paxos (USENIX ATC, 2014).',
      callout: {
        kind: 'idea',
        title: 'Lecturas que no mienten',
        text: 'Un líder aislado podría responder lecturas viejas. Por eso los sistemas basados en Raft confirman con la mayoría que siguen siendo líderes antes de responder una lectura consistente. Es una lectura linealizable, el escalón más alto de la escalera de modelos de consistencia que viste en la lección de replicación: todos (no solo el autor, como en Read-Your-Writes) ven la última versión confirmada.',
      },
      hudPills: [
        { label: 'Término', value: '7 → 8 (nueva elección)', tone: 'blue' },
        { label: 'Commit', value: 'Mayoría (2 de 3)', tone: 'olive' },
      ],
      diagramNote: 'El seguidor 2 agotó su timeout: sube al término 8, se vota y pide votos; con 2 de 3 ya es líder',
      changedNodeIds: ['cand'],
      simPreset: { scenarioKind: 'lag', replicas: 3, nodeFailure: true, multiAz: true, readYourWrites: true },
      nodes: [
        { id: 'old', label: 'Líder término 7', sublabel: 'Caído', kind: 'db', x: 120, y: 220, tone: 'neutral', status: 'down' },
        {
          id: 'cand',
          label: 'Candidato',
          sublabel: 'Término 8 · se vota',
          kind: 'db',
          x: 390,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: 'VOTOS 2/3',
          inspector: {
            role: 'Agotó su timeout sin oír al líder, subió el término y pidió votos; con mayoría pasa a ser el líder.',
            analogy: 'Una elección de delegado: cada quien vota una sola vez por ronda, y gana quien junta más de la mitad.',
            samplePayload: 'RequestVote(término=8, último índice del log=42)',
          },
        },
        { id: 'f1', label: 'Seguidor', sublabel: 'Concede su voto', kind: 'db', x: 650, y: 110, tone: 'olive', status: 'normal' },
        { id: 'log', label: 'Log replicado', sublabel: 'Commit al tener mayoría', kind: 'storage', x: 650, y: 330, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'cand', to: 'f1', type: 'request', label: 'Pide voto (T8)' },
        { id: 'e2', from: 'f1', to: 'cand', type: 'response', label: 'Voto ✓' },
        { id: 'e3', from: 'cand', to: 'log', type: 'event', label: 'Replica entradas' },
        { id: 'e4', from: 'old', to: 'cand', type: 'error', label: 'Sin latidos', dashed: true },
      ],
      sequence: [
        { edgeId: 'e4', durationMs: 650, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e1', durationMs: 600, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'cns-5',
      shortTitle: 'Leases y fencing',
      tag: 'TÉCNICA',
      title: 'Leases y fencing tokens: frenar al líder «zombi»',
      paragraphs: [
        'Muchos sistemas eligen a quién le toca un trabajo con un lease: un permiso con fecha de vencimiento («eres el líder durante 10 s»). Quien lo tiene debe renovarlo antes de que expire; si muere, el lease vence solo y otro puede tomarlo. Es como un candado que se abre por sí mismo si su dueño desaparece.',
        'El problema: el dueño puede congelarse más tiempo que el lease. Kleppmann (2016) lo muestra así: el cliente 1 obtiene el candado, entra en una pausa del recolector de basura, el lease vence, el cliente 2 lo obtiene y escribe. El cliente 1 despierta, cree que aún lo tiene y escribe encima.',
        'La defensa es un fencing token: un número que crece cada vez que se entrega el permiso. El cliente 1 recibió el 33 y el cliente 2 el 34; el almacenamiento recuerda el mayor que vio y rechaza cualquier escritura con un número menor. El zombi escribe con 33 y recibe un rechazo.',
      ],
      commonMistake:
        'Usar un candado con TTL en Redis como si garantizara exclusión total y no verificar ningún token al escribir. Si la corrección depende del candado, el recurso protegido debe rechazar tokens viejos; el reloj del cliente no protege nada.',
      why: 'Los timeouts son inevitables para avanzar, pero un proceso pausado no sabe que el tiempo pasó. El fencing token traslada la decisión al único lugar que ve todas las escrituras: el almacenamiento. En Raft, el número de término cumple ese mismo papel.',
      hudPills: [
        { label: 'Lease', value: 'Vence solo (10 s)', tone: 'amber' },
        { label: 'Token', value: '33 < 34 → rechazado', tone: 'olive' },
      ],
      diagramNote: 'El cliente 1 despierta de su pausa y escribe con el token 33; el almacenamiento ya vio el 34 y lo rechaza',
      changedNodeIds: ['store'],
      nodes: [
        { id: 'lock', label: 'Servicio de candados', sublabel: 'Entrega tokens crecientes', kind: 'service', x: 130, y: 220, tone: 'blue', status: 'normal' },
        { id: 'c1', label: 'Cliente 1', sublabel: 'Token 33 · pausa GC', kind: 'service', x: 400, y: 110, tone: 'coral', status: 'hot', badge: 'ZOMBI' },
        { id: 'c2', label: 'Cliente 2', sublabel: 'Token 34', kind: 'service', x: 400, y: 330, tone: 'olive', status: 'normal' },
        {
          id: 'store',
          label: 'Almacenamiento',
          sublabel: 'Máximo visto: 34',
          kind: 'storage',
          x: 660,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Recuerda el token más alto que aceptó y rechaza cualquier escritura con un número menor.',
            analogy: 'Un portero que solo deja pasar con el turno más reciente: el turno 33 ya caducó.',
            samplePayload: 'write(archivo, token=33) → rechazado: ya se aceptó 34',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'lock', to: 'c2', type: 'response', label: 'Lease + token 34' },
        { id: 'e2', from: 'c2', to: 'store', type: 'request', label: 'Escribe (34) ✓' },
        { id: 'e3', from: 'c1', to: 'store', type: 'error', label: 'Escribe (33) ✗' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'cns-6',
      shortTitle: 'Dónde ya lo usas',
      tag: 'CLAVE',
      title: 'Dónde usas consenso sin saberlo y cuándo NO necesitas el tuyo',
      paragraphs: [
        'etcd es un almacén clave-valor que replica sus datos con Raft. Kubernetes guarda en él todo el estado del clúster: cada vez que aplicas un manifiesto, esa escritura pasa por un quórum de etcd. Por eso un clúster de producción se monta con 3 o 5 miembros de etcd, nunca con 2.',
        'ZooKeeper es el veterano: un servicio de coordinación (candados, elección de líder, configuración) que usa su propio protocolo de consenso, ZAB. Durante años, el broker de eventos que estudiarás en el módulo 07 dependió de él; desde su versión 4.0 (marzo de 2025) ya no lo necesita y usa KRaft, su propio quórum basado en Raft.',
        'Herramientas como Patroni hacen lo mismo con PostgreSQL: usan etcd, Consul o ZooKeeper para decidir quién es el primario, en vez de que cada servidor se autopromueva por su cuenta. Es exactamente la pieza que faltaba en el failover ingenuo del paso 1.',
      ],
      why: 'Mike Burrows explicó en el paper de Chubby (OSDI 2006) por qué Google ofreció un servicio de candados en vez de una biblioteca de Paxos: sus desarrolladores a veces no planeaban la alta disponibilidad desde el inicio, un candado conserva la estructura del programa y es una interfaz que ya conocen. GFS y Bigtable lo usaban para elegir a su servidor maestro. etcd y ZooKeeper ofrecen hoy esa misma pieza.',
      whenNotToUse:
        'No implementes Raft ni Paxos para tu aplicación: los errores aparecen solo bajo fallas raras y cuestan datos. Si necesitas una base de datos con failover, usa un servicio gestionado con alta disponibilidad; si necesitas un candado, prueba primero un bloqueo de fila en tu base de datos. Y recuerda el costo: cada escritura espera a la mayoría y todas pasan por un solo líder.',
      infoCard: {
        title: 'Consenso que ya corre bajo tus pies',
        rows: [
          { label: 'Kubernetes', value: 'Estado del clúster en etcd (Raft)', highlight: 'good' },
          { label: 'Broker de eventos', value: 'Apache Kafka 4.0: KRaft, sin ZooKeeper', highlight: 'good' },
          { label: 'PostgreSQL HA', value: 'Patroni + etcd/Consul/ZooKeeper', highlight: 'good' },
          { label: 'Tu app', value: 'Úsalo, no lo implementes', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Kubernetes', value: 'etcd (Raft)', tone: 'blue' },
        { label: 'Regla', value: 'Usa uno gestionado', tone: 'olive' },
      ],
      diagramNote: 'El plano de control de Kubernetes escribe en un clúster de 3 miembros de etcd; cada cambio necesita mayoría',
      changedNodeIds: ['etcd'],
      nodes: [
        { id: 'k8s', label: 'Kubernetes', sublabel: 'kubectl apply', kind: 'api', x: 130, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'etcd',
          label: 'etcd × 3',
          sublabel: 'Quórum Raft',
          kind: 'db',
          x: 400,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'MAYORÍA 2/3',
          inspector: {
            role: 'Almacén clave-valor replicado con Raft donde Kubernetes guarda todo el estado del clúster.',
            analogy: 'El libro de actas de un comité: nada queda escrito sin la firma de la mayoría.',
          },
        },
        {
          id: 'kraft',
          label: 'KRaft',
          sublabel: 'Broker de eventos (mód. 07)',
          kind: 'queue',
          x: 660,
          y: 110,
          tone: 'lavender',
          status: 'normal',
          inspector: {
            role: 'Quórum de controladores basado en Raft que Apache Kafka usa por defecto desde la versión 4.0 (2025), en lugar de ZooKeeper.',
          },
        },
        { id: 'pg', label: 'PostgreSQL HA', sublabel: 'Patroni elige primario', kind: 'db', x: 660, y: 330, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'k8s', to: 'etcd', type: 'request', label: 'Escribe estado' },
        { id: 'e2', from: 'etcd', to: 'k8s', type: 'response', label: 'OK con mayoría' },
        { id: 'e3', from: 'pg', to: 'etcd', type: 'request', label: '¿Quién es primario?' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'cns-7',
      shortTitle: 'Relojes lógicos',
      tag: 'TÉCNICA',
      title: 'Relojes lógicos: ordenar por causa, no por la hora de cada máquina',
      paragraphs: [
        'Volvamos al reloj. El servidor 1 registra un retiro a las 10:00:00.120 y el servidor 2 un depósito a las 10:00:00.100. ¿Cuál pasó primero? No lo sabes: si el reloj del servidor 1 va 50 ms adelantado, el orden real es el inverso. NTP corrige los relojes, pero en internet deja errores de decenas de milisegundos y puede hacerlos saltar hacia atrás. La hora local sirve para mostrarla, no para ordenar eventos de máquinas distintas.',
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
      id: 'cns-8',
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
      id: 'cns-9',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: mayorías, términos y tokens contra el split-brain',
      paragraphs: [
        'Un failover que decide por timeout sin mayoría puede crear dos líderes. El consenso lo evita con quórums de mayoría (número impar de nodos), un líder por término y escrituras confirmadas solo cuando la mayoría las tiene. Para candados con vencimiento, exige fencing tokens. Y casi siempre, usa un sistema que ya lo resuelve.',
        'Para ordenar eventos entre máquinas, no compares la hora local: los relojes de Lamport y vectoriales ordenan por causa, y HLC o TrueTime añaden una marca cercana a la hora real, con reintentos o con una espera explícita.',
      ],
      recapTable: {
        headers: ['Pieza', 'Qué resuelve', 'Límite o costo', 'Fuente'],
        rows: [
          ['Failover por timeout sin mayoría', 'Nada: puede crear split-brain', 'Dos historias imposibles de unir', 'GitHub, «October 21 post-incident analysis» (2018)'],
          ['Quórum W + R > N', 'La lectura ve la última escritura confirmada', 'No basta con escrituras concurrentes', 'Kleppmann, DDIA cap. 5 (2017); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 6'],
          ['Mayoría con N impar', 'Solo un lado de la partición avanza', '3 nodos toleran 1 caída; 5 toleran 2', 'etcd FAQ'],
          ['Raft', 'Un líder por término; commit por mayoría', 'Toda escritura pasa por un líder y espera a la mayoría', 'Ongaro y Ousterhout, USENIX ATC (2014); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 10'],
          ['Lease + fencing token', 'Frena al dueño pausado («zombi»)', 'El almacenamiento debe verificar el token', 'Kleppmann, «How to do distributed locking» (2016); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 9'],
          ['etcd / ZooKeeper / KRaft', 'Consenso ya probado en producción', 'Operarlo tiene costo: prefiere uno gestionado', 'Docs de Kubernetes y etcd; anuncio de la versión 4.0 con KRaft (Apache, 2025)'],
          ['Reloj de Lamport / reloj vectorial', 'Ordenar por causa, no por la hora de cada máquina', 'Lamport no detecta concurrencia; el vectorial crece con los nodos', 'Lamport, Communications of the ACM (1978); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 10'],
          ['HLC / TrueTime', 'Marcas que respetan la causa y se parecen a la hora real', 'HLC: reintentos por incertidumbre; TrueTime: GPS, relojes atómicos y commit-wait', 'Kulkarni et al., OPODIS (2014); Corbett et al., OSDI (2012)'],
        ],
      },
      hudPills: [{ label: 'Fórmula', value: 'Mayoría + término + token', tone: 'olive' }],
      nodes: [
        { id: 'api', label: 'Clientes', sublabel: 'Solo hablan con el líder', kind: 'client', x: 110, y: 220, tone: 'amber', status: 'normal' },
        { id: 'leader', label: 'Líder (T8)', sublabel: 'Un líder por término', kind: 'db', x: 330, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'f1', label: 'Seguidor', sublabel: 'Vota y replica', kind: 'db', x: 540, y: 120, tone: 'lavender', status: 'normal' },
        { id: 'f2', label: 'Seguidor', sublabel: 'Otra zona', kind: 'db', x: 660, y: 310, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'leader', type: 'request', label: 'Escritura' },
        { id: 'e2', from: 'leader', to: 'f1', type: 'event', label: 'Replica' },
        { id: 'e3', from: 'leader', to: 'f2', type: 'event', label: 'Replica' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 620, dwellMs: 300, burst: 'ok', parallelWithPrev: true },
      ],
    },
  ],
  references: [
    { title: 'In Search of an Understandable Consensus Algorithm', publisher: 'USENIX ATC (D. Ongaro y J. Ousterhout)', year: 2014, url: 'https://www.usenix.org/conference/atc14/technical-sessions/presentation/ongaro', confidence: 'alta', note: 'Raft: términos, elección con timeout aleatorio y commit por mayoría.' },
    { title: 'etcd FAQ (v3.3)', publisher: 'etcd Docs', year: 2018, url: 'https://etcd.io/docs/v3.3/faq/', confidence: 'alta', note: 'Tamaño del clúster, mayoría y fallos tolerados (3 → 1, 5 → 2).' },
    { title: 'Apache Kafka 4.0.0 Release Announcement', publisher: 'Apache Software Foundation', year: 2025, url: 'https://kafka.apache.org/blog/2025/03/18/apache-kafka-4.0.0-release-announcement/', confidence: 'alta', note: 'Primera versión mayor sin ZooKeeper: KRaft por defecto.' },
    { title: 'October 21 post-incident analysis', publisher: 'GitHub Blog', year: 2018, url: 'https://github.blog/news-insights/company-news/oct21-post-incident-analysis/', confidence: 'media', note: '43 s sin red, primarios promovidos en otra costa y 24 h de degradación.' },
    { title: 'How to do distributed locking', publisher: 'M. Kleppmann', year: 2016, url: 'https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html', confidence: 'media', note: 'Pausas de GC, leases y fencing tokens.' },
    { title: 'Spanner: Google\'s Globally-Distributed Database', publisher: 'USENIX OSDI (J. Corbett et al.)', year: 2012, url: 'https://www.usenix.org/conference/osdi12/technical-sessions/presentation/corbett', confidence: 'alta', note: 'TrueTime: intervalo de incertidumbre de 1 a 7 ms (GPS y relojes atómicos) y commit-wait.' },
    { title: 'Impossibility of Distributed Consensus with One Faulty Process', publisher: 'Journal of the ACM (M. Fischer, N. Lynch y M. Paterson)', year: 1985, url: 'https://groups.csail.mit.edu/tds/papers/Lynch/jacm85.pdf', confidence: 'alta', note: 'Resultado FLP: en una red asíncrona, si un proceso puede caer, no hay acuerdo garantizado.' },
  ],
}

export default lesson
