import type { Lesson } from '../types'

/**
 * Módulo 03 · Escalado — reescritura v2 de «Estrategias de Caché y CDN».
 * Va después de `balanceo-de-carga` y se apoya en `red-moderna-http3-edge` (que presenta CDN y Edge)
 * y en `rest-y-http` (Cache-Control).
 * Fuentes verificadas (dic. 2026):
 * - Martin Fowler, bliki «TwoHardThings» (14 jul. 2009): frase atribuida a Phil Karlton.
 * - Documentación de Redis, «Key eviction» (2026): políticas noeviction, allkeys-lru, allkeys-lfu, volatile-*;
 *   LRU aproximado por muestreo; LFU disponible desde Redis 4.0; allkeys-lru como buena opción por defecto.
 * - Nishtala et al., «Scaling Memcache at Facebook», NSDI 2013: permisos de regeneración (leases) contra
 *   las estampidas por clave popular.
 * - Vattani, Chierichetti y Lowenstein, «Optimal Probabilistic Cache Stampede Prevention», PVLDB 8 (VLDB 2015).
 * - RFC 9111, «HTTP Caching» (junio 2022): directiva Cache-Control private.
 * - Cálculos propios (aritmética): QPS que llegan a la BD según la tasa de aciertos; tamaño de la estampida.
 */
