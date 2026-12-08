import type { AiAuditCase } from '../challenges'

/**
 * Auditoría del tema «Observabilidad» (lección `observabilidad-opentelemetry`).
 * Fuente verificada (consultada en diciembre de 2026):
 * - Google, «The Site Reliability Workbook», cap. 5 «Alerting on SLOs» (2018): https://sre.google/workbook/alerting-on-slos/
 *   · Burn rate: qué tan rápido, relativo al SLO, el servicio consume el error budget.
 *   · SLO 99.9 % en 30 días: avisar (page) con 2 % del presupuesto en 1 h (burn rate 14.4) o 5 % en 6 h (burn rate 6).
 *   · Alertar si la tasa de error de una ventana corta (10 min) es ≥ 0.1 % tiene precisión baja: dispara ante eventos
 *     que no amenazan el SLO.
 *   · Alerta multiventana: `ratio_rate1h > (14.4*0.001) and ratio_rate5m > (14.4*0.001)`; ventana corta = 1/12 de la larga.
 * Aritmética: 30 días = 720 h; 14.4 × 1 h / 720 h = 2 %; 6 × 6 h / 720 h = 5 %; 14.4 × 0.1 % = 1.44 %.
 */
const audits: AiAuditCase[] = [
  {
    id: 'audit-alerta-burn-rate',
    number: 18,
    title: '18. Alerta de SLO que despierta a la guardia por nada: burn rate mal calculado',
    difficulty: 'Intermedio',
    context:
      'La IA propuso esta regla de Prometheus para el SLO de pagos (99.9 % de peticiones sin error 5xx, medido en 30 días):',
    aiCode: `groups:
  - name: slo-pagos
    rules:
      - alert: PagosErrorBudgetBurn
        # Avisar a la guardia si el burn rate llega a 14.4
        expr: |
          sum(rate(http_requests_total{job="pagos", code=~"5.."}[5m]))
            /
          sum(rate(http_requests_total{job="pagos"}[5m]))
            > 0.001  # ⚠️ ¿14.4?
        for: 0m
        labels:
          severity: page`,
    question:
      'El comentario promete «burn rate 14.4». ¿Qué hace en realidad esta regla y cuál sería el umbral correcto?',
    options: [
      'Alerta con burn rate 1 sobre solo 5 min: con 0.1 % de errores sostenidos (justo lo que el SLO permite) despierta a la guardia todo el mes aunque se cumpla el SLO. Burn rate 14.4 es 14.4 × 0.1 % = 1.44 % de errores, medido en 1 h y confirmado en 5 min.',
      'Está casi bien, solo falta escalar el umbral: burn rate 14.4 se compara directo con la tasa de error, así que debe ser `> 14.4 / 100`, es decir, 14.4 % de errores.',
      'El único error es `for: 0m`: con `for: 1h` la regla mide el promedio de la última hora y queda equivalente a «2 % del presupuesto en 1 h».',
    ],
    correctIndex: 0,
    whyItFails:
      'El presupuesto de un SLO de 99.9 % es 0.1 % de errores, así que `> 0.001` es burn rate 1: el ritmo que agota el presupuesto justo al terminar los 30 días, no una emergencia. Sobre una ventana de 5 min, cualquier pico corto la dispara; el SRE Workbook advierte que alertar así sobre una ventana corta tiene precisión baja, y el resultado es fatiga de alertas. Y `for: 1h` no lo arregla: exige que cada evaluación de 5 min supere el umbral, no un promedio horario.',
    correctFix:
      'Usar la alerta multiventana del SRE Workbook: `ratio_rate1h > (14.4*0.001) and ratio_rate5m > (14.4*0.001)`, es decir, 1.44 % de errores durante 1 h (2 % del presupuesto: 14.4 × 1 h / 720 h) confirmado en los últimos 5 min. Añadir con `or` la pareja de 6 h y 30 min con burn rate 6 (0.6 % de errores, 5 % del presupuesto) y dejar burn rate 1 en 3 días como ticket, no como page.',
    verificationProof:
      'Con `promtool test rules` y series sintéticas de tráfico constante: con 0.1 % de errores durante 24 h la alerta nunca debe disparar; con 5 % de errores debe disparar en torno al minuto 17 (5 % × t / 60 min ≥ 1.44 % ⇒ t ≥ 17.28 min) y apagarse a los pocos minutos de volver a 0 errores gracias a la ventana de 5 min.',
  },
]

export default audits
