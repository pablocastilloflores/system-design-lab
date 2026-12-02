# Contexto — System Design Lab

## Qué es este proyecto
Plataforma web interactiva 100% gratuita y Open Source en español para aprender **Diseño de Sistemas** de forma visual, sencilla y práctica (pensada para estudiantes de 4.º semestre en adelante).

## Los 3 pilares
1. **Ruta Visual Guiada (4 niveles · 9 módulos · 23 lecciones animadas 2025–2026):** Explicaciones en español sencillo con analogías, 74 términos de glosario contextual, primitivas 3D originales (B-Tree, Consistent Hashing Ring, S3/R2, LLM, OTel), Modo Enfoque y coreografía isométrica a 60fps.
2. **Simulador en vivo "What-If" + FinOps:** Controles reales (QPS, réplicas, caché/TTL, caída de nodo, protocolo y palancas avanzadas) conectados a un motor matemático determinista con estimación transparente de costo mensual.
3. **Práctica 3D Viva (12 Escenarios + 5 Casos de Auditoría IA) + Laboratorio Dual + Chuletas:** Diagramas 3D reactivos dentro de Práctica con ciclo *Predice → Actúa → Trade-off*, comparativa Antes/Después, 5 casos HLD+LLD, Sandbox 3D + **Kit Local Reproducible (`lab-local/`, Docker $0 + scripts Node sin dependencias)** y 8 chuletas con benchmarks verificados 2024–2026.

## Stack y reglas de calidad
- React 19 + TypeScript estricto + Vite 8 + Tailwind CSS v4 + Radix UI + Zustand + Vitest + Oxlint.
- Tema claro cálido por defecto (pergamino) con cambio a modo oscuro carbón cálido.
- **Filosofía de confianza (Lauren Tan / pstack):** Todo cambio se valida con `npm run verify` (`PASS/FAIL`) y pruebas empíricas en navegador. Nunca se toca `D:\Escritorio\cowork-brain`.
