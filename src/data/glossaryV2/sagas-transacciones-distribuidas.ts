import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    Saga: {
      term: 'Saga (transacción distribuida por pasos)',
      simple:
        'Secuencia de transacciones locales, una por servicio, en la que cada paso tiene una compensación. Si un paso falla, se compensan en orden inverso los pasos ya confirmados. Propuesta por Garcia-Molina y Salem en 1987.',
    },
    'Transacción compensatoria': {
      term: 'Transacción compensatoria (compensación)',
      simple:
        'Acción de negocio que deshace el efecto de un paso ya confirmado de una Saga, por ejemplo un reembolso en vez de borrar el cobro. No es un ROLLBACK: deja rastro y debe poder reintentarse sin duplicar efectos.',
    },
    'Coreografía': {
      term: 'Coreografía (Saga por eventos)',
      simple:
        'Forma de coordinar una Saga sin un jefe: cada servicio escucha eventos, hace su paso y publica el siguiente evento. Simple con pocos pasos, difícil de seguir cuando el flujo crece.',
    },
    'Orquestación': {
      term: 'Orquestación (Saga con coordinador)',
      simple:
        'Forma de coordinar una Saga en la que un orquestador guarda el estado del flujo, envía comandos a cada servicio y decide cuándo compensar. Da visibilidad a cambio de una pieza más que operar.',
    },
    'Lock semántico': {
      term: 'Lock semántico (candado de negocio)',
      simple:
        'Marca a nivel de aplicación, como un estado PENDIENTE, que avisa que un dato está en medio de una Saga para que otros no actúen sobre un resultado a medias. No es un bloqueo de la base de datos.',
    },
    CQRS: {
      term: 'CQRS (Command Query Responsibility Segregation)',
      simple:
        'Separar el modelo que recibe escrituras (comandos con reglas) del modelo que responde lecturas (vistas desnormalizadas alimentadas por eventos). Útil en partes concretas; agrega complejidad y lecturas con retraso.',
    },
  },
  aliases: {
    saga: 'Saga',
    sagas: 'Saga',
    Sagas: 'Saga',
    'transacción compensatoria': 'Transacción compensatoria',
    'transacciones compensatorias': 'Transacción compensatoria',
    'Transacciones compensatorias': 'Transacción compensatoria',
    'acción compensatoria': 'Transacción compensatoria',
    'acciones compensatorias': 'Transacción compensatoria',
    'coreografía': 'Coreografía',
    'orquestación': 'Orquestación',
    Orquestador: 'Orquestación',
    orquestador: 'Orquestación',
    'lock semántico': 'Lock semántico',
    'locks semánticos': 'Lock semántico',
    'Locks semánticos': 'Lock semántico',
  },
}

export default ext
