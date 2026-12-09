import type { ReferenceSection } from '../referenceTables'

/**
 * Tabla resumen de los 8 casos HLD/LLD del módulo 09 (`09-sistemas-completos`), en el orden del módulo:
 * diseno-acortador-urls, caso-chat-tiempo-real, caso-reservas-asiento, caso-news-feed-timeline,
 * caso-asistente-rag-produccion, caso-notificaciones, caso-pagos-ledger y caso-busqueda-proximidad.
 * Cada patrón y cada cifra salen del paso de estimación, del LLD o de la recapTable de su lección; las cifras son los
 * SUPUESTOS didácticos de cada caso, no mediciones. Las fuentes externas están en las `references` de cada lección.
 */
const section: ReferenceSection = {
  id: 'casos-hld-lld-resumen',
  category: 'Casos completos',
  title: '18. Casos HLD/LLD del curso: patrón dominante y cuello de botella',
  subtitle:
    'Resume los 8 casos completos del módulo 09 de este curso (2026); las cifras son los supuestos didácticos de cada lección.',
  headers: ['Caso', 'Patrón dominante', 'Cuello de botella principal'],
  rows: [
    {
      term: 'Acortador de URLs',
      brief: 'Convertir una URL larga en un código Base62 corto y redirigir cada clic con un 302.',
      cells: [
        'Caché de lectura (cache-aside) delante de PostgreSQL; códigos Base62 desde un contador por bloques',
        'Las redirecciones: 100 lecturas por escritura (~3,000 QPS pico) y la estampida de un enlace viral',
      ],
    },
    {
      term: 'Chat en tiempo real',
      brief: 'Mensajería tipo WhatsApp o Discord con entrega en vivo, historial y usuarios desconectados.',
      cells: [
        'Pasarelas WebSocket, un escritor por conversación con seq y mensajes particionados por conversación',
        'Escribir y repartir: ~75,000 entregas/s en pico y ~2 millones de WebSockets abiertos',
      ],
    },
    {
      term: 'Reservas de asientos',
      brief: 'Vender entradas numeradas sin vender jamás dos veces el mismo asiento.',
      cells: [
        'UPDATE condicional atómico (AVAILABLE → HELD → SOLD), sala de espera e Idempotency-Key',
        'La contención: miles de intentos por las mismas filas en el minuto de apertura, no el volumen',
      ],
    },
    {
      term: 'News feed / timeline',
      brief: 'Mostrar a cada usuario las publicaciones recientes de las cuentas que sigue.',
      cells: [
        'Fanout híbrido: on-write a timelines en Redis, on-read para celebridades; paginación por cursor',
        'El fanout: una cuenta con 50 millones de seguidores convierte un post en 50 millones de inserciones',
      ],
    },
    {
      term: 'Asistente RAG en producción',
      brief: 'Asistente que responde con los documentos privados de cada empresa sin mezclar datos entre ellas.',
      cells: [
        'Dos caminos (ingesta asíncrona y consulta con streaming) y filtro de tenant dentro de la búsqueda',
        'Los tokens del LLM (~80,000/s de entrada en pico) y la RAM del índice vectorial, no la CPU',
      ],
    },
    {
      term: 'Notificaciones (push, email, SMS)',
      brief: 'Avisar a millones de personas por varios canales sin duplicar avisos ni despertar a nadie de noche.',
      cells: [
        'Colas y workers separados por prioridad y canal, con deduplicación por Idempotency-Key',
        'Las ráfagas: una campaña de ~5,600/s (10× el pico transaccional) y las cuotas de cada proveedor',
      ],
    },
    {
      term: 'Pagos y ledger',
      brief: 'Cobrar sin cobrar dos veces y registrar cada centavo con su origen y su destino.',
      cells: [
        'Ledger de partida doble inmutable como fuente de verdad e Idempotency-Key en cada eslabón',
        'La cuenta caliente de comisiones (~600 escrituras/s en una fila) y los timeouts ambiguos del PSP',
      ],
    },
    {
      term: 'Búsqueda por proximidad',
      brief: 'Responder «qué hay cerca de mí» para lugares casi fijos y para repartidores que se mueven.',
      cells: [
        'Celdas como clave (geohash + 8 vecinas o GiST); lugares en la BD y repartidores en Redis GEO',
        'Las posiciones de repartidores: ~125,000 escrituras/s que vencen en 30 s, caras e inútiles en disco',
      ],
    },
  ],
}

export default section
