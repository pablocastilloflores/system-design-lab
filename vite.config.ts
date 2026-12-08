import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

/** Lecciones de los Niveles 1 y 2: van en su propio chunk para respetar el presupuesto de 500 kB. */
const FUNDAMENTALS_LESSONS = new Set([
  'como-viaja-una-peticion',
  'latencia-y-rendimiento',
  'calculo-rapido',
  'rest-y-http',
  'grpc-y-graphql',
  'websockets-y-tiempo-real',
  'red-moderna-http3-edge',
  'balanceo-de-carga',
  'cache-y-cdn',
  'sql-vs-nosql-indices',
  'replicacion-sharding-cap',
  'objetos-busqueda-media',
  'estructuras-probabilisticas',
  'newsql-sql-distribuido',
])

/**
 * Nivel 3 partido en dos chunks (el único superaba 475 kB de 500): fiabilidad + seguridad
 * (módulos 05 y 07) por un lado; arquitectura + despliegue (06 y 08) en `data-lessons-v2`.
 * Los nombres de chunk no pueden ser prefijo uno de otro: rolldown los fusiona.
 */
const RELIABILITY_SECURITY_LESSONS = new Set([
  'rate-limiting-retries',
  'multi-region-recuperacion-desastres',
  'observabilidad-opentelemetry',
  'chaos-engineering-resiliencia',
  'autenticacion-autorizacion',
  'seguridad-2025-cadena-suministro-amenazas',
  'privacidad-cumplimiento',
])

export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('react') || id.includes('scheduler')) return 'vendor-react'
            if (id.includes('@radix-ui') || id.includes('lucide-react')) return 'vendor-ui'
            return 'vendor-misc'
          }
          if (id.includes('src/data/lessonsV2/caso-') || id.includes('src/data/lessonsV2/diseno-')) {
            return 'data-casos-v2'
          }
          const lessonFile = id.match(/src\/data\/lessonsV2\/([^/]+)\.ts/)?.[1]
          if (lessonFile && FUNDAMENTALS_LESSONS.has(lessonFile)) return 'data-fundamentos-v2'
          if (lessonFile && RELIABILITY_SECURITY_LESSONS.has(lessonFile)) return 'data-fiabilidad-seguridad-v2'
          if (id.includes('src/data/lessonsV2/')) return 'data-lessons-v2'
          if (id.includes('src/data/challenges')) return 'data-practice'
          if (id.includes('src/components/IsometricCanvas')) return 'engine-iso-3d'
        },
      },
    },
  },
})
