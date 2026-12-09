import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Snowflake ID': {
      term: 'Snowflake ID',
      simple:
        'Identificador de 64 bits que combina marca de tiempo, número de máquina y un contador. Cada máquina genera IDs únicos y aproximadamente ordenados por tiempo sin preguntarle a nadie (Twitter, 2010): los relojes de las máquinas no coinciden del todo.',
    },
    'Caché negativa': {
      term: 'Caché negativa (negative caching)',
      simple:
        'Guardar en caché, con un TTL corto, que algo NO existe (ej. «el código zzzzzz no está»). Evita que búsquedas repetidas de cosas inexistentes lleguen a la base de datos.',
    },
  },
  aliases: {
    Snowflake: 'Snowflake ID',
    'caché negativa': 'Caché negativa',
    'negative caching': 'Caché negativa',
  },
}

export default ext
