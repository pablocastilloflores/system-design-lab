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
    WAL: {
      term: 'WAL (Write-Ahead Log, registro de escritura anticipada)',
      simple:
        'Registro secuencial en disco donde la base de datos anota cada cambio ANTES de aplicarlo a sus archivos. Tras un apagón lo relee y rehace lo confirmado; las réplicas y el CDC también lo leen.',
    },
    'Actualización perdida': {
      term: 'Actualización perdida (lost update)',
      simple:
        'Dos transacciones leen el mismo valor, lo modifican en el código y lo escriben: el segundo cambio pisa al primero. Se evita con un UPDATE atómico (saldo = saldo + 10), SELECT … FOR UPDATE o Repeatable Read.',
    },
    'Write skew': {
      term: 'Write skew (sesgo de escritura)',
      simple:
        'Dos transacciones leen el mismo conjunto, cada una decide que una regla se cumple y escriben filas distintas: juntas la rompen (más entradas de las permitidas). Lo evita Serializable o bloquear una fila común.',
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
    'Árbol LSM': {
      term: 'Árbol LSM (log-structured merge tree)',
      simple:
        'Forma de guardar datos que junta las escrituras en memoria y las vuelca a disco como archivos ordenados que no se modifican (SSTables); de fondo los fusiona (compactación). Escribe muy rápido; leer puede tocar varios archivos. Lo usan RocksDB, Cassandra y ScyllaDB.',
    },
    SSTable: {
      term: 'SSTable (Sorted String Table)',
      simple:
        'Archivo en disco con pares clave-valor ordenados por clave que nunca se modifica después de escribirse. Un árbol LSM tiene muchas y las fusiona con el tiempo; cada una suele llevar su propio filtro de Bloom.',
    },
    'Amplificación de escritura': {
      term: 'Amplificación de escritura (write amplification)',
      simple:
        'Cuántos bytes escribe el motor en disco por cada byte que escribe tu app. Sus pares: amplificación de lectura (lecturas de disco por consulta) y de espacio (tamaño en disco frente al de los datos). Bajar una suele subir otra.',
    },
  },
  aliases: {
    'full table scan': 'Full Table Scan',
    'nivel de aislamiento': 'Nivel de aislamiento',
    'niveles de aislamiento': 'Nivel de aislamiento',
    'Niveles de aislamiento': 'Nivel de aislamiento',
    'Write-Ahead Log': 'WAL',
    'write-ahead log': 'WAL',
    'lost update': 'Actualización perdida',
    'Lost update': 'Actualización perdida',
    'actualización perdida': 'Actualización perdida',
    'actualizaciones perdidas': 'Actualización perdida',
    'write skew': 'Write skew',
    'bloqueo pesimista': 'Bloqueo pesimista',
    'bloqueo optimista': 'Bloqueo optimista',
    invariante: 'Invariante',
    invariantes: 'Invariante',
    LSM: 'Árbol LSM',
    'árbol LSM': 'Árbol LSM',
    'árboles LSM': 'Árbol LSM',
    SSTables: 'SSTable',
    'amplificación de escritura': 'Amplificación de escritura',
    'write amplification': 'Amplificación de escritura',
  },
}

export default ext
