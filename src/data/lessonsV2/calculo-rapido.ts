import type { Lesson } from '../types'

/**
 * Módulo 01 · Fundamentos — reescritura v2 de `calculo-rapido`.
 * Fuentes: ver `references` (visibles para el alumno).
 * DAU, peticiones por usuario, factor de pico, proporción lectura/escritura y tamaños son SUPUESTOS marcados como tales.
 */
const lesson: Lesson = {
  id: 'calculo-rapido',
  moduleId: '01-fundamentos',
  levelId: 1,
  orderInModule: 30,
  template: 'v2',
  title: 'Estimación rápida (napkin math)',
  summary:
    'Cómo estimar en minutos cuántas peticiones por segundo, cuántos gigabytes y cuánto ancho de banda necesitas antes de escribir código, con supuestos explícitos y la tabla de órdenes de magnitud que todo ingeniero lleva en el bolsillo.',
  durationMin: 12,
  difficulty: 'Principiante',
  recommended4thSem: true,
  available: true,
  prerequisites: ['como-viaja-una-peticion', 'latencia-y-rendimiento'],
  introducesTerms: ['DAU'],
  relatedChallengeIds: ['reto-presigned-uploads', 'reto-load-shedding', 'audit-estimacion-sin-pico'],
  youWillLearn: [
    'Convertir usuarios activos diarios (DAU) en peticiones por segundo (QPS) promedio y pico',
    'Separar el tráfico de lectura y de escritura para saber qué parte del sistema sufre',
    'Estimar almacenamiento a 1 y 5 años y ancho de banda (cuidando bits vs. bytes)',
    'Usar la tabla de latencias (Dean/Norvig) para comparar órdenes de magnitud',
    'Escribir tus supuestos explícitos para que cualquiera pueda corregirlos',
  ],
  defaultSim: {
    qps: 300,
    replicas: 2,
    cacheEnabled: true,
    cacheTtlSec: 120,
    nodeFailure: false,
    protocol: 'REST',
  },
  mission: {
    title: 'Mini-misión: Dimensiona para tu pico estimado',
    goalText:
      'Tu estimación dio 300 QPS promedio y un pico de 3× = 900 QPS. Sube el tráfico a 900 QPS y usa las réplicas mínimas que mantengan p95 < 100 ms, 0% de errores y CPU de la API en 70% o menos.',
    hint: 'Ajusta QPS a 900. Con 1 réplica la fila explota; prueba con 2 y mira la CPU. En este simulador, una réplica se satura hacia ~650 QPS; planifica con ~455 QPS útiles (70 % de CPU).',
    initialSim: { qps: 300, replicas: 1, cacheEnabled: true, nodeFailure: false, protocol: 'REST' },
    solutionHintPatch: { qps: 900, replicas: 2 },
    evaluate: (params, res) => ({
      passed: params.qps >= 900 && res.p95LatencyMs < 100 && res.errorRatePct === 0 && res.apiCpuPct <= 70,
      progressText: `Actual: ${params.qps} QPS · ${params.replicas} réplica(s) · p95 ${res.p95LatencyMs} ms · CPU API ${res.apiCpuPct}%`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'math-1',
      shortTitle: '¿Para qué?',
      tag: 'PROBLEMA',
      title: '¿Un servidor o cincuenta? Estimar antes de construir',
      paragraphs: [
        'Ya sabes medir un sistema que existe; ahora toca uno que aún no. La app de comida de tu universidad va a abrir en todas las facultades. ¿Basta un servidor pequeño o necesitas una flota? Si adivinas de menos, se cae a la hora del almuerzo. Si adivinas de más, pagas meses de máquinas ociosas y mantienes complejidad que nadie necesitaba.',
        'La estimación rápida (napkin math, «cuentas en una servilleta») responde eso en minutos: no busca el número exacto, busca el orden de magnitud. ¿Son 10 peticiones por segundo, 1,000 o 100,000? Cada respuesta lleva a un diseño muy distinto.',
        'La regla de oro: escribe cada supuesto por separado. Un supuesto marcado se puede discutir y corregir; un número escondido en una cuenta, no.',
      ],
      why: 'Jeff Dean (Google) popularizó estos cálculos «back-of-the-envelope» en sus charlas sobre sistemas distribuidos (2009): con unos pocos números de latencia y capacidad en la cabeza, descartas diseños malos antes de programarlos.',
      whenNotToUse:
        'Cuando ya tienes el sistema en producción con métricas reales, no estimes: mide. La estimación sirve para decidir antes de construir o para revisar si un plan tiene sentido.',
      hudPills: [
        { label: 'Meta', value: 'Orden de magnitud', tone: 'amber' },
        { label: 'Regla', value: 'Supuestos escritos', tone: 'olive' },
      ],
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Usuarios', sublabel: '¿Cuántos?', kind: 'client', x: 170, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: '¿1 o 50 servidores?', sublabel: 'Decide con cuentas', kind: 'api', x: 520, y: 220, tone: 'blue', status: 'highlighted' },
      ],
      edges: [{ id: 'e1', from: 'client', to: 'api', type: 'request', label: '¿Cuántas req/s?' }],
      sequence: [{ edgeId: 'e1', durationMs: 900, dwellMs: 380 }],
    },
    // ---------------------------------------------------------------------
    {
      id: 'math-2',
      shortTitle: 'Usuarios → QPS',
      tag: 'TÉCNICA',
      title: 'De usuarios diarios (DAU) a peticiones por segundo',
      paragraphs: [
        'Se parte de los DAU (daily active users, usuarios activos diarios): cuántas personas distintas usan la app en un día. Supuesto: la app universitaria tiene 100,000 DAU y cada uno hace 10 peticiones al día. Total: 1,000,000 de peticiones diarias.',
        'Un día tiene 86,400 segundos. Para hacer cuentas mentales redondeamos a 100,000 (10⁵). Entonces: 1,000,000 ÷ 100,000 = 10 QPS promedio. La cuenta exacta da 11.6; redondear así subestima un 14%, aceptable cuando buscas el orden de magnitud.',
        'Ahora escálalo: 10 millones de DAU con 20 peticiones cada uno son 2 × 10⁸ peticiones al día ÷ 10⁵ = 2,000 QPS promedio. Mismo método, otro mundo de diseño.',
      ],
      why: 'Antes de lanzar Pokémon GO en 2016, los equipos de Niantic y Google estimaron un tráfico objetivo y un peor caso de unas 5 veces ese objetivo. El tráfico real llegó a 50 veces el objetivo, 10 veces su peor caso (blog de Google Cloud, 2016). Estimar no garantiza acertar, pero sin un número de partida no sabes cuánto te equivocaste ni cuánto margen preparar.',
      callout: {
        kind: 'idea',
        title: 'Truco de entrevista',
        text: '1 día ≈ 10⁵ segundos. QPS promedio ≈ (DAU × peticiones por usuario al día) ÷ 10⁵.',
      },
      hudPills: [
        { label: 'DAU (supuesto)', value: '100,000', tone: 'amber' },
        { label: 'Req/usuario/día (supuesto)', value: '10', tone: 'neutral' },
        { label: 'QPS promedio', value: '~10 req/s', tone: 'olive' },
      ],
      infoCard: {
        title: 'Atajo DAU → QPS',
        rows: [
          { label: '1 día', value: '86,400 s ≈ 10⁵ s' },
          { label: '100k DAU × 10 req', value: '10⁶ req/día' },
          { label: '10⁶ ÷ 10⁵', value: '10 QPS', highlight: 'good' },
          { label: 'Exacto (÷ 86,400)', value: '11.6 QPS' },
        ],
      },
      changedNodeIds: ['client'],
      nodes: [
        { id: 'client', label: '100k DAU', sublabel: '10 req/día c/u', kind: 'client', x: 170, y: 220, tone: 'amber', status: 'highlighted' },
        { id: 'api', label: '1 Servidor API', sublabel: '~10 QPS promedio', kind: 'api', x: 520, y: 220, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: '10 QPS' },
        { id: 'e2', from: 'api', to: 'client', type: 'response', label: '200 OK' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 880, dwellMs: 220 },
        { edgeId: 'e2', durationMs: 880, dwellMs: 380, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'math-3',
      shortTitle: 'Promedio → pico',
      tag: 'CLAVE',
      title: 'Se dimensiona para el pico, no para el promedio',
      paragraphs: [
        'El tráfico no se reparte parejo en 24 horas: casi nadie pide comida a las 4 a. m. Si todo el uso se concentra en unas 8 horas de día, el promedio de esas horas ya es 3 veces el promedio diario (24 ÷ 8 = 3).',
        'Por eso usamos un factor de pico. Supuesto común para empezar: pico ≈ 3 × promedio. Con 10 QPS promedio, diseñamos para ~30 QPS; con 2,000 QPS promedio, para ~6,000. Si hay eventos (inscripciones, ventas flash), el factor puede ser mucho mayor: mídelo en cuanto tengas datos.',
        'Recuerda la curva de colas de la lección anterior: si dimensionas justo para el pico, en el pico vives cerca del 100% de uso. Deja margen encima.',
      ],
      why: 'En noviembre de 2022, la preventa de la gira «The Eras Tour» de Taylor Swift generó 3,500 millones de peticiones al sistema de Ticketmaster, 4 veces su pico anterior, sumando fans y ataques de bots (Ticketmaster, 2022). El sitio tuvo que frenar las filas para no caerse. Un sistema no falla en el día promedio: falla en el minuto en que todos llegan juntos.',
      commonMistake:
        'Dimensionar para el promedio diario. El sistema va sobrado 20 horas y se cae justo en las 4 horas en que todos lo necesitan (el día de inscripciones, la hora del almuerzo).',
      hudPills: [
        { label: 'Promedio', value: '10 QPS', tone: 'olive' },
        { label: 'Factor de pico (supuesto)', value: '× 3', tone: 'amber' },
        { label: 'Diseña para', value: '~30 QPS + margen', tone: 'blue' },
      ],
      diagramNote: 'Mini-misión: con un pico estimado de 900 QPS, busca las réplicas mínimas con margen',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Hora pico', sublabel: '3 × promedio', kind: 'client', x: 170, y: 220, tone: 'coral', status: 'hot' },
        { id: 'api', label: 'Servidor API', sublabel: 'Con margen', kind: 'api', x: 520, y: 220, tone: 'blue', status: 'highlighted', badge: 'PICO' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: '30 QPS pico' },
        { id: 'e2', from: 'api', to: 'client', type: 'response', label: '200 OK' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 380, burst: 'ok' },
      ],
      simPreset: { qps: 900, replicas: 2, cacheEnabled: true },
    },
    // ---------------------------------------------------------------------
    {
      id: 'math-4',
      shortTitle: 'Lecturas vs. Escrituras',
      tag: 'CLAVE',
      title: '¿Tu app lee más de lo que escribe?',
      paragraphs: [
        'Muchas aplicaciones leen bastante más de lo que escriben: miles de personas ven el menú y solo el administrador lo cambia. Supuesto: proporción 10:1 (10 lecturas por cada escritura). Con 2,000 QPS promedio, eso es ~1,820 lecturas y ~180 escrituras por segundo.',
        'Separar ambas cifras dice qué parte del sistema sufrirá. Muchas lecturas repetidas → una caché como Redis y réplicas de lectura alivian mucho. Muchas escrituras → la caché ayuda poco, y el problema es que la base de datos aguante guardar tanto.',
      ],
      why: 'Facebook diseñó TAO, el sistema que guarda sus amistades, «me gusta» y publicaciones, sabiendo que su carga era abrumadoramente de lectura: el artículo (Bronson et al., USENIX ATC 2013) habla de unos mil millones de lecturas por segundo frente a millones de escrituras. Esa proporción justificó un diseño lleno de copias en caché. Conocer tu proporción decide dónde poner el esfuerzo.',
      whenNotToUse:
        'No asumas 10:1 por costumbre. Un sistema de sensores o de registros (logs) puede escribir mucho más de lo que lee; un chat se acerca a 1:1. Pregunta o mide la proporción real de TU caso.',
      whatChanged: [
        { type: '+', text: '~91% lecturas: candidatas a caché' },
        { type: '+', text: '~9% escrituras: van siempre a la base de datos' },
      ],
      hudPills: [
        { label: 'Proporción (supuesto)', value: '10 : 1', tone: 'amber' },
        { label: 'Lecturas', value: '~1,820 QPS', tone: 'olive' },
        { label: 'Escrituras', value: '~180 QPS', tone: 'lavender' },
      ],
      changedNodeIds: ['cache', 'db'],
      nodes: [
        { id: 'client', label: 'Tráfico Mixto', sublabel: '10 lecturas : 1 escritura', kind: 'client', x: 125, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'Servidor API', sublabel: 'Separa rutas', kind: 'api', x: 355, y: 220, tone: 'blue', status: 'normal' },
        { id: 'cache', label: 'Caché Redis', sublabel: 'Lecturas', kind: 'cache', x: 590, y: 120, tone: 'olive', status: 'highlighted' },
        { id: 'db', label: 'Base de Datos', sublabel: 'Escrituras', kind: 'db', x: 590, y: 310, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Mixto' },
        { id: 'e2', from: 'api', to: 'cache', type: 'response', label: 'GET' },
        { id: 'e3', from: 'api', to: 'db', type: 'event', label: 'POST' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 750, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 750, dwellMs: 320, burst: 'ok' },
        { edgeId: 'e3', durationMs: 850, dwellMs: 320, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'math-5',
      shortTitle: 'Disco y red',
      tag: 'TÉCNICA',
      title: 'Almacenamiento y ancho de banda',
      paragraphs: [
        'Almacenamiento = registros nuevos por día × tamaño de cada registro × días. Supuestos: 100,000 pedidos al día de 500 bytes cada uno. Son 50 MB al día → ~18 GB al año → ~90 GB en 5 años. Si guardas 3 copias por seguridad (supuesto), ~270 GB: cabe en un solo disco.',
        'Ancho de banda = QPS × tamaño de cada respuesta. Supuesto: respuestas de 50 KB. En el pico de 30 QPS son 1.5 MB/s. En el ejemplo grande, 6,000 QPS × 50 KB = 300 MB/s.',
        'Ojo con las unidades: la red se mide en bits y los archivos en bytes (1 byte = 8 bits). 300 MB/s son 2.4 Gbit/s, más de lo que da una tarjeta de red de 1 Gbit/s. Esa cuenta te avisa que necesitas varias máquinas o servir imágenes desde otro lugar.',
      ],
      why: 'Las unidades no son un detalle menor: en 1999 la NASA perdió la sonda Mars Climate Orbiter porque un equipo entregó datos en unidades inglesas (libras-fuerza) y otro los leyó como métricas (newtons). Por costumbre, la red se mide en bits y el disco en bytes; mezclarlas te desvía 8 veces sin que nada avise. Por eso las cuentas se escriben con la unidad al lado.',
      commonMistake:
        'Confundir MB con Mb (megabytes con megabits): te equivocas 8 veces. Otro clásico: olvidar las copias, los índices y los respaldos, que multiplican el espacio real que ocupan tus datos.',
      hudPills: [
        { label: 'Por año', value: '~18 GB', tone: 'olive' },
        { label: '5 años × 3 copias', value: '~270 GB', tone: 'blue' },
        { label: 'Pico grande', value: '300 MB/s = 2.4 Gbit/s', tone: 'coral' },
      ],
      infoCard: {
        title: 'Dos fórmulas',
        rows: [
          { label: 'Disco', value: 'registros/día × tamaño × días' },
          { label: '100k × 500 B × 365', value: '~18 GB/año', highlight: 'good' },
          { label: 'Red', value: 'QPS × tamaño de respuesta' },
          { label: '6,000 × 50 KB × 8', value: '2.4 Gbit/s', highlight: 'warn' },
        ],
      },
      changedNodeIds: ['db'],
      nodes: [
        { id: 'api', label: 'Escrituras', sublabel: '100k filas / día', kind: 'api', x: 185, y: 220, tone: 'blue', status: 'normal' },
        { id: 'db', label: 'Base de Datos', sublabel: '~18 GB / año', kind: 'db', x: 545, y: 220, tone: 'lavender', status: 'highlighted', badge: '1 NODO' },
      ],
      edges: [{ id: 'e1', from: 'api', to: 'db', type: 'request', label: '50 MB / día' }],
      sequence: [{ edgeId: 'e1', durationMs: 1000, dwellMs: 380, burst: 'ok' }],
    },
    // ---------------------------------------------------------------------
    {
      id: 'math-6',
      shortTitle: 'Latencias',
      tag: 'CLAVE',
      title: 'Los números de latencia que todo programador debería conocer',
      paragraphs: [
        'Jeff Dean (Google) reunió una tabla de cuánto tarda cada operación y Peter Norvig la publicó por primera vez. Lo valioso no es cada cifra exacta, sino las proporciones: memoria, centro de datos y otro continente están separados por saltos de mil veces o más.',
        'Ojo con la fecha: la versión más citada es de ~2012 y sus valores vienen de 2001. Colin Scott (2012) mostró que el hardware mejoró mucho desde entonces (sobre todo los SSD) y que sus valores por año son extrapolaciones aproximadas. Lo que no mejora es la velocidad de la luz: cruzar el planeta sigue costando lo mismo.',
        'Un dato más reciente de otra fuente: Brendan Gregg («Systems Performance», 2013) da ~120 ns para memoria principal, 1–10 ms para un disco giratorio y ~40 ms para ir por internet de San Francisco a Nueva York. Mismos órdenes de magnitud.',
      ],
      why: 'Grace Hopper repartía en sus charlas trozos de cable de unos 30 cm: la distancia máxima que recorre la luz en un nanosegundo. Con ellos explicaba a militares por qué un mensaje vía satélite tardaba tanto. La tabla de Dean y Norvig persigue lo mismo: que sientas las distancias entre operaciones, porque la física pone un piso que ningún hardware nuevo baja.',
      recapTable: {
        headers: ['Operación (Dean/Norvig, ~2012)', 'Tiempo', 'Comparado con RAM'],
        rows: [
          ['Leer de memoria principal (RAM)', '100 ns', '1×'],
          ['Lectura aleatoria de 4 KB en SSD', '150 µs', '1,500×'],
          ['Leer 1 MB seguido de memoria', '250 µs', '2,500×'],
          ['Ida y vuelta en el mismo centro de datos', '500 µs (0.5 ms)', '5,000×'],
          ['Leer 1 MB seguido de SSD', '1 ms', '10,000×'],
          ['Búsqueda en disco giratorio', '10 ms', '100,000×'],
          ['Leer 1 MB seguido de disco giratorio', '20 ms', '200,000×'],
          ['Paquete California → Países Bajos → California', '150 ms', '1,500,000×'],
        ],
      },
      hudPills: [
        { label: 'RAM', value: '~100 ns', tone: 'olive' },
        { label: 'Centro de datos', value: '~0.5 ms', tone: 'blue' },
        { label: 'Otro continente', value: '~150 ms', tone: 'coral' },
      ],
      diagramNote: 'Cada salto hacia la derecha es miles de veces más lento que el anterior',
      changedNodeIds: ['far'],
      nodes: [
        { id: 'ram', label: 'Memoria RAM', sublabel: '~100 ns', kind: 'cache', x: 140, y: 220, tone: 'olive', status: 'normal' },
        { id: 'dc', label: 'Mismo centro de datos', sublabel: '~0.5 ms', kind: 'service', x: 400, y: 220, tone: 'blue', status: 'normal' },
        { id: 'far', label: 'Otro continente', sublabel: '~150 ms', kind: 'client', x: 655, y: 220, tone: 'coral', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'ram', to: 'dc', type: 'request', label: '× 5,000' },
        { id: 'e2', from: 'dc', to: 'far', type: 'request', label: '× 300' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 1400, dwellMs: 380 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'math-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Tabla de bolsillo para estimaciones rápidas',
      paragraphs: [
        'El método completo: DAU → peticiones al día → QPS promedio → pico (con margen) → lecturas vs. escrituras → disco y red. Escribe cada supuesto al lado. Con esta tabla resuelves la mayoría de estimaciones de examen, proyecto o entrevista.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya sabes cuánto tráfico va a llegar y cuánto disco y red necesitas. Aquí cierra el módulo de Fundamentos. Lo que falta es el idioma: ¿cómo se piden las cosas el cliente y el servidor para entenderse sin ambigüedad? Recuerda el GET /menu de «Cómo viaja una petición»: el módulo de Comunicación empieza justo ahí.',
      },
      recapTable: {
        headers: ['Referencia', 'Valor aproximado', '¿Para qué sirve?'],
        rows: [
          ['Segundos en 1 día', '86,400 ≈ 10⁵', 'Pasar peticiones diarias a QPS'],
          ['QPS promedio', '(DAU × req por usuario) ÷ 10⁵', 'Primer orden de magnitud'],
          ['Factor de pico', '× 3 (supuesto inicial; mídelo)', 'Dimensionar para la hora pico'],
          ['KB → MB → GB → TB', '× 1,000 cada paso (10³, 10⁶, 10⁹, 10¹²)', 'Estimar disco sin calculadora'],
          ['1 byte', '8 bits', 'Pasar MB/s a Mbit/s (red)'],
          ['RAM / mismo centro de datos / otro continente', '~100 ns / ~0.5 ms / ~150 ms (Dean/Norvig, ~2012)', 'Comparar costos de cada salto'],
          ['1 réplica en el simulador del curso', 'Satura hacia ~650 QPS; planifica con ~455 (70 %)', 'Supuesto didáctico; en la vida real se mide con carga'],
        ],
      },
      hudPills: [
        { label: 'Fórmula', value: 'QPS ≈ req/día ÷ 10⁵', tone: 'amber' },
        { label: 'Pico', value: 'Promedio × 3 + margen', tone: 'olive' },
      ],
      nodes: [
        { id: 'client', label: 'Estimación', sublabel: 'DAU → QPS → GB', kind: 'client', x: 175, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'Arquitectura justa', sublabel: 'Ni corta ni exagerada', kind: 'api', x: 530, y: 220, tone: 'olive', status: 'highlighted' },
      ],
      edges: [{ id: 'e1', from: 'client', to: 'api', type: 'response', label: 'Diseño racional' }],
      sequence: [{ edgeId: 'e1', durationMs: 950, dwellMs: 420, burst: 'ok' }],
    },
  ],
  references: [
    { title: 'Latency Numbers Every Programmer Should Know', publisher: 'J. Dean y P. Norvig (gist de J. Bonér)', year: 2012, url: 'https://gist.github.com/jboner/2841832', confidence: 'media', note: 'Tabla de latencias usada en las estimaciones (versión ~2012, valores de 2001).' },
    { title: 'Numbers Every Programmer Should Know By Year', publisher: 'Colin Scott', year: 2012, url: 'https://colin-scott.github.io/personal_website/research/interactive_latency.html', confidence: 'media', note: 'Los valores por año son extrapolaciones aproximadas del hardware.' },
    { title: 'Systems Performance: Enterprise and the Cloud', publisher: 'Prentice Hall (B. Gregg)', year: 2013, url: 'https://www.brendangregg.com/sysperfbook.html', confidence: 'media', note: 'Segunda tabla de escalas de tiempo: RAM ~120 ns, disco 1–10 ms.' },
    { title: 'Designs, Lessons and Advice from Building Large Distributed Systems', publisher: 'J. Dean (Google), LADIS 2009', year: 2009, url: 'https://www.cs.cornell.edu/projects/ladis2009/talks/dean-keynote-ladis2009.pdf', confidence: 'media', note: 'Cálculos «back-of-the-envelope» como herramienta de diseño.' },
  ],
}

export default lesson
