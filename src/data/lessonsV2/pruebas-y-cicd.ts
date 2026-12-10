import type { Lesson } from '../types'

/**
 * Fuentes: ver `references` (visibles para el alumno).
 */
const lesson: Lesson = {
  id: 'pruebas-y-cicd',
  moduleId: '08-despliegue',
  levelId: 3,
  orderInModule: 10,
  template: 'v2',
  title: 'Pruebas automatizadas y CI/CD',
  summary:
    'Del despliegue manual al pipeline CI/CD: pruebas que dan confianza real, entrega continua, Blue/Green, Canary con rollback automático, Feature Flags y migraciones de esquema sin caída.',
  durationMin: 14,
  difficulty: 'Intermedio',
  recommended4thSem: true,
  available: true,
  prerequisites: ['balanceo-de-carga', 'observabilidad-opentelemetry'],
  introducesTerms: [
    'Pirámide de pruebas',
    'Vacuously true',
    'CI/CD',
    'Entrega continua',
    'Despliegue continuo',
    'Blue/Green',
    'Canary',
    'Feature Flag',
    'Expand/Contract',
  ],
  relatedChallengeIds: ['audit-vacuously-true-test', 'audit-ci-acciones-mutables'],
  youWillLearn: [
    'Qué pruebas dan confianza real (pirámide de pruebas) y cómo detectar un test vacuamente verdadero',
    'Qué hace un pipeline de CI y en qué se diferencian la entrega continua y el despliegue continuo',
    'Cómo publicar sin caída con Blue/Green y con Canary con rollback automático por métricas',
    'Cómo separar desplegar de liberar con Feature Flags y cambiar el esquema de la BD con expand/contract',
  ],
  defaultSim: {
    qps: 700,
    replicas: 2,
    cacheEnabled: true,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'REST',
  },
  mission: {
    title: 'Mini-misión: Actualizar sin que nadie lo note',
    goalText:
      'Durante un despliegue gradual sacas 1 nodo de servicio para actualizarlo (caída de 1 nodo). Con 900 QPS, logra 0% de errores, p95 < 80 ms y CPU de API ≤ 60% para que el canario tenga margen.',
    hint: 'Con 1 réplica, sacar un nodo es apagar el servicio. Diseña N+1: sube réplicas hasta que las sanas absorban el tráfico con holgura y activa la caché.',
    initialSim: { qps: 900, replicas: 1, cacheEnabled: false, cacheTtlSec: 60, nodeFailure: true, protocol: 'REST' },
    solutionHintPatch: { replicas: 4, cacheEnabled: true },
    evaluate: (params, res) => ({
      passed:
        params.nodeFailure &&
        params.qps >= 900 &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 80 &&
        res.apiCpuPct <= 60,
      progressText: `Actualizando 1 nodo · p95: ${res.p95LatencyMs} ms · CPU API: ${res.apiCpuPct}% · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // -----------------------------------------------------------------------
    {
      id: 'cd-1',
      shortTitle: 'Desplegar a mano',
      tag: 'PROBLEMA',
      title: 'Viernes, 7 p. m.: alguien copia archivos al servidor',
      paragraphs: [
        'Ya sabes qué construir: la tienda tiene servicios, colas, eventos y un asistente con IA. Ahora, cómo llevar cada cambio a producción sin miedo. Empieza por cómo se despliega en muchos equipos todavía.',
        'Sin automatización, desplegar es una receta que vive en la cabeza de una persona: compilar en su laptop, copiar por SSH, reiniciar procesos y cruzar los dedos. Cada paso manual es una oportunidad de olvidar algo, y como da miedo, se despliega poco y en lotes enormes.',
        'Los lotes grandes empeoran todo: si algo falla, hay cien cambios sospechosos en vez de uno. Y el Rollback (volver a la versión anterior que funcionaba) también es manual, así que tarda horas justo cuando más urge.',
      ],
      callout: {
        kind: 'idea',
        title: 'La meta',
        text: 'Que desplegar sea aburrido: el mismo proceso automático, verificado y reversible, ejecutado muchas veces al día sobre cambios pequeños.',
      },
      why: 'El 1 de agosto de 2012, Knight Capital desplegó de forma incorrecta código nuevo en su sistema automático de órdenes; en los primeros 45 minutos acumuló pérdidas de más de 460 millones de dólares (SEC, comunicado 2013-222). Un despliegue no verificado puede costar más que cualquier caída.',
      hudPills: [
        { label: 'Proceso', value: 'Manual e irrepetible', tone: 'coral' },
        { label: 'Volver atrás', value: 'Horas', tone: 'amber' },
      ],
      changedNodeIds: ['s2'],
      nodes: [
        {
          id: 'dev',
          label: 'Dev + laptop',
          sublabel: 'Build local',
          kind: 'client',
          x: 130,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Compila en su máquina y copia el resultado a cada servidor siguiendo una lista de pasos de memoria.',
            analogy: 'Cocinar un banquete sin receta escrita: sale distinto cada vez.',
          },
        },
        { id: 's1', label: 'Servidor 1', sublabel: 'Versión nueva', kind: 'api', x: 520, y: 120, tone: 'blue', status: 'normal' },
        { id: 's2', label: 'Servidor 2', sublabel: '¡Versión vieja!', kind: 'api', x: 520, y: 320, tone: 'coral', status: 'hot', badge: 'DESFASADO' },
      ],
      edges: [
        { id: 'e1', from: 'dev', to: 's1', type: 'request', label: 'scp + reinicio' },
        { id: 'e2', from: 'dev', to: 's2', type: 'error', label: 'Paso olvidado', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 220 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'fail' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'cd-2',
      shortTitle: 'Pirámide',
      tag: 'TÉCNICA',
      title: 'La pirámide de pruebas: muchas rápidas, pocas lentas',
      paragraphs: [
        'La pirámide de pruebas (Mike Cohn, 2009) ordena las pruebas por costo. En la base, muchas pruebas unitarias: verifican una función aislada en milisegundos. En medio, pruebas de integración: tu código con una BD o una API real. En la punta, pocas pruebas de extremo a extremo que manejan la interfaz como un usuario.',
        'Las de la punta dan más realismo, pero son lentas, caras de escribir y frágiles: fallan porque un botón cambió de lugar (Martin Fowler, «TestPyramid», 2012). Por eso son pocas y cubren solo los caminos críticos, como pagar o iniciar sesión.',
        'Ojo: un test en verde no prueba nada por sí solo. Un bucle «para cada reserva, verifica que no esté duplicada» pasa si la lista llegó vacía: es Vacuously true (vacuamente verdadero), cierto solo porque no había nada que revisar. Afirma que hay datos (length > 0) y comprueba que el test falla si rompes el código a propósito.',
      ],
      why: 'Muchos equipos empiezan automatizando solo pruebas por la interfaz porque imitan lo que hace una persona. Terminan con suites que tardan horas y fallan al azar, y nadie les cree: la pirámide invertida.',
      whenNotToUse:
        'No persigas el 100% de cobertura en código trivial (configuración, funciones que solo devuelven un campo). El esfuerzo rinde más en la lógica de negocio y en los caminos donde un error cuesta dinero.',
      commonMistake:
        'Medir la confianza por el porcentaje de cobertura: una línea «cubierta» por un test sin aserciones útiles cuenta igual. Lo que importa es si el test se pone rojo cuando el código está mal.',
      hudPills: [
        { label: 'Base', value: 'Unitarias · milisegundos', tone: 'olive' },
        { label: 'Punta', value: 'Extremo a extremo · minutos', tone: 'amber' },
      ],
      changedNodeIds: ['unit'],
      nodes: [
        {
          id: 'unit',
          label: 'Unitarias',
          sublabel: 'Cientos · ms',
          kind: 'service',
          x: 140,
          y: 300,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Prueban una función aislada, sin red ni base de datos; son la red de seguridad más barata.',
            samplePayload: "expect(reservations.length).toBeGreaterThan(0)",
          },
        },
        { id: 'integ', label: 'Integración', sublabel: 'Decenas · segundos', kind: 'service', x: 395, y: 220, tone: 'blue', status: 'normal' },
        { id: 'e2e', label: 'Extremo a extremo', sublabel: 'Pocas · minutos', kind: 'client', x: 650, y: 140, tone: 'amber', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'unit', to: 'integ', type: 'response', label: 'Verde → sigue' },
        { id: 'e2', from: 'integ', to: 'e2e', type: 'response', label: 'Verde → sigue' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e2', durationMs: 900, dwellMs: 380, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'cd-3',
      shortTitle: 'CI y CD',
      tag: 'TÉCNICA',
      title: 'CI/CD: integrar a diario y tener siempre una versión lista',
      paragraphs: [
        'Integración continua (CI): cada push dispara un pipeline automático —lint, tipos, pruebas y build, como nuestro npm run verify— y el cambio entra a la rama principal solo si todo está en verde. Integrar cambios pequeños varias veces al día evita fusionar ramas que divergieron durante semanas. Y como el asistente de la tienda usa un LLM, su conjunto dorado (de la lección de RAG) corre aquí como una prueba más: si la calidad de las respuestas baja, el cambio no entra.',
        'La entrega continua (la «CD») va un paso más allá: cada versión que pasa el pipeline queda empaquetada y probada en un entorno parecido a producción, lista para salir en cualquier momento (Martin Fowler, «ContinuousDelivery», 2013). Publicarla es una decisión de negocio: un clic humano.',
        'El despliegue continuo elimina también ese clic: todo cambio que pasa el pipeline llega solo a producción. Exige confiar mucho en tus pruebas y poder revertir rápido. Juntas, estas prácticas forman lo que llamamos CI/CD.',
      ],
      infoCard: {
        title: 'Hasta dónde llega la automatización',
        rows: [
          { label: 'CI', value: 'Cada push se prueba e integra' },
          { label: 'Entrega continua', value: 'Siempre lista · clic humano', highlight: 'good' },
          { label: 'Despliegue continuo', value: 'Automático hasta producción', highlight: 'warn' },
        ],
      },
      why: 'Antes de CI, cada persona trabajaba aislada durante semanas y la «integración» era una fase dolorosa al final del proyecto. Integrar a diario mantiene los conflictos pequeños y los detecta en minutos.',
      whenNotToUse:
        'El despliegue continuo no encaja en todo: apps móviles que pasan por la revisión de la tienda, software embebido o sectores regulados que exigen una aprobación humana. Ahí la entrega continua (lista, pero con clic) es el punto correcto.',
      hudPills: [
        { label: 'Pipeline', value: 'Lint → Tipos → Tests → Build', tone: 'olive' },
        { label: 'Salida', value: 'Artefacto listo para producción', tone: 'blue' },
      ],
      changedNodeIds: ['ci'],
      nodes: [
        { id: 'dev', label: 'git push', sublabel: 'Cambio pequeño', kind: 'client', x: 100, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'ci',
          label: 'Pipeline CI',
          sublabel: 'Lint + tests + build',
          kind: 'service',
          x: 300,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'PASS',
          inspector: {
            role: 'Ejecuta en una máquina limpia exactamente los mismos pasos en cada cambio y bloquea lo que no pasa.',
            samplePayload: 'npm run verify → lint ✓ tipos ✓ tests ✓ build ✓',
          },
        },
        { id: 'staging', label: 'Pre-producción', sublabel: 'Artefacto v42', kind: 'service', x: 510, y: 120, tone: 'lavender', status: 'normal' },
        { id: 'prod', label: 'Producción', sublabel: 'Clic o automático', kind: 'api', x: 670, y: 300, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'dev', to: 'ci', type: 'request', label: 'PR / push' },
        { id: 'e2', from: 'ci', to: 'staging', type: 'response', label: 'Verde → empaqueta' },
        { id: 'e3', from: 'staging', to: 'prod', type: 'event', label: 'Publicar', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 240 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 240, burst: 'ok' },
        { edgeId: 'e3', durationMs: 760, dwellMs: 380 },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'cd-4',
      shortTitle: 'Blue / Green',
      tag: 'SOLUCIÓN',
      title: 'Blue/Green: dos entornos y un interruptor',
      paragraphs: [
        'Mantienes la versión actual (Blue) atendiendo usuarios y levantas la nueva (Green) completa a su lado. Green debe pasar su Health Check, la ruta que el balanceador consulta para saber si un servidor está sano, y unas pruebas de humo (verificaciones rápidas de lo esencial) antes de recibir tráfico real.',
        'Cuando Green está sana, el balanceador cambia todo el tráfico de golpe. Si aparece un problema, el Rollback es volver a apuntar a Blue, que sigue encendida. El costo: mientras dura el cambio pagas el doble de infraestructura.',
      ],
      why: 'Martin Fowler describió en 2010 el paso más delicado de un despliegue automatizado: el corte de la última etapa de pruebas a producción, que debe ser rápido para que la caída dure poco. Blue/Green, que Jez Humble y Dave Farley explican en su libro Continuous Delivery (2010), lo resuelve con dos entornos idénticos y un balanceador que cambia de uno a otro; volver atrás es igual de rápido (Fowler, 2010).',
      whatChanged: [
        { type: '+', text: 'Entorno Green v2 verificado antes de recibir usuarios' },
        { type: '+', text: 'Blue v1 encendida como respaldo inmediato' },
      ],
      whenNotToUse:
        'Si tu sistema es grande y caro, duplicarlo completo en cada despliegue puede no compensar; una actualización gradual por nodos o un canario (siguiente paso) usan menos recursos.',
      commonMistake:
        'Olvidar que Blue y Green comparten la misma base de datos: si v2 renombra una columna, Blue deja de funcionar y el «rollback instantáneo» ya no existe. Lo resolvemos en el paso de migraciones.',
      hudPills: [
        { label: 'Corte', value: 'Todo el tráfico de golpe', tone: 'olive' },
        { label: 'Volver atrás', value: 'Reapuntar a Blue', tone: 'blue' },
      ],
      changedNodeIds: ['green'],
      nodes: [
        { id: 'lb', label: 'Balanceador', sublabel: 'Cambia tráfico a v2', kind: 'lb', x: 155, y: 220, tone: 'amber', status: 'highlighted' },
        { id: 'blue', label: 'Blue (v1)', sublabel: 'Respaldo encendido', kind: 'api', x: 530, y: 120, tone: 'blue', status: 'dimmed' },
        {
          id: 'green',
          label: 'Green (v2)',
          sublabel: 'Activa · 100% tráfico',
          kind: 'api',
          x: 530,
          y: 315,
          tone: 'olive',
          status: 'highlighted',
          badge: 'LIVE v2',
          inspector: {
            role: 'Entorno completo con la versión nueva; recibe tráfico solo después de pasar su Health Check.',
            samplePayload: 'GET /healthz → 200 OK',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'lb', to: 'blue', type: 'event', label: 'En espera', dashed: true },
        { id: 'e2', from: 'lb', to: 'green', type: 'response', label: '100% tráfico' },
      ],
      sequence: [{ edgeId: 'e2', durationMs: 820, dwellMs: 380, burst: 'ok' }],
    },
    // -----------------------------------------------------------------------
    {
      id: 'cd-5',
      shortTitle: 'Canary',
      tag: 'TÉCNICA',
      title: 'Canary: probar con pocos usuarios y revertir solo si empeora',
      paragraphs: [
        'Un despliegue Canary envía la versión nueva a una fracción pequeña del tráfico (por ejemplo, 1%) y compara sus métricas con las de la versión estable: tasa de errores, latencia p95, uso de CPU. Si se mantienen sanas, el porcentaje sube por etapas (5%, 25%, 100%).',
        'La clave es que la decisión sea automática. El pipeline fija los umbrales de antemano («si los errores del canario superan a los de la versión estable o su p95 rompe el SLO, revierte») y ejecuta el Rollback sin esperar a que alguien mire un dashboard a las 3 a. m.',
      ],
      why: 'Incluso con buenas pruebas, hay fallas que solo aparecen con tráfico y datos reales. Google y Netflix publicaron en 2018 Kayenta, una herramienta abierta de análisis automático de canarios, para que esa decisión no dependa del ojo humano (Google Cloud Blog, 2018).',
      commonMistake:
        'Dejar el canario muy poco tiempo o con tan poco tráfico que no hay datos para comparar: «cero errores» en 20 peticiones no demuestra nada. Es otra forma de verde vacío.',
      hudPills: [
        { label: 'Exposición', value: '1% → 5% → 25% → 100%', tone: 'olive' },
        { label: 'Volver atrás', value: 'Automático por métricas', tone: 'coral' },
      ],
      changedNodeIds: ['canary'],
      nodes: [
        { id: 'lb', label: 'Balanceador', sublabel: 'Reparte por peso', kind: 'lb', x: 140, y: 220, tone: 'amber', status: 'normal' },
        { id: 'stable', label: 'Estable (v1)', sublabel: '99% del tráfico', kind: 'api', x: 420, y: 120, tone: 'blue', status: 'normal' },
        {
          id: 'canary',
          label: 'Canario (v2)',
          sublabel: '1% del tráfico',
          kind: 'api',
          x: 420,
          y: 320,
          tone: 'olive',
          status: 'highlighted',
          badge: '1%',
          inspector: {
            role: 'Atiende a pocos usuarios reales; si sus métricas empeoran frente a v1, el pipeline lo retira solo.',
            samplePayload: 'error_rate v2 0.4% vs v1 0.1% → ROLLBACK',
          },
        },
        { id: 'metrics', label: 'Métricas', sublabel: 'Errores y p95', kind: 'otel', x: 680, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'lb', to: 'stable', type: 'response', label: '99%' },
        { id: 'e2', from: 'lb', to: 'canary', type: 'request', label: '1%' },
        { id: 'e3', from: 'canary', to: 'metrics', type: 'event', label: 'Compara con v1' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 200, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 760, dwellMs: 380, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'cd-6',
      shortTitle: 'Feature Flags',
      tag: 'TÉCNICA',
      title: 'Feature Flags: desplegar no es lo mismo que liberar',
      paragraphs: [
        'Una Feature Flag es una condición en el código que enciende o apaga una funcionalidad sin redesplegar: if (flags.nuevoCheckout) {…}. El código nuevo viaja a producción apagado y luego se enciende para el equipo interno, para un país o para el 1% de los usuarios.',
        'Así separas dos decisiones: desplegar (técnica, varias veces al día) y liberar (de producto, cuando conviene). Si la funcionalidad falla, apagas la flag en segundos sin tocar el pipeline. También te deja integrar a diario código a medio terminar, oculto tras una flag apagada.',
      ],
      why: 'Con una rama larga por funcionalidad, el código nuevo se integraba tarde y con conflictos. Las flags permiten trabajar siempre sobre la rama principal sin mostrar a los usuarios nada a medio hacer.',
      whenNotToUse:
        'No conviertas cada if en una flag permanente: cada flag duplica los caminos que hay que probar. Ponle dueño y fecha de retiro, y bórrala cuando la funcionalidad esté al 100%.',
      commonMistake:
        'Ocultar con una flag en el frontend algo que el backend sigue exponiendo: la flag decide qué se muestra, no quién está autorizado. La autorización sigue viviendo en el servidor.',
      hudPills: [
        { label: 'Desplegar', value: 'Código en producción, apagado', tone: 'blue' },
        { label: 'Liberar', value: 'Encender para un % de usuarios', tone: 'olive' },
      ],
      changedNodeIds: ['flags'],
      nodes: [
        { id: 'users', label: 'Usuarios', sublabel: '1% ve lo nuevo', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API v2', sublabel: 'Ambos caminos', kind: 'api', x: 385, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'flags',
          label: 'Servicio de flags',
          sublabel: 'nuevoCheckout: 1%',
          kind: 'service',
          x: 645,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'ON 1%',
          inspector: {
            role: 'Responde, por usuario, si cada funcionalidad está encendida; cambiar un valor no exige redesplegar.',
            samplePayload: '{ "nuevoCheckout": { "enabled": true, "percent": 1 } }',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'users', to: 'api', type: 'request', label: 'GET /checkout' },
        { id: 'e2', from: 'api', to: 'flags', type: 'event', label: '¿Encendida?' },
        { id: 'e3', from: 'api', to: 'users', type: 'response', label: 'Viejo o nuevo' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 640, dwellMs: 200 },
        { edgeId: 'e3', durationMs: 700, dwellMs: 380, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'cd-7',
      shortTitle: 'Migraciones',
      tag: 'CLAVE',
      title: 'Cambiar el esquema sin caída: expand/contract',
      paragraphs: [
        'El código se revierte en segundos; la base de datos, no. Si v2 renombra la columna nombre a nombre_completo en un solo paso, la v1 que aún corre (en Blue o fuera del canario) empieza a fallar, y volver atrás ya no es posible sin perder datos.',
        'El patrón Expand/Contract, o cambio en paralelo (Danilo Sato, martinfowler.com, 2014), lo divide en fases: (1) expandir, agregar la columna nueva sin quitar la vieja; (2) migrar, escribir en ambas, copiar los datos históricos y pasar las lecturas a la nueva; (3) contraer, eliminar la vieja cuando nadie la usa.',
        'Cada fase es un despliegue independiente y compatible hacia atrás: en todo momento, la versión anterior del código sigue funcionando con el esquema actual. Por eso revertir el código vuelve a ser seguro.',
      ],
      why: 'Blue/Green y Canary suponen que dos versiones del código conviven durante un rato. Si ambas usan la misma BD, el esquema tiene que servirles a las dos a la vez; si no, el «despliegue sin caída» se rompe justo en la base de datos.',
      whenNotToUse:
        'En una tabla nueva que nadie usa todavía o en un prototipo sin usuarios, tres despliegues para un cambio son excesivos: altera el esquema directamente.',
      commonMistake:
        'Ejecutar la fase de contraer en el mismo despliegue que la de expandir «para terminar rápido». Borrar la columna vieja es irreversible: hazlo solo cuando ninguna versión en producción la use.',
      hudPills: [
        { label: 'Fases', value: 'Expandir → Migrar → Contraer', tone: 'olive' },
        { label: 'Regla', value: 'Siempre compatible hacia atrás', tone: 'blue' },
      ],
      changedNodeIds: ['db'],
      nodes: [
        { id: 'v1', label: 'App v1', sublabel: 'Lee nombre', kind: 'api', x: 145, y: 120, tone: 'blue', status: 'normal' },
        { id: 'v2', label: 'App v2', sublabel: 'Escribe en ambas', kind: 'api', x: 145, y: 320, tone: 'olive', status: 'highlighted' },
        {
          id: 'db',
          label: 'Tabla Clientes',
          sublabel: 'nombre + nombre_completo',
          kind: 'db',
          x: 560,
          y: 220,
          tone: 'lavender',
          status: 'highlighted',
          badge: 'EXPANDIDA',
          inspector: {
            role: 'Durante la migración conserva la columna vieja y la nueva para que ambas versiones del código funcionen.',
            samplePayload: 'ALTER TABLE clientes ADD COLUMN nombre_completo TEXT;',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'v1', to: 'db', type: 'request', label: 'SELECT nombre' },
        { id: 'e2', from: 'v2', to: 'db', type: 'request', label: 'Escribe ambas' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'ok', parallelWithPrev: true },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'cd-8',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Del git push al usuario, sin miedo',
      paragraphs: ['Cada técnica cubre un riesgo distinto del camino entre tu commit y el usuario:'],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes llevar cada cambio a producción de forma automática, verificada y reversible. Lo que falta: que lo que pasó las pruebas sea exactamente lo que corre en producción, con las mismas librerías y la misma configuración, y que alguien reinicie y reparta los servicios de la tienda cuando una máquina se cae.',
      },
      recapTable: {
        headers: ['Técnica', 'Qué hace', 'Riesgo que reduce'],
        rows: [
          ['Pirámide de pruebas', 'Muchas unitarias, algunas de integración, pocas de extremo a extremo (Cohn, 2009)', 'Bugs de lógica que llegan a producción'],
          ['Test con precondición', 'Afirmar length > 0 y romper el código a propósito para verlo fallar', 'Tests Vacuously true que pasan sin probar nada'],
          ['CI', 'Lint, tipos, pruebas y build en verde antes de integrar cada push', 'Conflictos tardíos y rama principal rota'],
          ['Entrega / despliegue continuo', 'Versión siempre lista (clic) o publicada sola (Fowler, 2013)', 'Despliegues manuales, enormes y temidos'],
          ['Blue/Green', 'Dos entornos y un interruptor en el balanceador', 'Caída durante el corte y rollback lento'],
          ['Canary', 'Pocos usuarios primero y rollback automático por métricas (Kayenta, 2018)', 'Fallas que solo aparecen con tráfico real'],
          ['Feature Flags', 'Código desplegado apagado que se libera por porcentaje', 'Mezclar desplegar con liberar'],
          ['Expand/Contract', 'Esquema compatible con la versión vieja y la nueva (Sato, 2014)', 'Migraciones que rompen el rollback'],
        ],
      },
      hudPills: [{ label: 'Filosofía', value: 'Cambios pequeños, verificados y reversibles', tone: 'olive' }],
      nodes: [
        { id: 'ci', label: 'Pipeline CI/CD', sublabel: 'Pruebas en verde', kind: 'service', x: 175, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'prod', label: 'Producción', sublabel: 'Canary + flags', kind: 'lb', x: 525, y: 220, tone: 'blue', status: 'normal' },
      ],
      edges: [{ id: 'e1', from: 'ci', to: 'prod', type: 'response', label: 'Release seguro' }],
      sequence: [{ edgeId: 'e1', durationMs: 820, dwellMs: 380, burst: 'ok' }],
    },
  ],
  references: [
    {
      title: 'SEC Charges Knight Capital With Violations of Market Access Rule (2013-222)',
      publisher: 'U.S. Securities and Exchange Commission',
      year: 2013,
      url: 'https://www.sec.gov/news/press-release/2013-222',
      confidence: 'alta',
      note: 'Incidente de Knight Capital (2012).',
    },
    {
      title: 'TestPyramid',
      publisher: 'Martin Fowler',
      year: 2012,
      url: 'https://martinfowler.com/bliki/TestPyramid.html',
      confidence: 'media',
      note: 'Pirámide de pruebas (Mike Cohn, 2009).',
    },
    {
      title: 'ContinuousDelivery',
      publisher: 'Martin Fowler',
      year: 2013,
      url: 'https://martinfowler.com/bliki/ContinuousDelivery.html',
      confidence: 'media',
      note: 'Entrega continua vs. despliegue continuo.',
    },
    {
      title: 'Introducing Kayenta: An open automated canary analysis tool from Google and Netflix',
      publisher: 'Google Cloud Blog',
      year: 2018,
      url: 'https://cloud.google.com/blog/products/gcp/introducing-kayenta-an-open-automated-canary-analysis-tool-from-google-and-netflix',
      confidence: 'media',
      note: 'Análisis automático de canarios.',
    },
    {
      title: 'ParallelChange',
      publisher: 'Danilo Sato, martinfowler.com',
      year: 2014,
      url: 'https://martinfowler.com/bliki/ParallelChange.html',
      confidence: 'media',
      note: 'Expandir, migrar, contraer.',
    },
  ],
}

export default lesson
