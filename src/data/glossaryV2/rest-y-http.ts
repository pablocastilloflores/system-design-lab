import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Idempotency-Key': {
      term: 'Idempotency-Key (clave de idempotencia)',
      simple:
        'Cabecera HTTP con una clave única que el cliente crea una vez por intención (por ejemplo, un pago) y repite en cada reintento. El servidor la recuerda y, si llega otra vez, devuelve la respuesta guardada sin repetir la operación.',
    },
    'Cache-Control': {
      term: 'Cache-Control (cabecera HTTP)',
      simple:
        'Cabecera con la que el servidor dice si una respuesta puede guardarse y reutilizarse, quién puede hacerlo y por cuánto tiempo (max-age, no-cache, no-store, private). La define RFC 9111 (2022).',
    },
    ETag: {
      term: 'ETag (etiqueta de entidad)',
      simple:
        'Huella de una versión concreta de una respuesta. El cliente la devuelve en If-None-Match y, si nada cambió, el servidor contesta 304 Not Modified sin volver a enviar el contenido.',
    },
  },
  aliases: {
    ETags: 'ETag',
  },
}

export default ext
