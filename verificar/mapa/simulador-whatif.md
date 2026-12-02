# Feature Map · Simulador What-If, Laboratorio y Práctica

- **Qué existe:**
  - Motor matemático determinista en `src/engine/simulator.ts` (p50/p95, CPU API/BD, Cache Hit, errores, riesgo de inconsistencia, estimación didáctica FinOps `monthlyCostUsd`, 9 palancas arquitectónicas 2025–2026, detección de cuello de botella y tarjeta "Qué cambió y por qué").
  - Práctica (`#/practica`) con dos pestañas: **12 escenarios con simulación 3D en vivo** (ciclo *Paso 1 Predice → Paso 2 Actúa → Trade-off + Nuevo Riesgo*, comparativa *Antes vs. Después*, topología `IsometricCanvas` reactiva) y **Audita Código IA** (5 fragmentos defectuosos + lista de 8 preguntas).
  - Laboratorio (`#/laboratorio`) con **Sandbox 3D interactivo** (CDN, LB, API, Caché, Cola, BD + Réplica) y guía del **Laboratorio Local Reproducible (`lab-local/`, Docker $0)** con PostgreSQL 18, Redis, OpenTelemetry Collector y scripts reproducibles.
- **Cómo llegar:** Botón `Abrir Simulador What-If` dentro de cualquier lección, o pestañas `Práctica` (`#/practica`) y `Laboratorio` (`#/laboratorio`).
- **Cómo comprobarlo:** `npm run verify` (pruebas matemáticas, AABB de 0 colisiones en los 12 escenarios 3D en estado inicial y resuelto, y resolubilidad provable de las 23 misiones + 12 retos + 5 auditorías IA) y prueba interactiva en navegador.
- **Qué suele romperse:** Umbrales imposibles en misiones/retos, colisiones AABB en topologías densas de Práctica o falta de reinicio limpio al cambiar de escenario.
