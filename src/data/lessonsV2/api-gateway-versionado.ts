import type { Lesson } from '../types'

/**
 * Módulo 02 · Comunicación — lección NUEVA: diseño de APIs que evolucionan + API Gateway.
 * Se ubica después de `websockets-y-tiempo-real` (orden 30) y antes de `red-moderna-http3-edge` (orden 40).
 * Solo se apoya en conceptos de los módulos 01–02 (REST, JWT, Stateless, balanceador, p95).
 * Fuentes: ver `references` (visibles para el alumno).
 */
const lesson: Lesson = {
  id: 'api-gateway-versionado',
  moduleId: '02-comunicacion',
  levelId: 1,
  orderInModule: 35,
  template: 'v2',
  title: 'APIs que evolucionan: versionado, paginación y API Gateway',
  summary:
    'Miles de apps móviles viejas siguen llamando a tu API y no puedes obligarlas a actualizarse. Qué cambios rompen a un cliente, cómo versionar y retirar una versión con las cabeceras Deprecation y Sunset, por qué paginar con cursor y qué hace (y qué riesgos trae) un API Gateway.',
  durationMin: 13,
  difficulty: 'Intermedio',
  recommended4thSem: false,
  available: true,
  prerequisites: ['rest-y-http', 'grpc-y-graphql'],
  introducesTerms: ['Cambio incompatible', 'Deprecación', 'Sunset', 'API Gateway', 'BFF', 'SPOF'],
  relatedChallengeIds: ['reto-chat-movil', 'audit-auth-frontend'],
  youWillLearn: [
    'Por qué una API publicada es un contrato que los clientes viejos siguen usando',
    'Qué cambios son compatibles y cuáles rompen a quien ya funcionaba',
    'Cómo versionar (URL, cabecera o media type) y retirar una versión con Deprecation (RFC 9745) y Sunset (RFC 8594)',
    'Por qué paginar desde el primer día y por qué el cursor escala mejor que OFFSET',
    'Qué resuelve un API Gateway (y el patrón BFF), por qué puede ser un SPOF y cuándo no lo necesitas',
  ],
  defaultSim: {
    scenarioKind: 'general',
    qps: 1100,
    replicas: 2,
    cacheEnabled: true,
    cacheTtlSec: 60,
    nodeFailure: false,
    protocol: 'REST',
  },
  mission: {
    title: 'Mini-misión: Que la puerta de entrada no sea el punto único de falla',
    goalText:
      'Todo el tráfico entra por el gateway. Con la caída de 1 nodo activa, logra 0% de errores y mantén la CPU del gateway por debajo del 70%.',
    hint: 'El gateway es un servicio sin estado: se escala como cualquier otro, con más réplicas detrás del balanceador. Cuenta cuántas quedan sanas cuando cae una.',
    initialSim: {
      scenarioKind: 'general',
      qps: 1100,
      replicas: 2,
      cacheEnabled: true,
      cacheTtlSec: 60,
      nodeFailure: true,
      protocol: 'REST',
    },
    solutionHintPatch: { replicas: 4 },
    evaluate: (p, res) => ({
      passed: p.nodeFailure && res.errorRatePct === 0 && res.apiCpuPct < 70,
      progressText: `Caída: ${p.nodeFailure ? 'activa' : 'apagada (debe seguir activa)'} · Réplicas sanas: ${res.healthyReplicas} · CPU gateway: ${res.apiCpuPct}% (meta < 70%) · Errores: ${res.errorRatePct}%`,
    }),
  },
  steps: [
    // ---------------------------------------------------------------------
    {
      id: 'agw-1',
      shortTitle: 'La app vieja',
      tag: 'PROBLEMA',
      title: 'La app vieja que no puedes apagar',
      paragraphs: [
        'Ya sabes cómo se hablan la app de comida y su API, incluso en tiempo real. Pero esa conversación tiene que durar años. Tu web la actualizas cuando quieres: despliegas y, al recargar, todos usan el código nuevo. Una app móvil no. Cada persona actualiza cuando quiere (o nunca), así que meses después todavía hay teléfonos llamando a tu API con el código de hace varias versiones.',
        'Un día alguien renombra el campo «precio» a «precio_total» porque «suena mejor». La app nueva funciona, pero la vieja busca «precio», no lo encuentra y muestra $0 o se cierra. No puedes arreglarlo desde el servidor: el código roto está instalado en miles de teléfonos.',
        'Lo mismo pasa con otras empresas que integran tu API: escribieron su código una vez y no lo van a tocar por ti. Por eso una API publicada es un contrato: puedes agregarle cosas, pero romperlo te cuesta usuarios y confianza.',
      ],
      why: 'Facebook vivió este problema con miles de apps externas: cada cambio en su plataforma podía romper integraciones que nadie había vuelto a tocar. En su conferencia F8 de 2014 anunció versiones para la Graph API, empezando por la v2.0, con la promesa de que cada una seguiría funcionando al menos dos años. La lección para la industria: una API publicada es un contrato con código que no controlas.',
      hudPills: [
        { label: 'App nueva', value: '200 OK', tone: 'olive' },
        { label: 'App vieja', value: 'Falta «precio» ✗', tone: 'coral' },
      ],
      diagramNote: 'El mismo servidor responde a dos generaciones de apps; solo la nueva entiende el campo renombrado',
      changedNodeIds: ['api'],
      nodes: [
        {
          id: 'old',
          label: 'App v3.2',
          sublabel: 'Sin actualizar',
          kind: 'client',
          x: 120,
          y: 110,
          tone: 'coral',
          status: 'hot',
          inspector: {
            role: 'Código instalado hace meses que espera el campo «precio» en cada respuesta.',
            analogy: 'Un control remoto viejo: si cambias los canales de número, sigue apretando el botón de siempre.',
          },
        },
        { id: 'new', label: 'App v4.0', sublabel: 'Recién actualizada', kind: 'client', x: 120, y: 330, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'API Pedidos',
          sublabel: 'Campo renombrado',
          kind: 'api',
          x: 520,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Cambió el formato de su respuesta sin avisar: rompe a todos los clientes que no se actualizaron.',
            samplePayload: '{ "id": 42, "precio_total": 80 }',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'api', to: 'old', type: 'error', label: 'Falta «precio»' },
        { id: 'e2', from: 'api', to: 'new', type: 'response', label: '200 OK' },
      ],
      sequence: [
        { edgeId: 'e2', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e1', durationMs: 700, dwellMs: 320, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'agw-2',
      shortTitle: 'Compatible o no',
      tag: 'CLAVE',
      title: 'Cambios compatibles vs. incompatibles: qué puedes tocar sin romper a nadie',
      paragraphs: [
        'Un cambio compatible no obliga a ningún cliente a cambiar: agregar un endpoint nuevo, un parámetro opcional o un campo nuevo en la respuesta. Los clientes viejos simplemente lo ignoran, siempre que estén escritos para ignorar los campos que no conocen.',
        'Un cambio incompatible (breaking change) rompe a quien ya funcionaba: quitar o renombrar un campo, cambiar su tipo (de 42 a "42"), volver obligatorio un parámetro, cambiar un valor por defecto o el significado de un campo. Google (AIP-180) y GitHub publican listas casi idénticas.',
        'Hay incompatibilidades disfrazadas. Agregar paginación a un endpoint que devolvía todo parece una mejora, pero los clientes viejos creen que la primera página es la lista completa (Google AIP-158). Y una validación nueva sobre un parámetro existente rompe a quien enviaba valores que antes se aceptaban (GitHub).',
      ],
      why: 'Hyrum Wright, ingeniero de Google, lo resumió en la llamada ley de Hyrum (recogida en Software Engineering at Google, 2020): con suficientes usuarios, alguien dependerá de cada comportamiento observable de tu API, esté o no en el contrato. Por eso Google y GitHub publican listas de lo que cuenta como cambio incompatible: el orden de una lista o el texto de un error pueden ser, para algún cliente, parte de lo que prometiste.',
      commonMistake:
        'Pensar «solo cambié el nombre, es lo mismo». Para el cliente, renombrar es quitar un campo y agregar otro: el viejo deja de existir. La alternativa compatible es agregar el nuevo, mantener el viejo un tiempo y retirarlo con aviso.',
      infoCard: {
        title: '¿Rompe a los clientes?',
        rows: [
          { label: 'Campo nuevo en la respuesta', value: 'No (si lo ignoran)', highlight: 'good' },
          { label: 'Renombrar o quitar un campo', value: 'Sí', highlight: 'bad' },
          { label: 'Parámetro opcional → obligatorio', value: 'Sí', highlight: 'bad' },
        ],
      },
      hudPills: [
        { label: 'Agregar', value: 'Casi siempre seguro', tone: 'olive' },
        { label: 'Quitar / renombrar', value: 'Rompe', tone: 'coral' },
      ],
      diagramNote: 'La app vieja ignora el campo agregado, pero falla con el campo que desapareció',
      changedNodeIds: ['bad'],
      nodes: [
        { id: 'old', label: 'App vieja', sublabel: 'Lee «precio»', kind: 'client', x: 120, y: 220, tone: 'amber', status: 'normal' },
        { id: 'ok', label: 'Respuesta A', sublabel: '+ campo «moneda»', kind: 'api', x: 470, y: 110, tone: 'olive', status: 'normal', badge: 'COMPATIBLE' },
        {
          id: 'bad',
          label: 'Respuesta B',
          sublabel: '«precio» renombrado',
          kind: 'api',
          x: 470,
          y: 330,
          tone: 'coral',
          status: 'hot',
          badge: 'INCOMPATIBLE',
          inspector: {
            role: 'Quitó un campo que los clientes existentes leen: es un cambio incompatible.',
            samplePayload: '{ "id": 42, "precio_total": 80 }  // «precio» ya no existe',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'old', to: 'ok', type: 'request', label: 'Ignora lo nuevo ✓' },
        { id: 'e2', from: 'old', to: 'bad', type: 'error', label: 'No halla «precio»' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 200, burst: 'ok' },
        { edgeId: 'e2', durationMs: 700, dwellMs: 320, burst: 'fail' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'agw-3',
      shortTitle: 'Versionar y retirar',
      tag: 'TÉCNICA',
      title: 'Versionar y retirar: /v1, cabeceras, Deprecation y Sunset',
      paragraphs: [
        'Cuando un cambio incompatible es inevitable, publicas una versión nueva y mantienes viva la anterior un tiempo. Opción 1, en la URL (/v1/pedidos, /v2/pedidos): visible, fácil de probar con curl y de enrutar. Google (AIP-185) pone solo la versión mayor en la ruta: v1, nunca v1.4.',
        'Opción 2, en una cabecera: GitHub usa X-GitHub-Api-Version con versiones nombradas por fecha (2022-11-28) y Azure, un parámetro api-version también con fecha. Opción 3, en el tipo de contenido (media type): Accept: application/vnd.tienda.v2+json. Las URL quedan limpias, pero la versión se ve menos y cuesta más probarla.',
        'Retirar una versión es un proceso, no un apagón. Primero la marcas en deprecación con la cabecera Deprecation (RFC 9745, 2025) y un enlace a la guía de migración. Luego anuncias la fecha de apagado con la cabecera Sunset (RFC 8594, 2019). Mides quién la sigue llamando y, llegada la fecha, respondes 410 Gone.',
        '¿Cuánto tiempo? Depende de tus clientes. GitHub mantiene cada versión 24 meses después de publicar la siguiente; Google recomienda 180 días para retirar funciones beta; y Azure suele dar tres años para migrar ante un cambio incompatible en un servicio estable.',
      ],
      callout: {
        kind: 'idea',
        title: 'Cómo se ve en la respuesta (ejemplo de RFC 9745)',
        text: 'Deprecation: @1688169599 · Sunset: Sun, 30 Jun 2024 23:59:59 UTC · Link: <https://api.tienda.com/migrar-v2>; rel="deprecation". La fecha de Sunset nunca puede ser anterior a la de Deprecation.',
      },
      why: 'Las versiones existen porque no controlas cuándo se actualizan los clientes. RFC 8594 nació para que el servidor avisara, dentro de la propia respuesta HTTP, que un recurso dejará de responder; RFC 9745 agregó la pieza anterior: avisar mientras todavía funciona pero ya no se recomienda.',
      whenNotToUse:
        'No crees /v2 para un cambio compatible: cada versión viva es código, pruebas y documentación que mantienes en paralelo. Versiona solo ante cambios incompatibles y agrupa varios en el mismo salto.',
      infoCard: {
        title: 'Dónde poner la versión',
        rows: [
          { label: 'URL (/v1)', value: 'Visible y fácil de enrutar', highlight: 'good' },
          { label: 'Cabecera', value: 'URL limpia, menos visible', highlight: 'warn' },
          { label: 'Media type', value: 'Preciso, más difícil de probar', highlight: 'warn' },
        ],
      },
      hudPills: [
        { label: 'Aviso', value: 'Deprecation + Sunset', tone: 'amber' },
        { label: 'Tras la fecha', value: '410 Gone', tone: 'coral' },
      ],
      diagramNote: 'La v1 sigue respondiendo, pero cada respuesta avisa que está en deprecación y cuándo se apaga',
      changedNodeIds: ['api'],
      nodes: [
        { id: 'old', label: 'App v3.2', sublabel: 'GET /v1/pedidos', kind: 'client', x: 120, y: 110, tone: 'amber', status: 'normal' },
        { id: 'new', label: 'App v4.0', sublabel: 'GET /v2/pedidos', kind: 'client', x: 120, y: 330, tone: 'amber', status: 'normal' },
        {
          id: 'api',
          label: 'API Pedidos',
          sublabel: 'v1 y v2 vivas',
          kind: 'api',
          x: 520,
          y: 220,
          tone: 'blue',
          status: 'highlighted',
          inspector: {
            role: 'Sirve ambas versiones y marca la vieja con Deprecation y Sunset para que los clientes migren a tiempo.',
            analogy: 'El aviso «esta sucursal cierra el 30 de junio; visítenos en la nueva dirección» pegado en la puerta, meses antes.',
            samplePayload: 'HTTP/1.1 200 OK · Deprecation: @1688169599 · Sunset: Sun, 30 Jun 2024 23:59:59 UTC',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'old', to: 'api', type: 'request', label: 'GET /v1' },
        { id: 'e2', from: 'api', to: 'old', type: 'response', label: '200 + Sunset' },
        { id: 'e3', from: 'new', to: 'api', type: 'request', label: 'GET /v2' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 260, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'agw-4',
      shortTitle: 'Paginación',
      tag: 'TÉCNICA',
      title: 'Paginar desde el primer día: por qué OFFSET se degrada y el cursor no',
      paragraphs: [
        'Una lista sin paginar es una bomba de tiempo: hoy devuelve 30 pedidos y en un año, miles. Pagina desde el primer día, porque agregar paginación después es un cambio incompatible (Google AIP-158).',
        'Paginación por offset: GET /pedidos?page=500&size=20, que en SQL es LIMIT 20 OFFSET 9980. Es simple y permite saltar a la página 500, pero la documentación de PostgreSQL advierte que las filas que salta OFFSET igual se calculan en el servidor: cada página más profunda cuesta más.',
        'Y si entra un pedido nuevo mientras paginas, todo se corre una posición: ves un pedido repetido o te saltas otro. Con el cursor, la respuesta incluye un token con la posición del último elemento (next_page_token) y la siguiente petición lo devuelve. En SQL: WHERE id < 48213 ORDER BY id DESC LIMIT 20 (48213 es el id del último pedido que viste).',
        'Con un índice sobre id, la base de datos salta directo a esa posición: el costo no crece con la profundidad y los pedidos nuevos no desordenan las páginas. El precio: no puedes saltar a la página 500, solo avanzar. Google pide que el token sea opaco y que una respuesta sin next_page_token signifique «no hay más».',
      ],
      why: 'Slack paginaba con offset y, al crecer, chocó con los dos problemas de este paso: las páginas profundas se volvían lentas y los elementos que entraban mientras alguien paginaba hacían repetir o saltar resultados. En 2017 contó en su blog de ingeniería («Evolving API Pagination at Slack») cómo pasó a cursores opacos, el mismo diseño que hoy recomienda Google en sus guías de API.',
      commonMistake:
        'Exponer el cursor como ?after_id=48213 y documentarlo. Los clientes lo construirán a mano y ya no podrás cambiar el orden ni la clave sin romperlos. Devuelve un token opaco y trátalo como un detalle interno.',
      whenNotToUse:
        'En un panel de administración con pocas páginas, donde el usuario sí quiere «ir a la página 7», el offset es razonable y más simple. El cursor brilla en feeds y listas largas que crecen mientras se leen.',
      hudPills: [
        { label: 'Offset', value: 'Más lento en páginas profundas', tone: 'amber' },
        { label: 'Cursor', value: 'Costo estable', tone: 'olive' },
      ],
      diagramNote: 'El token opaco viaja de ida y vuelta; la base de datos continúa desde el último id sin recorrer las filas anteriores',
      changedNodeIds: ['db'],
      nodes: [
        { id: 'app', label: 'App', sublabel: 'Scroll infinito', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'api', label: 'API Pedidos', sublabel: 'Decodifica el token', kind: 'api', x: 390, y: 220, tone: 'blue', status: 'normal' },
        {
          id: 'db',
          label: 'PostgreSQL',
          sublabel: 'Índice sobre id',
          kind: 'db',
          x: 650,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Con el cursor, empieza a leer justo después del último id entregado, sin contar las filas anteriores.',
            analogy: 'Un separador en el libro: abres donde te quedaste en vez de contar 500 páginas desde el inicio.',
            samplePayload: 'SELECT … WHERE id < 48213 ORDER BY id DESC LIMIT 20',
          },
        },
      ],
      edges: [
        { id: 'e1', from: 'app', to: 'api', type: 'request', label: 'page_token=…' },
        { id: 'e2', from: 'api', to: 'db', type: 'request', label: 'id < 48213' },
        { id: 'e3', from: 'api', to: 'app', type: 'response', label: '20 + token' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160, burst: 'ok' },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'agw-5',
      shortTitle: 'API Gateway',
      tag: 'SOLUCIÓN',
      title: 'API Gateway: una sola puerta de entrada para todos los clientes',
      paragraphs: [
        'Con varios servicios y varias versiones, cada cliente tendría que saber a qué dirección llamar, presentar su token ante cada servicio y respetar límites distintos. Un API Gateway es una puerta de entrada única: recibe todas las peticiones externas y aplica en un solo lugar lo que todos necesitan.',
        'Enrutamiento: /v1/pedidos va al servicio viejo, /v2/pedidos al nuevo y /perfil al de usuarios; el cliente no sabe cuántos servicios hay detrás. Autenticación: valida el JWT una vez y pasa la identidad verificada. Límites de uso: frena a un cliente que manda demasiadas peticiones por minuto (lo verás a fondo en la lección de rate limiting).',
        'Agregación: la pantalla de inicio de la app necesita perfil, pedidos y recomendaciones. En vez de tres viajes por una red móvil lenta, la app hace una petición y el gateway llama a los tres servicios por la red interna y arma una sola respuesta. microservices.io destaca que ahorrar viajes importa sobre todo en móvil. Es el dolor de «Mi perfil» en «RPC, gRPC y GraphQL», resuelto en el servidor.',
        'Cuando web y móvil necesitan respuestas muy distintas, un único gateway se llena de casos especiales. El patrón BFF (Backend for Frontend) da a cada experiencia su propio gateway, mantenido por el equipo de esa interfaz. Sam Newman (2015) atribuye el nombre a Phil Calçado, de SoundCloud.',
      ],
      why: 'Al partir un sistema en microservicios, los clientes terminaban conociendo y llamando directamente a muchos servicios internos, y cualquier reorganización interna rompía las apps. El gateway esconde esa estructura detrás de un contrato estable.',
      whatChanged: [
        { type: '+', text: 'Un único punto de entrada para todos los clientes' },
        { type: '+', text: 'Enrutamiento por versión, autenticación y límites en un lugar' },
        { type: '-', text: 'Apps que conocen la dirección de cada servicio interno' },
      ],
      hudPills: [
        { label: 'Viajes desde el móvil', value: '1 en vez de 3', tone: 'olive' },
        { label: 'Contrato', value: 'Estable aunque cambie el interior', tone: 'blue' },
      ],
      diagramNote: 'La app hace una sola petición; el gateway la enruta y combina las respuestas de dos servicios',
      changedNodeIds: ['gw'],
      nodes: [
        { id: 'app', label: 'App móvil', sublabel: 'GET /v2/inicio', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        {
          id: 'gw',
          label: 'API Gateway',
          sublabel: 'Enruta · valida JWT',
          kind: 'lb',
          x: 370,
          y: 220,
          tone: 'olive',
          status: 'highlighted',
          inspector: {
            role: 'Recibe todas las peticiones externas, verifica el token, aplica límites y las envía al servicio correcto.',
            analogy: 'La recepción de un hospital: no te opera, pero sabe a qué consultorio mandarte y revisa tu identificación una sola vez.',
            samplePayload: 'GET /v2/inicio → perfil-svc + pedidos-svc',
          },
        },
        { id: 'orders', label: 'Pedidos v2', sublabel: 'Servicio interno', kind: 'service', x: 650, y: 110, tone: 'blue', status: 'normal' },
        { id: 'profile', label: 'Perfil', sublabel: 'Servicio interno', kind: 'service', x: 650, y: 330, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'app', to: 'gw', type: 'request', label: '1 petición' },
        { id: 'e2', from: 'gw', to: 'orders', type: 'request', label: 'Pedidos' },
        { id: 'e3', from: 'gw', to: 'profile', type: 'request', label: 'Perfil' },
        { id: 'e4', from: 'gw', to: 'app', type: 'response', label: '1 respuesta' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 620, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 620, dwellMs: 140, parallelWithPrev: true },
        { edgeId: 'e4', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'agw-6',
      shortTitle: 'Riesgos',
      tag: 'CLAVE',
      title: 'El gateway también puede ser tu punto débil',
      paragraphs: [
        'Todo pasa por el gateway, y eso corta en ambos sentidos. Si corre en una sola máquina es un SPOF (Single Point of Failure, punto único de falla): una pieza de la que depende todo. Cuando cae, no responde ningún servicio aunque todos estén sanos. Despliégalo como cualquier servicio sin estado: varias réplicas detrás de un balanceador.',
        'También suma un salto de red en cada petición y puede volverse un cuello de botella. microservices.io enumera sus dos desventajas: otra pieza que desarrollar, desplegar y operar, y un tiempo de respuesta mayor por ese salto extra. Mide su latencia p95 como la de cualquier otro servicio.',
        'El riesgo silencioso es organizativo: el gateway acumula reglas de negocio («si el cliente es premium, aplica descuento…») y cada cambio de cualquier equipo pasa por él. Mantenlo delgado: enrutar, autenticar, limitar y, como mucho, agregar. La lógica de negocio vive en los servicios.',
      ],
      why: 'Antes de los microservicios, muchas empresas ponían en el centro un bus de integración que, además de conectar sistemas, acumulaba transformaciones y reglas de negocio hasta que nadie podía cambiarlo sin coordinar con todos. James Lewis y Martin Fowler (2014) resumieron la lección como «extremos inteligentes y tuberías tontas»: la lógica vive en los servicios y lo que está en medio solo transporta.',
      whenNotToUse:
        'Con un solo backend y un solo cliente web no necesitas un gateway: un balanceador o proxy inverso que termine HTTPS hace el trabajo. Agrégalo cuando haya varios servicios o varios tipos de cliente que proteger detrás de un contrato estable.',
      commonMistake:
        'Confiar solo en el gateway para la seguridad. Si un servicio interno acepta peticiones sin verificar quién llama, quien llegue a la red interna se salta la puerta. El gateway autentica; cada servicio sigue autorizando lo que hace.',
      hudPills: [
        { label: '1 réplica', value: 'SPOF', tone: 'coral' },
        { label: 'Varias réplicas', value: 'Sobrevive a una caída', tone: 'olive' },
      ],
      diagramNote: 'Una réplica del gateway cae y el tráfico sigue por la otra: abre el Simulador What-If e inyecta la caída',
      changedNodeIds: ['gwA'],
      simPreset: { qps: 1100, replicas: 2, cacheEnabled: true, nodeFailure: true, protocol: 'REST' },
      nodes: [
        { id: 'app', label: 'Clientes', sublabel: 'Web y móvil', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'gwA', label: 'Gateway A', sublabel: 'Réplica caída', kind: 'lb', x: 410, y: 110, tone: 'coral', status: 'down' },
        { id: 'gwB', label: 'Gateway B', sublabel: 'Réplica sana', kind: 'lb', x: 410, y: 330, tone: 'olive', status: 'highlighted' },
        { id: 'svc', label: 'Servicios', sublabel: 'Siguen sanos', kind: 'service', x: 680, y: 220, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'app', to: 'gwA', type: 'error', label: 'Sin respuesta' },
        { id: 'e2', from: 'app', to: 'gwB', type: 'request', label: 'Tráfico' },
        { id: 'e3', from: 'gwB', to: 'svc', type: 'request', label: 'Enruta' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 260, burst: 'fail' },
        { edgeId: 'e2', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok' },
      ],
    },
    // ---------------------------------------------------------------------
    {
      id: 'agw-7',
      shortTitle: 'Resumen',
      tag: 'RESUMEN',
      title: 'Resumen: un contrato que evoluciona sin romper a nadie',
      paragraphs: [
        'Agrega en lugar de cambiar; versiona solo ante cambios incompatibles y retira con aviso (Deprecation y Sunset); pagina desde el primer día; y pon un gateway delgado y redundante cuando tengas varios servicios o varios tipos de cliente.',
      ],
      callout: {
        kind: 'idea',
        title: 'Lo que sigue',
        text: 'Con esto ya puedes cambiar tu API sin romper a nadie. Lo que falta es el camino mismo: abres la app de comida en el bus, la señal va y viene, un solo trozo perdido frena toda la pantalla y el servidor puede estar lejísimos. ¿Cómo hace la red moderna para que la app cargue rápido igual?',
      },
      recapTable: {
        headers: ['Pieza', 'Para qué sirve', 'Riesgo o límite', 'Fuente'],
        rows: [
          ['Cambio compatible', 'Evolucionar sin obligar a nadie a actualizar', 'Exige clientes que ignoren campos desconocidos', 'Google AIP-180; Kleppmann y Riccomini, DDIA 2.ª ed. (2026), cap. 5'],
          ['Cambio incompatible', 'Solo con una versión nueva', 'Rompe a las apps que no se actualizan', 'Google AIP-180; GitHub Docs «API Versions»'],
          ['Versión en la URL (/v1)', 'Visible y fácil de enrutar', 'Cada versión viva es código que mantener', 'Google AIP-185'],
          ['Versión en cabecera o fecha', 'URL limpia; versiones por fecha', 'Menos visible y más difícil de probar', 'GitHub X-GitHub-Api-Version; Azure api-version (2023)'],
          ['Deprecation + Sunset', 'Avisar en cada respuesta y anunciar el apagado', 'Hay que medir quién sigue llamando', 'RFC 9745 (2025); RFC 8594 (2019)'],
          ['Paginación con cursor', 'Costo estable y páginas sin saltos', 'No permite saltar a la página N', 'Google AIP-158; documentación de PostgreSQL'],
          ['API Gateway', 'Enrutar, autenticar, limitar y agregar', 'SPOF si no es redundante; salto extra', 'microservices.io «API gateway»'],
          ['BFF', 'Un gateway por experiencia (web, móvil)', 'Más piezas que operar', 'Sam Newman, «Backends For Frontends» (2015)'],
        ],
      },
      hudPills: [{ label: 'Regla', value: 'Agregar, no romper', tone: 'olive' }],
      nodes: [
        { id: 'app', label: 'Apps v3 y v4', sublabel: 'Conviven', kind: 'client', x: 115, y: 220, tone: 'amber', status: 'normal' },
        { id: 'gw', label: 'API Gateway', sublabel: '×2 réplicas', kind: 'lb', x: 390, y: 220, tone: 'olive', status: 'highlighted' },
        { id: 'v1', label: 'Pedidos v1', sublabel: 'Deprecation + Sunset', kind: 'service', x: 650, y: 110, tone: 'amber', status: 'normal' },
        { id: 'v2', label: 'Pedidos v2', sublabel: 'Versión actual', kind: 'service', x: 650, y: 330, tone: 'blue', status: 'normal' },
      ],
      edges: [
        { id: 'e1', from: 'app', to: 'gw', type: 'request', label: '/v1 o /v2' },
        { id: 'e2', from: 'gw', to: 'v1', type: 'request', label: '/v1' },
        { id: 'e3', from: 'gw', to: 'v2', type: 'request', label: '/v2' },
      ],
      sequence: [
        { edgeId: 'e1', durationMs: 650, dwellMs: 140 },
        { edgeId: 'e2', durationMs: 650, dwellMs: 160 },
        { edgeId: 'e3', durationMs: 650, dwellMs: 300, burst: 'ok', parallelWithPrev: true },
      ],
    },
  ],
  references: [
    { title: 'AIP-180: Backwards compatibility', publisher: 'Google (API Improvement Proposals)', year: 2026, url: 'https://google.aip.dev/180', confidence: 'alta', note: 'Qué cambios son compatibles y cuáles exigen una versión nueva.' },
    { title: 'API Versions', publisher: 'GitHub Docs', year: 2026, url: 'https://docs.github.com/en/rest/about-the-rest-api/api-versions', confidence: 'alta', note: 'X-GitHub-Api-Version, 24 meses de soporte y lista de cambios incompatibles.' },
    { title: 'RFC 9745: The Deprecation HTTP Response Header Field', publisher: 'IETF (S. Dalal y E. Wilde)', year: 2025, url: 'https://www.rfc-editor.org/rfc/rfc9745', confidence: 'alta', note: 'Cabecera Deprecation para avisar que una versión será retirada.' },
    { title: 'RFC 8594: The Sunset HTTP Header Field', publisher: 'IETF (E. Wilde)', year: 2019, url: 'https://www.rfc-editor.org/rfc/rfc8594', confidence: 'alta', note: 'Cabecera Sunset con la fecha de apagado.' },
    { title: 'LIMIT and OFFSET (PostgreSQL 19, §7.6)', publisher: 'PostgreSQL Global Development Group', year: 2026, url: 'https://www.postgresql.org/docs/19/queries-limit.html', confidence: 'alta', note: 'Las filas saltadas por OFFSET igual se calculan en el servidor.' },
    { title: 'Pattern: API Gateway / Backends for Frontends', publisher: 'microservices.io (C. Richardson)', year: 2026, url: 'https://microservices.io/patterns/apigateway.html', confidence: 'media', note: 'Qué resuelve el gateway, la variante BFF y su costo: más piezas y un salto extra.' },
  ],
}

export default lesson
