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
    'Vecino ruidoso': {
      term: 'Vecino ruidoso (noisy neighbor)',
      simple:
        'Cliente que comparte infraestructura con otros y consume tantos recursos comunes (conexiones, hilos, CPU o cuota) que degrada el servicio de todos los demás.',
    },
    Bulkhead: {
      term: 'Bulkhead (mamparo)',
      simple:
        'Patrón que separa los recursos en compartimentos independientes, como pools de hilos o de conexiones por tipo de trabajo o por cliente, para que si uno se agota el resto siga funcionando. Toma el nombre de los compartimentos estancos de un barco (Nygard, Release It!).',
    },
    'Shuffle sharding': {
      term: 'Shuffle sharding',
      simple:
        'Asignar a cada cliente una combinación pequeña y distinta de servidores, de modo que casi ningún par de clientes comparta exactamente el mismo grupo: si uno provoca una falla, el daño queda en su combinación. Técnica descrita por AWS (2019).',
    },
  },
  aliases: {
    'tormenta de reintentos': 'Tormenta de reintentos',
    'tormentas de reintentos': 'Tormenta de reintentos',
    'retry storm': 'Tormenta de reintentos',
    'vecino ruidoso': 'Vecino ruidoso',
    'vecinos ruidosos': 'Vecino ruidoso',
    'noisy neighbor': 'Vecino ruidoso',
    bulkhead: 'Bulkhead',
    bulkheads: 'Bulkhead',
    Bulkheads: 'Bulkhead',
    'shuffle sharding': 'Shuffle sharding',
  },
}

export default ext
