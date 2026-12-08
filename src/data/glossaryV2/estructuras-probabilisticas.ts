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
  },
}

export default ext
