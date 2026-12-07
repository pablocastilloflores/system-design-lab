import type { GlossaryExtension } from '../glossary'

const ext: GlossaryExtension = {
  entries: {
    'Procesamiento de flujos': {
      term: 'Procesamiento de flujos (stream processing)',
      simple:
        'Procesar los eventos a medida que llegan, como un flujo que nunca termina, en vez de esperar a juntar todos los datos para un proceso por lotes nocturno. Se apoya en un log como Kafka y en motores como Flink o Kafka Streams.',
    },
    Offset: {
      term: 'Offset (posición en el log)',
      simple:
        'Número correlativo que identifica cada registro dentro de una partición de Kafka. La posición de un consumidor es solo el próximo offset a leer: por eso puede retroceder y reprocesar.',
    },
    'Grupo de consumidores': {
      term: 'Grupo de consumidores (consumer group)',
      simple:
        'Conjunto de consumidores con el mismo nombre que se reparten las particiones de un tema: cada partición va a un solo miembro. Su paralelismo máximo es el número de particiones; otro grupo lee su propia copia de todo.',
    },
    Rebalanceo: {
      term: 'Rebalanceo (rebalance)',
      simple:
        'Reasignar las particiones de un grupo de consumidores cuando un miembro entra, sale o deja de responder. El protocolo nuevo de Kafka (KIP-848) lo hace de forma incremental, sin detener a todo el grupo.',
    },
    'Tiempo de evento': {
      term: 'Tiempo de evento vs. tiempo de procesamiento',
      simple:
        'Tiempo de evento: cuándo ocurrió el hecho en el dispositivo que lo produjo (viaja dentro del evento). Tiempo de procesamiento: la hora del servidor que lo procesa. Los agregados de negocio deben usar el tiempo de evento.',
    },
    'Ventana temporal': {
      term: 'Ventana temporal (window)',
      simple:
        'Tramo de tiempo sobre el que se agrega un flujo infinito. Tumbling: fijas y sin solaparse. Deslizantes: con tamaño y paso, se solapan. De sesión: se cierran tras un hueco de inactividad.',
    },
    Watermark: {
      term: 'Watermark (marca de agua)',
      simple:
        'Marca que viaja en el flujo y declara «el tiempo de evento ya llegó a t»; al pasar el final de una ventana, el resultado se emite. Es una estimación: lo que llega después es un evento tardío.',
    },
    OLAP: {
      term: 'OLAP (procesamiento analítico en línea)',
      simple:
        'Bases de datos pensadas para consultas analíticas que agregan millones de filas (ventas por ciudad y hora), a diferencia de la BD transaccional (OLTP) que atiende pedidos uno a uno. Ej.: ClickHouse, Druid, Pinot.',
    },
    'Almacenamiento columnar': {
      term: 'Almacenamiento columnar (column-oriented)',
      simple:
        'Guardar cada columna por separado en vez de cada fila completa. Una consulta lee solo las columnas que usa y los datos se comprimen mejor; a cambio, leer o cambiar una fila entera cuesta más.',
    },
  },
  aliases: {
    'procesamiento de flujos': 'Procesamiento de flujos',
    'stream processing': 'Procesamiento de flujos',
    'Stream processing': 'Procesamiento de flujos',
    offsets: 'Offset',
    Offsets: 'Offset',
    'grupos de consumidores': 'Grupo de consumidores',
    'Grupos de consumidores': 'Grupo de consumidores',
    'consumer group': 'Grupo de consumidores',
    rebalanceo: 'Rebalanceo',
    rebalanceos: 'Rebalanceo',
    'tiempo de evento': 'Tiempo de evento',
    'event time': 'Tiempo de evento',
    'tiempo de procesamiento': 'Tiempo de evento',
    'ventana temporal': 'Ventana temporal',
    'ventanas temporales': 'Ventana temporal',
    'Ventanas temporales': 'Ventana temporal',
    'ventanas tumbling': 'Ventana temporal',
    'Ventanas tumbling': 'Ventana temporal',
    'ventanas deslizantes': 'Ventana temporal',
    'Ventanas deslizantes': 'Ventana temporal',
    'ventanas de sesión': 'Ventana temporal',
    'Ventanas de sesión': 'Ventana temporal',
    watermark: 'Watermark',
    watermarks: 'Watermark',
    Watermarks: 'Watermark',
    'almacenamiento columnar': 'Almacenamiento columnar',
  },
}

export default ext
