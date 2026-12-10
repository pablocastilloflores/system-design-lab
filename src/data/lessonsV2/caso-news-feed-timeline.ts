import type { Lesson } from '../types'

/**
 * Módulo 09 · Caso completo HLD/LLD — News Feed / Timeline. Reescritura v2 de la lección existente.
 * Siete pasos de documento de diseño: requisitos, estimación, API, modelo de datos, HLD, LLD a fondo, fallos y 10×.
 * Fuentes: ver `references` (visibles para el alumno).
 * Las cifras de carga del caso (100 M DAU, 100 páginas/día, 200 seguidores de promedio, 1 KB por post) son SUPUESTOS didácticos.
 */
const lesson: Lesson = {
  id: 'caso-news-feed-timeline',
  moduleId: '09-sistemas-completos',
  levelId: 4,
  orderInModule: 20,
  template: 'v2',
  title: 'Caso completo: HLD/LLD · News feed / timeline',
  summary:
    'Un documento de diseño completo para el feed de una red social: requisitos, estimación del costo del fanout, API con cursor, modelo de datos, HLD, y a fondo el problema de la celebridad, el fanout híbrido, la paginación por cursor y los borrados que no resucitan.',
  durationMin: 18,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: [
    'calculo-rapido',
    'cache-y-cdn',
    'sql-vs-nosql-indices',
    'replicacion-sharding-cap',
    'objetos-busqueda-media',
    'outbox-cdc-idempotencia',
  ],
  introducesTerms: ['Paginación por cursor', 'Fanout-on-write', 'Fanout-on-read', 'Tombstone'],
  relatedChallengeIds: ['reto-hot-shard', 'reto-cache-stampede'],
  youWillLearn: [
    'Cómo fijar requisitos, invariante de privacidad y alcance de un feed antes de dibujar cajas',
    'Por qué el costo del fanout lo dominan unas pocas cuentas enormes, no el promedio',
    'La diferencia entre fanout-on-write, fanout-on-read y el enfoque híbrido para celebridades',
    'Por qué paginar con cursor y no con OFFSET en un feed vivo',
    'Cómo borrar con lápidas (tombstones) y versiones para que un reintento tardío no resucite un post',
  ],
  defaultSim: {
    scenarioKind: 'stampede',
    qps: 2000,
    replicas: 4,
    cacheEnabled: true,
    cacheTtlSec: 120,
    nodeFailure: false,
    protocol: 'REST',
    stampedeProtection: true,
  },
  mission: {
    title: 'Mini-misión: Una celebridad publica y su clave caliente expira',
    goalText:
      'Sirve 2,000 lecturas de feed/s con caché activa mientras expira la clave del post de una celebridad: logra 0% de errores, p95 < 95 ms y CPU de BD < 50%.',
    hint: 'Más TTL o más réplicas no evitan que miles de lecturas fallen a la vez cuando la clave expira. Agrupa los fallos de caché por clave (una sola petición recalcula, el resto espera) y dale margen a la API.',
    initialSim: {
      scenarioKind: 'stampede',
      qps: 2000,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 120,
      nodeFailure: false,
      protocol: 'REST',
      stampedeProtection: false,
    },
    levers: ['stampedeProtection'],
    solutionHintPatch: { stampedeProtection: true, replicas: 4 },
    evaluate: (p, res) => ({
      passed:
        p.qps >= 2000 &&
        p.cacheEnabled &&
        Boolean(p.stampedeProtection) &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 95 &&
        res.dbCpuPct < 50,
      progressText: `Protección stampede: ${p.stampedeProtection ? 'ON' : 'OFF'} · p95: ${res.p95LatencyMs} ms (meta < 95) · CPU BD: ${res.dbCpuPct}% · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'feed-1',
      shortTitle: 'Requisitos',
      tag: 'PROBLEMA',
      title: 'Requisitos, invariante y alcance de un feed',
      paragraphs: [
        'En el acortador, cada enlace se escribía una vez y se leía miles. En un feed pasa algo más difícil: cada post se escribe una vez, pero debe aparecer en el inicio de todos tus seguidores. Twitter contó que un tweet de Lady Gaga, con 31 millones de seguidores entonces, podía tardar hasta 5 minutos en llegar a todos (High Scalability, 2013). ¿Dónde se va ese tiempo y cómo se evita?',
        'Diseñamos el inicio (home timeline) de una red social: la lista de publicaciones recientes de las cuentas que sigues. Requisitos funcionales: publicar un post con texto y fotos; seguir y dejar de seguir cuentas; leer el feed por páginas mientras haces scroll; y borrar un post o hacerlo privado.',
        'Requisitos no funcionales: abrir el feed debe sentirse instantáneo (p95 de decenas de milisegundos en el servidor); un post nuevo puede tardar unos segundos en llegar a tus seguidores (consistencia eventual aceptable); y el feed debe seguir vivo aunque falle una zona. Aquí preferimos disponibilidad: un feed algo atrasado es mejor que una pantalla de error.',
        'La invariante de negocio: un post borrado, o que dejó de ser visible para ti, nunca vuelve a aparecer en tu feed, ni por un reintento ni por una caché vieja. Podemos fallar en frescura; no en privacidad.',
        'Queda FUERA de alcance: el ranking con aprendizaje automático (usaremos orden cronológico inverso), anuncios, búsqueda, notificaciones push, mensajes directos y moderación. Las fotos se suben con URL prefirmada a Object Storage y se sirven por CDN, como viste en la lección de object storage: aquí solo guardamos su referencia.',
      ],
      callout: {
        kind: 'idea',
        title: 'Ya lo sabes · Nuevo aquí',
        text: 'Ya lo sabes: medir lecturas contra escrituras y el método de 7 pasos (Acortador de URLs), la caché en RAM y la estampida (Estrategias de caché y CDN), paginar con cursor (APIs que evolucionan), repartir datos entre máquinas (Replicación, sharding y CAP) y publicar eventos sin perderlos (Outbox, CDC e Idempotencia). Nuevo aquí: el fanout, es decir, copiar cada post al publicarlo, armar el feed al leerlo o un híbrido según el autor, y las lápidas (tombstones) para que un borrado llegue también a todas las copias.',
      },
      why: 'Un feed es un sistema de lectura masiva cuyas escrituras se multiplican. Twitter, en 2013, leía timelines a unas 300,000 consultas por segundo frente a unos 5,000 tweets por segundo de promedio (High Scalability, 2013, resumiendo la charla «Timelines at Scale» de Raffi Krikorian).',
      infoCard: {
        title: 'Documento de diseño · Sección 1',
        rows: [
          { label: 'Funcional', value: 'Publicar · Seguir · Leer · Borrar' },
          { label: 'No funcional', value: 'Lectura rápida · Frescura de segundos' },
          { label: 'Invariante', value: 'Nada borrado o privado reaparece', highlight: 'good' },
          { label: 'Fuera de alcance', value: 'Ranking ML · Anuncios · Búsqueda', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Prioridad', value: 'Disponibilidad (AP)', tone: 'blue' },
        { label: 'Invariante', value: '0% contenido revocado', tone: 'olive' },
      ],
      diagramNote: 'Un autor publica una vez; muchos lectores leen muchas veces',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'author', label: 'Autor', sublabel: 'POST /posts', kind: 'client', x: 115, y: 120, tone: 'amber', status: 'normal' },
        { id: 'reader', label: 'Lectores', sublabel: 'GET /feed (×100)', kind: 'client', x: 115, y: 320, tone: 'blue', status: 'normal' },
        {
          id: 'api',
          label: 'Servicio de Feed',
          sublabel: 'Arma tu inicio',
          kind: 'api',
          x: 400,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Junta los posts recientes de las cuentas que sigues y te los entrega por páginas.',
            analogy: 'El quiosquero que te arma cada mañana un fajo con los diarios de tus columnistas favoritos.',
            samplePayload: 'GET /feed?limit=20 → 200 {"items":[…],"next_cursor":"…"}',
          },
        },
        { id: 'db', label: 'Posts', sublabel: 'Fuente de verdad', kind: 'db', x: 650, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'author', to: 'api', type: 'request', label: 'Publica 1 vez' },
        { id: 'e2', from: 'reader', to: 'api', type: 'request', label: 'Lee muchas veces' },
        { id: 'e3', from: 'api', to: 'db', type: 'request', label: 'Guarda / consulta' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 120, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'feed-2',
      shortTitle: 'Estimación',
      tag: 'TÉCNICA',
      title: 'Napkin math: 100 lecturas por post y un fanout que explota con las celebridades',
      paragraphs: [
        'Mismo método de la lección de estimación rápida: supuestos explícitos, 1 día ≈ 100,000 s y pico ≈ 3× el promedio. Todos los números de este paso son supuestos didácticos para razonar, no mediciones de una red social real.',
        'Supuestos: 100 millones de usuarios activos diarios (DAU); cada uno carga 100 páginas de feed al día y publica 1 vez al día. Lecturas: 10¹⁰ al día ÷ 10⁵ s = 100,000 lecturas/s de promedio (~300,000 en pico). Publicaciones: 10⁸ ÷ 10⁵ = 1,000 posts/s (~3,000 en pico). Proporción lectura:escritura de 100:1.',
        'El dato que cambia el diseño es el Fanout: cada post debe llegar a todos los seguidores del autor. Con 200 seguidores de promedio (supuesto), 1,000 posts/s se vuelven 200,000 inserciones de timeline por segundo. Pero una cuenta con 50 millones de seguidores genera 50 millones de inserciones con un solo post: 250 segundos de toda esa capacidad para una foto.',
        'Memoria: guardar los últimos 800 ids por usuario (como Twitter en 2013) × 16 bytes (id del post + puntaje) ≈ 13 KB por usuario; × 100 M DAU ≈ 1.3 TB antes de la sobrecarga de Redis: hace falta un clúster con sharding. Posts: 10⁸/día × 1 KB ≈ 100 GB/día ≈ 36 TB/año, sin contar fotos (que van a Object Storage).',
      ],
      why: 'Los picos de un feed no los anuncia el promedio. El 3 de agosto de 2013, durante la emisión de «El castillo en el cielo» en Japón, Twitter registró 143,199 tweets en un segundo, unas 25 veces su promedio de entonces (unos 5,700 por segundo); el mismo post recuerda que en el Mundial de 2010 cada gol lo dejaba caído por momentos (blog de Twitter, 2013). Por eso se estima el peor caso.',
      commonMistake:
        'Calcular solo con el promedio de seguidores. El costo del fanout lo dominan unas pocas cuentas enormes: el promedio (200) esconde la cola larga (50 millones). Pregunta siempre por el peor autor, no por el típico.',
      infoCard: {
        title: 'Supuestos → consecuencias',
        rows: [
          { label: 'Lecturas', value: '100,000/s → precalcular', highlight: 'good' },
          { label: 'Inserciones de fanout', value: '200,000/s de promedio' },
          { label: '1 post de celebridad', value: '50 M inserciones', highlight: 'bad' },
          { label: 'Timelines en RAM', value: '~1.3 TB → clúster Redis', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Lecturas', value: '100,000/s (supuesto)', tone: 'amber' },
        { label: 'Posts', value: '1,000/s (supuesto)', tone: 'blue' },
        { label: 'Fanout', value: '200,000 inserciones/s', tone: 'coral' },
      ],
      diagramNote: 'Un post normal llega a 200 timelines; uno de celebridad, a 50 millones',
      changedNodeIds: ['celeb'],
      nodes: [
        { id: 'normal', label: 'Autor normal', sublabel: '200 seguidores', kind: 'client', x: 115, y: 120, tone: 'olive', status: 'normal' },
        {
          id: 'celeb',
          label: 'Celebridad',
          sublabel: '50 M seguidores',
          kind: 'client',
          x: 115,
          y: 320,
          tone: 'coral',
          status: 'hot',
          inspector: {
            role: 'Una sola cuenta cuyo post multiplica el trabajo de escritura por millones.',
            analogy: 'Un cartero que debe entregar la misma carta en cada casa de una ciudad entera, una por una.',
            samplePayload: '1 post × 50,000,000 seguidores = 50,000,000 inserciones',
          },
        },
        { id: 'queue', label: 'Workers de fanout', sublabel: '200k inserciones/s', kind: 'queue', x: 400, y: 220, tone: 'blue', status: 'normal' },
        { id: 'cache', label: 'Timelines Redis', sublabel: '~1.3 TB en RAM', kind: 'cache', x: 650, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'normal', to: 'queue', type: 'event', label: '×200' },
        { id: 'e2', from: 'celeb', to: 'queue', type: 'error', label: '×50,000,000' },
        { id: 'e3', from: 'queue', to: 'cache', type: 'request', label: 'Inserta ids' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 120, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'feed-3',
      shortTitle: 'API',
      tag: 'TÉCNICA',
      title: 'API: publicar con Idempotency-Key, leer con cursor',
      paragraphs: [
        'POST /posts con {text, media_ids, visibility} y la cabecera Idempotency-Key responde 201 con {post_id}. Si la app reintenta tras perder la respuesta, la misma clave devuelve el mismo post en vez de publicarlo dos veces. Errores: 400 si el cuerpo es inválido, 422 si reutilizas la clave con otro contenido y 429 si publicas demasiado rápido.',
        'GET /feed?limit=20&cursor=… responde 200 con {items, next_cursor}. Es paginación por cursor: el cliente pide «los siguientes 20 después de este punto» devolviendo tal cual el texto opaco que recibió; por dentro es el id del último post visto. Un cursor alterado o demasiado viejo responde 400 y la app recarga desde arriba.',
        'PUT /users/{id}/following/{target} sigue a una cuenta y DELETE sobre la misma ruta deja de seguirla: repetirlos deja el mismo estado, así que no necesitan clave. DELETE /posts/{id} responde 204 (404 si no existe, 403 si no es tuyo) y PATCH /posts/{id} cambia la visibilidad.',
      ],
      why: 'Slack contó en 2017 por qué su API pasó de OFFSET a cursores (Michael Hahn, Slack Engineering): con datos que se escriben sin parar, la ventana de cada página se corre y repite o salta resultados. Eligió un cursor opaco, codificado en Base64, para poder cambiar por dentro la forma de paginar de cada endpoint sin romper a quien usa la API. Un feed, donde siempre entra contenido arriba, sufre lo mismo.',
      callout: {
        kind: 'idea',
        title: '¿Por qué un cursor opaco?',
        text: 'Si el cliente no sabe qué hay dentro del cursor, puedes cambiar su contenido (de post_id a post_id + puntaje de ranking) sin romper las apps ya instaladas. Codifícalo (por ejemplo en base64) y fírmalo o valídalo al recibirlo.',
      },
      whenNotToUse:
        'La paginación por cursor no permite saltar a «la página 37» ni mostrar «página 3 de 120». En un panel de administración con datos que casi no cambian, OFFSET con un total puede ser más cómodo. En un feed infinito nadie salta páginas: el cursor gana.',
      infoCard: {
        title: 'Contrato de la API',
        rows: [
          { label: 'POST /posts', value: '201 · 400 · 422 · 429', highlight: 'good' },
          { label: 'GET /feed', value: '200 {items, next_cursor}' },
          { label: 'PUT/DELETE following', value: 'Idempotentes por naturaleza' },
          { label: 'DELETE /posts/{id}', value: '204 · 403 · 404', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Escritura segura', value: 'Idempotency-Key', tone: 'olive' },
        { label: 'Lectura estable', value: 'next_cursor opaco', tone: 'blue' },
      ],
      diagramNote: 'La app devuelve el cursor tal cual; el servicio sabe interpretarlo',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'App', sublabel: 'Scroll infinito', kind: 'client', x: 135, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'Servicio de Feed',
          sublabel: 'Interpreta el cursor',
          kind: 'api',
          x: 395,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: 'CURSOR',
          inspector: {
            role: 'Convierte el cursor en «posts con id menor que X» y devuelve el siguiente cursor.',
            analogy: 'El marcapáginas de un libro: no dice «página 37», dice «sigue desde aquí».',
            samplePayload: 'GET /feed?limit=20&cursor=eyJiZWZvcmUiOjE4NDJ9',
          },
        },
        { id: 'cache', label: 'Timeline', sublabel: 'Ids ordenados', kind: 'cache', x: 645, y: 220, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'GET + cursor' },
        { id: 'e2', from: 'api', to: 'cache', type: 'request', label: 'id < cursor' },
        { id: 'e3', from: 'api', to: 'client', type: 'response', label: '20 + next_cursor' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'feed-4',
      shortTitle: 'Modelo de datos',
      tag: 'CLAVE',
      title: 'Modelo de datos: fuente de verdad durable, timelines derivados en RAM',
      paragraphs: [
        'Fuente de verdad: posts(post_id, author_id, body, media_keys, visibility, state, version, created_at). El post_id es único y ordenable por tiempo, como los ids Snowflake que Twitter presentó en 2010: ordenar por id equivale a ordenar por fecha y sirve de cursor. state es ACTIVE o DELETED y version sube con cada cambio.',
        'Grafo social: follows(follower_id, followee_id), particionada por follower_id (¿a quién sigo?), y su espejo followers(followee_id, follower_id), particionada por followee_id (¿quién me sigue?, lo que lee el fanout). Mantener ambas direcciones duplica escrituras, pero cada lectura toca una sola partición.',
        'Timelines: en Redis, un conjunto ordenado (sorted set) por usuario, timeline:{user_id}, con el post_id como miembro y como puntaje, recortado a 800 entradas. Solo guarda ids: el contenido se busca después en una caché de posts. Es un dato derivado: si se pierde, se reconstruye desde posts y follows.',
        '¿Por qué este reparto? Los posts necesitan durabilidad y crecen ~36 TB/año: van a una BD con sharding por author_id (SQL particionado o una de columna ancha). Los timelines necesitan lecturas de pocos milisegundos y se pueden reconstruir: van a RAM. Nunca armes el feed con un JOIN de todos los que sigues a 100,000 lecturas/s.',
      ],
      why: 'Twitter llegó a este reparto en 2013: los home timelines vivían en Redis, solo con ids de tweet y de autor, copiados en 3 máquinas y solo para quienes habían entrado en los últimos 30 días; si un timeline no estaba en caché, se reconstruía leyendo del disco (High Scalability, 2013). Tratar el timeline como dato derivado permite guardarlo en RAM sin miedo: perderlo cuesta latencia, no información.',
      whenNotToUse:
        'Materializar timelines sobra con pocos miles de usuarios: un SELECT con índice (author_id, created_at) sobre las cuentas que sigues responde bien y te ahorra workers, Redis y reconstrucciones. Materializa cuando la consulta al leer ya no aguante la carga del paso 2.',
      infoCard: {
        title: 'Dónde vive cada dato',
        rows: [
          { label: 'posts', value: 'BD con sharding por author_id', highlight: 'good' },
          { label: 'follows / followers', value: 'Dos direcciones, dos particiones' },
          { label: 'timeline:{user}', value: 'Redis sorted set · 800 ids', highlight: 'warn' },
          { label: 'Fotos', value: 'Object Storage + CDN' },
        ],
      },
      hudPills: [
        { label: 'Durable', value: 'posts + follows', tone: 'lavender' },
        { label: 'Derivado', value: 'timelines (reconstruibles)', tone: 'olive' },
      ],
      diagramNote: 'Lo que no se puede perder va a la BD; lo que se puede recalcular va a RAM',
      changedNodeIds: ['cache'],
      nodes: [
        { id: 'api', label: 'Servicio de Feed', sublabel: 'Lee ids, luego posts', kind: 'api', x: 115, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'cache',
          label: 'timeline:{user}',
          sublabel: 'Sorted set · 800 ids',
          kind: 'cache',
          x: 390,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'DERIVADO',
          inspector: {
            role: 'Lista ordenada de ids de posts por usuario; se puede reconstruir desde la BD.',
            analogy: 'El índice de tu revista personalizada: dice qué artículos van y en qué orden, pero los artículos viven en otro lado.',
            samplePayload: 'ZREVRANGEBYSCORE timeline:77 (1842 -inf LIMIT 0 20',
          },
        },
        { id: 'db', label: 'posts', sublabel: 'Shard por author_id', kind: 'db', x: 645, y: 120, tone: 'lavender', status: 'normal' },
        { id: 'graph', label: 'follows / followers', sublabel: 'Ambas direcciones', kind: 'db', x: 645, y: 320, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'cache', type: 'request', label: 'Ids de la página' },
        { id: 'e2', from: 'cache', to: 'db', type: 'event', label: 'Reconstruir', dashed: true },
        { id: 'e3', from: 'cache', to: 'graph', type: 'event', label: '¿A quién sigo?', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e2', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 620, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'feed-5',
      shortTitle: 'HLD',
      tag: 'SOLUCIÓN',
      title: 'HLD: el trabajo caro al publicar, el barato al leer',
      paragraphs: [
        'Componentes: API de publicación; BD de posts con outbox_events; relay, cola y workers de fanout; clúster Redis de timelines; caché de posts (el objeto completo por post_id); servicio de Feed que lee, mezcla y filtra; y Object Storage + CDN para las fotos.',
        'Escritura: POST /posts guarda el post y el evento «post_creado» en la misma transacción (Outbox). El relay lo publica en la cola; un worker lee por lotes los seguidores del autor y agrega el post_id a cada timeline:{seguidor}. El autor recibe 201 al instante: la distribución corre después, en segundo plano.',
        'Lectura: GET /feed toma los primeros ids de timeline:{yo}, les suma los posts recientes de las celebridades que sigues, ordena por id, toma 20 y los hidrata (convierte ids en posts completos) desde la caché de posts, y desde la BD solo si falla. Antes de responder descarta borrados y posts que ya no puedes ver, y arma el next_cursor.',
      ],
      why: 'El paso 2 dice que se lee 100 veces más de lo que se escribe: conviene hacer el trabajo caro una vez al publicar para que cada lectura sea barata. Es la idea de una vista materializada: precalcular la respuesta de una consulta muy frecuente en vez de recalcularla en cada petición.',
      hudPills: [
        { label: 'Escritura', value: 'Outbox → fanout async', tone: 'blue' },
        { label: 'Lectura', value: 'Timeline + celebridades', tone: 'olive' },
      ],
      diagramNote: 'Arriba, la ruta de escritura hacia los timelines; abajo, el servicio de Feed que los lee',
      changedNodeIds: ['queue', 'cache'],
      simPreset: { scenarioKind: 'stampede', qps: 2000, replicas: 4, cacheEnabled: true, stampedeProtection: true },
      nodes: [
        { id: 'author', label: 'Autor', sublabel: 'POST /posts', kind: 'client', x: 95, y: 220, tone: 'amber', status: 'normal' },
        { id: 'db', label: 'BD Posts + Outbox', sublabel: 'Fuente de verdad', kind: 'db', x: 300, y: 220, tone: 'lavender', status: 'normal' },
        { id: 'queue', label: 'Workers fanout', sublabel: 'Autores normales', kind: 'queue', x: 500, y: 115, tone: 'blue', status: 'highlighted' },
        {
          id: 'cache',
          label: 'Redis Timelines',
          sublabel: '+ caché de posts',
          kind: 'cache',
          x: 655,
          y: 265,
          tone: 'olive',
          status: 'highlighted',
          badge: 'PRECALCULADO',
          inspector: {
            role: 'Guarda los timelines ya armados y los posts completos para responder en milisegundos.',
            analogy: 'La bandeja de cada vecino en la portería, ya con su correo separado: solo hay que entregarla.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'author', to: 'db', type: 'request', label: 'Post + evento' },
        { id: 'e2', from: 'db', to: 'queue', type: 'event', label: 'Outbox → cola' },
        { id: 'e3', from: 'queue', to: 'cache', type: 'request', label: 'ZADD por seguidor' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 660, dwellMs: 340, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'feed-6',
      shortTitle: 'LLD a fondo',
      tag: 'TÉCNICA',
      title: 'LLD: fanout on write vs. on read, la celebridad, el híbrido, el cursor y los borrados',
      paragraphs: [
        'Fanout-on-write (empujar al publicar): el worker escribe el post_id en el timeline de cada seguidor. Leer es trivial, un rango del sorted set. Pero publicar cuesta tantas escrituras como seguidores tenga el autor, y gastas memoria en timelines de gente que quizá no abra la app hoy.',
        'Fanout-on-read (jalar al leer): no precalculas nada; al abrir el feed buscas los posts recientes de cada cuenta que sigues y los mezclas. Publicar cuesta una escritura, pero cada lectura hace tantas consultas como cuentas sigues (cientos), 100,000 veces por segundo. Es el espejo del anterior: barato escribir, caro leer.',
        'El problema de la celebridad: con fanout-on-write, una cuenta con 50 millones de seguidores ocupa a los workers durante minutos y su post llega tarde a casi todos. Twitter contó que un tweet de Lady Gaga (31 millones de seguidores entonces) podía tardar hasta 5 minutos en llegar a todos (High Scalability, 2013).',
        'Híbrido: fanout-on-write para la mayoría y fanout-on-read solo para las celebridades, por encima de un umbral (p. ej. 100,000 seguidores, un supuesto a calibrar con métricas). Al leer mezclas tu timeline precalculado con los posts recientes de las pocas celebridades que sigues, que están calientes en caché. Twitter describió esta mezcla en 2013.',
        'Cursor, no OFFSET: si entran 5 posts nuevos mientras lees, «OFFSET 20» te repite 5 de la página anterior; y con OFFSET grande la BD lee y descarta todas las filas previas (Slack Engineering, 2017). Con cursor pides «los 20 con post_id menor que X»: la ventana no se mueve aunque entre contenido nuevo arriba.',
        'Borrados: no persigues el post en millones de timelines. Marcas state = DELETED y subes version: una lápida (tombstone). Al hidratar, el servicio de Feed descarta todo post con lápida o que ya no puedes ver, y un worker limpia los timelines después, sin prisa. Ese filtro al leer es lo que protege la invariante.',
        'Reintentos viejos: si un worker lento reprocesa «post_creado» después del borrado, el id vuelve a un timeline, pero la lápida lo filtra al leer: no resucita. El worker además compara versiones y descarta eventos con version menor a la guardada. Y el fanout es idempotente: un ZADD repetido del mismo post_id deja una sola entrada.',
      ],
      why: 'Las lápidas vienen de las bases de datos replicadas. Cassandra no borra un valor al instante: escribe un tombstone, porque si una réplica estaba caída durante el borrado y vuelve con su copia vieja, sin la marca el dato «resucita» como zombi; por eso guarda las lápidas 10 días por defecto (gc_grace_seconds, documentación de Apache Cassandra). Un feed tiene el mismo riesgo: copias del id en millones de timelines.',
      callout: {
        kind: 'warning',
        title: 'Cambios de visibilidad y de seguidores',
        text: 'Si el autor hace privado un post o te bloquea, el filtro al leer lo oculta al instante, aunque el id siga en tu timeline. Si dejas de seguir a alguien, filtra sus posts al leer y límpialos en segundo plano: no esperes a que el worker termine para cumplir la invariante.',
      },
      commonMistake:
        'Borrar físicamente el post y confiar en que desaparezca solo de los timelines y cachés. Un reintento tardío del fanout o una caché vieja lo traen de vuelta, y la BD ya no recuerda que fue borrado. La lápida y el filtro al hidratar son lo que cierra esa puerta.',
      whenNotToUse:
        'El híbrido sobra si ninguna cuenta supera unos miles de seguidores: fanout-on-write puro es más simple de operar y depurar. Añade la ruta de celebridades cuando las métricas muestren colas de fanout de minutos, no antes.',
      infoCard: {
        title: 'Tres estrategias de fanout',
        rows: [
          { label: 'On write', value: 'Lectura barata · escritura × seguidores' },
          { label: 'On read', value: 'Escritura barata · lectura × seguidos', highlight: 'warn' },
          { label: 'Híbrido', value: 'On write + mezcla de celebridades', highlight: 'good' },
          { label: 'Borrado', value: 'Lápida + version + filtro al leer', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'Celebridades', value: 'Mezcla al leer', tone: 'amber' },
        { label: 'Paginación', value: 'post_id < cursor', tone: 'olive' },
        { label: 'Borrados', value: 'Lápida + filtro', tone: 'coral' },
      ],
      diagramNote: 'El Feed mezcla tu timeline con las celebridades y filtra las lápidas antes de responder',
      changedNodeIds: ['api', 'celeb'],
      nodes: [
        { id: 'client', label: 'Lector', sublabel: 'GET /feed?cursor=…', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'Servicio de Feed',
          sublabel: 'Mezcla + filtra',
          kind: 'api',
          x: 390,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          badge: 'HÍBRIDO',
          inspector: {
            role: 'Une el timeline precalculado con los posts de celebridades y descarta borrados o privados.',
            analogy: 'Un editor que junta las cartas de tu buzón con el diario del día y retira las que fueron anuladas.',
            samplePayload: 'merge(timeline:77, celeb:[9, 31]) → filtra state=DELETED → 20 items',
          },
        },
        { id: 'cache', label: 'timeline:{yo}', sublabel: 'Autores normales', kind: 'cache', x: 645, y: 120, tone: 'olive', status: 'normal' },
        { id: 'celeb', label: 'Posts celebridades', sublabel: 'Calientes en caché', kind: 'cache', x: 645, y: 320, tone: 'lavender', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Cursor estable' },
        { id: 'e2', from: 'api', to: 'cache', type: 'request', label: 'id < cursor' },
        { id: 'e3', from: 'api', to: 'celeb', type: 'request', label: 'Recientes' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e3', durationMs: 620, dwellMs: 300, burst: 'ok', parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'feed-7',
      shortTitle: 'Fallos y 10×',
      tag: 'RESUMEN',
      title: 'Fallos, trade-offs y evolución a 10×: frescura a cambio de lecturas baratas',
      paragraphs: [
        'Si cae un nodo de Redis, sus timelines se pierden, pero son derivados: el Feed responde con fanout-on-read para esos usuarios (más lento, pero correcto) mientras un job los reconstruye. Es degradación elegante: el feed se vuelve más lento, no desaparece.',
        'Estampida en la celebridad: su post nuevo vive bajo UNA clave de caché que leen millones. Si esa clave expira, miles de lecturas fallan a la vez y golpean la BD (Cache Stampede). Protección: agrupar los fallos por clave (una sola petición recalcula y el resto espera su resultado) y TTL con variación aleatoria.',
        'Si los workers de fanout se atrasan, los posts llegan tarde pero nada se pierde: el Outbox y la cola guardan los eventos. Vigila como métrica clave el retraso del fanout (segundos desde publicar hasta aparecer en el timeline) y escala workers según el largo de la cola.',
        'Evolución a 10× (supuesto: 1 millón de lecturas/s): más shards de Redis por user_id con consistent hashing; timelines solo para usuarios activos en los últimos días (los inactivos se arman al volver); bajar el umbral de celebridad; y réplicas del feed por región. Lo que no escala con más máquinas es UNA clave caliente: ahí ayudan la caché local y las copias de esa clave.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes decidir cuándo precalcular y cuándo armar al leer, y propagar un borrado a todas las copias. Lo que falta es una pregunta que un índice normal no sabe responder: «qué hay cerca de mí», con restaurantes que casi nunca se mueven y repartidores que cambian de posición cada pocos segundos.',
      },
      recapTable: {
        headers: ['Decisión', 'Qué gana', 'Qué cuesta', 'Fuente'],
        rows: [
          ['Fanout-on-write (autores normales)', 'Lectura en RAM, predecible', 'Escrituras × seguidores; RAM por usuario', 'High Scalability (2013): timelines de 800 entradas en Redis; Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 2'],
          ['Fanout-on-read (celebridades)', 'Un post = una escritura', 'Mezcla extra al leer', 'High Scalability (2013): mezcla al leer para cuentas enormes'],
          ['Híbrido con umbral', 'Fanout acotado y lecturas rápidas', 'Dos rutas que mantener y un umbral que calibrar', 'Krikorian, «Timelines at Scale» (QCon SF 2012)'],
          ['Paginación por cursor', 'Sin repetidos ni saltos; usa el índice', 'No se puede saltar a la página N', 'Slack Engineering (2017)'],
          ['Ids ordenables por tiempo', 'El id sirve de orden y de cursor', 'Generador de ids distribuido', 'Twitter Engineering, «Announcing Snowflake» (2010)'],
          ['Lápida + version + filtro al leer', '0% contenido borrado o privado', 'Limpieza diferida de timelines', 'Diseño del caso (invariante)'],
          ['Outbox + fanout idempotente', 'Ningún post se queda sin distribuir', 'Entrega al-menos-una-vez: ZADD idempotente', 'Lección Outbox, CDC e idempotencia'],
          ['AP con frescura de segundos', 'Feed disponible aunque falle una zona', 'Posts que aparecen con retraso', 'Requisitos del paso 1'],
        ],
      },
      hudPills: [
        { label: 'Trade-off', value: 'Frescura vs. costo de escritura', tone: 'amber' },
        { label: 'Invariante', value: '0% contenido revocado', tone: 'olive' },
      ],
      diagramNote: 'La clave caliente de la celebridad expira: sin agrupar los fallos, todas las lecturas caen a la BD',
      changedNodeIds: ['cache'],
      simPreset: { scenarioKind: 'stampede', qps: 2000, replicas: 4, cacheEnabled: true, stampedeProtection: false },
      nodes: [
        { id: 'crowd', label: 'Millones de lectores', sublabel: 'Post de celebridad', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'cache', label: 'Clave caliente', sublabel: 'post:celebridad', kind: 'cache', x: 390, y: 220, tone: 'coral', status: 'hot', badge: 'EXPIRA' },
        { id: 'db', label: 'BD Posts', sublabel: '1 recálculo, no 10,000', kind: 'db', x: 645, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'crowd', to: 'cache', type: 'request', label: 'Miles de GET' },
        { id: 'e2', from: 'cache', to: 'db', type: 'request', label: '1 sola recarga' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 340, burst: 'ok' },
      ],
    },
  ],
  references: [
    {
      title: 'The Architecture Twitter Uses to Deal with 150M Active Users, 300K QPS, a 22 MB/S Firehose, and Send Tweets in Under 5 Seconds',
      publisher: 'High Scalability',
      year: 2013,
      url: 'https://highscalability.com/the-architecture-twitter-uses-to-deal-with-150m-active-users/',
      confidence: 'media',
      note: 'Resumen de «Timelines at Scale»: 300K QPS, fanout y cuentas enormes.',
    },
    {
      title: 'Evolving API Pagination at Slack',
      publisher: 'Slack Engineering',
      year: 2017,
      url: 'https://slack.engineering/evolving-api-pagination-at-slack/',
      confidence: 'media',
      note: 'OFFSET vs. cursor con escrituras concurrentes.',
    },
    {
      title: 'Announcing Snowflake',
      publisher: 'Twitter Engineering',
      year: 2010,
      url: 'https://blog.x.com/engineering/en_us/a/2010/announcing-snowflake',
      confidence: 'media',
      note: 'IDs únicos aproximadamente ordenados por tiempo.',
    },
    {
      title: 'Designing Data-Intensive Applications, 2nd Edition',
      publisher: 'O\'Reilly Media (Kleppmann y Riccomini)',
      year: 2026,
      url: 'https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/',
      confidence: 'media',
      note: 'Cap. 2: caso de estudio de timelines de una red social.',
    },
    {
      title: 'The Idempotency-Key HTTP Header Field (Internet-Draft)',
      publisher: 'IETF HTTPAPI Working Group',
      year: 2025,
      url: 'https://datatracker.ietf.org/doc/draft-ietf-httpapi-idempotency-key-header/',
      confidence: 'media',
      note: 'Borrador, no RFC: respuestas 400, 422 y 409.',
    },
  ],
}

export default lesson
