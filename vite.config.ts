import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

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
          if (id.includes('src/data/lessonsV2/')) return 'data-lessons-v2'
          if (id.includes('src/data/lessonsModern2026')) return 'data-modern-2026'
          if (id.includes('src/data/lessonsLevel2')) {
            return 'data-lessons-core'
          }
          if (id.includes('src/data/challenges')) return 'data-practice'
          if (id.includes('src/components/IsometricCanvas')) return 'engine-iso-3d'
        },
      },
    },
  },
})
