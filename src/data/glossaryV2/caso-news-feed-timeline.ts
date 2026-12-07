import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Fanout-on-write': {
      term: 'Fanout-on-write (empujar al publicar)',
      simple:
        'Al publicar, copiar el id del post en el timeline precalculado de cada seguidor. Leer el feed es barato; publicar cuesta tantas escrituras como seguidores tenga el autor.',
    },
    'Fanout-on-read': {
      term: 'Fanout-on-read (jalar al leer)',
      simple:
        'No precalcular nada: al abrir el feed, buscar los posts recientes de cada cuenta que sigues y mezclarlos. Publicar es barato; cada lectura hace muchas consultas.',
    },
    'Paginación por cursor': {
      term: 'Paginación por cursor',
      simple:
        'Pedir «los siguientes N después de este punto» (por ejemplo, posts con id menor que X) en vez de «sáltate N filas» (OFFSET). La página no se mueve aunque entre contenido nuevo.',
    },
    Tombstone: {
      term: 'Tombstone (lápida de borrado)',
      simple:
        'Marca que dice «este dato fue borrado» en lugar de eliminarlo físicamente al instante. Permite que cachés, réplicas y reintentos tardíos sepan que no deben volver a mostrarlo.',
    },
  },
  aliases: {
    'fanout-on-write': 'Fanout-on-write',
    'fanout-on-read': 'Fanout-on-read',
    'paginación por cursor': 'Paginación por cursor',
    tombstone: 'Tombstone',
    'lápida': 'Tombstone',
    'lápidas': 'Tombstone',
  },
}

export default ext
