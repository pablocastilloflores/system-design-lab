import type { Lesson } from '../types'

/**
 * Módulo 06 · Seguridad (id histórico `07-seguridad`) : lección NUEVA: privacidad y cumplimiento.
 * Va después de `seguridad-2025-cadena-suministro-amenazas` (orden 20) y ANTES del módulo de Arquitectura: no usa
 * términos que se enseñan allí. problema → minimización y base legal → retención → supresión → crypto-shredding →
 * Reglamento de IA de la UE (movido desde la lección de agentes) → resumen. Es diseño, no asesoría legal.
 * Fuentes: ver `references` (visibles para el alumno). También consultadas (dic. 2026):
 * - NIST SP 800-88 Rev. 2, «Guidelines for Media Sanitization» (26 sep. 2025): borrado criptográfico (cryptographic erase).
 *   https://csrc.nist.gov/pubs/sp/800/88/r2/final
 * - EDPB, nota de prensa del 18 feb. 2026 sobre el informe CEF 2025: 32 autoridades, 764 responsables; problemas con
 *   respaldos, plazos de conservación y anonimización ineficaz.
 * - White & Case y Cooley (jul. 2026) sobre el Reglamento (UE) 2026/1744: DOUE 24-7-2026, en vigor 27-7-2026; anexo III
 *   2-12-2027; anexo I 2-8-2028; nuevas prohibiciones y marcado de sistemas previos al 2-8-2026: 2-12-2026.
 * - Brasil, Lei 13.709/2018 (LGPD), como ejemplo de ley de datos fuera de la UE.
 * Supuesto: resume el texto vigente al 8-12-2026; las fechas del Reglamento de IA pueden volver a cambiar.
 */
