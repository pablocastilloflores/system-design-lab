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
    'Consistencia causal': {
      term: 'Consistencia causal (causal consistency)',
      simple:
        'Modelo de consistencia en el que, si una operación pudo influir en otra (una pregunta y su respuesta), todos las ven en ese orden; las operaciones independientes pueden verse en órdenes distintos. Más débil que la linealizabilidad, pero sigue respondiendo durante una partición si el cliente no cambia de servidor.',
    },
    'Garantías de sesión': {
      term: 'Garantías de sesión (session guarantees)',
      simple:
        'Promesas que valen para cada usuario o sesión, no para todo el sistema (Terry et al., 1994). Las más usadas: Read-Your-Writes (ves lo que tú escribiste) y lecturas monótonas (tus lecturas no van hacia atrás). Son baratas: basta recordar qué escribió o leyó cada usuario.',
    },
    'Lecturas monótonas': {
      term: 'Lecturas monótonas (monotonic reads)',
      simple:
        'Garantía de sesión: si ya leíste un dato en cierta versión, tus lecturas siguientes nunca devuelven una versión más vieja. Se logra, por ejemplo, enviando siempre las lecturas de un usuario a la misma réplica.',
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
    'consistencia causal': 'Consistencia causal',
    'causal consistency': 'Consistencia causal',
    'garantías de sesión': 'Garantías de sesión',
    'garantía de sesión': 'Garantías de sesión',
    'Garantía de sesión': 'Garantías de sesión',
    'session guarantees': 'Garantías de sesión',
    'lecturas monótonas': 'Lecturas monótonas',
    'lectura monótona': 'Lecturas monótonas',
    'monotonic reads': 'Lecturas monótonas',
  },
}

export default ext
