import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Chaos engineering': {
      term: 'Chaos engineering (ingeniería del caos)',
      simple:
        'Disciplina de experimentar sobre un sistema, inyectando fallos reales de forma controlada, para ganar confianza en que soporta condiciones turbulentas en producción. No es romper por romper: parte de una hipótesis medible.',
    },
    'Inyección de fallos': {
      term: 'Inyección de fallos (fault injection)',
      simple:
        'Provocar a propósito un fallo concreto (latencia, errores, una instancia apagada, una red cortada) para ver cómo reacciona el sistema. Es la herramienta con la que se ejecuta un experimento de caos.',
    },
    'Hipótesis de estado estable': {
      term: 'Hipótesis de estado estable (steady-state hypothesis)',
      simple:
        'Predicción medible de que una salida del sistema que el usuario nota (por ejemplo, pagos exitosos por segundo o el SLI de latencia) seguirá normal aunque se inyecte un fallo. El experimento intenta refutarla.',
    },
    'Radio de impacto': {
      term: 'Radio de impacto (blast radius)',
      simple:
        'Qué parte del sistema o de los usuarios puede verse afectada si algo sale mal (un fallo, un cambio o un experimento). En chaos engineering se empieza con un radio mínimo y se amplía solo si la hipótesis se sostiene.',
    },
    'Game day': {
      term: 'Game day (día de juego)',
      simple:
        'Ejercicio planificado en el que el equipo simula un incidente real (cae una zona, se corta una dependencia) para probar a la vez la tecnología, los runbooks y la respuesta de las personas, y luego revisar lo aprendido.',
    },
  },
  aliases: {
    'Chaos Engineering': 'Chaos engineering',
    'chaos engineering': 'Chaos engineering',
    'ingeniería del caos': 'Chaos engineering',
    'Ingeniería del caos': 'Chaos engineering',
    'inyección de fallos': 'Inyección de fallos',
    'fault injection': 'Inyección de fallos',
    'hipótesis de estado estable': 'Hipótesis de estado estable',
    'steady-state hypothesis': 'Hipótesis de estado estable',
    'radio de impacto': 'Radio de impacto',
    'blast radius': 'Radio de impacto',
    'Blast radius': 'Radio de impacto',
    'game day': 'Game day',
    'game days': 'Game day',
    'Game days': 'Game day',
    GameDay: 'Game day',
  },
}

export default ext
