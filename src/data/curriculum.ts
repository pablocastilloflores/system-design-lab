import { LEVEL_2_LESSONS } from './lessonsLevel2'
import { MODERN_2026_LESSONS } from './lessonsModern2026'
import { V2_LESSONS } from './lessonsV2'
import type { CourseLevel, CourseModule, Lesson } from './types'

export const COURSE_LEVELS: CourseLevel[] = [
  {
    id: 1,
    badge: 'Nivel 1 · Base',
    title: 'Fundamentos y Comunicación',
    subtitle:
      'Entiende en términos sencillos cómo viaja una petición desde cualquier cliente (web, app móvil, CLI u otro servicio) hasta la base de datos y cómo conversan los servicios entre sí.',
    recommendedNote: 'Ideal para empezar en 4.º semestre',
    moduleIds: ['01-fundamentos', '02-comunicacion'],
  },
  {
    id: 2,
    badge: 'Nivel 2 · Escala y Datos',
    title: 'Escalado y Almacenamiento',
    subtitle:
      'Aprende a soportar miles de usuarios con balanceadores, caché, CDN, índices SQL/NoSQL, replicación, sharding y consenso.',
    recommendedNote: 'Prioriza Balanceo, Caché y SQL/NoSQL',
    moduleIds: ['03-escalado', '04-almacenamiento'],
  },
  {
    id: 3,
    badge: 'Nivel 3 · Producción',
    title: 'Fiabilidad, Arquitectura, Seguridad y CI/CD',
    subtitle:
      'Protege tu sistema contra picos de tráfico, fallos en cascada, caídas de región, ataques de autenticación y despliegues riesgosos, y coordina varios servicios sin perder datos.',
    recommendedNote: 'Enfócate en Seguridad y CI/CD primero',
    moduleIds: ['05-fiabilidad', '06-arquitectura', '07-seguridad', '08-despliegue'],
  },
  {
    id: 4,
    badge: 'Nivel 4 · Sistemas Completos',
    title: 'HLD, LLD y 5 Casos Reales',
    subtitle:
      'Combina todas las piezas para diseñar desde cero: Acortador de URLs, Chat en tiempo real, Reservas (2 compradores, 1 asiento), News Feed y Asistente RAG.',
    recommendedNote: 'Para cuando domines Niveles 1 y 2',
    moduleIds: ['09-sistemas-completos'],
  },
]

export const COURSE_MODULES: CourseModule[] = [
  {
    id: '01-fundamentos',
    number: '01',
    levelId: 1,
    title: 'Fundamentos',
    shortDesc: 'Viaje de una petición, latencia p95 y estimaciones rápidas.',
    color: 'amber',
    recommended4thSem: true,
  },
  {
    id: '02-comunicacion',
    number: '02',
    levelId: 1,
    title: 'Comunicación',
    shortDesc: 'REST, gRPC, GraphQL, WebSockets, API Gateway y versionado, HTTP/3 (QUIC) y Edge.',
    color: 'blue',
    recommended4thSem: true,
  },
  {
    id: '03-escalado',
    number: '03',
    levelId: 2,
    title: 'Escalado',
    shortDesc: 'Balanceo de carga, servicios sin estado, caché y CDN.',
    color: 'olive',
    recommended4thSem: true,
  },
  {
    id: '04-almacenamiento',
    number: '04',
    levelId: 2,
    title: 'Almacenamiento',
    shortDesc: 'SQL, 4 NoSQL, B-Tree, concurrencia, sharding, consenso (Quórum, Raft), Object Storage y FTS.',
    color: 'lavender',
    recommended4thSem: true,
  },
  {
    id: '05-fiabilidad',
    number: '05',
    levelId: 3,
    title: 'Fiabilidad',
    shortDesc: 'Rate limiting, reintentos, Circuit Breaker, Load Shedding, Multi-región/DR (RPO, RTO) y OpenTelemetry.',
    color: 'coral',
    recommended4thSem: false,
  },
  {
    id: '06-arquitectura',
    number: '06',
    levelId: 3,
    title: 'Arquitectura',
    shortDesc: 'Monolito modular, colas, Outbox/CDC, Sagas, RAG, FinOps y agentes de IA con MCP.',
    color: 'blue',
    recommended4thSem: false,
  },
  {
    id: '07-seguridad',
    number: '07',
    levelId: 3,
    title: 'Seguridad',
    shortDesc: 'Argon2id, OAuth/OIDC + PKCE, RBAC/ABAC, mTLS, OWASP Top 10:2025, SBOM/SLSA y post-cuántica.',
    color: 'olive',
    recommended4thSem: true,
  },
  {
    id: '08-despliegue',
    number: '08',
    levelId: 3,
    title: 'Despliegue',
    shortDesc: 'CI/CD, Blue/Green, Canary, contenedores y Kubernetes, IaC, GitOps y Serverless.',
    color: 'amber',
    recommended4thSem: true,
  },
  {
    id: '09-sistemas-completos',
    number: '09',
    levelId: 4,
    title: 'Sistemas Completos',
    shortDesc: '5 casos HLD+LLD: URLs, Chat, Reservas, Feed y RAG en producción.',
    color: 'lavender',
    recommended4thSem: false,
  },
]

