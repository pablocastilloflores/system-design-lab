# Guía de Verificación (`VERIFY.md`)

> Inspirado en `crear-verificacion` (Lauren Tan / pstack): pruebas ejecutables, no afirmaciones.

## 1. Comando único de verificación (PASS / FAIL)
```powershell
npm run verify
```
Ejecuta en orden:
1. `npm run lint` (análisis estático con `oxlint`)
2. `npx tsc -b` (chequeo estricto de TypeScript)
3. `npx vitest run` (motor matemático, anti-colisión AABB en todas las lecciones en modo estático y What-If, integridad pedagógica, mini-misiones resolubles, tema claro por defecto y hash routing)
4. `npm run build` (empaquetado de producción con Vite)

Termina imprimiendo `VERIFY RESULT: PASS` (código 0) o `VERIFY RESULT: FAIL` (código 1).

## 2. Cómo levantar y comprobar visualmente en navegador
1. Iniciar servidor local: `npm run dev -- --port 5173 --strictPort`
2. Abrir `http://localhost:5173/#/mapa` y verificar los 4 niveles.
3. Abrir `http://localhost:5173/#/rest-y-http/1` y confirmar tema claro por defecto, animación 3D fluida, 0 solapamientos e Inspector de bloque al hacer clic.
4. Probar `Laboratorio` (`#/laboratorio`), `Práctica` (`#/practica`) y `Chuletas` (`#/chuletas`).
5. Comprobar 0 errores en consola del navegador.

## 3. Mapa de funcionalidades (`verificar/mapa/`)
- [mapa-ruta.md](mapa/mapa-ruta.md)
- [lecciones-animadas.md](mapa/lecciones-animadas.md)
- [simulador-whatif.md](mapa/simulador-whatif.md)
- [ui-y-temas.md](mapa/ui-y-temas.md)

## 4. Regla de mantenimiento
Si modificas o agregas una pantalla, lección o regla del simulador, actualiza su ficha en `verificar/mapa/` en el mismo cambio y vuelve a correr `npm run verify`.
