import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Consistencia eventual': {
      term: 'Consistencia eventual (eventual consistency)',
      simple:
        'Promesa de que, si dejan de llegar escrituras, todas las copias de un dato terminarán coincidiendo. Mientras tanto, una copia puede devolver un valor viejo.',
    },
    'Clave de partición': {
      term: 'Clave de partición (shard key)',
      simple:
        'La columna que decide en qué shard vive cada fila (ej. user_id). Una buena clave reparte la carga parejo y mantiene juntas las filas que se consultan juntas.',
    },
    'Shard caliente': {
      term: 'Shard caliente (hot shard)',
      simple:
        'Un shard que recibe mucho más tráfico que los demás, por una mala clave de partición o por una sola clave viral. Agregar shards no lo alivia; ayudan la caché o partir esa clave.',
    },
    'Nodo virtual': {
      term: 'Nodo virtual (vnode)',
      simple:
        'Cada uno de los muchos puntos que ocupa un mismo servidor en el anillo de consistent hashing. Reparten la carga más parejo y, si un servidor cae, su parte se reparte entre muchos.',
    },
    LSN: {
      term: 'LSN (Log Sequence Number)',
      simple:
        'Posición en el registro WAL de PostgreSQL: un número que solo crece con cada cambio. Comparar el LSN del líder con el de una réplica dice si esa réplica ya aplicó una escritura.',
    },
    PACELC: {
      term: 'PACELC',
      simple:
        'Extensión de CAP (Abadi, 2012): si hay Partición, eliges entre disponibilidad (A) y consistencia (C); si no (Else), entre Latencia (L) y consistencia (C).',
    },
  },
  aliases: {
    'consistencia eventual': 'Consistencia eventual',
    'eventual consistency': 'Consistencia eventual',
    'clave de partición': 'Clave de partición',
    'claves de partición': 'Clave de partición',
    'shard caliente': 'Shard caliente',
    'shards calientes': 'Shard caliente',
    'Shards calientes': 'Shard caliente',
    'hot shard': 'Shard caliente',
    'nodo virtual': 'Nodo virtual',
    'nodos virtuales': 'Nodo virtual',
    'Nodos virtuales': 'Nodo virtual',
    vnodes: 'Nodo virtual',
    linealizabilidad: 'Linearizability',
    'consistent hashing': 'Consistent Hashing',
    'Log Sequence Number': 'LSN',
  },
}

export default ext
