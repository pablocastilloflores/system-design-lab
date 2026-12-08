import type { Lesson } from '../types'

/**
 * Módulo 05 · Fiabilidad — reescritura v2 de «Observabilidad: OpenTelemetry, RED/USE y Error Budgets».
 * Fuentes: ver `references` (visibles para el alumno).
 * Citadas en prosa sin entrada propia: SRE Book cap. 6 «Monitoring Distributed Systems» (2016), B. Gregg «The USE
 * Method» (2012) y Prometheus «Metric and label naming». Ventana del SLO: 30 días en toda la lección (igual que el Workbook).
 */
const lesson: Lesson = {
  id: 'observabilidad-opentelemetry',
  moduleId: '05-fiabilidad',
  levelId: 3,
  orderInModule: 20,
  template: 'v2',
  title: 'Observabilidad: OpenTelemetry, RED/USE y Error Budgets',
  summary:
    'Cuando alguien dice «está lento», necesitas saber dónde y por qué: métricas, logs y trazas unidos por trace_id, instrumentados con OpenTelemetry, medidos con RED y USE, y convertidos en SLOs y alertas por síntomas sin disparar la factura.',
  durationMin: 13,
  difficulty: 'Intermedio',
  recommended4thSem: true,
  available: true,
  prerequisites: ['latencia-y-rendimiento', 'rate-limiting-retries'],
  introducesTerms: [
    'Traza distribuida',
    'Span',
    'trace_id',
    'OpenTelemetry',
    'OTel Collector',
    'Método RED',
    'Método USE',
    'SLO',
    'Error Budget',
    'Burn rate',
  ],
  relatedChallengeIds: ['reto-load-shedding', 'reto-hot-shard', 'audit-alerta-burn-rate'],
  youWillLearn: [
    'Qué aporta cada señal (métricas, logs y trazas) y cómo el trace_id las une',
    'Qué es OpenTelemetry (estándar neutral, no una base de datos) y para qué sirve su Collector',
    'Cuándo usar RED (servicios, visto desde el usuario) y cuándo USE (recursos)',
    'Cómo se relacionan SLI, SLO, SLA y Error Budget, y por qué alertar por síntomas y no por CPU',
    'Cómo la cardinalidad y la retención disparan el costo de la telemetría',
  ],
  defaultSim: {
    qps: 1350,
    replicas: 2,
    cacheEnabled: false,
    cacheTtlSec: 90,
    nodeFailure: false,
    protocol: 'REST',
  },
  mission: {
    title: 'Mini-misión: Vuelve a cumplir tu SLO',
    goalText:
      'Con 1,350 QPS, tu panel RED muestra p95 de segundos y errores. Usa USE para hallar el recurso saturado y vuelve al SLO: p95 < 100 ms, 0% de errores y CPU de la BD < 70%, sin bajar el tráfico.',
    hint: 'USE señala la base de datos al 100%: activa la Caché Redis para quitarle lecturas y sube a 3 réplicas para darle margen a la API.',
    initialSim: { qps: 1350, replicas: 2, cacheEnabled: false, cacheTtlSec: 90, nodeFailure: false, protocol: 'REST' },
    solutionHintPatch: { cacheEnabled: true, replicas: 3 },
    evaluate: (p, res) => ({
      passed: p.qps >= 1350 && res.p95LatencyMs < 100 && res.errorRatePct === 0 && res.dbCpuPct < 70,
      progressText: `RED → p95: ${res.p95LatencyMs} ms · errores: ${res.errorRatePct}% | USE → CPU BD: ${res.dbCpuPct}%`,
    }),
  },
  steps: [
    {
      id: 'obs-1',
      shortTitle: 'El problema',
      tag: 'PROBLEMA',
      title: '«Está lento»: el reporte que nadie sabe dónde buscar',
      paragraphs: [
        'Un usuario escribe a soporte: «pagar tarda muchísimo». Su petición pasó por el balanceador, la API de pedidos, el servicio de pagos y PostgreSQL. Cada equipo abre su panel y ve todo «en verde»: CPU normal, casi sin errores. Nadie puede decir en qué tramo se fueron los segundos.',
        'El problema no es la falta de datos, sino que están sueltos: cada servicio registra cosas a su manera y no hay forma de seguir una petición concreta de punta a punta. Observabilidad es poder responder preguntas nuevas («¿por qué solo los pagos con tarjeta de crédito?») sin desplegar código nuevo.',
        'El SRE Book de Google (cap. 6, 2016) resume el monitoreo en dos preguntas: qué está roto y por qué. Esta lección te da las piezas para responder ambas.',
      ],
      why: 'Mientras toda la lógica vivía en un solo proceso, un log y un perfilador bastaban. Al repartirla en servicios que se llaman por red, una petición cruza varias máquinas y el tiempo perdido queda «entre» servicios, donde ningún panel individual está mirando.',
      hudPills: [
        { label: 'Usuario', value: '«Pagar tarda 4 s»', tone: 'coral' },
        { label: 'Paneles', value: 'Todo en verde', tone: 'amber' },
      ],
      changedNodeIds: ['pay'],
      nodes: [
        { id: 'client', label: 'Usuario', sublabel: 'Espera 4 s', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Pedidos', sublabel: 'Panel: OK', kind: 'api', x: 360, y: 130, tone: 'blue', status: 'normal' },
        { id: 'pay', label: 'Servicio Pagos', sublabel: 'Panel: OK', kind: 'service', x: 360, y: 315, tone: 'coral', status: 'hot', badge: '¿?' },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Panel: OK', kind: 'db', x: 640, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'POST /pagar' },
        { id: 'e2', from: 'api', to: 'pay', type: 'request', label: 'Cobrar' },
        { id: 'e3', from: 'pay', to: 'db', type: 'request', label: 'SQL' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 520, burst: 'fail' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300 },
      ],
      simPreset: { qps: 1350, replicas: 2, cacheEnabled: false },
    },
    {
      id: 'obs-2',
      shortTitle: '3 señales',
      tag: 'CLAVE',
      title: 'Métricas, logs y trazas, unidos por un trace_id',
      paragraphs: [
        'Las métricas son números agregados en el tiempo: peticiones por segundo, porcentaje de errores, p95. Son baratas de guardar y perfectas para alertar y ver tendencias, pero no cuentan la historia de una petición concreta.',
        'Los logs son eventos con detalle. Escritos como JSON estructurado (campos fijos como nivel, ruta y código) se pueden filtrar y buscar; como texto libre, solo se leen a mano. Dan contexto, pero son caros si se guarda todo.',
        'Una Traza distribuida sigue una petición a través de todos los servicios. Se compone de tramos, cada uno llamado Span, que miden una operación (la llamada a pagos, el query SQL) con su inicio y su duración. Al verlos en cascada, el tramo lento salta a la vista.',
        'Lo que une las tres señales es el trace_id: un identificador único que viaja con la petición en la cabecera estándar traceparent (W3C Trace Context). Si cada log incluye ese trace_id, pasas del pico en la métrica a la traza lenta y de ahí a los logs exactos de esa petición.',
      ],
      commonMistake: 'Escribir logs sin trace_id ni estructura y luego buscar «a ojo» entre millones de líneas. Otro clásico: mirar solo promedios en las métricas, que esconden la cola lenta que sí revela el p95.',
      infoCard: {
        title: 'Qué responde cada señal',
        rows: [
          { label: 'Métricas', value: '¿Algo va mal? ¿Desde cuándo?' },
          { label: 'Trazas', value: '¿En qué tramo se pierde el tiempo?' },
          { label: 'Logs', value: '¿Qué pasó exactamente ahí?' },
        ],
      },
      hudPills: [
        { label: 'Correlación', value: 'trace_id en todo', tone: 'blue' },
        { label: 'Tramo lento', value: 'Span de Pagos: 3.8 s', tone: 'coral' },
      ],
      changedNodeIds: ['pay'],
      nodes: [
        { id: 'client', label: 'Usuario', sublabel: 'trace_id 4bf9…', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Pedidos', sublabel: 'Span 1 · 40 ms', kind: 'api', x: 360, y: 130, tone: 'blue', status: 'normal' },
        { id: 'pay', label: 'Servicio Pagos', sublabel: 'Span 2 · 3.8 s', kind: 'service', x: 360, y: 315, tone: 'coral', status: 'hot', badge: 'LENTO' },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Span 3 · 30 ms', kind: 'db', x: 640, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'traceparent' },
        { id: 'e2', from: 'api', to: 'pay', type: 'request', label: 'Mismo trace_id' },
        { id: 'e3', from: 'pay', to: 'db', type: 'request', label: 'SQL' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 520, burst: 'fail' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300 },
      ],
    },
    {
      id: 'obs-3',
      shortTitle: 'OpenTelemetry',
      tag: 'TÉCNICA',
      title: 'OpenTelemetry: instrumentar una vez, elegir backend después',
      paragraphs: [
        'Para emitir esas señales hay que instrumentar el código. OpenTelemetry (OTel) es el estándar abierto de la CNCF que define APIs, SDKs, el protocolo OTLP y nombres comunes para trazas, métricas y logs. No es una base de datos ni un panel: produce y transporta la telemetría.',
        'Hay dos formas de instrumentar, combinables. Sin tocar el código (zero-code): captura lo que pasa en los bordes, como las llamadas HTTP y SQL de tus librerías. Con código: usas la API para medir lo propio de tu negocio, como «tiempo hasta confirmar el pago».',
        'El OTel Collector es un proceso intermedio, neutral respecto al proveedor, que recibe, procesa y exporta la telemetría: filtra datos sensibles, hace muestreo y la envía a uno o varios backends sin cambiar el código de tus servicios.',
        'Según su página de estado, el protocolo OTLP ya es estable para trazas, métricas y logs; los perfiles siguen en desarrollo. La CNCF lo declaró proyecto graduado en mayo de 2026.',
      ],
      why: 'Cada proveedor de monitoreo traía su propio agente y formato: cambiar de proveedor obligaba a reinstrumentar todo. Además había dos estándares rivales, OpenTracing y OpenCensus. OpenTelemetry nació en 2019 de su fusión para que instrumentes una sola vez y elijas el backend después (CNCF, 2026).',
      whenNotToUse: 'Para un script pequeño o un único servicio con pocos usuarios, montar un Collector y trazas distribuidas puede ser excesivo: logs estructurados y un par de métricas bastan al comienzo. Agrégalo cuando una petición cruce varios servicios.',
      commonMistake: 'Creer que «instalar OpenTelemetry» ya te da paneles y alertas. OTel produce y mueve los datos; igual necesitas un backend que los guarde y alguien que decida qué medir y cuándo alertar.',
      hudPills: [
        { label: 'Estándar', value: 'OTel (neutral)', tone: 'olive' },
        { label: 'Protocolo', value: 'OTLP', tone: 'blue' },
      ],
      changedNodeIds: ['otel'],
      nodes: [
        { id: 'api', label: 'API Pedidos', sublabel: 'SDK OTel', kind: 'api', x: 115, y: 145, tone: 'blue', status: 'normal' },
        { id: 'pay', label: 'Servicio Pagos', sublabel: 'Zero-code', kind: 'service', x: 115, y: 315, tone: 'blue', status: 'normal' },
        { id: 'otel', label: 'OTel Collector', sublabel: 'Recibe · procesa · exporta', kind: 'otel', x: 405, y: 220, tone: 'olive', status: 'highlighted', badge: 'OTLP' },
        { id: 'dash', label: 'Backend a elección', sublabel: 'Guarda y grafica', kind: 'service', x: 655, y: 220, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'otel', type: 'event', label: 'Spans + logs' },
        { id: 'e2', from: 'pay', to: 'otel', type: 'event', label: 'Métricas' },
        { id: 'e3', from: 'otel', to: 'dash', type: 'response', label: 'Exporta' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 140, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 680, dwellMs: 360, burst: 'ok' },
      ],
    },
    {
      id: 'obs-4',
      shortTitle: 'RED vs. USE',
      tag: 'CLAVE',
      title: 'RED para servicios, USE para recursos',
      paragraphs: [
        'Con tantos datos posibles, ¿qué medir primero? El Método RED (Tom Wilkie, difundido por Grafana Labs en 2018) mira cada servicio desde el usuario: Rate (peticiones por segundo), Errors (cuántas fallan) y Duration (cuánto tardan, en percentiles como p95).',
        'El Método USE (Brendan Gregg, 2012) mira cada recurso: CPU, memoria, disco, red o el pool de conexiones a la BD. Para cada uno revisa Utilization (cuánto tiempo estuvo ocupado), Saturation (trabajo extra esperando en cola) y Errors.',
        'Se complementan: RED te dice que los usuarios sufren; USE te ayuda a encontrar qué recurso se ahogó. Las cuatro señales doradas del SRE Book (latencia, tráfico, errores y saturación) son, en la práctica, RED más saturación.',
      ],
      why: 'Wilkie propuso RED porque USE no encaja bien con servicios: en sus palabras, aplica al hardware, la red y los discos, no a una API. Con los dos métodos cubres al usuario y a la máquina (Grafana Labs, 2018).',
      commonMistake: 'Tratar una métrica USE como si fuera dolor del usuario. Una CPU al 85 % con p95 sano y sin errores es eficiencia, no un incidente.',
      infoCard: {
        title: 'RED vs. USE',
        rows: [
          { label: 'RED · se aplica a', value: 'Cada servicio / endpoint' },
          { label: 'RED · pregunta', value: '¿Los usuarios están bien?' },
          { label: 'USE · se aplica a', value: 'Cada recurso (CPU, disco, pool)' },
          { label: 'USE · pregunta', value: '¿Qué recurso se saturó?' },
        ],
      },
      hudPills: [
        { label: 'RED', value: 'Rate · Errors · Duration', tone: 'blue' },
        { label: 'USE', value: 'Util. · Saturation · Errors', tone: 'amber' },
      ],
      changedNodeIds: ['api', 'db'],
      nodes: [
        { id: 'users', label: 'Usuarios', sublabel: 'Sienten la latencia', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Pagos', sublabel: 'Rate · Errors · Duration', kind: 'api', x: 400, y: 220, tone: 'blue', status: 'highlighted', badge: 'RED' },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Util. · Sat. · Errors', kind: 'db', x: 650, y: 220, tone: 'lavender', status: 'hot', badge: 'USE' },
      ],
      edges: [
        { id: 'e1', from: 'users', to: 'api', type: 'request', label: 'p95 + errores' },
        { id: 'e2', from: 'api', to: 'db', type: 'request', label: 'Conexiones' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 220 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 320, burst: 'fail' },
      ],
    },
    {
      id: 'obs-5',
      shortTitle: 'SLI, SLO y SLA',
      tag: 'CLAVE',
      title: 'SLI, SLO y SLA: medir lo que el usuario siente',
      paragraphs: [
        'Un SLI (indicador) es una medida concreta del servicio, por ejemplo: el porcentaje de pagos que responden bien en menos de 300 ms. Un SLO es la meta interna sobre ese indicador: «99.9 % de los pagos, medido en 30 días».',
        'Un SLA es un contrato con el cliente que incluye consecuencias si no se cumple, casi siempre dinero (reembolsos o créditos). Por eso el SLO interno suele ser más exigente que el SLA: te avisa antes de romper la promesa comercial.',
        'Elige indicadores que el usuario note (latencia, errores y disponibilidad de la ruta de pago), no los que son más fáciles de medir. Las definiciones siguen al SRE Book de Google (cap. 4, 2016).',
      ],
      why: 'Sin una meta explícita, cada caída se discute por opinión: producto quiere más funciones y operaciones quiere estabilidad. Un SLO convierte esa discusión en un número acordado de antemano (SRE Book, caps. 3 y 4, 2016).',
      whenNotToUse: 'No pongas un SLO de 100 %: es imposible de cumplir y te prohíbe cambiar cualquier cosa. Tampoco definas SLOs para cada métrica interna; unos pocos sobre los recorridos críticos (pagar, iniciar sesión) bastan.',
      hudPills: [
        { label: 'SLI', value: '% pagos OK < 300 ms', tone: 'blue' },
        { label: 'SLO', value: '99.9 % en 30 días', tone: 'olive' },
      ],
      changedNodeIds: ['slo'],
      nodes: [
        { id: 'users', label: 'Usuarios', sublabel: 'Pagan', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
        { id: 'slo', label: 'Monitor SLO', sublabel: 'SLI vs. meta', kind: 'otel', x: 400, y: 220, tone: 'olive', status: 'highlighted', badge: '99.9%' },
        { id: 'sla', label: 'Contrato SLA', sublabel: 'Con penalización', kind: 'service', x: 650, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'users', to: 'slo', type: 'request', label: 'SLI medido' },
        { id: 'e2', from: 'slo', to: 'sla', type: 'response', label: 'Margen interno' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 220 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 360, burst: 'ok' },
      ],
    },
    {
      id: 'obs-6',
      shortTitle: 'Error Budget',
      tag: 'TÉCNICA',
      title: 'Error Budget: alertar por síntomas, no por CPU',
      paragraphs: [
        'Si tu SLO es 99.9 %, aceptas que falle hasta el 0.1 %: ese margen es el Error Budget. Con 1,000,000 de peticiones en el periodo, puedes permitirte 1,000 fallidas. Mientras quede presupuesto, el equipo puede lanzar y experimentar; si se agota, se frenan los lanzamientos y se prioriza la estabilidad (SRE Book, cap. 3).',
        'Alerta por síntomas que el usuario siente (el SLO en riesgo), no por causas como «CPU al 85 %». El SRE Book (cap. 6) recomienda esforzarse mucho más en detectar síntomas que causas. Una CPU alta con usuarios felices no debería despertar a nadie a las 3 a. m.',
        'Para eso se mide el Burn rate: qué tan rápido gastas el presupuesto comparado con el ritmo que lo agotaría justo al final del periodo. Con una ventana de 30 días, el SRE Workbook (cap. 5, 2018) sugiere avisar a la guardia si se consume el 2 % del presupuesto en 1 hora (burn rate 14.4) o el 5 % en 6 horas (burn rate 6).',
      ],
      commonMistake: 'Alertar por cada pico de CPU o por cada error suelto. El resultado es fatiga de alertas: el equipo silencia el canal y se pierde justo la alerta que importaba.',
      infoCard: {
        title: 'Ejemplo de Error Budget',
        rows: [
          { label: 'SLO', value: '99.9 % de peticiones OK' },
          { label: 'Tráfico del periodo', value: '1,000,000 peticiones' },
          { label: 'Fallos permitidos', value: '1,000', highlight: 'good' },
          { label: '2 % gastado en 1 h (30 días)', value: 'Burn rate 14.4 → avisar', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Presupuesto', value: '1,000 fallos', tone: 'olive' },
        { label: 'Alerta', value: 'Burn rate alto', tone: 'coral' },
      ],
      changedNodeIds: ['budget'],
      nodes: [
        { id: 'users', label: 'Usuarios', sublabel: 'Ven errores', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
        { id: 'budget', label: 'Error Budget', sublabel: '1,000 fallos / periodo', kind: 'otel', x: 400, y: 220, tone: 'coral', status: 'hot', badge: 'BURN 14.4×' },
        { id: 'oncall', label: 'Guardia', sublabel: 'Alerta por síntoma', kind: 'service', x: 650, y: 220, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'users', to: 'budget', type: 'error', label: 'Fallos reales' },
        { id: 'e2', from: 'budget', to: 'oncall', type: 'event', label: 'Aviso' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 220, burst: 'fail' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 360 },
      ],
    },
    {
      id: 'obs-7',
      shortTitle: 'Costo',
      tag: 'CLAVE',
      title: 'Costo y cardinalidad: higiene FinOps de la telemetría',
      paragraphs: [
        'La telemetría también se paga: cada métrica, log y traza se envía, se procesa y se guarda. Una práctica FinOps es tratarla como un costo más del diseño, con presupuesto y días de retención definidos para cada señal.',
        'La trampa más cara es la alta cardinalidad: cada combinación única de etiquetas crea una serie de tiempo nueva. Poner user_id o email como etiqueta de una métrica convierte una serie en millones. La guía de buenas prácticas de Prometheus pide explícitamente no usar IDs, emails ni valores sin límite como etiquetas.',
        'Reglas de higiene: los IDs van en trazas y logs, no en etiquetas de métricas; muestrea las trazas (por ejemplo, guarda todas las que fallan o son lentas y una fracción de las normales); y nunca registres contraseñas, tokens ni URLs prefirmadas.',
      ],
      why: 'Un panel con user_id como etiqueta funciona perfecto en pruebas con 10 usuarios y explota en producción con 2 millones: el volumen guardado crece con el número de series distintas, no con el número de peticiones.',
      whenNotToUse: 'El muestreo de trazas sobra con poco tráfico: si generas pocas trazas al día, guardarlas todas es barato y evita perder justo la que necesitabas.',
      commonMistake: 'Dejar los logs en nivel DEBUG en producción «por si acaso». La factura sube y los mensajes importantes se pierden entre el ruido.',
      hudPills: [
        { label: 'user_id en métrica', value: 'Millones de series', tone: 'coral' },
        { label: 'user_id en traza', value: 'OK', tone: 'olive' },
      ],
      changedNodeIds: ['otel'],
      nodes: [
        { id: 'api', label: 'Servicios', sublabel: 'Etiquetas acotadas', kind: 'api', x: 150, y: 220, tone: 'blue', status: 'normal' },
        { id: 'otel', label: 'OTel Collector', sublabel: 'Filtra + muestrea', kind: 'otel', x: 410, y: 220, tone: 'olive', status: 'highlighted', badge: 'FINOPS' },
        { id: 'store', label: 'Backend', sublabel: 'Cobra por volumen', kind: 'storage', x: 660, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'otel', type: 'event', label: 'Todo' },
        { id: 'e2', from: 'otel', to: 'store', type: 'response', label: 'Solo lo útil' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 360, burst: 'ok' },
      ],
    },
    {
      id: 'obs-8',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'De «está lento» a una respuesta en minutos',
      paragraphs: [
        'Con las tres señales correlacionadas, un estándar neutral para emitirlas y metas claras, «está lento» deja de ser un misterio y pasa a ser un tramo concreto, con su causa y su costo bajo control.',
      ],
      recapTable: {
        headers: ['Pieza', 'Para qué sirve', 'Regla práctica', 'Fuente'],
        rows: [
          ['Métricas, logs y trazas', 'Tendencias, detalle y el recorrido de una petición', 'Unir todo con el trace_id', 'OpenTelemetry docs; W3C Trace Context'],
          ['OpenTelemetry + Collector', 'Instrumentar una vez y elegir backend después', 'Zero-code para empezar; código para lo del negocio', 'CNCF (graduado, 2026)'],
          ['Método RED / Método USE', 'Salud de cada servicio / de cada recurso', 'RED para alertar; USE para diagnosticar', 'Wilkie (Grafana Labs, 2018); Gregg (2012)'],
          ['SLI / SLO / SLA', 'Medir lo que siente el usuario y fijar metas', 'SLO interno más exigente que el SLA', 'Google SRE Book, cap. 4 (2016)'],
          ['Error Budget + Burn rate', 'Decidir entre velocidad y estabilidad', 'Alertar por síntomas: 2 % del presupuesto en 1 h', 'SRE Book, cap. 3; SRE Workbook, cap. 5 (2018)'],
          ['Cardinalidad acotada', 'Factura y series bajo control', 'Nada de user_id en etiquetas de métricas', 'Prometheus, buenas prácticas'],
        ],
      },
      hudPills: [{ label: 'Regla', value: 'Síntomas, no causas', tone: 'olive' }],
      nodes: [
        { id: 'api', label: 'Servicios', sublabel: 'Instrumentados', kind: 'api', x: 170, y: 220, tone: 'blue', status: 'normal' },
        { id: 'otel', label: 'OTel + SLO', sublabel: 'Diagnóstico en minutos', kind: 'otel', x: 525, y: 220, tone: 'olive', status: 'highlighted' },
      ],
      edges: [{ id: 'e1', from: 'api', to: 'otel', type: 'response', label: 'Telemetría acotada' }],
      sequence: [{ edgeId: 'e1', durationMs: 780, dwellMs: 360, burst: 'ok' }],
    },
  ],
  references: [
    {
      title: 'The Site Reliability Workbook, cap. 5: Alerting on SLOs',
      publisher: 'Google (O\'Reilly)',
      year: 2018,
      url: 'https://sre.google/workbook/alerting-on-slos/',
      confidence: 'alta',
      note: 'Burn rate con ventana de 30 días: 2 % en 1 h = 14.4 y 5 % en 6 h = 6.',
    },
    {
      title: 'Site Reliability Engineering, cap. 3: Embracing Risk',
      publisher: 'Google (O\'Reilly)',
      year: 2016,
      url: 'https://sre.google/sre-book/embracing-risk/',
      confidence: 'alta',
      note: 'Error budget y frenar lanzamientos cuando se agota.',
    },
    {
      title: 'Site Reliability Engineering, cap. 4: Service Level Objectives',
      publisher: 'Google (O\'Reilly)',
      year: 2016,
      url: 'https://sre.google/sre-book/service-level-objectives/',
      confidence: 'alta',
      note: 'Definiciones de SLI, SLO y SLA.',
    },
    {
      title: 'Specification Status Summary',
      publisher: 'OpenTelemetry',
      year: 2026,
      url: 'https://opentelemetry.io/docs/specs/status/',
      confidence: 'alta',
      note: 'OTLP estable para trazas, métricas y logs; perfiles en desarrollo.',
    },
    {
      title: 'Cloud Native Computing Foundation Announces OpenTelemetry\'s Graduation',
      publisher: 'CNCF',
      year: 2026,
      url: 'https://www.cncf.io/announcements/2026/05/21/cloud-native-computing-foundation-announces-opentelemetrys-graduation/',
      confidence: 'alta',
      note: 'Graduación en mayo de 2026 y origen en la fusión de OpenTracing y OpenCensus.',
    },
    {
      title: 'The RED Method: How to Instrument Your Services',
      publisher: 'Grafana Labs (T. Wilkie)',
      year: 2018,
      url: 'https://grafana.com/blog/the-red-method-how-to-instrument-your-services/',
      confidence: 'media',
      note: 'Método RED y por qué USE no encaja con servicios.',
    },
  ],
}

export default lesson
