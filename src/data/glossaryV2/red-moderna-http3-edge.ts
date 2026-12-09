import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Head-of-line blocking': {
      term: 'Head-of-line blocking (bloqueo por el primero de la fila)',
      simple:
        'Cuando un dato atascado al frente de la fila (por ejemplo, un paquete perdido en TCP) obliga a esperar a todos los que vienen detrás, aunque no dependan de él.',
    },
    '0-RTT': {
      term: '0-RTT (datos desde el primer paquete)',
      simple:
        'Modo de QUIC y TLS 1.3 en que un cliente que ya se conectó antes envía su petición sin esperar el saludo. Es rápido, pero un atacante puede repetir esos datos: úsalo solo para peticiones sin efectos.',
    },
    'Migración de conexión': {
      term: 'Migración de conexión (QUIC)',
      simple:
        'Capacidad de QUIC de mantener viva la conexión cuando cambia la IP del cliente (de Wi-Fi a 4G), porque la reconoce por un identificador propio y no por IP y puerto.',
    },
  },
  aliases: {
    'head-of-line blocking': 'Head-of-line blocking',
    'migración de conexión': 'Migración de conexión',
  },
}

export default ext