const lesson: Lesson = {
  id: 'cache-y-cdn',
  moduleId: '03-escalado',
  levelId: 2,
  orderInModule: 20,
  template: 'v2',
  title: 'Estrategias de Caché y CDN',
  summary:
    'Cómo una caché quita trabajo repetido a tu base de datos y qué precio cobra: Cache-Aside paso a paso, TTL, invalidación y evicción (LRU/LFU), Write-Through vs. Write-Back, cómo evitar una estampida cuando vence la clave popular, CDN vs. Redis y qué nunca debes cachear con una clave compartida.',
  durationMin: 14,
  difficulty: 'Principiante',
  recommended4thSem: true,
  available: true,
  prerequisites: ['como-viaja-una-peticion', 'rest-y-http', 'red-moderna-http3-edge', 'balanceo-de-carga'],
  introducesTerms: [
    'Cache-Aside',
    'Invalidación',
    'LRU',
    'Write-Through',
    'Write-Back',
    'Cache Stampede',
    'Coalescing',
    'Jitter',
    'Cache-Busting',
  ],
  relatedChallengeIds: ['reto-cache-stampede', 'audit-rag-cache-leak'],
  youWillLearn: [
    'Cómo funciona Cache-Aside paso a paso (miss y hit) y cuánto alivia a la base de datos',
    'Las tres formas en que un dato sale de la caché: TTL, invalidación y evicción (LRU/LFU)',
    'Cuándo escribir con Write-Through y cuándo (casi nunca) con Write-Back',
    'Qué es un Cache Stampede y cómo lo frenan el coalescing, el jitter y el refresco anticipado',
    'Qué va en la CDN, qué va en Redis y qué NO se cachea con una clave compartida',
  ],
  defaultSim: {
    scenarioKind: 'stampede',
    qps: 1400,
    replicas: 3,
    cacheEnabled: true,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'REST',
    stampedeProtection: true,
  },
  mission: {
    title: 'Mini-misión: Que la portada no tumbe la base de datos',
    goalText:
      'La portada recibe 1,400 QPS que leen la misma clave, con TTL de 60 s. Logra CPU de la BD menor a 45%, p95 menor a 85 ms y 0% de errores.',
    hint: 'Primero enciende la Caché. Verás que no alcanza: cada vez que la clave vence, cientos de peticiones van juntas a la BD. Activa la Protección Stampede (un solo refresco por clave + TTL con jitter).',
    initialSim: {
      scenarioKind: 'stampede',
      qps: 1400,
      replicas: 3,
      cacheEnabled: false,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'REST',
      stampedeProtection: false,
    },
    levers: ['stampedeProtection'],
    solutionHintPatch: { cacheEnabled: true, stampedeProtection: true },
    evaluate: (p, res) => ({
      passed: p.qps >= 1400 && p.cacheEnabled && res.dbCpuPct < 45 && res.p95LatencyMs < 85 && res.errorRatePct === 0,
      progressText: `Caché: ${p.cacheEnabled ? 'ON' : 'OFF'} · Stampede: ${p.stampedeProtection ? 'ON' : 'OFF'} · CPU BD: ${res.dbCpuPct}% (meta < 45%) · p95: ${res.p95LatencyMs} ms`,
    }),
  },
  steps: [
    {
      id: 'cache-1',
      shortTitle: 'El problema',
      tag: 'PROBLEMA',
      title: 'La misma consulta, mil veces por segundo',
      paragraphs: [
        'Tu plataforma de cursos publica el catálogo del semestre y 1,400 personas por segundo abren la portada. Cada visita ejecuta la misma consulta en PostgreSQL, que devuelve exactamente el mismo resultado. La base de datos trabaja como si cada pregunta fuera nueva.',
        'Ya viste en el módulo 01 la idea de caché: una copia temporal de un resultado en un lugar rápido, normalmente la RAM de Redis. Hagamos la cuenta con este tráfico: si 9 de cada 10 lecturas salen de la caché (90 % de aciertos), la base de datos recibe 1,400 × 0.10 = 140 QPS en vez de 1,400.',
        'Pero la caché crea una segunda copia del dato, y dos copias pueden no coincidir. Esta lección trata de ese trato: velocidad a cambio de decidir cuánto tiempo aceptas que la copia esté vieja.',
      ],
      why: 'En la mayoría de las apps las lecturas superan por mucho a las escrituras: un catálogo se edita unas pocas veces al día y se lee miles de veces por minuto. Repetir la misma consulta para cada lectura desperdicia la pieza más difícil de escalar, la base de datos.',
      hudPills: [
        { label: 'Sin caché', value: '1,400 QPS a la BD', tone: 'coral' },
        { label: 'Con 90 % de aciertos', value: '140 QPS a la BD', tone: 'olive' },
      ],
      changedNodeIds: ['db'],
      nodes: [
        { id: 'client', label: '1,400 usuarios/s', sublabel: 'Misma portada', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API', sublabel: '3 réplicas', kind: 'api', x: 370, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'db',
          label: 'PostgreSQL',
          sublabel: 'Repite la consulta',
          kind: 'db',
          x: 630,
          y: 220,
          tone: 'coral',
          status: 'hot',
          inspector: {
            role: 'Recibe 1,400 veces por segundo la misma pregunta con la misma respuesta.',
            samplePayload: 'SELECT * FROM cursos WHERE semestre = 2027',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'GET /portada' },
        { id: 'e2', from: 'api', to: 'db', type: 'error', label: '1,400 SELECT/s' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 380, burst: 'fail' },
      ],
      simPreset: { scenarioKind: 'general', qps: 1400, replicas: 3, cacheEnabled: false },
    },
    {
      id: 'cache-2',
      shortTitle: 'Cache-Aside',
      tag: 'SOLUCIÓN',
      title: 'Cache-Aside: miss y hit, paso a paso',
      paragraphs: [
        'El hit y el miss que ya conoces forman un patrón con nombre: Cache-Aside (caché al costado), porque tu aplicación maneja la caché a mano. 1) Busca la clave curso:42 en Redis. Si no está, es un miss. 2) Consulta PostgreSQL. 3) Guarda el resultado en Redis con un TTL, por ejemplo 60 s. 4) Responde.',
        'La siguiente petición por curso:42 es un hit: Redis responde sin despertar a la base de datos. Mientras el TTL no venza, todas las lecturas de esa clave siguen ese camino corto.',
        'Una ventaja clave: si Redis se cae, la app sigue funcionando (más lenta), porque siempre sabe ir a la base de datos. La caché acelera, pero no es la fuente de verdad.',
      ],
      commonMistake: 'Guardar claves sin TTL «porque el dato casi no cambia». Esas claves viven para siempre: el día que el dato cambie y olvides borrarla, el error se vuelve permanente, y la RAM se llena de datos que nadie volverá a pedir.',
      whatChanged: [
        { type: '+', text: 'Redis responde las lecturas repetidas desde RAM' },
        { type: '-', text: 'La BD solo atiende los misses' },
      ],
      hudPills: [
        { label: '1.ª lectura', value: 'MISS → BD → SET con TTL', tone: 'amber' },
        { label: 'Siguientes', value: 'HIT desde RAM', tone: 'olive' },
      ],
      changedNodeIds: ['cache'],
      nodes: [
        { id: 'client', label: 'Usuarios', sublabel: 'Misma consulta', kind: 'client', x: 115, y: 225, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API', sublabel: 'Cache-Aside', kind: 'api', x: 355, y: 225, tone: 'blue', status: 'normal' },
        {
          id: 'cache',
          label: 'Redis',
          sublabel: 'TTL 60 s',
          kind: 'cache',
          x: 590,
          y: 120,
          tone: 'olive',
          status: 'highlighted',
          badge: 'HIT',
          inspector: {
            role: 'Guarda copias temporales de resultados para responder lecturas repetidas.',
            samplePayload: 'SET curso:42 {…} EX 60',
          },
        },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Solo en un miss', kind: 'db', x: 605, y: 315, tone: 'lavender', status: 'dimmed' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'GET /curso/42' },
        { id: 'e2', from: 'api', to: 'cache', type: 'request', label: '1. GET curso:42' },
        { id: 'e3', from: 'cache', to: 'api', type: 'response', label: 'HIT' },
        { id: 'e4', from: 'api', to: 'db', type: 'event', label: 'Solo si MISS', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 560, dwellMs: 120 },
        { edgeId: 'e3', durationMs: 560, dwellMs: 360, burst: 'ok' },
      ],
      simPreset: { scenarioKind: 'general', qps: 1400, replicas: 3, cacheEnabled: true, cacheTtlSec: 60 },
    },
    {
      id: 'cache-3',
      shortTitle: 'TTL e invalidación',
      tag: 'TÉCNICA',
      title: 'Cómo sale un dato de la caché: TTL, invalidación y evicción',
      paragraphs: [
        'Phil Karlton lo resumió en una frase famosa (citada por Martin Fowler, 2009): «solo hay dos cosas difíciles en computación: invalidar la caché y ponerle nombre a las cosas». Lo difícil es saber cuándo una copia dejó de ser verdad.',
        'Hay tres salidas. El TTL hace vencer la copia sola: corto da datos frescos pero más visitas a la BD; largo da menos carga pero más tiempo mostrando un precio viejo. La invalidación de caché borra la clave apenas cambia el dato: al editar el curso 42, haces DEL curso:42 y la próxima lectura trae la versión nueva.',
        'La tercera es la evicción: cuando la RAM se llena, Redis expulsa claves según una política. LRU saca la usada hace más tiempo; LFU, la usada con menos frecuencia (desde Redis 4.0). La documentación de Redis propone allkeys-lru como buena opción por defecto y aclara que su LRU es aproximado: elige dentro de una muestra de claves.',
      ],
      commonMistake: 'Al editar un dato, reescribir la caché con el valor nuevo en lugar de borrarla. Si dos ediciones llegan casi juntas, la más vieja puede quedar como la última escrita en la caché y quedarse ahí hasta que venza. Borrar es más seguro: la siguiente lectura trae lo que diga la base de datos.',
      whenNotToUse: 'Si un valor viejo causa daño real, como el stock al confirmar una compra o el saldo de una cuenta, no decidas con la caché: lee la base de datos en el momento de decidir y usa la caché solo para mostrar.',
      infoCard: {
        title: 'Políticas de evicción en Redis',
        rows: [
          { label: 'allkeys-lru', value: 'Saca la menos reciente', highlight: 'good' },
          { label: 'allkeys-lfu', value: 'Saca la menos frecuente' },
          { label: 'volatile-*', value: 'Solo claves con TTL' },
          { label: 'noeviction', value: 'No saca nada: error al escribir', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'TTL', value: 'Vence sola', tone: 'blue' },
        { label: 'Invalidación', value: 'DEL al cambiar', tone: 'olive' },
      ],
      changedNodeIds: ['cache'],
      nodes: [
        { id: 'admin', label: 'Editor', sublabel: 'Cambia el curso 42', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API', sublabel: 'UPDATE y luego DEL', kind: 'api', x: 355, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'cache',
          label: 'Redis',
          sublabel: 'Clave borrada',
          kind: 'cache',
          x: 600,
          y: 120,
          tone: 'olive',
          status: 'highlighted',
          badge: 'DEL',
          inspector: {
            role: 'Pierde la copia vieja; la siguiente lectura la vuelve a llenar desde la base de datos.',
            samplePayload: 'DEL curso:42',
          },
        },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Fuente de verdad', kind: 'db', x: 610, y: 320, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'admin', to: 'api', type: 'request', label: 'PUT /curso/42' },
        { id: 'e2', from: 'api', to: 'db', type: 'request', label: '1. UPDATE' },
        { id: 'e3', from: 'api', to: 'cache', type: 'event', label: '2. DEL' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 600, dwellMs: 360, burst: 'ok' },
      ],
    },
    {
      id: 'cache-4',
      shortTitle: 'Escrituras',
      tag: 'TÉCNICA',
      title: 'Al escribir: Write-Through o Write-Back',
      paragraphs: [
        'Cache-Aside resuelve las lecturas. ¿Y las escrituras? Con Write-Through, cada escritura actualiza la base de datos y la caché antes de responder: la caché queda al día, pero cada escritura paga dos pasos y llena la caché de datos que quizás nadie lea.',
        'Con Write-Back (también llamado write-behind), la escritura se acepta en la caché y se pasa a la base de datos después, en lotes. Escribir es rapidísimo y la base de datos recibe menos golpes, pero si la caché se cae antes de guardar, esas escrituras se pierden.',
        'Ejemplo: un contador de reproducciones de video tolera perder unos segundos de conteo, así que Write-Back encaja. Un pago o una inscripción no lo toleran: deben quedar en la base de datos antes de responder «listo».',
      ],
      commonMistake: 'Usar Write-Back para dinero, inscripciones o stock «porque Redis es muy rápido». La velocidad no sirve si, al reiniciarse Redis, desaparecen pagos que ya le confirmaste al usuario.',
      infoCard: {
        title: 'Escribir con caché',
        rows: [
          { label: 'Write-Through', value: 'BD + caché antes de responder', highlight: 'good' },
          { label: 'Write-Back', value: 'Caché ahora, BD después', highlight: 'warn' },
          { label: 'Si la caché cae', value: 'Write-Back pierde lo pendiente', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Write-Through', value: 'Consistente, escribe 2 veces', tone: 'olive' },
        { label: 'Write-Back', value: 'Rápido, puede perder datos', tone: 'coral' },
      ],
      changedNodeIds: ['cache', 'db'],
      nodes: [
        { id: 'client', label: 'Usuario', sublabel: 'Se inscribe', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API', sublabel: 'Write-Through', kind: 'api', x: 355, y: 220, tone: 'blue', status: 'normal' },
        { id: 'cache', label: 'Redis', sublabel: 'Copia al día', kind: 'cache', x: 600, y: 120, tone: 'olive', status: 'highlighted' },
        {
          id: 'db',
          label: 'PostgreSQL',
          sublabel: 'Guardado antes del OK',
          kind: 'db',
          x: 610,
          y: 320,
          tone: 'lavender',
          status: 'highlighted',
          inspector: { role: 'La inscripción queda guardada aquí antes de responder al usuario.' },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'POST /inscripcion' },
        { id: 'e2', from: 'api', to: 'db', type: 'request', label: '1. INSERT' },
        { id: 'e3', from: 'api', to: 'cache', type: 'response', label: '2. SET' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e3', durationMs: 600, dwellMs: 360, burst: 'ok' },
      ],
    },
    {
      id: 'cache-5',
      shortTitle: 'Estampida',
      tag: 'PROBLEMA',
      title: 'Cache Stampede: cuando la clave popular vence',
      paragraphs: [
        'La portada usa una sola clave muy popular con TTL de 60 s. En el segundo 60 vence, y TODAS las peticiones que llegan mientras alguien la regenera encuentran un miss. Si regenerarla toma 200 ms y llegan 1,400 QPS, son 1,400 × 0.2 = 280 consultas idénticas a la base de datos a la vez. Eso es un Cache Stampede (estampida).',
        'Defensa 1, coalescing: agrupar las peticiones por clave para que solo UNA regenere el dato, mientras las demás esperan ese resultado o reciben la copia anterior unos instantes. Facebook describió en 2013 («Scaling Memcache at Facebook», NSDI) un permiso de regeneración que la caché entrega a un solo cliente por clave.',
        'Defensa 2, jitter: sumar al TTL un poco de azar (60 s ± 10 %) para que claves creadas juntas no venzan juntas. Defensa 3: refrescar antes de que venza; Vattani y otros (VLDB 2015) mostraron cómo decidir, con una probabilidad que crece al acercarse el vencimiento, cuándo refrescar por adelantado.',
      ],
      why: 'La caché funciona tan bien que la base de datos termina dimensionada para el tráfico que SOBRA después de la caché, no para el total. Cuando la caché falla de golpe, la base de datos recibe en un instante una carga para la que nunca estuvo preparada.',
      commonMistake: 'Implementar el coalescing con un candado sin tiempo límite. Si el proceso que regenera la clave se cuelga, todas las demás peticiones quedan esperando un resultado que nunca llega. Ponle siempre un timeout corto al candado y deja que otro lo intente.',
      callout: {
        kind: 'idea',
        title: 'Más RAM no lo arregla',
        text: 'La estampida no viene de falta de memoria, sino de que la clave vence para todos al mismo tiempo.',
      },
      hudPills: [
        { label: 'Sin defensa', value: '280 SELECT a la vez', tone: 'coral' },
        { label: 'Con coalescing', value: '1 solo refresco', tone: 'olive' },
      ],
      changedNodeIds: ['cache'],
      nodes: [
        { id: 'users', label: '1,400 QPS', sublabel: 'Clave vence a la vez', kind: 'client', x: 105, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'cache',
          label: 'Redis + candado',
          sublabel: '1 refresco por clave',
          kind: 'cache',
          x: 375,
          y: 140,
          tone: 'olive',
          status: 'highlighted',
          badge: 'ANTI-STAMPEDE',
          inspector: {
            role: 'Solo deja pasar una regeneración por clave; las demás peticiones esperan o reciben la copia anterior.',
            samplePayload: 'SET lock:portada 1 NX PX 2000',
          },
        },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Protegida del pico', kind: 'db', x: 630, y: 260, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'users', to: 'cache', type: 'request', label: 'Piden la portada' },
        { id: 'e2', from: 'cache', to: 'db', type: 'event', label: 'Solo 1 refresco', dashed: true },
        { id: 'e3', from: 'cache', to: 'users', type: 'response', label: 'Comparte respuesta' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 150, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'ok' },
      ],
      simPreset: { scenarioKind: 'stampede', qps: 1400, replicas: 3, cacheEnabled: true, cacheTtlSec: 60, stampedeProtection: false },
    },
    {
      id: 'cache-6',
      shortTitle: 'CDN vs. Redis',
      tag: 'CLAVE',
      title: 'CDN vs. Redis, y qué NO cachear',
      paragraphs: [
        'La CDN guarda respuestas HTTP públicas cerca del usuario: imágenes, JavaScript, CSS y páginas iguales para todos. Redis guarda datos de tu aplicación junto a tus servidores: resultados de consultas, rankings, sesiones. Se suman: la CDN evita que la petición llegue a tu API, y Redis evita que la API llegue a la base de datos.',
        'Para archivos estáticos usa Cache-Busting: incluye un hash del contenido en el nombre (app.3f9a.js) y deja que la CDN lo guarde un año. Al desplegar una versión nueva el nombre cambia, así que nadie ve código viejo y no tienes que invalidar nada.',
        'Qué NO cachear con una clave compartida: datos de un usuario (su perfil, su carrito) ni decisiones de permiso. Si la CDN guarda /mi-perfil usando solo la URL como clave, el segundo visitante recibe el perfil del primero. Marca esas respuestas con Cache-Control: private (RFC 9111, 2022) y, en Redis, incluye el id del usuario en la clave.',
      ],
      whenNotToUse: 'No pongas caché delante de datos que cambian en cada lectura o que casi nunca se repiten (búsquedas únicas, saldos en tiempo real): la tasa de aciertos será baja y solo agregarás un salto más y otra copia que puede mentir.',
      commonMistake: 'Cachear la respuesta a «¿este usuario puede ver este documento?» con una clave que no incluye al usuario, o con un TTL largo. Cuando le quitas el permiso a alguien, la caché sigue diciendo que sí hasta que vence.',
      callout: {
        kind: 'warning',
        title: 'Regla de la clave',
        text: 'La clave de caché debe incluir TODO lo que cambia la respuesta: usuario, idioma, permisos, versión. Si falta algo, alguien verá datos que no son suyos.',
      },
      hudPills: [
        { label: 'CDN', value: 'Público e igual para todos', tone: 'olive' },
        { label: 'Redis', value: 'Datos dinámicos junto a la API', tone: 'blue' },
      ],
      changedNodeIds: ['cdn', 'cache'],
      nodes: [
        { id: 'client', label: 'Usuario', sublabel: 'Navegador', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'cdn',
          label: 'CDN',
          sublabel: 'app.3f9a.js · 1 año',
          kind: 'cdn',
          x: 360,
          y: 120,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Guarda archivos y páginas públicas en nodos cercanos al usuario.',
            samplePayload: 'Cache-Control: public, max-age=31536000, immutable',
          },
        },
        { id: 'api', label: 'API', sublabel: 'Cache-Control: private', kind: 'api', x: 360, y: 320, tone: 'blue', status: 'normal' },
        {
          id: 'cache',
          label: 'Redis',
          sublabel: 'Clave con id de usuario',
          kind: 'cache',
          x: 620,
          y: 320,
          tone: 'blue',
          status: 'highlighted',
          inspector: { samplePayload: 'GET perfil:user:981', role: 'Guarda datos dinámicos con una clave que incluye al usuario.' },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'cdn', type: 'response', label: 'Estáticos' },
        { id: 'e2', from: 'client', to: 'api', type: 'request', label: 'GET /mi-perfil' },
        { id: 'e3', from: 'api', to: 'cache', type: 'request', label: 'Clave por usuario' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 360, burst: 'ok' },
      ],
    },
    {
      id: 'cache-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Cuándo usar cada estrategia de caché',
      paragraphs: ['Una caché bien puesta quita la mayor parte del trabajo repetido; una mal puesta muestra datos viejos o ajenos:'],
      recapTable: {
        headers: ['Pieza', 'Qué resuelve', 'Riesgo o límite', 'Fuente'],
        rows: [
          ['Cache-Aside', 'Lecturas repetidas desde RAM', 'El primer acceso siempre es miss; toda clave necesita TTL', 'Cálculo propio (90 % de aciertos = 10 % de la carga)'],
          ['TTL + invalidación', 'Que la copia no mienta para siempre', 'Una de «las dos cosas difíciles»; borra, no reescribas', 'Phil Karlton, vía Martin Fowler (2009)'],
          ['LRU / LFU', 'Qué sale cuando la RAM se llena', 'El LRU de Redis es aproximado; noeviction da errores', 'Documentación de Redis, «Key eviction»'],
          ['Write-Through', 'Caché al día después de escribir', 'Cada escritura paga dos pasos', '—'],
          ['Write-Back', 'Escrituras muy rápidas, en lotes', 'Pierde lo pendiente si la caché cae', '—'],
          ['Defensas contra Cache Stampede', 'Coalescing, jitter en el TTL y refresco anticipado', 'El candado de refresco necesita timeout', 'Facebook, NSDI 2013; Vattani et al., VLDB 2015'],
          ['CDN + Cache-Busting', 'Estáticos y páginas públicas cerca del usuario', 'Nunca datos por usuario sin Cache-Control: private', 'RFC 9111 (2022)'],
          ['Redis', 'Datos dinámicos junto a la API', 'La clave debe incluir usuario, permisos y versión', '—'],
        ],
      },
      hudPills: [{ label: 'Regla de oro', value: 'Cachear lo público y repetido', tone: 'olive' }],
      nodes: [
        { id: 'client', label: 'Usuario', sublabel: 'Rápido en todo el mundo', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'cdn', label: 'CDN', sublabel: 'Estáticos', kind: 'cdn', x: 340, y: 140, tone: 'olive', status: 'highlighted' },
        { id: 'cache', label: 'Redis RAM', sublabel: 'Datos dinámicos', kind: 'cache', x: 560, y: 265, tone: 'blue', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'cdn', type: 'response', label: 'Estáticos' },
        { id: 'e2', from: 'client', to: 'cache', type: 'request', label: 'Datos JSON' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 750, dwellMs: 260, burst: 'ok' },
        { edgeId: 'e2', durationMs: 750, dwellMs: 260, burst: 'ok', parallelWithPrev: true },
      ],
    },
  ],
}

export default lesson
