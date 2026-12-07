import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Ley de Conway': {
      term: 'Ley de Conway',
      simple:
        'Observación de Melvin Conway (1968): una organización diseña sistemas que copian su estructura de comunicación. Por eso la forma de los equipos termina siendo la forma de los servicios.',
    },
    'Mensaje venenoso': {
      term: 'Mensaje venenoso (poison message)',
      simple:
        'Mensaje que falla SIEMPRE al procesarse (formato viejo, dato inválido) por más que lo reintentes. Sin un límite de intentos, atasca a los workers y a la cola entera.',
    },
  },
  aliases: {
    'ley de Conway': 'Ley de Conway',
    'mensaje venenoso': 'Mensaje venenoso',
    'mensajes venenosos': 'Mensaje venenoso',
    'Mensajes venenosos': 'Mensaje venenoso',
    'poison message': 'Mensaje venenoso',
  },
}

export default ext
