import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    Salt: {
      term: 'Salt (sal criptográfica)',
      simple:
        'Valor aleatorio y único por usuario que se mezcla con la contraseña antes de calcular el hash. No es secreto: evita que dos claves iguales den la misma huella y anula las tablas precalculadas.',
    },
    PKCE: {
      term: 'PKCE (Proof Key for Code Exchange)',
      simple:
        'Extensión de OAuth (RFC 7636): la app envía el hash de un secreto temporal al pedir el código y muestra el secreto original al canjearlo, así un código interceptado no sirve a nadie más.',
    },
    CSRF: {
      term: 'CSRF (Cross-Site Request Forgery)',
      simple:
        'Ataque en el que otra web hace que tu navegador envíe una petición a tu app aprovechando tu sesión abierta. Se frena con cookies SameSite y tokens anti-CSRF.',
    },
  },
  aliases: {
    salt: 'Salt',
    ABAC: 'RBAC',
  },
}

export default ext