const lesson: Lesson = {
  id: 'privacidad-cumplimiento',
  moduleId: '07-seguridad',
  levelId: 3,
  orderInModule: 30,
  template: 'v2',
  title: 'Privacidad y cumplimiento: retención, supresión y Reglamento de IA',
  summary:
    'Un dato personal no vive en una tabla: vive en la caché, el buscador, los logs, las réplicas y los respaldos. Cómo guardar solo lo necesario, hacer que caduque solo, cumplir el derecho de supresión en todas las copias, borrar también en respaldos con crypto-shredding y qué pide el Reglamento de IA de la UE a un sistema con IA.',
  durationMin: 14,
  difficulty: 'Intermedio',
  recommended4thSem: true,
  available: true,
  prerequisites: ['autenticacion-autorizacion', 'cache-y-cdn', 'replicacion-sharding-cap', 'multi-region-recuperacion-desastres'],
  introducesTerms: [
    'Minimización de datos',
    'Base legal',
    'Seudonimización',
    'Política de retención',
    'Partición por fecha',
    'Derecho de supresión',
    'Crypto-shredding',
    'KMS',
    'Reglamento de IA',
    'Sistema de IA de alto riesgo',
    'GPAI',
  ],
  relatedChallengeIds: ['audit-supresion-hash-email'],
  youWillLearn: [
    'Qué es un dato personal para el RGPD y por qué la minimización y la base legal son decisiones de diseño',
    'Por qué un hash sin clave de un correo no anonimiza y cuándo usar seudonimización con HMAC',
    'Cómo automatizar la retención con TTL, particiones por fecha y reglas de ciclo de vida',
    'Cómo cumplir el derecho de supresión en caché, buscador, logs, réplicas y respaldos, y qué resuelve el crypto-shredding',
    'Qué pide el Reglamento de IA de la UE: niveles de riesgo, aviso y marcado (art. 50), alto riesgo y calendario tras 2026',
  ],
  defaultSim: {
    qps: 900,
    replicas: 2,
    cacheEnabled: true,
    cacheTtlSec: 3600,
    nodeFailure: false,
    protocol: 'REST',
  },
  mission: {
    title: 'Mini-misión: Que un perfil borrado no sobreviva en la caché',
    goalText:
      'Una usuaria borró su cuenta, pero su perfil siguió apareciendo una hora: la caché de perfiles tiene TTL de 3600 s y la purga del borrado a veces falla. Tu política promete que ningún dato borrado sobrevive más de 60 s en caché. Con 900 lecturas/s y la caché encendida, logra TTL ≤ 60 s, p95 < 90 ms, CPU de BD ≤ 40% y 0% errores.',
    hint: 'La purga explícita al borrar es el camino normal; el TTL es la red de seguridad que acota cuánto vive un dato si la purga falla. No apagues la caché: la BD no aguanta 900 lecturas/s sola. Baja el TTL a 60 s.',
    initialSim: { qps: 900, replicas: 2, cacheEnabled: true, cacheTtlSec: 3600, nodeFailure: false, protocol: 'REST' },
    solutionHintPatch: { cacheTtlSec: 60 },
    evaluate: (p, res) => ({
      passed:
        p.cacheEnabled &&
        p.cacheTtlSec <= 60 &&
        p.qps >= 900 &&
        res.p95LatencyMs < 90 &&
        res.dbCpuPct <= 40 &&
        res.errorRatePct === 0,
      progressText: `TTL de la caché: ${p.cacheTtlSec} s (meta ≤ 60) · Caché: ${p.cacheEnabled ? 'ON' : 'OFF'} · p95: ${res.p95LatencyMs} ms · CPU BD: ${res.dbCpuPct}% · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // -----------------------------------------------------------------------
    // 1. PROBLEMA: «borra mi cuenta» y las copias que nadie recuerda
    // -----------------------------------------------------------------------
    {
      id: 'priv-1',
      shortTitle: '«Borra mi cuenta»',
      tag: 'PROBLEMA',
      title: '«Borra mi cuenta»: ¿dónde vive realmente un dato?',
      paragraphs: [
        'Una usuaria de tu app de pedidos escribe: «quiero que borren mi cuenta y todos mis datos». El endpoint ejecuta DELETE FROM usuarios WHERE id = 42 y responde 204. ¿Ya no queda nada de ella?',
        'Queda mucho. Su perfil sigue en la caché Redis hasta que venza el TTL; su nombre, en el índice de búsqueda; su correo, en los logs de la API y en la tabla de analítica; sus filas, en los respaldos de las últimas semanas, quizá en otra región. Las réplicas de lectura sí reciben el DELETE, pero solo porque la replicación lo copia.',
        'Un dato personal no vive en una tabla: vive en todas sus copias. Esta lección trata la privacidad como un requisito de diseño, igual que la latencia: qué datos guardar, cuánto tiempo, cómo borrarlos en todas partes y qué cambia cuando el sistema usa IA.',
      ],
      why: 'En 2025, 32 autoridades europeas de protección de datos revisaron cómo 764 organizaciones atienden el derecho de supresión. Su informe (EDPB, febrero 2026) encontró problemas repetidos: borrar en los respaldos, fijar plazos de conservación y usar técnicas de anonimización ineficaces en lugar de borrar.',
      callout: {
        kind: 'warning',
        title: 'Diseño, no asesoría legal',
        text: 'La lección usa el RGPD europeo (Reglamento (UE) 2016/679) porque es la referencia más copiada, y explica las decisiones técnicas que implica. Si tus usuarios están en otro país, revisa su ley: muchos tienen la suya, como la LGPD de Brasil (2018). La interpretación final es de tu equipo legal.',
      },
      hudPills: [
        { label: 'Tabla principal', value: 'Borrada', tone: 'olive' },
        { label: 'Caché, buscador, logs, respaldos', value: 'Siguen con el dato', tone: 'coral' },
      ],
      diagramNote: 'El DELETE llegó a una sola caja; el dato vive en cinco',
      changedNodeIds: ['cache', 'search', 'backup'],
      nodes: [
        {
          id: 'api',
          label: 'API',
          sublabel: 'DELETE /me → 204',
          kind: 'api',
          x: 120,
          y: 220,
          tone: 'blue',
          status: 'normal',
          inspector: {
            role: 'Borra la fila de la tabla principal y responde éxito, sin saber cuántas copias más existen.',
            samplePayload: 'DELETE FROM usuarios WHERE id = 42',
          },
        },
        { id: 'db', label: 'Tabla usuarios', sublabel: 'Fila 42 borrada', kind: 'db', x: 390, y: 110, tone: 'lavender', status: 'dimmed' },
        { id: 'cache', label: 'Redis perfiles', sublabel: 'TTL 3600 s', kind: 'cache', x: 390, y: 330, tone: 'coral', status: 'hot', badge: 'SIGUE' },
        { id: 'search', label: 'Índice de búsqueda', sublabel: 'Documento 42', kind: 'service', x: 650, y: 110, tone: 'coral', status: 'hot', badge: 'SIGUE' },
        {
          id: 'backup',
          label: 'Respaldos',
          sublabel: 'Últimos 35 días',
          kind: 'storage',
          x: 650,
          y: 330,
          tone: 'coral',
          status: 'hot',
          badge: 'SIGUE',
          inspector: {
            role: 'Copias completas de la base: contienen la fila 42 tal como estaba antes del borrado.',
            analogy: 'Romper una carta y olvidar que guardaste fotocopias en tres cajones.',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'DELETE' },
        { id: 'e2', from: 'api', to: 'cache', type: 'error', label: 'Nadie purga', dashed: true },
        { id: 'e3', from: 'db', to: 'search', type: 'error', label: 'Copia vieja', dashed: true },
        { id: 'e4', from: 'db', to: 'backup', type: 'error', label: 'Copia de anoche', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 160, burst: 'fail' },
        { edgeId: 'e3', durationMs: 700, dwellMs: 160, burst: 'fail' },
        { edgeId: 'e4', durationMs: 700, dwellMs: 360, burst: 'fail' },
      ],
    },
    // -----------------------------------------------------------------------
    // 2. CLAVE: minimización, propósito y base legal, seudonimización
    // -----------------------------------------------------------------------
    {
      id: 'priv-2',
      shortTitle: 'Minimizar',
      tag: 'CLAVE',
      title: 'Antes de borrar: no guardes lo que no necesitas',
      paragraphs: [
        'La forma más barata de proteger un dato es no tenerlo. El RGPD llama dato personal a cualquier información sobre una persona identificada o identificable (art. 4.1): el correo, la IP, la ubicación o un id que se puede cruzar con otra tabla. Su principio de minimización de datos (art. 5.1.c) pide guardar solo lo adecuado, pertinente y limitado a lo necesario.',
        'Cada dato se recoge para un propósito explícito (limitación de la finalidad, art. 5.1.b) y con una base legal: el RGPD admite seis (art. 6), entre ellas el consentimiento, ejecutar un contrato y cumplir una obligación legal. En diseño se vuelve una pregunta por columna: ¿para qué la guardo y con qué base? Si no hay respuesta, la columna sobra.',
        'Si necesitas unir registros sin ver quién es cada persona, aplica seudonimización: reemplazas el correo por un código y guardas aparte, protegida, la forma de volver a ella (art. 4.5). Un hash sin clave del correo no sirve: quien tenga una lista de correos calcula sus hashes y compara, el mismo ataque de diccionario de la lección de autenticación. Usa un HMAC con una clave secreta guardada fuera de la base.',
      ],
      why: 'El considerando 26 del RGPD aclara que los datos seudonimizados siguen siendo datos personales; solo los anónimos, con los que ya no se puede identificar a nadie por medios razonables, quedan fuera. La EDPB lo reiteró en sus directrices 01/2025 sobre seudonimización (enero 2025), y el art. 25 pide protección de datos desde el diseño y por defecto.',
      commonMistake:
        'Llamar «anonimizado» a un hash del correo o a quitar solo el nombre. Si con otra tabla, una lista pública o la clave del HMAC puedes volver a la persona, el dato está seudonimizado y sigue bajo el RGPD: también hay que borrarlo cuando ella lo pida.',
      infoCard: {
        title: 'Una pregunta por columna (ejemplo)',
        rows: [
          { label: 'correo', value: 'Login y recibos · contrato', highlight: 'good' },
          { label: 'IP del login', value: 'Antifraude · interés legítimo · plazo corto', highlight: 'warn' },
          { label: 'fecha de nacimiento', value: 'Sin propósito: no se pide', highlight: 'bad' },
          { label: 'cliente en analítica', value: 'HMAC con clave, no SHA-256 del correo', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Mejor dato', value: 'El que no guardas', tone: 'olive' },
        { label: 'Hash sin clave', value: 'Reversible por diccionario', tone: 'coral' },
      ],
      changedNodeIds: ['api'],
      nodes: [
        { id: 'client', label: 'Formulario', sublabel: 'Registro', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'API de registro',
          sublabel: 'Solo campos con propósito',
          kind: 'api',
          x: 385,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'MÍNIMO',
          inspector: {
            role: 'Acepta solo los campos declarados en el registro de propósitos y descarta el resto antes de guardar.',
            samplePayload: '{ correo, nombre }  // sin fecha de nacimiento ni teléfono',
          },
        },
        { id: 'db', label: 'Tabla usuarios', sublabel: 'correo + nombre', kind: 'db', x: 650, y: 130, tone: 'lavender', status: 'normal' },
        {
          id: 'analytics',
          label: 'Analítica',
          sublabel: 'HMAC(clave, correo)',
          kind: 'db',
          x: 650,
          y: 320,
          tone: 'blue',
          status: 'normal',
          inspector: { role: 'Une compras del mismo cliente con un código; sin la clave secreta no se puede volver al correo.' },
        },
      ],
      edges: [
        { id: 'e1', from: 'client', to: 'api', type: 'request', label: 'POST /registro' },
        { id: 'e2', from: 'api', to: 'db', type: 'request', label: 'Solo lo necesario' },
        { id: 'e3', from: 'api', to: 'analytics', type: 'event', label: 'Seudónimo' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 180 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e3', durationMs: 700, dwellMs: 360, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    // 3. TÉCNICA: retención automática (TTL, particiones por fecha, ciclo de vida)
    // -----------------------------------------------------------------------
    {
      id: 'priv-3',
      shortTitle: 'Retención',
      tag: 'TÉCNICA',
      title: 'Retención: que el dato caduque solo',
      paragraphs: [
        'El RGPD pide no conservar datos identificables más tiempo del necesario para su propósito (limitación del plazo de conservación, art. 5.1.e). En diseño eso es una política de retención: una tabla que dice, por tipo de dato, cuánto se guarda y qué pasa al vencer: borrar, agregar en cifras sin identificar o anonimizar.',
        'Luego se automatiza, porque un borrado que depende de que alguien se acuerde no ocurre. En Redis, cada clave con datos personales lleva TTL. En la base, las tablas que crecen con el tiempo (eventos, historial de accesos) se dividen en particiones por fecha, una por día o por mes. En el almacenamiento de objetos, una regla de ciclo de vida elimina los archivos de más de N días.',
        'La partición vuelve barato el borrado. Un DELETE de millones de filas vencidas genera mucho WAL y deja trabajo a VACUUM. La documentación de PostgreSQL lo dice así: eliminar una partición con DROP TABLE o DETACH PARTITION es mucho más rápido que una operación masiva y evita por completo el costo de VACUUM de un DELETE masivo. Retener 90 días es borrar cada noche la partición del día 91.',
      ],
      why: 'Lo que guardas «por si acaso» es lo que se filtra después y lo que tendrás que encontrar y borrar cuando alguien lo pida. El informe de la EDPB de 2026 sobre el derecho de supresión señala que a muchas organizaciones les cuesta justamente fijar plazos de conservación.',
      whenNotToUse:
        'No particiones una tabla pequeña solo por la retención: con unos miles de filas, un DELETE nocturno con índice en la fecha basta, y las particiones agregan trabajo (consultas que deben filtrar por fecha, índices por partición). Y hay datos que una ley obliga a conservar, como las facturas: ahí el plazo lo fija esa obligación.',
      commonMistake:
        'Fijar la retención en la tabla principal y olvidar las copias: los logs se guardan un año «por defecto» con el correo en cada línea, o el respaldo restaura datos que la política ya había borrado. La retención vale para cada copia, y lo más simple es no escribir datos personales en los logs.',
      hudPills: [
        { label: 'Retención', value: '90 días por partición', tone: 'olive' },
        { label: 'DELETE masivo', value: 'WAL + VACUUM', tone: 'amber' },
        { label: 'DROP partición', value: 'Instantáneo', tone: 'olive' },
      ],
      changedNodeIds: ['old'],
      nodes: [
        {
          id: 'job',
          label: 'Tarea nocturna',
          sublabel: 'Política de retención',
          kind: 'service',
          x: 120,
          y: 220,
          tone: 'blue',
          status: 'normal',
          inspector: { role: 'Cada noche crea la partición de mañana y elimina la que superó los 90 días.' },
        },
        { id: 'parent', label: 'eventos', sublabel: 'Particionada por fecha', kind: 'db', x: 385, y: 220, tone: 'lavender', status: 'normal' },
        {
          id: 'old',
          label: 'eventos_2026_09_08',
          sublabel: 'Día 91: vencida',
          kind: 'storage',
          x: 650,
          y: 120,
          tone: 'coral',
          status: 'down',
          badge: 'DROP',
          inspector: { role: 'Partición completa que sale de la retención: se elimina de una vez, sin borrar fila por fila.', samplePayload: 'DROP TABLE eventos_2026_09_08;' },
        },
        { id: 'new', label: 'eventos_2026_12_08', sublabel: 'Hoy', kind: 'storage', x: 650, y: 320, tone: 'olive', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'job', to: 'parent', type: 'request', label: 'Retención 90 d' },
        { id: 'e2', from: 'parent', to: 'old', type: 'error', label: 'DROP partición' },
        { id: 'e3', from: 'parent', to: 'new', type: 'request', label: 'Escrituras de hoy' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 700, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e3', durationMs: 700, dwellMs: 360, burst: 'ok' },
      ],
    },
    // -----------------------------------------------------------------------
    // 4. TÉCNICA: derecho de supresión en caché, buscador, logs, réplicas y respaldos
    // -----------------------------------------------------------------------
    {
      id: 'priv-4',
      shortTitle: 'Supresión',
      tag: 'TÉCNICA',
      title: 'Derecho de supresión: borrar en todas las copias',
      paragraphs: [
        'El derecho de supresión (art. 17) obliga a borrar los datos personales de alguien cuando, entre otros casos, ya no son necesarios o retira su consentimiento. Hay que responder sin demora indebida y como máximo en un mes, prorrogable dos meses más en casos complejos (art. 12.3). No es absoluto: si una ley te obliga a conservar las facturas, esas se quedan.',
        'En un sistema distribuido, primero necesitas un inventario: qué almacenes tienen datos de cada usuario y con qué clave se encuentran. Luego, un proceso de borrado con estado por almacén: tabla principal, purga en la caché, documento del índice de búsqueda, filas de analítica. Cada paso es idempotente y se reintenta hasta que todos confirman; el 204 al usuario no prueba nada.',
        'Las réplicas de lectura reciben el DELETE por la replicación, también las de otra región (que además deben respetar la residencia de datos de la lección de multi-región). Los logs se resuelven antes: sin datos personales o con retención corta. Y si compartiste los datos con otras empresas, el art. 19 te pide avisarles del borrado.',
        'Los respaldos son el caso difícil: no reescribes una copia inmutable por cada solicitud. La ICO, la autoridad británica, acepta dejarlos «fuera de uso» hasta que se sobrescriban, siempre que se lo expliques a la persona. Lo que no puede pasar es que restaurar un respaldo resucite la cuenta: guarda aparte la lista de supresiones y vuelve a aplicarla tras cada restauración o PITR.',
      ],
      why: 'El informe coordinado de la EDPB (febrero 2026) sobre 764 organizaciones encontró justamente estos huecos: procedimientos internos débiles, dificultad para borrar en los respaldos y «anonimizaciones» que no lo eran, usadas como sustituto del borrado.',
      commonMistake:
        'Dar por cumplida la solicitud cuando terminó el DELETE de la tabla principal: mientras el perfil siga en la caché, el nombre en el buscador y el correo en la analítica, la persona sigue en tu sistema. Otro clásico es «anonimizar» con un hash del correo en vez de borrar; revísalo en la auditoría de privacidad de Práctica.',
      infoCard: {
        title: 'Cada copia, su forma de borrar',
        rows: [
          { label: 'Tabla principal', value: 'DELETE (o crypto-shredding)', highlight: 'good' },
          { label: 'Réplicas', value: 'Llegan por replicación' },
          { label: 'Caché', value: 'Purga al borrar + TTL corto', highlight: 'warn' },
          { label: 'Índice de búsqueda', value: 'Borrar el documento' },
          { label: 'Logs', value: 'Sin datos personales o retención corta', highlight: 'warn' },
          { label: 'Respaldos', value: 'Fuera de uso + lista de supresiones', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Plazo', value: '≤ 1 mes (+2 si es complejo)', tone: 'amber' },
        { label: 'Respaldos', value: 'Reaplicar supresiones al restaurar', tone: 'coral' },
      ],
      changedNodeIds: ['eraser'],
      nodes: [
        {
          id: 'eraser',
          label: 'Proceso de supresión',
          sublabel: 'Estado por almacén',
          kind: 'service',
          x: 120,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          badge: 'ART. 17',
          inspector: {
            role: 'Recorre el inventario de almacenes, borra en cada uno, guarda qué confirmó y reintenta lo pendiente.',
            samplePayload: 'supresion 42: usuarios ✓ · cache ✓ · busqueda pendiente · analitica ✓',
          },
        },
        { id: 'db', label: 'Tabla usuarios', sublabel: '+ réplicas', kind: 'db', x: 400, y: 100, tone: 'lavender', status: 'normal' },
        { id: 'cache', label: 'Redis perfiles', sublabel: 'DEL user:42', kind: 'cache', x: 400, y: 340, tone: 'olive', status: 'normal' },
        { id: 'search', label: 'Índice de búsqueda', sublabel: 'Borra doc 42', kind: 'service', x: 660, y: 100, tone: 'blue', status: 'normal' },
        {
          id: 'backup',
          label: 'Respaldos',
          sublabel: 'Fuera de uso',
          kind: 'storage',
          x: 660,
          y: 340,
          tone: 'amber',
          status: 'normal',
          inspector: { role: 'No se reescriben; vencen solos. Si se restauran, se vuelve a aplicar la lista de supresiones antes de abrir el tráfico.' },
        },
      ],
      edges: [
        { id: 'e1', from: 'eraser', to: 'db', type: 'request', label: 'DELETE' },
        { id: 'e2', from: 'eraser', to: 'cache', type: 'request', label: 'Purga' },
        { id: 'e3', from: 'eraser', to: 'search', type: 'request', label: 'Borra documento' },
        { id: 'e4', from: 'eraser', to: 'backup', type: 'event', label: 'Lista de supresiones', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 120, burst: 'ok' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 120, burst: 'ok', parallelWithPrev: true },
        { edgeId: 'e3', durationMs: 700, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e4', durationMs: 700, dwellMs: 360 },
      ],
    },
    // -----------------------------------------------------------------------
    // 5. SOLUCIÓN: crypto-shredding con una clave por usuario en un KMS
    // -----------------------------------------------------------------------
    {
      id: 'priv-5',
      shortTitle: 'Crypto-shredding',
      tag: 'SOLUCIÓN',
      title: 'Crypto-shredding: borrar la clave en vez de cada copia',
      paragraphs: [
        'Hay una forma de borrar también en los respaldos sin tocarlos: el crypto-shredding. Cada usuario tiene su propia clave de cifrado, y sus datos personales (perfil, direcciones, documentos) se guardan cifrados con ella. Las claves viven en un KMS, un servicio que las genera, las guarda, registra cada uso y las destruye cuando se lo pides.',
        'Para atender la supresión de la usuaria 42, destruyes su clave. Desde ese instante, todas las copias de sus datos cifrados (en la base, en las réplicas, en la otra región y en el respaldo de hace tres semanas) son bytes ilegibles. Restaurar ese respaldo ya no la resucita: sus filas vuelven, pero nadie puede leerlas.',
        'El costo es real: cifrar y descifrar en la aplicación, una clave por usuario que gestionar y, sobre todo, disciplina. Solo protege lo que se cifró con esa clave: el correo copiado en claro a un log, a la analítica o al índice de búsqueda sigue ahí. Y las claves no pueden quedar guardadas para siempre en otro respaldo, o la destrucción no sirve.',
      ],
      why: 'La idea viene de la sanitización de discos: NIST SP 800-88 Rev. 2 (septiembre 2025) incluye el borrado criptográfico (cryptographic erase), que destruye la clave con que se cifró un medio en lugar de sobrescribir cada bloque. El crypto-shredding aplica lo mismo a nivel de cada usuario.',
      whenNotToUse:
        'Sobra si los datos personales viven en una sola base con respaldos que vencen en pocos días: un DELETE y la expiración normal bastan. Tampoco lo presentes como cumplimiento automático: confirma con tu equipo legal que dejar datos cifrados sin clave basta para tu caso.',
      commonMistake:
        'Cifrar todo con una sola clave maestra «por eficiencia». Destruirla borra a todos los usuarios a la vez, y no destruirla no borra a nadie: el crypto-shredding solo funciona si la clave es por usuario (o por un grupo pequeño que siempre se borra junto).',
      hudPills: [
        { label: 'Clave', value: 'Una por usuario, en el KMS', tone: 'olive' },
        { label: 'Copias en claro', value: 'No las protege', tone: 'coral' },
      ],
      changedNodeIds: ['kms', 'backup'],
      nodes: [
        { id: 'api', label: 'App', sublabel: 'Cifra y descifra', kind: 'api', x: 120, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'kms',
          label: 'KMS',
          sublabel: 'clave_usuario_42',
          kind: 'service',
          x: 385,
          y: 110,
          tone: 'coral',
          status: 'down',
          badge: 'DESTRUIDA',
          inspector: {
            role: 'Guarda una clave por usuario y registra cada uso; destruir la clave 42 vuelve ilegible todo lo cifrado con ella.',
            analogy: 'Tirar la única llave de una caja fuerte de la que existen muchas copias: todas quedan cerradas.',
          },
        },
        { id: 'db', label: 'BD + réplicas', sublabel: 'Perfil 42 cifrado', kind: 'db', x: 385, y: 330, tone: 'lavender', status: 'dimmed' },
        {
          id: 'backup',
          label: 'Respaldo de hace 3 semanas',
          sublabel: 'Ilegible',
          kind: 'storage',
          x: 650,
          y: 330,
          tone: 'olive',
          status: 'highlighted',
          inspector: { role: 'Conserva las filas cifradas de la usuaria 42, pero sin su clave no se pueden leer.' },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'kms', type: 'request', label: 'Destruir clave 42' },
        { id: 'e2', from: 'api', to: 'db', type: 'error', label: 'Sin clave: ilegible', dashed: true },
        { id: 'e3', from: 'db', to: 'backup', type: 'event', label: 'Copias cifradas' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 700, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 200, burst: 'fail' },
        { edgeId: 'e3', durationMs: 700, dwellMs: 360 },
      ],
    },
    // -----------------------------------------------------------------------
    // 6. CLAVE: Reglamento de IA de la UE (movido desde la lección de agentes). No es asesoría legal.
    // -----------------------------------------------------------------------
    {
      id: 'priv-6',
      shortTitle: 'Reglamento de IA',
      tag: 'CLAVE',
      title: 'Cuando el sistema usa IA: qué pide el Reglamento de IA de la UE',
      paragraphs: [
        'Si tu producto usa IA, al RGPD se suma otra norma. El Reglamento de IA de la UE (Reglamento (UE) 2024/1689) aplica a quien ofrece sistemas de IA en el mercado europeo, esté o no establecido en la Unión, y a proveedores y usuarios de otros países cuando la salida del sistema se usa en la UE. No reemplaza al RGPD: si el sistema trata datos personales, aplican los dos.',
        'Ordena las obligaciones por niveles de riesgo. Arriba, las prácticas prohibidas (art. 5), como la puntuación social o inferir emociones en el trabajo o la escuela. Debajo, los sistemas de IA de alto riesgo, con requisitos fuertes; luego, las obligaciones de transparencia; y el resto, de riesgo mínimo, sin requisitos específicos más allá de la alfabetización en IA del equipo (art. 4).',
        'Transparencia (art. 50, desde el 2 de agosto de 2026): si el sistema conversa con personas, debe avisarles que hablan con una IA, salvo que sea obvio. Y quien ofrece un sistema que genera texto, audio, imagen o video sintético debe marcar esa salida en un formato legible por máquina que permita detectarla como generada por IA.',
        'El alto riesgo depende del uso, no de la tecnología: las áreas del anexo III (biometría, infraestructura crítica, educación, empleo, acceso a servicios esenciales como el crédito, aplicación de la ley, migración y justicia) o ser componente de seguridad de un producto regulado del anexo I. Exige gestión de riesgos, gobernanza de datos, documentación técnica, registro de eventos, supervisión humana y robustez (arts. 9 a 15).',
        'Quien entrena un modelo de IA de uso general (los modelos grandes que otros integran por API) tiene obligaciones propias desde el 2 de agosto de 2025: documentarlo, informar a quienes construyen encima, tener una política de derechos de autor y publicar un resumen de sus datos de entrenamiento (art. 53). Si solo lo integras, esas son de su proveedor; las de tu sistema siguen siendo tuyas.',
        'Calendario vigente al 8 de diciembre de 2026, tras el «Digital Omnibus on AI» (Reglamento (UE) 2026/1744, publicado el 24 de julio de 2026 y en vigor desde el 27 de julio): prohibiciones desde el 2 de febrero de 2025, ampliadas el 2 de diciembre de 2026; alto riesgo del anexo III desde el 2 de diciembre de 2027 (antes, 2 de agosto de 2026) y del anexo I desde el 2 de agosto de 2028 (antes, 2 de agosto de 2027).',
        'Dos fechas del Omnibus acaban de cumplirse: desde el 2 de diciembre de 2026 está prohibido ofrecer sistemas de IA que generen material de abuso sexual infantil o imágenes íntimas de personas identificables sin su consentimiento, salvo que tengan salvaguardas técnicas adecuadas, y ese mismo día venció el plazo para que los sistemas generativos ya en el mercado antes del 2 de agosto de 2026 marquen su salida.',
      ],
      why: 'El reglamento declara un enfoque basado en el riesgo (considerando 26): el tipo y el contenido de las obligaciones se ajustan a la intensidad y el alcance del riesgo que puede generar cada sistema. Por eso la misma técnica puede no tener requisitos específicos al contestar dudas de envíos y quedar en alto riesgo si se usa para filtrar candidatos o evaluar un crédito.',
      whenNotToUse:
        'No sobredimensiones el cumplimiento: un buscador interno de manuales no se vuelve de alto riesgo por usar IA, y montarle todo el aparato de los arts. 9 a 15 es costo sin beneficio. Lo que sí le toca es el aviso del art. 50 si conversa con personas. El nivel lo marca el propósito del sistema, no la tecnología.',
      commonMistake:
        'Clasificar el modelo en vez del caso de uso, y hacerlo una sola vez. El mismo sistema que contesta dudas de envíos pasa a alto riesgo si lo reutilizas para filtrar postulantes a un empleo (anexo III). Clasifica cada uso antes de lanzarlo y vuelve a hacerlo cada vez que cambie su propósito.',
      callout: {
        kind: 'warning',
        title: 'Esto no es asesoría legal',
        text: 'Este paso resume, con fines didácticos, el texto vigente al 8 de diciembre de 2026. Las fechas ya cambiaron una vez y pueden volver a cambiar. Antes de lanzar, confirma en EUR-Lex y en el AI Act Service Desk de la Comisión Europea, y deja la clasificación final de tu sistema en manos de tu equipo legal.',
      },
      infoCard: {
        title: 'Calendario (Reglamento (UE) 2026/1744, dic. 2026)',
        rows: [
          { label: 'Prohibiciones (art. 5)', value: '2 feb. 2025 · nuevas: 2 dic. 2026', highlight: 'bad' },
          { label: 'Modelos de uso general', value: '2 ago. 2025' },
          { label: 'Transparencia (art. 50)', value: '2 ago. 2026 · marcado de sistemas previos: 2 dic. 2026', highlight: 'warn' },
          { label: 'Alto riesgo, anexo III', value: '2 dic. 2027 (antes 2 ago. 2026)' },
          { label: 'Alto riesgo, anexo I', value: '2 ago. 2028 (antes 2 ago. 2027)' },
        ],
      },
      hudPills: [
        { label: 'Art. 50', value: 'Avisar + marcar salida', tone: 'amber' },
        { label: 'Alto riesgo', value: 'Por uso, no por modelo', tone: 'coral' },
      ],
      changedNodeIds: ['transp', 'highrisk'],
      nodes: [
        { id: 'system', label: 'Sistema con IA', sublabel: 'Atiende a personas', kind: 'service', x: 120, y: 220, tone: 'lavender', status: 'normal' },
        {
          id: 'transp',
          label: 'Transparencia',
          sublabel: 'Art. 50',
          kind: 'api',
          x: 385,
          y: 125,
          tone: 'amber',
          status: 'highlighted',
          badge: 'AVISO',
          inspector: { role: 'Avisa que es una IA y marca en formato legible por máquina la salida sintética.', samplePayload: '«Estás hablando con un asistente de IA»' },
        },
        {
          id: 'highrisk',
          label: 'Uso de alto riesgo',
          sublabel: 'Anexo III',
          kind: 'service',
          x: 385,
          y: 320,
          tone: 'coral',
          status: 'normal',
          inspector: { role: 'Solo si el uso cae en el anexo III (empleo, crédito, educación…): requisitos de los arts. 9 a 15 desde el 2 dic. 2027.' },
        },
        {
          id: 'user',
          label: 'Persona en la UE',
          sublabel: 'Sabe que es una IA',
          kind: 'client',
          x: 650,
          y: 220,
          tone: 'olive',
          status: 'normal',
          inspector: { role: 'Persona cuyo uso del sistema hace aplicable el reglamento.' },
        },
      ],
      edges: [
        { id: 'e1', from: 'system', to: 'transp', type: 'request', label: 'Toda conversación' },
        { id: 'e2', from: 'transp', to: 'user', type: 'response', label: 'Aviso + marcado' },
        { id: 'e3', from: 'system', to: 'highrisk', type: 'event', label: '¿Filtra candidatos?', dashed: true },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e3', durationMs: 700, dwellMs: 360 },
      ],
    },
    // -----------------------------------------------------------------------
    // 7. RESUMEN
    // -----------------------------------------------------------------------
    {
      id: 'priv-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Checklist de privacidad para un sistema distribuido',
      paragraphs: ['Siete decisiones para que la privacidad sea parte del diseño y no un parche de último minuto:'],
      recapTable: {
        headers: ['Decisión', 'Qué haces', 'Por qué (fuente)'],
        rows: [
          ['Qué guardar', 'Solo columnas con propósito y base legal; seudonimiza con HMAC con clave, nunca con un hash sin clave', 'RGPD, arts. 4.5, 5.1.b-c y 6 (2016); EDPB, directrices 01/2025'],
          ['Cuánto guardarlo', 'Política de retención automática: TTL en caché, particiones por fecha, ciclo de vida en objetos, logs sin datos personales', 'RGPD, art. 5.1.e; documentación de PostgreSQL (2026)'],
          ['Supresión', 'Inventario de copias y borrado idempotente con estado por almacén; respuesta en un mes como máximo', 'RGPD, arts. 12.3, 17 y 19; EDPB, informe CEF (2026)'],
          ['Respaldos', 'Fuera de uso hasta sobrescribirse y lista de supresiones que se reaplica tras restaurar', 'ICO, Right to erasure (2026)'],
          ['Crypto-shredding', 'Una clave por usuario en un KMS; destruirla deja ilegibles todas sus copias cifradas', 'NIST SP 800-88 Rev. 2 (2025), borrado criptográfico'],
          ['Residencia', 'Réplicas y respaldos solo en las regiones que la ley permite', 'RGPD, cap. V; lección de multi-región'],
          ['Sistemas con IA', 'Aviso y marcado (art. 50) y clasificación de cada uso por riesgo; no es asesoría legal', 'Reglamentos (UE) 2024/1689 y 2026/1744, EUR-Lex'],
        ],
      },
      hudPills: [
        { label: 'Regla', value: 'Un dato vive en todas sus copias', tone: 'coral' },
        { label: 'Mejor defensa', value: 'Guardar menos y que caduque solo', tone: 'olive' },
      ],
      nodes: [
        { id: 'api', label: 'API', sublabel: 'Minimiza al entrar', kind: 'api', x: 160, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'db', label: 'Datos con plazo', sublabel: 'Retención + supresión', kind: 'db', x: 525, y: 220, tone: 'lavender', status: 'highlighted' },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'db', type: 'request', label: 'Solo lo necesario' },
        { id: 'e2', from: 'db', to: 'api', type: 'response', label: 'Caduca y se borra' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 760, dwellMs: 160 },
        { edgeId: 'e2', durationMs: 760, dwellMs: 380, burst: 'ok' },
      ],
    },
  ],
  references: [
    {
      title: 'Regulation (EU) 2016/679 (General Data Protection Regulation)',
      publisher: 'Unión Europea, EUR-Lex',
      year: 2016,
      url: 'https://eur-lex.europa.eu/eli/reg/2016/679/oj/eng',
      confidence: 'alta',
      note: 'Arts. 4, 5, 6, 12, 17, 19 y 25; considerando 26 sobre seudonimización.',
    },
    {
      title: 'Guidelines 01/2025 on Pseudonymisation',
      publisher: 'European Data Protection Board (EDPB)',
      year: 2025,
      url: 'https://edpb.europa.eu/news/news/2025/edpb-adopts-pseudonymisation-guidelines-and-paves-way-improve-cooperation_en',
      confidence: 'alta',
      note: 'Los datos seudonimizados siguen siendo datos personales.',
    },
    {
      title: 'CEF 2025 report: implementation of the right to erasure',
      publisher: 'European Data Protection Board (EDPB)',
      year: 2026,
      url: 'https://www.edpb.europa.eu/system/files/2026-02/edpb_cef-report_2025_right-to-erasure_en.pdf',
      confidence: 'alta',
      note: '32 autoridades, 764 organizaciones: problemas con respaldos, plazos y anonimización.',
    },
    {
      title: 'Right to erasure (Guide to the UK GDPR)',
      publisher: 'Information Commissioner’s Office (ICO)',
      year: 2026,
      url: 'https://ico.org.uk/for-organisations/guide-to-dp/guide-to-the-uk-gdpr/individual-rights/right-to-erasure',
      confidence: 'alta',
      note: 'Respaldos «fuera de uso», aviso a destinatarios y plazo de un mes.',
    },
    {
      title: 'Table Partitioning (PostgreSQL 19 documentation)',
      publisher: 'PostgreSQL Global Development Group',
      year: 2026,
      url: 'https://www.postgresql.org/docs/current/ddl-partitioning.html',
      confidence: 'alta',
      note: 'DROP o DETACH de una partición frente a un DELETE masivo y VACUUM.',
    },
    {
      title: 'Regulation (EU) 2024/1689 (Artificial Intelligence Act)',
      publisher: 'Unión Europea, EUR-Lex',
      year: 2024,
      url: 'https://eur-lex.europa.eu/eli/reg/2024/1689/oj',
      confidence: 'alta',
      note: 'Niveles de riesgo, art. 50, anexo III y modelos de uso general.',
    },
    {
      title: 'Regulation (EU) 2026/1744 (Digital Omnibus on AI)',
      publisher: 'Unión Europea, EUR-Lex',
      year: 2026,
      url: 'https://eur-lex.europa.eu/eli/reg/2026/1744/oj',
      confidence: 'alta',
      note: 'Calendario vigente: anexo III en dic. 2027, anexo I en ago. 2028, nuevas prohibiciones.',
    },
  ],
}

export default lesson
