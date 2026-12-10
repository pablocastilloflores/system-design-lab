import type { Lesson } from '../types'

/**
 * Módulo 08 · Despliegue — lección NUEVA (orden 40, después de `iac-gitops-serverless` y antes del módulo 09):
 * costo y energía como requisitos no funcionales del diseño.
 * Fuentes: ver `references` (visibles para el alumno).
 * También consultadas: FinOps Framework («Unit Economics»), ISO/IEC 30134-2 (PUE), Google (blogs de 2020 y 2021 sobre
 * desplazamiento de carga), Google Cloud y AWS Well-Architected (sostenibilidad), Microsoft Learn (26 jun 2026).
 * Supuestos didácticos (no son datos reales): la tienda en línea, +10 % de usuarios y +40 % de factura,
 * 9,000 USD/mes y 3 millones de pedidos, la política de 30/365 días, el trabajo de 40 kWh y las redes de 500 y
 * 100 gCO2eq/kWh. En la mini-misión, el costo mensual es la estimación pedagógica del simulador.
 * No se dan descuentos ni plazos de aviso de Spot de Google ni de Azure porque no se verificaron en su fuente oficial.
 */
const lesson: Lesson = {
  id: 'sostenibilidad-costos-energia',
  moduleId: '08-despliegue',
  levelId: 3,
  orderInModule: 40,
  template: 'v2',
  title: 'Sostenibilidad: costo y energía como requisitos de diseño',
  summary:
    'La factura y la huella de carbono no se arreglan al final: se diseñan. Costo por petición y por usuario, palancas reales (rightsizing, apagar lo ocioso, instancias spot, almacenamiento por niveles, no recomputar), PUE, intensidad de carbono, software carbon-aware y cómo medir con SCI sin confundir compensar con reducir.',
  durationMin: 15,
  difficulty: 'Intermedio',
  recommended4thSem: false,
  available: true,
  prerequisites: ['cache-y-cdn', 'ai-system-design-rag-finops', 'contenedores-kubernetes', 'iac-gitops-serverless'],
  introducesTerms: [
    'Costo unitario',
    'Rightsizing',
    'Instancias spot',
    'Almacenamiento por niveles',
    'PUE',
    'Intensidad de carbono',
    'Carbon-aware',
    'SCI',
    'Compensación de carbono',
  ],
  relatedChallengeIds: ['reto-cache-stampede', 'reto-rag-finops', 'audit-hpa-sin-requests'],
  youWillLearn: [
    'Por qué el costo y la energía son requisitos no funcionales que se fijan al diseñar, igual que la latencia',
    'Cómo usar el costo por petición o por usuario (costo unitario) para decidir dónde optimizar primero',
    'Qué palancas bajan costo y energía a la vez: rightsizing, autoescalado, apagar lo ocioso, instancias spot, almacenamiento por niveles y caché',
    'Qué miden el PUE y la intensidad de carbono, y cómo el software carbon-aware mueve trabajo en el tiempo o en el espacio',
    'Cómo medir con SCI (ISO/IEC 21031:2024), qué piden los marcos de AWS, Google y Azure, y por qué compensar no es reducir',
  ],
  defaultSim: {
    scenarioKind: 'stampede',
    qps: 900,
    replicas: 6,
    cacheEnabled: true,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'REST',
    stampedeProtection: false,
  },
  mission: {
    title: 'Mini-misión: El mismo servicio con un tercio de las máquinas',
    goalText:
      'La portada recibe 900 QPS. Cada vez que vence la clave popular, la BD se ahoga, y alguien respondió subiendo a 6 réplicas «por si acaso»: la factura simulada pasa de 460 USD/mes y los errores siguen. Sin bajar el tráfico ni apagar la caché, logra 0% de errores, p95 < 100 ms y factura ≤ 300 USD/mes.',
    hint: 'Más réplicas de API no arreglan una BD que recalcula lo mismo cientos de veces: es pagar más por desperdiciar más. Activa la Protección Stampede para que una sola petición regenere la clave y después haz rightsizing: baja réplicas mientras la CPU de la API y el p95 aguanten.',
    initialSim: {
      scenarioKind: 'stampede',
      qps: 900,
      replicas: 6,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'REST',
      stampedeProtection: false,
    },
    levers: ['stampedeProtection'],
    solutionHintPatch: { stampedeProtection: true, replicas: 2 },
    evaluate: (p, res) => ({
      passed:
        p.qps >= 900 &&
        p.cacheEnabled &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 100 &&
        res.monthlyCostUsd <= 300,
      progressText: `Protección Stampede: ${p.stampedeProtection ? 'ON' : 'OFF'} · Réplicas: ${p.replicas} · Factura simulada: $${res.monthlyCostUsd}/mes (meta ≤ 300) · p95: ${res.p95LatencyMs} ms · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // -----------------------------------------------------------------------
    {
      id: 'sce-1',
      shortTitle: 'La factura',
      tag: 'PROBLEMA',
      title: 'La factura llegó antes que el diseño',
      paragraphs: [
        'Ya creas la infraestructura con código y puedes apagarla o recrearla cuando quieras. Entonces llega la factura. Tu tienda en línea creció un 10 % en usuarios este trimestre, pero la factura de la nube creció un 40 % (SUPUESTO didáctico). Nadie sabe qué parte del sistema explica la diferencia: hay réplicas que viven al 15 % de CPU, un entorno de pruebas encendido todos los fines de semana y registros guardados para siempre «por si acaso».',
        'El problema no es que la nube sea cara: es que el costo nunca fue un requisito. Igual que fijas un SLO de latencia antes de construir, conviene fijar cuánto puede costar servir una petición o un usuario. Lo que decides al diseñar (región, tamaño de las máquinas, qué guardas y por cuánto tiempo) es lo que después aparece en la factura.',
        'Y la factura tiene una sombra: la energía. Cada CPU encendida sin trabajo útil consume electricidad, y esa electricidad sale de una red que emite más o menos carbono según dónde y cuándo la uses. Costo y energía no son lo mismo, pero casi todo lo que desperdicia dinero en la nube también desperdicia energía.',
      ],
      why: 'La Agencia Internacional de la Energía (IEA, «Energy and AI», 2025) estima que los centros de datos consumieron unos 415 TWh en 2024, cerca del 1.5 % de la electricidad mundial, y que en su escenario base llegarán a unos 945 TWh en 2030. Lo que consume tu sistema ya no es un detalle que se revisa al final.',
      hudPills: [
        { label: 'Usuarios', value: '+10 % (supuesto)', tone: 'olive' },
        { label: 'Factura', value: '+40 % (supuesto)', tone: 'coral' },
      ],
      diagramNote: 'El tráfico crece poco; la factura crece mucho por lo que nadie usa',
      changedNodeIds: ['bill'],
      nodes: [
        { id: 'users', label: 'Usuarios', sublabel: '+10 % este trimestre', kind: 'client', x: 115, y: 220, tone: 'olive', status: 'normal' },
        {
          id: 'api',
          label: 'API Pedidos',
          sublabel: '6 réplicas al 15 %',
          kind: 'api',
          x: 385,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Atiende el tráfico real, pero con mucha más capacidad encendida de la que necesita.',
            analogy: 'Un restaurante con diez meseros para tres mesas ocupadas: todos cobran el turno completo.',
          },
        },
        { id: 'staging', label: 'Pre-producción', sublabel: 'Encendida 24/7', kind: 'api', x: 650, y: 110, tone: 'coral', status: 'hot' },
        {
          id: 'bill',
          label: 'Factura',
          sublabel: '+40 %',
          kind: 'service',
          x: 650,
          y: 330,
          tone: 'coral',
          status: 'hot',
          inspector: {
            role: 'Suma todo lo encendido, se use o no; sin etiquetas, no dice qué parte del sistema la causó.',
            samplePayload: 'Cómputo 58 % · Almacenamiento 21 % · Red 12 % · Otros 9 % (supuesto)',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'users', to: 'api', type: 'request', label: 'Tráfico +10 %' },
        { id: 'e2', from: 'api', to: 'bill', type: 'error', label: 'Réplicas ociosas', dashed: true },
        { id: 'e3', from: 'staging', to: 'bill', type: 'error', label: 'Fines de semana', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e3', durationMs: 700, dwellMs: 320, burst: 'fail', parallelWithPrev: true },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'sce-2',
      shortTitle: 'Costo unitario',
      tag: 'CONTEXTO',
      title: 'Costo por petición y por usuario: la métrica que sí guía',
      paragraphs: [
        'En la lección de RAG viste FinOps aplicado a la IA: costo por respuesta útil y presupuesto de tokens. La misma idea sirve para cualquier sistema: no mires solo la factura total, divídela entre la unidad de trabajo que le importa al negocio. A eso se le llama costo unitario (unit economics, en la jerga de FinOps).',
        'La FinOps Foundation incluye la economía unitaria entre las capacidades de su marco y da ejemplos: costo por transacción, por cliente o por tenant, y métricas de eficiencia como costo por GB guardado o por vCPU. Con 9,000 USD al mes y 3 millones de pedidos (SUPUESTO), cada pedido cuesta 0.003 USD.',
        'Ese número cuenta otra historia que el total. Si la factura sube un 20 % porque se duplicaron los pedidos, el costo unitario bajó: vas bien. Si sube un 40 % con un 10 % más de usuarios, el costo por usuario empeoró y hay que buscar el desperdicio. Para poder dividir, cada recurso necesita etiquetas (equipo, servicio, entorno) que atribuyan su gasto.',
      ],
      why: 'En la nube, comprar infraestructura pasó de tardar días o semanas a tardar segundos, y la decisión quedó en manos de quien programa. La Linux Foundation lo resumió en 2020, al acoger a la FinOps Foundation: el resultado son costos sin control que nadie pronosticó. Una factura total que sube no dice si es por éxito o por desperdicio; dividirla entre las unidades del negocio sí.',
      commonMistake:
        'Optimizar sin medir: achicar o apagar lo que «parece caro» sin saber cuánto aporta a cada petición. Primero etiqueta y atribuye el gasto, calcula el costo unitario y ordena por impacto; muchas veces el gasto grande está donde nadie miraba (registros, egress, entornos olvidados).',
      infoCard: {
        title: 'Total vs. unitario (supuesto)',
        rows: [
          { label: 'Factura +20 %, pedidos ×2', value: 'Costo por pedido baja', highlight: 'good' },
          { label: 'Factura +40 %, usuarios +10 %', value: 'Costo por usuario sube', highlight: 'bad' },
          { label: 'Sin etiquetas', value: 'No sabes qué servicio lo causa', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Métrica', value: 'USD por pedido', tone: 'olive' },
        { label: 'Supuesto', value: '0.003 USD/pedido', tone: 'amber' },
      ],
      diagramNote: 'La factura se reparte por etiquetas y se divide entre las unidades de negocio',
      changedNodeIds: ['unit'],
      nodes: [
        { id: 'bill', label: 'Factura total', sublabel: '9,000 USD/mes', kind: 'service', x: 130, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'tags',
          label: 'Etiquetas',
          sublabel: 'equipo · servicio · entorno',
          kind: 'service',
          x: 390,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Asigna cada recurso a quien lo usa, para saber qué servicio y qué entorno generan cada parte del gasto.',
            samplePayload: 'tags: { equipo: "pedidos", servicio: "api", entorno: "prod" }',
          },
        },
        {
          id: 'unit',
          label: 'Costo unitario',
          sublabel: 'USD por pedido',
          kind: 'service',
          x: 650,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Gasto atribuido dividido entre las unidades útiles: dice si crecer te sale más caro o más barato por unidad.',
            analogy: 'No importa cuánto gastaste en el súper, sino cuánto te costó cada comida.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'bill', to: 'tags', type: 'request', label: 'Atribuye gasto' },
        { id: 'e2', from: 'tags', to: 'unit', type: 'response', label: '÷ pedidos' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'sce-3',
      shortTitle: 'Rightsizing',
      tag: 'SOLUCIÓN',
      title: 'Rightsizing, autoescalado y apagar lo ocioso',
      paragraphs: [
        'Primera palanca, la más barata: no pagues lo que no usas. Rightsizing (ajuste de tamaño) es comparar lo que pediste con lo que de verdad usas y ajustarlo: si una réplica vive al 15 % de CPU, eliges una máquina más chica o menos réplicas. En Kubernetes es revisar las requests infladas, como viste en la lección de contenedores.',
        'Segunda: que la capacidad siga a la demanda. El HPA sube réplicas en el pico y las baja de madrugada; serverless va más lejos y puede quedarse en cero cuando no hay peticiones, a cambio del arranque en frío. Dimensionar siempre para el pico del año significa pagar ese pico los 365 días.',
        'Tercera: apagar lo que nadie usa. Un entorno de pruebas solo se necesita en horario laboral; con la infraestructura como código puedes destruirlo el viernes y recrearlo idéntico el lunes. Lo mismo vale para discos huérfanos, direcciones IP reservadas sin uso y copias de prueba que alguien olvidó.',
      ],
      why: 'Barroso y Hölzle (Google, IEEE Computer, 2007) mostraron que los servidores pasaban la mayor parte del tiempo entre 10 % y 50 % de uso, y que uno eficiente de su época consumía cerca de la mitad de su potencia máxima casi sin trabajar. El hardware mejoró, pero la lección sigue: una máquina ociosa no consume cero. Por eso el pilar de sostenibilidad de AWS le asigna al cliente optimizar la utilización y minimizar los recursos desplegados.',
      whenNotToUse:
        'No recortes el margen que te protege. Con N+1 réplicas para tolerar la caída de una, la sobrante no es desperdicio: es tu seguro. Y no ajustes con el promedio del mes: mira el p95 de uso y los picos, o el próximo lunes a las 9 te quedarás corto.',
      hudPills: [
        { label: 'API', value: '6 → 2 réplicas', tone: 'olive' },
        { label: 'Pre-producción', value: 'Apagada vie–lun', tone: 'blue' },
      ],
      diagramNote: 'El HPA ajusta réplicas al uso real; la IaC apaga y recrea el entorno de pruebas',
      changedNodeIds: ['api', 'staging'],
      nodes: [
        {
          id: 'hpa',
          label: 'HPA',
          sublabel: 'Objetivo CPU 70 %',
          kind: 'service',
          x: 130,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Compara el uso real con el objetivo y sube o baja réplicas; con requests realistas, el porcentaje tiene sentido.',
          },
        },
        { id: 'api', label: 'API Pedidos', sublabel: '2 réplicas al 60 %', kind: 'api', x: 390, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'staging', label: 'Pre-producción', sublabel: 'Apagada fuera de horario', kind: 'api', x: 645, y: 120, tone: 'neutral', status: 'dimmed' },
        {
          id: 'iac',
          label: 'IaC + pipeline',
          sublabel: 'destroy vie · apply lun',
          kind: 'service',
          x: 645,
          y: 320,
          tone: 'blue',
          status: 'normal',
          inspector: {
            role: 'Como el entorno está escrito en código, apagarlo no da miedo: se recrea igual cuando haga falta.',
            samplePayload: 'cron: "0 20 * * 5" → tofu destroy -target=module.staging',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'hpa', to: 'api', type: 'request', label: 'Ajusta réplicas' },
        { id: 'e2', from: 'iac', to: 'staging', type: 'event', label: 'Apaga y recrea' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 300 },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'sce-4',
      shortTitle: 'Spot y niveles',
      tag: 'TÉCNICA',
      title: 'Instancias spot, almacenamiento por niveles y no recomputar',
      paragraphs: [
        'Los proveedores alquilan su capacidad sobrante con gran descuento a cambio de poder quitártela: son las instancias spot. AWS anuncia ahorros de hasta 90 % frente al precio bajo demanda y avisa dos minutos antes de interrumpir; Google llama Spot VMs a la versión actual de sus VMs preemptibles. Sirven para trabajo que tolera cortes: lotes, CI/CD, render, workers sin estado.',
        'Los datos también tienen temperatura. El almacenamiento por niveles deja lo que se lee a diario en una clase rápida y cara, y lo viejo en clases frías y baratas, con lectura más lenta o con cobro por recuperar. Las reglas de ciclo de vida del Object Storage lo hacen solas: pasar a frío a los 30 días y borrar a los 365 (SUPUESTO de política), en vez de guardarlo todo para siempre.',
        'Y lo más barato es el trabajo que no repites. Una CDN y una caché bien puestas responden sin volver a calcular ni a consultar la BD; una Cache Stampede, en cambio, hace que cientos de peticiones recalculen lo mismo a la vez. Cada cálculo repetido se paga en CPU, en dinero y en energía: es justo lo que vas a arreglar en la mini-misión.',
      ],
      why: 'En diciembre de 2009, AWS empezó a dejar que sus clientes ofertaran por la capacidad de EC2 que no estaba usando (Spot Instances): máquinas que ya existían y estaban ociosas se volvieron cómputo barato. En agosto de 2012 lanzó Glacier, a 0.01 USD por GB al mes y con lecturas de 3 a 5 horas, para archivos que se guardan años con poca o ninguna razón para leerlos (AWS News Blog, 2012).',
      whenNotToUse:
        'Nunca pongas en instancias spot una base de datos primaria ni nada con estado que no tolere desaparecer en dos minutos: AWS las desaconseja para cargas inflexibles, con estado, intolerantes a fallos o muy acopladas entre nodos. Y la clase fría sobra para datos que lees a menudo: el cobro por recuperarlos puede superar lo ahorrado.',
      hudPills: [
        { label: 'Spot (AWS)', value: 'Hasta −90 %, aviso 2 min', tone: 'amber' },
        { label: 'Datos viejos', value: 'A clase fría o borrados', tone: 'lavender' },
      ],
      diagramNote: 'Abre el Simulador What-If: con la estampida activa, la BD recalcula lo mismo una y otra vez',
      changedNodeIds: ['spot', 'cold'],
      simPreset: { scenarioKind: 'stampede', stampedeProtection: false },
      nodes: [
        { id: 'queue', label: 'Cola de lotes', sublabel: 'Tareas reintentables', kind: 'queue', x: 120, y: 220, tone: 'lavender', status: 'normal' },
        {
          id: 'spot',
          label: 'Workers spot',
          sublabel: 'Sin estado',
          kind: 'service',
          x: 390,
          y: 120,
          tone: 'amber',
          status: 'highlighted',
          badge: 'AVISO 2 MIN',
          inspector: {
            role: 'Procesan lotes en capacidad barata; si el proveedor la reclama, la tarea vuelve a la cola y otro worker la retoma.',
            analogy: 'Un asiento en standby: viajas barato, pero aceptas que te pueden bajar.',
          },
        },
        { id: 'hot', label: 'Clase estándar', sublabel: 'Lectura diaria', kind: 'storage', x: 390, y: 320, tone: 'blue', status: 'normal' },
        {
          id: 'cold',
          label: 'Clase fría',
          sublabel: '> 30 días (supuesto)',
          kind: 'storage',
          x: 650,
          y: 320,
          tone: 'lavender',
          status: 'highlighted',
          inspector: {
            role: 'Guarda barato lo que casi nunca se lee; recuperar un objeto tarda más y puede tener cobro aparte.',
            samplePayload: 'lifecycle: { transition: { days: 30, class: "COLD" }, expiration: { days: 365 } }',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'queue', to: 'spot', type: 'event', label: 'Tareas flexibles' },
        { id: 'e2', from: 'hot', to: 'cold', type: 'event', label: 'Regla de ciclo de vida' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 300 },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'sce-5',
      shortTitle: 'PUE y carbono',
      tag: 'CONTEXTO',
      title: 'De kWh a carbono: PUE e intensidad de carbono',
      paragraphs: [
        'Para pasar de energía a carbono necesitas dos números. El primero mide al edificio: PUE (Power Usage Effectiveness) = energía total del centro de datos ÷ energía que llega a los equipos de TI. Un PUE de 1.5 significa que por cada kWh que usan los servidores se gasta medio kWh más en refrigeración y conversión eléctrica. El ideal es 1.0.',
        'La métrica está normalizada en ISO/IEC 30134-2 (2016, con nueva edición en 2026). Google reporta para su flota un PUE promedio anual de 1.09 en 2025 y lo compara con 1.54, el promedio de los encuestados por Uptime Institute ese año. Es un dato que publica el propio Google, pero muestra cuánto pesa el edificio donde corre tu código.',
        'El segundo número mide la red eléctrica: la intensidad de carbono, en gramos de CO₂ equivalente por kWh (gCO2eq/kWh). Depende de la mezcla de generación: una red con mucha energía hidroeléctrica, solar o eólica emite poco; una con carbón o gas, mucho. Y cambia por región y por hora: un mediodía soleado puede ser mucho más limpio que la noche.',
        'Emisiones de operación ≈ energía total × intensidad de carbono. Un trabajo que consume 40 kWh, PUE incluido, emite unos 20 kg de CO₂e en una red de 500 gCO2eq/kWh y unos 4 kg en una de 100 gCO2eq/kWh (SUPUESTOS didácticos, no datos de una red real). El mismo código puede emitir cinco veces más según dónde y cuándo corra.',
      ],
      why: 'En 2007, la EPA de Estados Unidos informó al Congreso que los centros de datos del país consumieron unos 60,000 millones de kWh en 2006, cerca del 1.5 % de la electricidad nacional. Ese mismo año, el consorcio The Green Grid publicó el PUE para que cada operador midiera cuánta energía se iba en el edificio y no en los servidores (The Green Grid, White Paper #49, 2012).',
      callout: {
        kind: 'warning',
        title: 'El PUE no mide tu software',
        text: 'Un edificio con PUE excelente lleno de servidores al 10 % de uso sigue siendo desperdicio. El PUE mide la eficiencia del centro de datos; la de tu sistema la miden la utilización y el costo o las emisiones por petición.',
      },
      infoCard: {
        title: 'Dos números distintos',
        rows: [
          { label: 'PUE', value: 'Edificio: total ÷ TI (ideal 1.0)', highlight: 'good' },
          { label: 'Intensidad de carbono', value: 'Red: gCO2eq/kWh, por región y hora', highlight: 'warn' },
          { label: 'Tu parte', value: 'Cuántos kWh pide tu software', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'PUE Google 2025', value: '1.09 (flota)', tone: 'olive' },
        { label: 'Promedio encuesta 2025', value: '1.54 (Uptime)', tone: 'amber' },
      ],
      diagramNote: 'La red aporta la intensidad de carbono; el edificio, el PUE; tus servidores, los kWh de TI',
      changedNodeIds: ['grid', 'dc'],
      nodes: [
        {
          id: 'grid',
          label: 'Red eléctrica',
          sublabel: 'gCO2eq/kWh',
          kind: 'service',
          x: 130,
          y: 220,
          tone: 'amber',
          status: 'highlighted',
          inspector: {
            role: 'Su mezcla de generación (agua, sol, viento, gas, carbón) define cuánto carbono trae cada kWh, hora a hora.',
          },
        },
        {
          id: 'dc',
          label: 'Centro de datos',
          sublabel: 'PUE = total ÷ TI',
          kind: 'service',
          x: 390,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Además de los servidores, alimenta la refrigeración y la conversión eléctrica: esa energía extra es lo que mide el PUE.',
            analogy: 'Lo que pagas de luz por la casa entera frente a lo que gasta solo la computadora.',
          },
        },
        { id: 'it', label: 'Servidores (TI)', sublabel: 'kWh de cómputo', kind: 'api', x: 650, y: 220, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'grid', to: 'dc', type: 'request', label: 'kWh totales' },
        { id: 'e2', from: 'dc', to: 'it', type: 'request', label: 'kWh de TI' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 300 },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'sce-6',
      shortTitle: 'Carbon-aware',
      tag: 'TÉCNICA',
      title: 'Carbon-aware: mover el trabajo en el tiempo o en el espacio',
      paragraphs: [
        'Si la intensidad de carbono cambia por hora y por región, el trabajo flexible puede esperar o mudarse. Eso es software carbon-aware (consciente del carbono): desplazamiento temporal, correr un lote cuando la red está más limpia, o desplazamiento espacial, correrlo en la región con más energía libre de carbono. Necesita un pronóstico de intensidad, como el de Electricity Maps.',
        'Google lo hace en producción: desde 2020 su plataforma retrasa tareas no urgentes, como el procesamiento de videos de YouTube, hacia las horas con más energía solar y eólica; desde 2021 también las mueve entre centros de datos, respetando límites legales como las leyes de privacidad. Su marco de arquitectura recomienda lo mismo para entrenamiento e inferencia por lotes.',
        'En diseño, se traduce en separar lo urgente de lo diferible. La petición del usuario se atiende ya y cerca de él; el informe nocturno, el reentrenamiento o la recompresión de videos van a una cola con una fecha límite, y un planificador elige cuándo y dónde correrlos según el pronóstico de carbono y el precio.',
      ],
      why: 'La energía solar y la eólica no producen parejo durante el día, así que la misma red es más limpia en unas horas que en otras. Google contó en 2020 que su plataforma lo aprovecha «sin hardware adicional y sin afectar el rendimiento» de sus servicios: la reducción sale de elegir el momento, no de comprar más máquinas.',
      whenNotToUse:
        'No lo apliques a peticiones interactivas con SLO de latencia: el usuario no va a esperar a que sople el viento. Mover datos a otra región puede violar la residencia de datos y sumar egress y latencia; la guía de Google lista residencia, latencia, costo y disponibilidad como factores que pueden pesar más que el carbono.',
      hudPills: [
        { label: 'Temporal', value: 'Correr cuando la red está limpia', tone: 'olive' },
        { label: 'Espacial', value: 'Correr donde la red está limpia', tone: 'blue' },
      ],
      diagramNote: 'El planificador manda lo diferible a la región y la hora con menos carbono, dentro de la fecha límite',
      changedNodeIds: ['sched'],
      nodes: [
        { id: 'queue', label: 'Cola diferible', sublabel: 'Fecha límite 06:00', kind: 'queue', x: 120, y: 220, tone: 'lavender', status: 'normal' },
        {
          id: 'sched',
          label: 'Planificador',
          sublabel: 'Pronóstico de carbono',
          kind: 'service',
          x: 390,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Para cada tarea flexible elige hora y región según el pronóstico de intensidad, el precio y la fecha límite.',
            analogy: 'Poner la lavadora cuando la tarifa es más baja, sin pasarte de la hora en que necesitas la ropa.',
            samplePayload: 'tarea: recomprimir-videos · plazo: 06:00 · mejor ventana pronosticada: 13:00 región A',
          },
        },
        { id: 'regA', label: 'Región A', sublabel: 'Más solar y eólica', kind: 'service', x: 650, y: 110, tone: 'olive', status: 'highlighted' },
        { id: 'regB', label: 'Región B', sublabel: 'Red con más carbón', kind: 'service', x: 650, y: 330, tone: 'neutral', status: 'dimmed' },
      ],
      edges: [
        { id: 'e1', from: 'queue', to: 'sched', type: 'event', label: 'Tareas flexibles' },
        { id: 'e2', from: 'sched', to: 'regA', type: 'request', label: 'Corre aquí' },
        { id: 'e3', from: 'sched', to: 'regB', type: 'error', label: 'Evita', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 260, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 260, parallelWithPrev: true },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'sce-7',
      shortTitle: 'Medir con SCI',
      tag: 'CLAVE',
      title: 'Medir bien: SCI, los marcos de los proveedores y el error de compensar',
      paragraphs: [
        'Para medir el software, la Green Software Foundation creó la especificación SCI (Software Carbon Intensity), publicada en 2024 como norma ISO/IEC 21031:2024: SCI = ((E × I) + M) por R. E es la energía consumida, I la intensidad de carbono, M las emisiones incorporadas del hardware (las de fabricarlo), prorrateadas, y R la unidad funcional: por usuario, por petición, por llamada a la API.',
        'Fíjate en la R: igual que el costo unitario, SCI es una tasa, no un total. Si tu producto crece, las emisiones totales pueden subir aunque cada petición emita menos, y SCI premia lo segundo. La especificación es explícita: las compensaciones de carbono no reducen la puntuación; solo la bajan las acciones que eliminan emisiones.',
        'Los proveedores lo incorporaron a sus marcos. AWS sumó en diciembre de 2021 la sostenibilidad como sexto pilar de su Well-Architected Framework, con responsabilidad compartida: AWS cuida la sostenibilidad «de» la nube y tú, la de tu carga «en» la nube. Google tiene un pilar de sostenibilidad en su marco; Microsoft reparte su guía de cargas sostenibles entre los pilares del suyo.',
        'Un límite honesto: las cifras de carbono de cada proveedor son estimaciones con metodologías propias. AWS, por ejemplo, añadió en junio de 2025 el método basado en ubicación (la intensidad promedio de la red) junto al basado en mercado (que considera la energía renovable que la empresa compra por contrato). Compara tendencias dentro de un mismo proveedor, no cifras entre proveedores.',
      ],
      why: 'La Green Software Foundation nació en mayo de 2021 (Accenture, GitHub, Microsoft y Thoughtworks, con la Linux Foundation) y en diciembre de ese año publicó la versión alfa de SCI porque faltaba una forma de medir qué solución emite menos «hasta el nivel del código». Su argumento central: los totales no permiten comparar, las tasas sí (GSF, 2021).',
      commonMistake:
        'Confundir compensar con reducir. Comprar compensaciones de carbono puede ser parte de la estrategia de una empresa, pero no cambia cuánta energía consume tu sistema ni cuánto emite cada petición. Por eso SCI no las cuenta: si el número bajó, fue porque el software o su infraestructura cambiaron.',
      infoCard: {
        title: 'Marcos de arquitectura',
        rows: [
          { label: 'AWS', value: 'Sexto pilar: sostenibilidad (dic. 2021)', highlight: 'good' },
          { label: 'Google Cloud', value: 'Pilar de sostenibilidad del Well-Architected Framework', highlight: 'good' },
          { label: 'Azure', value: 'Guía transversal a los cinco pilares', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'SCI', value: '((E × I) + M) por R', tone: 'olive' },
        { label: 'Compensaciones', value: 'No bajan el SCI', tone: 'coral' },
      ],
      diagramNote: 'Energía, intensidad y emisiones incorporadas se suman y se dividen entre la unidad funcional',
      changedNodeIds: ['sci'],
      nodes: [
        { id: 'energy', label: 'E · energía', sublabel: 'kWh del sistema', kind: 'service', x: 130, y: 120, tone: 'amber', status: 'normal' },
        { id: 'intensity', label: 'I · intensidad', sublabel: 'gCO2eq/kWh', kind: 'service', x: 130, y: 320, tone: 'amber', status: 'normal' },
        {
          id: 'sci',
          label: 'SCI',
          sublabel: '((E × I) + M) / R',
          kind: 'service',
          x: 420,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Convierte energía e intensidad (más el hardware prorrateado, M) en emisiones por unidad funcional.',
            samplePayload: 'R = 1 pedido confirmado · SCI = gCO2eq por pedido',
          },
        },
        { id: 'unit', label: 'R · unidad', sublabel: 'Por pedido', kind: 'client', x: 670, y: 220, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'energy', to: 'sci', type: 'event', label: 'kWh' },
        { id: 'e2', from: 'intensity', to: 'sci', type: 'event', label: 'gCO2eq/kWh' },
        { id: 'e3', from: 'sci', to: 'unit', type: 'response', label: 'Por unidad' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 140, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'sce-8',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: mide por unidad, quita el desperdicio y mueve lo diferible',
      paragraphs: [
        'El costo y la energía son requisitos de diseño, no una auditoría posterior. Mide primero por unidad (costo unitario y SCI, por petición o por usuario); después usa las palancas por orden de impacto: no pagar lo ocioso, no recomputar, usar capacidad barata para lo interrumpible y mover lo diferible a donde y cuando la red es más limpia, sin romper el SLO ni la residencia de datos.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto cierras el Nivel 3: tu tienda ya resiste fallos, se defiende de ataques, se organiza en servicios y llega a producción con un costo medido. En el Nivel 4 diseñarás sistemas completos desde cero, juntando todo lo aprendido, como en una entrevista o un documento de diseño real. Empiezas por un acortador de enlaces: convierte una dirección larga en una corta y redirige cada clic al destino original, muy rápido.',
      },
      recapTable: {
        headers: ['Concepto', 'Qué hace o mide', 'Fuente y año'],
        rows: [
          ['Contexto energético', '≈ 415 TWh en 2024 (≈ 1.5 % mundial); ≈ 945 TWh en 2030 en el escenario base', 'IEA, «Energy and AI» (2025)'],
          ['Costo unitario', 'Gasto atribuido ÷ unidades útiles (petición, usuario, tenant)', 'FinOps Foundation, capacidad Unit Economics (consultado 2026)'],
          ['Rightsizing y autoescalado', 'Pagar la capacidad que usas, con margen N+1; HPA y serverless siguen la demanda', 'AWS Well-Architected, pilar de sostenibilidad (2021); Barroso y Hölzle (2007)'],
          ['Apagar lo ocioso', 'Entornos de prueba fuera de horario, recreados con IaC', 'Lecciones de contenedores e IaC de este módulo'],
          ['Instancias spot', 'Hasta 90 % menos en AWS para trabajo interrumpible; aviso de 2 min; nunca la BD primaria', 'AWS, «Best practices for Amazon EC2 Spot» (consultado 2026)'],
          ['Almacenamiento por niveles', 'Lo viejo a clases frías o borrado por reglas de ciclo de vida', 'Docs de Object Storage de los proveedores (política del ejemplo: supuesto)'],
          ['Caché y CDN', 'No recomputar lo mismo; protección contra estampidas', 'Lección Caché y CDN'],
          ['PUE', 'Energía total ÷ energía de TI; Google 1.09 vs. 1.54 de promedio en la encuesta', 'ISO/IEC 30134-2 (2016); Google y Uptime Institute (datos de 2025)'],
          ['Intensidad de carbono', 'gCO2eq por kWh; cambia por región y por hora', 'GSF, especificación SCI; Google Cloud, CFE % horario'],
          ['Carbon-aware', 'Mover lo diferible en el tiempo o en el espacio', 'Google (2020: en el tiempo; 2021: entre centros de datos)'],
          ['SCI', '((E × I) + M) por R: una tasa; las compensaciones no la reducen', 'ISO/IEC 21031:2024 (publicada el 21 mar 2024)'],
          ['Marcos de los proveedores', 'AWS: sexto pilar; Google: pilar propio; Azure: guía en los cinco pilares', 'AWS (dic. 2021); Google Cloud Well-Architected Framework; Microsoft Learn (2026)'],
          ['Cifras de los proveedores', 'Estimaciones: métodos basado en ubicación y en mercado', 'AWS Customer Carbon Footprint Tool (jun. 2025)'],
        ],
      },
      hudPills: [{ label: 'Regla', value: 'Medir por unidad antes de optimizar', tone: 'olive' }],
      nodes: [
        { id: 'measure', label: 'Medir', sublabel: 'USD y gCO2eq por unidad', kind: 'otel', x: 110, y: 220, tone: 'blue', status: 'highlighted' },
        { id: 'waste', label: 'Quitar desperdicio', sublabel: 'Rightsizing · caché', kind: 'service', x: 340, y: 120, tone: 'olive', status: 'normal' },
        { id: 'cheap', label: 'Capacidad barata', sublabel: 'Spot · clase fría', kind: 'service', x: 340, y: 320, tone: 'amber', status: 'normal' },
        { id: 'shift', label: 'Mover lo diferible', sublabel: 'Carbon-aware', kind: 'service', x: 640, y: 220, tone: 'olive', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'measure', to: 'waste', type: 'request', label: '1.º' },
        { id: 'e2', from: 'measure', to: 'cheap', type: 'request', label: '2.º' },
        { id: 'e3', from: 'waste', to: 'shift', type: 'event', label: '3.º' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 600, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 600, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
  ],
  references: [
    {
      title: 'Energy and AI: Energy demand from AI',
      publisher: 'International Energy Agency',
      year: 2025,
      url: 'https://www.iea.org/reports/energy-and-ai/energy-demand-from-ai',
      confidence: 'alta',
      note: 'Consumo de centros de datos en 2024 y 2030.',
    },
    {
      title: 'The Case for Energy-Proportional Computing',
      publisher: 'L. A. Barroso y U. Hölzle, IEEE Computer',
      year: 2007,
      url: 'https://research.google/pubs/the-case-for-energy-proportional-computing/',
      confidence: 'alta',
      note: 'Servidores poco usados gastan casi media potencia.',
    },
    {
      title: 'Best practices for Amazon EC2 Spot',
      publisher: 'Amazon Web Services',
      year: 2026,
      url: 'https://docs.aws.amazon.com/AWSEC2/latest/UserGuide/spot-best-practices.html',
      confidence: 'alta',
      note: 'Ahorro de Spot y aviso de dos minutos.',
    },
    {
      title: 'Efficiency',
      publisher: 'Google Data Centers',
      year: 2026,
      url: 'https://www.datacenters.google/efficiency',
      confidence: 'media',
      note: 'PUE de la flota de Google frente al promedio.',
    },
    {
      title: 'Software Carbon Intensity (SCI) Specification',
      publisher: 'Green Software Foundation',
      year: 2024,
      url: 'https://greensoftware.foundation/standards/sci/',
      confidence: 'alta',
      note: 'Fórmula SCI (ISO/IEC 21031:2024).',
    },
  ],
}

export default lesson