const LESSONS_IN_FILE_ORDER: Lesson[] = [
  // =========================================================================
  // MÓDULO 01 · FUNDAMENTOS (3 lecciones animadas completas)
  // =========================================================================
  {
    id: 'como-viaja-una-peticion',
    moduleId: '01-fundamentos',
    levelId: 1,
    title: 'Cómo viaja una petición',
    summary:
      'Todo lo que ocurre en menos de 200 milisegundos desde que haces clic en un botón hasta que ves la respuesta en pantalla.',
    durationMin: 6,
    difficulty: 'Principiante',
    recommended4thSem: true,
    available: true,
    relatedChallengeIds: ['reto-cache-stampede'],
    youWillLearn: [
      'Qué papel cumple el DNS (la agenda telefónica de internet)',
      'Cómo llega una petición a tu servidor API y consulta la base de datos',
      'Por qué cada salto suma milisegundos de latencia',
      'Cómo una caché evita golpear la base de datos en lecturas repetidas',
    ],
    defaultSim: {
      qps: 350,
      replicas: 2,
      cacheEnabled: false,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'REST',
    },
    mission: {
      title: 'Mini-misión: Salva la Base de Datos',
      goalText: 'Con 1,100 QPS, logra bajar la latencia p95 por debajo de 85 ms y la CPU de la BD a 35% o menos.',
      hint: 'Abre el Simulador What-If y enciende la Caché Redis.',
      initialSim: { qps: 1100, replicas: 3, cacheEnabled: false, cacheTtlSec: 120, nodeFailure: false, protocol: 'REST' },
      evaluate: (_params, res) => ({
        passed: res.p95LatencyMs < 85 && res.dbCpuPct <= 35 && res.errorRatePct === 0,
        progressText: `Actual: p95 ${res.p95LatencyMs} ms · CPU BD ${res.dbCpuPct}%`,
      }),
    },
    steps: [
      {
        id: 'req-1',
        shortTitle: 'El inicio',
        tag: 'CONTEXTO',
        title: 'Todo empieza con una petición de un cliente',
        paragraphs: [
          'Imagina que abres una web o app de comida y pides "Ver menú", o que otro servidor consulta tu API de forma automática. Un cliente puede ser un navegador en PC, una app móvil, una terminal (CLI), un dispositivo IoT o incluso otro servicio backend.',
          'Antes de hablar con el servidor correcto, ese cliente necesita resolver una cosa básica: ¿cuál es la dirección IP exacta de "api.comida.com"?',
        ],
        callout: {
          kind: 'idea',
          title: 'Idea clave',
          text: 'Una petición de red es como enviar una carta certificada: sin importar desde qué dispositivo o programa salga, primero necesita la dirección exacta, viaja por la red, un servidor la procesa y devuelve una respuesta.',
        },
        hudPills: [
          { label: 'Paso actual', value: 'Origen · Cliente', tone: 'amber' },
          { label: 'Saltos activos', value: '1 / 4', tone: 'neutral' },
          { label: 'Latencia típica', value: '~5 ms', tone: 'olive' },
        ],
        diagramNote: 'Haz clic en Cliente o en cualquier bloque para inspeccionar su rol',
        changedNodeIds: ['client'],
        nodes: [
          {
            id: 'client',
            label: 'Cliente',
            sublabel: 'Web / App / Servicio',
            kind: 'client',
            x: 130,
            y: 230,
            tone: 'amber',
            status: 'highlighted',
            inspector: {
              role: 'Prepara una petición HTTP hacia api.comida.com al tocar el botón.',
              analogy: 'Tú eligiendo qué plato pedir desde tu mesa.',
              samplePayload: 'GET /api/menu HTTP/2',
            },
          },
          { id: 'dns', label: 'DNS', sublabel: 'Agenda de IPs', kind: 'dns', x: 310, y: 110, tone: 'blue', status: 'dimmed' },
          { id: 'api', label: 'Servidor API', sublabel: 'Lógica de negocio', kind: 'api', x: 470, y: 230, tone: 'olive', status: 'dimmed' },
          { id: 'db', label: 'Base de Datos', sublabel: 'PostgreSQL', kind: 'db', x: 645, y: 150, tone: 'lavender', status: 'dimmed' },
        ],
        edges: [],
      },
      {
        id: 'req-2',
        shortTitle: 'DNS',
        tag: 'TÉCNICA',
        title: 'DNS: la agenda telefónica de internet',
        paragraphs: [
          'Los humanos recordamos nombres fáciles como "api.comida.com", pero las computadoras solo entienden direcciones numéricas (IPs como 34.120.18.9).',
          'Tu dispositivo pregunta al servidor DNS cuál es la IP. Una vez que recibe el número, lo guarda en memoria por unos minutos para no volver a preguntar en el siguiente clic.',
        ],
        whatChanged: [{ type: '+', text: 'Consulta DNS: traduce api.comida.com → 34.120.18.9' }],
        hudPills: [
          { label: 'Resolución DNS', value: '15–30 ms (1.ª vez)', tone: 'blue' },
          { label: 'En caché DNS', value: '< 1 ms', tone: 'olive' },
          { label: 'Protocolo', value: 'UDP / DoH', tone: 'neutral' },
        ],
        diagramNote: '1. Cliente pregunta → 2. DNS responde con la IP exacta',
        changedNodeIds: ['dns'],
        nodes: [
          {
            id: 'client',
            label: 'Cliente',
            sublabel: 'Navegador / App',
            kind: 'client',
            x: 130,
            y: 235,
            tone: 'amber',
            status: 'normal',
            inspector: {
              role: 'Pregunta al resolver DNS qué IP corresponde a api.comida.com.',
              samplePayload: 'DNS Query A api.comida.com',
            },
          },
          {
            id: 'dns',
            label: 'DNS',
            sublabel: '34.120.18.9',
            kind: 'dns',
            x: 345,
            y: 110,
            tone: 'blue',
            status: 'highlighted',
            badge: 'IP OK',
            inspector: {
              role: 'Devuelve la IP pública del servidor y su tiempo de vida (TTL).',
              analogy: 'Buscar el número de teléfono de un restaurante en tus contactos.',
              samplePayload: 'A 34.120.18.9 (TTL 300s)',
            },
          },
          { id: 'api', label: 'Servidor API', sublabel: 'Lógica de negocio', kind: 'api', x: 500, y: 235, tone: 'olive', status: 'dimmed' },
          { id: 'db', label: 'Base de Datos', sublabel: 'PostgreSQL', kind: 'db', x: 660, y: 155, tone: 'lavender', status: 'dimmed' },
        ],
        edges: [
          { id: 'e-c-dns', from: 'client', to: 'dns', type: 'request', label: '¿IP?' },
          { id: 'e-dns-c', from: 'dns', to: 'client', type: 'response', label: '34.120.18.9' },
        ],
        sequence: [
          { edgeId: 'e-c-dns', durationMs: 850, dwellMs: 320 },
          { edgeId: 'e-dns-c', durationMs: 850, dwellMs: 420, burst: 'ok' },
        ],
      },
      {
        id: 'req-3',
        shortTitle: 'API y TLS',
        tag: 'SOLUCIÓN',
        title: 'Conexión segura (HTTPS) hasta tu Servidor API',
        paragraphs: [
          'Con la IP en mano, el cliente abre una conexión segura usando HTTPS y cifrado TLS con tu servidor. Así nadie en un Wi-Fi público puede leer contraseñas ni tarjetas.',
          'El Servidor API recibe GET /menu, valida tu sesión y decide qué datos necesita buscar para armar la respuesta JSON.',
        ],
        callout: {
          kind: 'idea',
          title: '¿Por qué importa?',
          text: 'Abrir una conexión nueva cuesta varios viajes ida y vuelta. Por eso HTTP/2 reutiliza la misma conexión para múltiples peticiones.',
        },
        whatChanged: [{ type: '+', text: 'Túnel cifrado HTTPS hacia el Servidor API' }],
        hudPills: [
          { label: 'Seguridad', value: 'TLS 1.3 cifrado', tone: 'olive' },
          { label: 'Ruta', value: 'GET /api/menu', tone: 'amber' },
          { label: 'Tiempo red', value: '~22 ms', tone: 'neutral' },
        ],
        changedNodeIds: ['api'],
        nodes: [
          { id: 'client', label: 'Cliente', sublabel: 'HTTPS GET /menu', kind: 'client', x: 135, y: 235, tone: 'amber', status: 'normal' },
          { id: 'dns', label: 'DNS', sublabel: 'IP en caché', kind: 'dns', x: 315, y: 105, tone: 'blue', status: 'dimmed' },
          {
            id: 'api',
            label: 'Servidor API',
            sublabel: 'Node / Go / Python',
            kind: 'api',
            x: 475,
            y: 235,
            tone: 'olive',
            status: 'highlighted',
            badge: 'TLS 1.3',
            inspector: {
              role: 'Descifra la petición HTTPS, verifica el token y ejecuta la ruta /menu.',
              samplePayload: 'GET /api/menu · Authorization: Bearer ...',
            },
          },
          { id: 'db', label: 'Base de Datos', sublabel: 'PostgreSQL', kind: 'db', x: 650, y: 155, tone: 'lavender', status: 'dimmed' },
        ],
        edges: [{ id: 'e-c-api', from: 'client', to: 'api', type: 'request', label: 'HTTPS GET' }],
        sequence: [{ edgeId: 'e-c-api', durationMs: 1050, dwellMs: 420, burst: 'ok' }],
      },
      {
        id: 'req-4',
        shortTitle: 'Base de Datos',
        tag: 'PROBLEMA',
        title: 'El servidor consulta la Base de Datos',
        paragraphs: [
          'El servidor API casi nunca guarda los datos permanentes en su propia memoria: los pide a la Base de Datos (por ejemplo, SELECT * FROM platos WHERE activo = true).',
          'Si llegan 10 usuarios a la vez, todo va perfecto. Pero si llegan 2,000 usuarios pidiendo el mismo menú al mismo segundo, la base de datos lee disco una y otra vez y se convierte en el primer cuello de botella.',
        ],
        callout: {
          kind: 'warning',
          title: '¡Cuidado!',
          text: 'La base de datos suele ser el componente más caro y difícil de escalar. Evita golpearla con consultas idénticas repetidas.',
        },
        whatChanged: [
          { type: '+', text: 'Consulta SQL desde API hacia PostgreSQL' },
          { type: '+', text: 'Respuesta JSON de regreso al Cliente' },
        ],
        hudPills: [
          { label: 'Consulta SQL', value: '18–45 ms', tone: 'lavender' },
          { label: 'Riesgo', value: 'BD saturada en picos', tone: 'coral' },
          { label: 'Lecturas repetidas', value: '100% van a disco', tone: 'amber' },
        ],
        changedNodeIds: ['db'],
        nodes: [
          { id: 'client', label: 'Cliente', sublabel: 'Recibe JSON', kind: 'client', x: 130, y: 225, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'Servidor API', sublabel: 'Orquesta consulta', kind: 'api', x: 390, y: 225, tone: 'blue', status: 'normal' },
          {
            id: 'db',
            label: 'Base de Datos',
            sublabel: 'Disco · SQL',
            kind: 'db',
            x: 645,
            y: 225,
            tone: 'lavender',
            status: 'hot',
            badge: 'DISCO SQL',
            inspector: {
              role: 'Ejecuta la consulta SQL leyendo páginas en disco SSD.',
              samplePayload: 'SELECT id, nombre, precio FROM platos;',
            },
          },
        ],
        edges: [
          { id: 'e-c-api', from: 'client', to: 'api', type: 'request', label: 'GET /menu' },
          { id: 'e-api-db', from: 'api', to: 'db', type: 'request', label: 'SELECT' },
          { id: 'e-db-api', from: 'db', to: 'api', type: 'response', label: 'Filas SQL' },
          { id: 'e-api-c', from: 'api', to: 'client', type: 'response', label: '200 JSON' },
        ],
        sequence: [
          { edgeId: 'e-c-api', durationMs: 820, dwellMs: 220 },
          { edgeId: 'e-api-db', durationMs: 820, dwellMs: 360 },
          { edgeId: 'e-db-api', durationMs: 780, dwellMs: 200 },
          { edgeId: 'e-api-c', durationMs: 820, dwellMs: 420, burst: 'ok' },
        ],
        simPreset: { qps: 1100, replicas: 2, cacheEnabled: false },
      },
      {
        id: 'req-5',
        shortTitle: 'Con Caché',
        tag: 'SOLUCIÓN',
        title: 'El atajo inteligente: Caché en memoria (Redis)',
        paragraphs: [
          'En lugar de molestar a la base de datos cada vez que alguien pide el menú, guardamos una copia temporal en memoria RAM usando Redis con un TTL de 60 segundos.',
          'Ahora 9 de cada 10 peticiones encuentran el menú en Redis en ~2 milisegundos. ¡Abre el Simulador "What-If" aquí abajo y enciende o apaga la caché para ver caer la CPU de la BD en vivo!',
        ],
        whatChanged: [
          { type: '+', text: 'Caché Redis en memoria (lecturas en ~2 ms)' },
          { type: '-', text: 'Carga repetitiva sobre la Base de Datos (−80%)' },
        ],
        hudPills: [
          { label: 'Cache Hit', value: '~80% en RAM', tone: 'olive' },
          { label: 'Lectura Redis', value: '2 ms', tone: 'olive' },
          { label: 'Alivio en BD', value: '−80% consultas', tone: 'blue' },
        ],
        diagramNote: '9 de cada 10 lecturas rebotan en verde desde Redis sin tocar la BD',
        changedNodeIds: ['cache'],
        nodes: [
          { id: 'client', label: 'Cliente', sublabel: 'Respuesta veloz', kind: 'client', x: 115, y: 230, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'Servidor API', sublabel: 'Revisa caché 1.º', kind: 'api', x: 350, y: 230, tone: 'blue', status: 'normal' },
          {
            id: 'cache',
            label: 'Caché Redis',
            sublabel: 'RAM · 2 ms',
            kind: 'cache',
            x: 560,
            y: 115,
            tone: 'olive',
            status: 'highlighted',
            badge: 'HIT RAM',
            inspector: {
              role: 'Devuelve el menú serializado directo desde RAM sin tocar la base de datos.',
              samplePayload: 'GET menu:v1 → HIT (TTL 60s)',
            },
          },
          { id: 'db', label: 'Base de Datos', sublabel: 'Solo misses', kind: 'db', x: 635, y: 285, tone: 'lavender', status: 'dimmed' },
        ],
        edges: [
          { id: 'e-c-api', from: 'client', to: 'api', type: 'request', label: 'GET /menu' },
          { id: 'e-api-cache', from: 'api', to: 'cache', type: 'request', label: '¿Existe?' },
          { id: 'e-cache-api', from: 'cache', to: 'api', type: 'response', label: 'HIT 2 ms' },
          { id: 'e-api-db', from: 'api', to: 'db', type: 'event', label: 'Solo si miss', dashed: true },
          { id: 'e-api-c', from: 'api', to: 'client', type: 'response', label: '200 JSON' },
        ],
        sequence: [
          { edgeId: 'e-c-api', durationMs: 760, dwellMs: 180 },
          { edgeId: 'e-api-cache', durationMs: 680, dwellMs: 180 },
          { edgeId: 'e-cache-api', durationMs: 680, dwellMs: 160, burst: 'ok' },
          { edgeId: 'e-api-c', durationMs: 760, dwellMs: 420, burst: 'ok' },
        ],
        simPreset: { qps: 1100, replicas: 2, cacheEnabled: true, cacheTtlSec: 120 },
      },
      {
        id: 'req-6',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: 'El mapa completo de una petición',
        paragraphs: [
          'Cada vez que diseñes un sistema o revises código generado por IA, pregúntate cuántos saltos de red da una petición y si está tocando disco innecesariamente.',
        ],
        recapTable: {
          headers: ['Componente', '¿Qué hace en simple?', 'Tiempo típico'],
          rows: [
            ['DNS', 'Traduce el dominio a una dirección IP', '1–25 ms'],
            ['Servidor API', 'Aplica reglas de negocio y valida permisos', '5–20 ms'],
            ['Caché (Redis)', 'Devuelve datos frecuentes directo de RAM', '1–3 ms'],
            ['Base de Datos', 'Guarda y consulta datos permanentes en disco', '15–60 ms'],
          ],
        },
        hudPills: [
          { label: 'Meta saludable', value: 'p95 < 100 ms', tone: 'olive' },
          { label: 'Regla de oro', value: 'Menos saltos = más velocidad', tone: 'amber' },
        ],
        nodes: [
          { id: 'client', label: 'Cliente', sublabel: 'App / Web', kind: 'client', x: 105, y: 230, tone: 'amber', status: 'normal' },
          { id: 'lb', label: 'Balanceador', sublabel: 'Reparte carga', kind: 'lb', x: 270, y: 180, tone: 'olive', status: 'normal' },
          { id: 'api', label: 'Servidores API', sublabel: '×2 réplicas', kind: 'api', x: 445, y: 230, tone: 'blue', status: 'normal' },
          { id: 'cache', label: 'Caché Redis', sublabel: 'RAM rápida', kind: 'cache', x: 615, y: 110, tone: 'olive', status: 'highlighted' },
          { id: 'db', label: 'Base de Datos', sublabel: 'Fuente de verdad', kind: 'db', x: 650, y: 280, tone: 'lavender', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'lb', type: 'request' },
          { id: 'e2', from: 'lb', to: 'api', type: 'request' },
          { id: 'e3', from: 'api', to: 'cache', type: 'response' },
          { id: 'e4', from: 'api', to: 'db', type: 'event', dashed: true },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 650, dwellMs: 160 },
          { edgeId: 'e3', durationMs: 650, dwellMs: 260, burst: 'ok' },
          { edgeId: 'e4', durationMs: 700, dwellMs: 260, parallelWithPrev: true },
        ],
      },
    ],
  },

  {
    id: 'latencia-y-rendimiento',
    moduleId: '01-fundamentos',
    levelId: 1,
    title: 'Latencia, Throughput y p95',
    summary:
      'Por qué el tiempo promedio engaña, qué significa realmente p95 y cómo se disparan las colas cuando el servidor se acerca al 90% de uso.',
    durationMin: 7,
    difficulty: 'Principiante',
    recommended4thSem: true,
    available: true,
    relatedChallengeIds: ['reto-load-shedding'],
    youWillLearn: [
      'La diferencia entre latencia (velocidad) y throughput (capacidad)',
      'Por qué en ingeniería medimos p95 en vez de solo el promedio',
      'Por qué la latencia explota al pasar del 80% de CPU (efecto cola)',
      'Cómo agregar réplicas reduce las filas de espera en segundos',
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
      goalText: 'Con 1,300 QPS, elimina todos los errores (0%) y baja la latencia p95 debajo de 90 ms.',
      hint: 'Aumenta el número de Réplicas API en el Simulador What-If.',
      initialSim: { qps: 1300, replicas: 1, cacheEnabled: true, nodeFailure: false, protocol: 'REST' },
      evaluate: (_params, res) => ({
        passed: res.errorRatePct === 0 && res.p95LatencyMs < 90,
        progressText: `Actual: p95 ${res.p95LatencyMs} ms · Errores ${res.errorRatePct}%`,
      }),
    },
    steps: [
      {
        id: 'lat-1',
        shortTitle: 'Dos métricas',
        tag: 'CONTEXTO',
        title: 'Latencia vs. Throughput: la analogía de la autopista',
        paragraphs: [
          'Piensa en una caseta de peaje. La latencia es cuánto tarda un solo auto en pagar y cruzar (ej. 45 ms). El throughput (QPS) es cuántos autos cruzan por segundo.',
          'Un sistema puede ser rápido para 1 usuario (baja latencia), pero colapsar cuando entran 2,000 a la vez (bajo throughput).',
        ],
        callout: {
          kind: 'idea',
          title: 'Idea clave',
          text: 'Latencia = tiempo de espera de 1 petición (ms). Throughput = cantidad de peticiones procesadas por segundo (QPS).',
        },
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
      {
        id: 'lat-2',
        shortTitle: 'El promedio miente',
        tag: 'CLAVE',
        title: 'Por qué el promedio miente y usamos p95',
        paragraphs: [
          'Supón que 95 usuarios reciben respuesta en 35 ms, pero 5 usuarios esperan 3,000 ms (3 segundos). El promedio diría "¡180 ms, todo bien!", escondiendo a los usuarios frustrados.',
          'El percentil p95 significa: "el 95% de las peticiones fueron más rápidas que este número". Si tu p95 es 80 ms, sabes con certeza que casi nadie está sufriendo lentitud.',
        ],
        hudPills: [
          { label: 'p50 (mediana)', value: '35 ms', tone: 'olive' },
          { label: 'p95 (cola lenta)', value: '120 ms', tone: 'amber' },
          { label: 'p99 (peor 1%)', value: '480 ms', tone: 'coral' },
        ],
        diagramNote: 'Optimiza siempre para el p95, nunca solo para el promedio',
        changedNodeIds: ['client'],
        nodes: [
          { id: 'client', label: '100 Usuarios', sublabel: '95 rápidos · 5 lentos', kind: 'client', x: 145, y: 220, tone: 'amber', status: 'highlighted' },
          { id: 'api', label: 'Servidor API', sublabel: 'p50: 35ms · p95: 120ms', kind: 'api', x: 425, y: 220, tone: 'blue', status: 'normal' },
          { id: 'db', label: 'Base de Datos', sublabel: '5% consultas pesadas', kind: 'db', x: 655, y: 220, tone: 'lavender', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: '100 req' },
          { id: 'e2', from: 'api', to: 'client', type: 'response', label: '95% en 35 ms' },
          { id: 'e3', from: 'api', to: 'db', type: 'event', label: '5% lento' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 780, dwellMs: 180 },
          { edgeId: 'e2', durationMs: 780, dwellMs: 240, burst: 'ok' },
          { edgeId: 'e3', durationMs: 1100, dwellMs: 240, parallelWithPrev: true },
        ],
      },
      {
        id: 'lat-3',
        shortTitle: 'Efecto cola',
        tag: 'PROBLEMA',
        title: 'Al 90% de CPU, la latencia no sube un poquito: explota',
        paragraphs: [
          'Este es el concepto más importante de rendimiento: cuando un servidor pasa del 80% de su capacidad, las peticiones empiezan a hacer fila esperando turno.',
          'Fíjate en la animación: al subir el tráfico a 1,150 QPS en 1 solo servidor, la cola se llena y el servidor empieza a rechazar tráfico con explosiones rojas 503 Timeout.',
        ],
        callout: {
          kind: 'warning',
          title: 'Regla de capacidad',
          text: 'Nunca diseñes un servidor para vivir al 95% de CPU. Mantén un margen operativo de 50%–70% para absorber picos inesperados.',
        },
        whatChanged: [
          { type: '+', text: 'Tráfico sube a 1,150 QPS sobre 1 sola réplica' },
          { type: '+', text: 'Cola interna saturada → p95 se dispara y fallan peticiones' },
        ],
        hudPills: [
          { label: 'CPU API', value: '98% saturado', tone: 'coral' },
          { label: 'p95 Latencia', value: '> 700 ms', tone: 'coral' },
          { label: 'Errores', value: 'Timeouts 503', tone: 'coral' },
        ],
        changedNodeIds: ['api'],
        nodes: [
          { id: 'client', label: 'Tráfico Pico', sublabel: '1,150 req/s', kind: 'client', x: 145, y: 220, tone: 'coral', status: 'hot' },
          { id: 'api', label: '1 Servidor API', sublabel: 'Cola llena · 98% CPU', kind: 'api', x: 430, y: 220, tone: 'coral', status: 'hot', badge: 'SATURADO' },
          { id: 'db', label: 'Base de Datos', sublabel: 'Esperando', kind: 'db', x: 660, y: 220, tone: 'lavender', status: 'dimmed' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: '1,150 QPS' },
          { id: 'e2', from: 'api', to: 'client', type: 'error', label: '503 Timeout' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 360 },
          { edgeId: 'e2', durationMs: 680, dwellMs: 380, burst: 'fail' },
        ],
        simPreset: { qps: 1150, replicas: 1, cacheEnabled: true },
      },
      {
        id: 'lat-4',
        shortTitle: 'Más carriles',
        tag: 'SOLUCIÓN',
        title: 'Escalar horizontalmente vacía la fila al instante',
        paragraphs: [
          'En vez de comprar un servidor gigante y carísimo, agregamos más carriles (réplicas) detrás de un Balanceador de Carga.',
          'Con 3 servidores repartiendo los mismos 1,150 QPS, cada uno baja al ~40% de CPU y la latencia p95 vuelve a ser rapidísima.',
        ],
        whatChanged: [
          { type: '+', text: 'Balanceador de Carga + 3 réplicas API' },
          { type: '-', text: 'Cola saturada y errores 503 eliminados' },
        ],
        hudPills: [
          { label: 'Réplicas sanas', value: '3 / 3', tone: 'olive' },
          { label: 'CPU por nodo', value: '~40%', tone: 'olive' },
          { label: 'Errores', value: '0%', tone: 'olive' },
        ],
        changedNodeIds: ['lb', 'api1', 'api2', 'api3'],
        nodes: [
          { id: 'client', label: 'Tráfico Pico', sublabel: '1,150 req/s', kind: 'client', x: 110, y: 220, tone: 'amber', status: 'normal' },
          { id: 'lb', label: 'Balanceador', sublabel: 'Round-robin', kind: 'lb', x: 285, y: 220, tone: 'olive', status: 'highlighted' },
          { id: 'api1', label: 'API #1', sublabel: '40% CPU', kind: 'api', x: 485, y: 100, tone: 'blue', status: 'normal' },
          { id: 'api2', label: 'API #2', sublabel: '40% CPU', kind: 'api', x: 485, y: 220, tone: 'blue', status: 'normal' },
          { id: 'api3', label: 'API #3', sublabel: '40% CPU', kind: 'api', x: 485, y: 340, tone: 'blue', status: 'normal' },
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
      {
        id: 'lat-5',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: 'Checklist de rendimiento para tus proyectos',
        paragraphs: [
          'Cuando midas un sistema real o diseñes una arquitectura, recuerda estas tres reglas prácticas:',
        ],
        recapTable: {
          headers: ['Pregunta', 'Métrica correcta', 'Objetivo sano'],
          rows: [
            ['¿Se siente rápido para casi todos?', 'Latencia p95', '< 100–200 ms'],
            ['¿Cuánto tráfico soporta?', 'Throughput (QPS)', 'Margen de 2x–3x pico'],
            ['¿Cuándo escalar antes de caer?', 'Uso de CPU / Cola', 'Escalar al llegar a 70%'],
          ],
        },
        hudPills: [
          { label: 'Métrica rey', value: 'p95 < 150 ms', tone: 'olive' },
          { label: 'Regla de seguridad', value: 'CPU < 70%', tone: 'blue' },
        ],
        nodes: [
          { id: 'client', label: 'Usuarios', sublabel: 'Experiencia fluida', kind: 'client', x: 140, y: 220, tone: 'amber', status: 'normal' },
          { id: 'lb', label: 'Balanceador', sublabel: 'Tráfico parejo', kind: 'lb', x: 380, y: 220, tone: 'olive', status: 'normal' },
          { id: 'api', label: 'Pool API (×3)', sublabel: 'p95 < 80 ms', kind: 'api', x: 615, y: 220, tone: 'blue', status: 'highlighted' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'lb', type: 'request', label: 'Tráfico' },
          { id: 'e2', from: 'lb', to: 'api', type: 'request', label: 'Reparto' },
          { id: 'e3', from: 'api', to: 'lb', type: 'response', label: '< 80 ms' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 700, dwellMs: 140 },
          { edgeId: 'e2', durationMs: 700, dwellMs: 180 },
          { edgeId: 'e3', durationMs: 700, dwellMs: 360, burst: 'ok' },
        ],
      },
    ],
  },

  {
    id: 'calculo-rapido',
    moduleId: '01-fundamentos',
    levelId: 1,
    title: 'Estimación rápida (Napkin Math)',
    summary:
      'Cómo estimar en 2 minutos cuántos servidores y cuántos gigabytes necesitas antes de escribir una sola línea de código.',
    durationMin: 5,
    difficulty: 'Principiante',
    recommended4thSem: true,
    available: true,
    youWillLearn: [
      'Convertir usuarios diarios (DAU) en peticiones por segundo (QPS)',
      'Calcular el factor de pico (3× tráfico promedio)',
      'Estimar almacenamiento en disco a 1 año y 5 años',
      'Decidir si te basta 1 servidor pequeño o necesitas escalar',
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
      title: 'Mini-misión: Dimensiona para un pico 3×',
      goalText: 'Sube el tráfico a 900 QPS y configura las réplicas mínimas para que el sistema siga estable (p95 < 100 ms, 0% errores).',
      hint: 'Ajusta QPS a 900 y prueba cuántas réplicas mantienen la CPU debajo del 70%.',
      initialSim: { qps: 300, replicas: 1, cacheEnabled: true, nodeFailure: false, protocol: 'REST' },
      evaluate: (params, res) => ({
        passed: params.qps >= 900 && res.p95LatencyMs < 100 && res.errorRatePct === 0,
        progressText: `Actual: ${params.qps} QPS · p95 ${res.p95LatencyMs} ms`,
      }),
    },
    steps: [
      {
        id: 'math-1',
        shortTitle: 'Usuarios → QPS',
        tag: 'TÉCNICA',
        title: 'De usuarios diarios (DAU) a peticiones por segundo',
        paragraphs: [
          'Un día tiene 86,400 segundos (redondea siempre a 100,000 para hacer cuentas mentales rápido).',
          'Si tu app universitaria tiene 100,000 DAU y cada uno hace 10 peticiones: son 1,000,000 peticiones al día ÷ 100,000 segundos = ¡solo 10 QPS promedio!',
        ],
        callout: {
          kind: 'idea',
          title: 'Truco de entrevista',
          text: '1 día ≈ 100,000 segundos (10⁵). Dividir tus peticiones diarias entre 100,000 te da el QPS promedio en 2 segundos.',
        },
        hudPills: [
          { label: 'DAU', value: '100,000 usuarios', tone: 'amber' },
          { label: 'QPS Promedio', value: '~10 req/s', tone: 'olive' },
          { label: 'QPS Pico (3×)', value: '~30 req/s', tone: 'blue' },
        ],
        infoCard: {
          title: 'Atajo Napkin Math',
          rows: [
            { label: '1 día', value: '≈ 100,000 seg' },
            { label: '100k DAU × 10', value: '1,000,000 req' },
            { label: 'Promedio', value: '10 QPS' },
            { label: 'Pico (×3)', value: '30 QPS', highlight: 'good' },
          ],
        },
        changedNodeIds: ['api'],
        nodes: [
          { id: 'client', label: '100k DAU', sublabel: '10 req/día c/u', kind: 'client', x: 170, y: 220, tone: 'amber', status: 'highlighted' },
          { id: 'api', label: '1 Servidor API', sublabel: 'Soporta ~1,000 QPS', kind: 'api', x: 520, y: 220, tone: 'olive', status: 'normal', badge: 'SOBRADO' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: '30 QPS pico' },
          { id: 'e2', from: 'api', to: 'client', type: 'response', label: '200 OK' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 880, dwellMs: 220 },
          { edgeId: 'e2', durationMs: 880, dwellMs: 380, burst: 'ok' },
        ],
      },
      {
        id: 'math-2',
        shortTitle: 'Lecturas vs. Escrituras',
        tag: 'CLAVE',
        title: '¿Tu app lee más de lo que escribe?',
        paragraphs: [
          'Casi todas las aplicaciones (redes sociales, tiendas, acortadores de URL) tienen muchas más lecturas que escrituras: por ejemplo, proporción 10:1 o 100:1.',
          'Separar QPS de lectura y de escritura te dice al instante si una Caché (para lecturas) o una Cola (para escrituras) resolverá el problema.',
        ],
        whatChanged: [
          { type: '+', text: '90% lecturas dirigidas a Caché' },
          { type: '+', text: '10% escrituras directo a Base de Datos' },
        ],
        hudPills: [
          { label: 'Ratio R:W', value: '90% Lectura / 10% Escritura', tone: 'olive' },
          { label: 'Solución natural', value: 'Caché Redis', tone: 'blue' },
        ],
        changedNodeIds: ['cache', 'db'],
        nodes: [
          { id: 'client', label: 'Tráfico Mixto', sublabel: '90% GET · 10% POST', kind: 'client', x: 125, y: 220, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'Servidor API', sublabel: 'Separa rutas', kind: 'api', x: 355, y: 220, tone: 'blue', status: 'normal' },
          { id: 'cache', label: 'Caché Redis', sublabel: '90% Lecturas', kind: 'cache', x: 590, y: 120, tone: 'olive', status: 'highlighted' },
          { id: 'db', label: 'Base de Datos', sublabel: '10% Escrituras', kind: 'db', x: 590, y: 310, tone: 'lavender', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Mixto' },
          { id: 'e2', from: 'api', to: 'cache', type: 'response', label: '90% GET' },
          { id: 'e3', from: 'api', to: 'db', type: 'event', label: '10% POST' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 750, dwellMs: 160 },
          { edgeId: 'e2', durationMs: 750, dwellMs: 320, burst: 'ok' },
          { edgeId: 'e3', durationMs: 850, dwellMs: 320, parallelWithPrev: true },
        ],
      },
      {
        id: 'math-3',
        shortTitle: 'Disco',
        tag: 'TÉCNICA',
        title: '¿Cuánto espacio en disco necesitas?',
        paragraphs: [
          'Multiplica: (registros nuevos por día) × (tamaño de cada registro) × 365 días.',
          'Si guardas 100,000 enlaces cortos al día y cada fila pesa 500 bytes: son 50 MB al día → ~18 GB al año. Eso cabe sobrado en una sola base de datos PostgreSQL sin Sharding.',
        ],
        callout: {
          kind: 'idea',
          title: 'Evita la sobre-ingeniería',
          text: 'Hacer estas cuentas evita que construyas microservicios o Sharding complejo cuando 1 base de datos normal soporta 5 años de datos sin sudar.',
        },
        hudPills: [
          { label: 'Por fila', value: '500 bytes', tone: 'neutral' },
          { label: 'Por año', value: '~18 GB', tone: 'olive' },
          { label: '¿Sharding?', value: 'No necesario aún', tone: 'blue' },
        ],
        changedNodeIds: ['db'],
        nodes: [
          { id: 'api', label: 'Escrituras', sublabel: '100k filas / día', kind: 'api', x: 185, y: 220, tone: 'blue', status: 'normal' },
          { id: 'db', label: 'PostgreSQL', sublabel: '18 GB / año', kind: 'db', x: 545, y: 220, tone: 'lavender', status: 'highlighted', badge: '1 NODO' },
        ],
        edges: [{ id: 'e1', from: 'api', to: 'db', type: 'request', label: '50 MB / día' }],
        sequence: [{ edgeId: 'e1', durationMs: 1000, dwellMs: 380, burst: 'ok' }],
      },
      {
        id: 'math-4',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: 'Tabla de bolsillo para estimaciones rápidas',
        paragraphs: [
          'Guarda estas 4 referencias rápidas en tu cabeza; te servirán en exámenes, proyectos y entrevistas técnicas:',
        ],
        recapTable: {
          headers: ['Referencia', 'Valor aproximado', '¿Para qué sirve?'],
          rows: [
            ['Segundos en 1 día', '~100,000 s (10⁵)', 'Pasar DAU a QPS al instante'],
            ['1 servidor API moderno', '1,000–2,000 QPS', 'Saber cuántas réplicas pedir'],
            ['Lectura en RAM (Redis)', '~1–2 ms', 'Calcular ganancia de caché'],
            ['Lectura en SSD / BD', '~10–30 ms', 'Detectar límite de disco'],
          ],
        },
        hudPills: [
          { label: 'Fórmula', value: 'QPS = Req/día ÷ 10⁵', tone: 'amber' },
          { label: 'Pico', value: 'Promedio × 3', tone: 'olive' },
        ],
        nodes: [
          { id: 'client', label: 'Estimación', sublabel: 'DAU → QPS → GB', kind: 'client', x: 175, y: 220, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'Arquitectura Justa', sublabel: 'Ni corta ni exagerada', kind: 'api', x: 530, y: 220, tone: 'olive', status: 'highlighted' },
        ],
        edges: [{ id: 'e1', from: 'client', to: 'api', type: 'response', label: 'Diseño racional' }],
        sequence: [{ edgeId: 'e1', durationMs: 950, dwellMs: 420, burst: 'ok' }],
      },
    ],
  },

  // =========================================================================
  // MÓDULO 02 · COMUNICACIÓN (3 lecciones animadas completas)
  // =========================================================================
  {
    id: 'rest-y-http',
    moduleId: '02-comunicacion',
    levelId: 1,
    title: 'REST y HTTP en la práctica',
    summary:
      'El idioma universal de la web: recursos, verbos claros, códigos de estado y por qué Stateless es clave para escalar.',
    durationMin: 6,
    difficulty: 'Principiante',
    recommended4thSem: true,
    available: true,
    relatedChallengeIds: ['audit-retry-400'],
    youWillLearn: [
      'Cómo estructurar endpoints REST limpios orientados a recursos',
      'Qué significa que una API sea Stateless (sin estado)',
      'Cómo elegir códigos HTTP correctos (200, 201, 400, 401, 404, 500)',
      'Qué es la Idempotencia y por qué evita cobros duplicados',
    ],
    defaultSim: {
      qps: 500,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'REST',
    },
    mission: {
      title: 'Mini-misión: Prueba la tolerancia a fallos Stateless',
      goalText: 'Inyecta la caída de 1 nodo y asegura que el servicio siga vivo con 0% de errores.',
      hint: 'Activa "Inyectar caída de 1 nodo" y asegúrate de tener al menos 2 réplicas.',
      initialSim: { qps: 500, replicas: 1, cacheEnabled: true, nodeFailure: false, protocol: 'REST' },
      evaluate: (params, res) => ({
        passed: params.nodeFailure && res.errorRatePct === 0 && res.healthyReplicas >= 1,
        progressText: params.nodeFailure
          ? `Caída activa · Réplicas sanas: ${res.healthyReplicas} · Errores: ${res.errorRatePct}%`
          : 'Activa la caída de 1 nodo para probar tu arquitectura',
      }),
    },
    steps: [
      {
        id: 'rest-1',
        shortTitle: 'Recursos',
        tag: 'CONTEXTO',
        title: 'REST: sustantivos en la URL, verbos en HTTP',
        paragraphs: [
          'En REST no inventas URLs raras como "/crearUsuarioNuevo". Usas el nombre del recurso (/pedidos) y dejas que el verbo HTTP diga la acción: GET para leer, POST para crear, PATCH para actualizar, DELETE para borrar.',
          'Esto hace que cualquier desarrollador (o cualquier IA) entienda tu API en 10 segundos sin leer un manual gigante.',
        ],
        callout: {
          kind: 'idea',
          title: 'Regla simple',
          text: 'URL = qué cosa (/pedidos/42). Método HTTP = qué hacer (GET, POST, PATCH, DELETE). Código HTTP = qué pasó (200, 201, 404, 500).',
        },
        hudPills: [
          { label: 'Formato', value: 'JSON legible', tone: 'blue' },
          { label: 'Verbos', value: 'GET · POST · PATCH · DELETE', tone: 'olive' },
        ],
        changedNodeIds: ['api'],
        nodes: [
          {
            id: 'client',
            label: 'Cliente Web',
            sublabel: 'POST /pedidos',
            kind: 'client',
            x: 125,
            y: 225,
            tone: 'amber',
            status: 'normal',
            inspector: {
              role: 'Envía el pedido en JSON usando el verbo POST sobre el recurso /pedidos.',
              samplePayload: 'POST /pedidos { "platoId": 7, "qty": 2 }',
            },
          },
          {
            id: 'api',
            label: 'API REST',
            sublabel: 'Router HTTP',
            kind: 'api',
            x: 395,
            y: 225,
            tone: 'blue',
            status: 'highlighted',
            badge: '201 Created',
            inspector: {
              role: 'Valida el JSON, guarda el pedido y responde con código 201 Created.',
              samplePayload: 'HTTP/2 201 Created { "id": 42 }',
            },
          },
          {
            id: 'db',
            label: 'Base de Datos',
            sublabel: 'Tabla pedidos',
            kind: 'db',
            x: 655,
            y: 225,
            tone: 'lavender',
            status: 'normal',
            inspector: {
              role: 'Inserta la fila en la tabla pedidos y devuelve el ID generado.',
              samplePayload: 'INSERT INTO pedidos VALUES (42, ...);',
            },
          },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'POST /pedidos' },
          { id: 'e2', from: 'api', to: 'db', type: 'request', label: 'INSERT' },
          { id: 'e3', from: 'api', to: 'client', type: 'response', label: '201 Created' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 820, dwellMs: 220 },
          { edgeId: 'e2', durationMs: 760, dwellMs: 280 },
          { edgeId: 'e3', durationMs: 820, dwellMs: 420, burst: 'ok' },
        ],
      },
      {
        id: 'rest-2',
        shortTitle: 'Stateless',
        tag: 'SOLUCIÓN',
        title: 'Stateless: cualquier servidor puede atenderte',
        paragraphs: [
          'En una API REST bien hecha, cada petición trae su propia credencial (por ejemplo un token JWT). El servidor NO guarda tu sesión en su propia RAM.',
          '¿La ventaja enorme? El Balanceador puede mandar tu clic #1 al Servidor A y tu clic #2 al Servidor B, y ambos responden perfecto. Si el Servidor A muere, nadie pierde su sesión.',
        ],
        whatChanged: [
          { type: '+', text: 'Cada petición incluye Authorization: Bearer <JWT>' },
          { type: '+', text: 'Cualquier réplica puede responder sin estado local' },
        ],
        hudPills: [
          { label: 'Sesión local', value: 'Ninguna (Stateless)', tone: 'olive' },
          { label: 'Escalado', value: 'Horizontal trivial', tone: 'blue' },
        ],
        changedNodeIds: ['api1', 'api2'],
        nodes: [
          { id: 'client', label: 'Cliente', sublabel: 'Envía JWT en header', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
          { id: 'lb', label: 'Balanceador', sublabel: 'Reparte libremente', kind: 'lb', x: 325, y: 220, tone: 'olive', status: 'normal' },
          { id: 'api1', label: 'API #1', sublabel: 'Sin estado local', kind: 'api', x: 565, y: 125, tone: 'blue', status: 'highlighted' },
          { id: 'api2', label: 'API #2', sublabel: 'Sin estado local', kind: 'api', x: 565, y: 315, tone: 'blue', status: 'highlighted' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'lb', type: 'request', label: 'Header JWT' },
          { id: 'e2', from: 'lb', to: 'api1', type: 'request', label: 'Clic #1' },
          { id: 'e3', from: 'lb', to: 'api2', type: 'request', label: 'Clic #2' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 740, dwellMs: 160 },
          { edgeId: 'e2', durationMs: 740, dwellMs: 280, burst: 'ok' },
          { edgeId: 'e3', durationMs: 740, dwellMs: 280, burst: 'ok', parallelWithPrev: true },
        ],
      },
      {
        id: 'rest-3',
        shortTitle: 'Idempotencia',
        tag: 'PROBLEMA',
        title: '¿Qué pasa si el usuario toca "Pagar" dos veces?',
        paragraphs: [
          'Si falla el Wi-Fi y la app reintenta un POST /pagos, podrías cobrarle doble al cliente.',
          'La solución es la Idempotencia con una clave única (Idempotency-Key: uuid-123): si el servidor recibe la misma clave dos veces, reconoce que ya cobró y devuelve el recibo guardado sin volver a cobrar.',
        ],
        callout: {
          kind: 'warning',
          title: '¡Cuidado en producción!',
          text: 'GET, PUT y DELETE deben ser idempotentes por diseño. Para POST de pagos o pedidos, exige siempre una Idempotency-Key.',
        },
        hudPills: [
          { label: 'Reintento #2', value: 'Misma clave → sin doble cobro', tone: 'olive' },
          { label: 'Protección', value: 'Idempotency-Key', tone: 'amber' },
        ],
        changedNodeIds: ['cache'],
        nodes: [
          { id: 'client', label: 'App Móvil', sublabel: 'Reintenta pago ×2', kind: 'client', x: 125, y: 225, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'API Pagos', sublabel: 'Revisa clave única', kind: 'api', x: 395, y: 225, tone: 'blue', status: 'highlighted', badge: '1 COBRO' },
          { id: 'cache', label: 'Registro Claves', sublabel: 'uuid-123 = OK', kind: 'cache', x: 645, y: 155, tone: 'olive', status: 'highlighted' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Key: uuid-123' },
          { id: 'e2', from: 'api', to: 'cache', type: 'request', label: '¿Ya cobrado?' },
          { id: 'e3', from: 'api', to: 'client', type: 'response', label: '200 Mismo recibo' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 820, dwellMs: 180 },
          { edgeId: 'e2', durationMs: 740, dwellMs: 240 },
          { edgeId: 'e3', durationMs: 820, dwellMs: 420, burst: 'ok' },
        ],
      },
      {
        id: 'rest-4',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: 'Códigos HTTP esenciales en REST',
        paragraphs: [
          'Usar los códigos correctos permite que navegadores, balanceadores y herramientas de monitoreo reaccionen automáticamente:',
        ],
        recapTable: {
          headers: ['Rango / Código', 'Significado simple', 'Ejemplo'],
          rows: [
            ['200 / 201', 'Todo salió bien / Recurso creado', 'GET /menu, POST /pedidos'],
            ['400 / 422', 'Error del cliente (datos inválidos)', 'Falta email o formato mal'],
            ['401 / 403', 'No autenticado / Sin permiso', 'Token vencido o rol insuficiente'],
            ['429 / 503', 'Demasiadas peticiones / Saturado', 'Rate limit o servidor caído'],
          ],
        },
        hudPills: [
          { label: 'Estándar', value: 'REST sobre HTTPS', tone: 'olive' },
          { label: 'Mejor uso', value: 'APIs públicas y CRUD', tone: 'blue' },
        ],
        nodes: [
          { id: 'client', label: 'Clientes', sublabel: 'Web · iOS · Android', kind: 'client', x: 165, y: 220, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'API REST', sublabel: 'Contratos claros', kind: 'api', x: 525, y: 220, tone: 'olive', status: 'highlighted' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'JSON' },
          { id: 'e2', from: 'api', to: 'client', type: 'response', label: '2xx / 4xx / 5xx' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 840, dwellMs: 200 },
          { edgeId: 'e2', durationMs: 840, dwellMs: 420, burst: 'ok' },
        ],
      },
    ],
  },

  {
    id: 'grpc-y-graphql',
    moduleId: '02-comunicacion',
    levelId: 1,
    title: 'RPC, gRPC y GraphQL',
    summary:
      'Cuando REST se queda corto: pide exactamente los campos que necesitas con GraphQL o comunica microservicios a velocidad binaria con gRPC.',
    durationMin: 6,
    difficulty: 'Principiante',
    recommended4thSem: true,
    available: true,
    relatedChallengeIds: ['reto-chat-movil'],
    youWillLearn: [
      'Qué problema resuelve GraphQL (over-fetching y under-fetching)',
      'Por qué gRPC es mucho más rápido que REST entre servidores internos',
      'Cómo comparar el impacto de REST vs. gRPC en el simulador en vivo',
      'Cuándo elegir cada protocolo sin complicarte la vida',
    ],
    defaultSim: {
      qps: 1150,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 90,
      nodeFailure: false,
      protocol: 'REST',
    },
    mission: {
      title: 'Mini-misión: Ahorra CPU cambiando a gRPC',
      goalText: 'Sin agregar más réplicas, cambia el protocolo en el Simulador What-If hasta bajar la CPU API por debajo de 65%.',
      hint: 'Cambia de REST a gRPC en el selector de protocolo.',
      initialSim: { qps: 1150, replicas: 2, cacheEnabled: true, nodeFailure: false, protocol: 'REST' },
      evaluate: (params, res) => ({
        passed: params.replicas <= 2 && res.apiCpuPct < 65 && params.protocol === 'gRPC',
        progressText: `Protocolo: ${params.protocol} · CPU API: ${res.apiCpuPct}%`,
      }),
    },
    steps: [
      {
        id: 'proto-1',
        shortTitle: 'El límite de REST',
        tag: 'PROBLEMA',
        title: 'Demasiados datos o demasiados viajes en móvil',
        paragraphs: [
          'Imagina una pantalla móvil que solo necesita el nombre del usuario y sus últimos 3 pedidos. En REST a veces haces 3 peticiones distintas (under-fetching) o descargas 40 campos gigantes que no usas (over-fetching).',
        ],
        hudPills: [
          { label: 'Viajes REST', value: '3 llamadas separadas', tone: 'coral' },
          { label: 'Payload', value: 'Campos extra sin usar', tone: 'amber' },
        ],
        changedNodeIds: ['api'],
        nodes: [
          { id: 'client', label: 'App Móvil', sublabel: '3G / 4G', kind: 'client', x: 155, y: 220, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'API REST', sublabel: '/user + /orders + /prefs', kind: 'api', x: 515, y: 220, tone: 'coral', status: 'hot', badge: '3 VIAJES' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: '3× GET' },
          { id: 'e2', from: 'api', to: 'client', type: 'response', label: 'JSON pesado' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 820, dwellMs: 240 },
          { edgeId: 'e2', durationMs: 920, dwellMs: 360 },
        ],
        simPreset: { qps: 1150, replicas: 2, cacheEnabled: true, protocol: 'REST' },
      },
      {
        id: 'proto-2',
        shortTitle: 'GraphQL',
        tag: 'SOLUCIÓN',
        title: 'GraphQL: pide exactamente los campos que quieres',
        paragraphs: [
          'Con GraphQL el cliente envía una sola consulta describiendo la forma exacta del JSON que necesita: { usuario { nombre, pedidos(last: 3) { total } } }.',
          'El servidor arma esa respuesta exacta en un solo viaje. Ideal para frontends complejos (móvil + web) con distintas pantallas.',
        ],
        whatChanged: [
          { type: '+', text: '1 solo endpoint /graphql con consulta a medida' },
          { type: '-', text: 'Múltiples viajes de red desde el celular' },
        ],
        hudPills: [
          { label: 'Viajes', value: '1 sola petición', tone: 'olive' },
          { label: 'Ideal para', value: 'Apps móviles y dashboards', tone: 'lavender' },
        ],
        changedNodeIds: ['api'],
        nodes: [
          { id: 'client', label: 'App Móvil', sublabel: 'Query exacta', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'Gateway GraphQL', sublabel: 'Resolvers', kind: 'api', x: 375, y: 220, tone: 'lavender', status: 'highlighted', badge: '1 VIAJE' },
          { id: 's1', label: 'Svc Usuarios', sublabel: 'Nombre', kind: 'service', x: 625, y: 125, tone: 'blue', status: 'normal' },
          { id: 's2', label: 'Svc Pedidos', sublabel: 'Últimos 3', kind: 'service', x: 625, y: 315, tone: 'olive', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: '1 Query' },
          { id: 'e2', from: 'api', to: 's1', type: 'request' },
          { id: 'e3', from: 'api', to: 's2', type: 'request' },
          { id: 'e4', from: 'api', to: 'client', type: 'response', label: 'JSON exacto' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 760, dwellMs: 160 },
          { edgeId: 'e2', durationMs: 650, dwellMs: 180 },
          { edgeId: 'e3', durationMs: 650, dwellMs: 180, parallelWithPrev: true },
          { edgeId: 'e4', durationMs: 760, dwellMs: 420, burst: 'ok' },
        ],
        simPreset: { qps: 1150, replicas: 2, cacheEnabled: true, protocol: 'GraphQL' },
      },
      {
        id: 'proto-3',
        shortTitle: 'gRPC',
        tag: 'TÉCNICA',
        title: 'gRPC: binario ultra rápido entre microservicios',
        paragraphs: [
          'Cuando dos servidores tuyos hablan entre sí (ej. Pedidos llamando a Pagos miles de veces por segundo), enviar texto JSON gasta CPU y ancho de banda.',
          'gRPC usa Protobuf (binario compacto) sobre HTTP/2. Es mucho más liviano y rápido. Prueba cambiar entre REST y gRPC en el simulador What-If para ver bajar la CPU API.',
        ],
        callout: {
          kind: 'idea',
          title: 'Patrón híbrido real',
          text: 'Muchas empresas combinan ambos: REST o GraphQL hacia afuera (navegadores/apps) y gRPC por dentro entre microservicios.',
        },
        hudPills: [
          { label: 'Formato', value: 'Protobuf binario', tone: 'olive' },
          { label: 'Transporte', value: 'HTTP/2 multiplexado', tone: 'blue' },
          { label: 'CPU serialización', value: '−30% vs JSON', tone: 'olive' },
        ],
        changedNodeIds: ['s2'],
        nodes: [
          { id: 's1', label: 'Svc Pedidos', sublabel: 'Cliente gRPC', kind: 'service', x: 175, y: 220, tone: 'blue', status: 'normal' },
          { id: 's2', label: 'Svc Pagos', sublabel: 'Servidor gRPC', kind: 'service', x: 545, y: 220, tone: 'olive', status: 'highlighted', badge: 'BINARIO' },
        ],
        edges: [
          { id: 'e1', from: 's1', to: 's2', type: 'request', label: 'Protobuf · HTTP/2' },
          { id: 'e2', from: 's2', to: 's1', type: 'response', label: '3 ms' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 680, dwellMs: 140 },
          { edgeId: 'e2', durationMs: 680, dwellMs: 360, burst: 'ok' },
        ],
        simPreset: { qps: 1150, replicas: 2, cacheEnabled: true, protocol: 'gRPC' },
      },
      {
        id: 'proto-4',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: '¿Cuándo elegir REST, GraphQL o gRPC?',
        paragraphs: ['No existe un ganador absoluto; elige el más simple que resuelva tu caso:'],
        recapTable: {
          headers: ['Protocolo', 'Mejor uso', 'Punto fuerte'],
          rows: [
            ['REST', 'APIs públicas, CRUD clásico', 'Universal, simple, cacheable por HTTP'],
            ['GraphQL', 'Apps con muchas vistas/datos anidados', 'Evita pedir datos de más en móvil'],
            ['gRPC', 'Comunicación interna entre microservicios', 'Binario veloz, tipado estricto y streaming'],
          ],
        },
        hudPills: [
          { label: 'Por defecto', value: 'Empieza con REST', tone: 'olive' },
          { label: 'Interno', value: 'gRPC cuando escala', tone: 'blue' },
        ],
        nodes: [
          { id: 'client', label: 'Web / Móvil', sublabel: 'REST / GraphQL', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
          { id: 'lb', label: 'API Gateway', sublabel: 'Puerta de entrada', kind: 'lb', x: 380, y: 220, tone: 'olive', status: 'highlighted' },
          { id: 'api', label: 'Microservicios', sublabel: 'gRPC interno', kind: 'service', x: 630, y: 220, tone: 'blue', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'lb', type: 'request', label: 'REST / GQL' },
          { id: 'e2', from: 'lb', to: 'api', type: 'event', label: 'gRPC' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 760, dwellMs: 160 },
          { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'ok' },
        ],
      },
    ],
  },

  {
    id: 'websockets-y-tiempo-real',
    moduleId: '02-comunicacion',
    levelId: 1,
    title: 'Polling, SSE y WebSockets',
    summary:
      'Cómo reciben mensajes instantáneos un chat, un marcador deportivo o notificaciones en vivo sin saturar el servidor.',
    durationMin: 6,
    difficulty: 'Principiante',
    recommended4thSem: true,
    available: true,
    relatedChallengeIds: ['reto-chat-movil'],
    youWillLearn: [
      'Por qué preguntar cada segundo (Short Polling) desperdicia recursos',
      'Cuándo basta con SSE de una sola vía',
      'Cómo funciona un túnel bidireccional con WebSockets',
      'El reto de escalar millones de conexiones abiertas al mismo tiempo',
    ],
    defaultSim: {
      qps: 1000,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'WebSocket',
    },
    mission: {
      title: 'Mini-misión: Cambia de Polling a WebSockets',
      goalText: 'Cambia el protocolo a WebSocket con 1,100 QPS y mantén la latencia p95 por debajo de 60 ms.',
      hint: 'Selecciona WebSocket en el Simulador What-If.',
      initialSim: { qps: 1100, replicas: 2, cacheEnabled: true, nodeFailure: false, protocol: 'REST' },
      evaluate: (params, res) => ({
        passed: params.protocol === 'WebSocket' && res.p95LatencyMs < 60,
        progressText: `Protocolo: ${params.protocol} · p95: ${res.p95LatencyMs} ms`,
      }),
    },
    steps: [
      {
        id: 'ws-1',
        shortTitle: 'Polling',
        tag: 'PROBLEMA',
        title: 'Short Polling: "¿Ya llegó? ¿Ya llegó? ¿Ya llegó?"',
        paragraphs: [
          'En HTTP clásico el servidor no puede hablarte primero. Si quieres un chat en vivo con HTTP normal, tu navegador tiene que preguntar cada 2 segundos: "¿Hay mensajes nuevos?".',
          'Si tienes 10,000 usuarios conectados, son 5,000 peticiones por segundo donde el 99% responden "No, nada nuevo". Puro desperdicio de CPU y batería.',
        ],
        hudPills: [
          { label: 'Peticiones vacías', value: '~99% desperdicio', tone: 'coral' },
          { label: 'Retraso', value: 'Hasta 2,000 ms', tone: 'amber' },
        ],
        changedNodeIds: ['api'],
        nodes: [
          { id: 'client', label: '10k Usuarios', sublabel: 'Pregunta cada 2s', kind: 'client', x: 155, y: 220, tone: 'coral', status: 'hot' },
          { id: 'api', label: 'Servidor API', sublabel: '"Nada nuevo" ×5000/s', kind: 'api', x: 525, y: 220, tone: 'coral', status: 'hot', badge: 'DESPERDICIO' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: '¿Algo nuevo?' },
          { id: 'e2', from: 'api', to: 'client', type: 'error', label: '204 Vacío' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 680, dwellMs: 180 },
          { edgeId: 'e2', durationMs: 680, dwellMs: 320, burst: 'fail' },
        ],
        simPreset: { qps: 1400, replicas: 2, cacheEnabled: false, protocol: 'REST' },
      },
      {
        id: 'ws-2',
        shortTitle: 'SSE',
        tag: 'TÉCNICA',
        title: 'SSE: un megáfono del servidor al cliente',
        paragraphs: [
          'Si solo necesitas que el servidor te empuje datos (como respuestas streaming de IA, precios de bolsa o notificaciones), SSE abre una conexión HTTP persistente de una sola vía.',
          'Es súper simple, funciona sobre HTTP estándar y se reconecta solo si se cae la señal.',
        ],
        whatChanged: [
          { type: '+', text: 'Stream continuo Servidor → Cliente (1 vía)' },
          { type: '-', text: 'Preguntas repetitivas cada 2 segundos' },
        ],
        hudPills: [
          { label: 'Dirección', value: 'Servidor → Cliente', tone: 'blue' },
          { label: 'Ejemplo real', value: 'Streaming de IA / Feeds', tone: 'olive' },
        ],
        changedNodeIds: ['api'],
        nodes: [
          { id: 'client', label: 'Navegador', sublabel: 'Escucha eventos', kind: 'client', x: 160, y: 220, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'Servidor SSE', sublabel: 'text/event-stream', kind: 'api', x: 530, y: 220, tone: 'blue', status: 'highlighted', badge: 'PUSH' },
        ],
        edges: [{ id: 'e1', from: 'api', to: 'client', type: 'event', label: 'event: token' }],
        sequence: [{ edgeId: 'e1', durationMs: 860, dwellMs: 320, burst: 'ok' }],
      },
      {
        id: 'ws-3',
        shortTitle: 'WebSockets',
        tag: 'SOLUCIÓN',
        title: 'WebSockets: una llamada telefónica abierta en ambos sentidos',
        paragraphs: [
          'En un chat, juego multijugador o editor colaborativo, tanto tú como el servidor envían mensajes todo el tiempo. WebSockets asciende una conexión HTTP a un túnel abierto en ambos sentidos.',
          'Los mensajes viajan al instante con encabezados diminutos (2 bytes) sin abrir nuevas conexiones cada vez.',
        ],
        callout: {
          kind: 'idea',
          title: 'Regla práctica',
          text: '¿Solo el servidor envía actualizaciones? Usa SSE. ¿Ambos lados chatean en tiempo real? Usa WebSockets.',
        },
        hudPills: [
          { label: 'Dirección', value: 'Bidireccional (Full-Duplex)', tone: 'olive' },
          { label: 'Latencia mensaje', value: '< 25 ms', tone: 'olive' },
        ],
        changedNodeIds: ['ws'],
        nodes: [
          { id: 'c1', label: 'Usuario A', sublabel: 'Envía "Hola"', kind: 'client', x: 120, y: 145, tone: 'amber', status: 'normal' },
          { id: 'ws', label: 'Hub WebSocket', sublabel: 'Conexiones vivas', kind: 'ws', x: 385, y: 215, tone: 'olive', status: 'highlighted', badge: 'FULL-DUPLEX' },
          { id: 'c2', label: 'Usuario B', sublabel: 'Recibe al instante', kind: 'client', x: 645, y: 145, tone: 'amber', status: 'normal' },
          { id: 'db', label: 'Historial Chat', sublabel: 'Persistencia', kind: 'db', x: 385, y: 345, tone: 'lavender', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'c1', to: 'ws', type: 'request', label: 'ws frame' },
          { id: 'e2', from: 'ws', to: 'c2', type: 'response', label: 'push <25ms' },
          { id: 'e3', from: 'ws', to: 'db', type: 'event', label: 'Guardar', dashed: true },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 740, dwellMs: 140 },
          { edgeId: 'e2', durationMs: 740, dwellMs: 360, burst: 'ok' },
          { edgeId: 'e3', durationMs: 760, dwellMs: 360, parallelWithPrev: true },
        ],
        simPreset: { qps: 1000, replicas: 2, cacheEnabled: true, protocol: 'WebSocket' },
      },
      {
        id: 'ws-4',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: 'Cómo elegir comunicación en tiempo real',
        paragraphs: ['Compara las 3 técnicas según la complejidad de tu proyecto:'],
        recapTable: {
          headers: ['Técnica', 'Dirección', 'Cuándo usarla'],
          rows: [
            ['Short Polling', 'Cliente pregunta cada X seg', 'Prototipos rápidos donde un retraso de 10s da igual'],
            ['SSE', 'Solo Servidor → Cliente', 'Notificaciones, dashboards en vivo, streaming de IA'],
            ['WebSockets', 'Bidireccional en vivo', 'Chats, juegos, edición colaborativa (Figma/Docs)'],
          ],
        },
        hudPills: [
          { label: 'Menor complejidad', value: 'SSE', tone: 'blue' },
          { label: 'Máxima interactividad', value: 'WebSockets', tone: 'olive' },
        ],
        nodes: [
          { id: 'c1', label: 'Clientes', sublabel: 'Tiempo real', kind: 'client', x: 165, y: 220, tone: 'amber', status: 'normal' },
          { id: 'ws', label: 'SSE / WebSockets', sublabel: 'Push instantáneo', kind: 'ws', x: 525, y: 220, tone: 'olive', status: 'highlighted' },
        ],
        edges: [
          { id: 'e1', from: 'c1', to: 'ws', type: 'request', label: 'Mensaje' },
          { id: 'e2', from: 'ws', to: 'c1', type: 'response', label: 'Push vivo' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 780, dwellMs: 160 },
          { edgeId: 'e2', durationMs: 780, dwellMs: 380, burst: 'ok' },
        ],
      },
    ],
  },

  // =========================================================================
  // NIVELES 2, 3, 4 Y BLOQUES STATE OF THE ART 2025-2026 (las lecciones v2 viven en src/data/lessonsV2)
  // =========================================================================
  ...LEVEL_2_LESSONS,
  ...MODERN_2026_LESSONS,
]

/**
 * Recorrido oficial del curso: por módulo (orden de COURSE_MODULES) y, dentro del módulo,
 * por `orderInModule`. Sin valor explícito, cada lección vale 10, 20, 30... según su orden de
 * archivo dentro de su módulo, así una lección nueva con `orderInModule: 15` se inserta entre
 * la 1.ª y la 2.ª sin mover bloques gigantes entre archivos.
 */
function buildCourseOrder(lessons: Lesson[]): Lesson[] {
  const seenPerModule: Record<string, number> = {}
  const ranked = lessons.map((lesson, fileIdx) => {
    seenPerModule[lesson.moduleId] = (seenPerModule[lesson.moduleId] ?? 0) + 1
    return {
      lesson,
      fileIdx,
      moduleIdx: COURSE_MODULES.findIndex((m) => m.id === lesson.moduleId),
      order: lesson.orderInModule ?? seenPerModule[lesson.moduleId] * 10,
    }
  })
  ranked.sort((a, b) => a.moduleIdx - b.moduleIdx || a.order - b.order || a.fileIdx - b.fileIdx)
  return ranked.map((r) => r.lesson)
}

/** Aplica las lecciones v2: reemplaza por id (misma posición) o agrega las nuevas al final del archivo. */
function applyV2(base: Lesson[], v2: Lesson[]): Lesson[] {
  const byId = new Map(v2.map((l) => [l.id, l]))
  const replaced = base.map((l) => byId.get(l.id) ?? l)
  const baseIds = new Set(base.map((l) => l.id))
  return [...replaced, ...v2.filter((l) => !baseIds.has(l.id))]
}

export const LESSONS: Lesson[] = buildCourseOrder(applyV2(LESSONS_IN_FILE_ORDER, V2_LESSONS))

export function getLessonById(id: string): Lesson {
  return LESSONS.find((l) => l.id === id) ?? LESSONS[0]
}

export function getModuleById(id: string): CourseModule | undefined {
  return COURSE_MODULES.find((m) => m.id === id)
}

export function getAvailableLessons(): Lesson[] {
  return LESSONS.filter((l) => l.available)
}
