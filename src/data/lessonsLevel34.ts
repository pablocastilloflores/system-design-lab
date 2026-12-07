import type { Lesson } from './types'

export const LEVEL_3_AND_4_LESSONS: Lesson[] = [
  // =========================================================================
  // MÓDULO 05 · FIABILIDAD
  // =========================================================================
  {
    id: 'rate-limiting-retries',
    moduleId: '05-fiabilidad',
    levelId: 3,
    title: 'Rate Limiting, Reintentos y Circuit Breakers',
    summary:
      'Frena abusos con Token Bucket (HTTP 429) y evita que un servicio lento tumbe en cadena toda tu plataforma.',
    durationMin: 8,
    difficulty: 'Intermedio',
    recommended4thSem: false,
    available: true,
    relatedChallengeIds: ['reto-reintentos-400', 'reto-load-shedding', 'audit-retry-400'],
    youWillLearn: [
      'Cómo frena a un bot el algoritmo Token Bucket (429 Too Many Requests)',
      'Por qué reintentar con Backoff Exponencial evita agravar caídas',
      'Cómo un Circuit Breaker corta llamadas a un servicio roto para proteger al resto',
    ],
    defaultSim: {
      qps: 1200,
      replicas: 3,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'REST',
    },
    mission: {
      title: 'Mini-misión: Absorbe un pico abusivo sin caer',
      goalText: 'Con 1,800 QPS, logra que el sistema opere con 0% de errores y latencia p95 menor a 110 ms.',
      hint: 'Sube réplicas a 4 y asegúrate de tener la Caché Redis activa.',
      initialSim: { qps: 1800, replicas: 2, cacheEnabled: false, cacheTtlSec: 90, nodeFailure: false, protocol: 'REST' },
      evaluate: (params, res) => ({
        passed: params.qps >= 1800 && res.errorRatePct === 0 && res.p95LatencyMs < 110,
        progressText: `p95: ${res.p95LatencyMs} ms · Errores: ${res.errorRatePct}%`,
      }),
    },
    steps: [
      {
        id: 'rel-1',
        shortTitle: 'Rate Limiting',
        tag: 'SOLUCIÓN',
        title: 'Token Bucket: el portero que frena bots (429)',
        paragraphs: [
          'Imagina que un bot o un bug en el frontend dispara 500 peticiones por segundo desde un solo usuario. Sin protección, deja sin servicio a todos los demás.',
          'El Rate Limiter entrega un "balde de fichas" por usuario (ej. 60 por minuto). Cuando se vacían las fichas, rechaza en la puerta con 429 Too Many Requests sin gastar CPU del backend.',
        ],
        hudPills: [
          { label: 'Límite', value: '60 req / min por IP', tone: 'olive' },
          { label: 'Exceso', value: '429 Too Many Requests', tone: 'coral' },
        ],
        infoCard: {
          title: 'Token Bucket',
          rows: [
            { label: 'Balde máx.', value: '60 fichas / min' },
            { label: 'Usuario normal', value: '2/s → 200 OK', highlight: 'good' },
            { label: 'Bot abusivo', value: '500/s → 429', highlight: 'bad' },
          ],
        },
        changedNodeIds: ['lb'],
        nodes: [
          { id: 'user', label: 'Usuario Normal', sublabel: '2 req/s', kind: 'client', x: 120, y: 125, tone: 'olive', status: 'normal' },
          { id: 'bot', label: 'Bot Abusivo', sublabel: '500 req/s', kind: 'client', x: 120, y: 315, tone: 'coral', status: 'hot' },
          { id: 'lb', label: 'Rate Limiter', sublabel: 'Token Bucket (Redis)', kind: 'lb', x: 385, y: 220, tone: 'amber', status: 'highlighted', badge: '60/min' },
          { id: 'api', label: 'API Protegida', sublabel: 'Tráfico sano', kind: 'api', x: 640, y: 170, tone: 'blue', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'user', to: 'lb', type: 'request', label: 'Permitido' },
          { id: 'e2', from: 'lb', to: 'api', type: 'response', label: '200 OK' },
          { id: 'e3', from: 'bot', to: 'lb', type: 'error', label: '500/s' },
          { id: 'e4', from: 'lb', to: 'bot', type: 'error', label: '429 Bloqueado' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 650, dwellMs: 240, burst: 'ok' },
          { edgeId: 'e3', durationMs: 550, dwellMs: 120, parallelWithPrev: true },
          { edgeId: 'e4', durationMs: 550, dwellMs: 320, burst: 'fail' },
        ],
      },
      {
        id: 'rel-2',
        shortTitle: 'Circuit Breaker',
        tag: 'TÉCNICA',
        title: 'Circuit Breaker: el fusible eléctrico de tu arquitectura',
        paragraphs: [
          'Si el servicio de Pagos externo tarda 30 segundos y falla el 80% de las veces, seguir llamándolo bloqueará todos los hilos de tu API hasta tumbar toda la app.',
          'Un Circuit Breaker funciona como el disyuntor de tu casa: detecta fallos seguidos, "abre el circuito" por 30 segundos y devuelve un error rápido o respuesta alternativa sin colgar el sistema.',
        ],
        hudPills: [
          { label: 'Estado', value: 'OPEN (Protegiendo)', tone: 'amber' },
          { label: 'Efecto', value: 'Evita caída en cascada', tone: 'olive' },
        ],
        changedNodeIds: ['cb'],
        nodes: [
          { id: 'api', label: 'API Pedidos', sublabel: 'Sigue viva', kind: 'api', x: 135, y: 220, tone: 'blue', status: 'normal' },
          { id: 'cb', label: 'Circuit Breaker', sublabel: 'Circuito ABIERTO', kind: 'lb', x: 390, y: 220, tone: 'amber', status: 'highlighted', badge: 'OPEN' },
          { id: 'ext', label: 'Pasarela Externa', sublabel: 'Lenta / Caída', kind: 'service', x: 645, y: 220, tone: 'coral', status: 'down', badge: 'DOWN ×' },
        ],
        edges: [
          { id: 'e1', from: 'api', to: 'cb', type: 'request', label: 'Cobrar' },
          { id: 'e2', from: 'cb', to: 'api', type: 'response', label: 'Fallback rápido' },
          { id: 'e3', from: 'cb', to: 'ext', type: 'error', label: 'Cortado', dashed: true },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
          { edgeId: 'e2', durationMs: 700, dwellMs: 380, burst: 'ok' },
        ],
      },
      {
        id: 'rel-3',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: 'Las 3 defensas de fiabilidad en producción',
        paragraphs: ['Aplica estas 3 capas para que un fallo parcial nunca se convierta en caída total:'],
        recapTable: {
          headers: ['Patrón', 'Qué evita', 'Detalle clave 2026'],
          rows: [
            ['Rate Limiting + Retry-After', 'Bots y picos abusivos', 'Contadores atómicos en Redis; Retry-After avisa cuándo volver, no reserva cupo'],
            ['Backoff + Jitter + Timeouts', 'Tormentas de reintentos', 'Reintentar solo 503/timeout o SQLSTATE 40001; NUNCA HTTP 400 ni 403'],
            ['Circuit Breaker', 'Caídas en cascada', 'Abrir circuito y servir caché vieja (fallback) cuando un proveedor muere'],
            ['Load Shedding + Backpressure', 'Colapso total por sobrecarga', 'Descartar analíticas/recomendaciones primero para mantener Pagos vivos'],
          ],
        },
        hudPills: [{ label: 'Objetivo', value: 'Degradación elegante', tone: 'olive' }],
        nodes: [
          { id: 'lb', label: 'Rate Limiter', sublabel: 'Frena exceso', kind: 'lb', x: 175, y: 220, tone: 'olive', status: 'highlighted' },
          { id: 'api', label: 'Backend Resiliente', sublabel: 'Timeouts + Breaker', kind: 'api', x: 525, y: 220, tone: 'blue', status: 'normal' },
        ],
        edges: [{ id: 'e1', from: 'lb', to: 'api', type: 'response', label: 'Tráfico limpio' }],
        sequence: [{ edgeId: 'e1', durationMs: 850, dwellMs: 380, burst: 'ok' }],
      },
    ],
  },

  // =========================================================================
  // MÓDULO 06 · ARQUITECTURA
  // =========================================================================
  {
    id: 'monolito-microservicios-colas',
    moduleId: '06-arquitectura',
    levelId: 3,
    title: 'Monolito, Microservicios y Colas de Mensajes',
    summary:
      'Por qué empezar con un monolito modular y cómo una cola de mensajes (RabbitMQ / Kafka) desacopla tareas lentas sin hacer esperar al usuario.',
    durationMin: 9,
    difficulty: 'Intermedio',
    recommended4thSem: false,
    available: true,
    relatedChallengeIds: ['reto-dlq-cola', 'reto-transactional-outbox', 'audit-dual-write'],
    youWillLearn: [
      'Por qué un monolito modular suele vencer a microservicios al inicio',
      'Cómo una Cola de Mensajes responde al usuario en 30 ms y procesa en segundo plano',
      'Cómo absorben picos de escritura los Workers asíncronos',
    ],
    defaultSim: {
      qps: 800,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'REST',
    },
    mission: {
      title: 'Mini-misión: Acelera un backend saturado',
      goalText: 'Reduce la latencia p95 debajo de 60 ms con 1,000 QPS usando el protocolo más ligero y caché.',
      hint: 'Activa Caché Redis y cambia a gRPC o WebSocket.',
      initialSim: { qps: 1000, replicas: 2, cacheEnabled: false, cacheTtlSec: 90, nodeFailure: false, protocol: 'REST' },
      evaluate: (_params, res) => ({
        passed: res.p95LatencyMs < 60 && res.errorRatePct === 0,
        progressText: `Actual: p95 ${res.p95LatencyMs} ms`,
      }),
    },
    steps: [
      {
        id: 'arch-1',
        shortTitle: 'Bloqueo síncrono',
        tag: 'PROBLEMA',
        title: 'Hacer esperar al usuario mientras generas un PDF y envías un correo',
        paragraphs: [
          'El usuario compra una entrada. Si tu API espera a generar el PDF (1.5 s) y enviar el correo (2 s) antes de responder HTTP 200, el usuario ve la pantalla congelada casi 4 segundos.',
        ],
        hudPills: [
          { label: 'Espera usuario', value: '3,600 ms congelado', tone: 'coral' },
          { label: 'Riesgo', value: 'Si falla email, falla compra', tone: 'amber' },
        ],
        changedNodeIds: ['api'],
        nodes: [
          { id: 'client', label: 'Comprador', sublabel: 'Esperando 3.6 s', kind: 'client', x: 135, y: 220, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'API Compras', sublabel: 'Bloqueada esperando', kind: 'api', x: 390, y: 220, tone: 'coral', status: 'hot', badge: '3.6 seg' },
          { id: 'mail', label: 'PDF + Email', sublabel: 'Tarea lenta', kind: 'service', x: 645, y: 220, tone: 'lavender', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'POST /comprar' },
          { id: 'e2', from: 'api', to: 'mail', type: 'request', label: 'Espera PDF+Mail' },
          { id: 'e3', from: 'api', to: 'client', type: 'error', label: 'Tarda 3.6 s' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 700, dwellMs: 140 },
          { edgeId: 'e2', durationMs: 950, dwellMs: 480 },
          { edgeId: 'e3', durationMs: 850, dwellMs: 360, burst: 'fail' },
        ],
      },
      {
        id: 'arch-2',
        shortTitle: 'Cola de Mensajes',
        tag: 'SOLUCIÓN',
        title: 'Cola + Worker: responde en 40 ms y procesa en segundo plano',
        paragraphs: [
          'En lugar de enviar el correo al instante, la API guarda la compra, deja un mensaje "enviar_recibo_42" en una Cola (RabbitMQ / SQS / Kafka) y responde 200 OK en 40 ms.',
          'Un Worker lee la cola a su ritmo y manda el correo. Si el servidor de correo falla, el mensaje sigue seguro en la cola y se reintenta luego.',
        ],
        whatChanged: [
          { type: '+', text: 'Cola de Mensajes desacoplando tareas lentas' },
          { type: '-', text: 'Tiempo de espera del usuario bajó de 3.6 s a 40 ms' },
        ],
        hudPills: [
          { label: 'Respuesta HTTP', value: '40 ms instantáneo', tone: 'olive' },
          { label: 'Trabajo lento', value: 'Asíncrono en Worker', tone: 'lavender' },
        ],
        changedNodeIds: ['q', 'w'],
        nodes: [
          { id: 'client', label: 'Comprador', sublabel: '¡Listo en 40 ms!', kind: 'client', x: 110, y: 220, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'API Compras', sublabel: 'Encola y responde', kind: 'api', x: 325, y: 220, tone: 'blue', status: 'normal' },
          { id: 'q', label: 'Cola Mensajes', sublabel: 'RabbitMQ / Kafka', kind: 'queue', x: 525, y: 120, tone: 'lavender', status: 'highlighted', badge: 'ASYNC' },
          { id: 'w', label: 'Worker PDF/Mail', sublabel: 'Procesa en 2.º plano', kind: 'service', x: 660, y: 280, tone: 'olive', status: 'highlighted' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Comprar' },
          { id: 'e2', from: 'api', to: 'q', type: 'event', label: 'Encola evento' },
          { id: 'e3', from: 'api', to: 'client', type: 'response', label: '200 (40 ms)' },
          { id: 'e4', from: 'q', to: 'w', type: 'event', label: 'Consume' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 580, dwellMs: 120 },
          { edgeId: 'e3', durationMs: 650, dwellMs: 220, burst: 'ok', parallelWithPrev: true },
          { edgeId: 'e4', durationMs: 700, dwellMs: 360, burst: 'ok' },
        ],
      },
      {
        id: 'arch-3',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: 'Monolito Modular vs. Microservicios',
        paragraphs: ['No dividas en microservicios solo por moda; hazlo cuando el tamaño del equipo o la escala independiente lo exija:'],
        recapTable: {
          headers: ['Estilo', 'Ventaja principal', 'Cuándo usarlo'],
          rows: [
            ['Monolito Modular', 'Un solo despliegue, depuración sencilla, rápido de iterar', 'Startups, proyectos universitarios, equipos de 1–10 personas'],
            ['Microservicios', 'Cada equipo despliega y escala por separado', 'Organizaciones grandes con dominios bien maduros'],
            ['Colas (Async)', 'Aísla tareas lentas y suaviza picos', 'En ambos: emails, videos, notificaciones, webhooks'],
          ],
        },
        hudPills: [{ label: 'Consejo', value: 'Monolito modular + Colas', tone: 'olive' }],
        nodes: [
          { id: 'api', label: 'Monolito Modular', sublabel: 'Simple y ordenado', kind: 'api', x: 180, y: 220, tone: 'blue', status: 'highlighted' },
          { id: 'q', label: 'Cola + Workers', sublabel: 'Tareas pesadas', kind: 'queue', x: 525, y: 220, tone: 'lavender', status: 'normal' },
        ],
        edges: [{ id: 'e1', from: 'api', to: 'q', type: 'event', label: 'Eventos async' }],
        sequence: [{ edgeId: 'e1', durationMs: 820, dwellMs: 380, burst: 'ok' }],
      },
    ],
  },

  // =========================================================================
  // MÓDULO 07 · SEGURIDAD
  // =========================================================================
  {
    id: 'autenticacion-autorizacion',
    moduleId: '07-seguridad',
    levelId: 3,
    title: 'Autenticación, Autorización y Secretos',
    summary:
      'Cómo probar quién es un usuario sin exponer contraseñas (hash + salt), flujo JWT, roles RBAC y protección de secretos.',
    durationMin: 8,
    difficulty: 'Principiante',
    recommended4thSem: true,
    available: true,
    relatedChallengeIds: ['audit-auth-frontend'],
    youWillLearn: [
      'Por qué jamás se guardan contraseñas en texto plano (hash lento + salt)',
      'La diferencia entre Autenticación (quién eres) y Autorización (qué puedes hacer)',
      'Cómo viaja un JWT firmado o una cookie HttpOnly segura',
      'Dónde deben vivir las claves de API (variables de entorno, nunca en Git)',
    ],
    defaultSim: {
      qps: 600,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: false,
      protocol: 'REST',
    },
    mission: {
      title: 'Mini-misión: Servicio de Auth sin punto único de falla',
      goalText: 'Inyecta la caída de 1 nodo de Auth y mantén el servicio con 0% de errores y p95 menor a 85 ms.',
      hint: 'Activa la caída de 1 nodo y usa al menos 3 réplicas + Caché.',
      initialSim: { qps: 800, replicas: 1, cacheEnabled: false, cacheTtlSec: 60, nodeFailure: true, protocol: 'REST' },
      evaluate: (params, res) => ({
        passed: params.nodeFailure && res.errorRatePct === 0 && res.p95LatencyMs < 85,
        progressText: `Réplicas sanas: ${res.healthyReplicas} · p95: ${res.p95LatencyMs} ms`,
      }),
    },
    steps: [
      {
        id: 'sec-1',
        shortTitle: 'Hash + Salt',
        tag: 'SOLUCIÓN',
        title: 'Nunca guardes la contraseña: guarda su huella con Salt',
        paragraphs: [
          'Si un atacante roba tu base de datos y las contraseñas están en texto plano (o con SHA-256 rápido), todos tus usuarios quedan comprometidos en segundos.',
          'Según OWASP 2026, para sistemas nuevos usa Argon2id con salt única (mínimo de referencia: 19 MiB de memoria, 2 iteraciones, paralelismo 1). Bcrypt queda solo para sistemas heredados (y recuerda su límite habitual de 72 bytes).',
        ],
        callout: {
          kind: 'warning',
          title: 'Cookie HttpOnly vs. JWT (sin falsa dicotomía)',
          text: 'Cookie es el sobre (transporte) y JWT es el formato de la carta adentro: puedes guardar un JWT dentro de una cookie HttpOnly + Secure + SameSite, sumando defensa CSRF y revocación en servidor.',
        },
        hudPills: [
          { label: 'Estándar OWASP', value: 'Argon2id (19 MiB, t=2, p=1)', tone: 'olive' },
          { label: 'Legado', value: 'bcrypt (límite 72 bytes)', tone: 'amber' },
        ],
        changedNodeIds: ['auth', 'db'],
        nodes: [
          { id: 'client', label: 'Usuario', sublabel: 'Envía clave por HTTPS', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
          {
            id: 'auth',
            label: 'Servicio Auth',
            sublabel: 'Hash lento + Salt',
            kind: 'api',
            x: 385,
            y: 220,
            tone: 'olive',
            status: 'highlighted',
            badge: 'ARGON2',
            inspector: {
              role: 'Combina la contraseña con una salt única y verifica el hash sin conocer el texto original.',
              samplePayload: '$argon2id$v=19$m=65536$salt...$hash...',
            },
          },
          { id: 'db', label: 'Tabla Usuarios', sublabel: 'Solo hashes', kind: 'db', x: 645, y: 220, tone: 'lavender', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'auth', type: 'request', label: 'POST /login' },
          { id: 'e2', from: 'auth', to: 'db', type: 'request', label: 'Compara hash' },
          { id: 'e3', from: 'auth', to: 'client', type: 'response', label: 'Cookie HttpOnly' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 740, dwellMs: 180 },
          { edgeId: 'e2', durationMs: 720, dwellMs: 220 },
          { edgeId: 'e3', durationMs: 740, dwellMs: 380, burst: 'ok' },
        ],
      },
      {
        id: 'sec-2',
        shortTitle: 'AuthN vs AuthZ',
        tag: 'CLAVE',
        title: 'Autenticación (quién eres) vs. Autorización (qué puedes hacer)',
        paragraphs: [
          'Que alguien haya iniciado sesión (Autenticación = 401 si falla) NO significa que pueda borrar la cuenta de otro estudiante o ver datos de administrador.',
          'En cada endpoint debes validar Autorización (RBAC / permisos = 403 Forbidden si no tiene permiso).',
        ],
        hudPills: [
          { label: '401 Unauthorized', value: 'No sé quién eres', tone: 'amber' },
          { label: '403 Forbidden', value: 'Sé quién eres, no tienes permiso', tone: 'coral' },
        ],
        changedNodeIds: ['api'],
        nodes: [
          { id: 'client', label: 'Estudiante', sublabel: 'JWT rol: alumno', kind: 'client', x: 145, y: 220, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'Guardia RBAC', sublabel: 'DELETE /admin/notas', kind: 'api', x: 515, y: 220, tone: 'coral', status: 'highlighted', badge: '403 DENEGADO' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'JWT: alumno' },
          { id: 'e2', from: 'api', to: 'client', type: 'error', label: '403 Forbidden' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 760, dwellMs: 220 },
          { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'fail' },
        ],
      },
      {
        id: 'sec-2b',
        shortTitle: 'OAuth/Passkeys',
        tag: 'TÉCNICA',
        title: 'Seguridad 2026: OAuth + PKCE, OIDC, Passkeys y mTLS',
        paragraphs: [
          'OAuth delega permisos y OpenID Connect (OIDC) añade identidad para iniciar sesión; hoy siempre se usa el flujo de código con PKCE (recogido en el borrador OAuth 2.1, rev. 17). Las Passkeys usan llaves criptográficas ligadas al dominio que frenan el phishing, aunque debes cuidar que la recuperación de cuenta no sea el eslabón débil.',
          'Entre servicios internos, mTLS autentica ambos extremos con certificados, y un WAF + protección DDoS filtra tráfico malicioso en capas —sin sustituir nunca las consultas parametrizadas ni el control RBAC/ABAC en servidor.',
        ],
        hudPills: [
          { label: 'Login moderno', value: 'OIDC + PKCE / Passkeys', tone: 'olive' },
          { label: 'Servicio ↔ Servicio', value: 'mTLS + Defensa en capas', tone: 'blue' },
        ],
        changedNodeIds: ['waf', 'auth'],
        nodes: [
          { id: 'client', label: 'Usuario', sublabel: 'Passkey / OIDC+PKCE', kind: 'client', x: 100, y: 220, tone: 'amber', status: 'normal' },
          { id: 'waf', label: 'WAF + DDoS', sublabel: 'Filtro borde', kind: 'lb', x: 315, y: 220, tone: 'olive', status: 'highlighted' },
          { id: 'auth', label: 'API + ABAC', sublabel: 'Verifica en servidor', kind: 'api', x: 525, y: 140, tone: 'blue', status: 'highlighted', badge: 'mTLS' },
          { id: 'svc', label: 'Microservicio', sublabel: 'Certificado mutuo', kind: 'service', x: 655, y: 290, tone: 'lavender', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'waf', type: 'request', label: 'Passkey / PKCE' },
          { id: 'e2', from: 'waf', to: 'auth', type: 'request', label: 'Tráfico filtrado' },
          { id: 'e3', from: 'auth', to: 'svc', type: 'response', label: 'mTLS verificado' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
          { edgeId: 'e2', durationMs: 650, dwellMs: 140, burst: 'ok' },
          { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'ok' },
        ],
      },
      {
        id: 'sec-3',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: 'Checklist de seguridad moderna 2026',
        paragraphs: ['Cinco hábitos concretos que evitan la gran mayoría de brechas reales:'],
        recapTable: {
          headers: ['Área', 'Estándar actual', 'Qué evita'],
          rows: [
            ['Contraseñas', 'Argon2id (19 MiB, t=2, p=1); bcrypt solo legado', 'Robo masivo por fuerza bruta'],
            ['Sesiones', 'Cookie HttpOnly + Secure + SameSite + CSRF + revocación', 'Secuestro de sesión y XSS'],
            ['Login / SSO', 'OAuth + PKCE, OIDC y Passkeys (cuidando recuperación)', 'Phishing e interceptación de códigos'],
            ['Autorización', 'RBAC / ABAC con denegación por defecto en servidor', 'Acceso indebido entre usuarios/tenants'],
            ['Red y Secretos', 'mTLS interno, WAF/DDoS y secretos fuera de Git', 'Filtración de llaves y tráfico abusivo'],
          ],
        },
        hudPills: [{ label: 'Regla', value: 'Cero secretos en el código', tone: 'olive' }],
        nodes: [
          { id: 'client', label: 'Cliente HTTPS', sublabel: 'Cookie segura', kind: 'client', x: 160, y: 220, tone: 'amber', status: 'normal' },
          { id: 'api', label: 'API Segura', sublabel: 'AuthN + AuthZ + Env', kind: 'api', x: 525, y: 220, tone: 'olive', status: 'highlighted' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'TLS 1.3' },
          { id: 'e2', from: 'api', to: 'client', type: 'response', label: 'Verificado' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 760, dwellMs: 160 },
          { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'ok' },
        ],
      },
    ],
  },

  // =========================================================================
  // MÓDULO 08 · DESPLIEGUE
  // =========================================================================
  {
    id: 'pruebas-y-cicd',
    moduleId: '08-despliegue',
    levelId: 3,
    title: 'Pruebas Automatizadas y CI/CD',
    summary:
      'Pirámide de pruebas, pipelines de integración continua y despliegues Blue/Green para actualizar producción sin caída.',
    durationMin: 7,
    difficulty: 'Principiante',
    recommended4thSem: true,
    available: true,
    relatedChallengeIds: ['audit-vacuously-true-test'],
    youWillLearn: [
      'Por qué la verificación automática (lint + tipos + tests) te da confianza real',
      'Cómo funciona un pipeline CI/CD desde git push hasta producción',
      'Cómo desplegar con cero segundos de caída usando Blue/Green',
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
      title: 'Mini-misión: Despliegue sin caída durante recambio de nodo',
      goalText: 'Simula sacar 1 nodo para actualizarlo (caída de 1 nodo) manteniendo 0% errores y p95 menor a 80 ms.',
      hint: 'Con 3 réplicas + Caché Redis puedes actualizar 1 nodo a la vez sin que nadie lo note.',
      initialSim: { qps: 900, replicas: 1, cacheEnabled: false, cacheTtlSec: 60, nodeFailure: true, protocol: 'REST' },
      evaluate: (params, res) => ({
        passed: params.nodeFailure && res.errorRatePct === 0 && res.p95LatencyMs < 80,
        progressText: `Actualizando 1 nodo · p95: ${res.p95LatencyMs} ms · Errores: ${res.errorRatePct}%`,
      }),
    },
    steps: [
      {
        id: 'ci-1',
        shortTitle: 'Pipeline CI',
        tag: 'TÉCNICA',
        title: 'CI: tu guardia automático antes de tocar producción',
        paragraphs: [
          'Cada vez que haces push, un pipeline de Integración Continua (GitHub Actions) corre automáticamente: Lint → Tipos → Tests → Build (exactamente como nuestro comando npm run verify).',
          'Si algo falla, bloquea el cambio al instante antes de que llegue a tus usuarios.',
        ],
        hudPills: [
          { label: 'Verificación', value: 'Lint → Tipos → Tests → Build', tone: 'olive' },
          { label: 'Resultado', value: 'PASS / FAIL automático', tone: 'blue' },
        ],
        changedNodeIds: ['ci'],
        nodes: [
          { id: 'dev', label: 'git push', sublabel: 'Cambio nuevo', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
          { id: 'ci', label: 'Pipeline CI', sublabel: 'Tests + Build', kind: 'service', x: 385, y: 220, tone: 'olive', status: 'highlighted', badge: 'PASS' },
          { id: 'prod', label: 'Producción', sublabel: 'Deploy seguro', kind: 'api', x: 645, y: 220, tone: 'blue', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'dev', to: 'ci', type: 'request', label: 'PR / Push' },
          { id: 'e2', from: 'ci', to: 'prod', type: 'response', label: 'Verde → Deploy' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 740, dwellMs: 260 },
          { edgeId: 'e2', durationMs: 780, dwellMs: 380, burst: 'ok' },
        ],
      },
      {
        id: 'ci-2',
        shortTitle: 'Blue / Green',
        tag: 'SOLUCIÓN',
        title: 'Despliegue Blue/Green: cero segundos de caída y rollback en 1 clic',
        paragraphs: [
          'Mantienes la versión actual viva (Blue v1) mientras enciendes la versión nueva al costado (Green v2) y verificas que pase sus Health Checks.',
          'Cuando Green está sana, el Balanceador cambia el tráfico en 1 milisegundo. ¿Apareció un bug? Devuelves el interruptor a Blue al instante.',
        ],
        whatChanged: [
          { type: '+', text: 'Entorno Green v2 verificado antes de recibir usuarios' },
          { type: '+', text: 'Rollback instantáneo hacia Blue v1 si hay error' },
        ],
        hudPills: [
          { label: 'Tiempo de caída', value: '0 segundos', tone: 'olive' },
          { label: 'Rollback', value: '< 5 segundos', tone: 'blue' },
        ],
        changedNodeIds: ['green'],
        nodes: [
          { id: 'lb', label: 'Balanceador', sublabel: 'Cambia tráfico a v2', kind: 'lb', x: 155, y: 220, tone: 'amber', status: 'highlighted' },
          { id: 'blue', label: 'Blue (v1)', sublabel: 'Respaldo listo', kind: 'api', x: 530, y: 120, tone: 'blue', status: 'dimmed' },
          { id: 'green', label: 'Green (v2)', sublabel: 'Activa · 100% tráfico', kind: 'api', x: 530, y: 315, tone: 'olive', status: 'highlighted', badge: 'LIVE v2' },
        ],
        edges: [
          { id: 'e1', from: 'lb', to: 'blue', type: 'event', label: 'Standby', dashed: true },
          { id: 'e2', from: 'lb', to: 'green', type: 'response', label: '100% tráfico' },
        ],
        sequence: [{ edgeId: 'e2', durationMs: 820, dwellMs: 380, burst: 'ok' }],
      },
      {
        id: 'ci-3',
        shortTitle: 'Resumen',
        tag: 'RESUMEN',
        title: 'Pirámide de confianza al desplegar',
        paragraphs: ['Combina tests rápidos con despliegues seguros para publicar cambios cada día sin miedo:'],
        recapTable: {
          headers: ['Capa', 'Velocidad', 'Qué atrapa'],
          rows: [
            ['Lint + Tipos (TS)', 'Segundos', 'Errores de sintaxis y contratos rotos'],
            ['Tests Unitarios', 'Milisegundos', 'Fallos de lógica de negocio y cálculos'],
            ['Blue/Green + Monitoreo', 'En vivo', 'Problemas de entorno real con rollback rápido'],
          ],
        },
        hudPills: [{ label: 'Filosofía', value: 'Confianza automática', tone: 'olive' }],
        nodes: [
          { id: 'ci', label: 'CI Automático', sublabel: 'PASS garantizado', kind: 'service', x: 175, y: 220, tone: 'olive', status: 'highlighted' },
          { id: 'prod', label: 'Blue / Green', sublabel: 'Cero caídas', kind: 'lb', x: 525, y: 220, tone: 'blue', status: 'normal' },
        ],
        edges: [{ id: 'e1', from: 'ci', to: 'prod', type: 'response', label: 'Release seguro' }],
        sequence: [{ edgeId: 'e1', durationMs: 820, dwellMs: 380, burst: 'ok' }],
      },
    ],
  },

  // =========================================================================
  // MÓDULO 09 · SISTEMAS COMPLETOS (NIVEL 4)
  // =========================================================================
  {
    id: 'diseno-acortador-urls',
    moduleId: '09-sistemas-completos',
    levelId: 4,
    title: 'Caso Completo: HLD/LLD · Acortador de URLs',
    summary:
      'Integra todo el curso diseñando un acortador estilo bit.ly desde el mapa de alto nivel (HLD) hasta el código interno (LLD) para miles de redirecciones por segundo.',
    durationMin: 12,
    difficulty: 'Avanzado',
    recommended4thSem: false,
    available: true,
    relatedChallengeIds: ['reto-cache-stampede'],
    youWillLearn: [
      'La diferencia entre HLD (mapa de servicios) y LLD (tablas, códigos Base62 y contratos)',
      'Por qué un acortador es un sistema extremo de lecturas (100:1)',
      'Cómo servir redirecciones 302 en menos de 10 ms con Redis + PostgreSQL',
      'Cómo aplicar el mismo enfoque a un Chat o News Feed',
    ],
    defaultSim: {
      qps: 2200,
      replicas: 4,
      cacheEnabled: true,
      cacheTtlSec: 300,
      nodeFailure: false,
      protocol: 'REST',
    },
    mission: {
      title: 'Mini-misión Final: Acortador a 2,400 QPS',
      goalText: 'Logra sostener 2,400 redirecciones/seg con latencia p95 debajo de 90 ms y 0% de errores.',
      hint: 'Activa Caché Redis, escala réplicas a 4+ y prueba el impacto de gRPC/HTTP2.',
      initialSim: { qps: 2400, replicas: 2, cacheEnabled: false, cacheTtlSec: 300, nodeFailure: false, protocol: 'REST' },
      evaluate: (params, res) => ({
        passed: params.qps >= 2400 && res.p95LatencyMs < 90 && res.errorRatePct === 0,
        progressText: `${params.qps} QPS · p95: ${res.p95LatencyMs} ms · Errores: ${res.errorRatePct}%`,
      }),
    },
    steps: [
      {
        id: 'url-1',
        shortTitle: 'HLD vs LLD',
        tag: 'CONTEXTO',
        title: 'Un sistema, dos niveles de zoom: HLD y LLD',
        paragraphs: [
          'El Diseño de Alto Nivel (HLD) dibuja el mapa de cajas: Balanceador, API de Enlaces, Caché Redis y Base de Datos.',
          'El Diseño de Bajo Nivel (LLD) abre una caja por dentro: decide la tabla SQL (short_code, long_url, clicks), el algoritmo Base62 (7 caracteres = 3.5 billones de enlaces únicos) y el código HTTP 302.',
        ],
        callout: {
          kind: 'idea',
          title: 'Por qué 100:1 lo cambia todo',
          text: 'Por cada enlace corto que alguien crea (1 escritura), miles de personas hacen clic para abrirlo (100+ lecturas). Redis es el corazón de la velocidad aquí.',
        },
        hudPills: [
          { label: 'Ratio R:W', value: '100 lecturas : 1 escritura', tone: 'olive' },
          { label: 'Base62 (7 chars)', value: '3.5 billones de códigos', tone: 'lavender' },
        ],
        infoCard: {
          title: 'Capacidad Base62',
          rows: [
            { label: 'Alfabeto', value: '0-9 a-z A-Z (62)' },
            { label: '7 caracteres', value: '3.5 billones' },
            { label: 'Lecturas Redis', value: '95% en ~2 ms', highlight: 'good' },
          ],
        },
        changedNodeIds: ['api'],
        nodes: [
          { id: 'client', label: 'Creador Link', sublabel: 'POST /shorten', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
          {
            id: 'api',
            label: 'API Shortener',
            sublabel: 'Genera Base62',
            kind: 'api',
            x: 385,
            y: 220,
            tone: 'blue',
            status: 'highlighted',
            badge: 'aB9x2K',
            inspector: {
              role: 'Convierte un ID único a código corto de 7 caracteres en Base62 y lo guarda.',
              samplePayload: 'POST /shorten → { "short": "go.ly/aB9x2K" }',
            },
          },
          { id: 'db', label: 'PostgreSQL', sublabel: 'Índice en short_code', kind: 'db', x: 645, y: 220, tone: 'lavender', status: 'normal' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'URL larga' },
          { id: 'e2', from: 'api', to: 'db', type: 'request', label: 'INSERT aB9x2K' },
          { id: 'e3', from: 'api', to: 'client', type: 'response', label: 'go.ly/aB9x2K' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 740, dwellMs: 160 },
          { edgeId: 'e2', durationMs: 700, dwellMs: 220 },
          { edgeId: 'e3', durationMs: 740, dwellMs: 380, burst: 'ok' },
        ],
      },
      {
        id: 'url-2',
        shortTitle: 'Redirección 5 ms',
        tag: 'SOLUCIÓN',
        title: 'Miles de clics por segundo servidos desde Redis en 5 ms',
        paragraphs: [
          'Cuando un link se vuelve viral en redes, llegan miles de GET /aB9x2K por segundo. El Balanceador reparte hacia las APIs, y Redis devuelve la URL destino en ~2 ms.',
          'La API responde 302 Found con la cabecera Location: https://destino.com y encola un evento asíncrono para sumar +1 al contador de clics sin frenar al visitante.',
        ],
        whatChanged: [
          { type: '+', text: 'Redis resuelve 95% de redirecciones en memoria' },
          { type: '+', text: 'Cola asíncrona registra analítica de clics sin latencia' },
        ],
        hudPills: [
          { label: 'Redirección', value: 'HTTP 302 en ~5 ms', tone: 'olive' },
          { label: 'Analítica clics', value: 'Cola asíncrona', tone: 'lavender' },
        ],
        changedNodeIds: ['cache', 'q'],
        nodes: [
          { id: 'client', label: 'Visitantes', sublabel: 'GET /aB9x2K', kind: 'client', x: 105, y: 220, tone: 'amber', status: 'normal' },
          { id: 'lb', label: 'Balanceador', sublabel: 'HTTPS', kind: 'lb', x: 270, y: 220, tone: 'olive', status: 'normal' },
          { id: 'api', label: 'API Redirect', sublabel: '×4 réplicas', kind: 'api', x: 445, y: 220, tone: 'blue', status: 'normal' },
          { id: 'cache', label: 'Redis', sublabel: 'aB9x2K → URL', kind: 'cache', x: 630, y: 110, tone: 'olive', status: 'highlighted', badge: 'HIT 95%' },
          { id: 'q', label: 'Cola Analítica', sublabel: '+1 clic async', kind: 'queue', x: 630, y: 325, tone: 'lavender', status: 'highlighted' },
        ],
        edges: [
          { id: 'e1', from: 'client', to: 'lb', type: 'request', label: 'Clic' },
          { id: 'e2', from: 'lb', to: 'api', type: 'request' },
          { id: 'e3', from: 'api', to: 'cache', type: 'response', label: '2 ms RAM' },
          { id: 'e4', from: 'api', to: 'q', type: 'event', label: '+1 clic', dashed: true },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 600, dwellMs: 100 },
          { edgeId: 'e2', durationMs: 600, dwellMs: 120 },
          { edgeId: 'e3', durationMs: 600, dwellMs: 280, burst: 'ok' },
          { edgeId: 'e4', durationMs: 650, dwellMs: 280, parallelWithPrev: true },
        ],
      },
      {
        id: 'url-3',
        shortTitle: 'Resumen HLD/LLD',
        tag: 'RESUMEN',
        title: 'Plantilla mental para cualquier sistema completo',
        paragraphs: [
          'Usa esta misma estructura de 4 decisiones para diseñar un Acortador de URLs, un Feed social o un Chat en tiempo real:',
        ],
        recapTable: {
          headers: ['Decisión', 'Acortador de URLs', 'Chat en Tiempo Real'],
          rows: [
            ['Protocolo', 'REST (POST + GET 302)', 'WebSockets persistentes'],
            ['Aceleración', 'Redis Cache-Aside (95% hits)', 'Redis Pub/Sub entre hubs WS'],
            ['Almacenamiento', 'PostgreSQL + índice en short_code', 'Particionado por chat_id + fecha'],
            ['Asíncrono', 'Cola para analítica de clics', 'Cola para notificaciones push'],
          ],
        },
        hudPills: [{ label: 'Curso completo', value: '4 Niveles conectados', tone: 'olive' }],
        nodes: [
          { id: 'hld', label: 'HLD (Mapa)', sublabel: 'LB · API · Redis · Cola', kind: 'lb', x: 185, y: 220, tone: 'olive', status: 'highlighted' },
          { id: 'lld', label: 'LLD (Código)', sublabel: 'Base62 · Tablas · Tests', kind: 'api', x: 525, y: 220, tone: 'blue', status: 'highlighted' },
        ],
        edges: [
          { id: 'e1', from: 'hld', to: 'lld', type: 'request', label: 'Zoom in' },
          { id: 'e2', from: 'lld', to: 'hld', type: 'response', label: 'Contratos' },
        ],
        sequence: [
          { edgeId: 'e1', durationMs: 780, dwellMs: 180 },
          { edgeId: 'e2', durationMs: 780, dwellMs: 380, burst: 'ok' },
        ],
      },
    ],
  },
]
