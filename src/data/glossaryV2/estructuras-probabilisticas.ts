import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Filtro de Bloom': {
      term: 'Filtro de Bloom (Bloom filter)',
      simple:
        'Arreglo de bits más k funciones hash que responde «¿este elemento está en el conjunto?» con muy poca memoria. Si dice «no», es seguro; si dice «quizá», puede equivocarse (falso positivo). En su forma básica no permite borrar.',
    },
    'Falso positivo': {
      term: 'Falso positivo',
      simple:
        'Cuando una prueba dice «sí» y la respuesta real es «no». En un Filtro de Bloom: el filtro dice «quizá está», pero el elemento nunca se agregó. Se acota eligiendo bien la memoria, no se elimina.',
    },
    HyperLogLog: {
      term: 'HyperLogLog (HLL)',
      simple:
        'Estructura que estima cuántos elementos DISTINTOS viste (visitantes únicos, búsquedas únicas) con memoria fija y pequeña. Su error estándar es de unos 1.04/√m con m registros; Redis la ofrece con PFADD y PFCOUNT.',
    },
    'Count-Min Sketch': {
      term: 'Count-Min Sketch',
      simple:
        'Tabla fija de contadores (d filas × w columnas, un hash por fila) que estima cuántas veces apareció cada elemento. Nunca cuenta de menos; puede contar de más, con un margen acotado proporcional al total de eventos. Útil para encontrar los más frecuentes.',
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
    'filtro de Bloom': 'Filtro de Bloom',
    'filtros de Bloom': 'Filtro de Bloom',
    'Filtros de Bloom': 'Filtro de Bloom',
    'Bloom filter': 'Filtro de Bloom',
    'Bloom filters': 'Filtro de Bloom',
    'falso positivo': 'Falso positivo',
    'falsos positivos': 'Falso positivo',
    'Falsos positivos': 'Falso positivo',
    HLL: 'HyperLogLog',
    'count-min sketch': 'Count-Min Sketch',
    LSM: 'Árbol LSM',
    'árbol LSM': 'Árbol LSM',
    'árboles LSM': 'Árbol LSM',
    SSTables: 'SSTable',
    'amplificación de escritura': 'Amplificación de escritura',
    'write amplification': 'Amplificación de escritura',
  },
}

export default ext
