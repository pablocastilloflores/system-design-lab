import type { ReferenceSection } from '../referenceTables'

/**
 * Tabla de referencia de SLI, SLO, SLA y error budget (lección `observabilidad-opentelemetry`).
 * Fuentes (consultadas en diciembre de 2026):
 * - Google, «Site Reliability Engineering», cap. 3 «Embracing Risk» (2016): error budget = 1 − objetivo de disponibilidad;
 *   100 % es el objetivo equivocado. https://sre.google/sre-book/embracing-risk/
 * - Google, «Site Reliability Engineering», cap. 4 «Service Level Objectives» (2016): definiciones de SLI, SLO y SLA.
 *   https://sre.google/sre-book/service-level-objectives/
 * - Google, «The Site Reliability Workbook», cap. 5 «Alerting on SLOs» (2018): burn rate; con ventana de 30 días,
 *   page con 2 % del presupuesto en 1 h (burn rate 14.4) o 5 % en 6 h (burn rate 6). https://sre.google/workbook/alerting-on-slos/
 * Aritmética (ventana de 30 días = 30 × 24 × 60 = 43,200 min = 720 h):
 * - 99 % → 1 % × 43,200 = 432 min; 99.9 % → 43.2 min; 99.95 % → 21.6 min; 99.99 % → 4.32 min.
 * - Burn rate 14.4 → tasa de error = 14.4 × presupuesto: 14.4 %, 1.44 %, 0.72 %, 0.144 %; agota el mes en 720 / 14.4 = 50 h.
 */
const section: ReferenceSection = {
  id: 'slo-error-budget',
  category: 'Observabilidad y SLOs',
  title: '16. SLOs: SLI, SLA, error budget, burn rate y los «nueves»',
  subtitle: 'Fuente principal: Google SRE Book, caps. 3 y 4 (2016) y SRE Workbook, cap. 5 (2018); ventana de 30 días.',
  headers: ['Concepto', 'Qué es / cifra en 30 días', 'Regla práctica o trampa típica'],
  rows: [
    {
      term: 'SLI y SLO',
      brief: 'SLI: medida concreta del servicio. SLO: la meta interna sobre esa medida en un periodo.',
      cells: [
        'SLI: % de pagos correctos en < 300 ms; SLO: 99.9 % de ellos, medido en 30 días',
        'Mide lo que nota el usuario en recorridos críticos, no lo más fácil de medir; nunca 100 %',
      ],
    },
    {
      term: 'SLA',
      brief: 'Contrato con el cliente que incluye consecuencias, casi siempre créditos o reembolsos, si no se cumple.',
      cells: [
        'Promesa comercial: la deciden negocio y producto, no solo ingeniería',
        'Fija el SLO interno más exigente que el SLA: te avisa antes de tener que pagar',
      ],
    },
    {
      term: 'Error budget',
      brief: 'Margen de fallos que el SLO permite: 1 menos el objetivo (99.9 % deja 0.1 % de errores).',
      cells: [
        'Con 1,000,000 de peticiones y SLO 99.9 %, puedes permitirte 1,000 fallidas',
        'Si se agota, se frenan los lanzamientos y se prioriza la estabilidad',
      ],
    },
    {
      term: 'Burn rate',
      brief: 'Qué tan rápido gastas el presupuesto frente al ritmo que lo agotaría justo al final del periodo.',
      cells: [
        'Burn rate 1 agota el presupuesto en 30 días; 14.4 lo agota en 50 h',
        'Page si gastas 2 % en 1 h (14.4) o 5 % en 6 h (6); no alertes por la tasa bruta de 5 min',
      ],
    },
    {
      term: '99 % («dos nueves»)',
      brief: 'Presupuesto de 1 % de errores o de tiempo caído sobre el periodo.',
      cells: [
        '432 min (7.2 h) caído en 30 días; burn rate 14.4 = 14.4 % de errores',
        'Razonable para herramientas internas; el usuario de un recorrido de pago lo notaría',
      ],
    },
    {
      term: '99.9 % («tres nueves»)',
      brief: 'Presupuesto de 0.1 %: el ejemplo de SLO que usan la lección y el SRE Workbook.',
      cells: [
        '43.2 min caído en 30 días; burn rate 14.4 = 1.44 % de errores',
        'Un incidente de 45 min sin detectar ya agota el mes entero',
      ],
    },
    {
      term: '99.95 %',
      brief: 'Presupuesto de 0.05 %: la mitad del de tres nueves.',
      cells: [
        '21.6 min caído en 30 días; burn rate 14.4 = 0.72 % de errores',
        'El margen queda a la mitad que con 99.9 %: exige despliegues graduales y rollback rápido',
      ],
    },
    {
      term: '99.99 % («cuatro nueves»)',
      brief: 'Presupuesto de 0.01 % de errores o de tiempo caído.',
      cells: [
        '4.32 min caído en 30 días; burn rate 14.4 = 0.144 % de errores',
        'Menos de 5 min al mes: no alcanza para una respuesta manual; requiere recuperación automática',
      ],
    },
  ],
}

export default section
