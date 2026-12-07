import type { Lesson } from './types'

export const LEVEL_2_LESSONS: Lesson[] = [
  // =========================================================================
  // MÓDULO 03 · ESCALADO
  // =========================================================================
  {
    id: 'balanceo-de-carga',
    moduleId: '03-escalado',
    levelId: 2,
    title: 'Balanceo de Carga y Servicios sin Estado',
    summary:
      'Reparte el tráfico entre múltiples servidores, detecta nodos caídos con Health Check y escala sin interrupciones.',
    durationMin: 8,
    difficulty: 'Principiante',
    recommended4thSem: true,
    available: true,
    relatedChallengeIds: ['reto-az-sesiones'],
    youWillLearn: [
      'Por qué un solo servidor es un Punto Único de Falla',
      'Cómo reparte peticiones un Balanceador de Carga (Round-Robin)',
      'Cómo funcionan los Health Check para sacar nodos muertos automáticamente',
      'Por qué tus APIs deben ser Stateless para escalar horizontalmente',
    ],
    defaultSim: {
      qps: 1400,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 90,
      nodeFailure: false,
      protocol: 'REST',
    },
    mission: {
      title: 'Mini-misión: Sobrevive a la caída de un servidor',
      goalText: 'Con 1,400 QPS y 1 nodo caído activo, logra 0% de errores y latencia p95 menor a 110 ms.',
      hint: 'Sube las Réplicas API a 4 para tener margen (N+1) cuando 1 servidor caiga.',
      initialSim: { qps: 1400, replicas: 2, cacheEnabled: true, cacheTtlSec: 90, nodeFailure: true, protocol: 'REST' },
      evaluate: (params, res) => ({
        passed: params.nodeFailure && res.errorRatePct === 0 && res.p95LatencyMs < 110,
        progressText: `Réplicas sanas: ${res.healthyReplicas} · p95: ${res.p95LatencyMs} ms · Errores: ${res.errorRatePct}%`,
      }),
    },
    steps: [
      {
        id: 'lb-1',
        shortTitle: 'Un solo nodo',
        tag: 'PROBLEMA',
        title: 'El peligro del Punto Único de Falla',
        paragraphs: [
          'Cuando lanzas tu primer proyecto universitario, todo corre en un solo servidor. Si recibe 200 usuarios a la vez funciona bien, pero si ese servidor se reinicia o se llena de tráfico, toda la app muere.',
          'Escalar verticalmente (comprar una máquina más cara) tiene un techo físico y cuesta cada vez más.',
        ],
        callout: {
          kind: 'warning',
          title: 'Punto Único de Falla (SPOF)',
          text: 'Si apagar una sola máquina tumba el servicio para todos tus usuarios, tienes un SPOF.',
        },
        hudPills: [
          { label: 'Servidores', value: '1 nodo único', tone: 'coral' },
          { label: 'Disponibilidad', value: '0% si se cae', tone: 'coral' },
        ],
        changedNodeIds: ['api1'],
        nodes: [
          { id: 'client', label: 'Usuarios', sublabel: '1,400 req/s', kind: 'client', x: 155, y: 220, tone: 'amber', status: 'normal' },
          {
            id: 'api1',
            label: 'Servidor Único',
            sublabel: 'Sobrecargado · SPOF',
            kind: 'api',
            x: 510,
            y: 220,
            tone: 'coral',
            status: 'hot',
            badge: '99% CPU',
            inspector: {
              role: 'Absorbe solo todo el tráfico entrante sin respaldo.',
              samplePayload: 'HTTP 503 Service Unavailable',
            },
          },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api1', type: 'request', label: '1,400 QPS' },
          { id: 'e2', from: 'api1', to: 'client', type: 'error', label: '503 Caído' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 700, dwellMs: 260 },
          { edgeId: 'e2', durationMs: 700, dwellMs: 380, burst: 'fail' },
        ],
        simPreset: { qps: 1400, replicas: 1, cacheEnabled: true, nodeFailure: false },
      },
      {
        id: 'lb-2',
        shortTitle: 'Balanceador',
        tag: 'SOLUCIÓN',
        title: 'El Balanceador reparte los turnos como un recepcionista',
        paragraphs: [
          'Colocamos un Balanceador de Carga (como Nginx, HAProxy o AWS ALB) delante de 3 copias idénticas de nuestro servidor API.',
          'Con el algoritmo Round-Robin, manda la petición 1 al Servidor #1, la 2 al #2 y la 3 al #3. Ninguno se ahoga y la latencia cae en picada.',
        ],
        whatChanged: [
          { type: '+', text: 'Balanceador de Carga como única puerta de entrada' },
          { type: '+', text: '3 réplicas API Stateless repartiendo la carga' },
        ],
        hudPills: [
          { label: 'Algoritmo', value: 'Round-Robin', tone: 'olive' },
          { label: 'Carga por nodo', value: '33% cada uno', tone: 'blue' },
        ],
        changedNodeIds: ['lb', 'api1', 'api2', 'api3'],
        nodes: [
          { id: 'client', label: 'Usuarios', sublabel: '1,400 req/s', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
          {
            id: 'lb',
            label: 'Balanceador',
            sublabel: 'Round-Robin',
            kind: 'lb',
            x: 335,
            y: 220,
            tone: 'olive',
            status: 'highlighted',
            inspector: {
              role: 'Distribuye cada petición entrante al siguiente servidor sano de la lista.',
              analogy: 'Un recepcionista enviando clientes a 3 cajas abiertas por turno.',
              samplePayload: 'X-Forwarded-For: 190.23.4.1',
            },
          },
          { id: 'api1', label: 'API #1', sublabel: '466 QPS', kind: 'api', x: 585, y: 100, tone: 'blue', status: 'normal' },
          { id: 'api2', label: 'API #2', sublabel: '466 QPS', kind: 'api', x: 585, y: 220, tone: 'blue', status: 'normal' },
          { id: 'api3', label: 'API #3', sublabel: '466 QPS', kind: 'api', x: 585, y: 340, tone: 'blue', status: 'normal' },
        ],
        edges: [
          { id: 'e-c-lb', from: 'client', to: 'lb', type: 'request', label: 'HTTPS' },
          { id: 'e-lb-1', from: 'lb', to: 'api1', type: 'request', label: '#1' },
          { id: 'e-lb-2', from: 'lb', to: 'api2', type: 'request', label: '#2' },
          { id: 'e-lb-3', from: 'lb', to: 'api3', type: 'request', label: '#3' },
        ],
        sequence: [
          { edgeId: 'e-c-lb', durationMs: 650, dwellMs: 120 },
          { edgeId: 'e-lb-1', durationMs: 680, dwellMs: 260, burst: 'ok' },
          { edgeId: 'e-lb-2', durationMs: 680, dwellMs: 260, burst: 'ok', parallelWithPrev: true },
          { edgeId: 'e-lb-3', durationMs: 680, dwellMs: 260, burst: 'ok', parallelWithPrev: true },
        ],
        simPreset: { qps: 1400, replicas: 3, cacheEnabled: true, nodeFailure: false },
      },
      {
        id: 'lb-3',
        shortTitle: 'Health Checks',
        tag: 'TÉCNICA',
        title: 'Failover automático cuando cae un servidor',
        paragraphs: [
          'Cada 5 segundos el balanceador pregunta a cada réplica GET /health. Si API #2 deja de responder, lo saca de la rotación automáticamente.',
          'Los usuarios ni se enteran: todo el tráfico fluye hacia API #1 y API #3 mientras reinicias el nodo dañado.',
        ],
        whatChanged: [
          { type: '-', text: 'API #2 marcada DOWN por Health Check' },
          { type: '+', text: 'Tráfico redirigido automáticamente a #1 y #3' },
        ],
        hudPills: [
          { label: 'Health Check', value: 'GET /health cada 5s', tone: 'blue' },
          { label: 'Nodos sanos', value: '2 / 3 activos', tone: 'amber' },
        ],
        infoCard: {
          title: 'Los nueves (SLA)',
          rows: [
            { label: '99%', value: '3.7 días / año' },
            { label: '99.9%', value: '8.8 horas / año' },
            { label: '99.99%', value: '53 min / año' },
            { label: 'Margen N+1', value: '0 s en failover', highlight: 'good' },
          ],
        },
        changedNodeIds: ['api2'],
        nodes: [
          { id: 'client', label: 'Usuarios', sublabel: 'Sin interrupción', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
          { id: 'lb', label: 'Balanceador', sublabel: 'Evita nodo caído', kind: 'lb', x: 335, y: 220, tone: 'olive', status: 'highlighted' },
          { id: 'api1', label: 'API #1', sublabel: 'Sano · 700 QPS', kind: 'api', x: 585, y: 100, tone: 'blue', status: 'highlighted' },
          { id: 'api2', label: 'API #2', sublabel: 'No responde', kind: 'api', x: 585, y: 220, tone: 'coral', status: 'down', badge: 'DOWN ×' },
          { id: 'api3', label: 'API #3', sublabel: 'Sano · 700 QPS', kind: 'api', x: 585, y: 340, tone: 'blue', status: 'highlighted' },
        ],
        edges: [
          { id: 'e-c-lb', from: 'client', to: 'lb', type: 'request', label: 'Tráfico' },
          { id: 'e-lb-1', from: 'lb', to: 'api1', type: 'response', label: 'OK' },
          { id: 'e-lb-2', from: 'lb', to: 'api2', type: 'error', label: 'Sin respuesta', dashed: true },
          { id: 'e-lb-3', from: 'lb', to: 'api3', type: 'response', label: 'OK' },
        ],
        sequence: [
          { edgeId: 'e-c-lb', durationMs: 650, dwellMs: 140 },
          { edgeId: 'e-lb-2', durationMs: 620, dwellMs: 180, burst: 'fail' },
          { edgeId: 'e-lb-1', durationMs: 680, dwellMs: 320, burst: 'ok' },
          { edgeId: 'e-lb-3', durationMs: 680, dwellMs: 320, burst: 'ok', parallelWithPrev: true },
        ],
        simPreset: { qps: 1400, replicas: 3, cacheEnabled: true, nodeFailure: true },
      },
      {
        id: 'lb-4',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: 'Reglas clave de Balanceo de Carga',
        paragraphs: [
          'Un buen balanceador convierte varios servidores pequeños en un servicio de alta disponibilidad:',
        ],
        recapTable: {
          headers: ['Concepto', 'Para qué sirve', 'Buena práctica 2026'],
          rows: [
            ['Escalar vertical → horizontal', 'Crecer sin sobre-ingeniería', 'Sube RAM/CPU primero; salta a horizontal cuando 1 caja no aguante o no pueda caer'],
            ['L4 vs. L7', 'Enrutar conexiones vs. HTTP', 'L4 es ultrarrápido (IP/puerto); L7 entiende rutas (/api vs /img) y cabeceras'],
            ['Round-Robin vs. Least Conn.', 'Repartir carga entre nodos', 'Least Connections ayuda con cargas dispares, pero ojo con HTTP/2 multiplexado'],
            ['Multi-AZ + 2 LBs + S3', 'Quitar puntos únicos de fallo', 'Sesiones en Redis, archivos en Object Storage (jamás disco local) y 2+ zonas'],
          ],
        },
        hudPills: [
          { label: 'Regla N+1', value: 'Mínimo 2 réplicas en prod', tone: 'olive' },
        ],
        nodes: [
          { id: 'client', label: 'Clientes', sublabel: 'Alta disponibilidad', kind: 'client', x: 135, y: 220, tone: 'amber', status: 'normal' },
          { id: 'lb', label: 'Balanceador', sublabel: 'Health Checks', kind: 'lb', x: 380, y: 220, tone: 'olive', status: 'highlighted' },
          { id: 'api', label: 'Pool Stateless', sublabel: 'Margen N+1', kind: 'api', x: 620, y: 220, tone: 'blue', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'lb', type: 'request', label: 'HTTPS' },
          { id: 'e2', from: 'lb', to: 'api', type: 'response', label: '99.95% SLA' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 750, dwellMs: 160 },
          { edgeId: 'e2', durationMs: 750, dwellMs: 380, burst: 'ok' },
        ],
      },
    ],
  },

  {
    id: 'cache-y-cdn',
    moduleId: '03-escalado',
    levelId: 2,
    title: 'Estrategias de Caché y CDN',
    summary:
      'Cache-Aside, TTL, cómo evitar el efecto estampida y cómo una CDN acerca imágenes y videos a milisegundos del usuario.',
    durationMin: 9,
    difficulty: 'Principiante',
    recommended4thSem: true,
    available: true,
    relatedChallengeIds: ['reto-cache-stampede'],
    youWillLearn: [
      'Cómo funciona el patrón Cache-Aside paso a paso (Hit vs. Miss)',
      'Por qué toda clave en caché necesita un TTL (fecha de vencimiento)',
      'Qué diferencia a Redis (datos dinámicos) de una CDN (archivos estáticos)',
      'Cómo medir el ahorro real de CPU en base de datos',
    ],
    defaultSim: {
      qps: 1500,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 120,
      nodeFailure: false,
      protocol: 'REST',
    },
    mission: {
      title: 'Mini-misión: Protege la BD en un pico de 1,500 QPS',
      goalText: 'Activa la Caché Redis y mantén la latencia p95 debajo de 80 ms con 0% de errores.',
      hint: 'Enciende Caché Redis en el Simulador What-If.',
      initialSim: { qps: 1500, replicas: 3, cacheEnabled: false, cacheTtlSec: 120, nodeFailure: false, protocol: 'REST' },
      evaluate: (params, res) => ({
        passed: params.cacheEnabled && res.p95LatencyMs < 80 && res.errorRatePct === 0,
        progressText: `Caché: ${params.cacheEnabled ? 'ON' : 'OFF'} · p95: ${res.p95LatencyMs} ms · Hit: ${res.cacheHitRatePct}%`,
      }),
    },
    steps: [
      {
        id: 'cache-1',
        shortTitle: 'Cache Miss',
        tag: 'CONTEXTO',
        title: 'Cache-Aside: qué ocurre la primera vez (Miss)',
        paragraphs: [
          'En Cache-Aside, tu API siempre pregunta primero a Redis. Si el dato aún no está (Cache Miss), la API lo lee de PostgreSQL, lo guarda en Redis con un TTL de 60 segundos y responde al usuario.',
        ],
        hudPills: [
          { label: '1.ª petición', value: 'Cache MISS → va a BD', tone: 'amber' },
          { label: 'Guarda en RAM', value: 'SET con TTL 60s', tone: 'olive' },
        ],
        changedNodeIds: ['cache', 'db'],
        nodes: [
          { id: 'client', label: 'Usuario #1', sublabel: 'Primera visita', kind: 'client', x: 110, y: 225, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'API', sublabel: 'Cache-Aside', kind: 'api', x: 345, y: 225, tone: 'blue', status: 'normal' },
          { id: 'cache', label: 'Redis', sublabel: 'Vacío al inicio', kind: 'cache', x: 575, y: 115, tone: 'amber', status: 'highlighted', badge: 'MISS' },
          { id: 'db', label: 'PostgreSQL', sublabel: 'Lee disco · 25 ms', kind: 'db', x: 595, y: 315, tone: 'lavender', status: 'highlighted' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'GET /curso' },
          { id: 'e2', from: 'api', to: 'cache', type: 'event', label: '1. ¿Está? No' },
          { id: 'e3', from: 'api', to: 'db', type: 'request', label: '2. SELECT' },
          { id: 'e4', from: 'db', to: 'api', type: 'response', label: '3. Datos' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 700, dwellMs: 140 },
          { edgeId: 'e2', durationMs: 650, dwellMs: 180 },
          { edgeId: 'e3', durationMs: 700, dwellMs: 220 },
          { edgeId: 'e4', durationMs: 700, dwellMs: 360, burst: 'ok' },
        ],
      },
      {
        id: 'cache-2',
        shortTitle: 'Cache Hit',
        tag: 'SOLUCIÓN',
        title: 'Los siguientes 1,000 usuarios salen en 2 ms (Hit)',
        paragraphs: [
          'Ahora el dato vive en RAM. Las siguientes peticiones rebotan directo desde Redis en ~2 ms sin despertar a la base de datos.',
          'Recuerda el balance del TTL: un TTL muy corto golpea demasiado a la BD; un TTL demasiado largo puede mostrar precios o stock desactualizados.',
        ],
        whatChanged: [
          { type: '+', text: 'Lecturas repetidas resueltas en RAM (~2 ms)' },
          { type: '-', text: 'Base de datos queda libre para escrituras importantes' },
        ],
        hudPills: [
          { label: 'Hit Rate', value: '85%–95%', tone: 'olive' },
          { label: 'Latencia RAM', value: '~2 ms', tone: 'olive' },
        ],
        changedNodeIds: ['cache'],
        nodes: [
          { id: 'client', label: '1,000 Usuarios', sublabel: 'Misma consulta', kind: 'client', x: 115, y: 225, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'API', sublabel: 'Hit directo', kind: 'api', x: 355, y: 225, tone: 'blue', status: 'normal' },
          { id: 'cache', label: 'Redis', sublabel: 'TTL 60s activo', kind: 'cache', x: 590, y: 120, tone: 'olive', status: 'highlighted', badge: 'HIT 90%' },
          { id: 'db', label: 'PostgreSQL', sublabel: 'En reposo', kind: 'db', x: 605, y: 315, tone: 'lavender', status: 'dimmed' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'GET /curso' },
          { id: 'e2', from: 'api', to: 'cache', type: 'request', label: 'GET curso:1' },
          { id: 'e3', from: 'cache', to: 'api', type: 'response', label: 'HIT 2 ms' },
          { id: 'e4', from: 'api', to: 'client', type: 'response', label: '200 Rápido' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 560, dwellMs: 120 },
          { edgeId: 'e3', durationMs: 560, dwellMs: 120, burst: 'ok' },
          { edgeId: 'e4', durationMs: 650, dwellMs: 360, burst: 'ok' },
        ],
      },
      {
        id: 'cache-3',
        shortTitle: 'CDN Edge',
        tag: 'TÉCNICA',
        title: 'CDN: acerca imágenes y videos a la ciudad del usuario',
        paragraphs: [
          'Si tu servidor está en Estados Unidos pero tu usuario está en Lima, cada imagen recorre miles de kilómetros por fibra óptica.',
          'Una CDN (como Cloudflare o CloudFront) guarda copias de tus archivos estáticos (imágenes, CSS, JS, videos) en servidores locales (Edge) en cada país. El usuario descarga en ~15 ms sin tocar tu servidor.',
        ],
        callout: {
          kind: 'idea',
          title: 'Regla simple',
          text: 'CDN = caché geográfica para archivos estáticos (imágenes, JS, video). Redis = caché de datos dinámicos (JSON, sesiones, contadores).',
        },
        hudPills: [
          { label: 'Latencia Lima → Edge', value: '~15 ms', tone: 'olive' },
          { label: 'Sin CDN (Lima → USA)', value: '~130 ms', tone: 'amber' },
        ],
        changedNodeIds: ['cdn'],
        nodes: [
          { id: 'client', label: 'Usuario en Lima', sublabel: 'Pide logo + video', kind: 'client', x: 125, y: 220, tone: 'amber', status: 'normal' },
          {
            id: 'cdn',
            label: 'CDN Edge Lima',
            sublabel: 'Copia local · 15 ms',
            kind: 'cdn',
            x: 390,
            y: 220,
            tone: 'olive',
            status: 'highlighted',
            badge: 'EDGE HIT',
            inspector: {
              role: 'Sirve archivos estáticos desde el nodo geográfico más cercano al usuario.',
              analogy: 'Una tienda de barrio que ya tiene stock local en vez de pedirlo a la fábrica central.',
              samplePayload: 'CF-Cache-Status: HIT · Age: 420s',
            },
          },
          { id: 'api', label: 'Origen (USA)', sublabel: 'Sin carga estática', kind: 'api', x: 645, y: 220, tone: 'blue', status: 'dimmed' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'cdn', type: 'request', label: 'GET /hero.webp' },
          { id: 'e2', from: 'cdn', to: 'client', type: 'response', label: '15 ms local' },
          { id: 'e3', from: 'cdn', to: 'api', type: 'event', label: 'Solo 1.ª vez', dashed: true },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 680, dwellMs: 140 },
          { edgeId: 'e2', durationMs: 680, dwellMs: 380, burst: 'ok' },
        ],
      },
      {
        id: 'cache-3b',
        shortTitle: 'Stampede y Evicción',
        tag: 'PROBLEMA',
        title: 'Fallos reales de Caché: Stampede, LRU/LFU y Write-Back',
        paragraphs: [
          'Una caché rápida puede provocar su propia caída: si una clave popular vence al mismo segundo para 10,000 usuarios, todos fallan a la vez y tumban la base de datos (Cache Stampede). Solución: agrupar solicitudes por clave (coalescing), escalonar TTL con jitter y renovar antes de caducar.',
          'Distingue políticas: LRU expulsa lo menos reciente y LFU lo menos frecuente (ambas por falta de RAM), distinto de invalidar por borrado cuando el dato cambia. Y jamás cachees dinero o stock final sin control: usa Write-Through para consistencia y evita Write-Back si no toleras perder escrituras al caer la caché.',
        ],
        callout: {
          kind: 'warning',
          title: 'Cache-Busting en CDN',
          text: 'Para archivos estáticos (JS/CSS/imágenes), usa nombres con hash (`app.3f9a.js`) con caché de 1 año en la CDN: al desplegar una nueva versión, el nombre cambia y los usuarios nunca ven código viejo.',
        },
        hudPills: [
          { label: 'Anti-Stampede', value: 'Coalescing + Jitter TTL', tone: 'olive' },
          { label: 'Evicción RAM', value: 'LRU (reciente) / LFU (frecuente)', tone: 'blue' },
        ],
        changedNodeIds: ['cache'],
        nodes: [
          { id: 'users', label: '10k Usuarios', sublabel: 'Clave vence a la vez', kind: 'client', x: 105, y: 220, tone: 'amber', status: 'normal' },
          { id: 'cache', label: 'Redis + Lock', sublabel: '1 refresh · LRU/LFU', kind: 'cache', x: 375, y: 140, tone: 'olive', status: 'highlighted', badge: 'ANTI-STAMPEDE' },
          { id: 'db', label: 'PostgreSQL', sublabel: 'Protegida del pico', kind: 'db', x: 630, y: 260, tone: 'lavender', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'users', to: 'cache', type: 'request', label: 'Pide clave popular' },
          { id: 'e2', from: 'cache', to: 'db', type: 'event', label: 'Solo 1 refresco', dashed: true },
          { id: 'e3', from: 'cache', to: 'users', type: 'response', label: 'Comparte respuesta' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 650, dwellMs: 150, burst: 'ok' },
          { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'ok' },
        ],
      },
      {
        id: 'cache-4',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: 'Cuándo usar CDN vs. Caché Redis',
        paragraphs: ['Combinar ambas capas quita hasta el 90% del trabajo repetitivo de tu backend:'],
        recapTable: {
          headers: ['Capa', 'Qué guarda', 'Dónde vive'],
          rows: [
            ['CDN', 'Imágenes, videos, JS, CSS, páginas públicas', 'Servidores Edge en todo el mundo'],
            ['Redis (Cache-Aside)', 'Consultas JSON, perfiles, rankings, sesiones', 'RAM junto a tus servidores API'],
            ['TTL', 'Expiración automática en segundos', 'Obligatorio para evitar datos viejos'],
          ],
        },
        hudPills: [{ label: 'Ahorro típico', value: '−80% tráfico a origen', tone: 'olive' }],
        nodes: [
          { id: 'client', label: 'Usuario', sublabel: 'Rápido en todo el mundo', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
          { id: 'cdn', label: 'CDN Edge', sublabel: 'Estáticos', kind: 'cdn', x: 340, y: 140, tone: 'olive', status: 'highlighted' },
          { id: 'cache', label: 'Redis RAM', sublabel: 'Datos dinámicos', kind: 'cache', x: 560, y: 265, tone: 'blue', status: 'highlighted' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'cdn', type: 'response', label: 'Estáticos' },
          { id: 'e2', from: 'client', to: 'cache', type: 'request', label: 'Datos JSON' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 750, dwellMs: 260, burst: 'ok' },
          { edgeId: 'e2', durationMs: 750, dwellMs: 260, burst: 'ok', parallelWithPrev: true },
        ],
      },
    ],
  },

  // =========================================================================
  // MÓDULO 04 · ALMACENAMIENTO
  // =========================================================================
  {
    id: 'sql-vs-nosql-indices',
    moduleId: '04-almacenamiento',
    levelId: 2,
    title: 'SQL vs. NoSQL, Índices y Transacciones',
    summary:
      'Cuándo elegir tablas relacionales o documentos, cómo un índice B-Tree acelera búsquedas 100× y por qué ACID protege el dinero.',
    durationMin: 10,
    difficulty: 'Principiante',
    recommended4thSem: true,
    available: true,
    relatedChallengeIds: ['reto-indice-bloqueos', 'audit-asiento-carrera'],
    youWillLearn: [
      'La analogía del índice de un libro para entender índices B-Tree',
      'Qué garantiza una transacción ACID (todo o nada)',
      'Cuándo elegir SQL (PostgreSQL) frente a NoSQL (MongoDB / Redis)',
      'El costo real de crear demasiados índices en escrituras',
    ],
    defaultSim: {
      qps: 850,
      replicas: 2,
      cacheEnabled: false,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'REST',
    },
    mission: {
      title: 'Mini-misión: Alivia la saturación de la Base de Datos',
      goalText: 'Con 1,050 QPS de consultas, baja la CPU de la BD debajo de 40% y la latencia p95 debajo de 80 ms.',
      hint: 'Combina caché de lecturas repetidas y suficientes réplicas API.',
      initialSim: { qps: 1050, replicas: 2, cacheEnabled: false, cacheTtlSec: 90, nodeFailure: false, protocol: 'REST' },
      evaluate: (_params, res) => ({
        passed: res.dbCpuPct < 40 && res.p95LatencyMs < 80 && res.errorRatePct === 0,
        progressText: `CPU BD: ${res.dbCpuPct}% · p95: ${res.p95LatencyMs} ms`,
      }),
    },
    steps: [
      {
        id: 'sql-1',
        shortTitle: 'Sin Índice',
        tag: 'PROBLEMA',
        title: 'Full Table Scan: leer 1 millón de páginas para buscar 1 nombre',
        paragraphs: [
          'Si buscas WHERE email = "ana@uni.pe" en una tabla de 1 millón de filas sin índice, la base de datos tiene que revisar fila por fila desde la 1 hasta la 1,000,000.',
          'Eso se llama Full Table Scan: dispara la CPU de la base de datos y convierte una consulta simple en 800 milisegundos de espera.',
        ],
        hudPills: [
          { label: 'Filas leídas', value: '1,000,000 (100%)', tone: 'coral' },
          { label: 'Tiempo SQL', value: '~820 ms', tone: 'coral' },
        ],
        changedNodeIds: ['db'],
        nodes: [
          { id: 'api', label: 'API Usuarios', sublabel: 'WHERE email = ...', kind: 'api', x: 170, y: 220, tone: 'blue', status: 'normal' },
          { id: 'db', label: 'Tabla sin índice', sublabel: 'Escanea 1M filas', kind: 'db', x: 530, y: 220, tone: 'coral', status: 'hot', badge: '820 ms' },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'SELECT email' },
          { id: 'e2', from: 'db', to: 'api', type: 'error', label: 'Lento 820 ms' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 780, dwellMs: 420 },
          { edgeId: 'e2', durationMs: 920, dwellMs: 360, burst: 'fail' },
        ],
      },
      {
        id: 'sql-2',
        shortTitle: 'Índice B-Tree',
        tag: 'SOLUCIÓN',
        title: 'El índice B-Tree: saltar directo a la página correcta',
        paragraphs: [
          'Crear CREATE INDEX idx_email ON usuarios(email) organiza las llaves en un árbol ordenado (B-Tree), igual que el índice alfabético por niveles de un libro: en ~3 saltos encuentras la página exacta de 8 KB en disco.',
          'En índices compuestos como (tenant_id, status, created_at), las columnas iniciales suelen guiar mejor la búsqueda (prefijo izquierdo), aunque PostgreSQL 18 ya incluye skip scan en ciertos casos. Usa siempre EXPLAIN (ANALYZE, BUFFERS) para medir páginas reales leídas antes de optimizar a ciegas.',
        ],
        whatChanged: [
          { type: '+', text: 'Árbol B-Tree visual: baja de escaneo completo a ~3 saltos ordenados' },
          { type: '+', text: 'EXPLAIN (ANALYZE, BUFFERS) verifica el plan real (en datos de prueba, no a ciegas en prod)' },
        ],
        hudPills: [
          { label: 'Saltos B-Tree', value: '~3 niveles (O(log N))', tone: 'olive' },
          { label: 'Diagnóstico', value: 'EXPLAIN (ANALYZE, BUFFERS)', tone: 'blue' },
        ],
        infoCard: {
          title: 'Escaneo vs. Índice B-Tree (ejemplo)',
          rows: [
            { label: 'Sin índice', value: 'Recorre toda la tabla', highlight: 'bad' },
            { label: 'Con B-Tree', value: '3 saltos ordenados' },
            { label: 'Costo escritura', value: 'Cada INSERT actualiza el árbol', highlight: 'warn' },
          ],
        },
        changedNodeIds: ['idx', 'db'],
        nodes: [
          { id: 'api', label: 'API Usuarios', sublabel: 'WHERE id = 65', kind: 'api', x: 100, y: 220, tone: 'blue', status: 'normal' },
          { id: 'idx', label: 'Árbol B-Tree', sublabel: '40|80 → 50|65', kind: 'btree', x: 365, y: 155, tone: 'olive', status: 'highlighted', badge: 'O(log N)' },
          { id: 'db', label: 'Páginas 8 KB', sublabel: 'Salto directo a fila', kind: 'pages', x: 645, y: 235, tone: 'lavender', status: 'highlighted' },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'idx', type: 'request', label: 'Busca email' },
          { id: 'e2', from: 'idx', to: 'db', type: 'request', label: 'Puntero directo' },
          { id: 'e3', from: 'db', to: 'api', type: 'response', label: '2 ms' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 620, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 560, dwellMs: 140 },
          { edgeId: 'e3', durationMs: 650, dwellMs: 380, burst: 'ok' },
        ],
      },
      {
        id: 'sql-3',
        shortTitle: 'ACID',
        tag: 'CLAVE',
        title: 'Transacciones ACID: todo se cumple o nada se guarda',
        paragraphs: [
          'Imagina transferir S/ 100 de tu cuenta a la de un amigo: (1) restar S/ 100 a ti, (2) sumar S/ 100 a tu amigo. ¿Qué pasa si se va la luz justo entre el paso 1 y el paso 2?',
          'Una transacción ACID envuelve ambos pasos como un solo bloque atómico: si falla el paso 2, la base de datos deshace automáticamente el paso 1 (ROLLBACK) y nadie pierde dinero.',
        ],
        callout: {
          kind: 'idea',
          title: 'Cuándo elegir SQL por defecto',
          text: 'Si tus datos tienen relaciones claras (usuarios, pedidos, pagos, inventario) o requieren ACID, empieza siempre con PostgreSQL.',
        },
        hudPills: [
          { label: 'Atomicidad', value: 'Todo o nada (COMMIT/ROLLBACK)', tone: 'olive' },
          { label: 'Motor ideal', value: 'PostgreSQL / MySQL', tone: 'lavender' },
        ],
        changedNodeIds: ['db'],
        nodes: [
          { id: 'api', label: 'API Pagos', sublabel: 'BEGIN TRANSACTION', kind: 'api', x: 165, y: 220, tone: 'blue', status: 'normal' },
          { id: 'db', label: 'PostgreSQL ACID', sublabel: '-100 A · +100 B = COMMIT', kind: 'db', x: 525, y: 220, tone: 'olive', status: 'highlighted', badge: 'ATÓMICO' },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'Tx: -100 / +100' },
          { id: 'e2', from: 'db', to: 'api', type: 'response', label: 'COMMIT OK' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 800, dwellMs: 260 },
          { edgeId: 'e2', durationMs: 800, dwellMs: 400, burst: 'ok' },
        ],
      },
      {
        id: 'sql-3b',
        shortTitle: 'Concurrencia',
        tag: 'PROBLEMA',
        title: 'Dos compradores, un solo asiento: Pesimista vs. Optimista',
        paragraphs: [
          'ACID por sí solo NO evita que dos compradores que leen "Asiento 14 disponible" al mismo milisegundo terminen comprándolo ambos si separas el SELECT y el UPDATE.',
          'Dos formas correctas: (1) Bloqueo pesimista (`SELECT ... FOR UPDATE`: tomas una ficha única en transacción corta), o (2) Control optimista/condicional (`UPDATE seats SET state=\'HELD\' WHERE seat_id=14 AND state=\'AVAILABLE\' RETURNING *`). Jamás mantengas una transacción abierta esperando una pasarela de pago.',
        ],
        callout: {
          kind: 'warning',
          title: 'Aislamiento Serializable',
          text: 'En nivel Serializable, PostgreSQL puede abortar una transacción en conflicto devolviendo SQLSTATE 40001: tu backend debe reintentar la transacción completa (no es un HTTP 400).',
        },
        hudPills: [
          { label: 'Invariante', value: 'Máx. 1 dueño por asiento', tone: 'olive' },
          { label: 'Regla', value: 'Transacciones ultracortas', tone: 'amber' },
        ],
        changedNodeIds: ['db'],
        nodes: [
          { id: 'b1', label: 'Comprador A', sublabel: 'Llega 1.º (12:00.001)', kind: 'client', x: 105, y: 120, tone: 'olive', status: 'normal' },
          { id: 'b2', label: 'Comprador B', sublabel: 'Llega a la vez', kind: 'client', x: 105, y: 315, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'API Reservas', sublabel: 'UPDATE condicional', kind: 'api', x: 365, y: 215, tone: 'blue', status: 'highlighted' },
          { id: 'db', label: 'PostgreSQL', sublabel: 'Asiento 14: 1 ganador', kind: 'db', x: 625, y: 215, tone: 'olive', status: 'highlighted', badge: 'ROW LOCK' },
        ],
        edges: [
          { id: 'e1', from: 'b1', to: 'api', type: 'request', label: 'Reserva #14' },
          { id: 'e2', from: 'b2', to: 'api', type: 'request', label: 'Reserva #14' },
          { id: 'e3', from: 'api', to: 'db', type: 'response', label: 'A → HELD OK' },
          { id: 'e4', from: 'api', to: 'b2', type: 'error', label: 'B → 409 Conflict' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 600, dwellMs: 100 },
          { edgeId: 'e2', durationMs: 600, dwellMs: 100, parallelWithPrev: true },
          { edgeId: 'e3', durationMs: 650, dwellMs: 220, burst: 'ok' },
          { edgeId: 'e4', durationMs: 650, dwellMs: 320, burst: 'fail' },
        ],
      },
      {
        id: 'sql-4',
        shortTitle: 'SQL + 4 NoSQL',
        tag: 'RESUMEN',
        title: 'SQL por defecto y las 4 familias NoSQL reales',
        paragraphs: ['Empieza con PostgreSQL (SQL) y cambia a una de las 4 familias NoSQL solo con un motivo claro de acceso:'],
        recapTable: {
          headers: ['Familia / Motor', 'Analogía sencilla', 'Caso ideal'],
          rows: [
            ['SQL (PostgreSQL)', 'Tablas con reglas y transacciones ACID', 'Pedidos, pagos, reservas, 85% de apps'],
            ['Clave–Valor (Redis / DynamoDB)', 'Casillero numerado ultrarrápido', 'Caché, sesiones con TTL, rate limiting'],
            ['Documentos (MongoDB)', 'Expedientes JSON con campos flexibles', 'Catálogos heterogéneos y perfiles'],
            ['Columnas Anchas (Cassandra / Scylla)', 'Archivadores por clave de partición', 'Chats masivos, eventos y series temporales'],
            ['Grafos (Neo4j)', 'Mapa de nodos y relaciones directas', 'Amigos de amigos, detección de fraude'],
          ],
        },
        hudPills: [{ label: 'Regla 85%', value: 'PostgreSQL cubre casi todo al inicio', tone: 'olive' }],
        nodes: [
          { id: 'api', label: 'Tu Backend', sublabel: 'Elige según el dato', kind: 'api', x: 145, y: 220, tone: 'blue', status: 'normal' },
          { id: 'sql', label: 'PostgreSQL', sublabel: 'Relacional + ACID', kind: 'db', x: 515, y: 125, tone: 'lavender', status: 'highlighted' },
          { id: 'nosql', label: 'Redis / Mongo', sublabel: 'RAM o Documentos', kind: 'cache', x: 515, y: 315, tone: 'olive', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'sql', type: 'request', label: 'Transacciones' },
          { id: 'e2', from: 'api', to: 'nosql', type: 'response', label: 'Caché / Docs' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 750, dwellMs: 280, burst: 'ok' },
          { edgeId: 'e2', durationMs: 750, dwellMs: 280, burst: 'ok', parallelWithPrev: true },
        ],
      },
    ],
  },

  {
    id: 'replicacion-sharding-cap',
    moduleId: '04-almacenamiento',
    levelId: 2,
    title: 'Replicación, Sharding y Teorema CAP',
    summary:
      'Escala tus datos más allá de una sola máquina entendiendo réplicas de lectura, particionado horizontal y el trade-off CAP.',
    durationMin: 11,
    difficulty: 'Avanzado',
    recommended4thSem: false,
    available: true,
    relatedChallengeIds: ['reto-replication-lag', 'reto-hot-shard'],
    youWillLearn: [
      'Cómo separan lecturas y escrituras el Líder y sus Réplicas',
      'Qué es el retardo de replicación (Replication Lag)',
      'Cuándo necesitas Sharding horizontal (dividir una tabla gigante)',
      'Qué te obliga a elegir el Teorema CAP cuando se corta la red',
    ],
    defaultSim: {
      qps: 1800,
      replicas: 4,
      cacheEnabled: true,
      cacheTtlSec: 120,
      nodeFailure: false,
      protocol: 'gRPC',
    },
    mission: {
      title: 'Mini-misión: Soporta 2,000 QPS sin errores',
      goalText: 'Escala la configuración en What-If para sostener 2,000 QPS con 0% de errores y p95 menor a 110 ms.',
      hint: 'Activa Caché Redis, sube réplicas a 4+ y prueba gRPC.',
      initialSim: { qps: 2000, replicas: 2, cacheEnabled: false, cacheTtlSec: 120, nodeFailure: false, protocol: 'REST' },
      evaluate: (params, res) => ({
        passed: params.qps >= 2000 && res.errorRatePct === 0 && res.p95LatencyMs < 110,
        progressText: `Actual: ${params.qps} QPS · p95 ${res.p95LatencyMs} ms · Errores ${res.errorRatePct}%`,
      }),
    },
    steps: [
      {
        id: 'rep-1',
        shortTitle: 'Réplicas',
        tag: 'SOLUCIÓN',
        title: 'Líder + Réplicas de Lectura: divide y vencerás',
        paragraphs: [
          'Cuando una sola base de datos se queda corta para tantas lecturas, agregamos Réplicas de Lectura. Todas las escrituras van al Líder, pero copiar los cambios a las réplicas toma milisegundos o segundos (Replication Lag).',
          'Si un usuario edita su perfil y recarga al instante, podría leer una réplica atrasada y ver su dato viejo. Solución: garantía Read-Your-Writes (leer del Líder o comprobar la posición LSN tras escribir; nunca usar un `sleep(2s)` fijo).',
        ],
        hudPills: [
          { label: 'Escrituras', value: 'Solo al Líder', tone: 'amber' },
          { label: 'Lecturas', value: 'Repartidas en Réplicas', tone: 'olive' },
        ],
        changedNodeIds: ['r1', 'r2'],
        nodes: [
          { id: 'api', label: 'API', sublabel: 'Separa R / W', kind: 'api', x: 120, y: 220, tone: 'blue', status: 'normal' },
          { id: 'leader', label: 'BD Líder', sublabel: 'Escrituras (W)', kind: 'db', x: 375, y: 120, tone: 'amber', status: 'highlighted', badge: 'LÍDER' },
          { id: 'r1', label: 'Réplica #1', sublabel: 'Lecturas (R)', kind: 'db', x: 615, y: 120, tone: 'lavender', status: 'highlighted' },
          { id: 'r2', label: 'Réplica #2', sublabel: 'Lecturas (R)', kind: 'db', x: 540, y: 315, tone: 'lavender', status: 'highlighted' },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'leader', type: 'request', label: 'POST (Write)' },
          { id: 'e2', from: 'leader', to: 'r1', type: 'event', label: 'Replica', dashed: true },
          { id: 'e3', from: 'leader', to: 'r2', type: 'event', dashed: true },
          { id: 'e4', from: 'api', to: 'r2', type: 'response', label: 'GET (Read)' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
          { edgeId: 'e2', durationMs: 680, dwellMs: 160 },
          { edgeId: 'e3', durationMs: 680, dwellMs: 160, parallelWithPrev: true },
          { edgeId: 'e4', durationMs: 700, dwellMs: 360, burst: 'ok' },
        ],
      },
      {
        id: 'rep-2',
        shortTitle: 'Sharding',
        tag: 'TÉCNICA',
        title: 'Sharding: partir una tabla gigante entre varias máquinas',
        paragraphs: [
          'Si ya tienes miles de millones de filas y ni siquiera caben en un disco, usas Sharding: repartes los usuarios por una clave (ej. A–M van al Shard 1, N–Z van al Shard 2).',
          'Es el último recurso de escalado: hace los JOINs entre shards muy difíciles y complica los respaldos.',
        ],
        callout: {
          kind: 'warning',
          title: 'Regla de oro',
          text: 'Primero índices → luego caché Redis → luego réplicas de lectura → y solo si nada basta, Sharding.',
        },
        hudPills: [
          { label: 'Clave de partición', value: 'user_id % 2', tone: 'blue' },
          { label: 'Complejidad', value: 'Alta (último recurso)', tone: 'coral' },
        ],
        changedNodeIds: ['s1', 's2'],
        nodes: [
          { id: 'api', label: 'Router Shards', sublabel: 'hash(user_id)', kind: 'lb', x: 155, y: 220, tone: 'olive', status: 'highlighted' },
          { id: 's1', label: 'Shard A–M', sublabel: '50% usuarios', kind: 'db', x: 540, y: 120, tone: 'lavender', status: 'normal', badge: 'SHARD 1' },
          { id: 's2', label: 'Shard N–Z', sublabel: '50% usuarios', kind: 'db', x: 540, y: 315, tone: 'blue', status: 'normal', badge: 'SHARD 2' },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 's1', type: 'request', label: 'Ana (A–M)' },
          { id: 'e2', from: 'api', to: 's2', type: 'event', label: 'Pablo (N–Z)' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 760, dwellMs: 280, burst: 'ok' },
          { edgeId: 'e2', durationMs: 760, dwellMs: 280, burst: 'ok', parallelWithPrev: true },
        ],
      },
      {
        id: 'rep-2b',
        shortTitle: 'Consistent Hashing',
        tag: 'TÉCNICA',
        title: 'Anillo de Consistent Hashing y Nodos Virtuales',
        paragraphs: [
          'Si repartes shards con `hash(key) % N` y pasas de 4 a 5 servidores, casi el 80% de las llaves cambian de dueño de golpe. En un Anillo de Consistent Hashing, cada shard ocupa varios puntos del círculo (nodos virtuales): al añadir un servidor, solo se mueve ~1/N de las llaves vecinas.',
          'Matiz crucial de producción: los nodos virtuales equilibran *muchas llaves distintas*, pero NO dividen una única clave viral (Hot Key). Para una clave muy popular necesitas caché o subparticionado.',
        ],
        hudPills: [
          { label: 'Al sumar 1 nodo', value: 'Solo ~1/N llaves se mueven', tone: 'olive' },
          { label: 'Límite real', value: 'No divide 1 sola Hot Key', tone: 'amber' },
        ],
        changedNodeIds: ['ring'],
        nodes: [
          { id: 'api', label: 'Router', sublabel: 'Calcula hash(key)', kind: 'lb', x: 120, y: 220, tone: 'blue', status: 'normal' },
          { id: 'ring', label: 'Anillo Hash + Vnodes', sublabel: 'S1 · S2 · S3 equilibrados', kind: 'ring', x: 385, y: 220, tone: 'olive', status: 'highlighted', badge: '~1/N mov.' },
          { id: 's2', label: 'Shard S2', sublabel: 'Recibe arco asignado', kind: 'db', x: 645, y: 220, tone: 'lavender', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'ring', type: 'request', label: 'hash(user:42)' },
          { id: 'e2', from: 'ring', to: 's2', type: 'response', label: 'Siguiente nodo horario' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 680, dwellMs: 180 },
          { edgeId: 'e2', durationMs: 680, dwellMs: 360, burst: 'ok' },
        ],
      },
      {
        id: 'rep-3',
        shortTitle: 'Teorema CAP',
        tag: 'RESUMEN',
        title: 'Teorema CAP sin mitos: qué decides durante una partición',
        paragraphs: [
          'CAP NO significa "elige 2 de 3 para toda la base de datos por marketing". Durante una partición de red (P) que separa réplicas, no puedes garantizar a la vez consistencia linealizable (una única historia global, distinta de la C de ACID) y disponibilidad formal (que todo nodo vivo responda).',
          'Por eso decides por operación: en pagos o reservas prefieres rechazar temporalmente (CP) antes que vender dos veces; en likes o vistas prefieres aceptar escrituras que luego convergen (AP / consistencia eventual).',
        ],
        recapTable: {
          headers: ['Elección CAP', 'Qué prioriza', 'Ejemplo real'],
          rows: [
            ['CP (Consistencia)', 'Nunca devolver saldo viejo o duplicado', 'Transferencias bancarias, reservas de asientos'],
            ['AP (Disponibilidad)', 'Responder siempre aunque tarde 1s en sincronizar', 'Feeds sociales, carrito, vistas de video'],
          ],
        },
        hudPills: [
          { label: 'CP', value: 'Dato exacto > disponibilidad', tone: 'lavender' },
          { label: 'AP', value: 'Siempre online > inmediatez', tone: 'olive' },
        ],
        nodes: [
          { id: 'n1', label: 'Región América', sublabel: 'Nodo A', kind: 'db', x: 165, y: 220, tone: 'olive', status: 'highlighted' },
          { id: 'n2', label: 'Región Europa', sublabel: 'Enlace cortado', kind: 'db', x: 545, y: 220, tone: 'coral', status: 'hot', badge: 'PARTICIÓN' },
        ],
        edges: [{ id: 'e1', from: 'n1', to: 'n2', type: 'error', label: 'Red cortada (P)', dashed: true }],
        sequence: [{ edgeId: 'e1', durationMs: 850, dwellMs: 420, burst: 'fail' }],
      },
    ],
  },
]
