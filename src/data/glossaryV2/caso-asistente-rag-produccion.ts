import type { GlossaryExtension } from '../glossary'

/** Términos nuevos del caso v2 «HLD/LLD · Asistente RAG en producción» (módulo 09). */
const ext: GlossaryExtension = {
  entries: {
    HNSW: {
      term: 'HNSW (Hierarchical Navigable Small World)',
      simple:
        'Índice para buscar vectores parecidos sin compararlos todos: un grafo por capas donde cada vector apunta a sus vecinos cercanos. Es rápido pero aproximado y ocupa memoria extra además de los vectores.',
    },
    'Alias de índice': {
      term: 'Alias de índice',
      simple:
        'Nombre estable (por ejemplo, rag_live) que apunta a un índice físico concreto (chunks_v7). Las consultas usan siempre el alias; cambiarlo a chunks_v8 es atómico y permite re-indexar sin caída y volver atrás.',
    },
    'Cuantización': {
      term: 'Cuantización (de vectores)',
      simple:
        'Guardar cada número del vector con menos bits (por ejemplo, de float32 a int8) para que el índice ocupe menos memoria, a cambio de algo de precisión que se recupera reordenando los mejores resultados con los vectores originales.',
    },
  },
  aliases: {
    'alias de índice': 'Alias de índice',
    'alias del índice': 'Alias de índice',
    'cuantización': 'Cuantización',
    Quantization: 'Cuantización',
  },
}

export default ext
