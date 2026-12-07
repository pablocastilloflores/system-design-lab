import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Retry-After': {
      term: 'Retry-After (cabecera HTTP)',
      simple:
        'Cabecera que acompaña a un 429 o un 503 y le dice al cliente cuántos segundos esperar (o hasta qué fecha) antes de volver a intentar. Definida en RFC 9110 (2022).',
    },
    'Tormenta de reintentos': {
      term: 'Tormenta de reintentos (Retry storm)',
      simple:
        'Ola de peticiones repetidas que lanzan muchos clientes a la vez cuando un servidor falla; la carga extra impide que se recupere y puede tumbarlo del todo.',
    },
  },
  aliases: {
    'tormenta de reintentos': 'Tormenta de reintentos',
    'tormentas de reintentos': 'Tormenta de reintentos',
    'retry storm': 'Tormenta de reintentos',
  },
}

export default ext
