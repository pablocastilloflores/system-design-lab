import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Split-brain': {
      term: 'Split-brain (cerebro dividido)',
      simple:
        'Falla en la que dos partes de un sistema replicado creen tener la autoridad (por ejemplo, dos líderes) y aceptan escrituras distintas a la vez. Al volver la red, sus historias ya no se pueden unir sin perder datos.',
    },
    Consenso: {
      term: 'Consenso (distribuido)',
      simple:
        'Que varias máquinas acuerden un único valor (quién es el líder, qué operación va en cada posición del registro) aunque algunas fallen o la red se corte, sin desdecirse jamás.',
    },
    'Quórum': {
      term: 'Quórum',
      simple:
        'Número mínimo de nodos que deben responder para que una operación cuente. Con N copias, si las escrituras esperan a W nodos y las lecturas consultan R, y W + R > N, ambos grupos comparten al menos un nodo con el dato nuevo.',
    },
    Raft: {
      term: 'Raft',
      simple:
        'Algoritmo de consenso (Ongaro y Ousterhout, 2014) diseñado para ser entendible: divide el tiempo en términos con un líder como máximo, elige al líder por mayoría de votos y confirma cada entrada del log cuando la tiene una mayoría.',
    },
    Paxos: {
      term: 'Paxos',
      simple:
        'Familia de algoritmos de consenso de Leslie Lamport, base teórica de muchos sistemas. Es correcto pero famoso por lo difícil de entender e implementar, lo que motivó la creación de Raft.',
    },
    Lease: {
      term: 'Lease (permiso con vencimiento)',
      simple:
        'Candado o liderazgo que vale solo por un tiempo (ej. 10 s) y hay que renovar. Si su dueño muere, vence solo; pero si el dueño se congela más que el lease, puede despertar creyendo que aún lo tiene.',
    },
    'Fencing token': {
      term: 'Fencing token (token de exclusión)',
      simple:
        'Número que crece cada vez que se entrega un candado o liderazgo. El almacenamiento recuerda el mayor que vio y rechaza escrituras con un número menor, así frena a un dueño viejo que despertó tarde.',
    },
    etcd: {
      term: 'etcd',
      simple:
        'Almacén clave-valor de código abierto que replica sus datos con Raft. Kubernetes guarda en él todo el estado del clúster; se despliega con 3 o 5 miembros para tolerar 1 o 2 caídas.',
    },
    ZooKeeper: {
      term: 'Apache ZooKeeper',
      simple:
        'Servicio de coordinación (candados, elección de líder, configuración compartida) que mantiene un quórum de servidores con su propio protocolo de consenso, ZAB.',
    },
    'Reloj de Lamport': {
      term: 'Reloj de Lamport (Lamport timestamp)',
      simple:
        'Contador lógico (Lamport, 1978): cada proceso lo sube en cada evento y lo envía en cada mensaje; quien recibe toma el máximo y suma 1. Si A pudo causar B, el número de A es menor. No mide la hora ni detecta si dos eventos fueron concurrentes.',
    },
    'Reloj vectorial': {
      term: 'Reloj vectorial (vector clock)',
      simple:
        'Lista con un contador por nodo, como [A:2, B:1, C:0]. Comparando dos vectores sabes si un evento pasó antes que otro o si fueron concurrentes (un conflicto real). Su tamaño crece con el número de nodos.',
    },
    TrueTime: {
      term: 'TrueTime (Spanner)',
      simple:
        'Servicio de tiempo de Google Spanner (2012) que devuelve un intervalo [más temprano, más tarde] con la hora real garantizada dentro. Usa GPS y relojes atómicos; la incertidumbre ronda unos pocos milisegundos (1 a 7 ms en el artículo original).',
    },
    'Commit-wait': {
      term: 'Commit-wait (espera de confirmación)',
      simple:
        'Regla de Spanner: antes de hacer visible una transacción, espera a que TrueTime garantice que su marca de tiempo ya pasó. Cuesta unos milisegundos por escritura y hace que el orden de las marcas coincida con el orden real.',
    },
    HLC: {
      term: 'HLC (Hybrid Logical Clock, reloj lógico híbrido)',
      simple:
        'Marca de tiempo (Kulkarni et al., 2014) que combina la hora física de NTP con un contador lógico: respeta el orden causal como un reloj de Lamport y se mantiene cerca de la hora real. Cabe en 64 bits; la usa CockroachDB.',
    },
  },
  aliases: {
    'split-brain': 'Split-brain',
    'cerebro dividido': 'Split-brain',
    consenso: 'Consenso',
    'quórum': 'Quórum',
    'quórums': 'Quórum',
    Quorum: 'Quórum',
    quorum: 'Quórum',
    lease: 'Lease',
    leases: 'Lease',
    Leases: 'Lease',
    'fencing token': 'Fencing token',
    'fencing tokens': 'Fencing token',
    'Fencing tokens': 'Fencing token',
    'reloj de Lamport': 'Reloj de Lamport',
    'relojes de Lamport': 'Reloj de Lamport',
    'Relojes de Lamport': 'Reloj de Lamport',
    'reloj vectorial': 'Reloj vectorial',
    'relojes vectoriales': 'Reloj vectorial',
    'Relojes vectoriales': 'Reloj vectorial',
    'vector clock': 'Reloj vectorial',
    'commit-wait': 'Commit-wait',
    'Hybrid Logical Clock': 'HLC',
    'reloj lógico híbrido': 'HLC',
  },
}

export default ext
