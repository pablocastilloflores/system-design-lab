import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Escritura dual': {
      term: 'Escritura dual (dual write)',
      simple:
        'Cuando el código escribe por separado en dos sistemas (ej. guardar en la BD y luego publicar en la cola). Si el proceso cae entre ambas, una ocurre y la otra no, sin ningún error visible.',
    },
    '2PC': {
      term: '2PC (Two-Phase Commit, commit en dos fases)',
      simple:
        'Transacción distribuida: un coordinador pide a cada sistema que se prepare y solo si todos dicen que sí les ordena confirmar. Garantiza «todos o ninguno», pero bloquea a los participantes y no todos lo soportan.',
    },
    'At-least-once': {
      term: 'At-least-once (al menos una vez)',
      simple:
        'Garantía de entrega en la que ningún mensaje se pierde, pero alguno puede llegar repetido (por reintentos o reinicios). Obliga a que el consumidor sea idempotente.',
    },
  },
  aliases: {
    'escritura dual': 'Escritura dual',
    'doble escritura': 'Escritura dual',
    'Doble escritura': 'Escritura dual',
    'dual write': 'Escritura dual',
    'dual writes': 'Escritura dual',
    'Two-Phase Commit': '2PC',
    'two-phase commit': '2PC',
    'commit en dos fases': '2PC',
    'at-least-once': 'At-least-once',
    'al-menos-una-vez': 'At-least-once',
    'Al-menos-una-vez': 'At-least-once',
  },
}

export default ext
