import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Full Table Scan': {
      term: 'Full Table Scan (escaneo completo)',
      simple:
        'Cuando la base de datos lee TODAS las filas de una tabla para responder una consulta porque no tiene un índice útil. En EXPLAIN de PostgreSQL aparece como «Seq Scan».',
    },
    'Nivel de aislamiento': {
      term: 'Nivel de aislamiento (isolation level)',
      simple:
        'Cuánto se «ven» entre sí las transacciones simultáneas. En PostgreSQL: Read Committed (por defecto), Repeatable Read y Serializable; más alto = menos anomalías, más esperas o reintentos.',
    },
    'Bloqueo pesimista': {
      term: 'Bloqueo pesimista (pessimistic locking)',
      simple:
        'Tomar un candado sobre la fila ANTES de decidir (SELECT … FOR UPDATE), para que nadie más la cambie mientras tanto. Seguro, pero los demás esperan.',
    },
    'Bloqueo optimista': {
      term: 'Bloqueo optimista (optimistic locking)',
      simple:
        'No bloquear al leer y verificar al escribir que la fila no cambió (WHERE version = 7). Si cambió, se actualizan 0 filas y se reintenta o se responde 409.',
    },
  },
  aliases: {
    'full table scan': 'Full Table Scan',
    'nivel de aislamiento': 'Nivel de aislamiento',
    'niveles de aislamiento': 'Nivel de aislamiento',
    'Niveles de aislamiento': 'Nivel de aislamiento',
    'bloqueo pesimista': 'Bloqueo pesimista',
    'bloqueo optimista': 'Bloqueo optimista',
    invariante: 'Invariante',
    invariantes: 'Invariante',
  },
}

export default ext
