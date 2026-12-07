import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Short polling': {
      term: 'Short polling (sondeo corto)',
      simple:
        'El cliente pregunta cada pocos segundos «¿hay algo nuevo?» con una petición HTTP normal. Es lo más simple, pero casi todas las respuestas llegan vacías y el aviso se retrasa hasta un intervalo completo.',
    },
    'Long polling': {
      term: 'Long polling (sondeo largo)',
      simple:
        'El cliente pregunta y el servidor NO responde hasta tener algo nuevo (o hasta un tiempo límite, ~30 s); al recibir la respuesta, el cliente vuelve a preguntar de inmediato. Descrito en RFC 6202 (2011).',
    },
  },
  aliases: {
    'short polling': 'Short polling',
    'Short Polling': 'Short polling',
    'long polling': 'Long polling',
    'Long Polling': 'Long polling',
  },
}

export default ext
