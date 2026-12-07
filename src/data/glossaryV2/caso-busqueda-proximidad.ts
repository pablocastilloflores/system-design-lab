import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Índice geoespacial': {
      term: 'Índice geoespacial (spatial index)',
      simple:
        'Índice pensado para preguntas en dos dimensiones («qué hay a menos de 2 km de este punto»). En vez de ordenar por una sola columna, agrupa puntos cercanos: por celdas de una rejilla o por rectángulos que los envuelven, como el índice GiST de PostGIS.',
    },
    Geohash: {
      term: 'Geohash',
      simple:
        'Forma de convertir latitud y longitud en un texto corto (por ejemplo, 5 caracteres en base 32) que identifica una celda del mapa. Cada carácter extra divide la celda en 32 más pequeñas, y los puntos cercanos suelen compartir prefijo (no siempre: en los bordes de celda, no).',
    },
    Quadtree: {
      term: 'Quadtree (árbol de cuadrantes)',
      simple:
        'Árbol que parte el mapa en 4 cuadrantes y vuelve a partir solo los que tienen demasiados puntos. Así quedan celdas pequeñas donde hay mucha densidad (el centro de una ciudad) y grandes donde hay poca.',
    },
    H3: {
      term: 'H3 (índice hexagonal de Uber)',
      simple:
        'Sistema de código abierto creado por Uber que cubre el planeta con celdas hexagonales en 16 resoluciones; cada resolución tiene celdas de ~1/7 del área de la anterior. Todos los vecinos de un hexágono están a la misma distancia de su centro.',
    },
  },
  aliases: {
    'spatial index': 'Índice geoespacial',
    'índice geoespacial': 'Índice geoespacial',
    'índices geoespaciales': 'Índice geoespacial',
    geohash: 'Geohash',
    geohashes: 'Geohash',
    quadtree: 'Quadtree',
    quadtrees: 'Quadtree',
    'árbol de cuadrantes': 'Quadtree',
  },
}

export default ext
