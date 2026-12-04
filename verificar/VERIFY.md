# Verificación Visual (`VERIFY.md`)

1. Correr la suite determinista: `npm run verify` (`VERIFY RESULT: PASS`).
2. Comprobaciones visuales en navegador (`npm run dev -- --port 5173 --strictPort`) que un test unitario no cubre:
   - `#/mapa`: contraste claro/oscuro, filtro de 4.º semestre y arranque en primera lección.
   - `#/rest-y-http/1`: animación 3D fluida, 0 solapamientos visuales e Inspector de bloque al hacer clic.
   - `#/practica`, `#/laboratorio` y `#/referencia`: tablas legibles, toggle de definiciones y 0 errores en consola.
