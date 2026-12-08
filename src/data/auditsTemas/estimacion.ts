import type { AiAuditCase } from '../challenges'

/**
 * Auditoría del tema «Estimación rápida» (lección `calculo-rapido`).
 * No cita cifras externas: usa las convenciones (supuestos didácticos) de la propia lección:
 * 1 día ≈ 10⁵ s, pico ≈ 3 × promedio, ~650 QPS por réplica en el simulador y CPU de la API ≤ 70 % (mini-misión).
 * Comprobado con `runSimulation` (src/engine/simulator.ts, dic. 2026), con caché activa y sin fallo de nodo:
 * a 1,800 QPS, 3 réplicas dan CPU 92 % y ~97 % de errores; 4 réplicas dan CPU 69 %, 0 % de errores y p95 70 ms.
 * La CPU del simulador escala lineal con QPS ÷ réplicas (450 QPS por réplica → 69 %).
 */
const audits: AiAuditCase[] = [
  {
    id: 'audit-estimacion-sin-pico',
    number: 16,
    title: '16. Estimación de réplicas: ¿cuántos servidores para la app de pedidos?',
    difficulty: 'Principiante',
    context: 'La IA propuso esta estimación de capacidad para la API de una app de pedidos:',
    aiCode: `DAU (supuesto)                 = 3,000,000
peticiones por usuario al día  = 20
peticiones al día              = 3,000,000 × 20 = 60,000,000
1 día                          ≈ 100,000 s
QPS promedio                   = 60,000,000 ÷ 100,000 = 600
capacidad por réplica          ≈ 650 QPS (supuesto del simulador)
réplicas necesarias            = 600 ÷ 650 ≈ 0.92 → 1 réplica // ⚠️ «con una alcanza»
conclusión: 1 servidor de API basta`,
    question:
      'Con las convenciones del curso (pico ≈ 3 × el promedio, ~650 QPS por réplica y cada réplica a 70 % de CPU o menos, ≈ 455 QPS), ¿cuántas réplicas necesita como mínimo la API?',
    options: [
      '3 réplicas: el pico es 3 × 600 = 1,800 QPS y 1,800 ÷ 650 ≈ 2.8, que se redondea a 3.',
      '4 réplicas: el pico es 3 × 600 = 1,800 QPS y cada réplica debe quedarse en ≈ 455 QPS; 1,800 ÷ 455 ≈ 3.96, que se redondea a 4.',
      '1 réplica: los 600 QPS caben en los ~650 de una réplica, como calculó la IA; el factor de pico solo importa en ventas flash.',
    ],
    correctIndex: 1,
    whyItFails:
      'La IA dimensionó con el promedio diario: el tráfico se concentra en unas horas, así que el pico ronda 3 × 600 = 1,800 QPS, casi el triple de lo que aguanta una réplica. Con 3 réplicas cada una recibe 600 QPS (92 % de su capacidad), sin margen para la cola de peticiones.',
    correctFix:
      'Escribir el factor de pico y el margen como supuestos explícitos: pico = 600 × 3 = 1,800 QPS; capacidad útil por réplica = 650 × 0.7 = 455 QPS; réplicas = 1,800 ÷ 455 ≈ 3.96 → 4. Si además quieres aguantar la caída de un servidor, suma una más.',
    verificationProof:
      'En el simulador del curso, a 1,800 QPS: con 1 réplica la fila explota; con 3, la CPU llega al 92 % y aparecen errores; con 4, la CPU queda en ~69 %, 0 % de errores y p95 < 100 ms. En un sistema real, lo mismo se confirma con una prueba de carga al pico estimado.',
  },
]

export default audits
