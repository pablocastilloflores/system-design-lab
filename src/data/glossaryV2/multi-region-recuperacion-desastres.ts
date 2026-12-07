import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    DR: {
      term: 'DR (Disaster Recovery, recuperación ante desastres)',
      simple:
        'Plan y arquitectura para volver a operar tras un desastre (una región caída, un borrado masivo, un ataque): qué datos puedes perder, cuánto puedes tardar y desde qué copia vuelves.',
    },
    'Multi-región': {
      term: 'Multi-región',
      simple:
        'Desplegar el sistema (o una copia de respaldo) en más de una región geográfica del proveedor, para sobrevivir a la caída de una región entera. Suma latencia entre regiones, costo y conflictos de datos.',
    },
    RPO: {
      term: 'RPO (Recovery Point Objective)',
      simple:
        'Pérdida de datos máxima aceptable, medida en tiempo: cuánto puede pasar entre el último punto de recuperación y el desastre. Respaldar cada noche implica perder hasta un día de datos.',
    },
    RTO: {
      term: 'RTO (Recovery Time Objective)',
      simple:
        'Tiempo máximo aceptable entre que el servicio se interrumpe y vuelve a funcionar. Lo fija el negocio y define qué estrategia de recuperación hay que pagar.',
    },
    PITR: {
      term: 'PITR (Point-in-Time Recovery, restauración a un punto en el tiempo)',
      simple:
        'Restaurar la base de datos a un instante exacto (ej. dos segundos antes de un DELETE) combinando un respaldo completo con el log de transacciones archivado de forma continua.',
    },
    'Pilot light': {
      term: 'Pilot light («llama piloto»)',
      simple:
        'Estrategia de DR en la que la región de respaldo ya replica los datos en vivo, pero los servidores de aplicación están apagados y se encienden solo al declarar el desastre. Costo bajo; RTO = lo que tarde en arrancar.',
    },
    'Warm standby': {
      term: 'Warm standby (reserva tibia)',
      simple:
        'Estrategia de DR con una copia completa pero pequeña del sistema encendida en otra región, recibiendo datos y lista para escalar. Recupera más rápido que pilot light, pero se paga todo el año.',
    },
    'Activo-activo': {
      term: 'Activo-activo (multi-site active/active)',
      simple:
        'Dos o más regiones atienden usuarios a la vez; si una cae, las otras absorben su tráfico. RTO casi cero, pero es la opción más cara y obliga a resolver conflictos de escritura entre regiones.',
    },
    'Last-writer-wins': {
      term: 'Last-writer-wins (gana la última escritura, LWW)',
      simple:
        'Regla para resolver conflictos entre copias: se conserva la escritura con la marca de tiempo mayor y la otra se descarta en silencio. Simple, pero pierde datos y depende de relojes poco fiables.',
    },
    'Residencia de datos': {
      term: 'Residencia de datos',
      simple:
        'Obligación legal o contractual de guardar ciertos datos (ej. personales) dentro de un país o zona. Leyes como el RGPD europeo limitan copiarlos a regiones de otros continentes.',
    },
  },
  aliases: {
    'recuperación ante desastres': 'DR',
    'Recuperación ante desastres': 'DR',
    'Disaster Recovery': 'DR',
    'disaster recovery': 'DR',
    'multi-región': 'Multi-región',
    'point-in-time recovery': 'PITR',
    'pilot light': 'Pilot light',
    'warm standby': 'Warm standby',
    'activo-activo': 'Activo-activo',
    'active/active': 'Activo-activo',
    'last-writer-wins': 'Last-writer-wins',
    LWW: 'Last-writer-wins',
    'residencia de datos': 'Residencia de datos',
  },
}

export default ext
