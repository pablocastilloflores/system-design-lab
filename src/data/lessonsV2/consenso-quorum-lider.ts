import type { Lesson } from '../types'

/**
 * Módulo 04 · Almacenamiento — lección NUEVA: consenso, quórum y elección de líder.
 * Se ubica justo después de `replicacion-sharding-cap` y antes de `newsql-sql-distribuido`.
 * Centrada en quórum, Raft y fencing: los relojes lógicos (Lamport, vectoriales, HLC, TrueTime) se enseñan en
 * `newsql-sql-distribuido`, donde se usan. Kubernetes aún no se enseñó (y «orquestador» y «contenedor» son términos de lecciones posteriores): se nombra como «la plataforma que arranca y vigila tus servicios, que verás en Despliegue».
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
    'Dos servidores creen ser el líder y ambos aceptan escrituras: el split-brain. Por qué ponerse de acuerdo por red es difícil, cómo el quórum (W + R > N) y Raft lo resuelven con mayorías, términos y un log replicado, y cómo leases y fencing tokens frenan al líder «zombi».',
  durationMin: 14,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: ['replicacion-sharding-cap'],
  introducesTerms: ['Split-brain', 'Consenso', 'Quórum', 'Raft', 'Paxos', 'Lease', 'Fencing token', 'etcd', 'ZooKeeper'],
  relatedChallengeIds: ['reto-replication-lag', 'reto-az-sesiones'],
  youWillLearn: [
    'Qué es el split-brain y por qué un failover automático ingenuo puede crear dos líderes',
    'Por qué el acuerdo entre máquinas es difícil: red asíncrona, relojes poco fiables y pausas de proceso',
    'Cómo leer la regla de quórum W + R > N y por qué los clústeres usan 3 o 5 nodos',
    'Cómo elige líder y replica su log Raft (términos, votos, mayoría) y por qué se diseñó para ser entendible',
    'Para qué sirven los leases y los fencing tokens, y cuándo NO necesitas consenso propio',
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
        'En la lección anterior, la base de datos de tu plataforma de cursos quedó con un líder y varias réplicas: todas las escrituras van a ese único líder. Para que las matrículas no se detengan si cae, configuras failover automático: si una réplica deja de recibir noticias del líder durante unos segundos, se promueve a sí misma como nueva líder.',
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
        'Por eso los algoritmos reales usan timeouts solo para avanzar (por ejemplo, para llamar a una nueva elección), nunca para decidir qué es cierto: si dudan, esperan en vez de equivocarse.',
      ],
      callout: {
        kind: 'idea',
        title: 'Para saber más',
        text: 'Fischer, Lynch y Paterson (1985) demostraron que, si los mensajes pueden tardar sin límite y un solo proceso puede caer, ningún algoritmo determinista garantiza llegar siempre a un acuerdo. Es la razón teórica de la regla anterior.',
      },
      why: 'Muchos sistemas se diseñaron como si la red no fallara. Peter Bailis y Kyle Kingsbury reunieron en «The Network is Reliable» (ACM Queue, 2014) incidentes reales de particiones de red, enlaces caídos y pausas largas en centros de datos y nubes públicas, algunos con datos perdidos o inconsistentes. Esos casos muestran que la duda entre «lento» y «muerto» no es teórica: ocurre en producción.',
      commonMistake:
        'Decidir quién manda o qué escritura «ganó» comparando la hora del reloj de cada servidor. Un reloj adelantado o una pausa larga basta para que el servidor equivocado crea tener la razón. Cómo ordenar eventos sin fiarse de la hora de cada máquina lo verás en la lección siguiente, sobre bases SQL repartidas en muchas máquinas.',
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
        'etcd es un almacén clave-valor que replica sus datos con Raft. Lo usan las herramientas que necesitan un registro central que no mienta; por ejemplo, la plataforma que arranca y vigila tus servicios en producción, que verás en Despliegue, guarda ahí todo su estado. Por eso etcd se monta con 3 o 5 miembros, nunca con 2.',
        'ZooKeeper es el veterano: un servicio de coordinación (candados, elección de líder, configuración) que usa su propio protocolo de consenso, ZAB. Durante años, el broker de eventos que estudiarás en Arquitectura dependió de él; desde su versión 4.0 (marzo de 2025) ya no lo necesita y usa KRaft, su propio quórum basado en Raft.',
        'Herramientas como Patroni hacen lo mismo con PostgreSQL: usan etcd, Consul o ZooKeeper para decidir quién es el primario, en vez de que cada servidor se autopromueva por su cuenta. Es exactamente la pieza que faltaba en el failover ingenuo del paso 1.',
      ],
      why: 'Mike Burrows explicó en el paper de Chubby (OSDI 2006) por qué Google ofreció un servicio de candados en vez de una biblioteca de Paxos: sus desarrolladores a veces no planeaban la alta disponibilidad desde el inicio, un candado conserva la estructura del programa y es una interfaz que ya conocen. GFS y Bigtable lo usaban para elegir a su servidor maestro. etcd y ZooKeeper ofrecen hoy esa misma pieza.',
      whenNotToUse:
        'No implementes Raft ni Paxos para tu aplicación: los errores aparecen solo bajo fallas raras y cuestan datos. Si necesitas una base de datos con failover, usa un servicio gestionado con alta disponibilidad; si necesitas un candado, prueba primero un bloqueo de fila en tu base de datos. Y recuerda el costo: cada escritura espera a la mayoría y todas pasan por un solo líder.',
      infoCard: {
        title: 'Consenso que ya corre bajo tus pies',
        rows: [
          { label: 'Plataforma de despliegue', value: 'Guarda su estado en etcd (Raft)', highlight: 'good' },
          { label: 'Broker de eventos', value: 'Apache Kafka 4.0: KRaft, sin ZooKeeper', highlight: 'good' },
          { label: 'PostgreSQL HA', value: 'Patroni + etcd/Consul/ZooKeeper', highlight: 'good' },
          { label: 'Tu app', value: 'Úsalo, no lo implementes', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'etcd', value: 'Raft · 3 o 5 miembros', tone: 'blue' },
        { label: 'Regla', value: 'Usa uno gestionado', tone: 'olive' },
      ],
      diagramNote: 'La plataforma de despliegue escribe su estado en un clúster de 3 miembros de etcd; cada cambio necesita mayoría',
      changedNodeIds: ['etcd'],
      nodes: [
        { id: 'k8s', label: 'Plataforma', sublabel: 'Guarda su estado', kind: 'api', x: 130, y: 220, tone: 'blue', status: 'normal' },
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
            role: 'Almacén clave-valor replicado con Raft donde la plataforma de despliegue guarda todo su estado.',
            analogy: 'El libro de actas de un comité: nada queda escrito sin la firma de la mayoría.',
          },
        },
        {
          id: 'kraft',
          label: 'KRaft',
          sublabel: 'Broker de eventos',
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
      id: 'cns-9',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: mayorías, términos y tokens contra el split-brain',
      paragraphs: [
        'Un failover que decide por timeout sin mayoría puede crear dos líderes. El consenso lo evita con quórums de mayoría (número impar de nodos), un líder por término y escrituras confirmadas solo cuando la mayoría las tiene. Para candados con vencimiento, exige fencing tokens. Y casi siempre, usa un sistema que ya lo resuelve.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes tener una base de datos con líder que sobrevive a caídas y cortes de red sin mentir. Lo que falta: la plataforma crece tanto que un solo líder ya no aguanta todas las escrituras, y repartir los datos a mano te quita las transacciones de siempre. La siguiente lección muestra bases SQL que reparten sus datos en muchos grupos de consenso pequeños, y cómo ordenan eventos sin fiarse de la hora de cada máquina.',
      },
      recapTable: {
        headers: ['Pieza', 'Qué resuelve', 'Límite o costo', 'Fuente'],
        rows: [
          ['Failover por timeout sin mayoría', 'Nada: puede crear split-brain', 'Dos historias imposibles de unir', 'GitHub, «October 21 post-incident analysis» (2018)'],
          ['Quórum W + R > N', 'La lectura ve la última escritura confirmada', 'No basta con escrituras concurrentes', 'Kleppmann, DDIA cap. 5 (2017); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 6'],
          ['Mayoría con N impar', 'Solo un lado de la partición avanza', '3 nodos toleran 1 caída; 5 toleran 2', 'etcd FAQ'],
          ['Raft', 'Un líder por término; commit por mayoría', 'Toda escritura pasa por un líder y espera a la mayoría', 'Ongaro y Ousterhout, USENIX ATC (2014); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 10'],
          ['Lease + fencing token', 'Frena al dueño pausado («zombi»)', 'El almacenamiento debe verificar el token', 'Kleppmann, «How to do distributed locking» (2016); Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 9'],
          ['etcd / ZooKeeper / KRaft', 'Consenso ya probado en producción', 'Operarlo tiene costo: prefiere uno gestionado', 'Docs de etcd; anuncio de la versión 4.0 con KRaft (Apache, 2025)'],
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
    { title: 'Impossibility of Distributed Consensus with One Faulty Process', publisher: 'Journal of the ACM (M. Fischer, N. Lynch y M. Paterson)', year: 1985, url: 'https://groups.csail.mit.edu/tds/papers/Lynch/jacm85.pdf', confidence: 'alta', note: 'Resultado FLP: en una red asíncrona, si un proceso puede caer, no hay acuerdo garantizado.' },
  ],
}

export default lesson
