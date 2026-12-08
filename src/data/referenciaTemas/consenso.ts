import type { ReferenceSection } from '../referenceTables'

/**
 * Tabla de referencia del tema «Consenso, quórum y elección de líder» (lección `consenso-quorum-lider`).
 * Fuentes (las mismas que cita la lección; verificadas en diciembre de 2026):
 * - D. Ongaro y J. Ousterhout, «In Search of an Understandable Consensus Algorithm», USENIX ATC (2014):
 *   términos con a lo sumo un líder, elección por mayoría con timeout aleatorio, commit cuando la mayoría tiene la entrada.
 *   https://www.usenix.org/conference/atc14/technical-sessions/presentation/ongaro
 * - etcd FAQ (v3.3, 2018): 3 miembros toleran 1 caída, 5 toleran 2, 4 toleran 1. https://etcd.io/docs/v3.3/faq/
 * - M. Kleppmann, «How to do distributed locking» (2016): lease, pausa de GC, tokens 33/34; con ZooKeeper, el zxid
 *   o la versión del znode sirven como fencing token. https://martin.kleppmann.com/2016/02/08/how-to-do-distributed-locking.html
 * - M. Kleppmann, DDIA cap. 5 (2017) / Kleppmann y Riccomini, DDIA 2.ª ed. cap. 6 (2026): W + R > N no basta solo.
 * - GitHub, «October 21 post-incident analysis» (2018): split-brain tras 43 s de corte.
 * - Apache Kafka 4.0.0 (2025): KRaft por defecto, sin ZooKeeper.
 */
const section: ReferenceSection = {
  id: 'consenso-quorum-lider-ref',
  category: 'Consenso y coordinación',
  title: '14. Consenso: quórum, Raft, leases y fencing tokens',
  subtitle: 'Fuentes principales: artículo de Raft (Ongaro y Ousterhout, USENIX ATC 2014) y Kleppmann (2016).',
  headers: ['Pieza', 'Qué resuelve / cuándo usarla', 'Regla práctica o trampa típica'],
  rows: [
    {
      term: 'Split-brain',
      brief: 'Dos nodos creen ser el líder y ambos aceptan escrituras distintas sobre los mismos datos.',
      cells: [
        'Es el fallo a evitar: aparece con failover por timeout sin mayoría (GitHub, 2018)',
        'Al volver la red no hay versión correcta: ambas historias tienen escrituras que la otra no',
      ],
    },
    {
      term: 'Quórum de mayoría',
      brief: 'Más de la mitad de los N nodos debe responder para que una decisión cuente.',
      cells: [
        'Dos mayorías siempre se tocan: solo un lado de una red partida puede avanzar',
        'Usa N impar: 3 toleran 1 caída, 5 toleran 2; con 4 sigues tolerando 1 y con 2, ninguna',
      ],
    },
    {
      term: 'W + R > N',
      brief: 'Con N copias, las escrituras esperan a W nodos y las lecturas consultan R; si suman más que N, se cruzan.',
      cells: [
        'N = 3, W = 2, R = 2: al menos un nodo leído tiene la última escritura confirmada',
        'No basta solo: con escrituras concurrentes o quórum «flexible» aún lees valores viejos',
      ],
    },
    {
      term: 'Raft: líder y término',
      brief: 'Algoritmo de consenso donde el tiempo se divide en términos numerados, cada uno con a lo sumo un líder.',
      cells: [
        'Sin latidos del líder, un seguidor sube el término y pide votos; gana quien junta mayoría',
        'Un voto por servidor y término; el timeout aleatorio (150-300 ms en el artículo) evita empates',
      ],
    },
    {
      term: 'Raft: log y commit',
      brief: 'El líder copia cada operación a los seguidores y la confirma cuando una mayoría la tiene.',
      cells: [
        'Un líder viejo en la minoría no confirma nada; al ver un término mayor pasa a seguidor',
        'Cada escritura pasa por un solo líder y espera a la mayoría: es el costo de no perder datos',
      ],
    },
    {
      term: 'Lease',
      brief: 'Permiso con vencimiento («eres el líder durante 10 s») que su dueño debe renovar a tiempo.',
      cells: [
        'Si el dueño muere, el permiso vence solo y otro puede tomarlo sin intervención humana',
        'Una pausa de GC más larga que el lease deja a un «zombi» que cree seguir siendo el dueño',
      ],
    },
    {
      term: 'Fencing token',
      brief: 'Número que crece cada vez que se entrega el permiso; el almacenamiento rechaza los menores.',
      cells: [
        'Frena al zombi: si ya se vio el token 34, una escritura con el 33 se rechaza',
        'Lo verifica el almacenamiento, no el cliente; en Raft el número de término cumple ese papel',
      ],
    },
    {
      term: 'etcd / ZooKeeper',
      brief: 'Servicios de coordinación replicados por consenso: etcd usa Raft y ZooKeeper su protocolo ZAB.',
      cells: [
        'Elección de líder, candados y configuración: Kubernetes en etcd, Patroni para PostgreSQL',
        'Úsalos, no implementes Raft; en ZooKeeper, el zxid o la versión del znode sirven de token',
      ],
    },
  ],
}

export default section
