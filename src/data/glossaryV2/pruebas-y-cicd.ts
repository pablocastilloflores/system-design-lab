import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Pirámide de pruebas': {
      term: 'Pirámide de pruebas',
      simple:
        'Guía para repartir las pruebas automáticas: muchas unitarias (rápidas y baratas), algunas de integración y pocas de extremo a extremo (lentas y frágiles).',
    },
    'Entrega continua': {
      term: 'Entrega continua (Continuous Delivery)',
      simple:
        'Cada versión que pasa el pipeline queda empaquetada, probada y lista para producción. Publicarla es una decisión humana de un clic.',
    },
    'Despliegue continuo': {
      term: 'Despliegue continuo (Continuous Deployment)',
      simple:
        'Todo cambio que pasa el pipeline llega automáticamente a producción, sin clic humano. Exige pruebas confiables y rollback rápido.',
    },
    'Expand/Contract': {
      term: 'Expand/Contract (Cambio en paralelo)',
      simple:
        'Cambiar un esquema o una API en fases compatibles: expandir (agregar lo nuevo), migrar (mover datos y lectores) y contraer (borrar lo viejo cuando nadie lo usa).',
    },
  },
  aliases: {
    'pirámide de pruebas': 'Pirámide de pruebas',
    'entrega continua': 'Entrega continua',
    'despliegue continuo': 'Despliegue continuo',
    'expand/contract': 'Expand/Contract',
  },
}

export default ext
