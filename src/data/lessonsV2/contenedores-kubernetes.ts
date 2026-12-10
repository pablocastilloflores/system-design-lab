import type { Lesson } from '../types'

/**
 * Módulo 08 · Despliegue — lección NUEVA: contenedores y Kubernetes.
 * Va después de `pruebas-y-cicd` (orden 10). La lección siguiente del módulo trata la automatización
 * de la infraestructura; aquí solo se anuncia.
 * Fuentes: ver `references` (visibles para el alumno).
 * También consultadas: OCI, «About the OCI» (22 jun 2015), y Kubernetes docs, «Deployments» y «Pod Security Standards».
 */
const lesson: Lesson = {
  id: 'contenedores-kubernetes',
  moduleId: '08-despliegue',
  levelId: 3,
  orderInModule: 20,
  template: 'v2',
  title: 'Contenedores y Kubernetes',
  summary:
    'Del «en mi máquina funciona» a imágenes inmutables: contenedores frente a máquinas virtuales, por qué hace falta un orquestador, cómo Kubernetes reconcilia el estado deseado con Pods, Deployments y Services, probes, autoescalado y rolling update, su papel en la inferencia de IA y cuándo no conviene.',
  durationMin: 15,
  difficulty: 'Intermedio',
  recommended4thSem: false,
  available: true,
  prerequisites: ['pruebas-y-cicd', 'balanceo-de-carga'],
  introducesTerms: [
    'Contenedor',
    'Imagen de contenedor',
    'OCI',
    'Orquestador de contenedores',
    'Bucle de reconciliación',
    'Pod',
    'Deployment',
    'Probe',
    'Rolling update',
    'HPA',
    'Namespace',
  ],
  relatedChallengeIds: ['audit-hpa-sin-requests', 'audit-liveness-bd', 'reto-az-sesiones'],
  youWillLearn: [
    'Qué resuelve un contenedor frente a una máquina virtual y cómo construir imágenes pequeñas, sin root y con versión fija',
    'Por qué con decenas de contenedores necesitas un orquestador que reconcilie el estado deseado',
    'Qué hacen un Pod, un Deployment y un Service, y cómo las probes, el HPA y el rolling update mantienen el servicio sano',
    'Cuándo Kubernetes encaja (también para servir modelos de IA) y cuándo una plataforma gestionada es mejor opción',
  ],
  defaultSim: {
    qps: 700,
    replicas: 3,
    cacheEnabled: false,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'REST',
  },
  mission: {
    title: 'Mini-misión: Se cae un nodo del clúster',
    goalText:
      'Un nodo del clúster se cae (caída de 1 nodo activa) con 700 QPS y pierdes el Pod que corría ahí. Logra 0% de errores, p95 < 200 ms y CPU de API ≤ 60% para que el HPA tenga margen, sin pasar de 330 USD/mes: nada de réplicas ociosas.',
    hint: 'Con 2 réplicas, al caer un nodo queda 1 Pod con todo el tráfico. Pide en el Deployment las réplicas justas para N+1; si pides de más, el costo te delata.',
    initialSim: { qps: 700, replicas: 2, cacheEnabled: false, cacheTtlSec: 60, nodeFailure: true, protocol: 'REST' },
    solutionHintPatch: { replicas: 3 },
    evaluate: (params, res) => ({
      passed:
        params.nodeFailure &&
        params.qps >= 700 &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 200 &&
        res.apiCpuPct <= 60 &&
        res.monthlyCostUsd <= 330,
      progressText: `Pods sanos: ${res.healthyReplicas}/${res.totalReplicas} · p95: ${res.p95LatencyMs} ms · CPU API: ${res.apiCpuPct}% · Errores: ${res.errorRatePct}% · ${res.monthlyCostUsd} USD/mes`,
    }),
  },
  steps: [
    // -----------------------------------------------------------------------
    {
      id: 'k8s-1',
      shortTitle: 'En mi máquina',
      tag: 'PROBLEMA',
      title: '«En mi máquina funciona»: servidores configurados a mano',
      paragraphs: [
        'Despliegas la API de pedidos de la tienda en un servidor que alguien configuró a mano hace meses: instaló una versión de Node, unas librerías del sistema y cambió un par de archivos. Nadie lo anotó. En tu laptop todo pasa las pruebas; en producción, la API se cae al arrancar porque allá hay otra versión de una librería.',
        'Con cada parche manual, los servidores se van diferenciando hasta que no hay dos iguales. Reemplazar uno que muere se vuelve arqueología: hay que adivinar qué tenía instalado. Y escalar significa repetir esa receta incierta en cada máquina nueva.',
        'El pipeline de la lección anterior ya prueba y empaqueta tu código, pero el código no viaja solo: depende del sistema operativo, del runtime y de la configuración. Si eso no viaja con él, «en mi máquina funciona» seguirá siendo cierto… y no servirá de nada.',
      ],
      callout: {
        kind: 'idea',
        title: 'La meta',
        text: 'Empaquetar la app con todo lo que necesita para correr, de modo que el mismo paquete se ejecute igual en tu laptop, en el pipeline y en producción.',
      },
      why: 'En la industria se habla de tratar los servidores como «mascotas» (únicos, cuidados a mano, con nombre propio) en vez de como «ganado» (intercambiables, se reemplazan sin drama). Cuanto más artesanal es un servidor, más miedo da tocarlo y más tarda en recuperarse cuando falla.',
      commonMistake:
        'Documentar la configuración en una wiki y creer que con eso basta: la wiki y el servidor se desincronizan en semanas. Lo que no se ejecuta automáticamente se queda viejo.',
      hudPills: [
        { label: 'Servidores', value: 'Configurados a mano', tone: 'coral' },
        { label: 'Reemplazar uno', value: 'Adivinar qué tenía', tone: 'amber' },
      ],
      changedNodeIds: ['s2'],
      nodes: [
        {
          id: 'dev',
          label: 'Mi laptop',
          sublabel: 'Node 22 · todo verde',
          kind: 'client',
          x: 130,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Tiene las versiones exactas con las que se escribió y probó el código.',
            analogy: 'Una receta que solo sale bien en tu cocina, con tu horno.',
          },
        },
        { id: 's1', label: 'Servidor A', sublabel: 'Node 22 · funciona', kind: 'api', x: 520, y: 120, tone: 'blue', status: 'normal' },
        {
          id: 's2',
          label: 'Servidor B',
          sublabel: 'Node 18 · a mano',
          kind: 'api',
          x: 520,
          y: 320,
          tone: 'coral',
          status: 'hot',
          badge: 'DISTINTO',
          inspector: {
            role: 'Alguien lo configuró a mano hace meses; nadie sabe exactamente qué tiene instalado.',
            samplePayload: 'Error: Cannot find module (versión distinta)',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'dev', to: 's1', type: 'request', label: 'Copia + configura' },
        { id: 'e2', from: 'dev', to: 's2', type: 'error', label: 'Falla al arrancar', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 220 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'fail' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'k8s-2',
      shortTitle: 'Contenedores',
      tag: 'SOLUCIÓN',
      title: 'Contenedores frente a máquinas virtuales: empaquetar el entorno',
      paragraphs: [
        'Una máquina virtual (VM) simula un computador completo: trae su propio sistema operativo y suele tardar minutos en arrancar. Un Contenedor, en cambio, es un proceso aislado que comparte el núcleo (kernel) del sistema anfitrión: solo lleva tu app y sus dependencias, así que pesa megabytes en vez de gigabytes y arranca en segundos.',
        'El contenedor nace de una Imagen de contenedor: un paquete de solo lectura hecho de capas apiladas (sistema base, runtime, librerías, tu código). Las capas que no cambian se reutilizan entre versiones, así que reconstruir y descargar es rápido. Las imágenes se suben a un registro (como Docker Hub o el de tu nube) y desde ahí cualquier máquina las descarga.',
        'Las imágenes son inmutables: no se parchea un contenedor vivo, se construye una imagen nueva y se reemplaza. El formato lo estandariza la OCI (Open Container Initiative), creada en 2015 bajo la Linux Foundation por Docker, CoreOS y otras empresas, con especificaciones para la imagen, la ejecución y la distribución. Por eso una imagen hecha con Docker corre en otros entornos compatibles.',
        'Buenas prácticas (Docker Docs, «Building best practices»): imágenes pequeñas, con una base mínima y builds en varias etapas para no llevar compiladores a producción; un usuario sin privilegios (instrucción USER), nunca root; y la imagen base fijada a una versión exacta o, mejor, a su digest (su huella única), para que el mismo build dé siempre el mismo resultado.',
      ],
      why: 'En marzo de 2013, Solomon Hykes presentó Docker en una charla relámpago de 5 minutos en PyCon (blog oficial de Kubernetes, «10 Years of Kubernetes», 2024). Los contenedores de Linux ya existían, pero eran difíciles de usar; Docker los volvió un paquete simple de construir, compartir y ejecutar.',
      whenNotToUse:
        'Si necesitas otro sistema operativo o un aislamiento fuerte entre clientes que no confían entre sí, una VM (o contenedores dentro de VMs separadas) es más segura: todos los contenedores de una máquina comparten el mismo kernel.',
      commonMistake:
        'Usar la etiqueta latest: las etiquetas se pueden reasignar, así que hoy apunta a una versión y mañana a otra. Dos builds «iguales» difieren y un Rollback puede traer código distinto. Fija la versión.',
      infoCard: {
        title: 'Máquina virtual vs. contenedor',
        rows: [
          { label: 'Lleva', value: 'SO completo vs. solo app + dependencias' },
          { label: 'Tamaño', value: 'Gigabytes vs. megabytes', highlight: 'good' },
          { label: 'Arranque', value: 'Minutos vs. segundos', highlight: 'good' },
          { label: 'Aislamiento', value: 'Kernel propio vs. kernel compartido', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Imagen', value: 'api:1.4.2 · inmutable', tone: 'olive' },
        { label: 'Usuario', value: 'Sin root (USER 10001)', tone: 'blue' },
      ],
      changedNodeIds: ['registry'],
      nodes: [
        {
          id: 'build',
          label: 'Build de imagen',
          sublabel: 'Dockerfile',
          kind: 'service',
          x: 100,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'El pipeline construye la imagen una sola vez, en capas, a partir del Dockerfile.',
            samplePayload: 'FROM node:22.11-slim AS runtime\nUSER 10001',
          },
        },
        {
          id: 'registry',
          label: 'Registro',
          sublabel: 'Imágenes OCI',
          kind: 'storage',
          x: 320,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'api:1.4.2',
          inspector: {
            role: 'Almacena las imágenes versionadas; cualquier máquina descarga exactamente la misma.',
            analogy: 'Una tienda de paquetes sellados: lo que descargas es idéntico a lo que se subió.',
          },
        },
        { id: 'laptop', label: 'Tu laptop', sublabel: 'Misma imagen', kind: 'client', x: 560, y: 120, tone: 'blue', status: 'normal' },
        { id: 'prod', label: 'Producción', sublabel: 'Misma imagen', kind: 'api', x: 670, y: 300, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'build', to: 'registry', type: 'request', label: 'push' },
        { id: 'e2', from: 'registry', to: 'laptop', type: 'response', label: 'pull' },
        { id: 'e3', from: 'registry', to: 'prod', type: 'response', label: 'pull' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 240 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e3', durationMs: 760, dwellMs: 380, burst: 'ok', parallelWithPrev: true },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'k8s-3',
      shortTitle: 'Orquestador',
      tag: 'CONTEXTO',
      title: 'Con decenas de contenedores, alguien tiene que vigilarlos',
      paragraphs: [
        'Con un contenedor basta un comando. Con 40 contenedores repartidos en 10 máquinas aparecen preguntas que nadie quiere responder a mano a las 3 a. m.: ¿en qué máquina cabe el siguiente?, ¿quién reinicia el que murió?, ¿cómo encuentra el servicio de pagos al de usuarios si sus direcciones cambian?',
        'Un Orquestador de contenedores responde por ti: decide en qué nodo (máquina) corre cada contenedor según los recursos libres, reinicia los que fallan, reparte el tráfico entre las copias y reemplaza las de una versión vieja por la nueva. Kubernetes, que Google liberó como código abierto en 2014 a partir de su experiencia con su sistema interno Borg, es el estándar de facto.',
        'La idea central es el estado deseado: no ordenas «arranca este contenedor en la máquina 3», declaras «quiero 3 copias de la API 1.4.2». Un Bucle de reconciliación compara sin parar lo que hay con lo que pediste y corrige la diferencia: si un nodo cae y quedan 2 copias, arranca otra en un nodo sano, sin que nadie lo pida.',
      ],
      why: 'Google llevaba desde mediados de los 2000 corriendo sus servicios en contenedores de Linux gestionados por Borg, su orquestador interno. El primer commit de Kubernetes, el 6 de junio de 2014, llevó esas lecciones al código abierto (blog oficial de Kubernetes, «10 Years of Kubernetes», 2024).',
      whenNotToUse:
        'Si tu app son 2 o 3 contenedores en una sola máquina, un orquestador es demasiada maquinaria: Docker Compose o una plataforma gestionada te dan casi lo mismo con mucha menos operación.',
      hudPills: [
        { label: 'Tú declaras', value: 'Quiero 3 réplicas', tone: 'olive' },
        { label: 'El clúster', value: 'Corrige la diferencia', tone: 'blue' },
      ],
      changedNodeIds: ['cp'],
      diagramNote: 'El plano de control compara el estado deseado con el real y reemplaza la copia del nodo caído',
      nodes: [
        { id: 'you', label: 'Estado deseado', sublabel: '3 réplicas de api', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'cp',
          label: 'Plano de control',
          sublabel: 'Reconcilia',
          kind: 'service',
          x: 400,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: '2 → 3',
          inspector: {
            role: 'Compara lo que declaraste con lo que realmente corre y actúa hasta que coinciden.',
            analogy: 'Un termostato: tú fijas 21 °C y él enciende o apaga la calefacción hasta llegar.',
          },
        },
        { id: 'n1', label: 'Nodo 1', sublabel: 'Copia nueva', kind: 'api', x: 660, y: 120, tone: 'blue', status: 'highlighted' },
        { id: 'n2', label: 'Nodo 2', sublabel: 'Caído', kind: 'api', x: 660, y: 320, tone: 'coral', status: 'down' },
      ],
      edges: [
        { id: 'e1', from: 'you', to: 'cp', type: 'request', label: 'Quiero 3' },
        { id: 'e2', from: 'n2', to: 'cp', type: 'error', label: 'Sin respuesta', dashed: true },
        { id: 'e3', from: 'cp', to: 'n1', type: 'response', label: 'Arranca 1 más' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 240, burst: 'fail' },
        { edgeId: 'e3', durationMs: 760, dwellMs: 380, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'k8s-4',
      shortTitle: 'Pod y Service',
      tag: 'TÉCNICA',
      title: 'Pod, Deployment y Service: las tres piezas que más usarás',
      paragraphs: [
        'Kubernetes guarda el estado deseado del clúster en etcd, el almacén replicado con Raft que viste en la lección de consenso. A su alrededor, controladores independientes ejecutan cada uno su bucle de reconciliación. Tú les hablas con manifiestos: archivos YAML que describen qué quieres, no cómo lograrlo.',
        'Un Pod es la unidad mínima que Kubernetes ejecuta: uno o más contenedores que comparten red y viven y mueren juntos. Los Pods son desechables: si uno muere no se repara, se crea otro con otra dirección IP. Por eso casi nunca se crean sueltos.',
        'Un Deployment declara cuántas réplicas de un Pod quieres y con qué imagen; su controlador crea o borra Pods hasta que el número real coincide. Y como las IP de los Pods cambian, un Service les da un nombre y una dirección estables y reparte el tráfico entre los Pods listos: es un balanceador interno.',
      ],
      infoCard: {
        title: 'Quién hace qué',
        rows: [
          { label: 'Pod', value: 'Corre tus contenedores · desechable' },
          { label: 'Deployment', value: 'Mantiene N réplicas de la imagen', highlight: 'good' },
          { label: 'Service', value: 'Nombre estable + reparto de tráfico', highlight: 'good' },
          { label: 'etcd', value: 'Guarda el estado deseado (Raft)' },
        ],
      },
      why: 'Separar «qué quiero» de «cómo se logra» es lo que permite que el sistema se cure solo: si el estado deseado está escrito, cualquier controlador puede detectar la diferencia y repararla a cualquier hora, sin depender de que una persona recuerde la receta.',
      commonMistake:
        'Guardar datos importantes dentro del Pod (archivos subidos, sesiones en memoria): cuando el Pod se reemplaza, se pierden. Las APIs de un Deployment deben ser Stateless y dejar el estado en una BD, un caché compartido u Object Storage.',
      hudPills: [
        { label: 'Deployment', value: 'replicas: 3 · api:1.4.2', tone: 'olive' },
        { label: 'Service', value: 'api.default.svc', tone: 'blue' },
      ],
      changedNodeIds: ['svc'],
      nodes: [
        { id: 'client', label: 'Otro servicio', sublabel: 'Llama a «api»', kind: 'client', x: 110, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'svc',
          label: 'Service api',
          sublabel: 'Nombre estable',
          kind: 'lb',
          x: 330,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Da un nombre y una IP fijos y reparte las peticiones entre los Pods listos del Deployment.',
            samplePayload: 'GET http://api/pedidos',
          },
        },
        {
          id: 'pod1',
          label: 'Pod api',
          sublabel: 'IP 10.0.1.7',
          kind: 'api',
          x: 570,
          y: 120,
          tone: 'blue',
          status: 'normal',
          inspector: {
            role: 'Una réplica desechable; si muere, el Deployment crea otra con otra IP.',
          },
        },
        { id: 'pod2', label: 'Pod api', sublabel: 'IP 10.0.2.4', kind: 'api', x: 570, y: 320, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'svc', type: 'request', label: 'GET /pedidos' },
        { id: 'e2', from: 'svc', to: 'pod1', type: 'request', label: 'Reparte' },
        { id: 'e3', from: 'svc', to: 'pod2', type: 'request', label: 'Reparte' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e3', durationMs: 700, dwellMs: 380, parallelWithPrev: true },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'k8s-5',
      shortTitle: 'Salud y escala',
      tag: 'TÉCNICA',
      title: 'Probes, recursos, autoescalado y rolling update',
      paragraphs: [
        'Una Probe es una revisión periódica que Kubernetes hace a cada contenedor. La de liveness pregunta «¿sigues vivo?»: si falla varias veces seguidas, reinicia el contenedor. La de readiness pregunta «¿puedes atender ya?»: si falla, saca el Pod del Service sin reiniciarlo, por ejemplo mientras carga su configuración (documentación oficial de Kubernetes).',
        'Cada contenedor declara requests (lo que se le reserva; con eso se decide en qué nodo cabe) y limits (el techo: si pasa el de memoria, se termina y reinicia; si pasa el de CPU, se frena). Con esos datos, el HPA (Horizontal Pod Autoscaler) revisa cada 15 s por defecto el uso real frente a un objetivo, por ejemplo CPU al 70 % de lo pedido, y sube o baja las réplicas.',
        'Al cambiar la imagen de un Deployment, Kubernetes aplica por defecto un Rolling update: crea Pods nuevos de a poco y retira los viejos a medida que los nuevos pasan su readiness. Por defecto no deja fuera de servicio más del 25 % de las réplicas deseadas ni crea más de un 25 % extra (documentación de Kubernetes, «Deployments»).',
        'Frente a la lección anterior: el rolling update no duplica todo como Blue/Green, pero tampoco compara métricas como un Canary. Si la versión nueva pasa la readiness y aun así responde mal, llega a todos. Para Blue/Green o un Canary con rollback automático se suman herramientas encima del Deployment.',
      ],
      why: 'Sin readiness probe, Kubernetes da al Pod por listo apenas arranca el contenedor, aunque la app aún esté cargando: los primeros usuarios reciben errores en cada despliegue. Y sin requests, el HPA ni siquiera puede calcular el porcentaje de CPU: la documentación aclara que entonces no actúa sobre esa métrica.',
      whenNotToUse:
        'El HPA no salva un cuello de botella que no está en tus Pods: si la BD está saturada, más réplicas solo le mandan más consultas. Y escalar tarda (descargar la imagen, arrancar, pasar la readiness): para picos instantáneos necesitas margen previo.',
      commonMistake:
        'Hacer que la liveness consulte la base de datos: si la BD se pone lenta, todas fallan a la vez y Kubernetes reinicia todos los Pods sanos, convirtiendo un problema en una caída total. La liveness revisa solo el propio proceso; las dependencias, con cuidado, van en la readiness.',
      hudPills: [
        { label: 'Probes', value: 'liveness reinicia · readiness saca', tone: 'olive' },
        { label: 'Rolling update', value: '25% fuera · 25% extra', tone: 'blue' },
      ],
      changedNodeIds: ['podNew'],
      nodes: [
        { id: 'svc', label: 'Service api', sublabel: 'Solo Pods listos', kind: 'lb', x: 140, y: 220, tone: 'amber', status: 'normal' },
        { id: 'podOld', label: 'Pod 1.4.2', sublabel: 'Se retira', kind: 'api', x: 420, y: 120, tone: 'blue', status: 'dimmed' },
        {
          id: 'podNew',
          label: 'Pod 1.5.0',
          sublabel: 'readiness OK',
          kind: 'api',
          x: 420,
          y: 320,
          tone: 'olive',
          status: 'highlighted',
          badge: 'READY',
          inspector: {
            role: 'Recibe tráfico solo después de pasar su readiness probe; si la liveness falla, se reinicia.',
            samplePayload: 'GET /readyz → 200 OK',
          },
        },
        {
          id: 'hpa',
          label: 'HPA',
          sublabel: 'Objetivo CPU 70%',
          kind: 'otel',
          x: 680,
          y: 220,
          tone: 'lavender',
          status: 'normal',
          inspector: {
            role: 'Cada 15 s compara el uso con el objetivo y ajusta las réplicas del Deployment.',
            samplePayload: 'deseadas = ⌈actuales × uso / objetivo⌉',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'svc', to: 'podOld', type: 'event', label: 'Drenando', dashed: true },
        { id: 'e2', from: 'svc', to: 'podNew', type: 'request', label: 'Tráfico' },
        { id: 'e3', from: 'podNew', to: 'hpa', type: 'event', label: 'Uso de CPU' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 200, parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 760, dwellMs: 380, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'k8s-6',
      shortTitle: 'IA y límites',
      tag: 'CLAVE',
      title: 'Kubernetes para servir IA, y cuándo NO usarlo',
      paragraphs: [
        'Según la CNCF Annual Survey 2025 (publicada el 20 de enero de 2026), el 66 % de las organizaciones que hospedan modelos de IA generativa usa Kubernetes para gestionar parte o toda su inferencia, y el 82 % de quienes usan contenedores ya corre Kubernetes en producción.',
        'Encaja porque servir un LLM es un problema de orquestación: Pods que piden GPU en sus recursos igual que CPU o memoria, réplicas que el autoescalado ajusta según la demanda y despliegues graduales al cambiar de modelo. Pero las imágenes con modelos pesan gigabytes y una GPU ociosa cuesta mucho más que una CPU: arrancar en frío y sobredimensionar duelen el doble.',
        'Ahora el límite honesto: Kubernetes cobra un precio fijo en complejidad (redes, permisos, actualizar el propio clúster, guardias). Para un equipo pequeño con pocas apps, una PaaS (plataforma gestionada donde subes tu código o tu imagen y ella lo corre, escala y renueva certificados) o funciones gestionadas que se ejecutan por evento, que verás en la siguiente lección, suelen ser mejor punto de partida.',
      ],
      callout: {
        kind: 'warning',
        title: 'Lee bien el dato',
        text: 'El 66 % habla de quienes YA hospedan modelos generativos, no de todas las empresas: la misma encuesta indica que el 44 % de las organizaciones aún no corre cargas de IA o ML en Kubernetes. Un dato de adopción no es una recomendación para tu caso.',
      },
      why: 'Los equipos de IA heredaron el problema clásico multiplicado: muchos modelos, versiones que cambian cada semana y hardware caro que no debe quedar ocioso. Reutilizar el orquestador que la empresa ya opera evita montar una infraestructura aparte para cada modelo.',
      whenNotToUse:
        'No adoptes Kubernetes porque «lo usan las grandes»: si nadie del equipo puede operarlo, cada incidente del clúster se vuelve una caída de tu producto. Si lo usas, prefiere un servicio gestionado (como GKE, EKS o AKS) que opere el plano de control por ti.',
      hudPills: [
        { label: 'IA generativa', value: '66% infiere en Kubernetes', tone: 'olive' },
        { label: 'Equipo pequeño', value: 'PaaS primero', tone: 'amber' },
      ],
      changedNodeIds: ['gpu1'],
      nodes: [
        { id: 'app', label: 'App', sublabel: 'Pide respuestas', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
        { id: 'svc', label: 'Service modelo', sublabel: 'Reparte prompts', kind: 'lb', x: 400, y: 220, tone: 'olive', status: 'normal' },
        {
          id: 'gpu1',
          label: 'Pod de inferencia',
          sublabel: '1 GPU',
          kind: 'llm',
          x: 660,
          y: 120,
          tone: 'lavender',
          status: 'highlighted',
          inspector: {
            role: 'Sirve el modelo con una GPU reservada en sus recursos, igual que pediría CPU o memoria.',
            samplePayload: 'resources.limits: { nvidia.com/gpu: 1 }',
          },
        },
        { id: 'gpu2', label: 'Pod de inferencia', sublabel: '1 GPU', kind: 'llm', x: 660, y: 320, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'app', to: 'svc', type: 'request', label: 'Prompt' },
        { id: 'e2', from: 'svc', to: 'gpu1', type: 'request', label: 'Réplica A' },
        { id: 'e3', from: 'svc', to: 'gpu2', type: 'request', label: 'Réplica B' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e3', durationMs: 700, dwellMs: 380, parallelWithPrev: true },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'k8s-7',
      shortTitle: 'Seguridad y costo',
      tag: 'CLAVE',
      title: 'Seguridad y costo básicos: namespaces, menor privilegio y recursos ociosos',
      paragraphs: [
        'Un Namespace divide un clúster en espacios con nombre (por ejemplo, pagos y catálogo) para separar equipos o entornos, cada uno con sus permisos y cuotas. Ojo: por sí solo no aísla la red; por defecto, un Pod puede hablar con Pods de otro namespace hasta que lo restringes con políticas de red.',
        'Aplica el principio de menor privilegio: cada app recibe solo los permisos que necesita. Con RBAC, la cuenta de servicio de pagos lee sus propios secretos y nada más, y los contenedores corren sin root, como exige el perfil Restricted de los Pod Security Standards de Kubernetes. Si atacan un Pod, el daño queda acotado a su rincón.',
        'El costo se escapa por lo ocioso: requests infladas «por si acaso» que reservan nodos que nadie usa, entornos de prueba encendidos todo el fin de semana y un mínimo de réplicas del HPA demasiado alto. Compara cada cierto tiempo lo pedido con lo usado y ajústalo: es FinOps aplicado al clúster.',
      ],
      why: 'La configuración por defecto de Kubernetes prioriza que todo funcione, no que sea seguro: sin políticas, todos los Pods pueden hablarse entre sí y muchas imágenes corren como root. La seguridad hay que pedirla de forma explícita.',
      commonMistake:
        'Dar permisos de administrador del clúster a la cuenta del pipeline o de una app «para que funcione»: si se filtra esa credencial, el atacante controla todo el clúster. Empieza sin permisos y agrega solo los que cada error te pida.',
      hudPills: [
        { label: 'Permisos', value: 'Mínimos por namespace', tone: 'olive' },
        { label: 'Costo', value: 'Pedido ≈ usado', tone: 'amber' },
      ],
      changedNodeIds: ['k8sapi'],
      nodes: [
        { id: 'pagos', label: 'Pod pagos', sublabel: 'namespace pagos', kind: 'api', x: 150, y: 120, tone: 'blue', status: 'normal' },
        { id: 'catalogo', label: 'Pod catálogo', sublabel: 'namespace catálogo', kind: 'api', x: 150, y: 320, tone: 'coral', status: 'normal' },
        {
          id: 'k8sapi',
          label: 'API de Kubernetes',
          sublabel: 'RBAC',
          kind: 'service',
          x: 560,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'MENOR PRIVILEGIO',
          inspector: {
            role: 'Revisa cada petición contra los permisos de la cuenta de servicio y rechaza lo que no se concedió.',
            samplePayload: 'get secrets -n pagos → 403 Forbidden (catálogo)',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'pagos', to: 'k8sapi', type: 'response', label: 'Leer secreto propio' },
        { id: 'e2', from: 'catalogo', to: 'k8sapi', type: 'error', label: '403: no es suyo' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'fail' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'k8s-8',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'De la imagen al clúster que se cura solo',
      paragraphs: [
        'Cada pieza responde a un dolor concreto del primer paso.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes empaquetar los servicios de la tienda y dejar que el clúster los reinicie y los escale solo. Lo que falta: el clúster, la red y la base de datos se siguen creando a mano, a clics en una consola web. ¿Y si también quedaran escritos en archivos que se revisan, se repiten y se revierten?',
      },
      recapTable: {
        headers: ['Concepto', 'Qué resuelve', 'Fuente / dato'],
        rows: [
          ['Contenedor e imagen', 'Empaquetar app y dependencias en capas inmutables', 'Docker en PyCon (2013); OCI (2015)'],
          ['Imágenes seguras', 'Base mínima, varias etapas, USER sin root, versión fija o digest', 'Docker Docs, «Building best practices»'],
          ['Orquestador y reconciliación', 'Declaras el estado deseado y los controladores corrigen la diferencia', 'Kubernetes, primer commit 6 jun 2014, heredero de Borg'],
          ['Pod, Deployment, Service', 'Unidad desechable, N réplicas declaradas y dirección estable', 'Documentación oficial de Kubernetes'],
          ['Probes', 'liveness reinicia; readiness saca del tráfico', 'Docs de Kubernetes, probes'],
          ['Requests/limits y HPA', 'Reservar recursos y ajustar réplicas según el uso', 'Docs de Kubernetes: ciclo de 15 s por defecto'],
          ['Rolling update', 'Actualizar de a poco sin caída (25 % fuera, 25 % extra por defecto)', 'Docs de Kubernetes, «Deployments»'],
          ['Kubernetes para IA', '66 % de quienes hospedan IA generativa lo usa para la inferencia', 'CNCF Annual Survey 2025 (20 ene 2026)'],
          ['Namespaces y menor privilegio', 'Separar equipos, permisos mínimos con RBAC, sin root', 'Pod Security Standards, perfil Restricted'],
          ['Cuándo NO', 'Equipo pequeño o pocas apps: PaaS o funciones gestionadas', 'Costo fijo de operar un clúster'],
        ],
      },
      hudPills: [{ label: 'Filosofía', value: 'Declara lo que quieres; el clúster lo sostiene', tone: 'olive' }],
      nodes: [
        { id: 'img', label: 'Imagen OCI', sublabel: 'Inmutable', kind: 'storage', x: 175, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'k8s', label: 'Kubernetes', sublabel: 'Estado deseado', kind: 'lb', x: 525, y: 220, tone: 'blue', status: 'normal' },
      ],
      edges: [{ id: 'e1', from: 'img', to: 'k8s', type: 'response', label: 'Despliegue seguro' }],
      sequence: [{ edgeId: 'e1', durationMs: 820, dwellMs: 380, burst: 'ok' }],
    },
  ],
  references: [
    {
      title: '10 Years of Kubernetes',
      publisher: 'Kubernetes Blog',
      year: 2024,
      url: 'https://kubernetes.io/blog/2024/06/06/10-years-of-kubernetes/',
      confidence: 'media',
      note: 'Historia: Borg, Docker (2013) y primer commit (2014).',
    },
    {
      title: 'Building best practices',
      publisher: 'Docker Docs',
      year: 2026,
      url: 'https://docs.docker.com/build/building/best-practices/',
      confidence: 'alta',
      note: 'Multi-etapa, base mínima, digest y USER.',
    },
    {
      title: 'Liveness, Readiness, and Startup Probes',
      publisher: 'Kubernetes Docs',
      year: 2026,
      url: 'https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/',
      confidence: 'alta',
      note: 'Qué hace cada sonda.',
    },
    {
      title: 'Horizontal Pod Autoscaling',
      publisher: 'Kubernetes Docs',
      year: 2026,
      url: 'https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/',
      confidence: 'alta',
      note: 'Ciclo de 15 s y requests de CPU.',
    },
    {
      title: 'CNCF Annual Cloud Native Survey 2025 (anuncio)',
      publisher: 'Cloud Native Computing Foundation',
      year: 2026,
      url: 'https://www.cncf.io/announcements/2026/01/20/kubernetes-established-as-the-de-facto-operating-system-for-ai-as-production-use-hits-82-in-2025-cncf-annual-cloud-native-survey/',
      confidence: 'baja',
      note: 'Encuesta: 82 % usa Kubernetes en producción.',
    },
  ],
}

export default lesson
