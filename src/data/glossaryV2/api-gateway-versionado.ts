import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Cambio incompatible': {
      term: 'Cambio incompatible (breaking change)',
      simple:
        'Cambio en una API que rompe a clientes que ya funcionaban: quitar o renombrar un campo, cambiar su tipo, volver obligatorio un parámetro o cambiar un valor por defecto. Exige una versión nueva.',
    },
    'Deprecación': {
      term: 'Deprecación (deprecation)',
      simple:
        'Marcar una versión o función de una API como obsoleta: todavía funciona, pero ya no se recomienda y se retirará. Se anuncia con la cabecera HTTP Deprecation (RFC 9745, 2025).',
    },
    Sunset: {
      term: 'Sunset (cabecera HTTP)',
      simple:
        'Cabecera de respuesta que anuncia la fecha en que un recurso o versión de la API dejará de responder (RFC 8594, 2019). Suele acompañar a Deprecation.',
    },
    BFF: {
      term: 'BFF (Backend for Frontend)',
      simple:
        'Variante del API Gateway con un gateway propio para cada experiencia (web, móvil), mantenido por el equipo de esa interfaz, para darle exactamente las respuestas que necesita.',
    },
  },
  aliases: {
    'cambio incompatible': 'Cambio incompatible',
    'cambios incompatibles': 'Cambio incompatible',
    'Cambios incompatibles': 'Cambio incompatible',
    'breaking change': 'Cambio incompatible',
    'breaking changes': 'Cambio incompatible',
    'deprecación': 'Deprecación',
    'Backend for Frontend': 'BFF',
    'Backends for Frontends': 'BFF',
    'Backends For Frontends': 'BFF',
    'Single Point of Failure': 'SPOF',
    'punto único de falla': 'SPOF',
  },
}

export default ext
