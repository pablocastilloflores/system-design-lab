import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Transacción distribuida': {
      term: 'Transacción distribuida',
      simple:
        'Transacción que modifica datos guardados en máquinas distintas (shards, rangos o sistemas) y aun así debe ser atómica: o se aplican todos los cambios o ninguno. Coordinarla cuesta mensajes extra entre las máquinas.',
    },
    NewSQL: {
      term: 'NewSQL (SQL distribuido)',
      simple:
        'Familia de bases de datos relacionales que ofrecen SQL y transacciones ACID pero reparten y replican los datos entre muchos nodos para escalar las escrituras agregando máquinas. Ejemplos: Spanner, CockroachDB, YugabyteDB, TiDB y Aurora DSQL.',
    },
    'Rango replicado': {
      term: 'Rango replicado (range)',
      simple:
        'Trozo contiguo de claves primarias ordenadas (por ejemplo, de la cuenta 0001 a la 3999) que una base SQL distribuida guarda en varias copias, normalmente 3, que forman su propio grupo de consenso (Raft o Paxos). Si crece demasiado, se parte en dos.',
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
    'transacción distribuida': 'Transacción distribuida',
    'transacciones distribuidas': 'Transacción distribuida',
    'Transacciones distribuidas': 'Transacción distribuida',
    'SQL distribuido': 'NewSQL',
    'rango replicado': 'Rango replicado',
    'rangos replicados': 'Rango replicado',
    'Rangos replicados': 'Rango replicado',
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
