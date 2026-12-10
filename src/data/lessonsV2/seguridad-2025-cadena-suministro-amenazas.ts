import type { Lesson } from '../types'

/**
 * Fuentes: ver `references` (visibles para el alumno).
 * Citadas en prosa sin entrada propia: CVE-2024-3094 (xz-utils), SolarWinds/SUNSPOT (2021), Threat Modeling
 * Manifesto, Thoughtworks Radar vol. 35, Sigstore, draft-ietf-tls-ecdhe-mlkem-05 y Cloudflare (sept. 2026).
 * Paso OWASP recortado (dic. 2026): solo lo que importa para diseñar (A03, A10, SSRF dentro de A01, concienciación
 * vs. ASVS); sin datos de ranking de detalle. Los 17 campos del SBOM están verificados en la guía CISA 2026
 * (8 de componente + 9 de metadatos del SBOM; copia en cyber.gov.au).
 */
const lesson: Lesson = {
  id: 'seguridad-2025-cadena-suministro-amenazas',
  moduleId: '07-seguridad',
  levelId: 3,
  orderInModule: 20,
  template: 'v2',
  title: 'Seguridad: cadena de suministro, amenazas y post-cuántica',
  summary:
    'Tu código puede estar bien y aun así te comprometen una dependencia o tu propio pipeline. El mapa OWASP Top 10:2025, modelado de amenazas, lockfiles, SBOM, firmas con SLSA y Sigstore, fallar cerrado y la migración post-cuántica.',
  durationMin: 18,
  difficulty: 'Avanzado',
  recommended4thSem: false,
  available: true,
  prerequisites: ['autenticacion-autorizacion'],
  introducesTerms: [
    'Cadena de suministro',
    'Dependencia transitiva',
    'CVE',
    'SSRF',
    'Modelado de amenazas',
    'STRIDE',
    'Lockfile',
    'SBOM',
    'Proveniencia',
    'SLSA',
    'Sigstore',
    'Fail closed',
    'Criptografía post-cuántica',
    'ML-KEM',
    'Agilidad criptográfica',
  ],
  relatedChallengeIds: ['audit-ci-acciones-mutables', 'audit-authz-falla-abierta', 'audit-auth-frontend', 'audit-retry-400'],
  youWillLearn: [
    'Por qué ataques como xz-utils (2024) y SolarWinds (2020) entran por una dependencia o por el build, sin tocar tu código',
    'Qué cambió en el OWASP Top 10:2025 (A03 cadena de suministro, A10 condiciones excepcionales, SSRF dentro de A01) y por qué',
    'Cómo modelar amenazas antes de codificar con las cuatro preguntas del Threat Modeling Manifesto y STRIDE',
    'Cómo fijar dependencias, escanear CVE, publicar un SBOM y desplegar solo artefactos firmados (SLSA, Sigstore)',
    'Qué significa fallar cerrado y qué debe hacer hoy un equipo ante la criptografía post-cuántica (ML-KEM híbrido, inventario y agilidad)',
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
    title: 'Mini-misión: Fallar cerrado sin quedarte abajo',
    goalText:
      'Tu API verifica en cada petición la firma de un token y lee las llaves públicas y revocaciones de la BD. La política es fail closed: si no puede verificar, rechaza. Con 1 nodo caído y 1,000 req/s, logra 0% de errores, p95 < 80 ms y CPU de API ≤ 70%, con TTL de caché ≤ 300 s para que una llave revocada deje de valer en 5 minutos como máximo.',
    hint: 'No apagues el fallo ni bajes el tráfico: fallar cerrado sin redundancia equivale a caerse. Suma réplicas hasta tener margen con un nodo menos y activa la caché de llaves públicas con un TTL corto.',
    initialSim: { qps: 1000, replicas: 2, cacheEnabled: false, cacheTtlSec: 60, nodeFailure: true, protocol: 'REST' },
    solutionHintPatch: { replicas: 4, cacheEnabled: true },
    evaluate: (params, res) => ({
      passed:
        params.nodeFailure &&
        params.qps >= 1000 &&
        params.cacheTtlSec <= 300 &&
        res.errorRatePct === 0 &&
        res.p95LatencyMs < 80 &&
        res.apiCpuPct <= 70,
      progressText: `Réplicas sanas: ${res.healthyReplicas} · p95: ${res.p95LatencyMs} ms · CPU API: ${res.apiCpuPct}% · Errores: ${res.errorRatePct}% · TTL: ${params.cacheTtlSec} s`,
    }),
  },
  steps: [
    // -----------------------------------------------------------------------
    {
      id: 'sc-1',
      shortTitle: 'La puerta trasera',
      tag: 'PROBLEMA',
      title: 'Tu código está bien… y aun así te comprometen',
      paragraphs: [
        'Tu tienda ya guarda bien las contraseñas, revisaste su código, las pruebas pasan y la autorización niega por defecto. Pero tu servicio también ejecuta cientos de paquetes que no escribiste, más las herramientas que lo compilan y lo publican. A todo ese camino, desde el código ajeno hasta producción, se le llama cadena de suministro de software.',
        'Muchos de esos paquetes ni siquiera los elegiste: son dependencias transitivas, es decir, dependencias de tus dependencias. Un atacante que logra meter código en una sola de ellas entra a miles de sistemas a la vez, y con los mismos permisos que tu propia aplicación.',
        'El 29 de marzo de 2024, Andres Freund notó que las conexiones SSH de su Debian Sid (la versión en desarrollo) consumían CPU de más. Investigando, encontró una puerta trasera en xz-utils 5.6.0 y 5.6.1, una librería de compresión que el servidor SSH cargaba de forma indirecta: la CVE-2024-3094, con severidad máxima (CVSS 10.0).',
        'Lo inquietante es el método: desde 2021 y durante más de dos años, una identidad llamada «Jia Tan» se ganó la confianza del proyecto con aportes reales hasta volverse mantenedora. El código malicioso no estaba completo en el repositorio Git, sino en los paquetes de descarga, donde casi nadie mira. Se detectó antes de que llegara a la mayoría de las versiones estables.',
      ],
      callout: {
        kind: 'warning',
        title: 'Tu pipeline también es un eslabón',
        text: 'El pipeline es la cadena automática que compila, prueba y publica tu código. En SolarWinds (descubierto en diciembre de 2020), un malware en el servidor de build, SUNSPOT, reemplazaba un archivo fuente mientras se compilaba Orion; unos 18,000 clientes recibieron la actualización troyanizada (CrowdStrike y SecurityWeek, 2021).',
      },
      why: 'Durante años, «seguridad» significó revisar el código propio. xz-utils (2024) y SolarWinds (2020) mostraron que el atacante puede entrar por un mantenedor de confianza o por el servidor que compila, sin tocar una sola línea tuya.',
      hudPills: [
        { label: 'xz-utils (2024)', value: 'CVE-2024-3094 · CVSS 10.0', tone: 'coral' },
        { label: 'SolarWinds (2020)', value: '≈18,000 clientes afectados', tone: 'amber' },
      ],
      diagramNote: 'El ataque viaja por la cadena: del mantenedor al paquete y del paquete a tu servidor',
      changedNodeIds: ['tarball'],
      nodes: [
        { id: 'attacker', label: '«Jia Tan»', sublabel: '2+ años ganando confianza', kind: 'client', x: 100, y: 220, tone: 'coral', status: 'highlighted' },
        {
          id: 'tarball',
          label: 'xz-utils 5.6.x',
          sublabel: 'Paquete de descarga',
          kind: 'storage',
          x: 315,
          y: 220,
          tone: 'coral',
          status: 'hot',
          badge: 'BACKDOOR',
          inspector: {
            role: 'Archivo de la versión publicada: incluía el código que activaba la puerta trasera al compilar, aunque el repositorio Git se viera limpio.',
            analogy: 'Un frasco sellado en la fábrica equivocada: la etiqueta es auténtica, el contenido no.',
          },
        },
        { id: 'distro', label: 'Distro en desarrollo', sublabel: 'Debian Sid', kind: 'service', x: 525, y: 140, tone: 'amber', status: 'normal' },
        { id: 'sshd', label: 'Tu servidor SSH', sublabel: 'Carga liblzma', kind: 'api', x: 655, y: 290, tone: 'lavender', status: 'down' },
      ],
      edges: [
        { id: 'e1', from: 'attacker', to: 'tarball', type: 'error', label: 'Código oculto' },
        { id: 'e2', from: 'tarball', to: 'distro', type: 'event', label: 'Empaqueta' },
        { id: 'e3', from: 'distro', to: 'sshd', type: 'error', label: 'Actualiza' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 220 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 200 },
        { edgeId: 'e3', durationMs: 760, dwellMs: 380, burst: 'fail' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'sc-2',
      shortTitle: 'OWASP 2025',
      tag: 'CLAVE',
      title: 'El mapa OWASP Top 10:2025: lo que cambia para diseñar',
      paragraphs: [
        'El OWASP Top 10 es la lista de riesgos de aplicaciones web más citada. La edición 2025 agrupa las categorías por causa raíz en vez de por síntoma y combina datos de pruebas con una encuesta a la comunidad. Para diseñar importan tres cambios.',
        'Dos categorías son nuevas. A03 Software Supply Chain Failures (fallas en la cadena de suministro) amplía la vieja categoría de componentes vulnerables: ya no basta con librerías con fallas conocidas, también cuentan el build y la distribución. A10 Mishandling of Exceptional Conditions agrupa errores mal manejados, lógica que falla abierta y fugas en mensajes de error.',
        'El tercero: SSRF, el ataque en que logras que el servidor haga peticiones a direcciones que eliges tú (por ejemplo, a su red interna), ya no tiene categoría propia y quedó dentro de A01 Broken Access Control. En diseño significa que el servidor no llama a cualquier URL que le mande el usuario: solo a destinos permitidos.',
        'A01 (control de acceso), A04 (criptografía) y A07 (Authentication Failures) ya los trabajaste en Autenticación, Autorización y Secretos: allí están la denegación por defecto, el hash lento de contraseñas y PKCE. Esta lección se enfoca en lo que aquella no cubre: A03, A10 y el diseño seguro (A06).',
      ],
      infoCard: {
        title: 'OWASP Top 10:2025',
        rows: [
          { label: 'A01', value: 'Broken Access Control (+ SSRF)' },
          { label: 'A02', value: 'Security Misconfiguration' },
          { label: 'A03', value: 'Software Supply Chain Failures', highlight: 'warn' },
          { label: 'A04', value: 'Cryptographic Failures' },
          { label: 'A05', value: 'Injection' },
          { label: 'A06', value: 'Insecure Design' },
          { label: 'A07', value: 'Authentication Failures' },
          { label: 'A08', value: 'Software or Data Integrity Failures' },
          { label: 'A09', value: 'Security Logging & Alerting Failures' },
          { label: 'A10', value: 'Mishandling of Exceptional Conditions', highlight: 'warn' },
        ],
      },
      why: 'Un paquete alterado casi no deja rastro en las bases de vulnerabilidades, porque no parece un bug de tu código, y los datos de pruebas tardan en reflejar riesgos nuevos. Por eso OWASP 2025 sumó la encuesta a la comunidad, donde la cadena de suministro fue el riesgo más votado.',
      whenNotToUse:
        'El Top 10 no es una lista de verificación completa: OWASP lo describe como un documento de concienciación y recomienda su estándar ASVS cuando necesitas requisitos verificables («How to use the OWASP Top 10 as a standard», 2021). Úsalo para priorizar, no para certificar que tu sistema es seguro.',
      hudPills: [
        { label: 'Nuevas en 2025', value: 'A03 Supply Chain · A10 Excepciones', tone: 'amber' },
        { label: 'Absorbida', value: 'SSRF → A01', tone: 'blue' },
      ],
      changedNodeIds: ['v2025'],
      nodes: [
        { id: 'v2021', label: 'OWASP 2021', sublabel: 'Por síntoma', kind: 'service', x: 140, y: 220, tone: 'neutral', status: 'dimmed' },
        {
          id: 'v2025',
          label: 'OWASP Top 10:2025',
          sublabel: 'Por causa raíz',
          kind: 'service',
          x: 395,
          y: 220,
          tone: 'amber',
          status: 'highlighted',
          badge: 'A03 · A10',
          inspector: {
            role: 'Ranking de riesgos construido con datos de pruebas más una encuesta a la comunidad para captar riesgos emergentes.',
            analogy: 'Un mapa de rutas peligrosas que se redibuja cada pocos años según dónde ocurren los accidentes.',
          },
        },
        { id: 'team', label: 'Tu equipo', sublabel: 'Prioriza riesgos', kind: 'client', x: 650, y: 220, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'v2021', to: 'v2025', type: 'event', label: 'Reagrupa' },
        { id: 'e2', from: 'v2025', to: 'team', type: 'response', label: 'Prioridades' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 240 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'sc-3',
      shortTitle: 'Amenazas',
      tag: 'TÉCNICA',
      title: 'Antes de codificar: modelar amenazas con cuatro preguntas',
      paragraphs: [
        'A06 Insecure Design recuerda que hay fallas que ningún parche arregla porque están en el diseño. El modelado de amenazas las busca antes de escribir código: dibujas cómo fluyen los datos entre usuarios, servicios y almacenes, y marcas dónde cambia el nivel de confianza (internet → API, API → base de datos).',
        'El Threat Modeling Manifesto lo resume en cuatro preguntas: ¿en qué estamos trabajando?, ¿qué puede salir mal?, ¿qué vamos a hacer al respecto? y ¿lo hicimos suficientemente bien? No exige herramientas especiales: una pizarra y la gente que conoce el sistema bastan para empezar.',
        'Para la segunda pregunta ayuda STRIDE, una lista de seis categorías creada en Microsoft: suplantación (Spoofing), manipulación (Tampering), repudio, fuga de información, denegación de servicio y elevación de privilegios. Recorres cada flecha del diagrama y preguntas cuál de las seis podría ocurrir ahí.',
      ],
      callout: {
        kind: 'idea',
        title: 'Ejemplo en una frase',
        text: 'Flecha «navegador → API de facturas». Spoofing: ¿y si alguien usa un token robado? Tampering: ¿y si cambia /facturas/42 por /43? Fuga: ¿el error devuelve el SQL? Cada respuesta se vuelve una tarea: sesiones revocables, autorización por objeto y errores genéricos.',
      },
      why: 'Thoughtworks mantiene el modelado de amenazas en Adopt desde 2015 y lo reafirmó en su Technology Radar vol. 35 (noviembre de 2026): cuando un modelo de lenguaje puede leer datos externos y actuar por su cuenta aparecen riesgos, como la inyección de instrucciones o las acciones autónomas, que los escáneres basados en reglas no ven. Por eso pide sesiones regulares guiadas por personas.',
      whenNotToUse:
        'No necesitas una sesión formal para cambiar un color o un texto. Reserva el ejercicio para cambios que cruzan límites de confianza: un endpoint nuevo, un proveedor externo, datos personales, pagos o un agente con acceso a herramientas.',
      commonMistake:
        'Hacerlo una vez, archivar un documento de 40 páginas y olvidarlo. El Manifesto valora el refinamiento continuo sobre la entrega única: el modelo se revisa cuando cambia el diseño y sus hallazgos terminan como tareas del backlog, no en un PDF.',
      hudPills: [
        { label: 'Radar vol. 35 (nov. 2026)', value: 'Threat modeling: Adopt', tone: 'olive' },
        { label: 'Pregunta clave', value: '¿Qué puede salir mal?', tone: 'amber' },
      ],
      changedNodeIds: ['dfd'],
      nodes: [
        { id: 'team', label: 'Equipo + pizarra', sublabel: 'Quien conoce el sistema', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'dfd',
          label: 'Diagrama de flujo',
          sublabel: 'Límites de confianza',
          kind: 'service',
          x: 560,
          y: 120,
          tone: 'lavender',
          status: 'highlighted',
          badge: 'STRIDE',
          inspector: {
            role: 'Dibujo de quién habla con quién y qué datos cruzan cada límite; sobre cada flecha se aplican las seis preguntas de STRIDE.',
            analogy: 'El plano de una casa donde marcas puertas y ventanas antes de decidir dónde van las cerraduras.',
          },
        },
        { id: 'backlog', label: 'Backlog', sublabel: 'Mitigaciones con dueño', kind: 'service', x: 560, y: 320, tone: 'olive', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'team', to: 'dfd', type: 'request', label: '¿Qué construimos?' },
        { id: 'e2', from: 'dfd', to: 'backlog', type: 'event', label: '¿Qué puede fallar?' },
        { id: 'e3', from: 'backlog', to: 'team', type: 'response', label: '¿Bastó?' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 720, dwellMs: 200 },
        { edgeId: 'e2', durationMs: 720, dwellMs: 220 },
        { edgeId: 'e3', durationMs: 720, dwellMs: 380, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'sc-4',
      shortTitle: 'Dependencias y SBOM',
      tag: 'TÉCNICA',
      title: 'Cadena de suministro I: versiones fijadas, escaneo y SBOM',
      paragraphs: [
        'Primero, saber exactamente qué ejecutas. Un lockfile (package-lock.json, poetry.lock, go.sum) registra la versión exacta y el hash de cada dependencia, incluidas las transitivas. Si el build instala desde él (npm ci en vez de npm install), mañana se instala lo mismo que hoy, y un paquete alterado no coincide con su hash.',
        'Segundo, revisar esas versiones contra las bases públicas de vulnerabilidades. Cada falla conocida recibe un identificador CVE (por ejemplo, CVE-2021-44228 para Log4Shell), y un escáner en el pipeline compara tus versiones con bases como NVD u OSV y frena el build si aparece una falla crítica sin resolver.',
        'Tercero, publicar el inventario. Un SBOM (lista de materiales de software) es un archivo legible por máquinas, en formatos como SPDX o CycloneDX, que enumera cada componente de lo que entregas. Cuando aparece una vulnerabilidad nueva, responder «¿la usamos?» pasa de revisar servidor por servidor a hacer una consulta.',
        'CISA, junto con agencias de más de diez países, publicó en 2026 los nuevos elementos mínimos de un SBOM, que reemplazan a los de NTIA (2021): 17 campos, entre ellos nombre, productor, versión e identificadores de cada componente y sus relaciones de dependencia. Son nuevos el hash, la licencia, la herramienta que lo generó, el contexto de generación y la firma del autor.',
      ],
      why: 'En diciembre de 2021, Log4Shell (CVE-2021-44228) obligó a miles de equipos a averiguar si alguno de sus servicios incluía log4j, a menudo escondido como dependencia transitiva. Quien tenía un inventario respondió con una consulta; el resto tuvo que revisar sistema por sistema.',
      whenNotToUse:
        'Un SBOM que nadie consulta es papeleo. Para un prototipo interno bastan el lockfile y el escáner; el SBOM rinde cuando entregas software a clientes o reguladores, o cuando tienes decenas de servicios que inventariar.',
      commonMistake:
        'Fijar versiones y no volver a actualizarlas: el lockfile te protege de cambios sorpresa, pero también congela las fallas conocidas. Combínalo con un bot que proponga actualizaciones revisables (Dependabot o Renovate) y con el escáner en cada build.',
      hudPills: [
        { label: 'Reproducible', value: 'Lockfile + npm ci', tone: 'olive' },
        { label: 'CISA (2026)', value: '17 elementos mínimos de SBOM', tone: 'blue' },
      ],
      changedNodeIds: ['scanner'],
      nodes: [
        { id: 'repo', label: 'Repositorio', sublabel: 'package-lock.json', kind: 'service', x: 140, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'scanner',
          label: 'Escáner + SBOM',
          sublabel: 'En cada build',
          kind: 'service',
          x: 395,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'CVE',
          inspector: {
            role: 'Lee el lockfile, genera el SBOM y compara cada componente con las bases de vulnerabilidades; si hay una crítica sin resolver, frena el build.',
            samplePayload: 'log4j-core 2.14.1 → CVE-2021-44228 (crítica) · build detenido',
          },
        },
        { id: 'feed', label: 'Bases de CVE', sublabel: 'NVD · OSV', kind: 'db', x: 650, y: 220, tone: 'lavender', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'repo', to: 'scanner', type: 'request', label: 'Versiones exactas' },
        { id: 'e2', from: 'scanner', to: 'feed', type: 'request', label: 'Consulta' },
        { id: 'e3', from: 'feed', to: 'scanner', type: 'response', label: 'Avisos' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 720, dwellMs: 180 },
        { edgeId: 'e2', durationMs: 680, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 680, dwellMs: 380, burst: 'fail' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'sc-5',
      shortTitle: 'Firma y SLSA',
      tag: 'TÉCNICA',
      title: 'Cadena de suministro II: proveniencia, firma y desplegar solo lo firmado',
      paragraphs: [
        'El lockfile protege lo que descargas; falta proteger lo que tú construyes. La proveniencia es un registro verificable de cómo se produjo un artefacto (un programa compilado, o una imagen: un paquete con tu programa y todo lo que necesita para arrancar, listo para desplegar): desde qué commit, con qué receta de build y en qué plataforma. Una imagen fabricada en la laptop de alguien no tendrá una proveniencia válida.',
        'SLSA (se pronuncia «salsa») ordena esas garantías en niveles; la especificación vigente es la v1.2. En su línea de build: L1, la proveniencia existe; L2, la genera y la firma una plataforma de build alojada, y quien consume la verifica; L3, el build está endurecido, aislado de otros builds y sin acceso a las llaves de firma. La v1.2 suma una línea para el código fuente.',
        'Para firmar sin custodiar llaves eternas existe Sigstore. Su herramienta cosign firma con una llave de un solo uso, ligada por un certificado de vida corta a la identidad del pipeline (vía OIDC), y anota la firma en Rekor, un registro público al que solo se le agrega. En producción, un portero que solo deja arrancar lo firmado (control de admisión) verifica la firma y rechaza lo que no firmó TU pipeline.',
      ],
      why: 'La actualización troyanizada de SolarWinds salió del build oficial del fabricante: una firma clásica solo prueba «esto salió de nuestro build», y el build estaba comprometido. SLSA L3 apunta justo a ese riesgo, la manipulación durante el build, con builds aislados cuyos pasos no tocan las llaves de firma.',
      commonMistake:
        'Verificar solo que «hay una firma». Cualquiera puede firmar con su propia identidad; lo que importa es QUIÉN firmó. La verificación debe exigir la identidad esperada (tu repositorio y tu flujo de build) y el emisor OIDC correcto, por ejemplo con cosign verify --certificate-identity y --certificate-oidc-issuer.',
      hudPills: [
        { label: 'SLSA v1.2', value: 'Build L1 → L3', tone: 'olive' },
        { label: 'Admisión', value: 'Sin firma válida, no entra', tone: 'coral' },
      ],
      changedNodeIds: ['build', 'admit'],
      nodes: [
        { id: 'repo', label: 'Commit revisado', sublabel: 'Rama protegida', kind: 'client', x: 100, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'build',
          label: 'Build alojado',
          sublabel: 'Firma + proveniencia',
          kind: 'service',
          x: 315,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'SLSA L3',
          inspector: {
            role: 'Plataforma de build aislada que compila, genera la proveniencia y firma con cosign usando la identidad OIDC del pipeline.',
            analogy: 'Una fábrica sellada que entrega cada caja con un certificado de origen que no se puede falsificar desde la línea de montaje.',
          },
        },
        { id: 'registry', label: 'Registro', sublabel: 'Imagen + firma', kind: 'storage', x: 525, y: 140, tone: 'blue', status: 'normal' },
        {
          id: 'admit',
          label: 'Admisión',
          sublabel: 'Verifica identidad',
          kind: 'api',
          x: 655,
          y: 290,
          tone: 'coral',
          status: 'highlighted',
          inspector: {
            role: 'Antes de desplegar, comprueba la firma, quién firmó y la proveniencia; si algo no cuadra, rechaza el despliegue.',
            samplePayload: 'cosign verify --certificate-identity=… --certificate-oidc-issuer=… app@sha256:…',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'repo', to: 'build', type: 'request', label: 'Código' },
        { id: 'e2', from: 'build', to: 'registry', type: 'event', label: 'Publica firmado' },
        { id: 'e3', from: 'registry', to: 'admit', type: 'response', label: 'Verifica' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 380, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'sc-6',
      shortTitle: 'Fallar cerrado',
      tag: 'TÉCNICA',
      title: 'A10: cuando algo falla, ¿tu sistema abre o cierra la puerta?',
      paragraphs: [
        'Toda llamada puede fallar: un timeout, una respuesta vacía, una excepción que nadie esperaba. A10 pregunta qué hace tu código en ese momento. Fail open significa que, ante la duda, deja pasar; fail closed, que ante la duda niega. Para decisiones de seguridad (autorizar, verificar una firma, validar un pago), la regla es fallar cerrado.',
        'El fallo abierto suele esconderse en un catch demasiado amable: si el servicio de permisos no responde, la excepción se atrapa, se registra… y la función devuelve «permitido». OWASP también pide que una operación de varios pasos que falla a medias se revierta completa, para no dejar, por ejemplo, un débito sin su crédito.',
        'Los errores también filtran información. Un stack trace o el mensaje crudo de la base de datos en la respuesta le dice al atacante qué tecnología usas y cómo armar una inyección (CWE-209). Responde con un mensaje genérico y un id de error, y deja el detalle en tus logs.',
        'Y pon límite a la espera. Una llamada sin timeout que se cuelga retiene hilos y conexiones hasta agotar el servidor, un escenario que A10 describe tal cual. Con timeouts cortos, reintentos acotados y un Circuit Breaker, el fallo se vuelve rápido y explícito en vez de lento y ambiguo.',
      ],
      why: 'OWASP separó A10 en 2025 porque estos errores quedaban escondidos dentro de «mala calidad de código». Reúne debilidades como CWE-636 (no fallar de forma segura) y CWE-209 (mensajes de error con información sensible).',
      whenNotToUse:
        'Fallar cerrado no aplica a todo. Si cae el servicio de recomendaciones o el exportador de métricas, lo sensato es la degradación elegante (Graceful degradation) y seguir vendiendo. Fail closed es para las decisiones de seguridad; ahí, en vez de abrir, se agrega redundancia para que «cerrado» no signifique «caído».',
      commonMistake:
        'Escribir try { return await permisos.check(u) } catch { return true } «para no molestar al usuario» cuando el servicio tarda. Es exactamente CWE-636: un atacante que logra saturar o tumbar el servicio de permisos obtiene acceso a todo.',
      hudPills: [
        { label: 'Decisión de seguridad', value: 'Fail closed', tone: 'olive' },
        { label: 'Respuesta al usuario', value: 'Mensaje genérico + id de error', tone: 'amber' },
      ],
      changedNodeIds: ['authz'],
      nodes: [
        { id: 'client', label: 'Cliente', sublabel: 'Pide una factura', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'authz',
          label: 'API Facturas',
          sublabel: 'Ante la duda, niega',
          kind: 'api',
          x: 405,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'FAIL CLOSED',
          inspector: {
            role: 'Si no obtiene una respuesta válida del servicio de permisos dentro del timeout, rechaza la petición y registra el detalle solo en sus logs.',
            samplePayload: '503 {"error":"No pudimos procesar la solicitud","id":"err-7f3a"}',
          },
        },
        { id: 'policy', label: 'Servicio de permisos', sublabel: 'No responde', kind: 'service', x: 660, y: 220, tone: 'coral', status: 'down' },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'authz', type: 'request', label: 'GET /facturas/42' },
        { id: 'e2', from: 'authz', to: 'policy', type: 'error', label: 'Timeout', dashed: true },
        { id: 'e3', from: 'authz', to: 'client', type: 'error', label: '503 genérico' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 740, dwellMs: 180 },
        { edgeId: 'e2', durationMs: 740, dwellMs: 260, burst: 'fail' },
        { edgeId: 'e3', durationMs: 740, dwellMs: 380, burst: 'fail' },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'sc-7',
      shortTitle: 'Post-cuántica',
      tag: 'TÉCNICA',
      title: 'Criptografía post-cuántica: lo que se graba hoy se puede leer mañana',
      paragraphs: [
        'El intercambio de llaves de TLS actual (por ejemplo, X25519) se apoya en problemas matemáticos que un computador cuántico suficientemente grande podría resolver. Ese computador todavía no existe, pero el ataque ya empezó: «cosechar ahora, descifrar después». Se graba hoy tráfico cifrado y se guarda hasta poder descifrarlo.',
        'Si tus datos deben seguir siendo secretos dentro de muchos años (historias clínicas, datos financieros, secretos industriales), ya estás expuesto. Por eso la criptografía post-cuántica, diseñada para resistir también a computadores cuánticos, empieza por el intercambio de llaves, que es lo que protege la confidencialidad de lo grabado.',
        'NIST publicó el 13 de agosto de 2024 el estándar FIPS 203, ML-KEM, un mecanismo de encapsulamiento de llaves basado en retículos. En TLS 1.3 se usa en modo híbrido, X25519MLKEM768: se combinan ambos secretos y la conexión resiste mientras al menos uno de los dos se mantenga. El costo es tamaño: la llave que envía el cliente pasa de 32 a 1,216 bytes.',
        'Del lado de los navegadores la adopción ya es masiva: Cloudflare midió en septiembre de 2026 que cerca del 70 % del tráfico de navegadores hacia su red usa ML-KEM híbrido, pero solo alrededor del 15 % de los servidores de origen a los que se conecta. El hueco suele estar en tus propios servicios.',
        'Qué hacer hoy: (1) un inventario criptográfico: qué algoritmos, librerías, certificados y llaves usas, y dónde; (2) agilidad criptográfica, es decir, poder cambiar de algoritmo por configuración y no reescribiendo código; (3) activar el híbrido en tus terminaciones TLS cuando tu librería lo soporte. NIST IR 8547 (octubre de 2026) depreca RSA y las curvas elípticas después de 2030 y los prohíbe después de 2035.',
      ],
      why: 'El riesgo no depende solo de cuándo llegue el computador cuántico, sino de cuánto tiempo deben seguir secretos tus datos y cuánto tardas en migrar. NIST IR 8547 (2026) cita expresamente la amenaza de «cosechar ahora, descifrar después» al fijar los plazos del intercambio de llaves.',
      whenNotToUse:
        'No implementes tu propio ML-KEM ni pases a «solo post-cuántico» por tu cuenta: usa el modo híbrido de una librería TLS mantenida. Y para datos que pierden valor en minutos (una partida en línea, un precio en vivo), la urgencia es menor que la de un expediente médico.',
      commonMistake:
        'Creer que con el intercambio híbrido «ya somos post-cuánticos». Protege la confidencialidad, pero certificados y firmas siguen siendo clásicos hasta migrar a firmas post-cuánticas (ML-DSA, FIPS 204, 2024). Y sin inventario ni agilidad, cada cambio de algoritmo vuelve a ser un proyecto largo.',
      hudPills: [
        { label: 'Cloudflare (sept. 2026)', value: '≈70 % navegadores con ML-KEM híbrido', tone: 'olive' },
        { label: 'NIST IR 8547 (2026)', value: 'RSA/ECC: deprecados 2030, prohibidos 2035', tone: 'amber' },
      ],
      changedNodeIds: ['server'],
      nodes: [
        { id: 'browser', label: 'Navegador', sublabel: 'TLS 1.3', kind: 'client', x: 130, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'server',
          label: 'Terminación TLS',
          sublabel: 'Intercambio híbrido',
          kind: 'lb',
          x: 560,
          y: 120,
          tone: 'olive',
          status: 'highlighted',
          badge: 'ML-KEM',
          inspector: {
            role: 'Negocia X25519MLKEM768: combina un secreto clásico y uno post-cuántico, así la sesión resiste si cualquiera de los dos se mantiene.',
            samplePayload: 'supported_groups: X25519MLKEM768 (0x11EC), X25519',
          },
        },
        { id: 'harvester', label: 'Atacante', sublabel: 'Graba y espera', kind: 'storage', x: 560, y: 320, tone: 'coral', status: 'hot' },
      ],
      edges: [
        { id: 'e1', from: 'browser', to: 'server', type: 'request', label: 'Key share 1,216 B' },
        { id: 'e2', from: 'server', to: 'browser', type: 'response', label: 'Sesión híbrida' },
        { id: 'e3', from: 'browser', to: 'harvester', type: 'error', label: 'Copia cifrada', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 720, dwellMs: 180 },
        { edgeId: 'e2', durationMs: 720, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 720, dwellMs: 380 },
      ],
    },
    // -----------------------------------------------------------------------
    {
      id: 'sc-8',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Checklist de cadena de suministro, amenazas y criptografía',
      paragraphs: ['Cada frente responde a un ataque real distinto; la lección de autenticación sigue siendo la base debajo de todos.'],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes cuidar lo que corre en tu tienda, desde las dependencias hasta lo que llega a producción. Lo que falta no es un ataque: es lo que tu propia tienda guarda. Una clienta pide «borren mi cuenta y todos mis datos». ¿Sabes en cuántas copias vive su correo, y cuánto tiempo deberías haberlo guardado?',
      },
      recapTable: {
        headers: ['Frente', 'Qué hacer (fuente)', 'Qué evita'],
        rows: [
          ['Mapa de riesgos', 'Priorizar con OWASP Top 10:2025 (A03 y A10 nuevas; SSRF dentro de A01); verificar con ASVS', 'Gastar esfuerzo lejos de los riesgos que más crecen'],
          ['Diseño', 'Modelado de amenazas con las 4 preguntas del Threat Modeling Manifesto y STRIDE (Adopt en Thoughtworks Radar vol. 35, 2026)', 'Fallas de diseño que ningún parche arregla'],
          ['Dependencias', 'Lockfile e instalación reproducible, escaneo de CVE en cada build y SBOM con los elementos mínimos de CISA (2026)', 'Paquetes alterados y vulnerabilidades sin detectar (Log4Shell, 2021)'],
          ['Build y despliegue', 'Proveniencia SLSA v1.2 (Build L2–L3), firma con Sigstore/cosign y admisión que verifica quién firmó', 'Builds manipulados (SolarWinds, 2020; xz-utils, 2024)'],
          ['Excepciones', 'Fail closed en decisiones de seguridad, errores genéricos, timeouts y reversión completa (OWASP A10:2025)', 'Accesos concedidos por error, fugas en mensajes y agotamiento'],
          ['Criptografía', 'Inventario y agilidad criptográfica; TLS 1.3 con X25519MLKEM768 (FIPS 203, 2024; NIST IR 8547, 2026)', '«Cosechar ahora, descifrar después»'],
        ],
      },
      hudPills: [{ label: 'Regla', value: 'Verifica lo que ejecutas y niega ante la duda', tone: 'olive' }],
      nodes: [
        { id: 'build', label: 'Build verificable', sublabel: 'SBOM + firma', kind: 'service', x: 160, y: 220, tone: 'olive', status: 'normal' },
        { id: 'prod', label: 'Producción', sublabel: 'Fail closed · TLS híbrido', kind: 'api', x: 525, y: 220, tone: 'olive', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'build', to: 'prod', type: 'request', label: 'Solo lo firmado' },
        { id: 'e2', from: 'prod', to: 'build', type: 'response', label: 'Verificado' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'ok' },
      ],
    },
  ],
  references: [
    {
      title: 'OWASP Top 10:2025',
      publisher: 'OWASP Foundation',
      year: 2025,
      url: 'https://owasp.org/Top10/2025/',
      confidence: 'alta',
      note: 'Las categorías 2025: A03 cadena de suministro, A10 condiciones excepcionales y SSRF dentro de A01.',
    },
    {
      title: 'How to use the OWASP Top 10 as a standard',
      publisher: 'OWASP Foundation',
      year: 2021,
      url: 'https://top10.owasp.org/2021/A00_2021_How_to_use_the_OWASP_Top_10_as_a_standard/',
      confidence: 'alta',
      note: 'El Top 10 es de concienciación; para requisitos verificables, ASVS.',
    },
    {
      title: '2026 Minimum Elements for a Software Bill of Materials (SBOM)',
      publisher: 'CISA y agencias aliadas',
      year: 2026,
      url: 'https://www.cisa.gov/resources-tools/resources/2026-minimum-elements-software-bill-materials-sbom',
      confidence: 'alta',
      note: 'Los 17 campos mínimos del SBOM y los nuevos: hash, licencia, herramienta y firma del autor.',
    },
    {
      title: 'SLSA specification v1.2: Build Track Basics',
      publisher: 'OpenSSF (SLSA)',
      year: 2025,
      url: 'https://slsa.dev/spec/v1.2/build-track-basics',
      confidence: 'alta',
      note: 'Niveles de build L1 a L3 y proveniencia.',
    },
    {
      title: 'FIPS 203: Module-Lattice-Based Key-Encapsulation Mechanism Standard',
      publisher: 'NIST',
      year: 2024,
      url: 'https://csrc.nist.gov/pubs/fips/203/final',
      confidence: 'alta',
      note: 'Estándar ML-KEM (agosto de 2024).',
    },
    {
      title: 'NIST IR 8547: Transition to Post-Quantum Cryptography Standards',
      publisher: 'NIST',
      year: 2026,
      url: 'https://nvlpubs.nist.gov/nistpubs/ir/2026/NIST.IR.8547.pdf',
      confidence: 'alta',
      note: 'Plazos 2030 y 2035, «cosechar ahora, descifrar después» y agilidad criptográfica.',
    },
  ],
}

export default lesson
