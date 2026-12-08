import type { AiAuditCase } from '../challenges'

/**
 * Auditoría del tema «Streaming y procesamiento de eventos» (lección `streaming-procesamiento-eventos`).
 * Fuentes verificadas (Apache Kafka 4.4, versión vigente desde el 22 de octubre de 2026; consultadas en dic. 2026):
 * - «Consumer and Share Consumer Configs» (https://kafka.apache.org/44/configuration/consumer-configs/, 2026):
 *   max.poll.interval.ms = 300000 (5 min) por defecto; si poll() no se llama antes, el consumidor se considera caído
 *   y el grupo rebalancea. max.poll.records = 500 por defecto. session.timeout.ms no se admite con group.protocol=consumer.
 * - Javadoc de KafkaConsumer 4.4 (https://kafka.apache.org/44/javadoc/org/apache/kafka/clients/consumer/KafkaConsumer.html, 2026),
 *   «Detecting Consumer Failures»: si no se llama a poll() a tiempo, el cliente deja el grupo y commitSync() puede fallar;
 *   recomienda bajar max.poll.records o procesar en otro hilo con pause(); confirmar después de procesar da at-least-once.
 * - «Basic Kafka Operations» (https://kafka.apache.org/44/operations/basic-kafka-operations/, 2026):
 *   kafka-consumer-groups.sh --describe muestra CURRENT-OFFSET, LOG-END-OFFSET y LAG.
 * Supuestos didácticos: 0.8 s por pedido, 4 particiones y 4 pedidos/s de carga de prueba.
 */
const audits: AiAuditCase[] = [
  {
    id: 'audit-kafka-poll-lento',
    number: 15,
    title: '15. Consumidor de facturas en Kafka: lag que no para de crecer y rebalanceos sin fin',
    difficulty: 'Avanzado',
    context:
      'La IA generó este consumidor que emite la factura de cada pedido (tema «pedidos» con 4 particiones y 4 instancias en el grupo):',
    aiCode: `props.put("group.id", "facturas-pdf");
props.put("enable.auto.commit", "false");
// max.poll.records y max.poll.interval.ms: valores por defecto (500 y 5 min)
consumer.subscribe(List.of("pedidos"));

while (true) {
  ConsumerRecords<String, Pedido> lote = consumer.poll(Duration.ofSeconds(1));
  for (ConsumerRecord<String, Pedido> r : lote) {
    Factura f = apiFiscal.emitir(r.value()); // ⚠️ ~0.8 s por pedido en hora pico
    almacen.subir("facturas/" + r.key() + ".pdf", pdf.generar(f));
  }
  consumer.commitSync();
}`,
    question:
      'En la hora pico, `kafka-consumer-groups.sh --describe` muestra un LAG que crece sin parar, los logs repiten rebalanceos cada pocos minutos con `CommitFailedException` y la API fiscal registra facturas duplicadas. ¿Cuál es la causa?',
    options: [
      'Un lote de hasta 500 pedidos × ~0.8 s tarda ~400 s entre dos `poll()`, más que los 300 s de `max.poll.interval.ms`: el consumidor se da por caído y deja el grupo, su `commitSync()` falla y el nuevo dueño de la partición relee el lote desde el último offset confirmado, con el mismo resultado.',
      'Faltan consumidores: con 8 instancias en el grupo el lag bajaría a la mitad, porque Kafka reparte cada lote entre todos los miembros.',
      '`session.timeout.ms` es demasiado bajo: el broker expulsa al consumidor porque deja de recibir sus latidos mientras emite facturas; basta con subirlo a 10 minutos.',
    ],
    correctIndex: 0,
    whyItFails:
      'Kafka considera caído a un consumidor que no vuelve a llamar a `poll()` antes de `max.poll.interval.ms` (5 min por defecto), y 500 × 0.8 s = 400 s lo supera en cada lote. Como el offset solo se confirma al final, el `commitSync()` llega tarde y falla, otro miembro repite pedidos ya facturados (at-least-once) y vuelve a pasarse del límite: rebalanceo tras rebalanceo, el offset no avanza y el lag crece (y sumar instancias no ayuda: con 4 particiones, la quinta queda ociosa).',
    correctFix:
      'Que cada lote tarde mucho menos que el límite: bajar `max.poll.records` (p. ej. 50 × 0.8 s = 40 s frente a 300 s) o, si la API fiscal es impredecible, procesar en un pool de hilos, pausar la partición con `pause()`, seguir llamando a `poll()` y confirmar el offset solo al terminar. Y como la entrega es al menos una vez, hacer idempotente el efecto: una clave por `pedido_id` para que un reintento no emita otra factura.',
    verificationProof:
      'En staging, simular 0.8 s por pedido y una carga de 4 pedidos/s durante 30 min (por debajo de los 5/s que dan 4 consumidores a 0.8 s cada uno): `kafka-consumer-groups.sh --describe --group facturas-pdf` debe mostrar un LAG estable cerca de 0, los logs 0 rebalanceos y 0 `CommitFailedException`, y la API fiscal simulada exactamente 1 factura por `pedido_id`.',
  },
]

export default audits
