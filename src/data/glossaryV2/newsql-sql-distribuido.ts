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
  },
  aliases: {
    'transacción distribuida': 'Transacción distribuida',
    'transacciones distribuidas': 'Transacción distribuida',
    'Transacciones distribuidas': 'Transacción distribuida',
    'SQL distribuido': 'NewSQL',
    'rango replicado': 'Rango replicado',
    'rangos replicados': 'Rango replicado',
    'Rangos replicados': 'Rango replicado',
  },
}

export default ext
