import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    L4: {
      term: 'Balanceador L4 (capa de transporte)',
      simple:
        'Balanceador que solo mira IP y puerto y reenvía conexiones enteras sin leer su contenido. Muy rápido y sirve para cualquier protocolo, pero no entiende rutas ni cabeceras HTTP.',
    },
    L7: {
      term: 'Balanceador L7 (capa de aplicación)',
      simple:
        'Balanceador que abre cada petición HTTP y decide según la ruta, las cabeceras o las cookies (por ejemplo, /api a un grupo y /img a otro). Más flexible, pero gasta más CPU.',
    },
    'Round Robin': {
      term: 'Round Robin (por turnos)',
      simple:
        'Algoritmo de reparto que envía cada petición al siguiente servidor de la lista, en ronda. Simple y sin información, ideal si los servidores son iguales y las peticiones cuestan parecido.',
    },
    'Least Connections': {
      term: 'Least Connections (al menos ocupado)',
      simple:
        'Algoritmo de reparto que envía cada petición al servidor con menos trabajo en curso. Útil cuando unas peticiones tardan mucho más que otras.',
    },
    'Sesión pegajosa': {
      term: 'Sesión pegajosa (sticky session)',
      simple:
        'El balanceador envía a un mismo usuario siempre al mismo servidor, normalmente con una cookie. Es un parche: reparte peor la carga y la sesión se pierde si ese servidor cae.',
    },
  },
  aliases: {
    'Round robin': 'Round Robin',
    'round robin': 'Round Robin',
    'Least connections': 'Least Connections',
    'least connections': 'Least Connections',
    'sesión pegajosa': 'Sesión pegajosa',
    'sesiones pegajosas': 'Sesión pegajosa',
    'sticky session': 'Sesión pegajosa',
    'sticky sessions': 'Sesión pegajosa',
    'health check': 'Health Check',
    'health checks': 'Health Check',
    'Health checks': 'Health Check',
  },
}

export default ext
