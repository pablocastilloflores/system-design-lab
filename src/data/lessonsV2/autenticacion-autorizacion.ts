import type { Lesson } from '../types'

/**
 * Fuentes: ver `references` (visibles para el alumno).
 * Citadas en prosa sin entrada propia: draft-ietf-oauth-v2-1 rev. 17 (oct. 2026, borrador) y FIDO Alliance (2025).
 */
const lesson: Lesson = {
  id: 'autenticacion-autorizacion',
  moduleId: '07-seguridad',
  levelId: 3,
  orderInModule: 10,
  template: 'v2',
  title: 'Autenticación, autorización y secretos',
  summary:
    'Cómo guardar contraseñas con hash lento + Salt, mantener sesiones revocables, separar quién eres de qué puedes hacer y delegar el login con OAuth, OIDC, PKCE y Passkeys.',
  durationMin: 14,
  difficulty: 'Intermedio',
  recommended4thSem: true,
  available: true,
  prerequisites: ['rest-y-http', 'balanceo-de-carga'],
  introducesTerms: ['Argon2', 'Salt', 'HttpOnly', 'CSRF', 'RBAC', 'OAuth', 'OIDC', 'PKCE', 'Passkeys', 'mTLS', 'WAF'],
  relatedChallengeIds: ['audit-auth-frontend', 'reto-az-sesiones', 'audit-authz-falla-abierta'],
  youWillLearn: [
    'Por qué una contraseña se guarda con hash lento + Salt (Argon2id con parámetros OWASP) y nunca con SHA-256',
    'Cuándo usar una cookie de sesión HttpOnly y cuándo un JWT, y cómo revocar cada uno',
    'La diferencia entre 401 y 403, y por qué la autorización se decide en el servidor con denegación por defecto',
    'Cómo funciona el flujo OAuth + OIDC con PKCE y qué ataque evita PKCE',
    'Qué resuelven las Passkeys, dónde está su trampa (la recuperación) y cómo se protegen los servicios internos con mTLS',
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
    title: 'Mini-misión: Login que sobrevive a la caída de un nodo',
    goalText:
      'Inicio de clases: 800 logins/s y Argon2id hace que cada login cueste CPU a propósito. Con 1 nodo de Auth caído, logra 0% de errores, p95 < 85 ms y CPU de API ≤ 70% sin bajar el tráfico.',
    hint: 'Un solo nodo es un punto único de falla. Sube las réplicas para tener un nodo de sobra y activa la caché Redis para validar sesiones sin consultar la BD en cada petición.',
    initialSim: { qps: 800, replicas: 1, cacheEnabled: false, cacheTtlSec: 60, nodeFailure: true, protocol: 'REST' },
    solutionHintPatch: { replicas: 3, cacheEnabled: true },
    evaluate: (params, res) => ({
      passed:
        params.nodeFailure &&
        params.qps >= 800 &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 85 &&
        res.apiCpuPct <= 70,
      progressText: `Réplicas sanas: ${res.healthyReplicas} · p95: ${res.p95LatencyMs} ms · CPU API: ${res.apiCpuPct}% · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // -----------------------------------------------------------------------
    {
      id: 'auth-1',
      shortTitle: 'La filtración',
      tag: 'PROBLEMA',
      title: 'El día que alguien copia tu tabla de usuarios',
      paragraphs: [
        'Hasta ahora te defendiste de fallos: picos, dependencias lentas, regiones caídas. Ahora te defiendes de alguien que quiere entrar. Tu tienda guarda cuentas de clientes, direcciones y pedidos, y eso la vuelve un objetivo.',
        'Tarde o temprano, alguna copia de tu base de datos termina donde no debe: un respaldo mal protegido, una inyección SQL o un acceso indebido. La pregunta de diseño no es «¿y si pasa?», sino «cuando pase, ¿qué se llevan?».',
        'Si guardaste las contraseñas en texto plano, se llevan todas, listas para probarlas en el correo y el banco de tus usuarios (mucha gente repite contraseña). Si usaste un hash rápido como SHA-256 —una función que convierte un texto en una huella fija e irreversible—, tampoco basta.',
        'Un hash rápido está diseñado para calcularse en microsegundos, así que el atacante puede probar diccionarios enormes de contraseñas comunes a costo casi cero. Y si no hay nada aleatorio mezclado, dos usuarios con «123456» tienen exactamente la misma huella: descifras una y obtienes las dos.',
      ],
      callout: {
        kind: 'warning',
        title: 'Cifrar no es lo mismo que hashear',
        text: 'Lo cifrado se revierte con una llave, y esa llave también se puede robar. Una contraseña nunca necesitas leerla de vuelta: solo comprobar que coincide. Por eso se guarda un hash, no un texto cifrado.',
      },
      why: 'En 2012 se filtraron los hashes de contraseñas de LinkedIn, guardados sin nada aleatorio que los distinguiera; en 2016 apareció a la venta un volcado de unos 117 millones de contraseñas de esa brecha (SecurityWeek, 2016). El costo de un mal almacenamiento dura años.',
      hudPills: [
        { label: 'Texto plano', value: 'Fuga total inmediata', tone: 'coral' },
        { label: 'Hash rápido', value: 'Barato de adivinar', tone: 'amber' },
      ],
      diagramNote: 'La pregunta no es si se filtra, sino qué contiene la copia',
      changedNodeIds: ['backup'],
      nodes: [
        { id: 'db', label: 'Tabla Usuarios', sublabel: 'SHA-256 sin nada más', kind: 'db', x: 140, y: 220, tone: 'lavender', status: 'normal' },
        {
          id: 'backup',
          label: 'Respaldo filtrado',
          sublabel: 'Bucket público',
          kind: 'storage',
          x: 395,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: 'FUGA',
          inspector: {
            role: 'Copia de la base de datos que quedó accesible desde internet por un permiso mal configurado.',
            analogy: 'Dejar una fotocopia del libro de claves en la banca de un parque.',
          },
        },
        { id: 'attacker', label: 'Atacante + GPU', sublabel: 'Diccionario masivo', kind: 'client', x: 650, y: 220, tone: 'coral', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'db', to: 'backup', type: 'error', label: 'Copia expuesta' },
        { id: 'e2', from: 'backup', to: 'attacker', type: 'error', label: 'Descarga hashes' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 220 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'fail' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'auth-2',
      shortTitle: 'Hash lento + Salt',
      tag: 'SOLUCIÓN',
      title: 'Hash lento + Salt: que cada intento le cueste caro al atacante',
      paragraphs: [
        'La defensa tiene dos piezas. La Salt es un valor aleatorio único por usuario que se mezcla con la contraseña antes de calcular el hash: dos personas con «123456» obtienen huellas distintas y las tablas precalculadas dejan de servir. La Salt no es secreta; se guarda junto al hash.',
        'La segunda pieza es un hash deliberadamente lento y que consume memoria. OWASP, la fundación abierta que publica guías de seguridad web, recomienda Argon2 en su variante Argon2id, con una configuración mínima de 19 MiB de memoria, 2 iteraciones y paralelismo 1 (OWASP Password Storage Cheat Sheet, vigente en 2026).',
        'Ese costo apenas se nota en un login legítimo, pero multiplica el precio de un ataque masivo: cada intento en paralelo necesita su propia memoria, lo que frena a las GPU y al hardware especializado. Si Argon2id no está disponible, OWASP propone scrypt; bcrypt queda para sistemas heredados.',
      ],
      why: 'Morris y Thompson (Communications of the ACM, 1979) contaron que en el Unix de entonces probar una contraseña tomaba unos 1.25 ms, «demasiado rápido». Por eso repitieron el cifrado DES 25 veces y añadieron una salt de 12 bits, que multiplica por 4,096 las formas posibles de cada contraseña e impide precalcular un diccionario. Argon2 ganó en 2015 la Password Hashing Competition (2013 a 2015).',
      infoCard: {
        title: 'Argon2id: mínimos equivalentes (OWASP)',
        rows: [
          { label: 'm=46 MiB', value: 't=1, p=1' },
          { label: 'm=19 MiB', value: 't=2, p=1', highlight: 'good' },
          { label: 'm=12 MiB', value: 't=3, p=1' },
          { label: 'm=9 MiB', value: 't=4, p=1' },
          { label: 'm=7 MiB', value: 't=5, p=1' },
        ],
      },
      whenNotToUse:
        'No hace falta un hash lento para claves de API o tokens generados al azar con muchos bits: no hay un diccionario que recorrer y basta un hash rápido. El hash lento existe porque las contraseñas humanas son predecibles. Si te exigen FIPS-140, OWASP indica PBKDF2-HMAC-SHA256 con 600,000 iteraciones.',
      commonMistake:
        'Inventar tu propio esquema («SHA-256 aplicado mil veces con mi Salt») o copiar parámetros sin medir. Usa una librería mantenida de Argon2id y ajusta memoria e iteraciones para que el login sea tolerable en TU servidor. Con bcrypt, recuerda su límite de 72 bytes de entrada.',
      hudPills: [
        { label: 'Recomendado', value: 'Argon2id · 19 MiB, t=2, p=1', tone: 'olive' },
        { label: 'Legado', value: 'bcrypt (factor ≥ 10, ≤ 72 bytes)', tone: 'amber' },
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
          badge: 'ARGON2ID',
          inspector: {
            role: 'Toma la Salt guardada, recalcula el hash de la clave recibida y compara: nunca conoce ni guarda el texto original.',
            analogy: 'Un candado que tarda unos instantes en abrir: a ti no te molesta, pero vuelve eterno probar un millón de llaves.',
            samplePayload: '$argon2id$v=19$m=19456,t=2,p=1$<salt>$<hash>',
          },
        },
        { id: 'db', label: 'Tabla Usuarios', sublabel: 'Salt + hash', kind: 'db', x: 645, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'auth', type: 'request', label: 'POST /login' },
        { id: 'e2', from: 'auth', to: 'db', type: 'request', label: 'Lee Salt + hash' },
        { id: 'e3', from: 'auth', to: 'client', type: 'response', label: 'Login OK' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 740, dwellMs: 180 },
        { edgeId: 'e2', durationMs: 720, dwellMs: 260 },
        { edgeId: 'e3', durationMs: 740, dwellMs: 380, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'auth-3',
      shortTitle: 'Sesiones',
      tag: 'TÉCNICA',
      title: 'Después del login: cookie de sesión o JWT, y cómo revocarlos',
      paragraphs: [
        'HTTP no recuerda nada entre peticiones, así que tras el login el servidor entrega una credencial temporal. Opción A: un ID de sesión aleatorio en una cookie; el estado vive en el servidor (por ejemplo, en Redis) y cerrar sesión es borrar esa entrada. Opción B: un JWT firmado que lleva los datos dentro y se verifica sin consultar nada.',
        'El JWT ahorra una consulta por petición, pero como el servidor no lo guarda, no puede «des-emitirlo»: si lo roban, sirve hasta que vence. Por eso se emite con vida corta (minutos) junto a un token de renovación que sí se guarda y se puede revocar, o se mantiene una lista de tokens bloqueados.',
        'Dónde viaja importa tanto como qué es. Una cookie HttpOnly no se puede leer desde JavaScript, así un script malicioso inyectado en tu página (XSS) no la copia. Secure la limita a HTTPS y SameSite frena el CSRF, el ataque en que otra web hace que tu navegador envíe peticiones con tu sesión.',
      ],
      callout: {
        kind: 'idea',
        title: 'Cookie y JWT no compiten',
        text: 'La cookie es el sobre (cómo viaja) y el JWT es la carta (qué formato tiene): puedes guardar un JWT dentro de una cookie HttpOnly. Lo que sí decides es si el estado vive en el servidor (revocable al instante) o solo en el token.',
      },
      why: 'Muchos tutoriales guardan el token en localStorage, pero cualquier script que corra en tu página puede leer localStorage. Las cookies HttpOnly existen para que el robo de la sesión no dependa de que nunca tengas un XSS.',
      whenNotToUse:
        'Un JWT sin estado sobra si tu app ya consulta la base de datos en cada petición: una sesión en Redis es más simple y se revoca al instante. El JWT rinde cuando muchos servicios deben verificar la identidad sin llamar a un servicio central.',
      commonMistake:
        'Emitir JWT que duran 30 días sin ninguna forma de revocarlos: si un usuario reporta su cuenta robada, no puedes cerrarle la sesión al atacante hasta que el token venza.',
      hudPills: [
        { label: 'Sesión en servidor', value: 'Revocación inmediata', tone: 'olive' },
        { label: 'JWT sin estado', value: 'Vida corta + renovación', tone: 'amber' },
      ],
      changedNodeIds: ['redis'],
      nodes: [
        { id: 'client', label: 'Navegador', sublabel: 'Cookie HttpOnly', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API', sublabel: 'Valida sesión', kind: 'api', x: 385, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'redis',
          label: 'Redis Sesiones',
          sublabel: 'sid → usuario (TTL)',
          kind: 'cache',
          x: 645,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Guarda cada sesión activa con vencimiento; borrar la clave cierra la sesión al instante.',
            samplePayload: 'SET sess:9f2c… "user:42" EX 1800',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'Cookie: sid=9f2c…' },
        { id: 'e2', from: 'api', to: 'redis', type: 'request', label: 'GET sesión' },
        { id: 'e3', from: 'api', to: 'client', type: 'response', label: '200 OK' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 740, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 640, dwellMs: 200 },
        { edgeId: 'e3', durationMs: 740, dwellMs: 380, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'auth-4',
      shortTitle: 'AuthN vs AuthZ',
      tag: 'CLAVE',
      title: 'Autenticación (quién eres) vs. autorización (qué puedes hacer)',
      paragraphs: [
        'Autenticar es comprobar identidad; si falla, la respuesta es 401 Unauthorized (el nombre confunde: significa «no sé quién eres»). Autorizar es decidir si esa identidad puede hacer ESTA acción sobre ESTE recurso; si no puede, la respuesta es 403 Forbidden.',
        'Hay dos modelos comunes. RBAC decide por rol («los docentes editan notas») y ABAC por atributos del usuario, del recurso y del contexto («el docente edita notas de SUS cursos, antes del cierre»). Muchos sistemas combinan ambos: el rol abre la puerta y los atributos acotan a qué objetos.',
        'La regla que más brechas evita es la denegación por defecto: si ninguna regla permite la acción de forma explícita, se rechaza. Se aplica en el servidor y en cada endpoint, comprobando que el objeto pedido pertenece a quien lo pide. OWASP ubica esa falla como el riesgo n.º 1 de su API Security Top 10 (2023).',
      ],
      why: 'Ocultar el botón «Borrar» en la interfaz parece suficiente, pero cualquiera puede llamar a la API con curl o cambiar /facturas/42 por /facturas/43. El frontend está en manos del usuario; el servidor es lo único que controlas.',
      commonMistake:
        'Verificar solo que hay sesión (autenticación) y olvidar comprobar que la factura 42 pertenece a quien la pide. Es justo la auditoría «Autorización invisible» de Práctica: revísala.',
      hudPills: [
        { label: '401 Unauthorized', value: 'No sé quién eres', tone: 'amber' },
        { label: '403 Forbidden', value: 'Sé quién eres, no tienes permiso', tone: 'coral' },
      ],
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Estudiante', sublabel: 'Sesión válida · rol alumno', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'Guardia AuthZ',
          sublabel: 'Deniega por defecto',
          kind: 'api',
          x: 405,
          y: 220,
          tone: 'coral',
          status: 'highlighted',
          badge: '403',
          inspector: {
            role: 'Antes de tocar la BD, comprueba rol, atributos y dueño del objeto; si ninguna regla lo permite, rechaza.',
            samplePayload: 'DELETE /api/notas/42 → 403 Forbidden',
          },
        },
        { id: 'db', label: 'Tabla Notas', sublabel: 'Intacta', kind: 'db', x: 660, y: 220, tone: 'lavender', status: 'dimmed' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'DELETE /notas/42' },
        { id: 'e2', from: 'api', to: 'client', type: 'error', label: '403 Forbidden' },
        { id: 'e3', from: 'api', to: 'db', type: 'event', label: 'Nunca llega', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 220 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'fail' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'auth-5',
      shortTitle: 'OAuth + PKCE',
      tag: 'TÉCNICA',
      title: '«Entrar con Google»: OAuth, OIDC y el porqué de PKCE',
      paragraphs: [
        'OAuth resuelve la delegación: tu app obtiene un permiso acotado (un access token) para actuar sobre otro servicio sin ver jamás la contraseña del usuario. OIDC (OpenID Connect) agrega identidad encima: un ID token, un JWT firmado que dice quién inició sesión. OAuth autoriza; OIDC autentica.',
        'El flujo de código va así: (1) tu app redirige al proveedor; (2) el usuario inicia sesión allí y acepta; (3) vuelve a tu app con un código de un solo uso; (4) tu app canjea ese código por los tokens en una llamada directa. El código pasa por el navegador, que es el tramo más expuesto.',
        'PKCE cierra ese hueco. Antes del paso 1, la app inventa un secreto aleatorio (code_verifier) y envía solo su hash (code_challenge). En el paso 4 debe presentar el secreto original. Quien intercepte el código no tiene el secreto, así que no puede canjearlo.',
      ],
      why: 'PKCE nació en 2015 (RFC 7636) por las apps móviles: otra app maliciosa podía registrarse para la misma dirección de retorno y quedarse con el código. RFC 9700 (BCP de seguridad de OAuth, enero 2025) lo exige a los clientes públicos y desaconseja el flujo implícito; el borrador OAuth 2.1 (rev. 17, octubre 2026) lo vuelve obligatorio.',
      whenNotToUse:
        'Si tu app solo tiene usuarios propios y una única interfaz, montar tu propio servidor OAuth es sobreingeniería: una sesión con cookie HttpOnly basta. OAuth y OIDC brillan cuando delegas el login en un proveedor o das acceso a apps de terceros.',
      commonMistake:
        'Usar el access token como prueba de identidad (está hecho para la API, no para tu app) o aceptar el ID token sin revisar firma, emisor (iss), audiencia (aud) y vencimiento (exp).',
      hudPills: [
        { label: 'Login moderno', value: 'Flujo de código + PKCE', tone: 'olive' },
        { label: 'Desaconsejado (RFC 9700)', value: 'Flujo implícito', tone: 'coral' },
      ],
      changedNodeIds: ['idp'],
      nodes: [
        { id: 'app', label: 'App del usuario', sublabel: 'Guarda code_verifier', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'idp',
          label: 'Proveedor OIDC',
          sublabel: 'Servidor de autorización',
          kind: 'service',
          x: 560,
          y: 120,
          tone: 'olive',
          status: 'highlighted',
          badge: 'PKCE',
          inspector: {
            role: 'Autentica al usuario, emite un código de un solo uso y solo lo canjea si el code_verifier coincide con el code_challenge recibido.',
            samplePayload: 'GET /authorize?response_type=code&code_challenge=…&code_challenge_method=S256',
          },
        },
        { id: 'api', label: 'Tu backend', sublabel: 'Valida ID token', kind: 'api', x: 560, y: 320, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'app', to: 'idp', type: 'request', label: '1. code_challenge' },
        { id: 'e2', from: 'idp', to: 'app', type: 'response', label: '3. Código' },
        { id: 'e3', from: 'app', to: 'api', type: 'request', label: '4. Código + verifier' },
        { id: 'e4', from: 'api', to: 'idp', type: 'request', label: 'Canje' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e3', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e4', durationMs: 700, dwellMs: 380, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'auth-6',
      shortTitle: 'Passkeys',
      tag: 'TÉCNICA',
      title: 'Passkeys: llaves que no sirven en una página falsa',
      paragraphs: [
        'Las Passkeys reemplazan la contraseña por un par de llaves criptográficas. El servidor guarda solo la llave pública; la privada queda en el dispositivo o en el gestor de llaves del usuario, que la sincroniza con cifrado de extremo a extremo. Al iniciar sesión, el dispositivo firma un desafío y el servidor verifica la firma.',
        'Cada passkey queda ligada al sitio donde se creó. Si alguien te lleva a «g00gle-login.com», el navegador no ofrece la llave de google.com: no hay nada que teclear ni que robar. Por eso se consideran resistentes al phishing, algo que no logran el SMS ni los códigos de un solo uso.',
        'La trampa está en la recuperación. Si quien pierde su teléfono recupera la cuenta con un código por SMS o un enlace al correo, el atacante ya no ataca la passkey: ataca ese flujo. La FIDO Alliance (2025) pide eliminar los métodos de recuperación débiles o rodearlos de límites de intentos y monitoreo.',
      ],
      why: 'El phishing roba lo que el usuario sabe y puede teclear en una página falsa. FIDO movió el secreto a una llave que nunca se escribe y que el navegador solo usa con el sitio correcto.',
      commonMistake:
        'Anunciar «login sin contraseñas» pero dejar la contraseña vieja y el SMS como respaldo permanente: la seguridad real de una cuenta es la del método más débil que sigue activo.',
      hudPills: [
        { label: 'Phishing', value: 'Llave ligada al sitio', tone: 'olive' },
        { label: 'Eslabón débil', value: 'Recuperación por SMS/correo', tone: 'coral' },
      ],
      changedNodeIds: ['site'],
      nodes: [
        {
          id: 'phone',
          label: 'Tu teléfono',
          sublabel: 'Llave privada',
          kind: 'client',
          x: 130,
          y: 220,
          tone: 'amber',
          status: 'normal',
          inspector: {
            role: 'Firma el desafío del servidor con la llave privada, que nunca sale como texto ni se teclea.',
            analogy: 'Una llave física que solo entra en la cerradura de tu casa, no en una puerta pintada igual.',
          },
        },
        { id: 'site', label: 'Sitio real', sublabel: 'Guarda llave pública', kind: 'api', x: 520, y: 120, tone: 'olive', status: 'highlighted', badge: 'FIRMA OK' },
        { id: 'fake', label: 'Sitio falso', sublabel: 'Otro dominio', kind: 'api', x: 520, y: 320, tone: 'coral', status: 'down' },
      ],
      edges: [
        { id: 'e1', from: 'phone', to: 'site', type: 'response', label: 'Firma el desafío' },
        { id: 'e2', from: 'phone', to: 'fake', type: 'error', label: 'Sin llave aquí', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 260, burst: 'ok' },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'fail' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'auth-7',
      shortTitle: 'mTLS y secretos',
      tag: 'TÉCNICA',
      title: 'Entre servicios y en el borde: mTLS, WAF y secretos fuera de Git',
      paragraphs: [
        'Dentro de tu red también hay que autenticar. Con TLS normal solo el servidor muestra un certificado; con mTLS ambos lados presentan uno, así el servicio de Pagos sabe que quien llama es de verdad Pedidos y no cualquier proceso que se coló en la red interna. La emisión y rotación de certificados suele automatizarse.',
        'En el borde, un WAF filtra peticiones HTTP con patrones de ataque conocidos y un servicio anti-DDoS absorbe inundaciones de tráfico. Son capas extra: ninguna reemplaza las consultas parametrizadas ni la autorización en servidor. Es defensa en capas: si una falla, la siguiente todavía puede detener el ataque.',
        'Los secretos (claves de API, contraseñas de la BD, llaves que firman los JWT) nunca van en el repositorio: el historial de Git los conserva aunque borres el archivo. Viven en variables de entorno o en un gestor de secretos, se rotan y cada servicio recibe solo los que necesita.',
      ],
      why: 'Durante años se asumió que «dentro del perímetro todo es confiable», y bastaba entrar a una máquina interna para moverse libremente. El enfoque de confianza cero (NIST SP 800-207, 2020) exige que cada llamada pruebe su identidad, también las internas.',
      whenNotToUse:
        'mTLS sobra en una aplicación de un solo proceso con una sola base de datos: no hay llamadas entre servicios que proteger y gestionar certificados añade trabajo real. Empieza por TLS hacia afuera, secretos bien guardados y autorización en servidor.',
      commonMistake:
        'Borrar el archivo .env del repositorio y creer que el secreto ya no está expuesto: sigue en el historial. Si un secreto llegó a Git, se considera filtrado y se rota de inmediato.',
      hudPills: [
        { label: 'Servicio ↔ servicio', value: 'mTLS (ambos con certificado)', tone: 'blue' },
        { label: 'Secretos', value: 'Gestor + rotación, nunca Git', tone: 'olive' },
      ],
      changedNodeIds: ['waf', 'svc'],
      nodes: [
        { id: 'client', label: 'Internet', sublabel: 'Usuarios y bots', kind: 'client', x: 100, y: 220, tone: 'amber', status: 'normal' },
        { id: 'waf', label: 'WAF + anti-DDoS', sublabel: 'Filtro en el borde', kind: 'lb', x: 315, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'api', label: 'API Pedidos', sublabel: 'AuthZ en servidor', kind: 'api', x: 525, y: 140, tone: 'blue', status: 'normal' },
        {
          id: 'svc',
          label: 'Servicio Pagos',
          sublabel: 'Exige certificado',
          kind: 'service',
          x: 655,
          y: 290,
          tone: 'lavender',
          status: 'highlighted',
          badge: 'mTLS',
          inspector: {
            role: 'Solo acepta conexiones de clientes que presenten un certificado válido emitido para Pedidos.',
            analogy: 'Un guardia que pide credencial a quien entra y también muestra la suya.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'waf', type: 'request', label: 'HTTPS' },
        { id: 'e2', from: 'waf', to: 'api', type: 'request', label: 'Tráfico filtrado' },
        { id: 'e3', from: 'api', to: 'svc', type: 'response', label: 'mTLS verificado' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 120 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 140, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 320, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'auth-8',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Checklist de autenticación y autorización',
      paragraphs: ['Cada capa responde a un ataque real distinto, y ninguna sustituye a las demás.'],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes decidir quién entra a tu tienda y qué puede hacer cada quien. Lo que falta es el ataque que no pasa por la puerta: tu tienda ejecuta cientos de paquetes que no escribiste y herramientas que la compilan y la publican. Si alguien mete código malicioso ahí, entra con tus propios permisos, aunque tu código esté perfecto.',
      },
      recapTable: {
        headers: ['Área', 'Qué hacer (fuente)', 'Qué evita'],
        rows: [
          ['Contraseñas', 'Argon2id con Salt única; mín. 19 MiB, t=2, p=1 (OWASP Password Storage Cheat Sheet, 2026)', 'Descifrado masivo tras una filtración'],
          ['Sesiones', 'Cookie HttpOnly + Secure + SameSite; JWT de vida corta con renovación revocable', 'Robo por XSS, CSRF y sesiones imposibles de cerrar'],
          ['Autorización', 'RBAC/ABAC en servidor, por objeto y con denegación por defecto (OWASP API Security Top 10, 2023)', 'Ver o borrar datos ajenos'],
          ['Login delegado', 'OAuth + OIDC con flujo de código y PKCE (RFC 9700, 2025; borrador OAuth 2.1 rev. 17, 2026)', 'Robo del código de autorización'],
          ['Passkeys', 'Llaves ligadas al sitio y recuperación sin métodos débiles (FIDO Alliance, 2025)', 'Phishing de credenciales'],
          ['Red y secretos', 'mTLS interno, WAF y anti-DDoS en el borde, secretos en un gestor y rotados', 'Movimiento lateral y llaves filtradas en Git'],
        ],
      },
      hudPills: [{ label: 'Regla', value: 'Denegar por defecto, verificar en servidor', tone: 'olive' }],
      nodes: [
        { id: 'client', label: 'Cliente HTTPS', sublabel: 'Cookie HttpOnly', kind: 'client', x: 160, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Segura', sublabel: 'AuthN + AuthZ', kind: 'api', x: 525, y: 220, tone: 'olive', status: 'highlighted' },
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
  references: [
    {
      title: 'Password Storage Cheat Sheet',
      publisher: 'OWASP Cheat Sheet Series',
      year: 2026,
      url: 'https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html',
      confidence: 'alta',
      note: 'Parámetros de Argon2id, bcrypt y PBKDF2 para guardar contraseñas.',
    },
    {
      title: 'API1:2023 Broken Object Level Authorization',
      publisher: 'OWASP API Security Project',
      year: 2023,
      url: 'https://owasp.org/API-Security/editions/2023/en/0xa1-broken-object-level-authorization/',
      confidence: 'alta',
      note: 'Autorizar cada objeto en el servidor, no solo ocultar botones.',
    },
    {
      title: 'RFC 7636: Proof Key for Code Exchange by OAuth Public Clients',
      publisher: 'IETF',
      year: 2015,
      url: 'https://www.rfc-editor.org/rfc/rfc7636',
      confidence: 'alta',
      note: 'Origen de PKCE para apps móviles y clientes públicos.',
    },
    {
      title: 'RFC 9700: Best Current Practice for OAuth 2.0 Security',
      publisher: 'IETF',
      year: 2025,
      url: 'https://www.rfc-editor.org/rfc/rfc9700.html',
      confidence: 'alta',
      note: 'PKCE obligatorio para clientes públicos y abandono del flujo implícito.',
    },
    {
      title: 'SP 800-207: Zero Trust Architecture',
      publisher: 'NIST',
      year: 2020,
      url: 'https://csrc.nist.gov/pubs/sp/800/207/final',
      confidence: 'alta',
      note: 'Confianza cero: cada llamada prueba su identidad, también las internas.',
    },
    {
      title: 'Scrub 6.5 Million - It Was 117 Million Passwords Stolen From LinkedIn in 2012',
      publisher: 'SecurityWeek',
      year: 2016,
      url: 'https://www.securityweek.com/scrub-65-million-it-was-117-million-passwords-stolen-linkedin-2012/',
      confidence: 'baja',
      note: 'Cifra de unos 117 millones de contraseñas de la brecha de LinkedIn.',
    },
  ],
}

export default lesson
