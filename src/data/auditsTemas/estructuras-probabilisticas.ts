import type { AiAuditCase } from '../challenges'

/**
 * Auditoría del tema «Estructuras probabilísticas» (lección `estructuras-probabilisticas`).
 * Fuentes verificadas (diciembre de 2026):
 * - Cormode y Muthukrishnan, «An improved data stream summary: the count-min sketch and its applications»,
 *   Journal of Algorithms (2005), https://doi.org/10.1016/j.jalgor.2003.12.001: w = ⌈e/ε⌉, d = ⌈ln(1/δ)⌉;
 *   la estimación nunca es menor que la real y no la supera en más de ε·N con probabilidad ≥ 1 − δ.
 * - Redis Docs, «Count-min sketch» (2026), https://redis.io/docs/latest/develop/data-types/probabilistic/count-min-sketch/:
 *   cuenta de más por colisiones, el ancho w lo fija el error y la profundidad d la probabilidad; «solo sirve para
 *   conteos altos»; CMS.QUERY solo responde por los elementos que le nombras.
 * - Redis Docs, «Top-K» (2026), https://redis.io/docs/latest/develop/data-types/probabilistic/top-k/:
 *   el top-K se arma con conteos probabilísticos más un montículo (min-heap) con los K candidatos.
 * Cálculo propio (supuesto didáctico de 1,000,000 de vistas por minuto): con w = 100, ε = e/100 ≈ 0.0272 y
 * ε·N ≈ 27,200; cada fila reparte 1,000,000 de vistas en 100 columnas (10,000 por columna en promedio).
 * Con w = 2,719 y d = 5 (ε = 0.001, δ = 0.01, como en la lección): ε·N = 1,000 y 13,595 contadores ≈ 54 KB.
 */
const audits: AiAuditCase[] = [
  {
    id: 'audit-topk-count-min',
    number: 19,
    title: '19. Top-10 de productos más vistos con un Count-Min Sketch de 100 columnas',
    difficulty: 'Avanzado',
    context:
      'La IA generó este top-10 de productos más vistos por minuto con Redis 8 (~1,000,000 de vistas por minuto):',
    aiCode: `const k = 'vistas:12:01';
// 5 filas × 100 columnas: ocupa casi nada
await redis.sendCommand(['CMS.INITBYDIM', k, '100', '5']);

async function registrarVista(sku: string) {
  // ⚠️ el mínimo de 5 filas ya descarta las colisiones
  const [est] = await redis.sendCommand(['CMS.INCRBY', k, sku, '1']);
  await redis.zAdd('top:12:01', { score: Number(est), value: sku });
  await redis.zRemRangeByRank('top:12:01', 0, -11); // conserva 10 candidatos
}

const top10 = await redis.zRangeWithScores('top:12:01', 0, 9, { REV: true });`,
    question:
      'En el panel aparecen en el top-10 productos con decenas de vistas reales y miles de vistas estimadas. ¿Cuál es la causa?',
    options: [
      'El sketch subestimó a los productos populares: el mínimo de las 5 filas se queda con el contador más bajo y los deja fuera del top.',
      'Faltan filas: con d = 50 el mínimo eliminaría las colisiones y la estimación sería exacta.',
      'El sketch es demasiado angosto: con 100 columnas, cada una recibe en promedio 10,000 vistas por minuto y el margen de error ε·N llega a ~27,200, así que productos raros se inflan hasta parecer populares.',
    ],
    correctIndex: 2,
    whyItFails:
      'Un Count-Min Sketch nunca subestima: solo cuenta de más, hasta ε·N con ε = e/w. Con w = 100, ε ≈ 0.0272 y N = 1,000,000, cualquier producto puede inflarse ~27,200 vistas, más que los populares reales. Más filas solo bajan la probabilidad δ de pasarse de ese margen; el margen lo fija el ancho w.',
    correctFix:
      'Dimensionar con la fórmula de la lección: para ε = 0.001 y δ = 0.01, `CMS.INITBYDIM k 2719 5` (13,595 contadores ≈ 54 KB), con margen de 1,000 vistas por minuto. Mantener el sorted set de 10 candidatos (el sketch no guarda las claves) y tratar como ruido las estimaciones por debajo de ese margen.',
    verificationProof:
      'Reproducir un minuto de vistas reales contra el sketch y contra un conteo exacto hecho fuera de línea: ninguna estimación debe quedar por debajo de la real, se espera que al menos el 99 % se pase en 1,000 vistas o menos, y el top-10 debe coincidir con el exacto salvo productos empatados dentro de ese margen.',
  },
]

export default audits
