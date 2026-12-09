import type { ReferenceSection } from '../referenceTables'

/**
 * Tabla de referencia del tema «Streaming y procesamiento de eventos» (lección `streaming-procesamiento-eventos`).
 * Fuentes verificadas (diciembre de 2026); Apache Kafka 4.4.0 es la versión vigente (anuncio del 22 de octubre de 2026,
 * https://kafka.apache.org/blog/2026/10/22/apache-kafka-4.4.0-release-announcement/):
 * - «Design» (https://kafka.apache.org/44/design/design/, 2026): definiciones de at-most-once, at-least-once y
 *   exactly-once; at-least-once por defecto; confirmar antes de procesar = at-most-once, después = at-least-once;
 *   exactly-once hacia otros sistemas requiere su cooperación; orden total dentro de cada partición; compactación.
 * - «Topic Configs» (https://kafka.apache.org/44/configuration/topic-configs/, 2026): retention.ms = 604800000 (7 días),
 *   retention.bytes = -1 (sin límite de tamaño), cleanup.policy = delete por defecto.
 * - «Consumer and Share Consumer Configs» (https://kafka.apache.org/44/configuration/consumer-configs/, 2026):
 *   max.poll.interval.ms = 5 min; max.poll.records = 500; group.protocol = classic por defecto.
 * - «Basic Kafka Operations» (https://kafka.apache.org/44/operations/basic-kafka-operations/, 2026): columna LAG.
 * - «Consumer Rebalance Protocol» (https://kafka.apache.org/44/operations/consumer-rebalance-protocol/, 2026): KIP-848,
 *   incremental y sin barrera global de sincronización; se activa con group.protocol=consumer.
 * - Ventanas, watermark y allowed lateness = 0 por defecto: documentación de Apache Flink, citada en la lección.
 */
const section: ReferenceSection = {
  id: 'streaming-kafka-garantias',
  category: 'Streaming y eventos',
  title: '13. Streaming con Kafka: garantías de entrega, orden, retención, lag y ventanas',
  subtitle:
    'Fuente principal: documentación oficial de Apache Kafka 4.4 (versión vigente, oct. 2026), consultada en diciembre de 2026; ventanas según Apache Flink.',
  headers: ['Concepto', 'Qué es / cuándo importa', 'Regla práctica o trampa típica'],
  rows: [
    {
      term: 'Como máximo una vez (at-most-once)',
      brief: 'Cada mensaje se procesa una vez o ninguna: puede perderse, pero nunca se repite.',
      cells: [
        'Pasa si confirmas el offset ANTES de procesar: si el consumidor cae en medio, ese mensaje se salta',
        'Solo para datos que se pueden perder (muestras de métricas); nunca para pedidos ni pagos',
      ],
    },
    {
      term: 'Al menos una vez (at-least-once)',
      brief: 'Ningún mensaje se pierde, pero alguno puede procesarse dos veces. Es la garantía por defecto de Kafka.',
      cells: [
        'Procesar y después confirmar el offset: un fallo entre ambos pasos repite el mensaje',
        'Vuélvelo seguro con un consumidor idempotente (clave única por evento o tabla de procesados)',
      ],
    },
    {
      term: 'Exactamente una vez (exactly-once)',
      brief: 'Cada mensaje produce su efecto una sola vez, aunque haya reintentos o caídas.',
      cells: [
        'Dentro de Kafka: productor idempotente + transacciones + read_committed (Kafka Streams, Flink)',
        'No cubre correos, cobros ni SQL: guarda el offset junto al resultado o usa un sumidero idempotente',
      ],
    },
    {
      term: 'Orden por partición',
      brief: 'Kafka ordena los registros dentro de cada partición, no entre las particiones de un mismo tema.',
      cells: [
        'Los eventos con la misma clave (pedido_id) van a la misma partición y se leen en orden',
        'Elige la clave según lo que debe ir en orden; una clave muy popular crea una partición caliente',
      ],
    },
    {
      term: 'Retención',
      brief: 'Cuánto tiempo (o cuántos bytes) guarda Kafka un tema antes de borrar sus segmentos más viejos.',
      cells: [
        'Por defecto 7 días (retention.ms) y sin límite de tamaño: marca hasta dónde puedes reprocesar',
        'Un grupo que se atrasa más que la retención pierde eventos; la compactación guarda el último valor por clave',
      ],
    },
    {
      term: 'Consumer lag',
      brief: 'Distancia entre el último offset escrito en una partición y el último que confirmó el grupo.',
      cells: [
        'Columna LAG de kafka-consumer-groups.sh --describe: dice si el grupo da abasto',
        'Alerta si crece sin parar; más consumidores que particiones no lo bajan, quedan ociosos',
      ],
    },
    {
      term: 'Rebalanceo',
      brief: 'Reasignar las particiones de un grupo cuando un consumidor entra, sale o se da por caído.',
      cells: [
        'También lo dispara un consumidor que tarda más que max.poll.interval.ms (5 min) entre dos poll()',
        'Lotes cortos (max.poll.records) y KIP-848 (group.protocol=consumer) para no frenar a todo el grupo',
      ],
    },
    {
      term: 'Ventanas y watermark',
      brief: 'Cortar un flujo infinito en tramos de tiempo de evento (tumbling, deslizantes, de sesión) para agregarlo.',
      cells: [
        'Agregados de negocio por minuto u hora; el watermark decide cuándo cerrar y emitir cada ventana',
        'Agrupar por la hora del servidor; y olvidar los eventos tardíos: Flink los descarta por defecto',
      ],
    },
  ],
}

export default section
