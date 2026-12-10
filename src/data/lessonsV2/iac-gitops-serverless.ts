import type { Lesson } from '../types'

/**
 * Fuentes: ver `references` (visibles para el alumno).
 * También consultadas: Fowler, «SnowflakeServer» (2012); licencia de Terraform (BSL 1.1 desde 1.6) e IBM Newsroom
 * (27 feb 2025); cncf.io/projects/opentofu; Cloud Run docs (timeout); PostgreSQL docs (max_connections); CNCF Annual
 * Survey 2025 (20 ene 2026); Spotify Engineering (17 ago 2020); AWS, resumen del incidente de S3 (2017).
 */
const lesson: Lesson = {
  id: 'iac-gitops-serverless',
  moduleId: '08-despliegue',
  levelId: 3,
  orderInModule: 30,
  template: 'v2',
  title: 'Infraestructura como código, GitOps y serverless',
  summary:
    'De la consola a clics a la infraestructura versionada: IaC declarativa con plan y estado, GitOps con reconciliación continua, serverless con sus límites reales y la plataforma interna como producto.',
  durationMin: 15,
  difficulty: 'Intermedio',
  recommended4thSem: false,
  available: true,
  prerequisites: ['pruebas-y-cicd', 'contenedores-kubernetes'],
  introducesTerms: [
    'Configuration drift',
    'Infraestructura como Código',
    'Estado de IaC',
    'GitOps',
    'Serverless',
    'Arranque en frío',
    'Lock-in',
    'Carga cognitiva',
    'Platform engineering',
    'Golden path',
  ],
  relatedChallengeIds: ['audit-iac-rename-destroy', 'audit-serverless-conexion-bd', 'reto-az-sesiones', 'reto-load-shedding'],
  youWillLearn: [
    'Por qué la infraestructura hecha a mano deriva y cómo la IaC declarativa (plan → apply, estado con bloqueo, módulos) la vuelve repetible',
    'Qué es GitOps, por qué el modelo pull con reconciliación continua da auditoría y rollback por commit',
    'Qué ganas y qué pagas con serverless: pago por uso, arranque en frío, tiempos límite y conexiones a la BD',
    'Cuándo elegir funciones, contenedores gestionados u orquestador, y para qué sirve una plataforma interna con golden paths',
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
    title: 'Mini-misión: El pico que se resuelve con un pull request',
    goalText:
      'Black Friday: llegan 1,300 QPS mientras el agente GitOps renueva 1 nodo para aplicar un cambio (caída de 1 nodo). El módulo de IaC declara 1 réplica y sin caché. Logra 0% de errores, p95 < 80 ms y CPU de API ≤ 70%.',
    hint: 'En la vida real cambiarías dos líneas del código de infraestructura (réplicas y caché), revisarías el plan y GitOps lo aplicaría. Aquí: sube réplicas pensando en N+1, porque una está fuera, y activa la caché para que la BD no se sature.',
    initialSim: { qps: 1300, replicas: 1, cacheEnabled: false, cacheTtlSec: 60, nodeFailure: true, protocol: 'REST' },
    solutionHintPatch: { replicas: 4, cacheEnabled: true },
    evaluate: (params, res) => ({
      passed:
        params.nodeFailure &&
        params.qps >= 1300 &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 80 &&
        res.apiCpuPct <= 70,
      progressText: `Pico de ${params.qps} QPS con 1 nodo renovándose · p95: ${res.p95LatencyMs} ms · CPU API: ${res.apiCpuPct}% · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // -----------------------------------------------------------------------
    {
      id: 'iac-1',
      shortTitle: 'A clics',
      tag: 'PROBLEMA',
      title: 'Infraestructura hecha a clics: nadie sabe cómo se armó',
      paragraphs: [
        'Ya empaquetaste los servicios de la tienda y el clúster los cuida solo. Pero ¿quién creó ese clúster, la red y la base de datos? Así nace mucha infraestructura: alguien entra a la consola web del proveedor de nube, crea un servidor, abre un puerto en el firewall, ajusta la base de datos y guarda los pasos… en su memoria. Funciona, hasta que hay que repetirlo en otra región, en pre-producción o después de un desastre.',
        'Con el tiempo, cada arreglo urgente se hace a mano y los entornos se separan: pre-producción ya no se parece a producción y nadie sabe por qué. A esa divergencia silenciosa entre lo que crees que hay y lo que realmente hay se le llama Configuration drift (deriva de configuración).',
        'Tampoco hay auditoría: ¿quién abrió el puerto 5432 a internet, cuándo y por qué? La consola rara vez lo responde con claridad, y volver al estado anterior significa adivinar qué clics deshacer.',
      ],
      callout: {
        kind: 'idea',
        title: 'La meta',
        text: 'Que crear un entorno completo sea ejecutar código revisado, no seguir una lista de clics: repetible, auditable y reversible, igual que el despliegue de la aplicación en la lección de CI/CD.',
      },
      why: 'Martin Fowler describió en 2012 el «servidor copo de nieve» (snowflake server): uno mantenido con comandos sueltos, saltos entre pantallas y archivos editados a mano. Es único, y por eso difícil de reproducir y de copiar para hacer pruebas (martinfowler.com/bliki, 2012).',
      hudPills: [
        { label: 'Proceso', value: 'Clics sin registro', tone: 'coral' },
        { label: 'Entornos', value: 'Cada uno distinto', tone: 'amber' },
      ],
      changedNodeIds: ['staging'],
      nodes: [
        {
          id: 'ops',
          label: 'Consola web',
          sublabel: 'Clics a mano',
          kind: 'client',
          x: 130,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Panel del proveedor de nube donde una persona crea y modifica recursos sin dejar un registro revisable.',
            analogy: 'Remodelar una casa sin planos: funciona, pero nadie puede construir otra igual.',
          },
        },
        { id: 'prod', label: 'Producción', sublabel: 'Puerto 5432 abierto', kind: 'api', x: 520, y: 120, tone: 'blue', status: 'normal' },
        {
          id: 'staging',
          label: 'Pre-producción',
          sublabel: 'Ya no es igual',
          kind: 'api',
          x: 520,
          y: 320,
          tone: 'coral',
          status: 'hot',
          badge: 'DRIFT',
          inspector: {
            role: 'Debería ser una copia de producción, pero acumuló diferencias que nadie anotó.',
            samplePayload: 'prod: 3 réplicas, TLS 1.3 · staging: 1 réplica, TLS 1.2',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'ops', to: 'prod', type: 'request', label: 'Arreglo urgente' },
        { id: 'e2', from: 'ops', to: 'staging', type: 'error', label: 'Nadie lo repite', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 220 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'fail' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'iac-2',
      shortTitle: 'IaC',
      tag: 'TÉCNICA',
      title: 'Infraestructura como Código: describir el destino, no los clics',
      paragraphs: [
        'La Infraestructura como Código (IaC) define servidores, redes, bases de datos y permisos en archivos de texto que viven en Git y se revisan como cualquier otro código (Martin Fowler, «InfrastructureAsCode», 2016). Hay dos estilos: imperativo, una secuencia de órdenes («crea esto y luego aquello»), y declarativo, una descripción del resultado («quiero 3 réplicas y una BD de 50 GB»).',
        'Con el estilo declarativo, la herramienta calcula la diferencia entre lo que pides y lo que existe. Primero plan: muestra qué va a crear, cambiar o destruir, sin tocar nada. Luego apply: ejecuta solo esos cambios. Si aplicas dos veces el mismo código, la segunda vez no cambia nada.',
        'Para saber qué recurso real corresponde a cada bloque de código, la herramienta guarda un Estado de IaC (el archivo de estado). En equipo, ese estado vive en un almacenamiento remoto con bloqueo: si dos personas ejecutan apply a la vez, la segunda espera en lugar de pisar los cambios de la primera.',
        'Los módulos empaquetan piezas repetibles («un servicio web con su balanceador y sus alarmas») para reutilizarlas con parámetros. Las herramientas declarativas más usadas son Terraform y OpenTofu. En agosto de 2023, Terraform pasó de la licencia abierta MPL 2.0 a la Business Source License 1.1 (desde la versión 1.6), que prohíbe usarlo en ofertas que compitan con HashiCorp, hoy parte de IBM.',
        'En respuesta nació OpenTofu, una bifurcación compatible que sigue bajo MPL 2.0, gestionada por la Linux Foundation y aceptada en el sandbox de la CNCF en abril de 2025. Si solo despliegas tu propia infraestructura, ambas te sirven; la licencia pesa si tu producto compite con los servicios de HashiCorp.',
      ],
      infoCard: {
        title: 'Imperativo vs. declarativo',
        rows: [
          { label: 'Imperativo', value: 'Script de pasos · repetirlo duplica recursos', highlight: 'warn' },
          { label: 'Declarativo', value: 'Estado deseado · la herramienta calcula el diff', highlight: 'good' },
          { label: 'Flujo', value: 'plan (revisar) → apply (ejecutar)' },
        ],
      },
      why: 'Con la nube, crear un servidor pasó a ser una llamada a una API, y los equipos empezaron a manejar más recursos de los que podían cuidar a mano: los copos de nieve se multiplicaban. Fowler (2016) resume la respuesta: tratar la infraestructura como software, en archivos versionados y revisados, para recrearla igual cuantas veces haga falta.',
      whenNotToUse:
        'Para un experimento de una tarde que borrarás hoy, escribir módulos es excesivo. Pero en cuanto algo tenga usuarios o haya que repetirlo, pásalo a código: ambas herramientas pueden importar recursos que se crearon a mano.',
      commonMistake:
        'Guardar el archivo de estado en la laptop o subirlo a Git: se pierde, queda desactualizado frente al de tus compañeros y no tiene bloqueo. Usa desde el día uno un almacenamiento remoto con bloqueo.',
      hudPills: [
        { label: 'Fuente', value: 'Código revisado en Git', tone: 'olive' },
        { label: 'Flujo', value: 'plan → revisión → apply', tone: 'blue' },
      ],
      changedNodeIds: ['plan'],
      nodes: [
        { id: 'repo', label: 'Código IaC', sublabel: 'main.tf en Git', kind: 'client', x: 100, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'plan',
          label: 'tofu plan',
          sublabel: 'Calcula el diff',
          kind: 'service',
          x: 300,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: '+2 ~1 -0',
          inspector: {
            role: 'Compara el código con el estado y con la nube real, y lista qué crearía, cambiaría o destruiría antes de tocar nada.',
            samplePayload: 'Plan: 2 to add, 1 to change, 0 to destroy.',
          },
        },
        {
          id: 'state',
          label: 'Estado remoto',
          sublabel: 'Con bloqueo',
          kind: 'storage',
          x: 510,
          y: 120,
          tone: 'lavender',
          status: 'normal',
          inspector: {
            role: 'Archivo que relaciona cada bloque de código con su recurso real; el bloqueo impide dos apply simultáneos.',
          },
        },
        { id: 'cloud', label: 'Nube', sublabel: 'Recursos reales', kind: 'api', x: 670, y: 300, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'repo', to: 'plan', type: 'request', label: 'PR' },
        { id: 'e2', from: 'plan', to: 'state', type: 'event', label: 'Lee y bloquea' },
        { id: 'e3', from: 'state', to: 'cloud', type: 'response', label: 'apply', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 240 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 240 },
        { edgeId: 'e3', durationMs: 760, dwellMs: 380, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'iac-3',
      shortTitle: 'GitOps',
      tag: 'TÉCNICA',
      title: 'GitOps: Git manda y un agente reconcilia',
      paragraphs: [
        'GitOps lleva la idea un paso más allá: el repositorio Git es la fuente de verdad del estado deseado de todo el sistema, infraestructura y aplicaciones. Nadie aplica cambios a mano en producción: se abre un pull request, se revisa y se fusiona.',
        'Los principios de OpenGitOps (v1.0.0) son cuatro: el estado deseado es declarativo; está versionado y es inmutable, con historial completo; unos agentes de software (programas que vigilan el repositorio, nada que ver con los agentes de IA) lo obtienen automáticamente; y se reconcilia de forma continua: es el mismo bucle de reconciliación de Kubernetes, pero con Git como fuente del estado deseado.',
        'Es un modelo pull: un agente dentro del clúster de Kubernetes, como Argo CD o Flux (ambos proyectos graduados de la CNCF en 2022), lee Git y aplica. En el modelo push clásico, el pipeline de CI/CD empuja los cambios y necesita credenciales de producción; con pull, esas llaves no salen del clúster.',
        'La auditoría es el historial de Git (quién cambió qué, cuándo, por qué y quién lo aprobó) y el Rollback es revertir un commit. Si alguien cambia algo a mano, el agente detecta la deriva y la deshace.',
        'Es una práctica de equipos maduros: según la CNCF Annual Survey 2025, el 58 % de los «innovadores» usa principios GitOps de forma extensiva, frente al 23 % de los «adoptadores» (CNCF, enero de 2026).',
      ],
      why: 'Con el modelo push, cada sistema de CI guarda llaves con permiso de escritura en producción, y si alguien filtra el CI, alcanza producción. Además, un cambio manual posterior queda invisible. La reconciliación continua cierra ambas brechas: las llaves se quedan dentro y la deriva se corrige sola.',
      whenNotToUse:
        'Para una sola aplicación en una plataforma gestionada que ya despliega desde Git, montar y operar Argo CD es complejidad extra. GitOps rinde cuando hay muchos servicios, entornos o equipos que coordinar.',
      commonMistake:
        'Arreglar producción a mano durante un incidente y olvidar subir el cambio a Git: minutos después el agente lo revierte y el incidente vuelve. El arreglo de emergencia también es un commit, aunque sea pequeño y se revise después.',
      hudPills: [
        { label: 'Fuente de verdad', value: 'Repositorio Git', tone: 'olive' },
        { label: 'Volver atrás', value: 'git revert', tone: 'blue' },
      ],
      changedNodeIds: ['agent'],
      nodes: [
        { id: 'git', label: 'Repo Git', sublabel: 'Estado deseado', kind: 'service', x: 140, y: 220, tone: 'olive', status: 'normal' },
        { id: 'dev', label: 'PR aprobado', sublabel: 'Revisión + merge', kind: 'client', x: 420, y: 120, tone: 'amber', status: 'normal' },
        {
          id: 'agent',
          label: 'Agente GitOps',
          sublabel: 'Argo CD / Flux',
          kind: 'service',
          x: 420,
          y: 320,
          tone: 'lavender',
          status: 'highlighted',
          badge: 'SYNC',
          inspector: {
            role: 'Vive dentro del clúster, lee Git periódicamente y aplica lo necesario para que lo real coincida con lo declarado.',
            samplePayload: 'replicas: git=4, clúster=3 → corrige a 4',
          },
        },
        { id: 'cluster', label: 'Clúster', sublabel: 'Lo que corre', kind: 'api', x: 680, y: 220, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'dev', to: 'git', type: 'request', label: 'merge' },
        { id: 'e2', from: 'agent', to: 'git', type: 'event', label: 'Pull' },
        { id: 'e3', from: 'agent', to: 'cluster', type: 'response', label: 'Reconcilia' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e3', durationMs: 760, dwellMs: 380, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'iac-4',
      shortTitle: 'Serverless',
      tag: 'TÉCNICA',
      title: 'Serverless: pagar solo cuando hay peticiones',
      paragraphs: [
        'En Serverless no administras servidores: subes una función (AWS Lambda) o un contenedor (Google Cloud Run) y el proveedor crea instancias cuando llegan peticiones y las apaga cuando no hay. Pagas por petición y por tiempo de cómputo; sin tráfico, ese costo puede bajar a cero. Los servidores existen, pero no son tu problema.',
        'El precio de esa elasticidad es el Arranque en frío (cold start): si no hay una instancia lista, hay que crearla, cargar el runtime y ejecutar tu código de inicio antes de responder. AWS indica que suele afectar a menos del 1 % de las peticiones (AWS Compute Blog, 2025), pero ese pequeño grupo es justo el que se ve en la latencia de cola y tras periodos sin tráfico.',
        'Hay límites duros: desde noviembre de 2026, una función Lambda de eventos corre como máximo 30 minutos y una de tipo web, 15 (3 segundos por defecto); una petición a Cloud Run, 60 minutos (5 por defecto). Los trabajos largos van a colas con workers o a contenedores que no se apagan.',
        'El límite más traicionero es la BD: cada instancia abre sus propias conexiones. Lambda permite por defecto 1,000 ejecuciones concurrentes por región, y PostgreSQL trae por defecto max_connections = 100 (en Amazon RDS depende de la memoria de la instancia, con tope de 5,000). Un pico puede agotarlas en segundos. La salida es un intermediario que agrupa conexiones, como RDS Proxy, para que muchas funciones compartan pocas conexiones.',
      ],
      callout: {
        kind: 'warning',
        title: 'Mitigar el arranque en frío cuesta dinero',
        text: 'Instancias siempre calientes (Provisioned Concurrency en Lambda, instancias mínimas en Cloud Run) o SnapStart reducen la espera. Funcionan, pero vuelves a pagar por capacidad ociosa: es el mismo trade-off con otra perilla.',
      },
      why: 'Para un servicio pequeño, tener servidores encendidos todo el día significaba pagar y parchar máquinas que pasaban horas sin peticiones. AWS presentó Lambda en noviembre de 2014 para ejecutar código en respuesta a eventos sin administrar servidores y cobrar solo por el cómputo usado (AWS, 2014).',
      whenNotToUse:
        'Con tráfico alto y constante las 24 horas, pagar por invocación suele salir más caro que instancias encendidas que ya aprovechas. Y si cada milisegundo de la cola de latencia importa (pagos, juegos en tiempo real), los arranques en frío estorban.',
      hudPills: [
        { label: 'Costo', value: 'Por petición · ~0 sin tráfico', tone: 'olive' },
        { label: 'Riesgo', value: 'Arranque en frío + conexiones', tone: 'coral' },
      ],
      changedNodeIds: ['fn'],
      nodes: [
        { id: 'users', label: 'Usuarios', sublabel: 'Pico repentino', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'fn',
          label: 'Función',
          sublabel: '0 → 800 instancias',
          kind: 'service',
          x: 385,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'COLD START',
          inspector: {
            role: 'El proveedor crea instancias según la demanda; cada instancia nueva paga un arranque en frío y abre sus propias conexiones.',
            samplePayload: 'INIT (runtime + código de inicio) → INVOKE',
          },
        },
        { id: 'db', label: 'PostgreSQL', sublabel: '~100 conexiones', kind: 'db', x: 645, y: 220, tone: 'coral', status: 'hot', badge: 'SIN CONEXIONES' },
      ],
      edges: [
        { id: 'e1', from: 'users', to: 'fn', type: 'request', label: 'Peticiones' },
        { id: 'e2', from: 'fn', to: 'db', type: 'error', label: '800 conexiones' },
        { id: 'e3', from: 'fn', to: 'users', type: 'response', label: 'Lento en frío' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 640, dwellMs: 240, burst: 'fail' },
        { edgeId: 'e3', durationMs: 700, dwellMs: 380 },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'iac-5',
      shortTitle: 'Elegir',
      tag: 'CLAVE',
      title: '¿Funciones, contenedores gestionados u orquestador?',
      paragraphs: [
        'No hay ganador universal: es un dial entre «el proveedor decide por mí» y «yo controlo todo». Cuanto más control tienes, más trabajo operativo cargas y menos Lock-in sufres, es decir, menos te costaría mudarte a otro proveedor.',
        'Regla práctica: tráfico esporádico o por eventos (webhooks, procesar un archivo subido, tareas nocturnas) → funciones. Servicios HTTP con tráfico estable y un equipo pequeño → contenedores gestionados. Muchos servicios, necesidades especiales de red o hardware y un equipo capaz de operarlo → un orquestador como Kubernetes.',
      ],
      recapTable: {
        headers: ['Criterio', 'Funciones (Lambda)', 'Contenedores gestionados (Cloud Run)', 'Orquestador (Kubernetes)'],
        rows: [
          ['Costo', 'Por invocación; casi cero sin tráfico, caro si es alto y constante', 'Por recursos usados; puede escalar a cero', 'Pagas los nodos encendidos aunque estén ociosos'],
          ['Latencia', 'Arranques en frío en la cola', 'Arranques en frío al escalar desde cero', 'Estable: las réplicas ya están calientes'],
          ['Control', 'Mínimo: memoria, tiempo límite y runtime', 'Medio: tu imagen; el resto lo decide el proveedor', 'Total: red, almacenamiento, escalado y hardware'],
          ['Lock-in', 'Alto: eventos y permisos propios del proveedor', 'Medio: la imagen de contenedor es portable', 'Bajo: la misma API en cualquier nube'],
          ['Operación', 'Casi nula', 'Baja', 'Alta: actualizar y asegurar el clúster'],
        ],
      },
      why: 'Cada nueva forma de desplegar (máquinas virtuales, contenedores, funciones) quitó trabajo operativo a cambio de control, y ninguna reemplazó del todo a las anteriores. Muchos equipos eligieron por moda y luego pagaron la mudanza o la operación: por eso se decide con los criterios del caso, no con la herramienta más popular.',
      commonMistake:
        'Elegir Kubernetes «porque lo usan las grandes» para un equipo de tres personas con dos servicios: la operación del clúster se come el tiempo de producto. Empieza por lo más gestionado que cumpla tus requisitos y sube de nivel cuando un límite real te obligue.',
      hudPills: [
        { label: 'Más gestionado', value: 'Menos control, más lock-in', tone: 'amber' },
        { label: 'Más control', value: 'Más operación', tone: 'blue' },
      ],
      changedNodeIds: ['run'],
      nodes: [
        { id: 'fn', label: 'Funciones', sublabel: 'Por evento', kind: 'service', x: 140, y: 300, tone: 'olive', status: 'normal' },
        {
          id: 'run',
          label: 'Contenedores gestionados',
          sublabel: 'HTTP estable',
          kind: 'service',
          x: 395,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Ejecutan tu imagen de contenedor sin que administres nodos; buen punto medio para servicios HTTP.',
          },
        },
        { id: 'k8s', label: 'Orquestador', sublabel: 'Control total', kind: 'lb', x: 650, y: 140, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'fn', to: 'run', type: 'response', label: 'Más control' },
        { id: 'e2', from: 'run', to: 'k8s', type: 'response', label: 'Más control' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 900, dwellMs: 380 },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'iac-6',
      shortTitle: 'Plataforma',
      tag: 'SOLUCIÓN',
      title: 'Platform engineering: la plataforma interna como producto',
      paragraphs: [
        'Suma todo lo anterior: IaC, GitOps, pipelines, observabilidad, secretos, funciones o Kubernetes. Si cada equipo de producto debe dominarlo todo para publicar un servicio, la Carga cognitiva (el esfuerzo mental que exige una tarea antes de aportar valor) se come el tiempo de construir el producto.',
        'Team Topologies (Skelton y Pais, 2019) propone un equipo de plataforma cuyo trabajo principal es reducir esa carga a los equipos que entregan producto. El Platform engineering construye esa plataforma interna, y el CNCF Platforms White Paper (2023) insiste en tratarla como un producto: con usuarios, que son los desarrolladores, necesidades y métricas de adopción.',
        'Su pieza central es el Golden path (camino dorado): la ruta «con opinión y con soporte» para tareas comunes, como crear un servicio backend, con plantilla, pipeline, IaC y alarmas listas. Spotify lo describió en 2020 y aclaró que no es obligatorio: puedes salirte, pero pierdes el soporte.',
        'Backstage, creado en Spotify, liberado como código abierto en 2020 e incubado en la CNCF desde 2022, es un portal interno: un catálogo de servicios con dueño y documentación, más plantillas que crean un repositorio nuevo siguiendo el camino dorado.',
      ],
      why: 'En Spotify, con equipos autónomos y herramientas fragmentadas, la única forma de saber cómo hacer algo era preguntarle a un colega. Lo llamaron «desarrollo por rumores» y no escalaba a medida que la empresa crecía (Spotify Engineering, 2020).',
      whenNotToUse:
        'Con dos o tres equipos, una plataforma interna dedicada suele costar más de lo que ahorra: basta una plantilla, un pipeline compartido y un buen README. Team Topologies habla de la «plataforma viable más delgada»: empieza por ahí.',
      hudPills: [
        { label: 'Usuario', value: 'Equipos de desarrollo', tone: 'olive' },
        { label: 'Meta', value: 'Autoservicio con menos carga', tone: 'blue' },
      ],
      changedNodeIds: ['portal'],
      nodes: [
        { id: 'team', label: 'Equipo de producto', sublabel: 'Quiere un servicio', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'portal',
          label: 'Portal interno',
          sublabel: 'Backstage',
          kind: 'service',
          x: 385,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'GOLDEN PATH',
          inspector: {
            role: 'Catálogo de servicios y plantillas de autoservicio; crea el repositorio con todo lo necesario ya conectado.',
            samplePayload: 'Plantilla «servicio-backend»: repo + pipeline + IaC + alarmas',
          },
        },
        { id: 'platform', label: 'Plataforma', sublabel: 'IaC + GitOps + métricas', kind: 'service', x: 645, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'team', to: 'portal', type: 'request', label: 'Crear servicio' },
        { id: 'e2', from: 'portal', to: 'platform', type: 'event', label: 'Plantilla' },
        { id: 'e3', from: 'portal', to: 'team', type: 'response', label: 'Repo listo' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 640, dwellMs: 200 },
        { edgeId: 'e3', durationMs: 700, dwellMs: 380, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'iac-7',
      shortTitle: 'Límites',
      tag: 'CLAVE',
      title: 'Cuando la automatización se vuelve en tu contra',
      paragraphs: [
        'La plataforma que nadie usa: un equipo pasa un año construyendo el portal perfecto sin hablar con sus usuarios y luego lo vuelve obligatorio. El white paper de la CNCF advierte que una plataforma desconectada de las necesidades reales encuentra resistencia; mide adopción y satisfacción, no cantidad de funciones.',
        'IaC sin revisión: el código de infraestructura tiene un radio de impacto enorme. Un apply sin leer el plan puede reemplazar una BD (destruirla y crearla vacía) por un cambio que parecía inocente, como renombrarla. Exige revisión humana del plan en cada PR y marca los recursos con datos con prevent_destroy.',
        'Secretos en el estado: la documentación de Terraform advierte que el archivo de estado guarda en texto plano los valores sensibles, como la contraseña de la BD, aunque los marques como sensitive. Guárdalo en un almacenamiento remoto cifrado y con acceso restringido. OpenTofu 1.7 (2024) añadió cifrado del estado, y Terraform 1.11, argumentos de solo escritura que no se guardan.',
      ],
      why: 'En febrero de 2017, un comando de mantenimiento de Amazon S3 con un parámetro mal escrito retiró más servidores de los previstos y dejó el servicio caído durante horas en la región US-EAST-1 (AWS, resumen del incidente, 2017). La automatización amplifica los errores igual que los aciertos: por eso se revisa el plan y se limita lo que un cambio puede destruir.',
      commonMistake:
        'Tratar el código de infraestructura como «solo configuración» y aprobar PRs sin leer el plan. Un «destroy and then create» sobre la BD de producción ocupa en el diff lo mismo que cambiar una etiqueta.',
      hudPills: [
        { label: 'Plataforma', value: 'Medir adopción', tone: 'amber' },
        { label: 'Estado', value: 'Cifrado y acceso mínimo', tone: 'coral' },
      ],
      changedNodeIds: ['db'],
      nodes: [
        { id: 'plan', label: 'Plan sin revisar', sublabel: 'Renombrar la BD', kind: 'service', x: 145, y: 120, tone: 'coral', status: 'hot' },
        {
          id: 'state',
          label: 'Archivo de estado',
          sublabel: 'Contraseña legible',
          kind: 'storage',
          x: 145,
          y: 320,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Contiene identificadores y, a veces, secretos en texto plano: trátalo como un dato sensible.',
            samplePayload: '"password": "s3cr3t-prod"',
          },
        },
        {
          id: 'db',
          label: 'BD de producción',
          sublabel: 'Destruir y recrear',
          kind: 'db',
          x: 560,
          y: 220,
          tone: 'lavender',
          status: 'hot',
          badge: 'DESTROY',
          inspector: {
            role: 'Recurso con datos: un reemplazo la recrea vacía. Protégelo y exige revisar el plan.',
            samplePayload: '-/+ resource "aws_db_instance" "main" # forces replacement',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'plan', to: 'db', type: 'error', label: 'Reemplaza' },
        { id: 'e2', from: 'state', to: 'db', type: 'event', label: 'Credenciales', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, parallelWithPrev: true },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'iac-8',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Infraestructura que se revisa, se repite y se revierte',
      paragraphs: ['Cada pieza responde a un dolor distinto, y cada una tiene su precio:'],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes crear, cambiar y revertir toda la infraestructura de la tienda con commits revisados. Lo que falta: que no cueste ni consuma más de lo necesario. Los usuarios crecen poco y la factura de la nube crece mucho: ¿dónde se va el dinero y cuánta energía se gasta en máquinas que no hacen nada?',
      },
      recapTable: {
        headers: ['Técnica', 'Qué resuelve', 'Límite o trade-off'],
        rows: [
          ['Infraestructura como Código', 'Entornos repetibles y auditables, sin deriva de configuración (Fowler, 2016)', 'El estado puede guardar secretos en texto plano: cífralo y restringe el acceso'],
          ['plan → apply + estado con bloqueo', 'Ver el cambio antes de hacerlo y evitar dos apply a la vez', 'Un plan sin revisar puede destruir una BD'],
          ['Terraform / OpenTofu', 'IaC declarativa con módulos reutilizables', 'Terraform: BSL 1.1 desde ago. 2023; OpenTofu: MPL 2.0, Linux Foundation'],
          ['GitOps', 'Git como fuente de verdad, reconciliación pull y rollback por commit (OpenGitOps v1.0.0)', 'Práctica de equipos maduros: 58 % de innovadores vs. 23 % de adoptadores (CNCF Annual Survey 2025)'],
          ['Serverless', 'Pago por uso y ningún servidor que administrar', 'Arranque en frío, tiempo límite (Lambda 15–30 min según tipo, Cloud Run 60 min; 2026) y conexiones a la BD'],
          ['Contenedores u orquestador', 'Latencia estable y más control', 'Más operación y pago por capacidad ociosa'],
          ['Platform engineering', 'Golden paths y un portal (Backstage) que bajan la carga cognitiva (Team Topologies, 2019)', 'Sin enfoque de producto, nadie la usa (CNCF Platforms White Paper, 2023)'],
        ],
      },
      hudPills: [{ label: 'Filosofía', value: 'Todo cambio es un commit revisado', tone: 'olive' }],
      nodes: [
        { id: 'git', label: 'Git + IaC', sublabel: 'Revisado y versionado', kind: 'service', x: 175, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'prod', label: 'Producción', sublabel: 'Reconciliada', kind: 'lb', x: 525, y: 220, tone: 'blue', status: 'normal' },
      ],
      edges: [{ id: 'e1', from: 'git', to: 'prod', type: 'response', label: 'GitOps' }],
      sequence: [{ edgeId: 'e1', durationMs: 820, dwellMs: 380, burst: 'ok' }],
    },
  ],
  references: [
    {
      title: 'InfrastructureAsCode',
      publisher: 'Martin Fowler',
      year: 2016,
      url: 'https://martinfowler.com/bliki/InfrastructureAsCode.html',
      confidence: 'media',
      note: 'Definición de IaC.',
    },
    {
      title: 'Manage sensitive data in your configuration',
      publisher: 'HashiCorp, Terraform Docs',
      year: 2026,
      url: 'https://developer.hashicorp.com/terraform/language/manage-sensitive-data',
      confidence: 'alta',
      note: 'Secretos en texto plano en el estado.',
    },
    {
      title: 'OpenGitOps Principles v1.0.0',
      publisher: 'OpenGitOps (CNCF)',
      year: 2021,
      url: 'https://opengitops.dev/',
      confidence: 'alta',
      note: 'Los cuatro principios de GitOps.',
    },
    {
      title: 'Announcing 30-minute timeout for on-demand AWS Lambda Event Functions',
      publisher: 'AWS Compute Blog',
      year: 2026,
      url: 'https://aws.amazon.com/blogs/compute/announcing-30-minute-timeout-for-on-demand-aws-lambda-event-functions/',
      confidence: 'media',
      note: 'Límites de tiempo de Lambda.',
    },
    {
      title: 'Announcing a white paper on platforms for cloud native computing',
      publisher: 'CNCF TAG App Delivery',
      year: 2023,
      url: 'https://www.cncf.io/blog/2023/04/11/announcing-a-white-paper-on-platforms-for-cloud-native-computing/',
      confidence: 'media',
      note: 'Plataforma como producto; medir adopción.',
    },
  ],
}

export default lesson
