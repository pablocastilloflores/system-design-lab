import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Tokenización': {
      term: 'Tokenización (en búsqueda de texto)',
      simple:
        'Preparar un texto para indexarlo: cortarlo en palabras (tokens), pasarlas a minúsculas, quitar palabras vacías («el», «de») y reducir cada una a su raíz. La consulta pasa por el mismo proceso.',
    },
    BM25: {
      term: 'BM25 (Okapi BM25)',
      simple:
        'Fórmula clásica de relevancia para ordenar resultados de búsqueda: suma más por palabras raras (IDF), pone techo a las repeticiones y corrige por el largo del documento.',
    },
  },
  aliases: {
    'tokenización': 'Tokenización',
    'inverted index': 'Índice Invertido',
    'Inverted Index': 'Índice Invertido',
    'índice invertido': 'Índice Invertido',
  },
}

export default ext
