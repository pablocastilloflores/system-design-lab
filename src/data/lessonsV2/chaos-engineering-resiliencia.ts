import type { Lesson } from '../types'

/**
 * Módulo 05 · Fiabilidad — lección NUEVA: chaos engineering y resiliencia.
 * Se ubica después de `multi-region-recuperacion-desastres` (orden 15) y cierra el módulo antes de 06-arquitectura.
 * Fuentes: ver `references` (visibles para el alumno).
 * Citadas en prosa sin entrada propia: Netflix Tech Blog «SPS: the Pulse of Netflix Streaming» (2015), Basiri et al.
 * IEEE Software (2016), Azure Chaos Studio (GA nov. 2023), páginas CNCF de Chaos Mesh y LitmusChaos, DDIA 2.ª ed. cap. 9.
 * Supuestos didácticos: la tienda, el 1% de tráfico del ejemplo y los umbrales del SLO (p95 < 100 ms, 0% errores) son
 * ilustrativos; la mini-misión usa el modelo determinista del simulador, no mediciones reales.
 */
const lesson: Lesson = {
  id: 'chaos-engineering-resiliencia',
  moduleId: '05-fiabilidad',
  levelId: 3,
  orderInModule: 25,
  template: 'v2',
  title: 'Chaos engineering: romper a propósito para confiar en tu resiliencia',
  summary:
    'Tus pruebas pasan y aun así producción cae cuando una dependencia se pone lenta o se apaga una zona. Cómo convertir la resiliencia en un experimento: hipótesis de estado estable medida con tu SLO, inyección de fallos reales con radio de impacto mínimo y condición de parada, game days, y cuándo NO hacer caos.',
  durationMin: 14,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: ['rate-limiting-retries', 'multi-region-recuperacion-desastres', 'observabilidad-opentelemetry'],
  introducesTerms: [
    'Chaos engineering',
    'Inyección de fallos',
    'Hipótesis de estado estable',
    'Radio de impacto',
    'Game day',
  ],
  relatedChallengeIds: ['reto-az-sesiones', 'reto-load-shedding', 'audit-liveness-bd'],
  youWillLearn: [
    'Por qué las pruebas automáticas habituales no descubren dependencias lentas, redes cortadas ni zonas caídas',
    'Los principios de chaos engineering: hipótesis de estado estable, eventos reales, producción, automatización y radio de impacto mínimo',
    'Qué fallos inyectar (latencia, errores, instancias, red, zona) y con qué herramientas reales hacerlo',
    'Cómo limitar el radio de impacto y atar el experimento a una condición de parada basada en alarmas',
    'Cómo organizar un game day y cuándo NO hacer caos (sin observabilidad, sin vuelta atrás o sin redundancia)',
  ],
  defaultSim: {
    scenarioKind: 'general',
    qps: 900,
    replicas: 3,
    cacheEnabled: true,
    cacheTtlSec: 120,
    nodeFailure: true,
    protocol: 'REST',
    multiAz: false,
  },
  mission: {
    title: 'Mini-misión: El experimento de caída de zona refutó tu hipótesis',
    goalText:
      'Hipótesis: «aunque caiga una zona, los pagos siguen sanos». El experimento está activo con 900 QPS y la hipótesis falló. Sin detener el experimento ni bajar el tráfico, logra 0% de errores, 0% de datos en riesgo y p95 < 100 ms.',
    hint: 'Apagar el experimento no arregla nada: solo esconde la debilidad. Más réplicas en la misma zona tampoco. El sistema necesita copias repartidas fuera de la zona caída (Multi-AZ).',
    initialSim: {
      scenarioKind: 'general',
      qps: 900,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 120,
      nodeFailure: true,
      protocol: 'REST',
      multiAz: false,
    },
    levers: ['multiAz'],
    solutionHintPatch: { multiAz: true },
    evaluate: (p, res) => ({
      passed:
        p.nodeFailure &&
        p.qps >= 900 &&
        Boolean(p.multiAz) &&
        res.errorRatePct === 0 &&
        res.consistencyRiskPct === 0 &&
        res.p95LatencyMs < 100,
      progressText: `Experimento: ${p.nodeFailure ? 'activo' : 'detenido (debe seguir activo)'} · Multi-AZ: ${p.multiAz ? 'ON' : 'OFF'} · Errores: ${res.errorRatePct}% · Datos en riesgo: ${res.consistencyRiskPct}% · p95: ${res.p95LatencyMs} ms`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'chaos-1',
      shortTitle: 'Todo verde',
      tag: 'PROBLEMA',
      title: 'Las pruebas pasan, pero producción cae',
      paragraphs: [
        'Tu tienda tiene pruebas automáticas que pasan en verde. En ellas, la pasarela de pagos es un objeto falso que responde al instante, la red nunca pierde paquetes y todo corre en una sola máquina. Un viernes, la pasarela real no falla: se pone lenta y tarda 30 s en cada respuesta. En minutos tu API se queda sin hilos y cae.',
        'Esas pruebas verifican tu lógica, no el comportamiento del sistema completo bajo fallos reales: una dependencia lenta, una red que corta solo entre dos servicios, una zona entera sin energía. Son fallas parciales y difíciles de reproducir, justo el tipo que Kleppmann y Riccomini describen en DDIA 2.ª ed. (2026), cap. 9.',
        'En las lecciones anteriores agregaste defensas: timeouts, reintentos con Backoff y jitter, Circuit Breaker, Load Shedding, Multi-AZ y un plan de recuperación con su RTO. La pregunta incómoda es: ¿alguna vez las viste funcionar? Un breaker que nunca se abrió y un failover que nunca ocurrió son, por ahora, solo promesas.',
      ],
      why: 'Kleppmann y Riccomini (DDIA 2.ª ed., 2026, cap. 9) explican que en un sistema distribuido las fallas son parciales y no deterministas: la misma llamada a veces funciona y a veces no, y puede que ni sepas si llegó. Una prueba en una sola máquina con dependencias falsas no reproduce eso; hacía falta probar el sistema completo con fallos reales.',
      commonMistake:
        'Confiar en la configuración en vez de en la evidencia: «el breaker está puesto, el timeout está en 2 s, tenemos dos zonas». Un timeout mal propagado, una réplica que comparte la misma base de datos o un failover que requiere un paso manual olvidado solo aparecen cuando el fallo ocurre de verdad.',
      hudPills: [
        { label: 'Pruebas', value: 'Todo verde ✓', tone: 'olive' },
        { label: 'Producción', value: 'Pasarela lenta → caída', tone: 'coral' },
      ],
      diagramNote: 'Las pruebas usan una pasarela falsa que responde al instante; la real tarda 30 s y nadie probó ese camino',
      changedNodeIds: ['ext'],
      nodes: [
        {
          id: 'tests',
          label: 'Pruebas automáticas',
          sublabel: 'Pasarela falsa',
          kind: 'client',
          x: 115,
          y: 220,
          tone: 'olive',
          status: 'normal',
          inspector: {
            role: 'Verifican la lógica con dependencias simuladas que siempre responden bien y rápido.',
            analogy: 'Ensayar una obra de teatro con el escenario vacío: el guion sale perfecto, pero nadie probó qué pasa si se va la luz.',
          },
        },
        { id: 'api', label: 'API Pagos', sublabel: 'Hilos agotados', kind: 'api', x: 385, y: 220, tone: 'coral', status: 'hot', badge: 'SATURADA' },
        {
          id: 'ext',
          label: 'Pasarela real',
          sublabel: 'Tarda 30 s',
          kind: 'service',
          x: 650,
          y: 220,
          tone: 'coral',
          status: 'down',
          inspector: {
            role: 'La dependencia externa que en producción no falla rápido: se pone lenta.',
            samplePayload: 'POST /cobros → 30 000 ms sin respuesta',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'tests', to: 'api', type: 'request', label: 'Todo verde' },
        { id: 'e2', from: 'api', to: 'ext', type: 'error', label: 'Lentitud nunca probada', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e2', durationMs: 800, dwellMs: 320, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'chaos-2',
      shortTitle: 'Qué es',
      tag: 'SOLUCIÓN',
      title: 'Chaos engineering: un experimento, no un sabotaje',
      paragraphs: [
        'Chaos engineering (ingeniería del caos) es, según principlesofchaos.org, la disciplina de experimentar sobre un sistema para ganar confianza en que soporta condiciones turbulentas en producción. La palabra clave es experimentar: hay una pregunta, una medición y una conclusión.',
        'La herramienta es la inyección de fallos: provocas a propósito un fallo concreto, como sumar 2 s de latencia a la pasarela o apagar una instancia, y observas si tus defensas reaccionan como esperabas. Si algo se rompe, lo descubres en un horario elegido, con el equipo atento, y no a las 3 a. m. de un viernes de ofertas.',
        'Netflix lo hizo famoso en 2011 con Chaos Monkey, una herramienta que apagaba al azar instancias de producción. La corrían en horario laboral y con ingenieros atentos, para que los equipos diseñaran servicios capaces de perder una máquina sin que el cliente lo notara. La liberó como código abierto en 2012.',
      ],
      why: 'Al migrar a la nube, Netflix asumió que cualquier instancia podía desaparecer en cualquier momento. En vez de esperar a que eso pasara de noche, decidió provocarlo de día: si el fallo es inevitable, mejor ensayarlo cuando todos están despiertos (Izrailevsky y Tseitlin, Netflix Tech Blog, 2011).',
      callout: {
        kind: 'idea',
        title: 'Vacuna, no sabotaje',
        text: 'Una vacuna expone al cuerpo a una dosis pequeña y controlada para que esté listo ante la real. El caos hace lo mismo: una dosis acotada de fallo para que el sistema y el equipo estén listos ante el incidente de verdad.',
      },
      hudPills: [
        { label: 'Origen', value: 'Chaos Monkey (Netflix, 2011)', tone: 'amber' },
        { label: 'Método', value: 'Experimento controlado', tone: 'olive' },
      ],
      diagramNote: 'Chaos Monkey apaga una instancia al azar; el balanceador debe llevar el tráfico a la que sigue sana',
      changedNodeIds: ['i1'],
      nodes: [
        { id: 'users', label: 'Usuarios', sublabel: 'No deberían notarlo', kind: 'client', x: 115, y: 220, tone: 'blue', status: 'normal' },
        { id: 'lb', label: 'Balanceador', sublabel: 'Health Check', kind: 'lb', x: 390, y: 220, tone: 'olive', status: 'normal' },
        {
          id: 'i1',
          label: 'Instancia A',
          sublabel: 'Apagada al azar',
          kind: 'api',
          x: 645,
          y: 120,
          tone: 'coral',
          status: 'down',
          badge: 'CHAOS MONKEY',
          inspector: {
            role: 'Una instancia de producción que el experimento apaga a propósito, en horario laboral.',
            analogy: 'El simulacro de incendio que apaga un ascensor para ver si la gente encuentra la escalera.',
          },
        },
        { id: 'i2', label: 'Instancia B', sublabel: 'Absorbe el tráfico', kind: 'api', x: 645, y: 320, tone: 'olive', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'users', to: 'lb', type: 'request', label: 'Compras' },
        { id: 'e2', from: 'lb', to: 'i1', type: 'error', label: 'Sin respuesta', dashed: true },
        { id: 'e3', from: 'lb', to: 'i2', type: 'request', label: 'Failover' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 280, burst: 'fail' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'chaos-3',
      shortTitle: 'Hipótesis',
      tag: 'TÉCNICA',
      title: 'Hipótesis de estado estable: medir lo que siente el usuario',
      paragraphs: [
        'Todo experimento empieza definiendo el estado estable: una salida medible que indica que el sistema funciona normal. Netflix usa los inicios de reproducción por segundo (Netflix Tech Blog, 2015). En tu tienda, el SLI que ya definiste: porcentaje de pagos exitosos en menos de 300 ms.',
        'La hipótesis de estado estable es la predicción: «si la pasarela suma 2 s de latencia, el SLI de pagos sigue dentro del SLO, porque el timeout corta a los 250 ms y el Circuit Breaker responde con el plan B». Es concreta, se puede medir y, sobre todo, se puede refutar.',
        'principlesofchaos.org propone cuatro pasos: definir el estado estable, suponer que se mantendrá en un grupo de control y en uno experimental, introducir eventos del mundo real (servidores que se caen, conexiones cortadas) e intentar refutar la hipótesis buscando diferencias entre ambos grupos.',
        'Si no aparece diferencia, ganas confianza. Si aparece, encontraste una debilidad antes que tus clientes: ese es el resultado valioso. Arreglas, repites el experimento y, cuando pasa, lo automatizas para que corra de forma continua, otro de los principios.',
      ],
      why: 'Netflix eligió los inicios de reproducción por segundo porque siguen un patrón predecible y cambian bruscamente cuando falla la interfaz, un dispositivo o un servidor: una desviación avisa a toda la empresa de que hay un problema (Netflix Tech Blog, 2015). Sin una medida así no puedes decir si un experimento salió bien o mal.',
      commonMistake:
        'Formular la hipótesis sobre atributos internos («la CPU no pasará del 80 %») en vez de sobre la salida que nota el usuario. Los principios lo dicen explícito: céntrate en la salida medible del sistema, no en sus atributos internos. Una CPU al 95 % con pagos sanos no refuta nada.',
      infoCard: {
        title: 'Hipótesis de ejemplo (didáctica)',
        rows: [
          { label: 'Estado estable', value: 'SLI de pagos dentro del SLO', highlight: 'good' },
          { label: 'Evento inyectado', value: '+2 s de latencia en la pasarela', highlight: 'warn' },
          { label: 'Se espera', value: 'Timeout + breaker abierto + plan B', highlight: 'good' },
          { label: 'Refutada si', value: 'El SLI del grupo experimental cae', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Estado estable', value: 'SLI de pagos', tone: 'olive' },
        { label: 'Experimento', value: 'Control vs. experimental', tone: 'blue' },
      ],
      diagramNote: 'Mismo tráfico en ambos grupos; solo el experimental recibe el fallo. El panel compara su SLI',
      changedNodeIds: ['slo'],
      nodes: [
        { id: 'ctrl', label: 'Grupo de control', sublabel: 'Sin fallo', kind: 'client', x: 120, y: 125, tone: 'olive', status: 'normal' },
        { id: 'exp', label: 'Grupo experimental', sublabel: 'Pasarela +2 s', kind: 'client', x: 120, y: 315, tone: 'amber', status: 'hot' },
        { id: 'api', label: 'API Pagos', sublabel: 'Timeout + breaker', kind: 'api', x: 385, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'slo',
          label: 'Panel SLO',
          sublabel: 'Compara SLI',
          kind: 'otel',
          x: 640,
          y: 220,
          tone: 'lavender',
          status: 'highlighted',
          badge: 'Δ SLI',
          inspector: {
            role: 'Mide el SLI de cada grupo por separado y muestra si el experimental se aleja del control.',
            samplePayload: 'control: 99.95% OK · experimental: 99.93% OK → hipótesis sostenida',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'ctrl', to: 'api', type: 'request', label: 'Tráfico normal' },
        { id: 'e2', from: 'exp', to: 'api', type: 'error', label: 'Con fallo' },
        { id: 'e3', from: 'api', to: 'slo', type: 'event', label: 'SLI por grupo' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160, burst: 'fail', parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'chaos-4',
      shortTitle: 'Qué fallos',
      tag: 'TÉCNICA',
      title: 'Qué fallos inyectar y con qué herramientas',
      paragraphs: [
        'Varía eventos del mundo real y priorízalos por impacto o por frecuencia, dicen los principios. Los cinco clásicos: latencia (una dependencia lenta), errores (respuestas 503), matar instancias o procesos, partición de red (dos servicios dejan de verse) y caída de una zona de disponibilidad completa.',
        'El propio Netflix los fue cubriendo en 2011: Latency Monkey agregaba demoras artificiales entre cliente y servidor, y Chaos Gorilla simulaba la caída de una zona de disponibilidad entera de Amazon. Hoy no hace falta construir tu propio «mono»: los proveedores y la comunidad ofrecen herramientas listas.',
        'En AWS, Fault Injection Service (FIS) se lanzó en 2021 y tiene ese nombre desde noviembre de 2023; ese mismo mes sumó escenarios como «AZ Availability: Power Interruption», que simula la pérdida de energía de una zona. En Azure, Chaos Studio alcanzó disponibilidad general en noviembre de 2023.',
        'Para Kubernetes, la CNCF aloja Chaos Mesh y LitmusChaos, ambos en nivel Incubating desde 2022. Chaos Mesh, por ejemplo, ofrece fallos de red (latencia, pérdida de paquetes, partición), de DNS, de HTTP, de disco, de reloj y de estrés de CPU o memoria, y permite encadenarlos en flujos de trabajo.',
      ],
      why: 'Apagar instancias prueba solo una clase de fallo. Una dependencia lenta es más traicionera que una caída, porque retiene hilos en vez de fallar rápido; por eso Netflix creó en 2011 Latency Monkey, para probar la tolerancia a fallos de un servicio simulando que sus dependencias fallan (Izrailevsky y Tseitlin, Netflix Tech Blog, 2011).',
      whenNotToUse:
        'No empieces por el fallo más espectacular (la caída de una zona) si nunca probaste lo básico: matar una instancia o sumar latencia a una dependencia. Y no compres una plataforma de caos antes de tener una hipótesis: la herramienta solo inyecta fallos, no decide qué vale la pena probar.',
      infoCard: {
        title: 'Fallos típicos y qué validan',
        rows: [
          { label: 'Latencia en dependencia', value: 'Timeouts y Circuit Breaker', highlight: 'warn' },
          { label: 'Errores 503', value: 'Reintentos con backoff, sin tormenta', highlight: 'warn' },
          { label: 'Matar instancias', value: 'Health Check y balanceo', highlight: 'good' },
          { label: 'Caída de zona', value: 'Multi-AZ y failover', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'AWS', value: 'Fault Injection Service', tone: 'amber' },
        { label: 'Kubernetes', value: 'Chaos Mesh · LitmusChaos', tone: 'blue' },
      ],
      diagramNote: 'Un mismo inyector puede sumar latencia a la API o apagar la energía de una zona entera',
      changedNodeIds: ['tool'],
      nodes: [
        {
          id: 'tool',
          label: 'Inyector de fallos',
          sublabel: 'FIS · Chaos Studio · Chaos Mesh',
          kind: 'service',
          x: 130,
          y: 220,
          tone: 'amber',
          status: 'highlighted',
          inspector: {
            role: 'Aplica el fallo elegido sobre objetivos acotados (unas instancias, una zona, una ruta de red) durante un tiempo fijo.',
            samplePayload: 'acción: sumar latencia 2000 ms · objetivo: 2 instancias · duración: 10 min',
          },
        },
        { id: 'api', label: 'API Pedidos', sublabel: 'Latencia inyectada', kind: 'api', x: 400, y: 110, tone: 'amber', status: 'hot', badge: '+2 s' },
        { id: 'az', label: 'Zona B', sublabel: 'Sin energía (simulada)', kind: 'service', x: 400, y: 330, tone: 'coral', status: 'down', badge: 'AZ CAÍDA' },
        { id: 'db', label: 'PostgreSQL', sublabel: 'Réplica en zona A', kind: 'db', x: 660, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'tool', to: 'api', type: 'error', label: 'Latencia' },
        { id: 'e2', from: 'tool', to: 'az', type: 'error', label: 'Corte de zona' },
        { id: 'e3', from: 'api', to: 'db', type: 'request', label: 'Consulta' },
        { id: 'e4', from: 'az', to: 'db', type: 'error', label: 'Partición', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160, burst: 'fail' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160, burst: 'fail' },
        { edgeId: 'e4', durationMs: 650, dwellMs: 300, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'chaos-5',
      shortTitle: 'Radio y parada',
      tag: 'TÉCNICA',
      title: 'Radio de impacto mínimo y un botón de parada atado a alarmas',
      paragraphs: [
        'Los principios piden experimentar en producción, porque solo el tráfico real recorre todos los caminos. Pero también piden minimizar el radio de impacto: la parte de usuarios o del sistema que puede sufrir si la hipótesis falla. Quien diseña el experimento es responsable de contener ese daño.',
        'En la práctica se crece por etapas: primero en un entorno de pruebas, luego con una fracción pequeña del tráfico real y solo después a mayor escala. La plataforma de Netflix (Basiri et al., 2019) asigna, por ejemplo, 1% de usuarios al grupo experimental y 1% al de control, y no deja que los experimentos simultáneos afecten más del 5% del tráfico de una región.',
        'Además, todo experimento necesita una condición de parada: una regla que lo detiene sola si el daño supera un umbral. En AWS FIS se define como una alarma de CloudWatch; si se dispara, FIS detiene el experimento y este no se puede reanudar. Ata esa alarma al SLO, por ejemplo al Burn rate del Error Budget que ya aprendiste a calcular.',
      ],
      why: 'Un experimento en producción gasta Error Budget a propósito. Por eso las plataformas maduras automatizan el freno: la plataforma de Netflix detiene el experimento antes de tiempo si detecta un impacto excesivo en los clientes, sin esperar a que una persona lo note (Basiri et al., 2019).',
      commonMistake:
        'Confundir «detener el experimento» con «deshacer el daño». Al detenerse, el inyector deja de inyectar, pero una instancia terminada sigue terminada y una cola atrasada sigue atrasada. Planifica también la vuelta atrás: cómo recuperas capacidad y quién lo hace.',
      callout: {
        kind: 'warning',
        title: 'Sin condición de parada, no hay experimento',
        text: 'Si la única forma de frenar es que alguien vea el panel y apague a mano, tu radio de impacto real es «hasta que alguien se dé cuenta».',
      },
      hudPills: [
        { label: 'Radio de impacto', value: '1% experimental', tone: 'olive' },
        { label: 'Parada', value: 'Alarma de burn rate', tone: 'coral' },
      ],
      diagramNote: 'El fallo solo toca al grupo experimental; si la alarma del SLO salta, el experimento se detiene solo',
      changedNodeIds: ['alarm'],
      nodes: [
        {
          id: 'alarm',
          label: 'Alarma SLO',
          sublabel: 'Burn rate alto',
          kind: 'otel',
          x: 115,
          y: 220,
          tone: 'coral',
          status: 'highlighted',
          badge: 'STOP',
          inspector: {
            role: 'Vigila el SLI durante el experimento y lo detiene sola si el daño supera el umbral acordado.',
            samplePayload: 'stopConditions: [{ source: "aws:cloudwatch:alarm", value: "arn:…:alarm:pagos-burn-rate" }]',
          },
        },
        { id: 'tool', label: 'Experimento', sublabel: 'Inyecta y escucha', kind: 'service', x: 385, y: 220, tone: 'amber', status: 'normal' },
        { id: 'exp', label: 'Grupo experimental', sublabel: '1% del tráfico', kind: 'api', x: 645, y: 120, tone: 'amber', status: 'hot', badge: '1%' },
        { id: 'rest', label: 'Resto del tráfico', sublabel: 'Sin tocar', kind: 'api', x: 645, y: 320, tone: 'olive', status: 'dimmed' },
      ],
      edges: [
        { id: 'e1', from: 'tool', to: 'exp', type: 'error', label: 'Inyecta fallo' },
        { id: 'e2', from: 'exp', to: 'alarm', type: 'event', label: 'SLI cae', dashed: true },
        { id: 'e3', from: 'alarm', to: 'tool', type: 'error', label: 'Detener' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160, burst: 'fail' },
        { edgeId: 'e2', durationMs: 750, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'chaos-6',
      shortTitle: 'Game day',
      tag: 'TÉCNICA',
      title: 'Game days: ensayar también a las personas',
      paragraphs: [
        'Un experimento automático prueba la tecnología. Un game day prueba además a las personas y los procesos: el equipo agenda un día, simula un incidente real (cae la zona B, la pasarela deja de responder) y responde como si fuera de verdad, siguiendo sus runbooks y sus canales de aviso.',
        'AWS Well-Architected (REL12-BP05) recomienda hacerlos con regularidad, en entornos parecidos a producción, con los mismos equipos que atenderían el incidente real, avisando antes a todos los involucrados e incluyendo a quienes toman decisiones de negocio. Al final se hace una revisión de lo aprendido.',
        'Es el lugar natural para medir tu RTO real: cuánto tardó de verdad el equipo en detectar, decidir y completar el failover. El simulacro de restauración de la lección de DR es un caso particular de game day. La práctica nació en Amazon a principios de los 2000 con un programa llamado GameDay, que provocaba a propósito fallas grandes en sistemas críticos (ACM Queue, 2012).',
      ],
      why: 'Un procedimiento que nadie ejecutó puede tener pasos obsoletos o permisos que ya no existen, y eso solo se descubre al usarlo. Por eso AWS Well-Architected (REL12-BP05) lista como antipatrón documentar procedimientos que nunca se ejercitan, y Amazon ya ensayaba sus incidentes con GameDay a principios de los 2000 (Robbins et al., ACM Queue, 2012).',
      commonMistake:
        'Usar el game day para buscar culpables. AWS lo lista como antipatrón, junto con documentar procedimientos que nunca se ejercitan. Si alguien teme quedar mal, esconderá justo los problemas que el ejercicio debía revelar. Se revisa el sistema y el proceso, no a la persona.',
      infoCard: {
        title: 'Guion mínimo de un game day',
        rows: [
          { label: 'Antes', value: 'Hipótesis, alcance, aviso a todos' },
          { label: 'Durante', value: 'Runbook, cronómetro, bitácora', highlight: 'warn' },
          { label: 'Mide', value: 'Tiempo de detección y RTO real', highlight: 'good' },
          { label: 'Después', value: 'Revisión sin culpables + tareas', highlight: 'good' },
        ],
      },
      hudPills: [
        { label: 'Prueba', value: 'Personas + runbooks', tone: 'blue' },
        { label: 'Resultado', value: 'RTO medido, no supuesto', tone: 'olive' },
      ],
      diagramNote: 'La guardia sigue el runbook, ejecuta el failover y el cronómetro registra el RTO real',
      changedNodeIds: ['team'],
      nodes: [
        {
          id: 'team',
          label: 'Equipo de guardia',
          sublabel: 'Responde en vivo',
          kind: 'client',
          x: 115,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Las mismas personas que atenderían el incidente real, con sus herramientas y canales de siempre.',
            analogy: 'El simulacro de evacuación del edificio: no basta con que exista la salida de emergencia, hay que ver si la gente la encuentra.',
          },
        },
        { id: 'runbook', label: 'Runbook', sublabel: 'Pasos de failover', kind: 'service', x: 385, y: 220, tone: 'amber', status: 'normal' },
        { id: 'prod', label: 'Zona A', sublabel: 'Recibe el tráfico', kind: 'api', x: 645, y: 120, tone: 'olive', status: 'normal' },
        { id: 'clock', label: 'Cronómetro', sublabel: 'RTO real', kind: 'otel', x: 645, y: 320, tone: 'lavender', status: 'highlighted', badge: '14 min' },
      ],
      edges: [
        { id: 'e1', from: 'team', to: 'runbook', type: 'request', label: 'Sigue pasos' },
        { id: 'e2', from: 'runbook', to: 'prod', type: 'request', label: 'Failover' },
        { id: 'e3', from: 'runbook', to: 'clock', type: 'event', label: 'Registra tiempos' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300 },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'chaos-7',
      shortTitle: 'Límites',
      tag: 'CLAVE',
      title: 'Cada defensa, su experimento… y cuándo NO hacer caos',
      paragraphs: [
        'Cada defensa del módulo tiene su experimento natural. Latencia en la pasarela: ¿el timeout corta y el Circuit Breaker se abre? Errores 503: ¿los reintentos esperan con backoff o desatan una tormenta de reintentos? Caída de zona: ¿Multi-AZ absorbe el tráfico sin perder datos? Game day de región: ¿se cumple el RTO prometido?',
        'El caos tiene requisitos previos. Sin observabilidad no hay experimento: si no puedes medir el SLI por grupo, solo estás rompiendo cosas. Sin forma rápida de revertir, cualquier sorpresa se vuelve incidente. Y sin redundancia ya sabes la respuesta: si hay una sola réplica, matarla tumba el servicio; primero agrega la copia.',
      ],
      why: 'Los principios advierten que experimentar en producción puede causar daño innecesario a los clientes, y que quien experimenta debe minimizar y contener ese impacto (principlesofchaos.org, 2019). Netflix tampoco empezó a ciegas: corría Chaos Monkey en horario laboral y con ingenieros atentos, listos para responder (Netflix Tech Blog, 2011).',
      whenNotToUse:
        'No inyectes fallos en producción si no tienes observabilidad del SLI, condición de parada y vuelta atrás probada, ni en un sistema sin redundancia. En sistemas regulados o críticos (pagos, salud) empieza fuera de producción y con aprobación explícita: el radio de impacto aceptable lo decide también el negocio, no solo ingeniería.',
      commonMistake:
        'Romper producción sin hipótesis ni botón de parada: «apaguemos esto a ver qué pasa». Sin una predicción escrita no sabes si el resultado es bueno o malo, y sin condición de parada el experimento se convierte en el incidente. Primero hipótesis, radio mínimo y freno automático; después, el fallo.',
      infoCard: {
        title: 'Antes de inyectar el primer fallo',
        rows: [
          { label: 'SLI medido por grupo', value: 'Obligatorio', highlight: 'good' },
          { label: 'Condición de parada', value: 'Alarma atada al SLO', highlight: 'good' },
          { label: 'Redundancia', value: 'Al menos 2 copias', highlight: 'warn' },
          { label: 'Sistema regulado', value: 'Fuera de producción primero', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Breaker', value: 'Validado con latencia', tone: 'olive' },
        { label: 'Sin observabilidad', value: 'No hay caos', tone: 'coral' },
      ],
      diagramNote: 'El experimento suma latencia: el breaker se abre y la API responde con el plan B en vez de colgarse',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'tool', label: 'Experimento', sublabel: '+2 s a la pasarela', kind: 'service', x: 110, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Pagos', sublabel: 'Breaker abierto', kind: 'api', x: 330, y: 220, tone: 'olive', status: 'highlighted', badge: 'OPEN' },
        { id: 'ext', label: 'Pasarela', sublabel: 'Lenta (inyectado)', kind: 'service', x: 575, y: 130, tone: 'coral', status: 'hot' },
        {
          id: 'fallback',
          label: 'Plan B',
          sublabel: '«Pago en revisión»',
          kind: 'cache',
          x: 575,
          y: 315,
          tone: 'olive',
          status: 'normal',
          inspector: {
            role: 'La respuesta degradada que el breaker devuelve mientras la pasarela está lenta.',
            samplePayload: '202 Accepted · estado: en_revision',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'tool', to: 'api', type: 'error', label: 'Inyecta latencia' },
        { id: 'e2', from: 'api', to: 'ext', type: 'error', label: 'Corta', dashed: true },
        { id: 'e3', from: 'api', to: 'fallback', type: 'response', label: 'Plan B' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160, burst: 'fail' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
      simPreset: { scenarioKind: 'general', nodeFailure: true, multiAz: true, replicas: 3, cacheEnabled: true },
    },
    // ---------------------------------------------------------------------
    {
      id: 'chaos-8',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: hipótesis, fallo acotado, freno automático y vuelta a empezar',
      paragraphs: [
        'La resiliencia no se declara, se demuestra. Escribe una hipótesis sobre el SLI, inyecta un fallo real con el radio de impacto más pequeño posible, deja que una alarma frene el experimento, arregla lo que aparezca y repite. Cuando el experimento pase, automatízalo; cuando el equipo dude, organiza un game day.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto cierras Fiabilidad: tu tienda resiste picos, dependencias lentas y regiones caídas, y lo has demostrado. Pero hasta ahora te defendiste de fallos, que no tienen intención. En Seguridad te defiendes de alguien que quiere entrar: el primer problema es qué se lleva un atacante el día que copia la tabla de clientes de tu tienda, con sus contraseñas.',
      },
      recapTable: {
        headers: ['Pieza', 'Qué aporta', 'Regla práctica', 'Fuente'],
        rows: [
          ['Chaos engineering', 'Confianza basada en evidencia, no en configuración', 'Experimentar, no sabotear', 'principlesofchaos.org (rev. 2019); Basiri et al., IEEE Software (2016)'],
          ['Hipótesis de estado estable', 'Un criterio medible de éxito o fracaso', 'Sobre la salida que nota el usuario (SLI), no sobre la CPU', 'principlesofchaos.org (rev. 2019); Netflix, «SPS» (2015)'],
          ['Inyección de fallos', 'Latencia, errores, instancias, red y zonas', 'Priorizar por impacto o frecuencia; empezar por lo básico', 'Netflix, «The Netflix Simian Army» (2011)'],
          ['Herramientas', 'Inyectar sin construir tu propio «mono»', 'AWS FIS, Azure Chaos Studio, Chaos Mesh, LitmusChaos', 'AWS FIS (2021; nombre actual 2023); Azure (2023); CNCF (2022)'],
          ['Radio de impacto', 'Contener el daño si la hipótesis falla', 'Pruebas → fracción pequeña → más tráfico', 'Basiri et al., ChAP (2019): 1% + 1%, máx. 5% por región'],
          ['Condición de parada', 'Freno automático', 'Alarma atada al SLO o al burn rate', 'Guía de AWS FIS, «Stop conditions»'],
          ['Game day', 'Prueba personas, runbooks y el RTO real', 'Regular, avisado y sin culpables', 'AWS Well-Architected REL12-BP05; ACM Queue (2012)'],
        ],
      },
      hudPills: [{ label: 'Ciclo', value: 'Hipótesis → fallo → medir → arreglar', tone: 'olive' }],
      nodes: [
        { id: 'hyp', label: 'Hipótesis', sublabel: 'Sobre el SLI', kind: 'otel', x: 110, y: 220, tone: 'blue', status: 'normal' },
        { id: 'exp', label: 'Fallo acotado', sublabel: 'Radio mínimo', kind: 'service', x: 330, y: 220, tone: 'amber', status: 'highlighted' },
        { id: 'stop', label: 'Parada automática', sublabel: 'Alarma del SLO', kind: 'lb', x: 540, y: 120, tone: 'coral', status: 'normal' },
        { id: 'fix', label: 'Arreglar y repetir', sublabel: 'Luego automatizar', kind: 'api', x: 660, y: 310, tone: 'olive', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'hyp', to: 'exp', type: 'request', label: 'Diseña' },
        { id: 'e2', from: 'exp', to: 'stop', type: 'event', label: 'Vigila' },
        { id: 'e3', from: 'exp', to: 'fix', type: 'event', label: 'Aprende' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
  ],
  references: [
    {
      title: 'Principles of Chaos Engineering',
      publisher: 'principlesofchaos.org',
      year: 2019,
      url: 'https://principlesofchaos.org/',
      confidence: 'media',
      note: 'Definición, hipótesis de estado estable, producción, automatización y radio de impacto mínimo.',
    },
    {
      title: 'The Netflix Simian Army',
      publisher: 'Netflix Tech Blog (Y. Izrailevsky y A. Tseitlin)',
      year: 2011,
      url: 'https://techblog.netflix.com/2011/07/netflix-simian-army.html',
      confidence: 'media',
      note: 'Chaos Monkey, Latency Monkey y Chaos Gorilla.',
    },
    {
      title: 'Automating chaos experiments in production',
      publisher: 'arXiv (A. Basiri et al., Netflix)',
      year: 2019,
      url: 'https://arxiv.org/abs/1905.04648',
      confidence: 'alta',
      note: 'Grupos de control y experimental (1 % + 1 %), tope del 5 % y parada automática.',
    },
    {
      title: 'Stop conditions for AWS FIS',
      publisher: 'Amazon Web Services',
      year: 2026,
      url: 'https://docs.aws.amazon.com/fis/latest/userguide/stop-conditions.html',
      confidence: 'alta',
      note: 'Una alarma de CloudWatch detiene el experimento y no se puede reanudar.',
    },
    {
      title: 'REL12-BP05 Conduct game days regularly',
      publisher: 'AWS Well-Architected Framework',
      year: 2026,
      url: 'https://docs.aws.amazon.com/wellarchitected/latest/reliability-pillar/rel_testing_resiliency_game_days_resiliency.html',
      confidence: 'alta',
      note: 'Cómo organizar game days y sus antipatrones.',
    },
    {
      title: 'Resilience Engineering: Learning to Embrace Failure',
      publisher: 'ACM Queue (J. Robbins, K. Krishnan, J. Allspaw y T. Limoncelli)',
      year: 2012,
      url: 'https://queue.acm.org/detail.cfm?id=2371297',
      confidence: 'alta',
      note: 'Origen de GameDay en Amazon a principios de los 2000.',
    },
  ],
}

export default lesson
