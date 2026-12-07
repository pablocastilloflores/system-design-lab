import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    Presencia: {
      term: 'Presencia (online / última vez)',
      simple:
        'Saber si un usuario está conectado ahora o cuándo lo estuvo por última vez. Es un dato efímero: se guarda con TTL y puede ir unos segundos atrasado sin que importe.',
    },
    Heartbeat: {
      term: 'Heartbeat (latido)',
      simple:
        'Señal pequeña y periódica de «sigo vivo» que un cliente o servidor envía. Si dejan de llegar durante un tiempo, el otro lado lo da por desconectado.',
    },
    'Cursor de sincronización': {
      term: 'Cursor de sincronización',
      simple:
        'Marcador que guarda cada dispositivo con lo último que recibió (ej. el seq 1041 de una conversación). Al reconectar lo envía y el servidor le devuelve solo lo que falta.',
    },
  },
  aliases: {
    presencia: 'Presencia',
    heartbeat: 'Heartbeat',
    heartbeats: 'Heartbeat',
    Heartbeats: 'Heartbeat',
    'cursor de sincronización': 'Cursor de sincronización',
  },
}

export default ext
