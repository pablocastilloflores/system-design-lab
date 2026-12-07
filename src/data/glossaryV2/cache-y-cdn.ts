import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Invalidación': {
      term: 'Invalidación de caché',
      simple:
        'Borrar (o marcar como vieja) una copia en caché apenas cambia el dato original, para que la siguiente lectura traiga la versión nueva desde la fuente.',
    },
    Coalescing: {
      term: 'Coalescing (agrupar peticiones por clave)',
      simple:
        'Cuando muchas peticiones piden a la vez la misma clave que falta en caché, solo una va a la base de datos y las demás esperan o reutilizan ese resultado.',
    },
    Jitter: {
      term: 'Jitter (azar controlado)',
      simple:
        'Pequeña variación aleatoria que se suma a un tiempo (por ejemplo, TTL de 60 s ± 10 %) para que muchas cosas no ocurran exactamente en el mismo instante.',
    },
    'stale-while-revalidate': {
      term: 'stale-while-revalidate (servir lo vencido mientras se refresca)',
      simple:
        'Directiva de Cache-Control (RFC 5861) que permite servir una copia recién vencida durante unos segundos más mientras la caché pide la versión nueva en segundo plano.',
    },
  },
  aliases: {
    'invalidación': 'Invalidación',
    purga: 'Invalidación',
    Purga: 'Invalidación',
    purge: 'Invalidación',
    'Stale-While-Revalidate': 'stale-while-revalidate',
    coalescing: 'Coalescing',
    'request coalescing': 'Coalescing',
    jitter: 'Jitter',
    'write-through': 'Write-Through',
    'write-back': 'Write-Back',
    'cache stampede': 'Cache Stampede',
    LFU: 'LRU',
  },
}

export default ext
