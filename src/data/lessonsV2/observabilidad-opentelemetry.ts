import type { Lesson } from '../types'

/**
 * Módulo 05 · Fiabilidad — reescritura v2 de «Observabilidad: OpenTelemetry, RED/USE y Error Budgets».
 * Fuentes: ver `references` (visibles para el alumno).
 * Citadas en prosa sin entrada propia: SRE Book cap. 6 «Monitoring Distributed Systems» (2016), B. Gregg «The USE
 * Method» (2012) y Prometheus «Metric and label naming». Ventana del SLO: 30 días en toda la lección (igual que el Workbook).
 * Paso de incidentes: SRE Book cap. 14 (en references), cap. 15 «Postmortem Culture» y apéndice D (2016), y la guía
 * de respuesta a incidentes de PagerDuty (docs.pagerduty.com, roles y niveles de severidad). La palabra «postmortem»
 * sola reaparece después (multi-region-recuperacion-desastres, «postmortem de GitLab»): por eso el término es «Postmortem sin culpa».
 * No presupone microservicios (se enseñan en Arquitectura): la petición recorre balanceador → API → BD, más la pasarela
 * de pagos externa que el alumno ya conoce del Circuit Breaker (rate-limiting-retries).
 */
const lesson: Lesson = {
  id: 'observabilidad-opentelemetry',
  moduleId: '05-fiabilidad',
  levelId: 3,
  orderInModule: 13,
  template: 'v2',
  title: 'Observabilidad: OpenTelemetry, RED/USE y error budgets',
  summary:
    'Cuando alguien dice «está lento», necesitas saber dónde y por qué: métricas, logs y trazas unidos por trace_id, instrumentados con OpenTelemetry, medidos con RED y USE, y convertidos en SLOs y alertas por síntomas sin disparar la factura. Y cuando la alerta suena: roles claros, mitigar primero y un postmortem sin culpa.',
  durationMin: 15,
  difficulty: 'Intermedio',
  recommended4thSem: true,
  available: true,
  prerequisites: ['latencia-y-rendimiento', 'balanceo-de-carga', 'rate-limiting-retries'],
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
    'Incident commander',
    'Postmortem sin culpa',
  ],
  relatedChallengeIds: ['reto-load-shedding', 'reto-hot-shard', 'audit-alerta-burn-rate'],
  youWillLearn: [
    'Qué aporta cada señal (métricas, logs y trazas) y cómo el trace_id las une',
    'Qué es OpenTelemetry (estándar neutral, no una base de datos) y para qué sirve su Collector',
    'Cuándo usar RED (servicios, visto desde el usuario) y cuándo USE (recursos)',
    'Cómo se relacionan SLI, SLO, SLA y Error Budget, y por qué alertar por síntomas y no por CPU',
    'Cómo la cardinalidad y la retención disparan el costo de la telemetría',
    'Cómo se gestiona un incidente (roles, severidad, mitigar antes de diagnosticar) y qué lleva un postmortem sin culpa',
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
        'Tu tienda ya frena el exceso y se degrada sin caer, como viste en la lección de limitar el tráfico y reintentar. Pero esas defensas actúan en silencio. Ahora, ¿cómo te enteras de que algo va mal, y dónde?',
        'Viernes de ofertas. Una clienta escribe a soporte: «pagar mi pedido tarda muchísimo». Su petición pasó por el balanceador, una de las réplicas de la API, la pasarela de pagos externa y PostgreSQL. Abres el panel de cada pieza y todo se ve «en verde»: CPU normal, casi sin errores. Nadie puede decir en qué tramo se fueron los segundos.',
        'El problema no es la falta de datos, sino que están sueltos: cada pieza registra cosas a su manera y no hay forma de seguir una petición concreta de punta a punta. Observabilidad es poder responder preguntas nuevas («¿por qué solo los pagos con tarjeta de crédito?») sin desplegar código nuevo.',
        'El SRE Book de Google (cap. 6, 2016) resume el monitoreo en dos preguntas: qué está roto y por qué. Esta lección te da las piezas para responder ambas.',
      ],
      why: 'Con un solo servidor, un log y un perfilador bastaban. Pero desde la lección de balanceo de carga una petición cruza varias máquinas: balanceador, una de varias réplicas, la base de datos y servicios externos. El tiempo perdido queda «entre» piezas, donde ningún panel individual está mirando.',
      hudPills: [
        { label: 'Usuario', value: '«Pagar tarda 4 s»', tone: 'coral' },
        { label: 'Paneles', value: 'Todo en verde', tone: 'amber' },
      ],
      changedNodeIds: ['pay'],
      nodes: [
        { id: 'client', label: 'Usuario', sublabel: 'Espera 4 s', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Tienda', sublabel: 'Panel: OK', kind: 'api', x: 360, y: 130, tone: 'blue', status: 'normal' },
        { id: 'pay', label: 'Pasarela de pagos', sublabel: 'Externa', kind: 'service', x: 360, y: 315, tone: 'coral', status: 'hot', badge: '¿?' },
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
        'Una Traza distribuida sigue una petición a través de todas las piezas que toca. Se compone de tramos, cada uno llamado Span, que miden una operación (la llamada a la pasarela de pagos, el query SQL) con su inicio y su duración. Al verlos en cascada, el tramo lento salta a la vista.',
        'Lo que une las tres señales es el trace_id: un identificador único que viaja con la petición en la cabecera estándar traceparent (W3C Trace Context). Si cada log incluye ese trace_id, pasas del pico en la métrica a la traza lenta y de ahí a los logs exactos de esa petición.',
      ],
      why: 'Google publicó en 2010 Dapper, su sistema de trazas, porque sus servicios podían abarcar miles de máquinas y hacía falta entender en qué se iba el tiempo (Sigelman et al., 2010). Después, cada herramienta propagaba su propio identificador y una traza que cruzaba de un proveedor a otro no se podía unir; el W3C publicó Trace Context como recomendación en febrero de 2020 para dar al trace_id una cabecera común.',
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
        { id: 'api', label: 'API Tienda', sublabel: 'Span 1 · 40 ms', kind: 'api', x: 360, y: 130, tone: 'blue', status: 'normal' },
        { id: 'pay', label: 'Pasarela de pagos', sublabel: 'Span 2 · 3.8 s', kind: 'service', x: 360, y: 315, tone: 'coral', status: 'hot', badge: 'LENTO' },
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
        'El OTel Collector es un proceso intermedio, neutral respecto al proveedor, que recibe, procesa y exporta la telemetría: filtra datos sensibles, hace muestreo y la envía a uno o varios backends sin cambiar el código de tu API.',
        'Según su página de estado, el protocolo OTLP ya es estable para trazas, métricas y logs; los perfiles siguen en desarrollo. La CNCF lo declaró proyecto graduado en mayo de 2026.',
      ],
      why: 'Cada proveedor de monitoreo traía su propio agente y formato: cambiar de proveedor obligaba a reinstrumentar todo. Además había dos estándares rivales, OpenTracing y OpenCensus. OpenTelemetry nació en 2019 de su fusión para que instrumentes una sola vez y elijas el backend después (CNCF, 2026).',
      whenNotToUse: 'Para un script pequeño o una app en un solo servidor con pocos usuarios, montar un Collector y trazas distribuidas puede ser excesivo: logs estructurados y un par de métricas bastan al comienzo. Agrégalo cuando una petición cruce varias máquinas.',
      commonMistake: 'Creer que «instalar OpenTelemetry» ya te da paneles y alertas. OTel produce y mueve los datos; igual necesitas un backend que los guarde y alguien que decida qué medir y cuándo alertar.',
      hudPills: [
        { label: 'Estándar', value: 'OTel (neutral)', tone: 'olive' },
        { label: 'Protocolo', value: 'OTLP', tone: 'blue' },
      ],
      changedNodeIds: ['otel'],
      nodes: [
        { id: 'api', label: 'API Tienda', sublabel: 'SDK OTel', kind: 'api', x: 115, y: 145, tone: 'blue', status: 'normal' },
        { id: 'pay', label: 'Balanceador', sublabel: 'Expone métricas', kind: 'lb', x: 115, y: 315, tone: 'blue', status: 'normal' },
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
      why: 'La alerta más obvia, avisar si los errores superan el umbral del SLO durante 10 minutos, tiene poca precisión: con un SLO de 99.9 %, ese caso gasta solo el 0.02 % del presupuesto del mes, y podrías recibir hasta 144 alertas al día sin actuar y aun así cumplir el SLO (SRE Workbook, cap. 5, 2018). El Burn rate se introdujo para detectar rápido sin perder precisión.',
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
        { id: 'api', label: 'API y BD', sublabel: 'Etiquetas acotadas', kind: 'api', x: 150, y: 220, tone: 'blue', status: 'normal' },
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
      id: 'obs-incidentes',
      shortTitle: 'Incidentes',
      tag: 'TÉCNICA',
      title: 'Gestión de incidentes y postmortem',
      paragraphs: [
        'La alerta por síntomas sonó: ahora alguien tiene que responder. El SRE Book de Google (cap. 14, 2016) describe el caos típico: todos tocan el sistema a la vez y nadie coordina. La salida es separar roles. El Incident commander coordina, decide y delega, sin ponerse a arreglar; operaciones son las únicas personas que modifican el sistema; comunicación mantiene informados a clientes e interesados.',
        'Para decidir cuánta gente movilizar se usa una escala de severidad. En la guía de PagerDuty, SEV-1 y SEV-2 son incidentes mayores (muchos clientes afectados) y activan el proceso completo con incident commander; SEV-5 es un detalle cosmético que se resuelve con un ticket. Regla útil: si dudas entre dos niveles, elige el más alto y discútelo después, no durante el incidente.',
        'Primero mitigar, después diagnosticar. Google lo resume así: detener la hemorragia, restaurar el servicio y preservar la evidencia para buscar la causa más tarde. Mitigar es revertir el último despliegue, mover el tráfico a otra zona o soltar carga, aunque aún no sepas por qué falló. Mientras tanto, el incident commander mantiene un documento vivo con el estado del incidente.',
        'Al cerrar se escribe un Postmortem sin culpa (blameless): línea de tiempo, impacto, causas contribuyentes y acciones concretas, cada una con dueño. Sin culpa no significa sin responsables: asume que cada persona actuó con buena intención según la información que tenía, y busca qué hizo posible el error (una alerta que faltó, un comando sin confirmación) en lugar de a quién castigar.',
      ],
      why: 'Si el postmortem busca culpables, la gente esconde errores y la organización deja de aprender. El SRE Book (cap. 15, 2016) pide escribirlo ante caídas visibles para los usuarios, pérdida de datos, intervención manual de la guardia o fallas del monitoreo, y centrarlo en las causas contribuyentes sin acusar a personas ni equipos. Su ejemplo (apéndice D) incluye la línea de tiempo y una tabla de acciones con dueño.',
      whenNotToUse: 'No montes el proceso completo, con incident commander y canal de crisis, por un detalle cosmético o una alerta aislada que se resolvió sola: basta un ticket. Pero ante la duda, Google recomienda declarar el incidente temprano: cerrar uno que resultó menor cuesta menos que organizar la respuesta horas tarde.',
      commonMistake: 'Que la persona más experta sea a la vez incident commander y quien arregla: se encierra en la terminal, nadie coordina ni informa y dos personas aplican cambios contradictorios. La guía de PagerDuty lo dice sin rodeos: el incident commander delega todas las reparaciones; no es quien resuelve.',
      infoCard: {
        title: 'Roles en un incidente',
        rows: [
          { label: 'Incident commander', value: 'Coordina, decide y delega' },
          { label: 'Operaciones', value: 'Únicas que cambian el sistema' },
          { label: 'Comunicación', value: 'Informa a clientes e interesados' },
          { label: 'Después', value: 'Postmortem sin culpa + acciones con dueño', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'Severidad', value: 'SEV-1 · incidente mayor', tone: 'coral' },
        { label: 'Prioridad', value: 'Mitigar antes que diagnosticar', tone: 'olive' },
      ],
      changedNodeIds: ['ic'],
      nodes: [
        { id: 'alert', label: 'Alerta de burn rate', sublabel: 'SLO en riesgo', kind: 'otel', x: 130, y: 220, tone: 'coral', status: 'hot', badge: 'SEV-1' },
        { id: 'ic', label: 'Incident commander', sublabel: 'Coordina y delega', kind: 'service', x: 390, y: 220, tone: 'olive', status: 'highlighted', badge: 'IC' },
        { id: 'ops', label: 'Operaciones', sublabel: 'Revierte el despliegue', kind: 'api', x: 645, y: 130, tone: 'blue', status: 'normal' },
        { id: 'comms', label: 'Comunicación', sublabel: 'Página de estado', kind: 'client', x: 645, y: 315, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'alert', to: 'ic', type: 'event', label: 'Declara incidente' },
        { id: 'e2', from: 'ic', to: 'ops', type: 'request', label: 'Mitigar' },
        { id: 'e3', from: 'ic', to: 'comms', type: 'request', label: 'Informar', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 300, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, parallelWithPrev: true },
      ],
    },
    {
      id: 'obs-8',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'De «está lento» a una respuesta en minutos',
      paragraphs: [
        'Con las tres señales correlacionadas, un estándar neutral para emitirlas y metas claras, «está lento» deja de ser un misterio y pasa a ser un tramo concreto, con su causa y su costo bajo control. Y cuando algo se rompe de verdad, roles claros y un postmortem sin culpa convierten la caída en aprendizaje.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya ves qué pasa dentro de tu tienda y en qué tramo se pierde el tiempo. Lo que falta es el peor caso: un día no falla una pieza, sino todo el lugar donde viven (una región entera), o alguien borra por error la tabla de pedidos. Hay que decidir cuántos pedidos puedes perder y cuánto puedes tardar en volver a vender.',
      },
      recapTable: {
        headers: ['Pieza', 'Para qué sirve', 'Regla práctica', 'Fuente'],
        rows: [
          ['Métricas, logs y trazas', 'Tendencias, detalle y el recorrido de una petición', 'Unir todo con el trace_id', 'OpenTelemetry docs; W3C Trace Context'],
          ['OpenTelemetry + Collector', 'Instrumentar una vez y elegir backend después', 'Zero-code para empezar; código para lo del negocio', 'CNCF (graduado, 2026)'],
          ['Método RED / Método USE', 'Salud de cada servicio / de cada recurso', 'RED para alertar; USE para diagnosticar', 'Wilkie (Grafana Labs, 2018); Gregg (2012)'],
          ['SLI / SLO / SLA', 'Medir lo que siente el usuario y fijar metas', 'SLO interno más exigente que el SLA', 'Google SRE Book, cap. 4 (2016)'],
          ['Error Budget + Burn rate', 'Decidir entre velocidad y estabilidad', 'Alertar por síntomas: 2 % del presupuesto en 1 h', 'SRE Book, cap. 3; SRE Workbook, cap. 5 (2018)'],
          ['Cardinalidad acotada', 'Factura y series bajo control', 'Nada de user_id en etiquetas de métricas', 'Prometheus, buenas prácticas'],
          ['Incident commander + Postmortem sin culpa', 'Caos durante la caída y repetir el mismo error', 'Roles separados, mitigar primero, acciones con dueño', 'SRE Book, caps. 14 y 15 (2016); PagerDuty'],
        ],
      },
      hudPills: [{ label: 'Regla', value: 'Síntomas, no causas', tone: 'olive' }],
      nodes: [
        { id: 'api', label: 'Tu sistema', sublabel: 'Instrumentado', kind: 'api', x: 170, y: 220, tone: 'blue', status: 'normal' },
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
    {
      title: 'Site Reliability Engineering, cap. 14: Managing Incidents',
      publisher: 'Google (O\'Reilly)',
      year: 2016,
      url: 'https://sre.google/sre-book/incident-response/',
      confidence: 'alta',
      note: 'Roles (mando, operaciones, comunicación, planificación), documento vivo y «detener la hemorragia» antes de buscar la causa.',
    },
  ],
}

export default lesson
