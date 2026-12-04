# Feature Map · UI, Temas, Referencia y Buscador (`Ctrl K`)

- **Qué existe:**
  - Tema claro pergamino por defecto (`<meta name="color-scheme" content="light">`) + tema oscuro carbón cálido con transición circular *View Transition* y gradientes SVG adaptativos.
  - Patrones web modernos: Container Queries (`@container`), `interpolate-size: allow-keywords`, `text-wrap: balance/pretty` y `<meta name="text-scale" content="scale">`.
  - Buscador nativo `<dialog closedby="any">` (`Ctrl K`) con fallback JS para Safari cubriendo las 23 lecciones y todos sus pasos.
  - Referencia buscable (`#/referencia`, alias `#/chuletas`) con **8 tablas** (protocolos, almacenamiento, caché, fiabilidad, AI/FinOps, **Benchmarks Verificados 2024–2026 con fuente/año/confianza**, **6 Mitos vs. Realidad** y **Rúbrica de 100 pts**), definiciones breves en primera columna con toggle y tooltips de glosario.
- **Cómo llegar:** Barra superior (`TopBar.tsx`), atajo `Ctrl K` y pestaña `Referencia` (`#/referencia`).
- **Cómo comprobarlo:** Verificar `index.html` y `getRenderedTheme()` con `localStorage` vacío = `'light'`, abrir `Ctrl K` y filtrar conceptos (ej. `Argon2id`, `RAG`, `Outbox`), revisar las 8 tablas en `#/referencia` y alternar claro/oscuro comprobando contraste en SVG.
- **Qué suele romperse:** Colores SVG fijos de modo oscuro que se ven duros sobre fondo claro, placeholders recortados en inputs angostos, o `localStorage` antiguo del navegador de pruebas ocultando el valor por defecto.
