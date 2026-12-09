import type { ReferenceSection } from '../referenceTables'

/**
 * Tabla de referencia del tema «Estructuras probabilísticas» (lección `estructuras-probabilisticas`).
 * Fuentes (las de la lección, más las páginas de Redis y Valkey verificadas en diciembre de 2026):
 * - B. H. Bloom, CACM (1970), https://doi.org/10.1145/362686.362692: falsos positivos, sin falsos negativos.
 * - Apache Cassandra, «Bloom Filters» (2026), https://cassandra.apache.org/doc/latest/cassandra/managing/operating/bloom_filters.html:
 *   bloom_filter_fp_chance de 0.01 a 0.1, 0.01 por defecto.
 * - Flajolet y otros, AofA (2007), https://dmtcs.episciences.org/3545: error estándar ≈ 1.04/√m.
 * - Redis Docs, «HyperLogLog» (2026), https://redis.io/docs/latest/develop/data-types/probabilistic/hyperloglogs/:
 *   hasta 12 KB y error estándar de 0.81 %; PFMERGE une varios.
 * - Cormode y Muthukrishnan, J. Algorithms (2005), https://doi.org/10.1016/j.jalgor.2003.12.001: w = ⌈e/ε⌉,
 *   d = ⌈ln(1/δ)⌉, nunca subestima.
 * - Redis Docs, «Top-K» (2026), https://redis.io/docs/latest/develop/data-types/probabilistic/top-k/: basado en
 *   HeavyKeeper, con un montículo de K candidatos; TOPK.LIST devuelve los elementos.
 * - Redis, «Redis 8 is now GA» (2025), https://redis.io/blog/redis-8-ga/: Bloom, cuckoo, Count-Min y Top-K de serie.
 * - Valkey, «Introducing Bloom Filters for Valkey» (9-abr-2025), https://valkey.io/blog/introducing-bloom-filters/:
 *   módulo valkey-bloom (BSD-3) con comandos BF.*.
 * Cálculos de la lección (fórmula estándar): ~9.6 bits por clave y k = 7 para 1 %; al doble de claves, ~16 %.
 */
const section: ReferenceSection = {
  id: 'estructuras-probabilisticas',
  category: 'Almacenamiento',
  title: '17. Estructuras probabilísticas: qué responde cada una y cuándo no usarla',
  subtitle:
    'Fuentes: Bloom (CACM, 1970), Flajolet y otros (AofA, 2007), Cormode y Muthukrishnan (2005), documentación de Cassandra y Redis (2026) y Valkey (2025).',
  headers: ['Estructura', 'Qué responde / cuándo usarla', 'Error típico o trampa (y cuándo no usarla)'],
  rows: [
    {
      term: 'Filtro de Bloom',
      brief: 'Arreglo de m bits y k hashes que responde «seguro que no» o «quizá» sobre si una clave existe.',
      cells: [
        '«¿Existe?»: corta en RAM las consultas por claves que no existen',
        'Falsos positivos (~1 % con 9.6 bits por clave y k = 7); «quizá» se confirma con la BD',
      ],
    },
    {
      term: 'Bloom: tamaño y borrado',
      brief: 'Se dimensiona para un número esperado de claves n, y el filtro básico no permite borrar.',
      cells: [
        'm/n = −ln p / (ln 2)² bits por clave y k = (m/n)·ln 2, con n fijado antes',
        'Con el doble de claves pasa de 1 % a ~16 %: reconstruir; para borrar, filtro cuckoo',
      ],
    },
    {
      term: 'Árbol LSM y SSTable',
      brief: 'Escrituras juntadas en memoria que se vuelcan a disco como archivos ordenados e inmutables (SSTables).',
      cells: [
        'Mucha escritura: Cassandra, RocksDB, Bigtable; un filtro por SSTable evita abrirla',
        'Cassandra: bloom_filter_fp_chance 0.01 por defecto; 0.01 usa ~3× la RAM de 0.1',
      ],
    },
    {
      term: 'HyperLogLog',
      brief: 'Estima cuántos elementos distintos hubo con memoria fija; en Redis, PFADD, PFCOUNT y PFMERGE.',
      cells: [
        '«¿Cuántos distintos?»: ≤ 12 KB por clave en Redis; PFMERGE une días sin releer',
        '0.81 % es error estándar, no máximo; no dice quién vino ni sirve para intersecciones',
      ],
    },
    {
      term: 'Count-Min Sketch',
      brief: 'Tabla de d filas × w columnas que estima cuántas veces apareció algo con el mínimo de d contadores.',
      cells: [
        '«¿Cuántas veces?» de los frecuentes; w = ⌈e/ε⌉ y d = ⌈ln(1/δ)⌉',
        'Solo cuenta de más, hasta ε·N: ruido para la cola larga; w fija el margen, d la probabilidad',
      ],
    },
    {
      term: 'Top-K',
      brief: 'Los K elementos más frecuentes de un flujo: conteo aproximado más un montículo con K candidatos.',
      cells: [
        'Productos más vistos o la clave popular antes de que caliente un shard',
        'El Count-Min no guarda claves: los candidatos van aparte; TOPK.* de Redis usa HeavyKeeper',
      ],
    },
    {
      term: 'Redis 8 / Valkey',
      brief: 'Redis 8 trae de serie Bloom, cuckoo, Count-Min y Top-K; Valkey es el fork BSD de la Linux Foundation.',
      cells: [
        'Usa BF.*, CMS.*, TOPK.* y PF* ya probados antes de programar tu propia estructura',
        'Valkey: HyperLogLog incluido y Bloom con el módulo valkey-bloom (2025); revisa qué trae',
      ],
    },
    {
      term: 'Estructura exacta (UNIQUE, contador)',
      brief: 'Índice UNIQUE o contador exacto en la BD o en Redis: cero error, memoria proporcional a los datos.',
      cells: [
        'Dinero, permisos y unicidad legal; o datos que caben con holgura en memoria',
        'El filtro va delante para ahorrar consultas, nunca en lugar de la restricción UNIQUE',
      ],
    },
  ],
}

export default section
