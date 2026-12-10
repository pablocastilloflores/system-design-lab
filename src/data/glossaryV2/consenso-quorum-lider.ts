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
        'Almacén clave-valor de código abierto que replica sus datos con Raft. El orquestador de contenedores Kubernetes guarda en él todo su estado; se despliega con 3 o 5 miembros para tolerar 1 o 2 caídas.',
    },
    ZooKeeper: {
      term: 'Apache ZooKeeper',
      simple:
        'Servicio de coordinación (candados, elección de líder, configuración compartida) que mantiene un quórum de servidores con su propio protocolo de consenso, ZAB.',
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
  },
}

export default ext
