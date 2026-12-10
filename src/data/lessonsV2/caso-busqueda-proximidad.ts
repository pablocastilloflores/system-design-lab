import type { Lesson } from '../types'

/**
 * Módulo 09 · Caso completo HLD/LLD — Búsqueda por proximidad (lugares y repartidores cercanos).
 * Siete pasos de documento de diseño: requisitos, estimación, API, modelo de datos, HLD, LLD a fondo, fallos y 10×.
 * Fuentes: ver `references` (visibles para el alumno).
 * Las cifras de carga del caso (20 M lugares, 50 M usuarios diarios, 500,000 repartidores, posición cada 4 s, SLO de 30 s,
 * 3,000 pedidos/s) son SUPUESTOS didácticos, no mediciones.
 */
const lesson: Lesson = {
  id: 'caso-busqueda-proximidad',
  moduleId: '09-sistemas-completos',
  levelId: 4,
  orderInModule: 30,
  template: 'v2',
  title: 'Caso completo: HLD/LLD · Búsqueda por proximidad (lugares y repartidores cercanos)',
  summary:
    'Un documento de diseño completo para responder «qué hay cerca de mí»: restaurantes casi estáticos y repartidores que se mueven cada pocos segundos. Por qué un B-Tree sobre latitud y longitud no sirve, celdas como clave (geohash, quadtree, H3), PostGIS con GiST, Redis GEO con frescura garantizada y qué hacer con zonas densas, bordes del mapa y privacidad.',
  durationMin: 20,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: [
    'calculo-rapido',
    'api-gateway-versionado',
    'cache-y-cdn',
    'sql-vs-nosql-indices',
    'replicacion-sharding-cap',
    'diseno-acortador-urls',
  ],
  introducesTerms: ['Índice geoespacial', 'Geohash', 'Quadtree', 'H3'],
  relatedChallengeIds: ['reto-indice-bloqueos', 'reto-hot-shard', 'reto-cache-stampede'],
  youWillLearn: [
    'Cómo separar dos variantes del mismo problema: lugares casi estáticos (lectura) y objetos en movimiento (escritura) con un SLO de frescura',
    'Por qué un índice B-Tree sobre latitud y longitud filtra mal, y cómo las celdas convierten una pregunta 2D en una clave 1D',
    'Geohash a fondo: prefijos, precisión, el problema del borde (celda + 8 vecinas) y el filtro final con haversine',
    'Cuándo usar quadtree, H3 o PostGIS con índice GiST y ST_DWithin',
    'Cómo manejar zonas densas, el antimeridiano, posiciones obsoletas y la privacidad de la ubicación',
  ],
  defaultSim: {
    scenarioKind: 'locks',
    qps: 1500,
    replicas: 3,
    cacheEnabled: true,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'REST',
    indexOptimized: true,
  },
  mission: {
    title: 'Mini-misión: «Restaurantes a 2 km» sin escanear medio planeta',
    goalText:
      'La búsqueda de lugares recibe 1,500 QPS y la BD filtra con un B-Tree sobre latitud: lee franjas enormes y se satura. Sin bajar los QPS, logra 0% de errores, p95 < 110 ms y CPU de BD < 40%.',
    hint: 'Primero cambia la forma de buscar: un índice geoespacial (celdas o GiST) lee solo las celdas cercanas. Después, como muchos usuarios preguntan por las mismas celdas, cachea por celda para que la BD solo vea los fallos.',
    initialSim: {
      scenarioKind: 'locks',
      qps: 1500,
      replicas: 3,
      cacheEnabled: false,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'REST',
      indexOptimized: false,
    },
    levers: ['indexOptimized'],
    solutionHintPatch: { indexOptimized: true, cacheEnabled: true },
    evaluate: (p, res) => ({
      passed:
        p.qps >= 1500 &&
        Boolean(p.indexOptimized) &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 110 &&
        res.dbCpuPct < 40,
      progressText: `QPS: ${p.qps} · Índice geoespacial: ${p.indexOptimized ? 'ON' : 'OFF'} · Caché por celda: ${p.cacheEnabled ? 'ON' : 'OFF'} · Errores: ${res.errorRatePct}% · p95: ${res.p95LatencyMs} ms · CPU BD: ${res.dbCpuPct}%`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'prox-1',
      shortTitle: 'Requisitos',
      tag: 'PROBLEMA',
      title: 'Requisitos, invariante y SLO de frescura: lo que está quieto y lo que se mueve',
      paragraphs: [
        'El feed copiaba cada post a muchas listas para que leer fuera barato. Ahora la pregunta cambia de forma: ya no es «qué publicaron los que sigo», sino «qué hay cerca de mí». Uber contó en 2015 que sus conductores enviaban su posición cada 4 segundos mientras se movían (High Scalability, 2015): un dato que se consulta sin parar y que además envejece en segundos.',
        'Diseñamos la búsqueda «qué hay cerca de mí» de una app de comida a domicilio. Tiene dos variantes que parecen iguales y no lo son. (A) Lugares: «restaurantes abiertos a menos de 2 km», ordenados por distancia. (B) Objetos en movimiento: «repartidores libres cerca de este restaurante», para asignarles un pedido.',
        'La diferencia está en cuánto cambian los datos. Un restaurante casi nunca se muda: su posición es casi estática y se lee millones de veces. Un repartidor envía su posición cada pocos segundos (supuesto: cada 4 s), y esa posición envejece enseguida: la de hace dos minutos puede estar a un kilómetro de la real. En (A) dominan las lecturas; en (B), las escrituras.',
        'Requisitos no funcionales (supuestos): buscar lugares con p95 < 200 ms; buscar repartidores con p95 < 100 ms, porque el servicio de asignación lo llama varias veces por pedido; aguantar ciudades muy densas y la caída de un nodo. Un restaurante recién dado de alta puede tardar unos minutos en aparecer: ahí la frescura no es crítica.',
        'La invariante y el SLO de frescura: (1) todo resultado está de verdad dentro del radio pedido, medido con la distancia real y no «más o menos en la zona»; (2) ningún repartidor aparece si su última posición tiene más de 30 s (supuesto). Fuera de alcance: rutas y tiempos de llegada, el algoritmo de asignación, dibujar el mapa y buscar por nombre.',
      ],
      callout: {
        kind: 'idea',
        title: 'Ya lo sabes · Nuevo aquí',
        text: 'Ya lo sabes: por qué un índice ordena una sola columna (SQL vs. NoSQL, índices y transacciones), la caché con TTL (Estrategias de caché y CDN), repartir por clave entre nodos (Replicación, sharding y CAP), no prometer un orden estable al paginar (APIs que evolucionan) y convertir datos en códigos cortos (Acortador de URLs). Nuevo aquí: un índice de dos dimensiones (celdas o árboles que agrupan lo cercano) y los datos efímeros con objetivo de frescura: una posición que deja de valer a los pocos segundos.',
      },
      why: 'Buscar «lo cercano» parece un WHERE más, pero es una pregunta en DOS dimensiones (latitud y longitud) y, en el caso de los repartidores, sobre datos que cambian más de cien mil veces por segundo (supuesto del paso 2). Las herramientas que ya conoces (índices de una columna, caché por URL, shards por id) fallan aquí de formas muy instructivas.',
      infoCard: {
        title: 'Documento de diseño · Sección 1',
        rows: [
          { label: '(A) Lugares', value: 'Casi estáticos · se leen mucho' },
          { label: '(B) Repartidores', value: 'Se mueven · posición cada 4 s', highlight: 'warn' },
          { label: 'Invariante', value: 'Todo resultado ≤ radio real', highlight: 'good' },
          { label: 'SLO de frescura', value: 'Ninguna posición > 30 s', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'Lugares', value: 'Lectura intensiva', tone: 'olive' },
        { label: 'Repartidores', value: 'Escritura intensiva', tone: 'coral' },
      ],
      diagramNote: 'La misma pregunta, «qué hay cerca», con dos clientes: quien busca restaurantes y quien asigna repartidores',
      changedNodeIds: ['places', 'loc'],
      nodes: [
        {
          id: 'user',
          label: 'App Cliente',
          sublabel: 'Restaurantes a 2 km',
          kind: 'client',
          x: 95,
          y: 120,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Pide los lugares cercanos a su posición, ordenados por distancia.',
            analogy: 'Preguntar en la calle «¿hay una farmacia por aquí?».',
            samplePayload: 'GET /v1/places/nearby?lat=19.4326&lng=-99.1332&radius=2000',
          },
        },
        { id: 'courier', label: 'App Repartidor', sublabel: 'Posición cada 4 s', kind: 'client', x: 95, y: 320, tone: 'amber', status: 'hot' },
        { id: 'places', label: 'Servicio de Lugares', sublabel: 'Datos casi estáticos', kind: 'api', x: 390, y: 120, tone: 'blue', status: 'highlighted' },
        { id: 'loc', label: 'Servicio de Ubicaciones', sublabel: 'Datos efímeros', kind: 'service', x: 390, y: 320, tone: 'coral', status: 'highlighted', badge: 'FRESCURA 30 s' },
        { id: 'assign', label: 'Asignación', sublabel: 'Elige repartidor', kind: 'service', x: 650, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'user', to: 'places', type: 'request', label: 'GET /nearby' },
        { id: 'e2', from: 'courier', to: 'loc', type: 'event', label: 'Posición' },
        { id: 'e3', from: 'assign', to: 'loc', type: 'request', label: 'Cercanos' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e2', durationMs: 520, dwellMs: 100 },
        { edgeId: 'e3', durationMs: 620, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'prox-2',
      shortTitle: 'Estimación',
      tag: 'TÉCNICA',
      title: 'Napkin math: (A) se lee, (B) se escribe, y eso pide dos almacenes',
      paragraphs: [
        'Mismo método de la lección de estimación rápida: supuestos explícitos, 1 día ≈ 100,000 s y pico ≈ 3× el promedio. Ninguna cifra de este paso es una medición: son supuestos didácticos para decidir la forma del sistema, no su tamaño exacto.',
        'Lugares (A): 20 millones de lugares; 50 millones de usuarios activos al día con 5 búsquedas cada uno → 250 millones al día ÷ 100,000 s = 2,500 búsquedas/s, y en el pico ≈ 7,500/s. Escrituras: 1 millón de altas y cambios al día ≈ 10/s. Cientos de lecturas por cada escritura: terreno de caché y réplicas de lectura.',
        'Disco de (A): 20 millones × ~1 KB (nombre, categoría, coordenadas, horario) ≈ 20 GB. Cabe en un PostgreSQL con réplicas: el reto no es el tamaño, sino responder «cerca de» rápido. A ~455 QPS útiles por réplica (70 % de los ~650 en que satura el simulador del curso), 7,500 búsquedas/s pedirían ~17 réplicas si todas llegaran a la BD: hay que cachear.',
        'Repartidores (B): 500,000 conectados en el pico, cada uno envía su posición cada 4 s → 500,000 ÷ 4 = 125,000 escrituras/s. Las lecturas son menos: 3,000 pedidos/s en el pico × 3 búsquedas para asignar ≈ 9,000/s. Aquí manda la escritura, al revés que en (A).',
        'Memoria de (B): 500,000 × ~100 bytes (id, coordenadas, hora) ≈ 50 MB más la sobrecarga de la estructura: cabe holgado en RAM. Pero escribir 125,000 filas/s en disco, con índices y réplicas, sería caro e inútil, porque cada dato vence en segundos. Conclusión: dos almacenes distintos para dos patrones de acceso opuestos.',
      ],
      why: 'Los supuestos de este paso tienen base real: en su charla de QCon London 2015, Matt Ranney (Uber) explicó que los conductores enviaban su posición cada 4 segundos mientras se movían, y que esas actualizaciones marcaban el ritmo de escritura del sistema de despacho (High Scalability, 2015). Un dato que cambia tan rápido y vence tan pronto pide un almacén distinto del de los lugares, que casi no cambian.',
      commonMistake:
        'Guardar cada posición de repartidor como una fila nueva en la base de datos principal «por si acaso». Son 125,000 inserciones por segundo de datos que valen 30 s: llenas disco, índices y réplicas de basura. La posición actual va en memoria; si necesitas el historial (auditar rutas, entrenar modelos), envíalo aparte a Kafka y procésalo fuera del camino crítico.',
      infoCard: {
        title: 'Supuestos → consecuencias',
        rows: [
          { label: '(A) Lecturas', value: '7,500/s pico → caché por celda', highlight: 'good' },
          { label: '(A) Datos', value: '~20 GB → 1 BD + réplicas', highlight: 'good' },
          { label: '(B) Escrituras', value: '125,000/s → en memoria', highlight: 'warn' },
          { label: '(B) Datos', value: '~50 MB que vencen en 30 s' },
        ],
      },
      hudPills: [
        { label: '(A) Lecturas', value: '7,500/s (supuesto)', tone: 'olive' },
        { label: '(B) Escrituras', value: '125,000/s (supuesto)', tone: 'coral' },
      ],
      diagramNote: 'Las posiciones van a memoria; los lugares, a la base de datos durable',
      changedNodeIds: ['geo', 'db'],
      simPreset: { scenarioKind: 'locks', qps: 1500, replicas: 3, cacheEnabled: true, indexOptimized: true, nodeFailure: false },
      nodes: [
        { id: 'client', label: 'Apps', sublabel: 'Clientes + repartidores', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'Servicios', sublabel: 'Sin estado', kind: 'api', x: 390, y: 220, tone: 'blue', status: 'normal' },
        { id: 'geo', label: 'Redis', sublabel: 'Posiciones en RAM', kind: 'cache', x: 645, y: 120, tone: 'coral', status: 'highlighted', badge: '125k escr/s' },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Lugares ~20 GB', kind: 'db', x: 645, y: 320, tone: 'olive', status: 'highlighted', badge: '~10 escr/s' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Búsquedas' },
        { id: 'e2', from: 'api', to: 'geo', type: 'event', label: 'Posiciones' },
        { id: 'e3', from: 'api', to: 'db', type: 'request', label: 'Lugares' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 560, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'prox-3',
      shortTitle: 'API',
      tag: 'TÉCNICA',
      title: 'API: buscar con cursor lo que está quieto, pedir los K más cercanos de lo que se mueve',
      paragraphs: [
        'GET /v1/places/nearby?lat=19.4326&lng=-99.1332&radius=2000&category=restaurant&limit=20 responde 200 con {items: [{place_id, name, lat, lng, distance_m}], next_cursor}, ordenados por distancia. El radio va en metros y tiene un tope (supuesto: 50 km); fuera de rango, o con coordenadas inválidas, responde 400.',
        'Paginación por cursor, la que viste en la lección «APIs que evolucionan»: el cursor es opaco y codifica la distancia y el id del último resultado, además del centro y el radio. La página siguiente pide «más lejos que (distance_m, place_id)». Con OFFSET, un lugar que se agrega entre una página y otra haría saltar o repetir resultados.',
        'POST /v1/couriers/{id}/location con {lat, lng, accuracy_m, recorded_at} responde 204. Es idempotente: guarda «la última posición», no suma nada. Si llega una posición con recorded_at más viejo que la guardada (la red reordenó los paquetes), se descarta. En producción la app suele mandarla por la conexión de WebSockets que ya tiene abierta, con el mismo contrato.',
        'GET /internal/couriers/nearby?lat=…&lng=…&radius=3000&limit=10 lo usa solo el servicio de asignación. Devuelve los K repartidores más cercanos, cada uno con age_s (segundos desde su última posición). No lleva cursor, por la razón que explica el recuadro «Cuándo no usarlo».',
      ],
      why: 'El orden de las coordenadas es una fuente clásica de errores: las personas dicen «latitud, longitud», pero la geometría usa (x, y). RFC 7946 (2016), el estándar de GeoJSON, fijó que los dos primeros valores son longitud y latitud, «precisamente en ese orden», igual que Redis y PostGIS. Y pedir los K más cercanos sin cursor sigue la misma honestidad: no prometas un orden estable sobre algo que se mueve.',
      callout: {
        kind: 'warning',
        title: '¿lat, lng o lng, lat?',
        text: 'Redis (GEOADD, GEOSEARCH) y PostGIS (ST_MakePoint) reciben primero la longitud y luego la latitud, como (x, y). Las API públicas suelen usar lat, lng. Nombra los campos y conviértelos en un solo lugar del código: invertirlos manda el restaurante a otro continente o produce un error de rango.',
      },
      whenNotToUse:
        'No pongas paginación por cursor en la búsqueda de objetos que se mueven: entre una página y la siguiente el orden por distancia ya cambió, y el cursor promete una estabilidad que no existe. Pide los K más cercanos y repite la consulta si hace falta. El cursor sí tiene sentido para lugares, que casi no se mueven.',
      infoCard: {
        title: 'Contrato de la API',
        rows: [
          { label: 'GET /places/nearby', value: '200 · cursor · 400 si radio > tope', highlight: 'good' },
          { label: 'POST /location', value: '204 · descarta lo viejo' },
          { label: 'GET /couriers/nearby', value: 'Top K + age_s · sin cursor', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Lugares', value: 'Paginación por cursor', tone: 'olive' },
        { label: 'Repartidores', value: 'Top K, sin cursor', tone: 'coral' },
      ],
      diagramNote: 'Lugares con cursor desde la BD; posiciones de repartidores a memoria, y siempre gana la más reciente',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Apps', sublabel: 'lat, lng, radius', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'API de Proximidad',
          sublabel: 'Contrato explícito',
          kind: 'api',
          x: 390,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Valida coordenadas y radio, ordena por distancia y pagina con cursor solo lo que no se mueve.',
            analogy: 'La guía de un centro comercial: te dice qué tiendas están a menos de 100 pasos, de la más cercana a la más lejana.',
            samplePayload: '200 {"items":[{"place_id":"p-77","distance_m":340}],"next_cursor":"eyJkIjozNDAs…"}',
          },
        },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Lugares', kind: 'db', x: 645, y: 320, tone: 'olive', status: 'normal' },
        { id: 'geo', label: 'Redis', sublabel: 'Última posición', kind: 'cache', x: 645, y: 120, tone: 'coral', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'GET /nearby' },
        { id: 'e2', from: 'api', to: 'db', type: 'response', label: 'Página + cursor' },
        { id: 'e3', from: 'api', to: 'geo', type: 'event', label: 'POST location' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 600, dwellMs: 300 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'prox-4',
      shortTitle: 'Modelo de datos',
      tag: 'CLAVE',
      title: 'Modelo de datos: por qué un B-Tree sobre lat y lng filtra mal, y celdas como clave',
      paragraphs: [
        'Primer intento: places(place_id PK, name, category, lat, lng, updated_at) con un índice B-Tree sobre lat y otro sobre lng. La pregunta «a menos de 2 km» se aproxima con un rectángulo: WHERE lat BETWEEN :lat1 AND :lat2 AND lng BETWEEN :lng1 AND :lng2. Parece razonable. No lo es.',
        'Un grado de latitud mide ~111 km, así que ±2 km son unos ±0.018°. El índice sobre lat encuentra rápido esa franja… pero la franja le da la vuelta al planeta: incluye todos los lugares de esa latitud en todos los países. Después hay que descartar casi todos por lng. El índice sobre lng tiene el mismo problema con una franja de polo a polo.',
        'Un índice compuesto (lat, lng) tampoco lo arregla: el B-Tree ordena primero por lat, y con un rango en la primera columna la segunda ya no acota el recorrido. Combinar dos índices sigue leyendo dos franjas enormes para quedarse con su cruce diminuto. El B-Tree es unidimensional; la pregunta es bidimensional. El rectángulo filtra mal.',
        'La idea que lo resuelve: partir el mapa en celdas y darle a cada una una clave que preserve la cercanía. El Geohash hace eso: intercala los bits de longitud y latitud y los escribe en base 32, así que las celdas vecinas suelen compartir prefijo. Una clave de 5 caracteres es una celda de ~4.9 × 4.9 km en el ecuador; un sexto carácter la divide en 32 subceldas.',
        'Con eso, el modelo queda places(…, geog, geohash5) con un B-Tree normal sobre geohash5. «Dame lo que hay en estas celdas» se vuelve WHERE geohash5 IN (…): una pregunta unidimensional que el B-Tree resuelve bien. La otra opción es un índice geoespacial (spatial index) de verdad, como GiST en PostGIS, que organiza rectángulos en vez de valores sueltos; lo verás en el LLD.',
      ],
      commonMistake:
        'Crear CREATE INDEX ON places(lat, lng) y darlo por resuelto porque EXPLAIN muestra «Index Scan». El índice se usa, sí, pero recorre una franja de miles de kilómetros. Compara filas leídas contra filas devueltas con EXPLAIN (ANALYZE, BUFFERS): si lees cientos de miles para devolver 20, el índice no está filtrando.',
      why: 'Las bases de datos nacieron para ordenar una sola columna (nombres, fechas, ids). Cuando los mapas y los teléfonos con GPS volvieron cotidiana la pregunta «qué hay cerca», hizo falta traducir dos dimensiones a algo que un índice pueda recorrer: celdas con clave (geohash, H3) o árboles de rectángulos (R-Tree, el que usa GiST en PostGIS).',
      infoCard: {
        title: 'Rectángulo con B-Tree vs. celdas',
        rows: [
          { label: 'B-Tree sobre lat', value: 'Franja que rodea el planeta', highlight: 'bad' },
          { label: 'B-Tree (lat, lng)', value: 'lng ya no acota el rango', highlight: 'bad' },
          { label: 'B-Tree sobre geohash5', value: '9 celdas de ~4.9 km', highlight: 'good' },
          { label: 'GiST (PostGIS)', value: 'Árbol de rectángulos', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'Problema', value: '2D en un índice 1D', tone: 'coral' },
        { label: 'Solución', value: 'Celdas como clave', tone: 'olive' },
      ],
      diagramNote: 'El índice sobre lat devuelve una franja planetaria; el índice sobre la celda va directo a unas pocas páginas',
      changedNodeIds: ['good'],
      simPreset: { scenarioKind: 'locks', qps: 1500, replicas: 3, cacheEnabled: false, indexOptimized: false, nodeFailure: false },
      nodes: [
        { id: 'api', label: 'Servicio de Lugares', sublabel: 'radio 2 km', kind: 'api', x: 100, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'bad',
          label: 'B-Tree (lat)',
          sublabel: 'BETWEEN ±0.018°',
          kind: 'btree',
          x: 380,
          y: 120,
          tone: 'coral',
          status: 'hot',
          badge: 'FRANJA',
          inspector: {
            role: 'Encuentra rápido todas las filas de una latitud… en todo el planeta.',
            analogy: 'Buscar a un vecino recorriendo toda la avenida que cruza el continente.',
            samplePayload: 'WHERE lat BETWEEN 19.414 AND 19.451 → cientos de miles de filas',
          },
        },
        {
          id: 'good',
          label: 'B-Tree (geohash5)',
          sublabel: 'WHERE IN (9 celdas)',
          kind: 'btree',
          x: 380,
          y: 320,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Convierte la pregunta 2D en 9 búsquedas por clave sobre un índice normal.',
            analogy: 'El casillero de tu manzana y los 8 de alrededor, en vez de toda la avenida.',
            samplePayload: 'WHERE geohash5 IN (celda, 8 vecinas)',
          },
        },
        { id: 'db', label: 'Páginas 8 KB', sublabel: 'Pocas lecturas', kind: 'pages', x: 650, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'bad', type: 'error', label: 'Rectángulo' },
        { id: 'e2', from: 'api', to: 'good', type: 'request', label: '9 celdas' },
        { id: 'e3', from: 'good', to: 'db', type: 'response', label: 'Pocas páginas' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e2', durationMs: 600, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 600, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'prox-5',
      shortTitle: 'HLD',
      tag: 'SOLUCIÓN',
      title: 'HLD: lugares con índice geoespacial y caché por celda; repartidores en Redis GEO con TTL',
      paragraphs: [
        'Dos caminos, porque los datos se comportan distinto. Lugares: app → balanceador → Servicio de Lugares (sin estado) → Redis como caché por celda → PostgreSQL con PostGIS (primario + réplicas de lectura) como fuente de verdad. Repartidores: app → Servicio de Ubicaciones → Redis con un índice GEO en memoria, sin pasar por la BD.',
        'Caché por celda, no por URL: dos personas a 50 m mandan coordenadas distintas y nunca compartirían una clave basada en la URL. La clave es la celda más el filtro: places:{geohash5}:restaurant. El servicio calcula las 9 celdas que cubren el radio, las pide a Redis (Cache-Aside), filtra por distancia real, ordena y pagina.',
        'Escrituras de lugares: van al primario, y un evento (vía Outbox o CDC) invalida las claves de la celda afectada. Un lugar nuevo aparece en minutos: lo que pedían los requisitos. Las celdas del centro de una ciudad son claves calientes; cuando vencen, protégelas de la estampida con coalescing, como en la lección de caché.',
        'Repartidores: GEOADD couriers:{ciudad} lng lat courier_id guarda o mueve al repartidor; GEOSEARCH couriers:{ciudad} FROMLONLAT lng lat BYRADIUS 3 km ASC COUNT 10 WITHDIST devuelve los más cercanos con su distancia. Por dentro es un sorted set cuyo score es un geohash de 52 bits (documentación de Redis). La ciudad es la clave de partición natural.',
        'El SLO de frescura necesita TTL, pero en Redis el TTL vence claves completas: un miembro de un sorted set, y por tanto de un índice GEO, no puede vencer solo. Desde Redis 7.4 hay vencimiento por campo, pero solo en hashes (HEXPIRE). Solución: un segundo sorted set last_seen:{ciudad} con score = hora; un barrido cada pocos segundos quita de ambos a quien lleve más de 30 s sin reportar.',
      ],
      why: 'Separar los caminos evita los dos extremos malos: meter 125,000 escrituras/s de datos efímeros en la BD que sirve a los lugares, o servir lugares casi estáticos desde memoria sin durabilidad. Cada dato va al almacén que coincide con su ciclo de vida: lo durable a PostgreSQL, lo que vence en segundos a Redis.',
      callout: {
        kind: 'warning',
        title: 'Barrer no basta: filtra también al leer',
        text: 'Si el barrido se atrasa, el SLO se rompe en silencio. Al leer, cruza cada candidato con last_seen y descarta los de más de 30 s. El barrido ahorra memoria; el filtro al leer garantiza la frescura.',
      },
      hudPills: [
        { label: 'Lugares', value: 'PostGIS + caché por celda', tone: 'olive' },
        { label: 'Repartidores', value: 'Redis GEO + last_seen', tone: 'coral' },
      ],
      diagramNote: 'Las búsquedas de lugares pasan por la caché por celda; las posiciones viven solo en Redis GEO',
      changedNodeIds: ['places', 'redis'],
      simPreset: { scenarioKind: 'locks', qps: 1500, replicas: 3, cacheEnabled: true, indexOptimized: true, nodeFailure: false },
      nodes: [
        { id: 'client', label: 'Apps', sublabel: 'Clientes + repartidores', kind: 'client', x: 95, y: 215, tone: 'amber', status: 'normal' },
        { id: 'lb', label: 'Balanceador', sublabel: 'Enruta por ruta', kind: 'lb', x: 290, y: 215, tone: 'olive', status: 'normal' },
        { id: 'places', label: 'Servicio de Lugares', sublabel: 'Sin estado', kind: 'api', x: 485, y: 110, tone: 'blue', status: 'highlighted' },
        { id: 'db', label: 'PostgreSQL + PostGIS', sublabel: 'Índice GiST', kind: 'db', x: 635, y: 215, tone: 'olive', status: 'normal', badge: 'VERDAD' },
        {
          id: 'redis',
          label: 'Redis',
          sublabel: 'Celdas + GEO',
          kind: 'cache',
          x: 485,
          y: 325,
          tone: 'coral',
          status: 'highlighted',
          inspector: {
            role: 'Guarda dos cosas desechables: resultados por celda (caché) y la última posición de cada repartidor (índice GEO).',
            analogy: 'Una pizarra en la central de despacho: se borra y se reescribe todo el día, y nadie la usa como archivo.',
            samplePayload: 'GEOSEARCH couriers:cdmx FROMLONLAT -99.13 19.43 BYRADIUS 3 km ASC COUNT 10 WITHDIST',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'lb', type: 'request', label: 'Petición' },
        { id: 'e2', from: 'lb', to: 'places', type: 'request', label: 'GET /nearby' },
        { id: 'e3', from: 'places', to: 'db', type: 'request', label: 'Miss de celda' },
        { id: 'e4', from: 'lb', to: 'redis', type: 'event', label: 'GEOADD', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 580, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 580, dwellMs: 120 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 240, burst: 'ok' },
        { edgeId: 'e4', durationMs: 560, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'prox-6',
      shortTitle: 'LLD a fondo',
      tag: 'TÉCNICA',
      title: 'LLD: geohash y sus bordes, quadtree, H3, PostGIS y el filtro final con haversine',
      paragraphs: [
        'Cómo se construye un geohash: divide el rango de longitud [−180, 180] en dos; si el punto cae en la mitad derecha, bit 1; si no, 0. Repite con la latitud [−90, 90] y alterna. Cada 5 bits forman un carácter en base 32: más caracteres, celda más pequeña. Redis guarda una variante como entero de 52 bits; GEOHASH devuelve el texto estándar de 11 caracteres.',
        'Precisión (documentación de Elasticsearch, peor caso en el ecuador): 5 caracteres ≈ 4.9 × 4.9 km; 6 ≈ 1.2 km × 609 m; 7 ≈ 153 × 152 m. Regla práctica: elige la longitud cuya celda sea al menos tan ancha como el radio; para 2 km, 5 caracteres. Lejos del ecuador los meridianos se juntan y las celdas se angostan de este a oeste: haz la cuenta con tu latitud.',
        'El problema del borde: dos puntos a 10 m pueden caer en celdas distintas, incluso sin prefijo en común. Redis lo advierte: prefijo parecido implica cercanía, pero no al revés. Si buscas solo en tu celda, pierdes el restaurante de enfrente. Por eso se busca en la celda y sus 8 vecinas: GEOSEARCH revisa justamente «1+8 áreas» y descarta lo que queda fuera.',
        'Las 9 celdas forman un cuadrado de unas 3 celdas de lado: traen candidatos de más. El último filtro es la distancia real. La fórmula de haversine calcula la distancia sobre una esfera: descartas lo que supera el radio, ordenas y cortas en K. Redis la usa y advierte que, como la Tierra no es una esfera perfecta, el error puede llegar a 0.5% en el peor caso.',
        'Quadtree (Finkel y Bentley, 1974): empieza con el mapa entero, pártelo en 4 cuadrantes y vuelve a partir cada cuadrante que tenga más de K lugares (supuesto: 100). Quedan celdas diminutas en el centro de la ciudad y enormes en el desierto: se adapta a la densidad, cosa que un geohash de longitud fija no hace. Suele vivir en memoria y reconstruirse desde la BD.',
        'El quadtree encaja con lugares, que casi no cambian: 20 millones ÷ 100 por hoja ≈ 200,000 hojas. Con repartidores que se mueven cada 4 s tendrías que mover puntos entre hojas y partir o fusionar nodos sin parar, con bloqueos de por medio. Para objetos móviles, una rejilla fija (el geohash de Redis) es más simple.',
        'H3 (Uber, código abierto desde 2018) cubre el planeta con hexágonos en 16 resoluciones (0 a 15); cada una tiene celdas de ~1/7 del área de la anterior. Áreas promedio según h3geo.org: res 7 ≈ 5.16 km², res 8 ≈ 0.74 km², res 9 ≈ 0.105 km². Su ventaja: los 6 vecinos de un hexágono están a la misma distancia del centro; un cuadrado tiene vecinos de lado y de esquina.',
        'Uber lo usa para analizar la ciudad por celdas y fijar precios dinámicos. Límites: una celda hija solo está contenida aproximadamente en su padre, y cada resolución tiene 12 pentágonos inevitables (h3geo.org). Brilla al agregar y comparar zonas (pedidos por celda); igual que con geohash, el resultado final se filtra con la distancia real.',
        'Sin inventar nada: PostGIS. Columna geog geography(Point, 4326), CREATE INDEX … USING GIST (geog) y WHERE ST_DWithin(geog, :punto, 2000); con geography el radio va en metros. GiST implementa un R-Tree sobre las cajas que envuelven cada geometría: ST_DWithin usa el índice como prefiltro y luego hace la prueba exacta (documentación de PostGIS). Sin USING GIST obtienes un B-Tree inútil.',
      ],
      why: 'El geohash nació en 2008, cuando Gustavo Niemeyer lanzó geohash.org, un servicio que convertía coordenadas en URLs cortas, pariente del acortador del primer caso. Después se supo que la idea central, intercalar los bits de las dos coordenadas, ya estaba en un informe de G. M. Morton de 1966, la base de la llamada curva Z. Lo nuevo de Niemeyer fue escribir el resultado en base 32 para que una persona pudiera leerlo y copiarlo.',
      callout: {
        kind: 'idea',
        title: 'Cuál elegir',
        text: 'Lugares en PostgreSQL: PostGIS + GiST. Objetos móviles en memoria: Redis GEO (geohash). Densidad muy desigual en una estructura propia en memoria: quadtree. Agregar y comparar zonas (demanda, precios, mapas de calor): H3.',
      },
      whenNotToUse:
        'Si tienes 5,000 lugares en una sola ciudad, no construyas geohash, quadtree ni H3 a mano: PostGIS con un índice GiST responde de sobra y te ahorra mantener una estructura propia. Las celdas hechas a mano pagan su costo cuando la carga obliga a cachear por zona, a repartir en shards o a mantener posiciones en memoria.',
      commonMistake:
        'Buscar solo en la celda del usuario («mismo prefijo de geohash = cerca»). Funciona en la demo, con el punto en el centro de una celda, y falla con quien está en el borde: el restaurante de enfrente queda en la celda vecina y desaparece. Siempre celda + 8 vecinas, y siempre el filtro final por distancia real.',
      infoCard: {
        title: 'Precisión y tamaños (fuentes)',
        rows: [
          { label: 'Geohash 5 / 6 / 7', value: '4.9 km · 1.2 km × 609 m · 153 m' },
          { label: 'H3 res 7 / 8 / 9', value: '5.16 · 0.74 · 0.105 km²' },
          { label: 'Celda + vecinas', value: '1 + 8 áreas (Redis)', highlight: 'good' },
          { label: 'Error haversine', value: 'Hasta 0.5% (Redis)', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Bordes', value: 'Celda + 8 vecinas', tone: 'olive' },
        { label: 'Filtro final', value: 'Haversine + top K', tone: 'blue' },
      ],
      diagramNote: 'Celdas o GiST traen candidatos de sobra; la distancia real decide quién entra en el resultado',
      changedNodeIds: ['cells', 'filter'],
      simPreset: { scenarioKind: 'locks', qps: 1500, replicas: 3, cacheEnabled: true, indexOptimized: true, nodeFailure: false },
      nodes: [
        { id: 'api', label: 'Servicio', sublabel: 'Centro + radio', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'cells',
          label: 'Redis GEOSEARCH',
          sublabel: '1 + 8 áreas',
          kind: 'cache',
          x: 390,
          y: 120,
          tone: 'coral',
          status: 'highlighted',
          inspector: {
            role: 'Calcula los rangos de score de la celda y sus vecinas y trae todo lo que cae en ellos.',
            analogy: 'Revisar tu cuadra y las 8 de alrededor, no solo la tuya.',
            samplePayload: 'GEOSEARCH couriers:cdmx FROMLONLAT -99.13 19.43 BYRADIUS 2 km ASC COUNT 20',
          },
        },
        { id: 'db', label: 'PostGIS', sublabel: 'GiST + ST_DWithin', kind: 'db', x: 390, y: 320, tone: 'olive', status: 'normal' },
        { id: 'filter', label: 'Filtro', sublabel: 'Haversine + top K', kind: 'service', x: 650, y: 220, tone: 'lavender', status: 'highlighted', badge: '≤ RADIO' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'cells', type: 'request', label: '9 celdas' },
        { id: 'e2', from: 'api', to: 'db', type: 'request', label: 'Alternativa' },
        { id: 'e3', from: 'cells', to: 'filter', type: 'response', label: 'Candidatos' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 140, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'prox-7',
      shortTitle: 'Fallos y 10×',
      tag: 'RESUMEN',
      title: 'Fallos, trade-offs y 10×: zonas densas, bordes del mapa, posiciones viejas y privacidad',
      paragraphs: [
        'Zonas densas: si repartes por ciudad o por celda, el centro, o un estadio cuando termina el partido, se vuelve un shard caliente. Respuestas: celdas más finas donde hay más densidad (lo que hace el quadtree, o subir de resolución en H3), partir la celda caliente en subceldas repartidas entre nodos y caché con coalescing para las lecturas repetidas.',
        'Bordes del mapa: en el antimeridiano (longitud ±180°, que cruza Fiyi) la celda vecina al este de 179.9° está en −179.9°: el cálculo de vecinas debe dar la vuelta, y un rectángulo que cruza esa línea se parte en dos. Cerca de los polos, Redis no indexa latitudes más allá de ±85.05112878°. El índice geography de PostGIS sí maneja polos y antimeridiano.',
        'Posiciones obsoletas: un repartidor entra a un túnel o se queda sin batería. Sin TTL seguiría «disponible» en su última esquina y recibiría pedidos que no puede tomar. El barrido más el filtro al leer cumplen el SLO de 30 s; recorded_at descarta posiciones viejas que llegan tarde, y age_s le dice a la asignación cuánto confiar en cada una.',
        'Privacidad: la ubicación exacta revela dónde vive y trabaja una persona, y el RGPD europeo nombra los datos de localización como dato personal (art. 4.1, 2016). Guarda la posición precisa solo mientras el repartidor está en turno, muestra al cliente una posición aproximada, limita quién puede consultarla, no la escribas en logs y fija un plazo de borrado para el historial.',
        '10× (supuesto: 1.25 millones de posiciones/s): reparte Redis GEO por ciudad y, en las grandes, por celda H3 de resolución baja; una búsqueda junto al borde consulta 2 shards y une resultados. Que la app envíe menos cuando el repartidor está detenido. Para lugares, 10× lecturas significa más réplicas y más aciertos de caché por celda: 20 GB siguen cabiendo en una BD.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto cierras el bloque de leer mucho: copiar a tiempo (feed), indexar en dos dimensiones (cerca de mí) y dejar vencer lo efímero. Lo que falta es el sentido contrario: empujar cada mensaje a quien está conectado, una sola vez, en orden y sin perderlo aunque el teléfono se desconecte a mitad. Ese es el chat en tiempo real.',
      },
      recapTable: {
        headers: ['Decisión', 'Alternativa descartada', 'Motivo', 'Fuente'],
        rows: [
          ['Dos caminos: lugares en BD, repartidores en memoria', 'Un solo almacén para todo', 'Uno se lee mucho y casi no cambia; el otro se escribe 125,000 veces/s y vence en 30 s', 'Supuestos del paso 2'],
          ['Celdas (geohash) o GiST como clave de búsqueda', 'B-Tree sobre lat y lng por separado', 'El rectángulo lee franjas que rodean el planeta', 'Documentación de PostGIS (USING GIST, ST_DWithin)'],
          ['Celda + 8 vecinas', 'Solo la celda propia', 'Prefijo común implica cerca, pero no al revés', 'Documentación de Redis: GEOHASH y GEOADD («1+8 áreas»)'],
          ['Longitud 5 para un radio de 2 km', 'Longitud fija sin mirar el radio', '5 caracteres ≈ 4.9 × 4.9 km; 6 ≈ 1.2 km × 609 m', 'Documentación de Elasticsearch, geohash grid'],
          ['Filtro final con haversine', 'Devolver todo lo de las 9 celdas', 'Las celdas traen candidatos fuera del radio; error ≤ 0.5%', 'Documentación de Redis, GEOADD'],
          ['Redis GEO + last_seen + filtro al leer', 'TTL por miembro del índice GEO', 'EXPIRE vence claves; HEXPIRE (7.4) solo aplica a hashes', 'Documentación de Redis (GEOADD, HEXPIRE)'],
          ['Quadtree para densidad desigual', 'Rejilla fija en todo el mapa', 'Celdas pequeñas solo donde hay muchos puntos', 'Finkel y Bentley, Acta Informatica (1974)'],
          ['H3 para agregar por zonas', 'Cuadrados para comparar zonas', 'Vecinos a una sola distancia; res 8 ≈ 0.74 km²', 'h3geo.org; Uber Engineering (2018)'],
          ['Posición aproximada y retención corta', 'Guardar todo para siempre', 'La ubicación es dato personal', 'RGPD, art. 4.1 (2016)'],
        ],
      },
      hudPills: [
        { label: 'Zona densa', value: 'Celdas más finas', tone: 'coral' },
        { label: 'A 10×', value: 'Shard por ciudad / celda', tone: 'blue' },
      ],
      diagramNote: 'El router reparte por celda; la del estadio se calienta y hay que subdividirla',
      changedNodeIds: ['hot'],
      simPreset: { scenarioKind: 'hotshard', qps: 1500, replicas: 3, cacheEnabled: true, nodeFailure: false },
      nodes: [
        { id: 'router', label: 'Router por celda', sublabel: 'shard(ciudad, celda)', kind: 'lb', x: 155, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 's1', label: 'Shard norte', sublabel: 'Carga normal', kind: 'db', x: 540, y: 110, tone: 'lavender', status: 'normal' },
        { id: 's2', label: 'Shard sur', sublabel: 'Carga normal', kind: 'db', x: 650, y: 220, tone: 'lavender', status: 'normal' },
        {
          id: 'hot',
          label: 'Celda del estadio',
          sublabel: 'Subdividir',
          kind: 'db',
          x: 540,
          y: 330,
          tone: 'coral',
          status: 'hot',
          badge: 'CALIENTE',
          inspector: {
            role: 'Le tocó la celda donde decenas de miles de personas piden comida a la vez al terminar el partido.',
            analogy: 'La única caja abierta del supermercado justo cuando sale el público del estadio.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'router', to: 's1', type: 'request', label: 'Celda A' },
        { id: 'e2', from: 'router', to: 's2', type: 'request' },
        { id: 'e3', from: 'router', to: 'hot', type: 'error', label: 'Ráfaga' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 200, burst: 'ok', parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 760, dwellMs: 360, burst: 'fail' },
      ],
    },
  ],
  references: [
    {
      title: 'GEOADD',
      publisher: 'Redis',
      year: 2026,
      url: 'https://redis.io/docs/latest/commands/geoadd/',
      confidence: 'alta',
      note: 'Sorted set con geohash de 52 bits y error de hasta 0.5 %.',
    },
    {
      title: 'Tables of Cell Statistics Across Resolutions',
      publisher: 'H3 (h3geo.org)',
      year: 2026,
      url: 'https://h3geo.org/docs/core-library/restable/',
      confidence: 'alta',
      note: 'Áreas promedio de celda por resolución.',
    },
    {
      title: 'H3: Uber\'s Hexagonal Hierarchical Spatial Index',
      publisher: 'Uber Engineering',
      year: 2018,
      url: 'https://www.uber.com/us/en/blog/h3/',
      confidence: 'media',
      note: 'Por qué hexágonos y uso en precios dinámicos.',
    },
    {
      title: 'ST_DWithin',
      publisher: 'PostGIS Project',
      year: 2026,
      url: 'https://postgis.net/docs/ST_DWithin.html',
      confidence: 'alta',
      note: 'Distancia en metros con prefiltro por índice espacial.',
    },
    {
      title: 'Geohash grid aggregation',
      publisher: 'Elastic',
      year: 2026,
      url: 'https://www.elastic.co/docs/reference/aggregations/search-aggregations-bucket-geohashgrid-aggregation',
      confidence: 'alta',
      note: 'Tamaño de celda por longitud de geohash.',
    },
    {
      title: 'Quad trees: a data structure for retrieval on composite keys',
      publisher: 'Acta Informatica (Springer)',
      year: 1974,
      url: 'https://doi.org/10.1007/BF00288933',
      confidence: 'alta',
      note: 'Paper original del quadtree (Finkel y Bentley).',
    },
  ],
}

export default lesson
