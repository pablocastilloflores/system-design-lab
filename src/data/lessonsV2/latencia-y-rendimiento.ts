import type { Lesson } from '../types'

/**
 * Módulo 01 · Fundamentos — reescritura v2 de `latencia-y-rendimiento`.
 * Fuentes: ver `references` (visibles para el alumno).
 * Las cifras de CPU/p95 que se citan «en el simulador» salen del modelo didáctico de src/engine/simulator.ts, no de un benchmark.
 */
const lesson: Lesson = {
  id: 'latencia-y-rendimiento',
  moduleId: '01-fundamentos',
  levelId: 1,
  orderInModule: 20,
  template: 'v2',
  title: 'Latencia, throughput y p95',
  summary:
    'Por qué el promedio engaña, qué significan p95 y p99, por qué la espera explota cuando un servidor se acerca al 100% de uso (teoría de colas y ley de Little) y cuándo conviene una máquina más grande o más máquinas.',
  durationMin: 12,
  difficulty: 'Principiante',
  recommended4thSem: true,
  available: true,
  prerequisites: ['como-viaja-una-peticion'],
  introducesTerms: ['Throughput', 'QPS', 'p95', 'p99', 'Saturación', 'Escalado vertical', 'Escalado horizontal', 'Réplica'],
  relatedChallengeIds: ['reto-load-shedding'],
  youWillLearn: [
    'La diferencia entre latencia (cuánto tarda una petición) y throughput (cuántas se atienden por segundo)',
    'Por qué medimos p95 y p99 en vez del promedio, y por qué la cola lenta pesa más a escala',
    'Por qué la espera explota al acercarse al 100% de uso (curva de colas M/M/1)',
    'Cómo usar la ley de Little (L = λ·W) para saber cuántas peticiones hay en vuelo',
    'Cuándo escalar vertical (máquina más grande) y cuándo horizontal (más réplicas), y sus límites',
  ],
  defaultSim: {
    qps: 750,
    replicas: 1,
    cacheEnabled: true,
    cacheTtlSec: 90,
    nodeFailure: false,
    protocol: 'REST',
  },
  mission: {
    title: 'Mini-misión: Vacía la fila de espera',
    goalText:
      'Con 1,300 QPS, deja 0% de errores, latencia p95 por debajo de 90 ms y la CPU de cada servidor API en 70% o menos (margen para picos).',
    hint: 'Con 1 servidor la fila explota. Sube las Réplicas API en el Simulador What-If hasta que cada una quede con margen.',
    initialSim: { qps: 1300, replicas: 1, cacheEnabled: true, nodeFailure: false, protocol: 'REST' },
    solutionHintPatch: { replicas: 3 },
    evaluate: (_params, res) => ({
      passed: res.errorRatePct === 0 && res.p95LatencyMs < 90 && res.apiCpuPct <= 70,
      progressText: `Actual: p95 ${res.p95LatencyMs} ms · CPU API ${res.apiCpuPct}% · Errores ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'lat-1',
      shortTitle: 'Dos métricas',
      tag: 'CONTEXTO',
      title: 'Latencia vs. Throughput: la caseta de peaje',
      paragraphs: [
        'Ya sabes por dónde viaja una petición. Ahora llega la hora del almuerzo: 2,000 personas abren la app de comida a la vez. ¿«Rápida» para quién, y para cuántos? Piensa en una caseta de peaje. La latencia es cuánto tarda UN auto en pagar y cruzar, por ejemplo 45 ms. El Throughput (rendimiento o caudal) es cuántos autos cruzan por segundo: no mide velocidad, mide capacidad.',
        'En sistemas, el throughput se suele medir en QPS (queries per second, peticiones por segundo). Si tu servidor atiende 400 peticiones cada segundo, trabaja a 400 QPS.',
        'Las dos métricas son distintas: un sistema puede responder rapidísimo a 1 usuario (baja latencia) y aun así colapsar cuando entran 2,000 a la vez (throughput insuficiente). Hay que mirar ambas.',
      ],
      why: 'Stuart Cheshire lo explicó en 1996 en su ensayo «It\'s the Latency, Stupid»: si un módem es lento, puedes juntar varias líneas y sumar capacidad, pero ninguna cantidad de dinero baja el retraso de cada viaje. Con 80 líneas telefónicas en paralelo, los ~100 ms de demora seguían ahí. Por eso latencia y throughput se miden por separado: se arreglan con herramientas distintas.',
      callout: {
        kind: 'idea',
        title: 'Idea clave',
        text: 'Latencia = cuánto espera 1 petición (milisegundos). Throughput = cuántas peticiones se completan por segundo (QPS). Una caseta más rápida baja la latencia; abrir más casetas sube el throughput.',
      },
      commonMistake:
        'Probar la app con un solo usuario (tú) y concluir «es rápida». Eso mide latencia sin carga. La pregunta de diseño es cómo se comporta con cientos o miles de peticiones por segundo.',
      hudPills: [
        { label: 'Latencia', value: 'Milisegundos (ms)', tone: 'amber' },
        { label: 'Throughput', value: 'Peticiones / seg (QPS)', tone: 'blue' },
      ],
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Usuarios', sublabel: '400 req/s', kind: 'client', x: 145, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: '1 Servidor API', sublabel: '1 caseta de peaje', kind: 'api', x: 425, y: 220, tone: 'blue', status: 'highlighted', badge: '45 ms' },
        { id: 'db', label: 'Base de Datos', sublabel: 'Datos', kind: 'db', x: 655, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: '400 QPS' },
        { id: 'e2', from: 'api', to: 'db', type: 'request', label: 'Query' },
        { id: 'e3', from: 'api', to: 'client', type: 'response', label: '45 ms' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 820, dwellMs: 180 },
        { edgeId: 'e2', durationMs: 740, dwellMs: 220 },
        { edgeId: 'e3', durationMs: 820, dwellMs: 380, burst: 'ok' },
      ],
      simPreset: { qps: 400, replicas: 1, cacheEnabled: true },
    },
    // ---------------------------------------------------------------------
    {
      id: 'lat-2',
      shortTitle: 'El promedio miente',
      tag: 'CLAVE',
      title: 'Por qué el promedio miente: percentiles p50, p95 y p99',
      paragraphs: [
        'Mide 100 peticiones: 90 tardan 30 ms, 8 tardan 200 ms y 2 tardan 3,000 ms. El promedio es (90·30 + 8·200 + 2·3,000) ÷ 100 = 103 ms. Suena aceptable… pero ninguna petición tardó 103 ms, y 2 personas esperaron 3 segundos.',
        'Un percentil se calcula ordenando los tiempos de menor a mayor. La mediana (p50) es el del medio: 30 ms. El p95 es el valor bajo el cual queda el 95% de las peticiones: aquí, 200 ms. Dice «1 de cada 20 usuarios espera esto o más».',
        'El p99 mira aún más lejos en la cola lenta: el valor bajo el cual queda el 99%. Aquí son 3,000 ms. Por eso los equipos reportan p50, p95 y p99 juntos: el primero describe al usuario típico; los otros, a los que sufren.',
      ],
      why: 'Amazon lo dejó por escrito en el artículo de Dynamo (DeCandia et al., SOSP 2007): describir el rendimiento con promedio y mediana no basta si quieres que todos los clientes tengan una buena experiencia, no solo la mayoría. Por eso sus metas internas de tiempo de respuesta se fijaban y medían en el percentil 99.9, no en el promedio.',
      commonMistake:
        'Promediar percentiles: sacar el p95 de cada servidor y promediarlos NO da el p95 del sistema. Hay que juntar todas las mediciones (o histogramas) y calcular el percentil sobre el total.',
      hudPills: [
        { label: 'Promedio', value: '103 ms (engaña)', tone: 'neutral' },
        { label: 'p50 (mediana)', value: '30 ms', tone: 'olive' },
        { label: 'p95', value: '200 ms', tone: 'amber' },
        { label: 'p99', value: '3,000 ms', tone: 'coral' },
      ],
      diagramNote: 'Las pocas peticiones lentas desaparecen en el promedio, pero no en el p95 ni en el p99',
      changedNodeIds: ['client'],
      nodes: [
        { id: 'client', label: '100 Peticiones', sublabel: '90 rápidas · 10 lentas', kind: 'client', x: 145, y: 220, tone: 'amber', status: 'highlighted' },
        { id: 'api', label: 'Servidor API', sublabel: 'p50 30 · p95 200 ms', kind: 'api', x: 425, y: 220, tone: 'blue', status: 'normal' },
        { id: 'db', label: 'Base de Datos', sublabel: 'Consultas pesadas', kind: 'db', x: 655, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: '100 req' },
        { id: 'e2', from: 'api', to: 'client', type: 'response', label: '90 en 30 ms' },
        { id: 'e3', from: 'api', to: 'db', type: 'event', label: '10 lentas' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 780, dwellMs: 180 },
        { edgeId: 'e2', durationMs: 780, dwellMs: 240, burst: 'ok' },
        { edgeId: 'e3', durationMs: 1100, dwellMs: 240, parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'lat-3',
      shortTitle: 'Cola a escala',
      tag: 'CLAVE',
      title: 'Por qué el p99 importa más de lo que parece',
      paragraphs: [
        '«Solo 1 de cada 100 peticiones es lenta» suena a poco. Pero una página real no hace una petición: carga el menú, tu perfil, las promociones y el carrito, y cada una puede pasar por varios servidores. Basta que UNA llegue tarde para que toda la pantalla espere.',
        'Hagamos la cuenta: si cada servidor responde lento el 1% de las veces y una página necesita 100 respuestas, la probabilidad de que todas lleguen rápido es 0.99 elevado a 100 ≈ 0.37. O sea, ¡el 63% de las páginas sufre al menos una respuesta lenta!',
      ],
      why: 'Jeff Dean y Luiz Barroso (Google) lo publicaron en «The Tail at Scale» (Communications of the ACM, 2013): con un servidor cuyo p99 es 1 segundo, si cada petición de usuario consulta 100 servidores en paralelo, el 63% de esas peticiones tarda más de 1 segundo. Lo raro en un servidor se vuelve lo normal en el sistema.',
      hudPills: [
        { label: '1 servidor', value: '1% lento', tone: 'olive' },
        { label: '100 en paralelo', value: '63% de páginas lentas', tone: 'coral' },
        { label: 'Fórmula', value: '1 − 0.99¹⁰⁰ ≈ 0.63', tone: 'neutral' },
      ],
      diagramNote: 'La página espera a la respuesta MÁS lenta de todas las que necesita',
      changedNodeIds: ['s2'],
      nodes: [
        { id: 'client', label: 'Página', sublabel: 'Espera a todas', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
        { id: 's1', label: 'Servicio A', sublabel: '30 ms', kind: 'service', x: 470, y: 100, tone: 'olive', status: 'normal' },
        { id: 's2', label: 'Servicio B', sublabel: 'Su 1% lento', kind: 'service', x: 470, y: 220, tone: 'coral', status: 'hot', badge: '1 s' },
        { id: 's3', label: 'Servicio C', sublabel: '30 ms', kind: 'service', x: 470, y: 340, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 's1', type: 'request' },
        { id: 'e2', from: 'client', to: 's2', type: 'request' },
        { id: 'e3', from: 'client', to: 's3', type: 'request' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 120, burst: 'ok' },
        { edgeId: 'e2', durationMs: 1400, dwellMs: 320, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 700, dwellMs: 120, burst: 'ok', parallelWithPrev: true },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'lat-4',
      shortTitle: 'Curva de colas',
      tag: 'PROBLEMA',
      title: 'Saturación: cerca del 100% de uso, la espera no sube un poquito, explota',
      paragraphs: [
        'Saturación es cuánto trabajo está esperando turno porque el recurso (CPU, disco, conexiones) ya no da abasto. Un servidor no colapsa al 100%: empieza a sufrir antes, porque las peticiones no llegan parejas sino a ráfagas y se forman filas.',
        'La teoría de colas lo cuantifica. En el modelo clásico M/M/1 (Kleinrock, 1975), si atender una petición toma S y el servidor está ocupado una fracción ρ del tiempo, el tiempo promedio dentro del sistema es W = S ÷ (1 − ρ).',
        'Con S = 10 ms: al 50% de uso, W = 20 ms; al 80%, 50 ms; al 90%, 100 ms; al 99%, 1,000 ms. Pasar de 50% a 90% de uso no duplica la espera: la quintuplica. En el simulador verás lo mismo: una réplica se satura hacia ~650 QPS (supuesto didáctico del curso); el p95 casi no cambia hasta ~400 QPS (≈ 60 % de uso) y luego se dispara. Por eso se planifica con margen: ~70 % de uso, unos 455 QPS útiles por réplica.',
      ],
      callout: {
        kind: 'warning',
        title: 'Regla de capacidad',
        text: 'No diseñes un servidor para vivir al 95% de uso. Deja margen (muchos equipos apuntan a 50–70% en hora pico) para absorber ráfagas y la caída de una máquina.',
      },
      why: 'Las filas existían mucho antes que la computación: A. K. Erlang las estudió en centrales telefónicas a inicios del siglo XX. La misma matemática explica por qué una caja de supermercado «casi libre» de pronto acumula diez personas.',
      whatChanged: [
        { type: '+', text: 'Tráfico sube a 1,150 QPS sobre 1 solo servidor' },
        { type: '+', text: 'La fila interna se llena → el p95 se dispara y fallan peticiones' },
      ],
      hudPills: [
        { label: 'Uso 50%', value: 'W = 2 × S', tone: 'olive' },
        { label: 'Uso 90%', value: 'W = 10 × S', tone: 'amber' },
        { label: 'Uso 99%', value: 'W = 100 × S', tone: 'coral' },
      ],
      diagramNote: 'Mueve el QPS en el Simulador What-If con 1 réplica: la latencia sube lento… y luego de golpe',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Tráfico Pico', sublabel: '1,150 req/s', kind: 'client', x: 145, y: 220, tone: 'coral', status: 'hot' },
        { id: 'api', label: '1 Servidor API', sublabel: 'Fila llena', kind: 'api', x: 430, y: 220, tone: 'coral', status: 'hot', badge: 'SATURADO' },
        { id: 'db', label: 'Base de Datos', sublabel: 'Esperando', kind: 'db', x: 660, y: 220, tone: 'lavender', status: 'dimmed' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: '1,150 QPS' },
        { id: 'e2', from: 'api', to: 'client', type: 'error', label: '503 Sobrecargado' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 360 },
        { edgeId: 'e2', durationMs: 680, dwellMs: 380, burst: 'fail' },
      ],
      simPreset: { qps: 1150, replicas: 1, cacheEnabled: true },
    },
    // ---------------------------------------------------------------------
    {
      id: 'lat-5',
      shortTitle: 'Ley de Little',
      tag: 'TÉCNICA',
      title: 'La ley de Little: cuántas peticiones hay «en vuelo»',
      paragraphs: [
        'John Little demostró en 1961 (Operations Research, vol. 9) una relación que vale para casi cualquier fila estable: L = λ × W. L es cuántas peticiones hay dentro del sistema a la vez; λ (lambda), cuántas llegan por segundo; W, cuánto tarda cada una.',
        'Ejemplo: llegan 1,000 peticiones por segundo y cada una tarda 50 ms (0.05 s). Entonces L = 1,000 × 0.05 = 50 peticiones en curso al mismo tiempo. Eso te dice cuántas conexiones a la base de datos o hilos de trabajo necesitas, como mínimo.',
        'Ahora la parte peligrosa: si la base de datos se pone lenta y W sube a 500 ms con el mismo tráfico, L salta a 500. Diez veces más conexiones ocupadas y más memoria. Así una pieza lenta satura a las que tiene delante.',
      ],
      why: 'Philip Morse ya usaba L = λ × W en su libro sobre filas de 1958 y notaba que parecía muy general; Little dio en 1961 la demostración que lo confirmó. Su valor práctico es que funciona sin saber cómo se reparten las llegadas ni los tiempos de servicio: basta medir dos de las tres cantidades para deducir la tercera. Por eso sirve para estimar conexiones antes de que falten.',
      whenNotToUse:
        'La ley habla de promedios en un sistema estable (lo que entra termina saliendo). Durante una avalancha en la que la fila crece sin parar, o para predecir el p99, no basta: ahí necesitas medir.',
      hudPills: [
        { label: 'Fórmula', value: 'L = λ × W', tone: 'amber' },
        { label: '1,000/s × 0.05 s', value: '50 en vuelo', tone: 'olive' },
        { label: '1,000/s × 0.5 s', value: '500 en vuelo', tone: 'coral' },
      ],
      infoCard: {
        title: 'Ley de Little en 3 líneas',
        rows: [
          { label: 'λ (llegadas)', value: '1,000 req/s' },
          { label: 'W (tiempo en sistema)', value: '0.05 s' },
          { label: 'L = λ × W', value: '50 a la vez', highlight: 'good' },
          { label: 'Si W sube a 0.5 s', value: '500 a la vez', highlight: 'bad' },
        ],
      },
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Llegadas', sublabel: 'λ = 1,000 / s', kind: 'client', x: 145, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'Servidor API', sublabel: 'L = 50 en vuelo', kind: 'api', x: 425, y: 220, tone: 'blue', status: 'highlighted', badge: 'W = 50 ms' },
        { id: 'db', label: 'Base de Datos', sublabel: 'Conexiones ocupadas', kind: 'db', x: 655, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'λ' },
        { id: 'e2', from: 'api', to: 'db', type: 'request', label: 'Consultas' },
        { id: 'e3', from: 'api', to: 'client', type: 'response', label: 'W' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 180 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 220 },
        { edgeId: 'e3', durationMs: 760, dwellMs: 360, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'lat-6',
      shortTitle: 'Más grande o más',
      tag: 'SOLUCIÓN',
      title: 'Escalar: una máquina más grande o más máquinas',
      paragraphs: [
        'Escalado vertical (scale-up) es comprar una máquina más grande: más CPU, más RAM. Es lo más simple, porque no cambias tu código. Pero tiene techo físico, cada salto de tamaño cuesta más, y si esa única máquina cae, cae todo.',
        'Escalado horizontal (scale-out) es poner varias copias iguales del servidor y repartir el tráfico entre ellas. Cada copia es una réplica. Con 3 réplicas atendiendo los mismos 1,150 QPS, cada una recibe ~383 y vuelve a la zona cómoda de la curva.',
        'Para repartir hace falta una pieza delante que envíe cada petición a una réplica sana (la verás a fondo en la lección «Balanceo de carga y servicios sin estado»). Y las réplicas deben poder atender a cualquiera: si un servidor guarda tu sesión solo en su memoria, la siguiente petición a otra réplica no te reconoce.',
      ],
      why: 'Google armó su buscador con miles de PC comunes en vez de pocos servidores de gama alta, y dejó al software la tarea de tolerar fallos. Barroso, Dean y Hölzle lo explicaron en «Web Search for a Planet» (IEEE Micro, 2003): más de 15,000 PC daban mucho mejor rendimiento por dólar que las máquinas caras. Ese giro ayudó a volver estándar el escalado horizontal.',
      whenNotToUse:
        'Más réplicas de la API no ayudan si el cuello de botella es la base de datos o una consulta lenta: solo mandan más trabajo al mismo lugar (lo viste en la lección anterior). Y para un sistema pequeño, una máquina algo más grande suele ser más barata y simple que coordinar varias.',
      commonMistake:
        'Escalar por reflejo sin mirar dónde está la fila. Primero mide qué recurso está saturado (CPU de la API, base de datos, red) y escala ESE recurso.',
      whatChanged: [
        { type: '+', text: 'Repartidor de tráfico + 3 réplicas de la API' },
        { type: '-', text: 'Fila saturada y errores 503' },
      ],
      hudPills: [
        { label: 'Vertical', value: 'Simple · con techo', tone: 'amber' },
        { label: 'Horizontal', value: 'Más réplicas · sin estado local', tone: 'olive' },
        { label: 'Por réplica', value: '~383 de 1,150 QPS', tone: 'blue' },
      ],
      diagramNote: 'En el Simulador What-If, sube las réplicas de 1 a 3 con 1,150 QPS y mira bajar el p95',
      changedNodeIds: ['lb', 'api1', 'api2', 'api3'],
      nodes: [
        { id: 'client', label: 'Tráfico Pico', sublabel: '1,150 req/s', kind: 'client', x: 110, y: 220, tone: 'amber', status: 'normal' },
        { id: 'lb', label: 'Repartidor', sublabel: 'Turnos', kind: 'lb', x: 285, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'api1', label: 'API #1', sublabel: '~383 QPS', kind: 'api', x: 485, y: 100, tone: 'blue', status: 'normal' },
        { id: 'api2', label: 'API #2', sublabel: '~383 QPS', kind: 'api', x: 485, y: 220, tone: 'blue', status: 'normal' },
        { id: 'api3', label: 'API #3', sublabel: '~383 QPS', kind: 'api', x: 485, y: 340, tone: 'blue', status: 'normal' },
        { id: 'cache', label: 'Redis + BD', sublabel: 'Datos', kind: 'cache', x: 675, y: 220, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e-c-lb', from: 'client', to: 'lb', type: 'request', label: '1,150/s' },
        { id: 'e-lb-1', from: 'lb', to: 'api1', type: 'request' },
        { id: 'e-lb-2', from: 'lb', to: 'api2', type: 'request' },
        { id: 'e-lb-3', from: 'lb', to: 'api3', type: 'request' },
        { id: 'e-2-c', from: 'api2', to: 'cache', type: 'response', label: 'OK' },
      ],
      sequence: [
        { edgeId: 'e-c-lb', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e-lb-1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e-lb-2', durationMs: 650, dwellMs: 160, parallelWithPrev: true },
        { edgeId: 'e-lb-3', durationMs: 650, dwellMs: 160, parallelWithPrev: true },
        { edgeId: 'e-2-c', durationMs: 650, dwellMs: 360, burst: 'ok' },
      ],
      simPreset: { qps: 1150, replicas: 3, cacheEnabled: true },
    },
    // ---------------------------------------------------------------------
    {
      id: 'lat-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Checklist de rendimiento para tus proyectos',
      paragraphs: [
        'Mide la latencia con percentiles, mide el throughput en QPS y vigila cuánto falta para saturarte. Cuando escales, escala el recurso que de verdad tiene la fila.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes medir si la app de comida va rápida y cuánto tráfico aguanta. Pero eso exige que el sistema exista. Lo que falta es adelantarte: antes de construir nada, ¿cómo sabes si te basta un servidor pequeño o necesitas cincuenta? Con unas pocas cuentas, en minutos.',
      },
      recapTable: {
        headers: ['Pregunta', 'Métrica o herramienta', 'Regla práctica'],
        rows: [
          ['¿Se siente rápido para casi todos?', 'Latencia p95 y p99, no el promedio (Kleppmann y Riccomini, DDIA 2.ª ed., 2026, cap. 2)', 'Calcula percentiles sobre todas las mediciones juntas'],
          ['¿Qué pasa cuando una página llama a muchos servicios?', 'p99 de cada servicio', 'Con 100 llamadas y 1% lento, el 63% sufre (Dean y Barroso, 2013)'],
          ['¿Cuánto tráfico soporta?', 'Throughput (QPS)', 'Prueba con carga, no con un solo usuario'],
          ['¿Cuándo actuar antes de caer?', 'Saturación: uso de CPU, filas de espera', 'M/M/1: al 90% la espera es 10 × S; deja margen (Kleinrock, 1975)'],
          ['¿Cuántas conexiones o hilos necesito?', 'Ley de Little: L = λ × W (Little, 1961)', '1,000 req/s × 0.05 s = 50 en vuelo'],
          ['¿Máquina más grande o más máquinas?', 'Escalado vertical vs. horizontal', 'Vertical para empezar; horizontal si las réplicas pueden atender a cualquiera'],
        ],
      },
      hudPills: [
        { label: 'Métrica rey', value: 'p95 / p99', tone: 'olive' },
        { label: 'Margen', value: 'No vivir al 95% de uso', tone: 'blue' },
      ],
      nodes: [
        { id: 'client', label: 'Usuarios', sublabel: 'Experiencia fluida', kind: 'client', x: 140, y: 220, tone: 'amber', status: 'normal' },
        { id: 'lb', label: 'Repartidor', sublabel: 'Tráfico parejo', kind: 'lb', x: 380, y: 220, tone: 'olive', status: 'normal' },
        { id: 'api', label: 'API (×3)', sublabel: 'Con margen', kind: 'api', x: 615, y: 220, tone: 'blue', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'lb', type: 'request', label: 'Tráfico' },
        { id: 'e2', from: 'lb', to: 'api', type: 'request', label: 'Reparto' },
        { id: 'e3', from: 'api', to: 'lb', type: 'response', label: 'p95 bajo' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 180 },
        { edgeId: 'e3', durationMs: 700, dwellMs: 360, burst: 'ok' },
      ],
    },
  ],
  references: [
    { title: 'The Tail at Scale', publisher: 'Communications of the ACM (J. Dean y L. A. Barroso)', year: 2013, url: 'https://cacm.acm.org/research/the-tail-at-scale/', confidence: 'alta', note: 'Con p99 de 1 s y 100 servidores en paralelo, el 63 % de las peticiones tarda más de 1 s.' },
    { title: 'A Proof for the Queuing Formula: L = λW', publisher: 'Operations Research (J. D. C. Little)', year: 1961, url: 'https://doi.org/10.1287/opre.9.3.383', confidence: 'alta', note: 'Ley de Little: L = λ × W.' },
    { title: 'Designing Data-Intensive Applications, 2nd Edition', publisher: 'O\'Reilly (M. Kleppmann y C. Riccomini)', year: 2026, url: 'https://www.oreilly.com/library/view/designing-data-intensive-applications/9781098119058/', confidence: 'media', note: 'Cap. 2: por qué mirar percentiles (p50, p95, p99) y no el promedio.' },
  ],
}

export default lesson
